import { esEstadoDespachoBloqueado } from '../estadoDespachoBloqueado';

jest.mock('@/zustand/auth', () => ({ useAuthStore: jest.fn() }));

describe('estado del despacho bloqueado (PUNTO FERRETERO 04-12)', () => {
    it('solo la vendedora (USUARIO_EMPRESA) con la marca', () => {
        expect(esEstadoDespachoBloqueado({ rol: 'USUARIO_EMPRESA', bloquearEstadoDespacho: true })).toBe(true);
        expect(esEstadoDespachoBloqueado({ rol: 'USUARIO_EMPRESA', bloquearEstadoDespacho: false })).toBe(false);
        expect(esEstadoDespachoBloqueado({ rol: 'ADMIN_EMPRESA', bloquearEstadoDespacho: true })).toBe(false);
        expect(esEstadoDespachoBloqueado(null)).toBe(false);
    });
});
