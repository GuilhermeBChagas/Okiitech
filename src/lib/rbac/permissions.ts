/**
 * Chaves granulares de permissão do sistema (RBAC Default Deny).
 * Novos módulos e rotas nascem bloqueados e exigem concessão explícita.
 */
export type PermissionKey =
  | 'admin.access'
  | 'cad.lab'
  | 'dxf.generate'
  | 'dxf.download'
  | 'materials.calibrate';

/**
 * Contexto autenticado do ator atual.
 * Apenas `role === 'admin'` recebe autorização implícita em código;
 * demais papéis dependem exclusivamente do array dinâmico `permissions`.
 */
export interface ActorContext {
  id: string;
  role: string;
  permissions: readonly PermissionKey[];
}
