import { describe, expect, it } from 'vitest';
import {
  createCutBatchSchema,
  cutBatchPreviewSchema,
  materialUpdateSchema,
  orderItemCustomizationSchema,
  orderStatusUpdateSchema,
  rbacCreateRoleSchema,
  systemSettingsUpdateSchema,
  updateCutBatchSchema,
} from '../types';

describe('Lotes de corte (nesting) — schemas Zod', () => {
  const uuid = '3f6c2a56-1c1a-4d27-9a0e-8c9d6b2f5a11';

  it('aplica padrões (by_part, sem chapa customizada) e aceita chapa parcial', () => {
    const parsed = cutBatchPreviewSchema.safeParse({ orderItemIds: [uuid] });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.mdfMode).toBe('by_part');
      expect(parsed.data.sheet).toBeUndefined();
    }

    const partial = cutBatchPreviewSchema.safeParse({
      orderItemIds: [uuid],
      mdfMode: 'by_box',
      sheet: { widthMm: 600 },
    });
    expect(partial.success).toBe(true);
  });

  it('rejeita ids inválidos, lista vazia e chapa fora dos limites', () => {
    expect(cutBatchPreviewSchema.safeParse({ orderItemIds: [] }).success).toBe(false);
    expect(cutBatchPreviewSchema.safeParse({ orderItemIds: ['abc'] }).success).toBe(false);
    expect(
      cutBatchPreviewSchema.safeParse({ orderItemIds: [uuid], sheet: { widthMm: 10 } }).success,
    ).toBe(false);
  });

  it('cria lote com moveOrdersToCutting=false por padrão e valida ações de status', () => {
    const created = createCutBatchSchema.parse({ orderItemIds: [uuid] });
    expect(created.moveOrdersToCutting).toBe(false);
    expect(updateCutBatchSchema.safeParse({ action: 'mark_done' }).success).toBe(true);
    expect(updateCutBatchSchema.safeParse({ action: 'delete' }).success).toBe(false);
  });
});

describe('Admin Zod Schemas (Fase 3)', () => {
  it('valida atualização de calibração de material', () => {
    const parsed = materialUpdateSchema.safeParse({
      name: 'MDF 3mm Branco',
      thicknessMm: 3,
      kerfMm: 0.16,
      creaseMode: 'continuous',
      creaseDashMm: 3,
      creaseGapMm: 2,
      costPerM2: 46,
      weightKgM2: 2.4,
      laserSpeedMmS: 14,
      minQty: 1,
      minUnitPrice: 9.9,
      safeMarginMm: 10,
      active: true,
    });
    expect(parsed.success).toBe(true);
  });

  it('rejeita kerf fora da faixa física segura', () => {
    const parsed = materialUpdateSchema.safeParse({
      name: 'Kraft',
      thicknessMm: 0.4,
      kerfMm: 4.5,
      creaseMode: 'continuous',
      creaseDashMm: 3,
      creaseGapMm: 2,
      costPerM2: 9.5,
      weightKgM2: 0.3,
      laserSpeedMmS: 35,
      minQty: 10,
      minUnitPrice: 2.9,
      safeMarginMm: 8,
      active: true,
    });
    expect(parsed.success).toBe(false);
  });

  it('valida status e rastreio de pedido', () => {
    expect(
      orderStatusUpdateSchema.safeParse({
        status: 'shipped',
        trackingCode: 'BR123456789BR',
      }).success,
    ).toBe(true);
    expect(orderStatusUpdateSchema.safeParse({ status: 'invalido' }).success).toBe(false);
  });

  it('valida personalização multi-camadas v2 em order_items', () => {
    const parsed = orderItemCustomizationSchema.safeParse({
      version: 2,
      layers: [
        {
          kind: 'text',
          face: 'top',
          text: 'CAFÉ',
          fontId: 'montserrat',
          style: 'fill',
          sizePercent: 85,
          posXPercent: 50,
          posYPercent: 50,
          rotationDeg: 0,
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it('valida código de novo papel RBAC em snake/kebab-case', () => {
    expect(
      rbacCreateRoleSchema.safeParse({
        code: 'supervisor_corte',
        name: 'Supervisor de Corte',
      }).success,
    ).toBe(true);
    expect(
      rbacCreateRoleSchema.safeParse({
        code: 'Papel Inválido!',
        name: 'Teste',
      }).success,
    ).toBe(false);
  });

  it('valida configurações globais da máquina', () => {
    expect(
      systemSettingsUpdateSchema.safeParse({
        paper_sheet_w_mm: 660,
        paper_sheet_h_mm: 960,
        paper_margin_mm: 10,
        mdf_max_w_mm: 640,
        mdf_max_h_mm: 940,
        min_text_height_mm: 3.5,
        laser_cost_per_min: 1.85,
        default_margin_multiplier: 2.45,
        packaging_weight_kg: 0.15,
        pix_discount_percent: 5,
        ai_daily_limit_per_user: 3,
        ai_daily_budget_brl: 20,
      }).success,
    ).toBe(true);
  });
});
