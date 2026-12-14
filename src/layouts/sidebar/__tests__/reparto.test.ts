/**
 * Menú → Ventas → "Reparto propio" (submódulo `ventas:reparto`): solo lo ve
 * el administrador o quien tenga "Jefe de reparto".
 */
import { LEGACY_SUBMODULE_ROUTES, subItemsDelModulo } from '../sidebarMeta';

const VENTAS = {
    id: 22,
    codigo: 'ventas',
    subModulos: [
        { id: 1, moduloId: 22, codigo: 'ventas:panel', nombre: 'Panel', ruta: '/administrador/ventas', orden: 1 },
        { id: 2, moduloId: 22, codigo: 'ventas:reparto', nombre: 'Reparto propio', ruta: null, orden: 5 },
    ],
};
const codigos = (auth: any) => subItemsDelModulo(auth, VENTAS).map((i) => i.codigo);
const empresa = { rubro: { nombre: 'Ferretería' }, plan: {} };

describe('ventas:reparto en el menú', () => {
    it('lo ve el administrador, con su ruta aunque la fila no la traiga', () => {
        const items = subItemsDelModulo({ rol: 'ADMIN_EMPRESA', empresa }, VENTAS);
        expect(items.find((i) => i.codigo === 'ventas:reparto')?.ruta).toBe('/administrador/reparto');
        expect(LEGACY_SUBMODULE_ROUTES['ventas:reparto']).toBe('/administrador/reparto');
    });

    it('lo ve el usuario marcado como jefe de reparto', () => {
        expect(codigos({ rol: 'USUARIO_EMPRESA', permisos: ['ventas'], jefeReparto: true, empresa })).toContain('ventas:reparto');
    });

    it('no lo ve un vendedor cualquiera', () => {
        expect(codigos({ rol: 'USUARIO_EMPRESA', permisos: ['ventas'], empresa })).toEqual(['ventas:panel']);
    });
});
