'use client';

import { Package, Ruler, ShieldCheck, ShoppingBag, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs } from '@/components/ui/tabs';
import { BOX_MODELS, getBoxModelBySlug, type PricingSettings } from '@/config/app';
import { useLocalCart } from '@/features/storefront/hooks/use-local-cart';
import { calculatePixPrice, type StoredCartLayer } from '@/features/storefront/lib/local-cart';
import type { BoxModelSlug, FaceKey, MaterialSpec, SheetConfig } from '@/lib/cad/types';
import { useStudio } from '../hooks/use-studio';
import type { StudioInitialPreset } from '../lib/studio-presets';
import { cleanLogoWithAi } from '../services/studio-ai-service';
import { downloadStudioDxf } from '../services/studio-dxf-service';
import type { CameraFocusKey, StudioViewerTab } from '../types';
import { AiStudioPanel } from './ai-studio-panel';
import { BoxViewer3D, type BoxViewer3DHandle } from './box-viewer-3d';
import { StudioConfigurator } from './studio-configurator';

const CAMERA_SHORTCUTS: readonly { key: CameraFocusKey; label: string; face?: FaceKey }[] = [
  { key: 'iso', label: 'Iso 3D' },
  { key: 'top', label: 'Tampa', face: 'top' },
  { key: 'front', label: 'Frente', face: 'front' },
  { key: 'back', label: 'Trás', face: 'back' },
  { key: 'right', label: 'Lat. Dir', face: 'right' },
  { key: 'left', label: 'Lat. Esq', face: 'left' },
];

export interface StudioWorkspaceProps {
  initialModelSlug: BoxModelSlug;
  initialPreset?: StudioInitialPreset;
  editCartItemId?: string | null;
  pixDiscountPercent?: number;
  hasDxfExportAccess?: boolean;
  materials?: readonly MaterialSpec[];
  sheetConfig?: SheetConfig;
  pricingSettings?: PricingSettings;
}

export function StudioWorkspace({
  initialModelSlug,
  initialPreset,
  editCartItemId = null,
  pixDiscountPercent = 5,
  hasDxfExportAccess = false,
  materials,
  sheetConfig,
  pricingSettings,
}: StudioWorkspaceProps) {
  const viewerRef = useRef<BoxViewer3DHandle | null>(null);
  const lastPreviewDataUrlRef = useRef<string | null>(null);
  const [isExportingDxf, setIsExportingDxf] = useState(false);
  const [cleaningLogoLayerId, setCleaningLogoLayerId] = useState<string | null>(null);
  const [isScaleRefVisible, setIsScaleRefVisible] = useState(false);
  const { addItem, openCartDrawer } = useLocalCart();
  const {
    state,
    setState,
    editingItemId,
    compatibleMaterials,
    activeMaterial,
    selectedLayer,
    evaluation,
    setMaterial,
    selectLayer,
    updateLayer,
    addTextLayer,
    uploadLogoLayer,
    retraceRasterLayer,
    duplicateLayer,
    removeLayer,
    arrangeFaceStack,
    getRasterLayerDataUrl,
    applyCleanedRasterImage,
  } = useStudio(initialModelSlug, {
    materials,
    sheetConfig,
    pricingSettings,
    initialPreset,
    editCartItemId,
  });

  const modelDef = getBoxModelBySlug(state.modelSlug);
  const { pixTotalBrl } = calculatePixPrice(evaluation.quote.totalBrl, pixDiscountPercent);

  const handleAddToCart = () => {
    const thumb = viewerRef.current?.captureThumbnail() ?? null;
    const textSummary = state.layers
      .filter((l) => l.kind === 'text' && l.text.trim().length > 0)
      .map((l) => (l.kind === 'text' ? l.text.trim().replace(/\s+/g, ' ') : ''))
      .join(' • ')
      .slice(0, 56);
    const hasLogo = state.layers.some((l) => l.kind === 'logo' && l.paths.length > 0);

    const layers: StoredCartLayer[] = [];
    for (const layer of state.layers) {
      if (layer.kind === 'text' && layer.text.trim().length > 0) {
        layers.push({
          kind: 'text',
          face: layer.face,
          text: layer.text,
          fontId: layer.fontId,
          style: layer.style,
          sizePercent: layer.sizePercent,
          posXPercent: layer.posXPercent,
          posYPercent: layer.posYPercent,
          rotationDeg: layer.rotationDeg,
        });
      } else if (layer.kind === 'logo' && layer.paths.length > 0) {
        layers.push({
          kind: 'logo',
          face: layer.face,
          paths: layer.paths.map((poly) =>
            poly.map(([x, y]) => [Number(x.toFixed(4)), Number(y.toFixed(4))] as const),
          ),
          aspect: Number(layer.aspect.toFixed(4)),
          style: layer.style,
          sizePercent: layer.sizePercent,
          posXPercent: layer.posXPercent,
          posYPercent: layer.posYPercent,
          rotationDeg: layer.rotationDeg,
          isYDown: true,
        });
      }
    }

    addItem(
      {
        id: editingItemId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        modelSlug: state.modelSlug,
        modelName: modelDef.name,
        materialCode: activeMaterial.code,
        materialName: activeMaterial.name,
        widthCm: state.widthCm,
        depthCm: state.depthCm,
        heightCm: state.heightCm,
        lidStyle: state.lidStyle,
        qty: state.qty,
        unitPriceBrl: evaluation.quote.unitPriceBrl,
        totalBrl: evaluation.quote.totalBrl,
        weightKg: evaluation.quote.weightKg,
        textSummary,
        hasLogo,
        customization: {
          version: 2,
          layers,
        },
        thumbnailDataUrl: thumb,
      },
      { replaceId: editingItemId ?? undefined },
    );

    toast.success(
      editingItemId
        ? `${modelDef.name} atualizada na sacola!`
        : `${state.qty}× ${modelDef.name} adicionadas à sacola!`,
    );
    openCartDrawer();
  };

  const handleExportDxf = async () => {
    setIsExportingDxf(true);
    try {
      const fileName = await downloadStudioDxf(state);
      toast.success(`DXF R12 baixado para teste: ${fileName}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao exportar DXF.';
      toast.error(msg);
    } finally {
      setIsExportingDxf(false);
    }
  };

  const handleCleanLogoWithAi = async (layerId: string) => {
    const dataUrl = getRasterLayerDataUrl(layerId);
    if (!dataUrl) {
      toast.error('Envie uma imagem PNG/JPG para limpar com IA.');
      return;
    }

    setCleaningLogoLayerId(layerId);
    try {
      const res = await cleanLogoWithAi({ imageDataUrl: dataUrl });
      await applyCleanedRasterImage(layerId, res.imageUrl);
      toast.success(
        res.cached
          ? 'Brasão limpo carregado (0 créditos gastos)!'
          : `Brasão limpo e preparado para laser! (${res.remainingCredits} créditos restantes hoje)`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao limpar brasão com IA.');
    } finally {
      setCleaningLogoLayerId(null);
    }
  };

  const handleSwitchViewerTab = (val: string) => {
    if (val === 'ai') {
      lastPreviewDataUrlRef.current =
        viewerRef.current?.captureThumbnail() ?? lastPreviewDataUrlRef.current;
    }
    setState((prev) => ({ ...prev, activeViewerTab: val as StudioViewerTab }));
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-5 pb-28 sm:px-6 lg:pb-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex min-h-9 items-center text-xs font-bold text-muted hover:text-ink"
          >
            ← Voltar aos modelos
          </Link>
          <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
            {modelDef.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-full border border-border bg-surface p-1">
            {BOX_MODELS.map((m) => {
              const isCurrent = m.slug === state.modelSlug;
              return (
                <Link
                  key={m.slug}
                  href={`/estudio/${m.slug}`}
                  className={`inline-flex min-h-8 items-center rounded-full px-3 text-xs font-bold transition-colors ${
                    isCurrent
                      ? 'bg-ink text-white'
                      : 'text-muted hover:bg-kraft-soft hover:text-ink'
                  }`}
                >
                  {m.name.replace('Caixa ', '')}
                </Link>
              );
            })}
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-muted">
            <ShieldCheck className="size-3.5 text-cta" />
            Gravação fiel à prévia 3D • Produção em 2 dias úteis
          </span>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.95fr] lg:items-start">
        {/* ESQUERDA: VISUALIZADOR 3D */}
        <Card className="sticky top-[68px] z-20 overflow-hidden lg:top-20">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-subtle px-4 py-2.5">
            <Tabs
              value={state.activeViewerTab}
              onChange={handleSwitchViewerTab}
              options={[
                { value: '3d', label: 'Prévia 3D (Grátis)' },
                { value: 'ai', label: 'Foto Estúdio (IA)' },
              ]}
            />
            {state.activeViewerTab === '3d' ? (
              <button
                type="button"
                onClick={() => handleSwitchViewerTab('ai')}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-kraft-soft px-3 text-xs font-bold text-kraft-deep transition-colors hover:bg-kraft hover:text-white cursor-pointer"
              >
                <Sparkles className="size-3.5" />
                Ver Foto Realista (IA)
              </button>
            ) : (
              <span className="text-xs font-medium text-muted">3 gerações gratuitas por dia</span>
            )}
          </div>

          {state.activeViewerTab === '3d' ? (
            <div className="relative h-[40dvh] min-h-[260px] max-h-[380px] bg-gradient-to-b from-[#F5F1EB] to-[#E5DDD2] lg:h-[calc(100dvh-13.5rem)] lg:min-h-[520px] lg:max-h-[680px]">
              <BoxViewer3D
                ref={viewerRef}
                studio={state}
                material={activeMaterial}
                activeCamera={state.activeCamera}
                isScaleRefVisible={isScaleRefVisible}
              />

              {/* Overlay discreto de cotas e comparador de escala */}
              <div className="pointer-events-none absolute top-3 right-3 left-3 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full border border-border bg-surface/90 px-3 py-1 text-[11px] font-bold text-ink shadow-xs backdrop-blur-xs">
                  {state.widthCm} × {state.depthCm} × {state.heightCm} cm
                </span>

                <button
                  type="button"
                  aria-pressed={isScaleRefVisible}
                  onClick={() => setIsScaleRefVisible((v) => !v)}
                  className={`pointer-events-auto inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold shadow-xs backdrop-blur-xs transition-colors cursor-pointer ${
                    isScaleRefVisible
                      ? 'border-ink bg-ink text-white'
                      : 'border-border bg-surface/90 text-ink hover:border-ink'
                  }`}
                >
                  <Ruler className="size-3.5" />
                  Comparar tamanho
                </button>
              </div>

              <div className="absolute right-3 bottom-3 left-3 flex justify-center">
                <div className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-border bg-surface/92 p-1 shadow-sm backdrop-blur-xs">
                  {CAMERA_SHORTCUTS.map((cam) => {
                    const isActive = state.activeCamera === cam.key;
                    const faceCount = cam.face
                      ? state.layers.filter((l) => l.face === cam.face).length
                      : 0;
                    return (
                      <button
                        key={cam.key}
                        type="button"
                        onClick={() => setState((prev) => ({ ...prev, activeCamera: cam.key }))}
                        className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.97] sm:min-h-9 cursor-pointer ${
                          isActive
                            ? 'bg-ink text-white'
                            : 'text-muted hover:bg-kraft-soft hover:text-ink'
                        }`}
                      >
                        <span>{cam.label}</span>
                        {faceCount > 0 ? (
                          <span
                            className={`grid size-4 place-items-center rounded-full text-[10px] font-extrabold ${
                              isActive ? 'bg-white/20 text-white' : 'bg-kraft-soft text-kraft-deep'
                            }`}
                          >
                            {faceCount}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="min-h-[260px] bg-surface-subtle lg:min-h-[520px]">
              <AiStudioPanel
                studio={state}
                capturePreviewDataUrl={() =>
                  viewerRef.current?.captureThumbnail() ?? lastPreviewDataUrlRef.current
                }
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-4 py-2.5 text-xs text-muted">
            <span>
              Dimensões:{' '}
              <strong className="text-ink">
                {state.widthCm} × {state.depthCm} × {state.heightCm} cm
              </strong>{' '}
              • {activeMaterial.name}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Package className="size-3.5 text-kraft" />
              Enviada desmontada • Montagem rápida sem cola
            </span>
          </div>
        </Card>

        {/* DIREITA: CONFIGURADOR EM 3 ETAPAS */}
        <StudioConfigurator
          state={state}
          material={activeMaterial}
          materials={compatibleMaterials}
          pixDiscountPercent={pixDiscountPercent}
          isEditingCartItem={Boolean(editingItemId)}
          selectedLayer={selectedLayer}
          evaluation={evaluation}
          onPatchState={(patch) => setState((prev) => ({ ...prev, ...patch }))}
          onSelectMaterial={setMaterial}
          onAddTextLayer={() => addTextLayer()}
          onUploadLogoLayer={uploadLogoLayer}
          onSelectLayer={selectLayer}
          onUpdateLayer={updateLayer}
          onDuplicateLayer={duplicateLayer}
          onRemoveLayer={removeLayer}
          onRetraceRasterLayer={retraceRasterLayer}
          cleaningLogoLayerId={cleaningLogoLayerId}
          onCleanLogoWithAi={(id) => void handleCleanLogoWithAi(id)}
          onArrangeFaceStack={arrangeFaceStack}
          onAddToCart={handleAddToCart}
          hasDxfExportAccess={hasDxfExportAccess}
          isExportingDxf={isExportingDxf}
          onExportDxf={handleExportDxf}
        />
      </div>

      {/* BARRA FIXA MOBILE DE AÇÃO RÁPIDA */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
        <div>
          <div className="text-[11px] font-semibold text-muted">
            {state.qty} un. •{' '}
            <span className="font-bold text-cta">
              R$ {pixTotalBrl.toFixed(2).replace('.', ',')} Pix
            </span>
          </div>
          <div className="text-lg font-extrabold text-ink">
            R$ {evaluation.quote.totalBrl.toFixed(2).replace('.', ',')}
          </div>
        </div>
        <Button
          variant="primary"
          disabled={!evaluation.fitsSheet || evaluation.quote.isBelowMinQty}
          onClick={handleAddToCart}
        >
          <ShoppingBag className="size-4" />
          {editingItemId ? 'Atualizar Sacola' : 'Adicionar à Sacola'}
        </Button>
      </div>
    </main>
  );
}
StudioWorkspace.displayName = 'StudioWorkspace';
