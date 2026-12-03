'use client';

import { AlertTriangle, CheckCircle2, Download, RotateCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { BOX_MODELS, DEFAULT_MATERIALS } from '@/config/app';
import { STORE_FONTS } from '@/config/fonts';
import type { BoxModelSlug, CreaseMode, FaceKey, LidStyle } from '@/lib/cad/types';
import { useCadLab } from '../hooks/use-cad-lab';

export function CadLabWorkbench() {
  const {
    form,
    setForm,
    preview,
    isLoadingPreview,
    isExporting,
    errorMsg,
    handleModelChange,
    handleMaterialChange,
    handleExportDxf,
    handleUploadLogo,
    handleRemoveLogo,
  } = useCadLab(true);

  const activeMat =
    DEFAULT_MATERIALS.find((m) => m.code === form.materialCode) ?? DEFAULT_MATERIALS[0]!;
  const isMdf = activeMat.cadType === 'finger_joint';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">Bancada CAD / DXF R12</h1>
        <p className="mt-1 text-sm text-muted">
          Validação vetorial em milímetros para SmartCarve (GRAVACAO, VINCO e CORTE).
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.32fr_1fr] lg:items-start">
        {/* ESQUERDA: VISUALIZADOR SVG DAS CAMADAS DXF */}
        <Card isSticky className="overflow-hidden">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="text-cad-cut">● Corte (ACI 1)</span>
              <span className="text-cad-crease">● Vinco (ACI 5)</span>
              <span className="text-cad-engrave">● Gravação (ACI 3)</span>
            </div>
            <div className="flex items-center gap-2">
              {preview?.wasRotated90 ? (
                <Badge variant="kraft">
                  <RotateCw className="size-3" />
                  Rotacionado 90° auto
                </Badge>
              ) : null}
              {isLoadingPreview ? <Badge variant="neutral">Atualizando...</Badge> : null}
            </div>
          </CardHeader>

          <div className="flex min-h-80 items-center justify-center bg-surface p-4 sm:min-h-[460px]">
            {errorMsg ? (
              <div className="rounded-xl bg-status-err-bg p-4 text-sm font-semibold text-status-err-fg">
                {errorMsg}
              </div>
            ) : preview?.svgPreview ? (
              <div
                className="h-full w-full max-h-[460px] [&>svg]:h-full [&>svg]:max-h-[440px] [&>svg]:w-full"
                // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG gerado internamente pelo motor CAD
                dangerouslySetInnerHTML={{ __html: preview.svgPreview }}
              />
            ) : (
              <p className="text-sm text-muted">Carregando prévia vetorial...</p>
            )}
          </div>

          <div className="border-t border-border bg-surface-subtle px-4 py-3 text-xs text-muted">
            {preview ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Molde:{' '}
                  <strong className="text-ink">
                    {preview.boundingBox.width.toFixed(1)} × {preview.boundingBox.height.toFixed(1)}{' '}
                    mm
                  </strong>{' '}
                  (Área útil {preview.usableSheetMm.width}×{preview.usableSheetMm.height} mm)
                </span>
                <span>
                  Corte {preview.lengthsMm.cutMm.toFixed(0)} mm • Laser ~
                  {preview.quote.laserTimeMin.toFixed(2)} min
                </span>
              </div>
            ) : null}

            {preview ? (
              <div className="mt-2.5 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold">
                  {preview.fitsSheet ? (
                    <span className="inline-flex items-center gap-1 text-status-ok-fg">
                      <CheckCircle2 className="size-4" />
                      Compatível com folha/mesa • Unitário est. R${' '}
                      {preview.quote.unitPriceBrl.toFixed(2).replace('.', ',')} • Peso pacote:{' '}
                      {preview.quote.weightKg.toFixed(2)} kg ({form.qty} un.)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-status-err-fg">
                      <AlertTriangle className="size-4" />
                      Excede área útil configurada — exportação bloqueada.
                    </span>
                  )}
                </div>

                {preview.issues.map((issue) => (
                  <div
                    key={`${issue.code}-${issue.message}`}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                      issue.severity === 'error'
                        ? 'bg-status-err-bg text-status-err-fg'
                        : 'bg-status-warn-bg text-status-warn-fg'
                    }`}
                  >
                    {issue.message}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </Card>

        {/* DIREITA: PAINEL DE PARÂMETROS E CALIBRAÇÃO */}
        <Card>
          <CardContent className="space-y-5">
            {/* 1. MODELO */}
            <section className="border-b border-border pb-4">
              <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-muted">
                1. Modelo da Embalagem
              </h2>
              <Select
                value={form.modelSlug}
                onChange={(e) => handleModelChange(e.target.value as BoxModelSlug)}
              >
                {BOX_MODELS.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </section>

            {/* 2. MATERIAL */}
            <section className="border-b border-border pb-4">
              <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-muted">
                2. Material (
                {activeMat.cadType === 'finger_joint' ? 'Finger Joint' : 'Dobras + Vinco'})
              </h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {DEFAULT_MATERIALS.map((mat) => {
                  const isActive = mat.code === form.materialCode;
                  return (
                    <button
                      key={mat.code}
                      type="button"
                      onClick={() => handleMaterialChange(mat.code)}
                      className={`flex min-h-11 items-center gap-2.5 rounded-xl border-2 p-2.5 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'border-ink bg-kraft-soft/50'
                          : 'border-border bg-surface hover:border-kraft'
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
                        <small className="block text-[11px] text-muted">
                          {mat.thicknessMm.toFixed(1)} mm • Kerf {mat.kerfMm.toFixed(2)} mm
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3. MEDIDAS EXTERNAS (CM) */}
            <section className="border-b border-border pb-4">
              <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-muted">
                3. Medidas Externas (em cm)
              </h2>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="inW" className="mb-1 block text-xs font-semibold text-muted">
                    Largura
                  </label>
                  <Input
                    id="inW"
                    type="number"
                    min={4}
                    max={80}
                    step={0.5}
                    value={form.widthCm}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, widthCm: Math.max(4, Number(e.target.value) || 4) }))
                    }
                  />
                </div>
                <div>
                  <label htmlFor="inD" className="mb-1 block text-xs font-semibold text-muted">
                    Profund.
                  </label>
                  <Input
                    id="inD"
                    type="number"
                    min={4}
                    max={80}
                    step={0.5}
                    value={form.depthCm}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, depthCm: Math.max(4, Number(e.target.value) || 4) }))
                    }
                  />
                </div>
                <div>
                  <label htmlFor="inH" className="mb-1 block text-xs font-semibold text-muted">
                    Altura
                  </label>
                  <Input
                    id="inH"
                    type="number"
                    min={3}
                    max={50}
                    step={0.5}
                    value={form.heightCm}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, heightCm: Math.max(3, Number(e.target.value) || 3) }))
                    }
                  />
                </div>
              </div>
            </section>

            {/* 4. CALIBRAÇÃO DA MÁQUINA */}
            <section className="border-b border-border pb-4">
              <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-muted">
                4. Calibração SmartCarve (mm)
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="inKerf" className="mb-1 block text-xs font-semibold text-muted">
                    Kerf (mm)
                  </label>
                  <Input
                    id="inKerf"
                    type="number"
                    min={0}
                    max={0.8}
                    step={0.01}
                    value={form.kerfMm}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, kerfMm: Math.max(0, Number(e.target.value) || 0) }))
                    }
                  />
                </div>

                {isMdf ? (
                  <div>
                    <label htmlFor="inLid" className="mb-1 block text-xs font-semibold text-muted">
                      Estilo da Tampa MDF
                    </label>
                    <Select
                      id="inLid"
                      value={form.lidStyle}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, lidStyle: e.target.value as LidStyle }))
                      }
                    >
                      <option value="flat">Lisa (Flat)</option>
                      <option value="inset">Com Trava Interna (Inset)</option>
                    </Select>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="inCrease"
                      className="mb-1 block text-xs font-semibold text-muted"
                    >
                      Modo de Vinco
                    </label>
                    <Select
                      id="inCrease"
                      value={form.creaseMode}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, creaseMode: e.target.value as CreaseMode }))
                      }
                    >
                      <option value="continuous">Contínuo (baixa potência)</option>
                      <option value="dashed">Picotado (tracejado)</option>
                    </Select>
                  </div>
                )}
              </div>

              {!isMdf && form.creaseMode === 'dashed' ? (
                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="inDash" className="mb-1 block text-xs font-semibold text-muted">
                      Traço (mm)
                    </label>
                    <Input
                      id="inDash"
                      type="number"
                      min={1}
                      max={20}
                      step={0.5}
                      value={form.creaseDashMm}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          creaseDashMm: Math.max(1, Number(e.target.value) || 3),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="inGap" className="mb-1 block text-xs font-semibold text-muted">
                      Espaço (mm)
                    </label>
                    <Input
                      id="inGap"
                      type="number"
                      min={1}
                      max={20}
                      step={0.5}
                      value={form.creaseGapMm}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          creaseGapMm: Math.max(1, Number(e.target.value) || 2),
                        }))
                      }
                    />
                  </div>
                </div>
              ) : null}
            </section>

            {/* 5. TEXTO VETORIAL OPENTYPE.JS */}
            <section className="space-y-3">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted">
                5. Texto Gravado a Laser (opentype.js → POLYLINE 70=1)
              </h2>
              <Textarea
                value={form.text}
                onChange={(e) => setForm((p) => ({ ...p, text: e.target.value }))}
                placeholder="Digite o texto em uma ou mais linhas"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="inFont" className="mb-1 block text-xs font-semibold text-muted">
                    Fonte (.TTF)
                  </label>
                  <Select
                    id="inFont"
                    value={form.fontId}
                    onChange={(e) => setForm((p) => ({ ...p, fontId: e.target.value }))}
                  >
                    {STORE_FONTS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <label htmlFor="inFace" className="mb-1 block text-xs font-semibold text-muted">
                    Face
                  </label>
                  <Select
                    id="inFace"
                    value={form.face}
                    onChange={(e) => setForm((p) => ({ ...p, face: e.target.value as FaceKey }))}
                  >
                    <option value="top">Tampa (top)</option>
                    <option value="front">Frente (front)</option>
                    <option value="back">Trás (back)</option>
                    <option value="left">Lateral Esq. (left)</option>
                    <option value="right">Lateral Dir. (right)</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs font-semibold text-muted">
                <label className="block">
                  Tamanho ({form.sizePercent}%)
                  <input
                    type="range"
                    min={20}
                    max={170}
                    value={form.sizePercent}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, sizePercent: Number(e.target.value) }))
                    }
                    className="mt-1 w-full accent-ink"
                  />
                </label>
                <label className="block">
                  Rotação ({form.rotationDeg}°)
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    value={form.rotationDeg}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, rotationDeg: Number(e.target.value) }))
                    }
                    className="mt-1 w-full accent-ink"
                  />
                </label>
              </div>
            </section>

            {/* 6. LOGO VETORIAL OPCIONAL */}
            <section className="space-y-2.5 border-t border-border pt-4">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted">
                6. Logo Vetorial (Opcional no DXF)
              </h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-border bg-surface px-3 text-xs font-bold text-ink hover:border-ink">
                  📤 Enviar .SVG/.PNG/.JPG
                  <input
                    type="file"
                    accept=".svg,image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadLogo(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                {form.logo ? (
                  <Button variant="outline" size="sm" onClick={handleRemoveLogo}>
                    Remover Logo
                  </Button>
                ) : null}
              </div>

              {form.logo ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="cadLogoFace"
                      className="mb-1 block text-xs font-semibold text-muted"
                    >
                      Face da Logo ({form.logo.segCount} seg.)
                    </label>
                    <Select
                      id="cadLogoFace"
                      value={form.logo.face}
                      onChange={(e) =>
                        setForm((p) =>
                          p.logo
                            ? { ...p, logo: { ...p.logo, face: e.target.value as FaceKey } }
                            : p,
                        )
                      }
                    >
                      <option value="top">Tampa (top)</option>
                      <option value="front">Frente (front)</option>
                      <option value="back">Trás (back)</option>
                      <option value="left">Lateral Esq. (left)</option>
                      <option value="right">Lateral Dir. (right)</option>
                    </Select>
                  </div>
                  <label className="block text-xs font-semibold text-muted">
                    Tamanho Logo ({form.logo.sizePercent}%)
                    <input
                      type="range"
                      min={15}
                      max={85}
                      value={form.logo.sizePercent}
                      onChange={(e) =>
                        setForm((p) =>
                          p.logo
                            ? { ...p, logo: { ...p.logo, sizePercent: Number(e.target.value) } }
                            : p,
                        )
                      }
                      className="mt-2 w-full accent-ink"
                    />
                  </label>
                </div>
              ) : null}
            </section>

            <Button
              variant="primary"
              size="lg"
              isFullWidth
              isLoading={isExporting}
              disabled={!preview?.fitsSheet}
              onClick={handleExportDxf}
            >
              <Download className="size-4" />
              {isExporting ? 'Gerando DXF...' : 'Baixar .DXF R12 (SmartCarve)'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
CadLabWorkbench.displayName = 'CadLabWorkbench';
