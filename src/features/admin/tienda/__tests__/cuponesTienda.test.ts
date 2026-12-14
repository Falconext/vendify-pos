/**
 * Panel → Tienda → Cupones: validaciones del formulario, payload y estado.
 */
import {
    FORM_CUPON_VACIO,
    estadoCupon,
    formDesdeCupon,
    normalizarCuponAdmin,
    payloadCupon,
    resumenBeneficio,
    resumenCondiciones,
    validarFormCupon,
    type CuponTiendaAdmin,
    type FormCupon,
} from '../cuponesTienda'

const form = (f: Partial<FormCupon> = {}): FormCupon => ({ ...FORM_CUPON_VACIO, codigo: 'VERANO', valor: '10', ...f })

const cupon = (c: Partial<CuponTiendaAdmin> = {}): CuponTiendaAdmin => ({
    id: 1, codigo: 'VERANO', descripcion: null, tipo: 'PORCENTAJE', valor: 10, montoMinimo: null, descuentoMaximo: null,
    fechaInicio: null, fechaFin: null, usosMaximos: null, usosPorCliente: null, soloPrimeraCompra: false, activo: true,
    alcance: 'TODO', categoriaIds: [], productoIds: [], usos: 0, descuentoOtorgado: 0, ...c,
})

describe('validar el formulario', () => {
    it('un porcentaje válido no tiene errores', () => {
        expect(validarFormCupon(form())).toEqual({})
    })

    it.each([
        [{ codigo: '' }, 'codigo'],
        [{ codigo: 'AB' }, 'codigo'],
        [{ codigo: 'CON/BARRA' }, 'codigo'],
        [{ valor: '0' }, 'valor'],
        [{ valor: '101' }, 'valor'],
        [{ valor: 'abc' }, 'valor'],
        [{ tipo: 'MONTO_FIJO' as const, valor: '0' }, 'valor'],
        [{ montoMinimo: '-5' }, 'montoMinimo'],
        [{ fechaInicio: '2026-12-10', fechaFin: '2026-12-01' }, 'fechaFin'],
        [{ usosMaximos: '0' }, 'usosMaximos'],
        [{ usosPorCliente: '1.5' }, 'usosPorCliente'],
        [{ alcance: 'CATEGORIAS' as const }, 'categoriaIds'],
        [{ alcance: 'PRODUCTOS' as const }, 'productoIds'],
    ])('%j → error en %s', (cambios, campo) => {
        expect(validarFormCupon(form(cambios))).toHaveProperty(campo)
    })

    it('código en minúsculas y con espacios se acepta (se normaliza)', () => {
        expect(validarFormCupon(form({ codigo: ' verano 10 ' }))).toEqual({})
    })

    it('envío gratis no pide valor', () => {
        expect(validarFormCupon(form({ tipo: 'ENVIO_GRATIS', valor: '' }))).toEqual({})
    })

    it('acepta coma decimal', () => {
        expect(validarFormCupon(form({ tipo: 'MONTO_FIJO', valor: '12,50' }))).toEqual({})
        expect(payloadCupon(form({ tipo: 'MONTO_FIJO', valor: '12,50' })).valor).toBe(12.5)
    })
})

describe('payload', () => {
    it('vacíos viajan como null y el código normalizado', () => {
        expect(payloadCupon(form({ codigo: ' verano ' }))).toEqual({
            codigo: 'VERANO', descripcion: null, tipo: 'PORCENTAJE', valor: 10, montoMinimo: null, descuentoMaximo: null,
            fechaInicio: null, fechaFin: null, usosMaximos: null, usosPorCliente: null, soloPrimeraCompra: false,
            activo: true, alcance: 'TODO', categoriaIds: [], productoIds: [],
        })
    })

    it('el tope solo va en porcentaje y los ids solo en su alcance', () => {
        const p = payloadCupon(form({ tipo: 'MONTO_FIJO', valor: '5', descuentoMaximo: '40', alcance: 'PRODUCTOS', productoIds: [7], categoriaIds: [3] }))
        expect(p).toMatchObject({ descuentoMaximo: null, productoIds: [7], categoriaIds: [] })
    })

    it('envío gratis manda valor 0', () => {
        expect(payloadCupon(form({ tipo: 'ENVIO_GRATIS', valor: '25' })).valor).toBe(0)
    })

    it('editar: el formulario parte del cupón guardado', () => {
        const f = formDesdeCupon(cupon({ montoMinimo: 50, usosMaximos: 100, fechaFin: '2026-12-31', alcance: 'CATEGORIAS', categoriaIds: [3] }))
        expect(f).toMatchObject({ codigo: 'VERANO', valor: '10', montoMinimo: '50', usosMaximos: '100', fechaFin: '2026-12-31', categoriaIds: [3] })
    })
})

describe('estado en la lista (hora de Lima)', () => {
    const HOY = '2026-11-15'
    it.each([
        [{}, 'ACTIVO'],
        [{ activo: false }, 'INACTIVO'],
        [{ fechaFin: '2026-11-14' }, 'VENCIDO'],
        [{ fechaFin: HOY }, 'ACTIVO'],
        [{ fechaInicio: '2026-11-16' }, 'PROGRAMADO'],
        [{ usosMaximos: 5, usos: 5 }, 'AGOTADO'],
        [{ usosMaximos: 5, usos: 4 }, 'ACTIVO'],
    ])('%j → %s', (c, esperado) => {
        expect(estadoCupon(cupon(c as Partial<CuponTiendaAdmin>), HOY)).toBe(esperado)
    })
})

describe('textos', () => {
    it('beneficio', () => {
        expect(resumenBeneficio({ tipo: 'PORCENTAJE', valor: 10, descuentoMaximo: 40 })).toBe('10 % de descuento (máx. S/ 40.00)')
        expect(resumenBeneficio({ tipo: 'MONTO_FIJO', valor: 15, descuentoMaximo: null })).toBe('S/ 15.00 de descuento')
        expect(resumenBeneficio({ tipo: 'ENVIO_GRATIS', valor: 0, descuentoMaximo: null })).toBe('Envío gratis')
    })

    it('condiciones', () => {
        expect(resumenCondiciones(cupon({ montoMinimo: 100, fechaInicio: '2026-12-01', fechaFin: '2026-12-31', alcance: 'PRODUCTOS', productoIds: [1, 2], usosPorCliente: 1, soloPrimeraCompra: true }))).toEqual([
            'Compra mínima S/ 100.00', 'Del 01/12/2026 al 31/12/2026', '2 productos', '1 uso por cliente', 'Solo primera compra',
        ])
    })

    it('normaliza la fila de la API (Decimal como texto)', () => {
        const c = normalizarCuponAdmin({ id: '3', codigo: 'X1Y', tipo: 'MONTO_FIJO', valor: '15.00', montoMinimo: '50.00', categoriaIds: null, usos: 2 })
        expect(c).toMatchObject({ id: 3, valor: 15, montoMinimo: 50, categoriaIds: [], usos: 2, alcance: 'TODO', activo: true })
    })
})
