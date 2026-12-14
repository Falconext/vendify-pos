/**
 * Cupón en el checkout: helpers sin React (cuponTienda.ts).
 */
import {
    celularParaCupon,
    esErrorDeCupon,
    firmaCarritoCupon,
    interpretarRespuestaCupon,
    itemsParaCupon,
    mensajeErrorCupon,
    montoLineaCupon,
    normalizarCodigoCupon,
    totalesConCupon,
    MENSAJE_ERROR_RED_CUPON,
    type CuponAplicadoTienda,
} from '../cuponTienda'

const cupon = (c: Partial<CuponAplicadoTienda> = {}): CuponAplicadoTienda => ({
    codigo: 'BIENVENIDA',
    tipo: 'PORCENTAJE',
    descuento: 10,
    envioGratis: false,
    subtotalElegible: 100,
    ...c,
})

describe('normalizar y armar la consulta', () => {
    it.each([
        ['bienvenida', 'BIENVENIDA'],
        ['  bien venida 10 ', 'BIENVENIDA10'],
        ['ＢＩＥＮ', 'BIEN'],
    ])('%j → %s', (e, s) => expect(normalizarCodigoCupon(e)).toBe(s))

    it('las líneas van con productoId, variante y presentación; las inválidas se descartan', () => {
        expect(
            itemsParaCupon([
                { id: 5, cantidad: 2 },
                { productoId: 7, id: 'x', cantidad: 1, varianteId: 71, presentacionCodigo: 'CAJA' },
                { productoId: 0, cantidad: 1 },
                { productoId: 8, cantidad: 0 },
            ]),
        ).toEqual([
            { productoId: 5, cantidad: 2 },
            { productoId: 7, cantidad: 1, varianteId: 71, presentacionCodigo: 'CAJA' },
        ])
    })

    it('la huella no depende del orden y sí de la cantidad', () => {
        const a = firmaCarritoCupon([{ productoId: 1, cantidad: 1 }, { productoId: 2, cantidad: 3 }])
        const b = firmaCarritoCupon([{ productoId: 2, cantidad: 3 }, { productoId: 1, cantidad: 1 }])
        const c = firmaCarritoCupon([{ productoId: 2, cantidad: 4 }, { productoId: 1, cantidad: 1 }])
        expect(a).toBe(b)
        expect(a).not.toBe(c)
    })

    it('el celular solo viaja si ya tiene 6+ dígitos', () => {
        expect(celularParaCupon('999 888 777')).toBe('999888777')
        expect(celularParaCupon('99')).toBeUndefined()
        expect(celularParaCupon(undefined)).toBeUndefined()
    })
})

describe('leer la respuesta', () => {
    it('válido (con envoltorio { code, data })', () => {
        const r = interpretarRespuestaCupon({ code: 1, data: { valido: true, codigo: 'BIENVENIDA', tipo: 'PORCENTAJE', descuento: '10.5', subtotalElegible: 100, envioGratis: false } })
        expect(r).toEqual({ ok: true, cupon: cupon({ descuento: 10.5 }) })
    })

    it('inválido con motivo del servidor', () => {
        expect(interpretarRespuestaCupon({ data: { valido: false, motivo: 'Este cupón ya venció' } })).toEqual({ ok: false, mensaje: 'Este cupón ya venció' })
    })

    it('respuesta rara → genérico, nunca válido', () => {
        expect(interpretarRespuestaCupon(null)).toEqual({ ok: false, mensaje: 'Cupón no válido' })
        expect(interpretarRespuestaCupon({ data: { valido: 'true' } }).ok).toBe(false)
    })

    it('descuento negativo del servidor no suma al total', () => {
        const r = interpretarRespuestaCupon({ valido: true, codigo: 'X', tipo: 'MONTO_FIJO', descuento: -5 })
        expect(r.ok && r.cupon.descuento).toBe(0)
    })
})

describe('errores', () => {
    it('429 del límite muestra su mensaje', () => {
        expect(mensajeErrorCupon({ response: { status: 429, data: { message: 'Probaste varios cupones seguidos.' } } })).toBe('Probaste varios cupones seguidos.')
    })

    it('500 o red caída → mensaje de reintento', () => {
        expect(mensajeErrorCupon({ response: { status: 500, data: { message: 'Internal' } } })).toBe(MENSAJE_ERROR_RED_CUPON)
        expect(mensajeErrorCupon(new Error('Network Error'))).toBe(MENSAJE_ERROR_RED_CUPON)
    })

    it('reconoce el 400 de cupón al crear el pedido (y no otros 400)', () => {
        expect(esErrorDeCupon({ response: { status: 400, data: { error: 'CuponNoValido', message: 'Este cupón ya se agotó' } } })).toBe(true)
        expect(esErrorDeCupon({ response: { status: 400, data: { error: 'BadRequestException', message: 'Stock insuficiente' } } })).toBe(false)
        expect(esErrorDeCupon(new Error('x'))).toBe(false)
    })
})

describe('totales', () => {
    it('sin cupón: subtotal + envío', () => {
        expect(totalesConCupon(100, 10, null)).toEqual({ descuento: 0, costoEnvio: 10, total: 110 })
    })

    it('con descuento: baja productos, no el envío', () => {
        expect(totalesConCupon(100, 10, cupon())).toEqual({ descuento: 10, costoEnvio: 10, total: 100 })
    })

    it('envío gratis pone el envío en 0', () => {
        expect(totalesConCupon(100, 10, cupon({ tipo: 'ENVIO_GRATIS', descuento: 0, envioGratis: true }))).toEqual({ descuento: 0, costoEnvio: 0, total: 100 })
    })

    it('el total nunca es negativo aunque el carrito haya bajado después de validar', () => {
        expect(totalesConCupon(30, 0, cupon({ descuento: 50 })).total).toBe(0)
    })

    it('línea del resumen', () => {
        expect(montoLineaCupon(cupon({ descuento: 1234.5 }))).toBe('−S/ 1,234.50')
        expect(montoLineaCupon(cupon({ descuento: 0, envioGratis: true, tipo: 'ENVIO_GRATIS' }))).toBe('Envío gratis')
    })
})
