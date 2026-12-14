/**
 * Menú → Ventas → "Encuestas" (submódulo `ventas:encuestas`): solo
 * administradores.
 */
import { LEGACY_SUBMODULE_ROUTES, subItemsDelModulo } from '../sidebarMeta'

const VENTAS = {
    id: 22,
    codigo: 'ventas',
    subModulos: [
        { id: 1, moduloId: 22, codigo: 'ventas:panel', nombre: 'Panel', ruta: '/administrador/ventas', orden: 1 },
        { id: 3, moduloId: 22, codigo: 'ventas:encuestas', nombre: 'Encuestas', ruta: null, orden: 7 },
    ],
}
const codigos = (auth: any) => subItemsDelModulo(auth, VENTAS).map((i) => i.codigo)
const empresa = { rubro: { nombre: 'Ferretería' }, plan: {} }

describe('ventas:encuestas en el menú', () => {
    it('lo ve el administrador, con su ruta aunque la fila no la traiga', () => {
        const items = subItemsDelModulo({ rol: 'ADMIN_EMPRESA', empresa }, VENTAS)
        expect(items.find((i) => i.codigo === 'ventas:encuestas')?.ruta).toBe('/administrador/ventas/encuestas')
        expect(LEGACY_SUBMODULE_ROUTES['ventas:encuestas']).toBe('/administrador/ventas/encuestas')
    })

    it('no lo ve un vendedor, aunque tenga el módulo de ventas', () => {
        expect(codigos({ rol: 'USUARIO_EMPRESA', permisos: ['ventas'], empresa })).toEqual(['ventas:panel'])
        expect(codigos({ rol: 'USUARIO_EMPRESA', permisos: ['ventas'], jefeReparto: true, empresa })).toEqual(['ventas:panel'])
    })
})
