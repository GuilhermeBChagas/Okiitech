import { buildDxfFileName, exportBoxToDxf } from '@/lib/cad';
import type {
  BoxModelSlug,
  LidStyle,
  LogoEngravingInput,
  TextEngravingInput,
} from '@/lib/cad/types';
import { getMaterialByCodeAdmin, getShopConfigAdmin } from '@/lib/supabase/catalog-server';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import { orderItemCustomizationSchema } from '../types';

const DXF_BUCKET = 'dxf-files';
const SIGNED_URL_EXPIRY_SECONDS = 60;

/**
 * Converte o `customization_json` salvo no item do pedido em gravações de texto e logo
 * (suporta o formato v2 com camadas e o formato legado de texto único).
 */
export function parseOrderItemEngravings(customizationJson: unknown): {
  textEngravings: TextEngravingInput[];
  logoEngravings: LogoEngravingInput[];
} {
  const textEngravings: TextEngravingInput[] = [];
  const logoEngravings: LogoEngravingInput[] = [];

  const parsedCust = orderItemCustomizationSchema.safeParse(customizationJson);
  if (parsedCust.success) {
    if ('version' in parsedCust.data && parsedCust.data.version === 2) {
      for (const layer of parsedCust.data.layers) {
        if (layer.kind === 'text') {
          textEngravings.push({
            text: layer.text,
            fontId: layer.fontId,
            face: layer.face,
            sizePercent: layer.sizePercent,
            posXPercent: layer.posXPercent,
            posYPercent: layer.posYPercent,
            rotationDeg: layer.rotationDeg,
          });
        } else {
          logoEngravings.push({
            paths: layer.paths,
            aspect: layer.aspect,
            face: layer.face,
            sizePercent: layer.sizePercent,
            posXPercent: layer.posXPercent,
            posYPercent: layer.posYPercent,
            rotationDeg: layer.rotationDeg,
            isYDown: layer.isYDown,
          });
        }
      }
    } else if ('text' in parsedCust.data && parsedCust.data.text) {
      textEngravings.push({
        text: parsedCust.data.text,
        fontId: parsedCust.data.fontId ?? 'montserrat',
        face: parsedCust.data.face ?? 'top',
        sizePercent: parsedCust.data.sizePercent ?? 85,
        posXPercent: parsedCust.data.posXPercent ?? 50,
        posYPercent: parsedCust.data.posYPercent ?? 50,
        rotationDeg: parsedCust.data.rotationDeg ?? 0,
      });
    }
  }

  return { textEngravings, logoEngravings };
}

/**
 * Gera o `.DXF` R12 de um item e realiza upload no bucket privado `dxf-files`
 * (reutilizado tanto pelo webhook de pagamento quanto pelo painel `/admin`).
 */
export async function ensureOrderItemDxfUploaded(
  itemId: string,
  options: { forceRegenerate?: boolean } = {},
): Promise<{
  storagePath: string;
  fileName: string;
}> {
  const adminClient = createSupabaseServiceRoleClient();

  const { data: item, error: itemError } = await adminClient
    .from('order_items')
    .select(
      'id, order_id, model_slug, material_code, width_mm, depth_mm, height_mm, lid_style, qty, customization_json, dxf_storage_path',
    )
    .eq('id', itemId)
    .maybeSingle();

  if (itemError || !item) {
    throw new Error('Item do pedido não encontrado.');
  }

  const fileName = buildDxfFileName(
    item.order_id,
    item.material_code,
    item.width_mm,
    item.depth_mm,
    item.height_mm,
  );

  if (item.dxf_storage_path && !options.forceRegenerate) {
    return {
      storagePath: item.dxf_storage_path,
      fileName,
    };
  }

  const [material, shopConfig] = await Promise.all([
    getMaterialByCodeAdmin(item.material_code),
    getShopConfigAdmin(),
  ]);

  if (!material) {
    throw new Error(`Material "${item.material_code}" não encontrado.`);
  }

  const { textEngravings, logoEngravings } = parseOrderItemEngravings(item.customization_json);

  const { dxfContent } = exportBoxToDxf(
    {
      modelSlug: item.model_slug as BoxModelSlug,
      materialCode: item.material_code,
      widthMm: item.width_mm,
      depthMm: item.depth_mm,
      heightMm: item.height_mm,
      lidStyle: item.lid_style as LidStyle,
      qty: item.qty,
      textEngravings,
      logoEngravings,
    },
    item.order_id,
    {
      materialOverride: material,
      sheetConfig: shopConfig.sheetConfig,
    },
  );

  const storagePath = `orders/${item.order_id}/${fileName}`;
  const { error: uploadError } = await adminClient.storage
    .from(DXF_BUCKET)
    .upload(storagePath, Buffer.from(dxfContent, 'utf8'), {
      contentType: 'application/dxf',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Falha ao gravar .DXF no Storage privado: ${uploadError.message}`);
  }

  await adminClient
    .from('order_items')
    .update({ dxf_storage_path: storagePath, dxf_error: null })
    .eq('id', item.id);

  return { storagePath, fileName };
}

/**
 * Garante o upload do `.DXF` R12 no bucket privado e retorna
 * uma URL assinada temporária de 60 segundos para download pela oficina.
 */
export async function generateAndSignOrderItemDxf(itemId: string): Promise<{
  signedUrl: string;
  fileName: string;
  expiresInSeconds: number;
}> {
  const adminClient = createSupabaseServiceRoleClient();
  const { storagePath, fileName } = await ensureOrderItemDxfUploaded(itemId);

  const { data: signedData, error: signError } = await adminClient.storage
    .from(DXF_BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_EXPIRY_SECONDS, {
      download: fileName,
    });

  if (signError || !signedData?.signedUrl) {
    throw new Error(signError?.message ?? 'Não foi possível gerar URL assinada do .DXF.');
  }

  return {
    signedUrl: signedData.signedUrl,
    fileName,
    expiresInSeconds: SIGNED_URL_EXPIRY_SECONDS,
  };
}
