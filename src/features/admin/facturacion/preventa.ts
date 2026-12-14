/**
 * Preventas en notas de pedido (Empresa.preventaEnPedidos).
 *
 * Pedido de PUNTO FERRETERO: el asesor levanta el pedido aunque el producto no
 * esté en el almacén. Con el interruptor activo y documento NOTA DE PEDIDO, lo
 * que no alcanza ya no se bloquea: la línea entra al carrito marcada PREVENTA
 * y el backend le va apartando el stock cuando llega.
 *
 * Sin el interruptor, o en cualquier otro documento, nada de esto aplica y el
 * punto de venta se comporta como siempre.
 *
 * Acá vive solo la regla (sin React), para poder probarla entera.
 */

const numero = (valor: unknown): number => {
    const n = Number(valor);
    return Number.isFinite(n) ? n : 0;
};

/**
 * ¿El punto de venta está en modo preventa?
 *
 * Solo en nota de pedido, con el interruptor de la empresa, y si el pedido NO
 * descuenta stock ahora (un pedido que descuenta es una salida de almacén: ahí
 * sin stock no hay nada que entregar). Farmacia vende por lote y queda fuera.
 */
export const preventaActivaEnPOS = (p: {
    empresa?: { preventaEnPedidos?: boolean | null } | null;
    tipoDoc?: string | null;
    esCotizacion?: boolean;
    descontarStock?: boolean;
    usaLotes?: boolean;
}): boolean =>
    Boolean(p?.empresa?.preventaEnPedidos) &&
    String(p?.tipoDoc ?? '').toUpperCase() === 'NP' &&
    !p?.esCotizacion &&
    !p?.descontarStock &&
    !p?.usaLotes;

export interface LineaCarritoPreventa {
    id?: number | null;
    productoId?: number | null;
    cantidad?: unknown;
    /** Stock que muestra el catálogo (ya sin reservas). */
    stock?: unknown;
    comboId?: number | null;
    esKit?: boolean;
    esItemLibre?: boolean;
    atributosTecnicos?: { tipoProducto?: string | null } | null;
    /**
     * Unidades del stock ya apartadas para preventas de OTROS pedidos (lo manda
     * el catálogo solo si la empresa usa preventas). No están libres.
     */
    apartadoPreventa?: unknown;
    /** Línea de un pedido ya guardado que era preventa (al editarlo). */
    esPreventa?: boolean | null;
    cantidadAsignada?: unknown;
}

/** Solo un producto del catálogo con stock propio puede esperar mercadería. */
export const puedeSerPreventa = (item: LineaCarritoPreventa | null | undefined): boolean => {
    if (!item) return false;
    if (item.comboId || item.esKit || item.esItemLibre) return false;
    if (String(item.atributosTecnicos?.tipoProducto ?? '').toUpperCase() === 'SERVICIO') return false;
    return numero(item.productoId ?? item.id) > 0;
};

/**
 * Lo que de verdad queda LIBRE para un pedido nuevo: el stock que muestra el
 * catálogo (ya sin reservas) menos lo apartado para preventas de otros
 * pedidos. Comparar contra el stock físico prometía unidades ajenas: con 4 en
 * el almacén y las 4 apartadas, un tercer pedido entraba sin marca de
 * preventa y después no se podía convertir en venta.
 */
export const libreParaVender = (item: { stock?: unknown; apartadoPreventa?: unknown } | null | undefined): number => {
    const stock = Math.max(0, numero(item?.stock));
    const apartado = Math.max(0, numero(item?.apartadoPreventa));
    return Math.max(0, Math.round((stock - apartado) * 10000) / 10000);
};

/**
 * Texto corto para el vendedor cuando parte del stock ya está apartada:
 * "0 libres · 4 apartadas para preventas". Null si no hay nada apartado (la
 * pantalla queda como siempre).
 */
export const textoLibrePreventa = (item: { stock?: unknown; apartadoPreventa?: unknown } | null | undefined): string | null => {
    const apartado = Math.max(0, numero(item?.apartadoPreventa));
    if (!(apartado > 0)) return null;
    const libres = libreParaVender(item);
    return `${libres} ${libres === 1 ? 'libre' : 'libres'} · ${apartado} ${apartado === 1 ? 'apartada' : 'apartadas'} para preventas`;
};

/** Lo apartado de una tarjeta del catálogo: con variantes, la suma de las activas. */
export const apartadoDeCatalogo = (item: any): { stock: number; apartadoPreventa: number } => {
    const variantes = (Array.isArray(item?.variantes) ? item.variantes : []).filter(
        (v: any) => String(v?.estado || 'ACTIVO').toUpperCase() === 'ACTIVO',
    );
    if (variantes.length === 0) {
        return { stock: Math.max(0, numero(item?.stock)), apartadoPreventa: Math.max(0, numero(item?.apartadoPreventa)) };
    }
    return {
        stock: variantes.reduce((s: number, v: any) => s + Math.max(0, numero(v?.stock)), 0),
        apartadoPreventa: variantes.reduce((s: number, v: any) => s + Math.max(0, numero(v?.apartadoPreventa)), 0),
    };
};

/**
 * Unidades de la línea que no están libres en el almacén.
 *
 * Línea nueva: cantidad − lo libre (stock del catálogo menos lo apartado para
 * otros pedidos). Línea de un pedido que se está editando: lo que el backend
 * todavía no le apartó (lo suyo cuenta como suyo; ahí el carrito no trae el
 * stock real).
 */
export const unidadesEnPreventa = (item: LineaCarritoPreventa | null | undefined): number => {
    if (!item || !puedeSerPreventa(item)) return 0;
    const cantidad = Math.max(0, numero(item.cantidad));
    const tiene =
        item.esPreventa === true
            ? Math.max(0, numero(item.cantidadAsignada))
            : item.stock === undefined || item.stock === null
              ? cantidad
              : libreParaVender(item);
    return Math.max(0, Math.round((cantidad - tiene) * 10000) / 10000);
};

/** La línea va al backend con `esPreventa: true`. */
export const esLineaPreventa = (
    item: LineaCarritoPreventa | null | undefined,
    preventaActiva: boolean,
): boolean => {
    if (!preventaActiva || !item || !puedeSerPreventa(item)) return false;
    return item.esPreventa === true || unidadesEnPreventa(item) > 0;
};

/** Texto de la etiqueta del carrito: "3 en preventa". */
export const etiquetaPreventa = (item: LineaCarritoPreventa | null | undefined): string => {
    const faltan = unidadesEnPreventa(item);
    return faltan > 0 ? `${faltan} en preventa` : 'Preventa';
};

/** Aviso al agregar por encima del stock en modo preventa. */
export const avisoPreventa = (descripcion: unknown, libres: unknown, cantidad: unknown): string => {
    const hay = Math.max(0, numero(libres));
    const faltan = Math.max(0, Math.round((numero(cantidad) - hay) * 10000) / 10000);
    const nombre = String(descripcion || 'este producto').toUpperCase();
    return hay > 0
        ? `${nombre}: hay ${hay} ${hay === 1 ? 'libre' : 'libres'} y ${faltan} ${faltan === 1 ? 'queda' : 'quedan'} en PREVENTA`
        : `${nombre} no tiene stock libre: entra al pedido como PREVENTA`;
};

/** Campo extra de la línea en el payload (vacío si no es preventa). */
export const camposPreventa = (
    item: LineaCarritoPreventa | null | undefined,
    preventaActiva: boolean,
): { esPreventa?: true } => (esLineaPreventa(item, preventaActiva) ? { esPreventa: true } : {});

/** Mensaje al querer meter un kit sin stock en modo preventa. */
export const MENSAJE_KIT_SIN_PREVENTA = 'Los kits no se venden en preventa: agrega sus productos por separado.';
