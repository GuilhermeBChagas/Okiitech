'use client';

import { Sliders } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { FormModal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import type { CreaseMode, MaterialSpec } from '@/lib/cad/types';
import { updateAdminMaterial } from '../services/admin-api';

export interface MaterialsCalibrationPanelProps {
  initialMaterials: MaterialSpec[];
}

export function MaterialsCalibrationPanel({ initialMaterials }: MaterialsCalibrationPanelProps) {
  const [materials, setMaterials] = useState<MaterialSpec[]>(initialMaterials);
  const [editing, setEditing] = useState<MaterialSpec | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setIsSaving(true);
    try {
      const { material } = await updateAdminMaterial(editing.code, {
        name: editing.name,
        thicknessMm: editing.thicknessMm,
        kerfMm: editing.kerfMm,
        creaseMode: editing.creaseMode,
        creaseDashMm: editing.creaseDashMm,
        creaseGapMm: editing.creaseGapMm,
        costPerM2: editing.costPerM2,
        weightKgM2: editing.weightKgM2,
        laserSpeedMmS: editing.laserSpeedMmS,
        minQty: editing.minQty,
        minUnitPrice: editing.minUnitPrice,
        safeMarginMm: editing.safeMarginMm,
        active: editing.active,
      });
      setMaterials((prev) => prev.map((m) => (m.code === material.code ? material : m)));
      toast.success(`Material "${material.name}" calibrado e sincronizado!`);
      setEditing(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao salvar calibração.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">
          Calibração de Materiais & Laser
        </h1>
        <p className="mt-1 text-sm text-muted">
          Ajuste espessura, kerf, padrão de vinco, custos e pedido mínimo em milímetros (mm).
          Alterações refletem imediatamente na loja e nos novos .DXF.
        </p>
      </div>

      {/* Cards Mobile */}
      <div className="grid gap-3 md:hidden">
        {materials.map((mat) => (
          <Card key={mat.code}>
            <CardContent className="space-y-3 py-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="size-4 rounded-full border border-border"
                    style={{ backgroundColor: mat.swatchHex }}
                  />
                  <div>
                    <div className="text-sm font-extrabold text-ink">{mat.name}</div>
                    <div className="text-xs text-muted">{mat.code}</div>
                  </div>
                </div>
                <Badge variant={mat.active ? 'ok' : 'neutral'}>
                  {mat.active ? 'Ativo' : 'Inativo'}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-muted">
                <span>
                  Espessura: <strong className="text-ink">{mat.thicknessMm} mm</strong>
                </span>
                <span>
                  Kerf: <strong className="text-ink">{mat.kerfMm} mm</strong>
                </span>
                <span>
                  Custo/m²: <strong className="text-ink">R$ {mat.costPerM2.toFixed(2)}</strong>
                </span>
                <span>
                  Mínimo: <strong className="text-ink">{mat.minQty} un</strong>
                </span>
              </div>
              <Button variant="outline" isFullWidth onClick={() => setEditing({ ...mat })}>
                <Sliders className="size-4" />
                Calibrar
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabela Desktop */}
      <Card className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-bg text-[11px] font-extrabold uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3">Material</th>
                <th className="px-4 py-3">Tipo CAD</th>
                <th className="px-4 py-3">Espessura</th>
                <th className="px-4 py-3">Kerf</th>
                <th className="px-4 py-3">Vinco</th>
                <th className="px-4 py-3">Custo/m²</th>
                <th className="px-4 py-3">Mín. Unid.</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((mat) => (
                <tr key={mat.code} className="border-b border-border/60 even:bg-bg/50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="size-3.5 shrink-0 rounded-full border border-border"
                        style={{ backgroundColor: mat.swatchHex }}
                      />
                      <div>
                        <div className="font-bold text-ink">{mat.name}</div>
                        <div className="text-[11px] text-muted">{mat.code}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-semibold text-muted">{mat.cadType}</td>
                  <td className="px-4 py-3 font-bold text-ink">{mat.thicknessMm} mm</td>
                  <td className="px-4 py-3 font-bold text-ink">{mat.kerfMm} mm</td>
                  <td className="px-4 py-3 text-muted">
                    {mat.cadType === 'fold'
                      ? mat.creaseMode === 'dashed'
                        ? `Tracejado (${mat.creaseDashMm}/${mat.creaseGapMm})`
                        : 'Contínuo'
                      : 'N/A'}
                  </td>
                  <td className="px-4 py-3 font-bold text-ink">
                    R$ {mat.costPerM2.toFixed(2).replace('.', ',')}
                  </td>
                  <td className="px-4 py-3 text-ink">{mat.minQty} un</td>
                  <td className="px-4 py-3">
                    <Badge variant={mat.active ? 'ok' : 'neutral'}>
                      {mat.active ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="outline" size="sm" onClick={() => setEditing({ ...mat })}>
                      <Sliders className="size-3.5" />
                      Calibrar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <FormModal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Calibrar ${editing.name}` : ''}
        subtitle={editing ? `Código: ${editing.code} • Engenharia: ${editing.cadType}` : undefined}
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              form="material-calibration-form"
              variant="primary"
              isLoading={isSaving}
            >
              Salvar Calibração
            </Button>
          </div>
        }
      >
        {editing ? (
          <form id="material-calibration-form" onSubmit={handleSave} className="space-y-4">
            <Input
              label="Nome exibido na loja"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              required
            />

            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Espessura (mm)"
                type="number"
                step="0.1"
                value={editing.thicknessMm}
                onChange={(e) =>
                  setEditing({ ...editing, thicknessMm: Number(e.target.value) || 0 })
                }
                required
              />
              <Input
                label="Kerf Laser (mm)"
                type="number"
                step="0.01"
                value={editing.kerfMm}
                onChange={(e) => setEditing({ ...editing, kerfMm: Number(e.target.value) || 0 })}
                required
              />
              <Input
                label="Margem Segura (mm)"
                type="number"
                step="0.5"
                value={editing.safeMarginMm}
                onChange={(e) =>
                  setEditing({ ...editing, safeMarginMm: Number(e.target.value) || 8 })
                }
                required
              />
            </div>

            {editing.cadType === 'fold' ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <Select
                  label="Modo de Vinco"
                  value={editing.creaseMode}
                  onChange={(e) =>
                    setEditing({ ...editing, creaseMode: e.target.value as CreaseMode })
                  }
                  options={[
                    { value: 'continuous', label: 'Contínuo (baixa potência)' },
                    { value: 'dashed', label: 'Picotado (tracejado)' },
                  ]}
                />
                <Input
                  label="Traço Vinco (mm)"
                  type="number"
                  step="0.5"
                  value={editing.creaseDashMm}
                  onChange={(e) =>
                    setEditing({ ...editing, creaseDashMm: Number(e.target.value) || 3 })
                  }
                />
                <Input
                  label="Vão Vinco (mm)"
                  type="number"
                  step="0.5"
                  value={editing.creaseGapMm}
                  onChange={(e) =>
                    setEditing({ ...editing, creaseGapMm: Number(e.target.value) || 2 })
                  }
                />
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Custo Base / m² (R$)"
                type="number"
                step="0.1"
                value={editing.costPerM2}
                onChange={(e) => setEditing({ ...editing, costPerM2: Number(e.target.value) || 0 })}
                required
              />
              <Input
                label="Peso / m² (kg)"
                type="number"
                step="0.01"
                value={editing.weightKgM2}
                onChange={(e) =>
                  setEditing({ ...editing, weightKgM2: Number(e.target.value) || 0 })
                }
                required
              />
              <Input
                label="Velocidade Laser (mm/s)"
                type="number"
                step="1"
                value={editing.laserSpeedMmS}
                onChange={(e) =>
                  setEditing({ ...editing, laserSpeedMmS: Number(e.target.value) || 1 })
                }
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Pedido Mínimo (un)"
                type="number"
                step="1"
                value={editing.minQty}
                onChange={(e) =>
                  setEditing({ ...editing, minQty: Math.max(1, Number(e.target.value) || 1) })
                }
                required
              />
              <Input
                label="Preço Mín. Unitário (R$)"
                type="number"
                step="0.1"
                value={editing.minUnitPrice}
                onChange={(e) =>
                  setEditing({ ...editing, minUnitPrice: Number(e.target.value) || 1 })
                }
                required
              />
            </div>

            <label className="flex min-h-11 items-center gap-2.5 rounded-xl border border-border bg-bg px-3.5 text-sm font-bold text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={editing.active}
                onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                className="size-4 accent-ink"
              />
              Material ativo na loja pública
            </label>
          </form>
        ) : null}
      </FormModal>
    </div>
  );
}
MaterialsCalibrationPanel.displayName = 'MaterialsCalibrationPanel';
