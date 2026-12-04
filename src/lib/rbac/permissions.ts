/**
 * Chaves granulares de permissão do sistema (RBAC Default Deny).
 * Novos módulos e rotas nascem bloqueados e exigem concessão explícita.
 */
export type PermissionKey =
  | 'admin.access'
  | 'orders.view'
  | 'orders.update_status'
  | 'dxf.generate'
  | 'dxf.download'
  | 'cad.lab'
  | 'cut_batches.view'
  | 'cut_batches.manage'
  | 'materials.calibrate'
  | 'settings.manage'
  | 'rbac.manage';

export const ALL_PERMISSION_KEYS: readonly PermissionKey[] = [
  'admin.access',
  'orders.view',
  'orders.update_status',
  'dxf.generate',
  'dxf.download',
  'cad.lab',
  'cut_batches.view',
  'cut_batches.manage',
  'materials.calibrate',
  'settings.manage',
  'rbac.manage',
];

export const PERMISSION_LABELS: Record<PermissionKey, { title: string; module: string }> = {
  'admin.access': { title: 'Acessar painel /admin', module: 'Admin' },
  'orders.view': { title: 'Ver fila de produção', module: 'Pedidos' },
  'orders.update_status': { title: 'Atualizar status e rastreio', module: 'Pedidos' },
  'dxf.generate': { title: 'Gerar/testar .DXF R12', module: 'CAD / DXF' },
  'dxf.download': { title: 'Baixar .DXF privado de pedidos', module: 'CAD / DXF' },
  'cad.lab': { title: 'Acessar Bancada CAD Lab', module: 'CAD / DXF' },
  'cut_batches.view': { title: 'Ver planos de corte e histórico de lotes', module: 'Produção' },
  'cut_batches.manage': {
    title: 'Criar lotes de corte otimizados e mover pedidos para Em Corte',
    module: 'Produção',
  },
  'materials.calibrate': { title: 'Calibrar materiais e kerf', module: 'Oficina' },
  'settings.manage': { title: 'Editar parâmetros globais da máquina', module: 'Oficina' },
  'rbac.manage': { title: 'Gerenciar papéis e permissões', module: 'Segurança' },
};

/**
 * Contexto autenticado do ator atual.
 * Apenas `role === 'admin'` recebe autorização implícita em código;
 * demais papéis dependem exclusivamente do array dinâmico `permissions`.
 */
export interface ActorContext {
  id: string;
  email?: string;
  fullName?: string;
  role: string;
  permissions: readonly PermissionKey[];
}

/**
 * Erro padrão para bloqueio RBAC (HTTP 403 Forbidden).
 */
export class ForbiddenError extends Error {
  public readonly statusCode = 403;

  constructor(message = 'Acesso negado: permissão insuficiente.') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

/**
 * Verifica autorização segundo o princípio Default Deny:
 * - Sem ator autenticado -> false
 * - Papel supremo `admin` -> true
 * - Qualquer outro papel -> somente se possuir a chave em `actor.permissions` (dado dinâmico)
 */
export function hasPermission(actor: ActorContext | null, permission: PermissionKey): boolean {
  if (!actor) return false;
  if (actor.role === 'admin') return true;
  return actor.permissions.includes(permission);
}

/**
 * Garante autorização no servidor ou lança `ForbiddenError` (403).
 */
export function assertPermission(actor: ActorContext | null, permission: PermissionKey): void {
  if (!hasPermission(actor, permission)) {
    throw new ForbiddenError(`Acesso negado para a permissão "${permission}".`);
  }
}

/**
 * Filtra strings vindas do banco garantindo apenas `PermissionKey` conhecidas.
 */
export function normalizePermissionKeys(raw: readonly string[]): PermissionKey[] {
  const validSet = new Set<string>(ALL_PERMISSION_KEYS);
  return raw.filter((item): item is PermissionKey => validSet.has(item));
}
