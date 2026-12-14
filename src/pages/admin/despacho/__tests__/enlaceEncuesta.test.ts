/**
 * "Enviar encuesta" desde el menú de una venta del panel.
 */
const postMock = jest.fn()
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { post: (u: string) => postMock(u) } }))

import { enviarEncuestaPorWhatsapp, puedeEnviarEncuesta, urlWhatsappEncuesta } from '../enlaceEncuesta'

const ENLACE = { token: 'tok', url: 'https://app.test/encuesta/tok', telefono: '987654321', mensaje: 'Hola Luis 👋\nhttps://app.test/encuesta/tok', respondida: false }
const ADMIN = { rol: 'ADMIN_EMPRESA' }
const item = (extra: any = {}) => ({ comprobanteId: 50, tipo: 'NOTA_VENTA', estadoSunat: 'NO_APLICA', ...extra })

describe('puedeEnviarEncuesta', () => {
    it('administrador, en nota de venta, boleta o factura vigentes', () => {
        expect(puedeEnviarEncuesta(item(), ADMIN)).toBe(true)
        expect(puedeEnviarEncuesta(item({ tipo: 'BOLETA' }), ADMIN)).toBe(true)
        expect(puedeEnviarEncuesta(item({ tipo: 'FACTURA' }), { rol: 'ADMIN_SISTEMA' })).toBe(true)
    })

    it('un asesor no se manda su propia encuesta', () => {
        expect(puedeEnviarEncuesta(item(), { rol: 'USUARIO_EMPRESA' })).toBe(false)
        expect(puedeEnviarEncuesta(item(), null)).toBe(false)
    })

    it.each(['NOTA_PEDIDO', 'NOTA_CREDITO', 'PEDIDO_TIENDA', 'TICKET', 'OTRO'])('%s no lleva encuesta', (tipo) => {
        expect(puedeEnviarEncuesta(item({ tipo }), ADMIN)).toBe(false)
    })

    it('ni anuladas, ni rechazadas, ni filas sin comprobante', () => {
        expect(puedeEnviarEncuesta(item({ estadoSunat: 'ANULADO' }), ADMIN)).toBe(false)
        expect(puedeEnviarEncuesta(item({ estadoSunat: 'RECHAZADO' }), ADMIN)).toBe(false)
        expect(puedeEnviarEncuesta(item({ comprobanteId: null }), ADMIN)).toBe(false)
    })
})

describe('enviar por WhatsApp', () => {
    let abrir: jest.SpyInstance
    beforeEach(() => {
        postMock.mockReset()
        abrir = jest.spyOn(window, 'open').mockImplementation(() => null)
    })
    afterEach(() => abrir.mockRestore())

    it('arma el wa.me con el 51 y el mensaje del backend tal cual', () => {
        expect(urlWhatsappEncuesta(ENLACE)).toBe(`https://wa.me/51987654321?text=${encodeURIComponent(ENLACE.mensaje)}`)
        expect(urlWhatsappEncuesta({ ...ENLACE, telefono: null })).toMatch(/^https:\/\/wa\.me\/\?text=/)
    })

    it('pide el enlace de ESA venta y abre WhatsApp', async () => {
        postMock.mockResolvedValue({ data: { code: 1, data: ENLACE } })
        expect(await enviarEncuestaPorWhatsapp(50)).toEqual({ ok: true, respondida: false, sinCelular: false })
        expect(postMock).toHaveBeenCalledWith('/encuestas/comprobante/50/enlace')
        expect(abrir).toHaveBeenCalledWith(urlWhatsappEncuesta(ENLACE), '_blank', 'noopener,noreferrer')
    })

    it('sin celular válido abre WhatsApp igual y lo avisa', async () => {
        postMock.mockResolvedValue({ data: { data: { ...ENLACE, telefono: '4455' } } })
        expect(await enviarEncuestaPorWhatsapp(50)).toEqual({ ok: true, respondida: false, sinCelular: true })
        expect(abrir).toHaveBeenCalled()
    })

    it('ya respondida: no se le vuelve a escribir', async () => {
        postMock.mockResolvedValue({ data: { data: { ...ENLACE, respondida: true } } })
        expect(await enviarEncuestaPorWhatsapp(50)).toEqual({ ok: true, respondida: true, sinCelular: false })
        expect(abrir).not.toHaveBeenCalled()
    })

    it('devuelve el mensaje del backend si falla', async () => {
        postMock.mockRejectedValue({ response: { data: { message: 'Esta venta está anulada: no se le manda encuesta.' } } })
        expect(await enviarEncuestaPorWhatsapp(50)).toEqual({ ok: false, error: 'Esta venta está anulada: no se le manda encuesta.' })
        expect(abrir).not.toHaveBeenCalled()
    })
})
