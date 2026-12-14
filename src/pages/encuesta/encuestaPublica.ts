/**
 * Lo puro de la página pública de la encuesta de satisfacción
 * (`EncuestaPublicaPage.tsx`): qué falta para enviar y qué se manda.
 * El backend valida lo mismo en `encuestas/encuesta-venta.ts`.
 */
export interface EncuestaPublica {
    empresa: { nombre: string; logo: string | null }
    asesor: string | null
    cliente: string | null
    referencia: string
    respondida: boolean
}

export const MAX_COMENTARIO = 500

/** Lo que se lee debajo de las estrellas al elegir. */
export const ETIQUETA_NOTA: Record<number, string> = {
    1: 'Muy mala',
    2: 'Mala',
    3: 'Regular',
    4: 'Buena',
    5: 'Excelente',
}

const esNota = (n: number) => Number.isInteger(n) && n >= 1 && n <= 5

/** Qué falta para enviar, o null si está completo. */
export function faltaEnEncuesta(notaAsesor: number, notaExperiencia: number, comentario: string): string | null {
    if (!esNota(notaAsesor)) return 'Califica a tu asesor tocando las estrellas.'
    if (!esNota(notaExperiencia)) return 'Califica tu experiencia de compra tocando las estrellas.'
    if (comentario.trim().length > MAX_COMENTARIO) return `El comentario no puede pasar de ${MAX_COMENTARIO} caracteres.`
    return null
}

/** El cuerpo del POST: el comentario solo si escribió algo. */
export function cuerpoDeRespuesta(notaAsesor: number, notaExperiencia: number, comentario: string) {
    const texto = comentario.trim()
    return { notaAsesor, notaExperiencia, ...(texto ? { comentario: texto } : {}) }
}

/** "Tu asesor Juan" o, si la venta no tiene asesor, "La atención que recibiste". */
export const tituloAsesor = (asesor: string | null | undefined): string => {
    const nombre = (asesor ?? '').trim()
    return nombre ? `Tu asesor ${nombre}` : 'La atención que recibiste'
}

/** Iniciales para cuando el negocio no tiene logo. */
export function inicialesDe(nombre: string): string {
    const partes = nombre.trim().split(/\s+/).filter(Boolean)
    return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase() || '★'
}
