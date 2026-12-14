/**
 * Encuestas de satisfacción: tipos y lo puro de la página de administración
 * (`EncuestasPage.tsx`). Los nombres calzan con `@Controller('encuestas')`.
 */
export type EnvioEstado = 'PENDIENTE' | 'ENVIADA' | 'MANUAL' | 'SIN_NUMERO' | 'ERROR'
export type EstadoFiltro = 'TODAS' | 'RESPONDIDA' | 'PENDIENTE'

export interface ConfigEncuestas {
    activa: boolean
    desde: string | null
    mensaje: string
    mensajePorDefecto: string
    mensajePropio: boolean
    whatsappConectado: boolean
}

export interface ResumenVendedor {
    vendedorId: number | null
    nombre: string
    enviadas: number
    respondidas: number
    promedioAsesor: number | null
    promedioExperiencia: number | null
    bajas: number
}

export interface ResumenEncuestas {
    enviadas: number
    respondidas: number
    tasaRespuesta: number
    promedioAsesor: number | null
    promedioExperiencia: number | null
    porVendedor: ResumenVendedor[]
}

export interface FilaEncuesta {
    id: number
    comprobanteId: number
    referencia: string
    fecha: string
    cliente: string | null
    vendedor: string | null
    vendedorId: number | null
    envioEstado: EnvioEstado
    enviadaEn: string | null
    notaAsesor: number | null
    notaExperiencia: number | null
    comentario: string | null
    respondidaEn: string | null
}

export interface ListaEncuestas {
    data: FilaEncuesta[]
    total: number
    page: number
    totalPages: number
}

export interface FiltrosEncuestas {
    desde: string
    hasta: string
    vendedorId: number | null
    estado: EstadoFiltro
    /** Solo respuestas con alguna nota ≤ 2. */
    soloBajas: boolean
    page: number
}

export const RESUMEN_VACIO: ResumenEncuestas = {
    enviadas: 0, respondidas: 0, tasaRespuesta: 0, promedioAsesor: null, promedioExperiencia: null, porVendedor: [],
}

export const LIMITE = 20
export const NOTA_BAJA = 2
export const MAX_MENSAJE = 600
export const VARIABLES_MENSAJE = ['{{nombre}}', '{{empresa}}', '{{asesor}}', '{{enlace}}'] as const

export const ENVIO: Record<EnvioEstado, { texto: string; color: string; icono: string }> = {
    ENVIADA: { texto: 'Enviada', color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300', icono: 'solar:check-read-linear' },
    MANUAL: { texto: 'Enviada a mano', color: 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300', icono: 'mdi:whatsapp' },
    PENDIENTE: { texto: 'Pendiente', color: 'bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-gray-300', icono: 'solar:clock-circle-linear' },
    SIN_NUMERO: { texto: 'Sin celular', color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300', icono: 'solar:phone-linear' },
    ERROR: { texto: 'No se pudo enviar', color: 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300', icono: 'solar:danger-circle-linear' },
}

/** Los filtros de pantalla como los espera el backend (sin vacíos). */
export function paramsDeFiltros(f: FiltrosEncuestas, conPagina = true): Record<string, string | number> {
    const p: Record<string, string | number> = {}
    if (f.desde) p.desde = f.desde
    if (f.hasta) p.hasta = f.hasta
    if (f.vendedorId) p.vendedorId = f.vendedorId
    if (f.estado !== 'TODAS') p.estado = f.estado
    if (f.soloBajas) p.notaMax = NOTA_BAJA
    if (conPagina) {
        p.page = f.page
        p.limit = LIMITE
    }
    return p
}

/**
 * Lo que se le pasa al resumen y al exporte: el rango y el asesor. El estado y
 * "solo notas bajas" filtran el listado, no los promedios (un promedio de solo
 * las malas no dice nada).
 */
export function paramsDeResumen(f: Pick<FiltrosEncuestas, 'desde' | 'hasta' | 'vendedorId'>): Record<string, string | number> {
    const p: Record<string, string | number> = {}
    if (f.desde) p.desde = f.desde
    if (f.hasta) p.hasta = f.hasta
    if (f.vendedorId) p.vendedorId = f.vendedorId
    return p
}

/** "4.5" o "—" si nadie respondió todavía. */
export const formatoNota = (n: number | null | undefined): string =>
    n === null || n === undefined ? '—' : n.toFixed(1)

export const formatoTasa = (n: number): string => `${Number.isInteger(n) ? n : n.toFixed(1)}%`

/** Tasa de respuesta de un asesor (0–100, un decimal). */
export const tasaDe = (v: Pick<ResumenVendedor, 'enviadas' | 'respondidas'>): number =>
    v.enviadas ? Math.round((v.respondidas / v.enviadas) * 1000) / 10 : 0

/** Color de una nota: roja si es baja, ámbar si es regular, verde si es buena. */
export function colorNota(n: number | null | undefined): string {
    if (n === null || n === undefined) return 'text-gray-400'
    if (n <= NOTA_BAJA) return 'text-red-600 dark:text-red-400'
    if (n < 4) return 'text-amber-600 dark:text-amber-400'
    return 'text-emerald-600 dark:text-emerald-400'
}

export const esBaja = (f: Pick<FilaEncuesta, 'notaAsesor' | 'notaExperiencia'>): boolean =>
    (f.notaAsesor !== null && f.notaAsesor <= NOTA_BAJA) || (f.notaExperiencia !== null && f.notaExperiencia <= NOTA_BAJA)

/** Qué le falta al mensaje propio, o null si sirve. */
export function problemaDelMensaje(mensaje: string): string | null {
    const texto = mensaje.trim()
    if (!texto) return null // vacío = el de fábrica
    if (texto.length > MAX_MENSAJE) return `El mensaje no puede pasar de ${MAX_MENSAJE} caracteres.`
    if (!/\{\{\s*enlace\s*\}\}/i.test(texto)) return 'Falta {{enlace}}: sin el enlace el cliente no puede responder. Se agregará al final.'
    return null
}

/** Cómo le llega el mensaje al cliente, con datos de ejemplo. */
export function vistaPreviaMensaje(mensaje: string, porDefecto: string, empresa: string): string {
    const base = mensaje.trim() || porDefecto
    const valores: Record<string, string> = {
        nombre: 'María',
        empresa: empresa.trim() || 'tu negocio',
        asesor: 'Juan',
        enlace: 'https://…/encuesta/abc123',
    }
    let texto = base.replace(/\{\{\s*(nombre|empresa|asesor|enlace)\s*\}\}/gi, (_m, k: string) => valores[k.toLowerCase()])
    if (!/\{\{\s*enlace\s*\}\}/i.test(base)) texto = `${texto.trimEnd()}\n${valores.enlace}`
    return texto
}

/** Primer día del mes y hoy, en hora local ("2026-12-01"). */
export function rangoDelMes(hoy: Date = new Date()): { desde: string; hasta: string } {
    const f = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return { desde: f(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hasta: f(hoy) }
}
