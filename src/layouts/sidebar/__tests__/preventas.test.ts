/**
 * Menú → Ventas → "Preventas" (submódulo `ventas:preventas`): solo aparece si
 * la empresa activó "Preventas en notas de pedido".
 */
import { LEGACY_SUBMODULE_ROUTES, subItemsDelModulo } from '../sidebarMeta';

const VENTAS = {
    id: 22,
    codigo: 'ventas',
    subModulos: [
        { id: 1, moduloId: 22, codigo: 'ventas:panel', nombre: 'Panel', ruta: '/administrador/ventas', orden: 1 },
        { id: 2, moduloId: 22, codigo: 'ventas:preventas', nombre: 'Preventas', ruta: null, orden: 6 },
    ],
};
const codigos = (auth: any) => subItemsDelModulo(auth, VENTAS).map((i) => i.codigo);
const empresa = (preventaEnPedidos?: boolean) => ({ rubro: { nombre: 'Ferretería' }, plan: {}, preventaEnPedidos });

describe('ventas:preventas en el menú', () => {
    it('con el interruptor lo ve el administrador, con su ruta aunque la fila no la traiga', () => {
        const items = subItemsDelModulo({ rol: 'ADMIN_EMPRESA', empresa: empresa(true) }, VENTAS);
        expect(items.find((i) => i.codigo === 'ventas:preventas')?.ruta).toBe('/administrador/ventas/preventas');
        expect(LEGACY_SUBMODULE_ROUTES['ventas:preventas']).toBe('/administrador/ventas/preventas');
    });

    it('con el interruptor también lo ve el asesor con permiso de ventas', () => {
        expect(codigos({ rol: 'USUARIO_EMPRESA', permisos: ['ventas'], empresa: empresa(true) })).toContain('ventas:preventas');
    });

    it('sin el interruptor no aparece para nadie', () => {
        expect(codigos({ rol: 'ADMIN_EMPRESA', empresa: empresa(false) })).toEqual(['ventas:panel']);
        expect(codigos({ rol: 'ADMIN_EMPRESA', empresa: empresa() })).toEqual(['ventas:panel']);
        expect(codigos({ rol: 'USUARIO_EMPRESA', permisos: ['ventas'], empresa: empresa(false) })).toEqual(['ventas:panel']);
    });
});
