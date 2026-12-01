import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import type { ActorContext, PermissionKey } from './permissions';

export const ADMIN_DEV_COOKIE_NAME = 'caixalab_admin_session';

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
 * Comparação em tempo constante para segredos de sessão.
 */
export function isSecretMatch(
  provided: string | null | undefined,
  expected: string | undefined,
): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Resolve o ator administrativo na Fase 1 (antes do Supabase Auth na Fase 3).
 * Lê o cookie HttpOnly ou header `x-admin-dev-secret` contra `ADMIN_DEV_SECRET`.
 * Em produção sem Supabase Auth configurado, retorna `null` (Default Deny).
 */
export function resolveDevAdminActorFromToken(
  token: string | null | undefined,
): ActorContext | null {
  if (process.env.NODE_ENV === 'production') {
    return null;
  }
  const expected = process.env.ADMIN_DEV_SECRET;
  if (!isSecretMatch(token, expected)) {
    return null;
  }
  return {
    id: 'dev-admin',
    role: 'admin',
    permissions: [],
  };
}

/**
 * Extrai credencial administrativa de uma requisição Next.js (`NextRequest`).
 */
export function resolveActorFromRequest(request: NextRequest): ActorContext | null {
  const cookieToken = request.cookies.get(ADMIN_DEV_COOKIE_NAME)?.value;
  const headerToken = request.headers.get('x-admin-dev-secret');
  return resolveDevAdminActorFromToken(cookieToken ?? headerToken);
}
