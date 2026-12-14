// "Mis precios son sin IGV" (Empresa.preciosSinIgv, Perfil → Configuración).
//
// Pedido de Krezka: vende sus planes "S/ 129.90 + IGV". El POS siempre tomó el
// precio del producto como precio CON IGV: Plan 129.90 + Instalación 50.00
// salían Op. Gravada 152.46 + IGV 27.44 = 179.90. Con el interruptor, las líneas
// gravadas valen precio × 1.18 (153.28 + 59.00 = 212.28; Op. Gravada 179.90 +
// IGV 32.38) y eso es lo que paga el cliente.
//
// Cómo se aplica: cada línea del carrito guarda en `factorIgv` el factor que
// YA lleva su precio (sin el campo = 1, el comportamiento de siempre). Así:
//  - una línea nueva se escala una sola vez al entrar al carrito
//    (`lineaNuevaConIgv`, en el addProductsInvoice del POS);
//  - lo que se calcula desde la propia línea (cantidad, escalas por mayor,
//    mezcla, moneda, quitar del kit) ya sale con IGV sin tocar nada;
//  - lo que trae un precio NUEVO del catálogo a una línea existente (cambio de
//    lista, presentación, sumar al kit desarmado) lo pasa por `precioALinea`;
//  - si cambia la afectación (regalo ↔ onerosa) o la operación (exportación),
//    `reescalarLinea` lleva la línea al factor que le toca.
//
// Las líneas traídas de un documento ya emitido (NV/COT/pedido de la tienda)
// conservan su precio: ya es lo que se le cobró o se le ofreció al cliente.
// El backend no cambia: recibe `nuevoValorUnitario` CON IGV, como siempre.

export const FACTOR_IGV = 1.18;

export interface ContextoIgv {
    /** Empresa.preciosSinIgv */
    activo: boolean;
    /** Operación de exportación (Catálogo 51): todo va a afectación 40, sin IGV. */
    exportacion?: boolean;
    /** Tipo de documento en pantalla. Las notas de crédito/débito no suman nada. */
    tipoDoc?: string | null;
}

export const SIN_IGV_SUMADO: ContextoIgv = { activo: false };

const redondear2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Solo la venta gravada onerosa (Catálogo 07 código 10). Sin código, el POS la trata como gravada. */
export const esGravadaOnerosa = (codigo: unknown): boolean => {
    const c = String(codigo ?? '').trim();
    return c === '' || c === '10';
};

/** Precio que viene de un documento ya emitido o de un pedido ya cobrado: no se le suma nada. */
export const precioFijo = (linea: any): boolean => Boolean(linea?.precioDelDocumento || linea?.igvIncluido);

/** Factor que ya lleva el precio de la línea. */
export const factorActual = (linea: any): number => {
    const f = Number(linea?.factorIgv);
    return Number.isFinite(f) && f > 0 ? f : 1;
};

/** ¿El contexto suma IGV? (empresa con el interruptor, sin exportación, no es NC/ND). */
export const sumaIgv = (ctx: ContextoIgv | null | undefined): boolean =>
    Boolean(ctx?.activo) && !ctx?.exportacion && !['07', '08'].includes(String(ctx?.tipoDoc ?? ''));

/**
 * El factor que le corresponde a la línea en este contexto. Una línea de precio
 * fijo se queda con el que tiene. `ignorarFijo`: la línea va a recibir un precio
 * nuevo del catálogo (p. ej. el cajero cambió de lista a mano).
 */
export function factorIgvDeLinea(linea: any, ctx: ContextoIgv | null | undefined, opts?: { ignorarFijo?: boolean }): number {
    if (!opts?.ignorarFijo && precioFijo(linea)) return factorActual(linea);
    if (!sumaIgv(ctx)) return 1;
    return esGravadaOnerosa(linea?.tipoAfectacionIGV) ? FACTOR_IGV : 1;
}

/**
 * Multiplica un precio por `ratio` redondeando a 2 decimales lo que el cliente
 * ve como precio: el unitario (129.90 → 153.28) o, en un paquete, el precio del
 * PACK (la línea guarda el precio por unidad = pack / unidades).
 */
export function escalarPrecio(precio: number, ratio: number, unidades = 1): number {
    const p = Number(precio);
    if (ratio === 1 || !Number.isFinite(p)) return precio;
    const u = Number(unidades) > 1 ? Number(unidades) : 1;
    return redondear2(p * u * ratio) / u;
}

/** Un precio del catálogo (sin IGV) llevado a la escala de la línea. */
export const precioALinea = (precio: number, linea: any, unidades = 1): number =>
    escalarPrecio(precio, factorActual(linea), unidades);

const unidadesDePaquete = (linea: any): number => {
    const u = Number(linea?.unidadesPorPaquete) || 1;
    return linea?.esPaquete && u > 1 ? u : 1;
};

/** Total/valor/IGV de la línea con su descuento por línea (misma fórmula del POS). */
export function totalesDeLinea(precioUnitario: number, cantidad: number, descuentoPct = 0) {
    const subtotal = Number(precioUnitario) * Number(cantidad) * (1 - (Number(descuentoPct) || 0) / 100);
    return {
        total: subtotal.toFixed(2),
        sale: (subtotal / 1.18).toFixed(2),
        igv: (subtotal - subtotal / 1.18).toFixed(2),
    };
}

/**
 * La línea con todos sus precios llevados a `factorNuevo`. Con `totales` también
 * recalcula total/sale/igv (para una línea que ya está en el carrito; a una
 * nueva se los pone el store).
 */
export function reescalarLinea(linea: any, factorNuevo: number, opts?: { totales?: boolean }): any {
    const actual = factorActual(linea);
    if (!linea || actual === factorNuevo) return linea;
    const ratio = factorNuevo / actual;
    const u = unidadesDePaquete(linea);
    const esc = (v: any, unidades = 1) =>
        v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? v : escalarPrecio(Number(v), ratio, unidades);

    const nueva: any = {
        ...linea,
        precioUnitario: esc(linea.precioUnitario, u),
        precioBase: esc(linea.precioBase, u),
        precioUnidadSuelta: esc(linea.precioUnidadSuelta),
        kitPrecioCompleto: esc(linea.kitPrecioCompleto),
        preciosMayorista: Array.isArray(linea.preciosMayorista)
            ? linea.preciosMayorista.map((r: any) => ({ ...r, precio: esc(r?.precio) }))
            : linea.preciosMayorista,
        kitComponentes: Array.isArray(linea.kitComponentes)
            ? linea.kitComponentes.map((c: any) => ({ ...c, precio: esc(c?.precio) }))
            : linea.kitComponentes,
        factorIgv: factorNuevo,
    };
    // No inventar campos que la línea no tenía.
    for (const k of ['precioBase', 'precioUnidadSuelta', 'kitPrecioCompleto', 'preciosMayorista', 'kitComponentes']) {
        if (!(k in linea)) delete nueva[k];
    }
    if (opts?.totales) {
        Object.assign(nueva, totalesDeLinea(Number(nueva.precioUnitario) || 0, Number(nueva.cantidad) || 0, Number(nueva.descuento) || 0));
    }
    return nueva;
}

/**
 * Una línea que entra al carrito. Se escala una sola vez: si ya trae `factorIgv`
 * (se re-agrega una línea existente) o su precio es fijo, pasa tal cual.
 */
export function lineaNuevaConIgv(linea: any, ctx: ContextoIgv | null | undefined): any {
    if (!linea || linea.factorIgv != null || precioFijo(linea)) return linea;
    const f = factorIgvDeLinea(linea, ctx);
    return f === 1 ? linea : reescalarLinea(linea, f);
}

/**
 * Un cambio sobre una línea existente. Solo actúa si el cambio trae la
 * afectación (marcar como regalo, volver a onerosa): la línea pasa al factor de
 * su nueva afectación. Cualquier otro cambio se deja igual.
 */
export function cambioDeLineaConIgv(previa: any, cambio: any, ctx: ContextoIgv | null | undefined): any {
    if (!cambio || !previa || !('tipoAfectacionIGV' in cambio)) return cambio;
    const unida = { ...previa, ...cambio };
    if (precioFijo(unida)) return cambio;
    const f = factorIgvDeLinea(unida, ctx);
    if (f === factorActual(unida)) return cambio;
    return reescalarLinea(unida, f, { totales: true });
}

/** Las líneas que hay que llevar a otro factor porque cambió el contexto (p. ej. exportación). */
export function lineasPorReescalar(lineas: any[], ctx: ContextoIgv | null | undefined): { index: number; linea: any }[] {
    return (lineas || []).flatMap((l, index) => {
        if (!l || precioFijo(l)) return [];
        const f = factorIgvDeLinea(l, ctx);
        return f === factorActual(l) ? [] : [{ index, linea: reescalarLinea(l, f, { totales: true }) }];
    });
}

/**
 * `nuevoValorUnitario` que viaja al backend (precio CON IGV): el de la línea con
 * su descuento por línea, el prorrateo del descuento global y, si la línea se
 * factura como paquete, por las unidades del paquete.
 */
export const precioDeEmision = (
    precioUnitario: number,
    descuentoPct: number,
    factorDescuentoProrrateo: number,
    multiplicador: number,
): number =>
    Number(precioUnitario) *
    (1 - Number(descuentoPct || 0) / 100) *
    factorDescuentoProrrateo *
    multiplicador;
