/**
 * Orden del catálogo de la tienda: el servidor ordena TODO el catálogo
 * (`?sort=` en /public/store/:slug/products) y "Cargar más" sigue ese orden.
 *
 * Compatibilidad: el front puede desplegarse antes que el backend. El backend
 * nuevo responde `sortAplicado`; si no viene (backend viejo) o no coincide con
 * lo pedido, la tienda ordena en el navegador lo ya cargado, como antes.
 */

/** Valores que entiende el backend. */
export type SortServidor = 'relevancia' | 'precio_asc' | 'precio_desc' | 'nuevos' | 'nombre_asc' | 'mas_vendidos';

/** Lo que las plantillas ponen en `sortBy` (y en la URL `?sort=`) → backend. */
const A_SERVIDOR: Record<string, SortServidor> = {
    relevance: 'relevancia',
    'price-asc': 'precio_asc',
    'price-desc': 'precio_desc',
    'name-asc': 'nombre_asc',
    new: 'nuevos',
    newest: 'nuevos',
    novedades: 'nuevos',
    'best-sellers': 'mas_vendidos',
};

/** Orden que se pide al servidor para un `sortBy` (desconocido → relevancia). */
export function sortServidor(sortBy: string | null | undefined): SortServidor {
    const k = String(sortBy ?? '').trim();
    return Object.prototype.hasOwnProperty.call(A_SERVIDOR, k) ? A_SERVIDOR[k] : 'relevancia';
}

/**
 * Params de orden para la consulta. Relevancia sin "solo con stock" no manda
 * nada: la URL queda igual que antes (misma caché, mismo backend viejo).
 */
export function paramsOrdenCatalogo(
    sortBy: string | null | undefined,
    soloEnStock = false,
): { sort?: SortServidor; enStock?: 'true' } {
    const sort = sortServidor(sortBy);
    return {
        ...(sort !== 'relevancia' ? { sort } : {}),
        ...(soloEnStock ? { enStock: 'true' as const } : {}),
    };
}

/** Lo que el backend dice que aplicó (en `data` o `data.data`, según el envoltorio). */
export function metaOrdenRespuesta(body: unknown): { sortAplicado?: string; enStock?: boolean } {
    const b = body as any;
    const meta = b?.data && !Array.isArray(b.data) ? b.data : b;
    return {
        sortAplicado: typeof meta?.sortAplicado === 'string' ? meta.sortAplicado : undefined,
        enStock: typeof meta?.enStock === 'boolean' ? meta.enStock : undefined,
    };
}

/** ¿El servidor ordenó (y filtró por stock) como se le pidió? */
export function servidorAplicoOrden(body: unknown, sortBy: string | null | undefined, soloEnStock = false): boolean {
    const meta = metaOrdenRespuesta(body);
    if (meta.sortAplicado !== sortServidor(sortBy)) return false;
    return !soloEnStock || meta.enStock === true;
}

const nuevos = new Set(['new', 'novedades', 'newest']);

/**
 * Respaldo para un backend viejo: ordena en el navegador lo ya cargado (los
 * productos ya vienen con `withPricing`: `precioUnitario` es el que se cobra).
 * No muta la lista.
 */
export function ordenarLocal<T extends { id?: unknown; precioUnitario?: unknown; descripcion?: unknown }>(
    productos: readonly T[],
    sortBy: string | null | undefined,
): T[] {
    const list = [...productos];
    const precio = (p: T) => Number(p.precioUnitario || 0);
    const nombre = (p: T) => String(p.descripcion || '');
    if (sortBy === 'price-asc') return list.sort((a, b) => precio(a) - precio(b));
    if (sortBy === 'price-desc') return list.sort((a, b) => precio(b) - precio(a));
    if (sortBy === 'name-asc') return list.sort((a, b) => nombre(a).localeCompare(nombre(b)));
    // "Novedades": lo último que se cargó primero.
    if (sortBy && nuevos.has(sortBy)) return list.sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
    return list;
}

/** Respaldo de "solo con stock" sobre lo cargado (backend viejo). */
export function filtrarEnStockLocal<T extends { stock?: unknown; variantes?: Array<{ stock?: unknown }> | null }>(
    productos: readonly T[],
): T[] {
    return productos.filter(
        (p) =>
            Number(p.stock ?? 0) > 0 ||
            (Array.isArray(p.variantes) && p.variantes.some((v) => Number(v?.stock ?? 0) > 0)),
    );
}

/** Une una página nueva a lo cargado sin repetir productos (por id). */
export function unirPagina<T extends { id?: unknown }>(previos: readonly T[], nuevosItems: readonly T[]): T[] {
    const vistos = new Set(previos.map((p) => p.id));
    return [...previos, ...nuevosItems.filter((p) => p.id == null || !vistos.has(p.id))];
}

/** Hay más páginas por pedir. */
export function hayMasProductos(cargados: number, total: number): boolean {
    return Number.isFinite(total) && total > cargados && cargados > 0;
}
