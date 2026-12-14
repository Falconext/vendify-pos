import apiClient from '@/utils/apiClient'
import { numeroWhatsapp } from './enlaceDatosCliente'

/**
 * "Enviar encuesta" a mano: el backend crea (o reutiliza) la encuesta de la
 * venta y devuelve el mensaje ya escrito con el texto del negocio. Igual que
 * el enlace de datos de envío, no se manda desde el servidor: se abre `wa.me`
 * y lo envía quien atiende, desde su WhatsApp. Sirve aunque el envío
 * automático esté apagado.
 */
export interface EnlaceEncuesta {
    token: string
    url: string
    telefono: string | null
    mensaje: string
    respondida?: boolean
}

export async function pedirEnlaceEncuesta(comprobanteId: number): Promise<EnlaceEncuesta> {
    const res: any = await apiClient.post(`/encuestas/comprobante/${comprobanteId}/enlace`)
    const e = res?.data?.data ?? res?.data
    if (!e?.token || !e?.mensaje) throw new Error('Sin token')
    return e
}

/** El `wa.me` con el mensaje; sin celular válido abre WhatsApp para elegir el contacto. */
export function urlWhatsappEncuesta(e: Pick<EnlaceEncuesta, 'telefono' | 'mensaje'>): string {
    return `https://wa.me/${numeroWhatsapp(e.telefono)}?text=${encodeURIComponent(e.mensaje)}`
}

export type ResultadoEnvioEncuesta =
    | { ok: true; respondida: boolean; sinCelular: boolean }
    | { ok: false; error: string }

/** Pide el enlace y abre WhatsApp con el mensaje escrito. */
export async function enviarEncuestaPorWhatsapp(comprobanteId: number): Promise<ResultadoEnvioEncuesta> {
    try {
        const e = await pedirEnlaceEncuesta(comprobanteId)
        // Ya respondió: no se le vuelve a escribir.
        if (e.respondida) return { ok: true, respondida: true, sinCelular: false }
        window.open(urlWhatsappEncuesta(e), '_blank', 'noopener,noreferrer')
        return { ok: true, respondida: false, sinCelular: !numeroWhatsapp(e.telefono) }
    } catch (err: any) {
        return { ok: false, error: err?.response?.data?.message || 'No se pudo generar la encuesta. Intenta de nuevo.' }
    }
}

const TIPOS_CON_ENCUESTA = new Set(['NOTA_VENTA', 'BOLETA', 'FACTURA'])

/**
 * ¿Se ofrece "Enviar encuesta" en esta fila? Solo al administrador (quien
 * tiene el enlace podría responderla: un asesor no se manda la suya) y solo en
 * ventas cerradas y vigentes: nota de venta, boleta o factura.
 */
export function puedeEnviarEncuesta(
    item: { comprobanteId?: number | null; tipo: string; estadoSunat?: string | null },
    auth: { rol?: string | null } | null | undefined,
): boolean {
    if (auth?.rol !== 'ADMIN_EMPRESA' && auth?.rol !== 'ADMIN_SISTEMA') return false
    if (!item.comprobanteId || !TIPOS_CON_ENCUESTA.has(item.tipo)) return false
    return item.estadoSunat !== 'ANULADO' && item.estadoSunat !== 'RECHAZADO'
}
