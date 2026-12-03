import { generateBoxCadDesign } from '@/lib/cad';
import type { LogoEngravingInput, TextEngravingInput } from '@/lib/cad/types';
import { createPaymentCharge } from '@/lib/payments';
import { calculateQuote } from '@/lib/pricing';
import { quoteShippingOptions } from '@/lib/shipping';
import { calculateFlatPackPackage } from '@/lib/shipping/package-calculator';
import type { FlatPackDimensions } from '@/lib/shipping/types';
import { getMaterialByCodeAdmin, getShopConfigAdmin } from '@/lib/supabase/catalog-server';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import type { Json } from '@/types/database.types';
import type { CheckoutItemInput, CheckoutRequestInput } from '../types';

export interface RecalculatedItem {
  input: CheckoutItemInput;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  thicknessMm: number;
  unitPriceBrl: number;
  totalBrl: number;
  weightKg: number;
  boundingBoxWidthMm: number;
  boundingBoxHeightMm: number;
}

function extractEngravings(customization: CheckoutItemInput['customization']) {
  const textEngravings: TextEngravingInput[] = [];
  const logoEngravings: LogoEngravingInput[] = [];

  if ('version' in customization && customization.version === 2) {
    for (const layer of customization.layers) {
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
  }

  return { textEngravings, logoEngravings };
}

/**
 * Recalcula 100% no servidor medidas (mm), área útil da folha/mesa,
 * preço unitário, peso e dimensões do pacote desmontado (*flat-pack*).
 */
export async function recalculateCartItemsOnServer(items: readonly CheckoutItemInput[]): Promise<{
  recalculated: RecalculatedItem[];
  subtotalBrl: number;
  packageInfo: FlatPackDimensions;
  pixDiscountPercent: number;
}> {
  const shopConfig = await getShopConfigAdmin();
  const recalculated: RecalculatedItem[] = [];

  for (const item of items) {
    const material = await getMaterialByCodeAdmin(item.materialCode);
    if (!material?.active) {
      throw new Error(`Material "${item.materialCode}" indisponível.`);
    }

    if (item.qty < material.minQty) {
      throw new Error(`Quantidade mínima para ${material.name} é ${material.minQty} unidade(s).`);
    }

    const widthMm = Math.round(item.widthCm * 10);
    const depthMm = Math.round(item.depthCm * 10);
    const heightMm = Math.round(item.heightCm * 10);

    const { textEngravings, logoEngravings } = extractEngravings(item.customization);
    const design = generateBoxCadDesign(
      {
        modelSlug: item.modelSlug,
        materialCode: material.code,
        widthMm,
        depthMm,
        heightMm,
        lidStyle: item.lidStyle,
        qty: item.qty,
        textEngravings,
        logoEngravings,
      },
      {
        materialOverride: material,
        sheetConfig: shopConfig.sheetConfig,
      },
    );

    if (!design.fitsSheet) {
      const issueMsg =
        design.issues.find((i) => i.severity === 'error')?.message ??
        'Medidas excedem a área útil da folha/mesa da máquina.';
      throw new Error(issueMsg);
    }

    const quote = calculateQuote({
      material: design.material,
      boundingBoxMm: design.boundingBox,
      lengthsMm: design.lengthsMm,
      qty: item.qty,
      settings: shopConfig.pricingSettings,
    });

    recalculated.push({
      input: item,
      widthMm,
      depthMm,
      heightMm,
      thicknessMm: design.material.thicknessMm,
      unitPriceBrl: quote.unitPriceBrl,
      totalBrl: quote.totalBrl,
      weightKg: quote.weightKg,
      boundingBoxWidthMm: design.boundingBox.width,
      boundingBoxHeightMm: design.boundingBox.height,
    });
  }

  const subtotalBrl = Number(recalculated.reduce((acc, r) => acc + r.totalBrl, 0).toFixed(2));

  const packageInfo = calculateFlatPackPackage(
    recalculated.map((r) => ({
      boundingBoxWidthMm: r.boundingBoxWidthMm,
      boundingBoxHeightMm: r.boundingBoxHeightMm,
      thicknessMm: r.thicknessMm,
      qty: r.input.qty,
      weightKg: r.weightKg,
    })),
  );

  return {
    recalculated,
    subtotalBrl,
    packageInfo,
    pixDiscountPercent: shopConfig.pixDiscountPercent,
  };
}

/**
 * Cria o pedido no banco com recálculo completo server-side,
 * grava `terms_accepted_at` e inicializa a cobrança no gateway/simulador.
 */
export async function createCheckoutOrderServer(params: {
  userId: string;
  userEmail: string;
  userName: string;
  originUrl: string;
  input: CheckoutRequestInput;
}) {
  const { recalculated, subtotalBrl, packageInfo, pixDiscountPercent } =
    await recalculateCartItemsOnServer(params.input.items);

  const shippingQuote = await quoteShippingOptions({
    destinationZipCode: params.input.shippingAddress.zipCode,
    packageInfo,
  });

  const selectedShipping = shippingQuote.options.find(
    (opt) => opt.id === params.input.shippingOptionId,
  );
  if (!selectedShipping) {
    throw new Error('Opção de frete inválida ou expirada. Recalcule o frete.');
  }

  const discountBrl =
    params.input.paymentMethod === 'pix'
      ? Number(((subtotalBrl * pixDiscountPercent) / 100).toFixed(2))
      : 0;
  const shippingCostBrl = Number(selectedShipping.priceBrl.toFixed(2));
  const totalBrl = Number(Math.max(0.5, subtotalBrl - discountBrl + shippingCostBrl).toFixed(2));

  const adminClient = createSupabaseServiceRoleClient();
  const { data: order, error: orderError } = await adminClient
    .from('orders')
    .insert({
      user_id: params.userId,
      status: 'pending',
      subtotal: subtotalBrl,
      shipping_cost: shippingCostBrl,
      discount: discountBrl,
      total: totalBrl,
      payment_method: params.input.paymentMethod,
      shipping_service: selectedShipping.serviceName,
      shipping_address_json: params.input.shippingAddress as unknown as Json,
      terms_accepted_at: new Date().toISOString(),
    })
    .select('id')
    .single();

  if (orderError || !order) {
    throw new Error(orderError?.message ?? 'Falha ao criar pedido.');
  }

  const itemRows = recalculated.map((r) => ({
    order_id: order.id,
    model_slug: r.input.modelSlug,
    material_code: r.input.materialCode,
    width_mm: r.widthMm,
    depth_mm: r.depthMm,
    height_mm: r.heightMm,
    lid_style: r.input.lidStyle,
    qty: r.input.qty,
    unit_price: r.unitPriceBrl,
    customization_json: r.input.customization as unknown as NonNullable<Json>,
    preview_image_url: r.input.thumbnailDataUrl ?? null,
  }));

  const { error: itemsError } = await adminClient.from('order_items').insert(itemRows);
  if (itemsError) {
    throw new Error(`Falha ao gravar itens do pedido: ${itemsError.message}`);
  }

  const charge = await createPaymentCharge({
    orderId: order.id,
    totalBrl,
    method: params.input.paymentMethod,
    payerEmail: params.userEmail,
    payerName: params.userName,
    originUrl: params.originUrl,
  });

  await adminClient
    .from('orders')
    .update({
      payment_provider: charge.provider,
      payment_external_id: charge.externalId,
      payment_payload_json: charge.rawPayload as unknown as Json,
    })
    .eq('id', order.id);

  return {
    orderId: order.id,
    totalBrl,
    payment: charge,
  };
}
