import { z } from 'zod';
import type { NestedSheet, NestPlacement } from '@/lib/cad/nesting';
import {
  boxModelSlugSchema,
  faceKeySchema,
  lidStyleSchema,
  logoEngravingSchema,
  textEngravingSchema,
} from '@/lib/cad/types';
import { ALL_PERMISSION_KEYS, type PermissionKey } from '@/lib/rbac/permissions';

export const orderStatusSchema = z.enum(['pending', 'paid', 'cutting', 'shipped', 'canceled']);

export const orderStatusUpdateSchema = z.object({
  status: orderStatusSchema,
  trackingCode: z.string().trim().max(120).nullable().optional(),
});

export const materialUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  thicknessMm: z.number().min(0.1).max(30),
  kerfMm: z.number().min(0).max(1.5),
  creaseMode: z.enum(['continuous', 'dashed']),
  creaseDashMm: z.number().min(0.5).max(30),
  creaseGapMm: z.number().min(0.5).max(30),
  costPerM2: z.number().min(0.1).max(5000),
  weightKgM2: z.number().min(0.01).max(50),
  laserSpeedMmS: z.number().min(1).max(300),
  minQty: z.number().int().min(1).max(1000),
  minUnitPrice: z.number().min(0.5).max(10000),
  safeMarginMm: z.number().min(2).max(40),
  active: z.boolean(),
});

export const systemSettingsUpdateSchema = z.object({
  paper_sheet_w_mm: z.number().min(200).max(3000),
  paper_sheet_h_mm: z.number().min(200).max(3000),
  paper_margin_mm: z.number().min(0).max(100),
  mdf_max_w_mm: z.number().min(200).max(3000),
  mdf_max_h_mm: z.number().min(200).max(3000),
  min_text_height_mm: z.number().min(1.5).max(20),
  laser_cost_per_min: z.number().min(0.05).max(100),
  default_margin_multiplier: z.number().min(1).max(20),
  packaging_weight_kg: z.number().min(0).max(10),
  pix_discount_percent: z.number().min(0).max(50),
  ai_daily_limit_per_user: z.number().int().min(0).max(100),
  ai_daily_budget_brl: z.number().min(0).max(5000),
});

const permissionKeySchema = z.enum(ALL_PERMISSION_KEYS as [PermissionKey, ...PermissionKey[]]);

export const rbacTogglePermissionSchema = z.object({
  action: z.literal('toggle_permission'),
  roleCode: z.string().trim().min(2).max(40),
  permissionKey: permissionKeySchema,
  enabled: z.boolean(),
});

export const rbacCreateRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{2,32}$/, 'Código deve ter 2-32 caracteres (a-z, 0-9, _ ou -).'),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(180).default(''),
});

export const rbacUpdateUserRoleSchema = z.object({
  action: z.literal('update_user_role'),
  userId: z.string().uuid(),
  roleCode: z.string().trim().min(2).max(40),
});

export const rbacPatchSchema = z.discriminatedUnion('action', [
  rbacTogglePermissionSchema,
  rbacUpdateUserRoleSchema,
]);

const storedTextLayerSchema = textEngravingSchema.extend({
  kind: z.literal('text'),
  style: z.enum(['line', 'fill']).optional(),
});

const storedLogoLayerSchema = logoEngravingSchema.extend({
  kind: z.literal('logo'),
  style: z.enum(['line', 'fill']).optional(),
});

export const orderItemCustomizationSchema = z.union([
  z.object({
    version: z.literal(2),
    layers: z.array(z.discriminatedUnion('kind', [storedTextLayerSchema, storedLogoLayerSchema])),
  }),
  z.object({
    text: z.string().optional(),
    fontId: z.string().optional(),
    face: faceKeySchema.optional(),
    sizePercent: z.number().optional(),
    posXPercent: z.number().optional(),
    posYPercent: z.number().optional(),
    rotationDeg: z.number().optional(),
  }),
]);

export const createTestOrderSchema = z.object({
  modelSlug: boxModelSlugSchema.default('tampa-articulada'),
  materialCode: z.string().min(1).default('kraft'),
  widthMm: z.number().min(30).max(900).default(120),
  depthMm: z.number().min(30).max(900).default(90),
  heightMm: z.number().min(20).max(600).default(60),
  lidStyle: lidStyleSchema.default('flat'),
  qty: z.number().int().min(1).max(1000).default(25),
});

export const MAX_CUT_BATCH_ITEMS = 100;

export const cutBatchSheetConfigSchema = z.object({
  widthMm: z.number().min(100).max(5000),
  heightMm: z.number().min(100).max(5000),
  marginMm: z.number().min(0).max(100),
  gapMm: z.number().min(0).max(50),
});

export const cutBatchPreviewSchema = z.object({
  orderItemIds: z.array(z.string().uuid()).min(1).max(MAX_CUT_BATCH_ITEMS),
  mdfMode: z.enum(['by_part', 'by_box']).default('by_part'),
  /** Campos omitidos usam o padrão do tipo de material (configurações da máquina). */
  sheet: cutBatchSheetConfigSchema.partial().optional(),
});

export const createCutBatchSchema = cutBatchPreviewSchema.extend({
  moveOrdersToCutting: z.boolean().default(false),
});

export const updateCutBatchSchema = z.object({
  action: z.enum(['mark_cutting', 'mark_done', 'cancel']),
});

export type CutBatchStatus = 'draft' | 'in_cutting' | 'done' | 'canceled';

export interface CutBatchPreviewDto {
  materialCode: string;
  materialName: string;
  cadType: 'fold' | 'finger_joint';
  mdfMode: 'by_part' | 'by_box';
  sheet: { widthMm: number; heightMm: number; marginMm: number; gapMm: number };
  sheets: NestedSheet[];
  unplaced: { label: string; reason: string }[];
  totalParts: number;
  totalUtilizationPct: number;
  items: { orderItemId: string; orderId: number; label: string; qty: number }[];
}

export interface CutBatchRecord {
  id: string;
  materialCode: string;
  mdfMode: 'by_part' | 'by_box';
  sheetWidthMm: number;
  sheetHeightMm: number;
  marginMm: number;
  gapMm: number;
  status: CutBatchStatus;
  sheetsCount: number;
  totalParts: number;
  utilizationPct: number;
  createdAt: string;
}

export interface CutBatchDetail extends CutBatchRecord {
  items: { orderItemId: string; orderId: number; qty: number }[];
  sheets: {
    index: number;
    utilizationPct: number;
    partsCount: number;
    placements: NestPlacement[];
    hasDxf: boolean;
  }[];
}

export interface AdminOrderItem {
  id: string;
  modelSlug: string;
  materialCode: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  lidStyle: string;
  qty: number;
  unitPriceBrl: number;
  dxfStoragePath: string | null;
  dxfError: string | null;
  customizationSummary: string;
}

export interface AdminOrderRecord {
  id: number;
  userId: string;
  customerEmail: string;
  customerName: string;
  status: z.infer<typeof orderStatusSchema>;
  totalBrl: number;
  paymentMethod: string | null;
  shippingService: string | null;
  shippingAddress: {
    recipientName?: string;
    zipCode?: string;
    street?: string;
    number?: string;
    complement?: string;
    neighborhood?: string;
    city?: string;
    state?: string;
  } | null;
  trackingCode: string | null;
  createdAt: string;
  items: AdminOrderItem[];
}

export interface SystemSettingsValues {
  paper_sheet_w_mm: number;
  paper_sheet_h_mm: number;
  paper_margin_mm: number;
  mdf_max_w_mm: number;
  mdf_max_h_mm: number;
  min_text_height_mm: number;
  laser_cost_per_min: number;
  default_margin_multiplier: number;
  packaging_weight_kg: number;
  pix_discount_percent: number;
  ai_daily_limit_per_user: number;
  ai_daily_budget_brl: number;
}

export interface RbacRoleRecord {
  code: string;
  name: string;
  description: string;
  isSystem: boolean;
}

export interface RbacPermissionRecord {
  key: PermissionKey;
  module: string;
  description: string;
}

export interface RbacUserRecord {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

export interface RbacStatePayload {
  roles: RbacRoleRecord[];
  permissions: RbacPermissionRecord[];
  rolePermissions: { roleCode: string; permissionKey: PermissionKey }[];
  users: RbacUserRecord[];
}
