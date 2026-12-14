/**
 * Guías recibidas: la foto de la guía de papel que el cliente entrega junto con
 * el equipo que deja para reparar o darle servicio. Tipos y reglas puras de la
 * pantalla (sin React), para probarlas solas.
 */

/** Igual que el servidor (`MAX_FOTOS_POR_GUIA`). */
export const MAX_FOTOS = 6
/** Lado máximo al preparar la foto: la letra chica de una guía tiene que leerse. */
export const LADO_FOTO = 2000
/** Lo que acepta el servidor por foto; con la foto ya reducida sobra. */
export const MAX_BYTES_FOTO = 12 * 1024 * 1024
export const POR_PAGINA = 20

export type EstadoFiltro = 'VIGENTES' | 'ANULADAS' | 'TODAS'

export interface FotoGuia {
    id: number
    url: string
    creadoEn: string
}

export interface GuiaRecibida {
    id: number
    numero: string | null
    /** Día de la guía, viene como "2026-11-30T00:00:00.000Z". */
    fecha: string
    clienteId: number | null
    clienteNombre: string | null
    cliente: { id: number; nombre: string; nroDoc: string | null; telefono: string | null } | null
    equipo: string | null
    nota: string | null
    usuarioNombre: string | null
    creadoEn: string
    anuladaEn: string | null
    anuladaPor: string | null
    motivoAnulacion: string | null
    fotos: FotoGuia[]
}

export interface ListaGuias {
    items: GuiaRecibida[]
    total: number
    page: number
    limit: number
}

export interface FiltrosGuias {
    q: string
    desde: string
    hasta: string
    estado: EstadoFiltro
    page: number
}

export interface ClienteOpcion {
    id: number
    nombre: string
    nroDoc: string | null
}

/** El cliente del formulario: uno registrado o solo un nombre escrito. */
export type ClienteElegido =
    | { tipo: 'REGISTRADO'; id: number; nombre: string; nroDoc: string | null }
    | { tipo: 'ESCRITO'; nombre: string }

export interface FormularioGuia {
    cliente: ClienteElegido | null
    numero: string
    fecha: string
    equipo: string
    nota: string
}

export const FILTROS_INICIALES: FiltrosGuias = { q: '', desde: '', hasta: '', estado: 'VIGENTES', page: 1 }

/** Hoy en Lima como AAAA-MM-DD (no `toISOString`: a las 9 p. m. ya es mañana en UTC). */
export function hoyLima(ahora: Date = new Date()): string {
    return ahora.toLocaleDateString('en-CA', { timeZone: 'America/Lima' })
}

/**
 * "2026-11-30T00:00:00.000Z" → "30/11/2026". Se lee el texto y no se pasa por
 * `Date`: en Lima esa medianoche UTC es el 29 a las 7 p. m. y saldría un día menos.
 */
export function formatoDia(fecha: string | null | undefined): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha ?? '')
    return m ? `${m[3]}/${m[2]}/${m[1]}` : '—'
}

export const diaDe = (fecha: string | null | undefined): string => (fecha ?? '').slice(0, 10)

export function nombreCliente(g: Pick<GuiaRecibida, 'cliente' | 'clienteNombre'>): string {
    return g.cliente?.nombre || g.clienteNombre || 'Sin cliente'
}

export function formularioVacio(): FormularioGuia {
    return { cliente: null, numero: '', fecha: hoyLima(), equipo: '', nota: '' }
}

export function formularioDe(g: GuiaRecibida): FormularioGuia {
    return {
        cliente: g.clienteId && g.cliente
            ? { tipo: 'REGISTRADO', id: g.clienteId, nombre: g.cliente.nombre, nroDoc: g.cliente.nroDoc }
            : { tipo: 'ESCRITO', nombre: g.clienteNombre ?? '' },
        numero: g.numero ?? '',
        fecha: diaDe(g.fecha),
        equipo: g.equipo ?? '',
        nota: g.nota ?? '',
    }
}

/**
 * Lo que falta antes de guardar, o null si está listo. El servidor valida lo
 * mismo: esto es para no hacer esperar una subida de fotos que va a rebotar.
 */
export function problemaDelFormulario(
    f: FormularioGuia,
    fotos: number,
    { exigirFotos = true, hoy = hoyLima() }: { exigirFotos?: boolean; hoy?: string } = {},
): string | null {
    if (!f.cliente || !f.cliente.nombre.trim()) return 'Indica de qué cliente es la guía.'
    if (exigirFotos && fotos === 0) return 'Toma o adjunta al menos una foto de la guía.'
    if (fotos > MAX_FOTOS) return `Una guía puede tener hasta ${MAX_FOTOS} fotos.`
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fecha)) return 'Indica la fecha de la guía.'
    if (f.fecha > hoy) return 'La fecha de la guía no puede ser posterior a hoy.'
    return null
}

/** Campos de texto del formulario para el multipart de "crear". */
export function camposParaCrear(f: FormularioGuia): Record<string, string> {
    const campos: Record<string, string> = { fecha: f.fecha }
    if (f.cliente?.tipo === 'REGISTRADO') campos.clienteId = String(f.cliente.id)
    else if (f.cliente) campos.clienteNombre = f.cliente.nombre.trim()
    if (f.numero.trim()) campos.numero = f.numero.trim()
    if (f.equipo.trim()) campos.equipo = f.equipo.trim()
    if (f.nota.trim()) campos.nota = f.nota.trim()
    return campos
}

/** Solo lo que cambió, para el PATCH. Un campo vaciado va en `null` para borrarlo. */
export function cambiosParaEditar(antes: FormularioGuia, despues: FormularioGuia): Record<string, unknown> {
    const cambios: Record<string, unknown> = {}
    const a = antes.cliente
    const d = despues.cliente
    const mismoCliente =
        a?.tipo === d?.tipo &&
        (a?.tipo === 'REGISTRADO' && d?.tipo === 'REGISTRADO'
            ? a.id === d.id
            : a?.nombre.trim() === d?.nombre.trim())
    if (!mismoCliente && d) {
        if (d.tipo === 'REGISTRADO') cambios.clienteId = d.id
        else { cambios.clienteId = null; cambios.clienteNombre = d.nombre.trim() }
    }
    for (const k of ['numero', 'equipo', 'nota'] as const) {
        if (antes[k].trim() !== despues[k].trim()) cambios[k] = despues[k].trim() || null
    }
    if (antes.fecha !== despues.fecha) cambios.fecha = despues.fecha
    return cambios
}

export function paramsDeFiltros(f: FiltrosGuias): Record<string, string | number> {
    const p: Record<string, string | number> = { page: f.page, limit: POR_PAGINA }
    if (f.q.trim()) p.q = f.q.trim()
    if (f.desde) p.desde = f.desde
    if (f.hasta) p.hasta = f.hasta
    if (f.estado !== 'VIGENTES') p.estado = f.estado
    return p
}

export const totalPaginas = (total: number, limit = POR_PAGINA): number => Math.max(1, Math.ceil(total / limit))
