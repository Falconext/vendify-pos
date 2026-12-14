/**
 * Preventas en notas de pedido: lo que el asesor vendió sin stock y cuánto de
 * eso ya tiene mercadería apartada. Tipos del contrato de `/preventas` y la
 * lógica de pantalla (pestañas, progreso, etiquetas), sin React.
 */

export type EstadoLinea = 'PENDIENTE' | 'PARCIAL' | 'LISTA';

export interface LineaPreventa {
    detalleId: number;
    comprobanteId: number;
    /** "NP01-00000012". */
    referencia: string;
    fecha: string;
    cliente: string;
    vendedor: string;
    productoId: number;
    codigo: string;
    descripcion: string;
    cantidad: number;
    asignada: number;
    pendiente: number;
    estado: EstadoLinea;
    /** Todas las líneas de preventa del pedido están completas. */
    pedidoListo: boolean;
}

export interface ResumenPreventas {
    pedidos: number;
    unidadesComprometidas: number;
    unidadesAsignadas: number;
    unidadesPendientes: number;
}

export interface RespuestaPreventas {
    data: LineaPreventa[];
    total: number;
    page: number;
    totalPages: number;
    resumen: ResumenPreventas;
}

export interface ProductoPreventa {
    productoId: number;
    codigo: string;
    descripcion: string;
    stock: number;
    comprometido: number;
    asignado: number;
    pendiente: number;
    enCamino: number;
}

export const RESUMEN_VACIO: ResumenPreventas = {
    pedidos: 0, unidadesComprometidas: 0, unidadesAsignadas: 0, unidadesPendientes: 0,
};

/** Pestañas de la página y el `estado` que cada una pide al backend. */
export type PestanaPreventas = 'PENDIENTES' | 'LISTAS' | 'PRODUCTOS';

export const PESTANAS: { clave: PestanaPreventas; titulo: string; ayuda: string }[] = [
    { clave: 'PENDIENTES', titulo: 'Pendientes', ayuda: 'Líneas que todavía esperan mercadería' },
    { clave: 'LISTAS', titulo: 'Listas', ayuda: 'Líneas con todo su stock apartado' },
    { clave: 'PRODUCTOS', titulo: 'Por producto', ayuda: 'Cuánto falta de cada producto' },
];

export const estadoDePestana = (pestana: PestanaPreventas): 'PENDIENTE' | 'LISTA' | null =>
    pestana === 'PENDIENTES' ? 'PENDIENTE' : pestana === 'LISTAS' ? 'LISTA' : null;

const numero = (valor: unknown): number => {
    const n = Number(valor);
    return Number.isFinite(n) ? n : 0;
};

/** Avance de 0 a 100 de lo apartado sobre lo pedido (nunca se pasa). */
export const porcentajeAsignado = (asignada: unknown, cantidad: unknown): number => {
    const total = numero(cantidad);
    if (!(total > 0)) return 0;
    return Math.max(0, Math.min(100, Math.round((numero(asignada) / total) * 100)));
};

/** "3 / 10": lo apartado sobre lo pedido, sin ceros de más. */
export const textoProgreso = (asignada: unknown, cantidad: unknown): string =>
    `${cantidadLegible(asignada)} / ${cantidadLegible(cantidad)}`;

/** 5 → "5", 2.5 → "2.5", 0.125 → "0.125". */
export const cantidadLegible = (valor: unknown): string => {
    const n = Math.round(numero(valor) * 1000) / 1000;
    return String(n);
};

export const ESTADOS: Record<EstadoLinea, { texto: string; clase: string }> = {
    PENDIENTE: { texto: 'Pendiente', clase: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
    PARCIAL: { texto: 'Parcial', clase: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
    LISTA: { texto: 'Lista', clase: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
};

/**
 * Etiqueta de preventa de un pedido en los listados (notas de pedido y panel
 * de ventas). El backend manda `preventa: { lineas, pendientes } | null`.
 * "Lista" cuando ya no espera nada; null si el pedido no tiene preventa.
 */
export const etiquetaPreventaDePedido = (
    preventa: { lineas?: number; pendientes?: number } | null | undefined,
): { texto: string; lista: boolean; titulo: string } | null => {
    const lineas = numero(preventa?.lineas);
    if (!preventa || lineas <= 0) return null;
    const pendientes = numero(preventa.pendientes);
    if (pendientes <= 0) {
        return { texto: 'Preventa lista', lista: true, titulo: 'Llegó la mercadería: ya se puede convertir en venta' };
    }
    return {
        texto: 'Preventa',
        lista: false,
        titulo: `${pendientes} de ${lineas} ${lineas === 1 ? 'producto espera' : 'productos esperan'} mercadería`,
    };
};

export const CLASE_ETIQUETA_PREVENTA = (lista: boolean): string =>
    lista
        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
        : 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300';

/** Lo que falta de un producto que NO viene en ninguna orden de compra. */
export const faltaPedirAlProveedor = (p: Pick<ProductoPreventa, 'pendiente' | 'enCamino'>): number =>
    Math.max(0, Math.round((numero(p.pendiente) - numero(p.enCamino)) * 1000) / 1000);

/** Consulta de `GET /preventas`. */
export function consultaPreventas(f: {
    estado?: 'PENDIENTE' | 'LISTA' | 'TODAS' | null;
    productoId?: number | null;
    buscar?: string;
    page?: number;
    limit?: number;
}): string {
    const q = new URLSearchParams();
    q.set('estado', f.estado || 'TODAS');
    if (f.productoId != null && f.productoId > 0) q.set('productoId', String(f.productoId));
    if (f.buscar?.trim()) q.set('buscar', f.buscar.trim());
    q.set('page', String(f.page ?? 1));
    q.set('limit', String(f.limit ?? 50));
    return q.toString();
}

/** Filtro local de la pestaña "Por producto" (ese listado no se pagina). */
export const filtrarProductos = (productos: ProductoPreventa[], buscar: string): ProductoPreventa[] => {
    const texto = buscar.trim().toLowerCase();
    if (!texto) return productos;
    return productos.filter((p) => `${p.codigo} ${p.descripcion}`.toLowerCase().includes(texto));
};
