'use client';

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  Image as ImageIcon,
  ImagePlus,
  ShoppingBag,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { DEFAULT_MATERIALS, getMaterialCustomerSubtitle, QUANTITY_DISCOUNTS } from '@/config/app';
import { calculatePixPrice } from '@/features/storefront/lib/local-cart';
import type { StudioEvaluationResult } from '@/lib/cad/client';
import type { CadValidationIssue, FaceKey, LidStyle, MaterialSpec } from '@/lib/cad/types';
import type { VectorizeMode } from '../lib/raster-vectorizer';
import { FACE_LABELS, getFaceDimensionsMm } from '../lib/safe-zone';
import type { StudioLayer, StudioState } from '../types';
import { FacePositionPad } from './face-position-pad';
import { LogoPanel } from './logo-panel';
import { TextPanel } from './text-panel';

type ConfigStepKey = 'size' | 'art' | 'qty';

const CONFIG_STEPS: readonly { key: ConfigStepKey; num: string; label: string }[] = [
  { key: 'size', num: '1', label: 'Material e Medidas' },
  { key: 'art', num: '2', label: 'Personalizar' },
  { key: 'qty', num: '3', label: 'Quantidade' },
];

function formatCustomerIssue(issue: CadValidationIssue): string {
  if (issue.code === 'TEXT_BELOW_MIN_HEIGHT') {
    return 'Texto muito pequeno para leitura nítida no laser (mínimo recomendado: 0,35 cm de altura).';
  }
  if (issue.code === 'OUTSIDE_SAFE_ZONE') {
    const face =
      typeof issue.meta?.face === 'string'
        ? (FACE_LABELS[issue.meta.face as FaceKey] ?? issue.meta.face)
        : 'selecionada';
    return `A gravação na face ${face} está próxima da borda. Centralize ou diminua um pouco o tamanho.`;
  }
  return issue.message;
}

export interface StudioConfiguratorProps {
  state: StudioState;
  material: MaterialSpec;
  materials?: readonly MaterialSpec[];
  pixDiscountPercent?: number;
  isEditingCartItem?: boolean;
  selectedLayer: StudioLayer | null;
  evaluation: StudioEvaluationResult;
  onPatchState: (patch: Partial<StudioState>) => void;
  onSelectMaterial: (code: string) => void;
  onAddTextLayer: () => void;
  onUploadLogoLayer: (file: File, targetLogoId?: string) => void;
  onSelectLayer: (id: string) => void;
  onUpdateLayer: (id: string, patch: Partial<StudioLayer>) => void;
  onDuplicateLayer: (id: string) => void;
  onRemoveLayer: (id: string) => void;
  onRetraceRasterLayer: (
    layerId: string,
    patch: Partial<{ mode: VectorizeMode; threshold: number; smoothEps: number; invert: boolean }>,
  ) => void;
  cleaningLogoLayerId?: string | null;
  onCleanLogoWithAi?: (layerId: string) => void;
  onRevertAiLogo?: (layerId: string) => void;
  onArrangeFaceStack: (face: FaceKey) => void;
  onAddToCart: () => void;
  hasDxfExportAccess?: boolean;
  isExportingDxf?: boolean;
  onExportDxf?: () => void;
}

export function StudioConfigurator({
  state,
  material,
  materials = DEFAULT_MATERIALS,
  pixDiscountPercent = 5,
  isEditingCartItem = false,
  selectedLayer,
  evaluation,
  onPatchState,
  onSelectMaterial,
  onAddTextLayer,
  onUploadLogoLayer,
  onSelectLayer,
  onUpdateLayer,
  onDuplicateLayer,
  onRemoveLayer,
  onRetraceRasterLayer,
  cleaningLogoLayerId = null,
  onCleanLogoWithAi,
  onRevertAiLogo,
  onArrangeFaceStack,
  onAddToCart,
  hasDxfExportAccess = false,
  isExportingDxf = false,
  onExportDxf,
}: StudioConfiguratorProps) {
  const [activeStep, setActiveStep] = useState<ConfigStepKey>('size');
  const qtyOptions = material.minQty <= 1 ? [1, 10, 25, 50] : [10, 25, 50, 100];
  const activePadFace: FaceKey =
    selectedLayer?.face ?? (state.activeCamera === 'iso' ? 'top' : state.activeCamera);
  const layersOnActiveFace = state.layers.filter((l) => l.face === activePadFace);

  const nextDiscountTier = [...QUANTITY_DISCOUNTS]
    .reverse()
    .find((tier) => tier.minQty > state.qty && tier.factor < 1);
  const { pixTotalBrl } = calculatePixPrice(evaluation.quote.totalBrl, pixDiscountPercent);

  const warningIssues = evaluation.issues.filter((i) => i.severity === 'warning');

  return (
    <div className="space-y-4">
      <Card>
        {/* Navegação das 3 etapas */}
        <div
          role="tablist"
          aria-label="Etapas de personalização"
          className="grid grid-cols-3 border-b border-border bg-surface-subtle p-1.5"
        >
          {CONFIG_STEPS.map((step) => {
            const isActive = activeStep === step.key;
            return (
              <button
                key={step.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveStep(step.key)}
                className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer ${
                  isActive
                    ? 'bg-ink text-white shadow-xs'
                    : 'text-muted hover:bg-kraft-soft/60 hover:text-ink'
                }`}
              >
                <span
                  className={`grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-extrabold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-kraft-soft text-kraft-deep'
                  }`}
                >
                  {step.num}
                </span>
                <span className="truncate">{step.label}</span>
              </button>
            );
          })}
        </div>

        <CardContent className="space-y-5">
          {/* ETAPA 1: MATERIAL E MEDIDAS */}
          {activeStep === 'size' ? (
            <div className="space-y-5">
              <section>
                <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-muted">
                  Material da Embalagem
                </h2>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {materials.map((mat) => {
                    const isActive = mat.code === state.materialCode;
                    return (
                      <button
                        key={mat.code}
                        type="button"
                        onClick={() => onSelectMaterial(mat.code)}
                        className={`flex min-h-12 items-center gap-2.5 rounded-xl border-2 p-2.5 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.97] cursor-pointer ${
                          isActive
                            ? 'border-brand bg-brand-soft/60'
                            : 'border-border bg-surface hover:border-ink/40'
                        }`}
                      >
                        <span
                          className="size-6 shrink-0 rounded-md border border-black/15"
                          style={{ backgroundColor: mat.swatchHex }}
                        />
                        <span className="min-w-0">
                          <strong className="block truncate text-xs font-bold text-ink">
                            {mat.name}
                          </strong>
                          <small className="block truncate text-[11px] text-muted">
                            Mín. {mat.minQty} un. • {getMaterialCustomerSubtitle(mat)}
                          </small>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {material.cadType === 'finger_joint' ? (
                  <div className="mt-3">
                    <label htmlFor="studioLid" className="mb-1 block text-xs font-bold text-muted">
                      Tipo de Tampa
                    </label>
                    <Select
                      id="studioLid"
                      value={state.lidStyle}
                      onChange={(e) => onPatchState({ lidStyle: e.target.value as LidStyle })}
                    >
                      <option value="flat">Tampa Lisa (apoiada)</option>
                      <option value="inset">Tampa com Encaixe Interno</option>
                    </Select>
                  </div>
                ) : null}
              </section>

              <section className="border-t border-border pt-4">
                <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-muted">
                  Medidas Externas (cm)
                </h2>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="stW" className="mb-1 block text-xs font-semibold text-muted">
                      Largura (cm)
                    </label>
                    <Input
                      id="stW"
                      type="number"
                      inputMode="decimal"
                      min={4}
                      max={60}
                      step={0.5}
                      value={state.widthCm}
                      onChange={(e) =>
                        onPatchState({ widthCm: Math.max(4, Number(e.target.value) || 4) })
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="stD" className="mb-1 block text-xs font-semibold text-muted">
                      Profund. (cm)
                    </label>
                    <Input
                      id="stD"
                      type="number"
                      inputMode="decimal"
                      min={4}
                      max={60}
                      step={0.5}
                      value={state.depthCm}
                      onChange={(e) =>
                        onPatchState({ depthCm: Math.max(4, Number(e.target.value) || 4) })
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="stH" className="mb-1 block text-xs font-semibold text-muted">
                      Altura (cm)
                    </label>
                    <Input
                      id="stH"
                      type="number"
                      inputMode="decimal"
                      min={3}
                      max={40}
                      step={0.5}
                      value={state.heightCm}
                      onChange={(e) =>
                        onPatchState({ heightCm: Math.max(3, Number(e.target.value) || 3) })
                      }
                    />
                  </div>
                </div>

                <div className="mt-2.5 space-y-1.5">
                  {evaluation.fitsSheet ? (
                    <div className="flex items-center gap-1.5 text-xs font-bold text-status-ok-fg">
                      <CheckCircle2 className="size-4 shrink-0" />
                      <span>Tamanho aprovado para produção</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs font-bold text-status-err-fg">
                      <AlertTriangle className="size-4 shrink-0" />
                      <span>
                        As medidas ultrapassam o limite máximo de corte. Reduza largura ou
                        profundidade.
                      </span>
                    </div>
                  )}

                  {warningIssues.map((issue) => (
                    <div
                      key={`${issue.code}-${issue.message}`}
                      className="rounded-xl bg-status-warn-bg px-3 py-2 text-xs font-semibold text-status-warn-fg"
                    >
                      {formatCustomerIssue(issue)}
                    </div>
                  ))}
                </div>
              </section>

              <Button type="button" variant="dark" isFullWidth onClick={() => setActiveStep('art')}>
                <span>Próximo: Personalizar Texto & Logo</span>
                <ArrowRight className="size-4" />
              </Button>
            </div>
          ) : null}

          {/* ETAPA 2: PERSONALIZAÇÃO */}
          {activeStep === 'art' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted">
                  Personalizações a Laser
                </h2>
                <span className="rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-[11px] font-bold text-muted">
                  {state.layers.length} / 12
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onAddTextLayer}
                  className="flex min-h-14 select-none touch-manipulation items-center gap-2.5 rounded-xl bg-ink px-3.5 py-2.5 text-left text-white transition-[background-color,transform] duration-150 hover:bg-ink-hover active:scale-[0.98] cursor-pointer"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/12">
                    <Type className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <strong className="block truncate text-xs font-bold">Adicionar Texto</strong>
                    <small className="block truncate text-[11px] text-white/75">
                      Frase ou nome
                    </small>
                  </span>
                </button>

                <label className="flex min-h-14 select-none touch-manipulation cursor-pointer items-center gap-2.5 rounded-xl border-2 border-dashed border-border bg-surface-subtle px-3.5 py-2.5 text-left transition-[border-color,background-color,transform] duration-150 hover:border-kraft hover:bg-kraft-soft/55 active:scale-[0.98]">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-kraft-soft text-kraft-deep">
                    <ImagePlus className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <strong className="block truncate text-xs font-bold text-ink">
                      Enviar Logo
                    </strong>
                    <small className="block truncate text-[11px] text-muted">SVG, PNG ou JPG</small>
                  </span>
                  <input
                    type="file"
                    accept=".svg,image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onUploadLogoLayer(file);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {state.layers.length > 0 ? (
                <div className="space-y-1.5">
                  {state.layers.map((layer) => {
                    const isSelected = layer.id === selectedLayer?.id;
                    const title =
                      layer.kind === 'text'
                        ? layer.text.trim().split(/\r?\n/)[0] || 'Texto vazio'
                        : (layer.displayName ?? 'Arte');

                    return (
                      <div
                        key={layer.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                          isSelected
                            ? 'border-ink bg-kraft-soft/60'
                            : 'border-border bg-surface hover:border-ink/40'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectLayer(layer.id)}
                          className="flex min-h-10 min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                        >
                          {layer.kind === 'logo' && layer.previewDataUrl ? (
                            // biome-ignore lint/performance/noImgElement: miniatura local gerada em canvas
                            <img
                              src={layer.previewDataUrl}
                              alt=""
                              className="size-9 shrink-0 rounded-lg border border-border bg-white p-0.5 object-contain"
                            />
                          ) : (
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-white text-kraft">
                              {layer.kind === 'logo' ? (
                                <ImageIcon className="size-4" />
                              ) : (
                                <Type className="size-4" />
                              )}
                            </span>
                          )}
                          <span className="truncate text-xs font-bold text-ink">{title}</span>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <select
                            aria-label={`Face de ${title}`}
                            value={layer.face}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              onUpdateLayer(layer.id, { face: e.target.value as FaceKey })
                            }
                            className="min-h-8 rounded-lg border border-border bg-surface px-1.5 text-[11px] font-bold text-ink outline-none focus:border-ink cursor-pointer"
                          >
                            {(Object.keys(FACE_LABELS) as FaceKey[]).map((f) => (
                              <option key={f} value={f}>
                                {FACE_LABELS[f]}
                              </option>
                            ))}
                          </select>

                          {layer.kind === 'logo' ? (
                            <label
                              title="Trocar imagem"
                              aria-label={`Trocar imagem de ${title}`}
                              className="grid min-h-8 min-w-8 cursor-pointer place-items-center rounded-lg text-muted hover:bg-surface hover:text-ink"
                            >
                              <Upload className="size-3.5" />
                              <input
                                type="file"
                                accept=".svg,image/png,image/jpeg,image/webp"
                                className="sr-only"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) onUploadLogoLayer(file, layer.id);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          ) : null}

                          <button
                            type="button"
                            title="Duplicar"
                            aria-label="Duplicar camada"
                            onClick={() => onDuplicateLayer(layer.id)}
                            className="grid min-h-8 min-w-8 place-items-center rounded-lg text-muted hover:bg-surface hover:text-ink cursor-pointer"
                          >
                            <Copy className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Remover"
                            aria-label="Remover camada"
                            onClick={() => onRemoveLayer(layer.id)}
                            className="grid min-h-8 min-w-8 place-items-center rounded-lg text-muted hover:bg-status-err-bg hover:text-status-err-fg cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-border bg-bg p-3 text-center text-xs font-medium text-muted">
                  Nenhuma personalização adicionada. Use os botões acima para adicionar texto ou
                  logo.
                </p>
              )}

              {selectedLayer ? (
                <FacePositionPad
                  face={activePadFace}
                  widthCm={state.widthCm}
                  depthCm={state.depthCm}
                  heightCm={state.heightCm}
                  material={material}
                  layersOnFace={layersOnActiveFace}
                  selectedLayer={selectedLayer}
                  isSafeZoneVisible={state.showSafeZone}
                  isClampEnabled={state.clampToSafeZone}
                  onToggleSafeZone={() => onPatchState({ showSafeZone: !state.showSafeZone })}
                  onToggleClamp={() => onPatchState({ clampToSafeZone: !state.clampToSafeZone })}
                  onSelectLayer={onSelectLayer}
                  onMoveLayer={(id, posXPercent, posYPercent) =>
                    onUpdateLayer(id, { posXPercent, posYPercent })
                  }
                  onArrangeStack={onArrangeFaceStack}
                />
              ) : null}

              {selectedLayer?.kind === 'text' ? (
                <TextPanel
                  layer={selectedLayer}
                  onPatch={(patch) => onUpdateLayer(selectedLayer.id, patch)}
                />
              ) : null}

              {selectedLayer?.kind === 'logo'
                ? (() => {
                    const faceDims = getFaceDimensionsMm(
                      selectedLayer.face,
                      state.widthCm * 10,
                      state.depthCm * 10,
                      state.heightCm * 10,
                    );
                    return (
                      <LogoPanel
                        layer={selectedLayer}
                        faceWidthCm={faceDims.widthMm / 10}
                        faceHeightCm={faceDims.heightMm / 10}
                        onPatch={(patch) => onUpdateLayer(selectedLayer.id, patch)}
                        onRetraceRaster={(patch) => onRetraceRasterLayer(selectedLayer.id, patch)}
                        isCleaningAi={cleaningLogoLayerId === selectedLayer.id}
                        onCleanWithAi={
                          onCleanLogoWithAi ? () => onCleanLogoWithAi(selectedLayer.id) : undefined
                        }
                        onRevertAiLogo={
                          onRevertAiLogo ? () => onRevertAiLogo(selectedLayer.id) : undefined
                        }
                      />
                    );
                  })()
                : null}

              <Button type="button" variant="dark" isFullWidth onClick={() => setActiveStep('qty')}>
                <span>Próximo: Escolher Quantidade</span>
                <ArrowRight className="size-4" />
              </Button>
            </div>
          ) : null}

          {/* ETAPA 3: QUANTIDADE E DESCONTOS */}
          {activeStep === 'qty' ? (
            <div className="space-y-4">
              <div>
                <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-muted">
                  Quantidade (Desconto Progressivo)
                </h2>

                <div className="grid grid-cols-4 gap-2">
                  {qtyOptions.map((q) => {
                    const isActive = state.qty === q;
                    const badgeLabel =
                      q >= 100 ? '-25%' : q >= 50 ? '-18%' : q >= 25 ? '-12%' : 'Padrão';
                    return (
                      <button
                        key={q}
                        type="button"
                        onClick={() => onPatchState({ qty: q })}
                        className={`min-h-12 rounded-xl border-2 px-1.5 py-2 text-center text-xs font-extrabold transition-[border-color,background-color,transform] duration-150 active:scale-[0.97] cursor-pointer ${
                          isActive
                            ? 'border-ink bg-ink text-white'
                            : 'border-border bg-surface text-ink hover:border-kraft'
                        }`}
                      >
                        <div>{q} un</div>
                        <small
                          className={`block text-[10px] font-bold ${
                            isActive ? 'text-status-ok-bg' : 'text-cta'
                          }`}
                        >
                          {badgeLabel}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface-subtle p-3">
                <label htmlFor="customQty" className="mb-1.5 block text-xs font-bold text-ink">
                  Ou digite a quantidade exata (mínimo {material.minQty} un.)
                </label>
                <div className="flex items-center gap-3">
                  <Input
                    id="customQty"
                    type="number"
                    inputMode="numeric"
                    min={material.minQty}
                    max={5000}
                    value={state.qty}
                    onChange={(e) => {
                      const val = Math.round(Number(e.target.value) || material.minQty);
                      onPatchState({ qty: Math.max(material.minQty, Math.min(5000, val)) });
                    }}
                    className="w-32"
                  />
                  <span className="text-xs font-semibold text-muted">
                    Desconto atual:{' '}
                    <strong className="text-cta">{evaluation.quote.discountLabel}</strong>
                  </span>
                </div>

                {nextDiscountTier ? (
                  <p className="mt-2 text-[11px] font-semibold text-kraft-deep">
                    Dica: adicione +{nextDiscountTier.minQty - state.qty} un. (total{' '}
                    {nextDiscountTier.minQty}) para liberar {nextDiscountTier.label} de desconto!
                  </p>
                ) : (
                  <p className="mt-2 text-[11px] font-semibold text-status-ok-fg">
                    Desconto máximo de atacado (-25%) aplicado!
                  </p>
                )}
              </div>

              {warningIssues.length > 0 ? (
                <div className="space-y-1.5">
                  {warningIssues.map((issue) => (
                    <div
                      key={`${issue.code}-${issue.message}`}
                      className="rounded-xl bg-status-warn-bg px-3 py-2 text-xs font-semibold text-status-warn-fg"
                    >
                      {formatCustomerIssue(issue)}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* CARD DE RESUMO E COMPRA NO DESKTOP (SEM SOBREPOSIÇÃO) */}
      <Card className="hidden lg:block">
        <CardContent className="space-y-3 py-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold tabular-nums text-muted">
                {state.qty} un. • R$ {evaluation.quote.unitPriceBrl.toFixed(2).replace('.', ',')} /
                unidade
              </div>
              <div className="text-2xl font-extrabold tracking-tight tabular-nums text-ink">
                R$ {evaluation.quote.totalBrl.toFixed(2).replace('.', ',')}
              </div>
              <div className="mt-0.5 text-xs font-extrabold tabular-nums text-cta">
                R$ {pixTotalBrl.toFixed(2).replace('.', ',')} no Pix ({pixDiscountPercent}% OFF)
              </div>
            </div>

            <div className="text-right text-xs text-muted">
              <strong className="block text-ink">Produção: 2 dias úteis</strong>
              <span>Peso ~{evaluation.quote.weightKg.toFixed(2)} kg</span>
            </div>
          </div>

          <Button
            variant="primary"
            size="lg"
            isFullWidth
            disabled={!evaluation.fitsSheet || evaluation.quote.isBelowMinQty}
            onClick={onAddToCart}
          >
            <ShoppingBag className="size-4" />
            {isEditingCartItem ? 'Atualizar na Sacola' : 'Adicionar à Sacola'}
          </Button>

          {hasDxfExportAccess && onExportDxf ? (
            <Button
              variant="outline"
              size="sm"
              isFullWidth
              isLoading={isExportingDxf}
              disabled={!evaluation.fitsSheet}
              onClick={onExportDxf}
            >
              <Download className="size-4" />
              {isExportingDxf ? 'Gerando DXF...' : 'Baixar .DXF R12 (Teste Admin)'}
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
StudioConfigurator.displayName = 'StudioConfigurator';
