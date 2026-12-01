import { describe, expect, it } from 'vitest';
import { assertPermission, ForbiddenError, hasPermission } from '../guard';

describe('RBAC Default Deny Guard', () => {
  it('bloqueia ator nulo (Default Deny)', () => {
    expect(hasPermission(null, 'cad.lab')).toBe(false);
    expect(() => assertPermission(null, 'dxf.generate')).toThrow(ForbiddenError);
  });

  it('bloqueia papel não-admin sem permissão dinâmica concedida', () => {
    const operatorSemPermissao = {
      id: 'u-1',
      role: 'operator',
      permissions: [] as const,
    };
    expect(hasPermission(operatorSemPermissao, 'dxf.download')).toBe(false);
    expect(() => assertPermission(operatorSemPermissao, 'dxf.download')).toThrow(ForbiddenError);
  });

  it('autoriza papel não-admin somente quando possui a permissão dinâmica', () => {
    const operatorComPermissao = {
      id: 'u-2',
      role: 'operator',
      permissions: ['dxf.download', 'cad.lab'] as const,
    };
    expect(hasPermission(operatorComPermissao, 'dxf.download')).toBe(true);
    expect(hasPermission(operatorComPermissao, 'materials.calibrate')).toBe(false);
  });

  it('autoriza papel supremo admin', () => {
    const admin = { id: 'adm-1', role: 'admin', permissions: [] as const };
    expect(hasPermission(admin, 'dxf.generate')).toBe(true);
    expect(() => assertPermission(admin, 'materials.calibrate')).not.toThrow();
  });
});
