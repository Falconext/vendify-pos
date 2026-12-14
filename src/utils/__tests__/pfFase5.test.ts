/**
 * Ventas y cobranza (pedido de PUNTO FERRETERO 08-12): ayudantes puros de los
 * datos logísticos, los mensajes de WhatsApp de la nota y los filtros rápidos.
 */
import { textoDatosLogisticos, textoMedidas, textoPeso } from '../datosLogisticos'
import { celularParaWhatsapp, linkWhatsappNota, llenarMensajeNota, MENSAJES_NOTA_POR_DEFECTO, plantillaMensajeNota } from '../mensajesNota'
import { hoyLima, rangoActivo, rangoRapido } from '../rangosFecha'
import { tieneOpcionVenta } from '../opcionesVentaEmpresa'

describe('datos logísticos del producto', () => {
    it('peso en gramos o kilos', () => {
        expect(textoPeso(850)).toBe('850 g')
        expect(textoPeso(1200)).toBe('1.2 kg')
        expect(textoPeso('20000')).toBe('20 kg')
        expect(textoPeso(null)).toBeNull()
        expect(textoPeso(0)).toBeNull()
    })
    it('medidas completas o las que haya', () => {
        expect(textoMedidas({ largoCm: 30, anchoCm: 20, altoCm: 10 })).toBe('30×20×10 cm')
        expect(textoMedidas({ altoCm: 15 })).toBe('alto 15 cm')
        expect(textoMedidas({})).toBeNull()
    })
    it('junta peso y medidas; sin datos, vacío', () => {
        expect(textoDatosLogisticos({ pesoGramos: 1200, largoCm: 30, anchoCm: 20, altoCm: 10 })).toBe('1.2 kg · 30×20×10 cm')
        expect(textoDatosLogisticos({ pesoGramos: 500 })).toBe('500 g')
        expect(textoDatosLogisticos({})).toBe('')
        expect(textoDatosLogisticos(null)).toBe('')
    })
})

describe('mensajes de WhatsApp de la nota', () => {
    it('llena los datos y no deja espacios sueltos', () => {
        const t = llenarMensajeNota('Hola {cliente}, tu pedido {documento} por {total}.', { cliente: 'Ana', documento: 'NV01-12', total: 'S/ 50.00' })
        expect(t).toBe('Hola Ana, tu pedido NV01-12 por S/ 50.00.')
        expect(llenarMensajeNota('Hola {cliente}, gracias', {})).toBe('Hola, gracias')
        expect(llenarMensajeNota('Hola {cliente}, gracias', { cliente: 'SALCEDO PATRICIO, KARLA NAOMI' })).toBe('Hola Karla, gracias')
        expect(llenarMensajeNota('Hola {cliente}, gracias', { cliente: 'CLIENTES VARIOS' })).toBe('Hola, gracias')
        expect(llenarMensajeNota('Hola {cliente}, gracias', { cliente: 'FERRETERA ANDINA SAC' })).toBe('Hola, gracias')
    })
    it('usa el texto de la empresa y si está vacío el de siempre', () => {
        expect(plantillaMensajeNota({ mensajeResena: 'Déjanos tu reseña: {resena}' }, 'resena')).toBe('Déjanos tu reseña: {resena}')
        expect(plantillaMensajeNota({ mensajePedidoEnviado: '  ' }, 'enviado')).toBe(MENSAJES_NOTA_POR_DEFECTO.enviado)
    })
    it('celular peruano para wa.me', () => {
        expect(celularParaWhatsapp('987 654 321')).toBe('51987654321')
        expect(celularParaWhatsapp('+51 987654321')).toBe('51987654321')
        expect(celularParaWhatsapp('014567890')).toBeNull()
        expect(celularParaWhatsapp('')).toBeNull()
        expect(linkWhatsappNota('987654321', 'Hola Ana')).toBe('https://wa.me/51987654321?text=Hola%20Ana')
        expect(linkWhatsappNota('123', 'x')).toBeNull()
    })
})

describe('filtros rápidos de fecha (hora de Lima)', () => {
    // Miércoles 9 de diciembre de 2026, 23:30 en Lima = jueves 10, 04:30 UTC.
    const ahora = new Date('2026-12-10T04:30:00Z')
    it('el día se cuenta en Lima', () => {
        expect(hoyLima(ahora)).toBe('2026-12-09')
    })
    it('hoy, ayer, semana (lunes a hoy) y mes', () => {
        expect(rangoRapido('hoy', ahora)).toEqual({ inicio: '2026-12-09', fin: '2026-12-09' })
        expect(rangoRapido('ayer', ahora)).toEqual({ inicio: '2026-12-08', fin: '2026-12-08' })
        expect(rangoRapido('semana', ahora)).toEqual({ inicio: '2026-12-07', fin: '2026-12-09' })
        expect(rangoRapido('mes', ahora)).toEqual({ inicio: '2026-12-01', fin: '2026-12-09' })
    })
    it('en domingo la semana empieza el lunes anterior; ayer cruza de mes', () => {
        expect(rangoRapido('semana', new Date('2026-12-13T15:00:00Z'))).toEqual({ inicio: '2026-12-07', fin: '2026-12-13' })
        expect(rangoRapido('ayer', new Date('2026-12-01T15:00:00Z'))).toEqual({ inicio: '2026-11-30', fin: '2026-11-30' })
    })
    it('reconoce el botón marcado', () => {
        expect(rangoActivo('2026-12-09', '2026-12-09', ahora)).toBe('hoy')
        expect(rangoActivo('2026-12-01', '2026-12-31', ahora)).toBeNull()
    })
})

describe('opciones por empresa', () => {
    it('apagadas por defecto', () => {
        expect(tieneOpcionVenta({ empresa: {} }, 'notaCobranzaDetalle')).toBe(false)
        expect(tieneOpcionVenta(null, 'filtrosFechaRapidos')).toBe(false)
        expect(tieneOpcionVenta({ empresa: { filtrosFechaRapidos: true } }, 'filtrosFechaRapidos')).toBe(true)
    })
})
