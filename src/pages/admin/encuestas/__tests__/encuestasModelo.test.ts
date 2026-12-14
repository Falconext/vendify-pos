/**
 * Lo puro de la página de encuestas: filtros, formatos y el mensaje.
 */
import {
    LIMITE, colorNota, esBaja, formatoNota, formatoTasa, paramsDeFiltros, paramsDeResumen, problemaDelMensaje,
    rangoDelMes, tasaDe, vistaPreviaMensaje, type FiltrosEncuestas,
} from '../encuestasModelo'

const filtros = (extra: Partial<FiltrosEncuestas> = {}): FiltrosEncuestas => ({
    desde: '2026-12-01', hasta: '2026-12-10', vendedorId: null, estado: 'TODAS', soloBajas: false, page: 1, ...extra,
})

describe('paramsDeFiltros', () => {
    it('manda solo lo que está puesto, con página y límite', () => {
        expect(paramsDeFiltros(filtros())).toEqual({ desde: '2026-12-01', hasta: '2026-12-10', page: 1, limit: LIMITE })
    })

    it('asesor, estado y notas bajas', () => {
        expect(paramsDeFiltros(filtros({ vendedorId: 5, estado: 'RESPONDIDA', soloBajas: true, page: 3 }))).toEqual({
            desde: '2026-12-01', hasta: '2026-12-10', vendedorId: 5, estado: 'RESPONDIDA', notaMax: 2, page: 3, limit: LIMITE,
        })
    })

    it('sin fechas no manda fechas', () => {
        expect(paramsDeFiltros(filtros({ desde: '', hasta: '' }), false)).toEqual({})
    })
})

describe('paramsDeResumen', () => {
    it('solo rango y asesor: el estado y "solo bajas" no tocan los promedios ni el exporte', () => {
        expect(paramsDeResumen(filtros({ vendedorId: 5, estado: 'PENDIENTE', soloBajas: true }))).toEqual({
            desde: '2026-12-01', hasta: '2026-12-10', vendedorId: 5,
        })
        expect(paramsDeResumen(filtros())).toEqual({ desde: '2026-12-01', hasta: '2026-12-10' })
    })
})

describe('formatos', () => {
    it('nota con un decimal o raya si nadie respondió', () => {
        expect(formatoNota(4.5)).toBe('4.5')
        expect(formatoNota(4)).toBe('4.0')
        expect(formatoNota(3.67)).toBe('3.7')
        expect(formatoNota(null)).toBe('—')
    })

    it('tasa sin decimales de más', () => {
        expect(formatoTasa(60)).toBe('60%')
        expect(formatoTasa(33.3)).toBe('33.3%')
        expect(formatoTasa(0)).toBe('0%')
    })

    it('tasa de un asesor', () => {
        expect(tasaDe({ enviadas: 3, respondidas: 1 })).toBe(33.3)
        expect(tasaDe({ enviadas: 0, respondidas: 0 })).toBe(0)
    })

    it('color por nota: roja ≤2, ámbar <4, verde desde 4', () => {
        expect(colorNota(2)).toMatch(/red/)
        expect(colorNota(3.9)).toMatch(/amber/)
        expect(colorNota(4)).toMatch(/emerald/)
        expect(colorNota(null)).toMatch(/gray/)
    })

    it('fila baja: ≤2 en cualquiera de las dos; sin responder no es baja', () => {
        expect(esBaja({ notaAsesor: 2, notaExperiencia: 5 })).toBe(true)
        expect(esBaja({ notaAsesor: 5, notaExperiencia: 1 })).toBe(true)
        expect(esBaja({ notaAsesor: 3, notaExperiencia: 3 })).toBe(false)
        expect(esBaja({ notaAsesor: null, notaExperiencia: null })).toBe(false)
    })
})

describe('mensaje', () => {
    const FABRICA = 'Hola {{nombre}} 👋 Gracias por tu compra en *{{empresa}}*.\n{{enlace}}'

    it('vacío usa el de fábrica: sin problema', () => {
        expect(problemaDelMensaje('   ')).toBeNull()
    })

    it('avisa si falta el enlace o si se pasa de largo', () => {
        expect(problemaDelMensaje('Hola {{nombre}}')).toMatch(/\{\{enlace\}\}/)
        expect(problemaDelMensaje('Hola {{ enlace }}')).toBeNull()
        expect(problemaDelMensaje(`{{enlace}}${'x'.repeat(600)}`)).toMatch(/600/)
    })

    it('vista previa con datos de ejemplo', () => {
        expect(vistaPreviaMensaje('', FABRICA, 'Punto Ferretero')).toBe(
            'Hola María 👋 Gracias por tu compra en *Punto Ferretero*.\nhttps://…/encuesta/abc123',
        )
        expect(vistaPreviaMensaje('{{asesor}} te atendió. {{ENLACE}}', FABRICA, '')).toBe('Juan te atendió. https://…/encuesta/abc123')
    })

    it('si el texto propio olvidó el enlace, la vista previa lo muestra al final (como el backend)', () => {
        expect(vistaPreviaMensaje('Gracias, {{nombre}}.', FABRICA, 'PF')).toBe('Gracias, María.\nhttps://…/encuesta/abc123')
    })
})

describe('rangoDelMes', () => {
    it('del primer día del mes a hoy', () => {
        expect(rangoDelMes(new Date(2026, 11, 10, 9))).toEqual({ desde: '2026-12-01', hasta: '2026-12-10' })
        expect(rangoDelMes(new Date(2027, 0, 1, 23))).toEqual({ desde: '2027-01-01', hasta: '2027-01-01' })
    })
})
