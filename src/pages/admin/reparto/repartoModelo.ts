/**
 * Reparto propio (fase 3): tipos del contrato y lo que no depende de React
 * —etiquetas, orden de las entregas, enlace al mapa, validaciones—. Lo usan el
 * panel del jefe y "Mis entregas" del motorizado.
 */
import { FORMAS_PAGO_COBRO } from '@/pages/admin/despacho/repartoPropio';

export type SituacionReparto =
    | 'SIN_ASIGNAR' | 'ASIGNADO' | 'EN_CAMINO' | 'ENTREGADO' | 'NO_ENTREGADO' | 'DEVUELTO';

export interface CobroReparto {
    monto: number | null;
    medio: string | null;
    referencia?: string | null;
    declaradoEn?: string | null;
    declaradoPor?: string | null;
    confirmadoEn?: string | null;
    confirmadoPor?: string | null;
}

export interface NoEntregadoReparto {
    en: string | null;
    motivo: string | null;
    motivoTexto?: string | null;
    intentos: number;
}

export interface RepartidorFila {
    id: number;
    nombre: string;
    color?: string | null;
    celular?: string | null;
}

/** Fila del panel del jefe (`GET /reparto/jefe/pedidos`). */
export interface FilaReparto {
    comprobanteId: number;
    /** Lo que se le paga al motorizado por este envío ("Pago del flete"). Solo en el panel del jefe. */
    costoCourier?: number | null;
    referencia: string;
    situacion: SituacionReparto;
    estado: string;
    cliente?: string | null;
    destinatario?: string | null;
    telefono?: string | null;
    direccion?: string | null;
    distrito?: string | null;
    provincia?: string | null;
    referencia_direccion?: string | null;
    coordenadas?: any;
    fechaEstimada?: string | null;
    turnoEnvio?: string | null;
    paquetes?: number | null;
    repartidorId?: number | null;
    repartidor?: RepartidorFila | null;
    tipoVentaReparto?: string | null;
    total?: number | null;
    saldoPendiente?: number | null;
    aCobrar: number;
    cobro?: CobroReparto | null;
    noEntregado?: NoEntregadoReparto | null;
    fotosDespacho?: any;
    fotosEntrega?: any;
    entregadoEn?: string | null;
    observaciones?: string | null;
}

export interface ResumenJefe {
    sinAsignar: number;
    asignados: number;
    enCamino: number;
    entregados: number;
    noEntregados: number;
    devueltos: number;
    porConfirmarCobro: number;
    montoPorConfirmar: number;
    montoPorCobrar: number;
}

export interface ResumenRepartidor {
    repartidorId: number;
    nombre: string;
    color?: string | null;
    celular?: string | null;
    tieneUsuario: boolean;
    asignados: number;
    enCamino: number;
    entregados: number;
    noEntregados: number;
    montoDeclarado: number;
}

export interface RespuestaPedidosJefe {
    data: FilaReparto[];
    total: number;
    page: number;
    totalPages: number;
    resumen: ResumenJefe;
    porRepartidor: ResumenRepartidor[];
}

export interface MotorizadoOpcion {
    id: number;
    nombre: string;
    celular?: string | null;
    color?: string | null;
    tipo?: string | null;
    activo?: boolean;
    usuario?: { id: number; nombre: string; email?: string } | null;
}

/** Entrega del motorizado (`GET /reparto/mis-entregas`). */
export interface EntregaMotorizado {
    comprobanteId: number;
    referencia: string;
    situacion: SituacionReparto;
    estado: string;
    destinatario?: string | null;
    telefono?: string | null;
    direccion?: string | null;
    distrito?: string | null;
    provincia?: string | null;
    referencia_direccion?: string | null;
    coordenadas?: any;
    fechaEstimada?: string | null;
    turnoEnvio?: string | null;
    paquetes?: number | null;
    observaciones?: string | null;
    aCobrar: number;
    formaPagoCobro?: string | null;
    tipoVentaReparto?: string | null;
    cobro?: CobroReparto | null;
    noEntregado?: NoEntregadoReparto | null;
    items: { cantidad: number; descripcion: string }[];
    fotosEntrega?: any;
    entregadoEn?: string | null;
}

export interface ResumenMotorizado {
    pendientes: number;
    enCamino: number;
    entregados: number;
    noEntregados: number;
    cobradoDeclarado: number;
}

export interface RespuestaMisEntregas {
    repartidor: { id: number; nombre: string } | null;
    data: EntregaMotorizado[];
    resumen: ResumenMotorizado;
}

/* ── Etiquetas ─────────────────────────────────────────────────────────── */

export const SITUACIONES: Record<SituacionReparto, { label: string; icono: string; clase: string }> = {
    SIN_ASIGNAR: { label: 'Sin asignar', icono: 'solar:user-cross-bold-duotone', clase: 'bg-gray-100 text-gray-700 dark:bg-slate-700 dark:text-gray-200' },
    ASIGNADO: { label: 'Asignado', icono: 'solar:user-check-bold-duotone', clase: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
    EN_CAMINO: { label: 'En camino', icono: 'solar:scooter-bold-duotone', clase: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
    ENTREGADO: { label: 'Entregado', icono: 'solar:check-circle-bold-duotone', clase: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
    NO_ENTREGADO: { label: 'No entregado', icono: 'solar:close-circle-bold-duotone', clase: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
    DEVUELTO: { label: 'Devuelto', icono: 'solar:undo-left-round-bold-duotone', clase: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' },
};

/** Pestañas del panel del jefe, en el orden en que se trabaja el día. */
export const SITUACIONES_ORDEN: SituacionReparto[] = [
    'SIN_ASIGNAR', 'ASIGNADO', 'EN_CAMINO', 'NO_ENTREGADO', 'ENTREGADO', 'DEVUELTO',
];

export const etiquetaSituacion = (situacion?: string | null): string =>
    SITUACIONES[situacion as SituacionReparto]?.label ?? (situacion ? String(situacion) : '—');

export const MOTIVOS_NO_ENTREGA = [
    { value: 'CLIENTE_AUSENTE', label: 'No había nadie' },
    { value: 'DIRECCION_INCORRECTA', label: 'Dirección equivocada' },
    { value: 'RECHAZO_PEDIDO', label: 'No quiso recibir el pedido' },
    { value: 'NO_TENIA_PAGO', label: 'No tenía para pagar' },
    { value: 'REPROGRAMO_CLIENTE', label: 'Pidió que vuelva otro día' },
    { value: 'OTRO', label: 'Otro motivo' },
];

/** El texto del motivo: el que manda el backend, o el nuestro por código. */
export const etiquetaMotivo = (motivo?: string | null, motivoTexto?: string | null): string =>
    (motivoTexto && String(motivoTexto).trim())
    || MOTIVOS_NO_ENTREGA.find((m) => m.value === motivo)?.label
    || (motivo ? String(motivo) : 'Sin motivo');

/** Medios con los que se cobra en la puerta ("No cobrar" no es un medio). */
export const MEDIOS_COBRO = FORMAS_PAGO_COBRO.filter((f) => f.value !== 'NO_COBRAR');

export const etiquetaMedio = (medio?: string | null): string =>
    MEDIOS_COBRO.find((m) => m.value === medio)?.label ?? (medio ? String(medio) : '—');

/** Yape, Plin, transferencia y POS dejan un número de operación; el efectivo no. */
export const pideNroOperacion = (medio?: string | null): boolean => !!medio && medio !== 'EFECTIVO';

export const TURNOS_REPARTO = [
    { value: 'MANANA', label: 'Mañana' },
    { value: 'TARDE', label: 'Tarde' },
    { value: 'NOCHE', label: 'Noche' },
];

export const etiquetaTurno = (turno?: string | null): string =>
    TURNOS_REPARTO.find((t) => t.value === turno)?.label ?? '';

export const soles = (monto: any): string => `S/ ${(Number(monto) || 0).toFixed(2)}`;

/* ── Orden y agrupación ────────────────────────────────────────────────── */

const PESO_SITUACION: Record<string, number> = {
    EN_CAMINO: 0, ASIGNADO: 1, SIN_ASIGNAR: 1, NO_ENTREGADO: 2, ENTREGADO: 3, DEVUELTO: 4,
};
const PESO_TURNO: Record<string, number> = { MANANA: 0, TARDE: 1, NOCHE: 2 };

/** Lo que el motorizado todavía tiene que resolver hoy. */
export const esPendiente = (e: { situacion?: string | null }): boolean =>
    e.situacion === 'ASIGNADO' || e.situacion === 'EN_CAMINO' || e.situacion === 'SIN_ASIGNAR';

/**
 * Pendientes primero: lo que ya está en la calle arriba, luego lo que falta
 * salir (por turno), y al final lo ya cerrado. No toca el arreglo original.
 */
export function ordenarEntregas<T extends { situacion?: string | null; turnoEnvio?: string | null; comprobanteId: number }>(
    entregas: T[],
): T[] {
    return [...(entregas || [])].sort((a, b) => {
        const s = (PESO_SITUACION[String(a.situacion)] ?? 9) - (PESO_SITUACION[String(b.situacion)] ?? 9);
        if (s) return s;
        const t = (PESO_TURNO[String(a.turnoEnvio)] ?? 5) - (PESO_TURNO[String(b.turnoEnvio)] ?? 5);
        if (t) return t;
        return a.comprobanteId - b.comprobanteId;
    });
}

/* ── Qué puede hacer el motorizado según el estado ─────────────────────── */

const POR_SALIR = ['PREPARANDO', 'CONFIRMADO'];

export function accionesEntrega(e: {
    estado?: string | null; aCobrar?: number | null; cobro?: CobroReparto | null;
}) {
    const estado = String(e.estado || '');
    const cerrado = estado === 'ENTREGADO' || estado === 'DEVUELTO';
    return {
        salir: POR_SALIR.includes(estado),
        entregar: POR_SALIR.includes(estado) || estado === 'EN_CAMINO',
        noEntregar: estado === 'EN_CAMINO',
        // Se puede declarar (o corregir) el cobro mientras el jefe no lo confirme.
        cobrar: Number(e.aCobrar) > 0 && estado !== 'DEVUELTO' && !e.cobro?.confirmadoEn,
        cerrado,
    };
}

/* ── Mapa y teléfono ───────────────────────────────────────────────────── */

/** "-12.05,-77.04", { lat, lng } o { latitud, longitud } → "lat,lng"; si no, null. */
export function coordenadasTexto(coordenadas: any): string | null {
    if (!coordenadas) return null;
    let lat: any; let lng: any;
    if (typeof coordenadas === 'string') {
        const partes = coordenadas.split(/[,;]/).map((p) => p.trim());
        if (partes.length !== 2) return null;
        [lat, lng] = partes;
    } else if (Array.isArray(coordenadas)) {
        [lat, lng] = coordenadas;
    } else if (typeof coordenadas === 'object') {
        lat = coordenadas.lat ?? coordenadas.latitud ?? coordenadas.latitude;
        lng = coordenadas.lng ?? coordenadas.lon ?? coordenadas.longitud ?? coordenadas.longitude;
    }
    if (lat === '' || lng === '' || lat == null || lng == null) return null;
    const la = Number(lat); const lo = Number(lng);
    if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
    if (Math.abs(la) > 90 || Math.abs(lo) > 180 || (la === 0 && lo === 0)) return null;
    return `${la},${lo}`;
}

/** "Lima, Lima" no agrega nada: distrito y provincia sin repetir. */
export function zonaTexto(distrito?: string | null, provincia?: string | null): string {
    const partes = [distrito, provincia].map((v) => String(v ?? '').trim()).filter(Boolean);
    return partes.filter((v, i) => partes.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i).join(', ');
}

/**
 * "Cómo llegar" en Google Maps: por coordenadas si las hay (el pin exacto que
 * dejó el cliente), si no por el texto de la dirección. Sin nada → null.
 */
export function enlaceComoLlegar(e: {
    coordenadas?: any; direccion?: string | null; distrito?: string | null; provincia?: string | null;
}): string | null {
    const coords = coordenadasTexto(e.coordenadas);
    const base = 'https://www.google.com/maps/dir/?api=1&destination=';
    if (coords) return `${base}${encodeURIComponent(coords)}`;
    const texto = [String(e.direccion ?? '').trim(), zonaTexto(e.distrito, e.provincia)].filter(Boolean).join(', ');
    return texto ? `${base}${encodeURIComponent(texto)}` : null;
}

/** Solo dígitos, con 51 delante si es un celular peruano de 9 dígitos. */
export function telefonoWhatsapp(telefono?: string | null): string {
    const digitos = String(telefono ?? '').replace(/\D/g, '');
    if (!digitos) return '';
    if (digitos.length === 9 && digitos.startsWith('9')) return `51${digitos}`;
    return digitos;
}

/* ── Validaciones de los formularios ───────────────────────────────────── */

/** Mensaje de error, o null si se puede enviar. */
export function errorNoEntregado(motivo: string, nota: string): string | null {
    if (!motivo) return 'Elige el motivo.';
    if (motivo === 'OTRO' && !String(nota || '').trim()) return 'Escribe qué pasó.';
    return null;
}

export function errorCobro(monto: any, medio: string): string | null {
    const m = Number(monto);
    if (monto === '' || monto == null || !Number.isFinite(m) || m <= 0) return 'Escribe cuánto cobraste.';
    if (!medio) return 'Elige cómo te pagó.';
    return null;
}

/* ── Fotos ─────────────────────────────────────────────────────────────── */

/** `fotosEntrega` / `fotosDespacho` puede venir como número o como lista. */
export function contarFotos(fotos: any): number {
    if (Array.isArray(fotos)) return fotos.length;
    const n = Number(fotos);
    return Number.isFinite(n) && n > 0 ? n : 0;
}

export function urlsFotos(fotos: any): string[] {
    if (!Array.isArray(fotos)) return [];
    return fotos
        .map((f) => (typeof f === 'string' ? f : f?.url))
        .filter((u): u is string => typeof u === 'string' && !!u);
}

/**
 * Texto del WhatsApp con los datos de la entrega para el motorizado sin
 * usuario: no entra al sistema, así que el jefe marca la entrega por él.
 */
export function mensajeParaMotorizado(fila: {
    referencia?: string | null; destinatario?: string | null; cliente?: string | null;
    direccion?: string | null; distrito?: string | null; aCobrar?: number | null;
}): string {
    const destino = [fila.direccion, fila.distrito].map((v) => String(v ?? '').trim()).filter(Boolean).join(', ');
    return [
        `*${fila.referencia ?? 'Pedido'}* — ${fila.destinatario || fila.cliente || 'Cliente'}`,
        destino ? `📍 ${destino}` : '',
        Number(fila.aCobrar) > 0 ? `💵 Cobrar ${soles(fila.aCobrar)}` : '✅ Ya está pagado',
    ].filter(Boolean).join('\n');
}
