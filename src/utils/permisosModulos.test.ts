import { alternarModulo, desdeAccesoCompleto } from './permisosModulos';

describe('alternarModulo', () => {
  it('al marcar un módulo marca todos sus submódulos', () => {
    const r = alternarModulo({ permisos: ['ventas'], subModuloIds: [1, 2] }, 'usuarios', [10, 11, 12, 13]);
    expect(r.permisos).toEqual(['ventas', 'usuarios']);
    expect(r.subModuloIds).toEqual([1, 2, 10, 11, 12, 13]);
  });

  it('al desmarcar un módulo quita sus submódulos y deja los de otros', () => {
    const r = alternarModulo({ permisos: ['ventas', 'usuarios'], subModuloIds: [1, 2, 10, 11] }, 'usuarios', [10, 11, 12]);
    expect(r.permisos).toEqual(['ventas']);
    expect(r.subModuloIds).toEqual([1, 2]);
  });

  it('no duplica submódulos que ya estaban', () => {
    const r = alternarModulo({ permisos: [], subModuloIds: [10] }, 'usuarios', [10, 11]);
    expect(r.subModuloIds).toEqual([10, 11]);
  });

  it('módulo sin submódulos', () => {
    const r = alternarModulo({ permisos: [], subModuloIds: [5] }, 'dashboard', []);
    expect(r).toEqual({ permisos: ['dashboard'], subModuloIds: [5] });
  });
});

describe('desdeAccesoCompleto', () => {
  it('deja marcados todos los módulos y todos sus submódulos', () => {
    const r = desdeAccesoCompleto([
      { codigo: 'dashboard', subIds: [] },
      { codigo: 'comprobantes', subIds: [1, 2, 3, 4, 5] },
      { codigo: 'negocio', subIds: [6, 7, 8] },
    ]);
    expect(r.permisos).toEqual(['dashboard', 'comprobantes', 'negocio']);
    expect(r.subModuloIds).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
