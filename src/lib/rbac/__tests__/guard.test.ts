import { describe, expect, it } from 'vitest';
import {
  ALL_PERMISSION_KEYS,
  assertPermission,
  ForbiddenError,
  hasPermission,
  normalizePermissionKeys,
} from '../permissions';

describe('RBAC Default Deny Guard', () => {
  it('bloqueia ator nulo (Default Deny) para todas as chaves', () => {
    for (const key of ALL_PERMISSION_KEYS) {
      expect(hasPermission(null, key)).toBe(false);
    }
    expect(() => assertPermission(null, 'dxf.generate')).toThrow(ForbiddenError);
  });

  it('bloqueia papel operator sem permissão dinâmica concedida', () => {
    const operatorSemPermissao = {
      id: 'u-1',
      role: 'operator',
      permissions: [] as const,
    };
    for (const key of ALL_PERMISSION_KEYS) {
      expect(hasPermission(operatorSemPermissao, key)).toBe(false);
    }
    expect(() => assertPermission(operatorSemPermissao, 'admin.access')).toThrow(ForbiddenError);
  });

  it('autoriza papel não-admin somente quando possui a permissão dinâmica', () => {
    const operatorComPermissao = {
      id: 'u-2',
      role: 'operator',
      permissions: ['admin.access', 'orders.view', 'dxf.download'] as const,
    };
    expect(hasPermission(operatorComPermissao, 'admin.access')).toBe(true);
    expect(hasPermission(operatorComPermissao, 'orders.view')).toBe(true);
    expect(hasPermission(operatorComPermissao, 'dxf.download')).toBe(true);
    expect(hasPermission(operatorComPermissao, 'materials.calibrate')).toBe(false);
    expect(hasPermission(operatorComPermissao, 'rbac.manage')).toBe(false);
  });

  it('autoriza papel supremo admin para todas as 9 permissões', () => {
    const admin = { id: 'adm-1', role: 'admin', permissions: [] as const };
    for (const key of ALL_PERMISSION_KEYS) {
      expect(hasPermission(admin, key)).toBe(true);
      expect(() => assertPermission(admin, key)).not.toThrow();
    }
  });

  it('filtra apenas chaves de permissão conhecidas', () => {
    const normalized = normalizePermissionKeys([
      'admin.access',
      'permissao.invalida',
      'rbac.manage',
    ]);
    expect(normalized).toEqual(['admin.access', 'rbac.manage']);
  });
});
