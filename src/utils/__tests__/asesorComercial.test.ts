/**
 * Restricciones de asesor en la web (pedido de PUNTO FERRETERO 05-12): una
 * marca por cambio en Usuarios, apagada por defecto. Sin marcas, nadie cambia.
 */
import {
    esRutaDePanel,
    faltaOperacion,
    medioConOperacion,
    ocultaCodigosCourier,
    ocultarPedidoConvertido,
    operacionReal,
    sinFechaRetroactiva,
    sinPanelesDespacho,
} from '../asesorComercial'
import { subItemsDelModulo } from '@/layouts/sidebar/sidebarMeta'
import { rutaDeEntradaDelModulo } from '@/layouts/sidebar/rutaDeEntrada'

const asesora = { rol: 'USUARIO_EMPRESA', ocultarCodigosCourier: true, ocultarPedidosConvertidos: true, exigirNroOperacion: true, sinPanelesDespacho: true, sinFechaRetroactiva: true }
// Las restricciones viejas de PF, ninguna nueva.
const parcial = { rol: 'USUARIO_EMPRESA', soloNotasPedido: true, datosCourierProtegidos: true, bloquearEstadoDespacho: true }

describe('cada marca por separado', () => {
    it('sin marcas nuevas ninguna aplica, aunque tenga las viejas', () => {
        for (const f of [ocultaCodigosCourier, sinPanelesDespacho, sinFechaRetroactiva]) expect(f(parcial as any)).toBe(false)
    })
    it('un administrador con las marcas nunca queda recortado', () => {
        const admin = { ...asesora, rol: 'ADMIN_EMPRESA' }
        for (const f of [ocultaCodigosCourier, sinPanelesDespacho, sinFechaRetroactiva]) expect(f(admin)).toBe(false)
    })
})

describe('pedido ya convertido', () => {
    const np = { tipoDoc: 'NP', convertidoA: 'NV01-120', estadoEnvioSunat: 'EMITIDO' }
    it('se esconde convertido del todo; con saldo, anulado o sin convertir se queda', () => {
        expect(ocultarPedidoConvertido(np, true)).toBe(true)
        expect(ocultarPedidoConvertido({ ...np, porConvertir: { total: 50 } }, true)).toBe(false)
        expect(ocultarPedidoConvertido({ ...np, estadoEnvioSunat: 'ANULADO' }, true)).toBe(false)
        expect(ocultarPedidoConvertido({ ...np, convertidoA: null }, true)).toBe(false)
    })
    it('la NV nunca se esconde, y sin la marca nada cambia', () => {
        expect(ocultarPedidoConvertido({ ...np, tipoDoc: 'NV' }, true)).toBe(false)
        expect(ocultarPedidoConvertido(np, false)).toBe(false)
    })
})

describe('N° de operación', () => {
    it('efectivo y crédito no llevan número; Yape, Plin, transferencia y tarjeta sí', () => {
        expect(medioConOperacion('Efectivo')).toBe(false)
        expect(medioConOperacion('Crédito')).toBe(false)
        for (const m of ['Yape', 'PLIN', 'Transferencia', 'Tarjeta']) expect(medioConOperacion(m)).toBe(true)
    })
    it('falta con la marca, monto y medio bancarizado', () => {
        expect(faltaOperacion(asesora, { method: 'YAPE', amount: 50 })).toBe(true)
        expect(faltaOperacion(asesora, { method: 'YAPE', amount: 50, referencia: '00123456' })).toBe(false)
        expect(faltaOperacion(asesora, { method: 'YAPE', amount: 0 })).toBe(false)
        expect(faltaOperacion(asesora, { method: 'EFECTIVO', amount: 50 })).toBe(false)
        expect(faltaOperacion(parcial as any, { method: 'YAPE', amount: 50 })).toBe(false)
    })
    it('la referencia automática del documento no cuenta', () => {
        expect(operacionReal('NV01-169')).toBeNull()
        expect(operacionReal('NV-ENVIO-12')).toBeNull()
        expect(operacionReal('00123456')).toBe('00123456')
    })
})

describe('menú: Panel de ventas, Couriers y guías', () => {
    const VENTAS = {
        id: 22,
        codigo: 'ventas',
        subModulos: [
            // Así está en producción: con un espacio al final.
            { id: 1, moduloId: 22, codigo: 'ventas:panel ', nombre: 'Panel de Ventas', ruta: '/administrador/ventas/panel', orden: 1 },
            { id: 2, moduloId: 22, codigo: 'ventas:pagos', nombre: 'Pagos', ruta: '/administrador/ventas/pagos', orden: 2 },
            { id: 3, moduloId: 22, codigo: 'ventas:couriers', nombre: 'Couriers', ruta: '/administrador/ventas/couriers', orden: 3 },
        ],
    }
    const empresa = { rubro: { nombre: 'Ferretería' }, plan: { tieneShalom: true } }
    const usuario = (extra: object) => ({ permisos: ['ventas'], empresa, ...extra }) as any

    it('la asesora con la marca ve el Panel de ventas pero no Couriers (PF 10-12)', () => {
        const u = usuario(asesora)
        expect(subItemsDelModulo(u, VENTAS).map((i) => i.codigo)).toEqual(['ventas:panel ', 'ventas:pagos'])
        expect(rutaDeEntradaDelModulo(u, VENTAS)).toBe('/administrador/ventas')
    })
    it('sin la marca, o siendo administrador, siguen ahí', () => {
        expect(subItemsDelModulo(usuario(parcial), VENTAS).map((i) => i.codigo)).toContain('ventas:panel ')
        expect(rutaDeEntradaDelModulo(usuario({ ...asesora, rol: 'ADMIN_EMPRESA' }), VENTAS)).toBe('/administrador/ventas')
    })
    it('reconoce las pantallas de panel por su ruta (el Panel de ventas ya no)', () => {
        expect(esRutaDePanel('/administrador/ventas')).toBe(false)
        expect(esRutaDePanel('/administrador/ventas?fecha=2026-12-08')).toBe(false)
        expect(esRutaDePanel('/administrador/ventas/couriers')).toBe(true)
        expect(esRutaDePanel('/administrador/facturacion/guia-remision')).toBe(true)
        expect(esRutaDePanel('/administrador/ventas/pagos')).toBe(false)
    })
})
