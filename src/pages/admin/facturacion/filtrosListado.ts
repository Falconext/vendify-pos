/**
 * Filtros de los listados de comprobantes (notas de venta/pedido y formales).
 *
 * El listado y su exporte arman los parámetros con ESTA función: así el
 * Excel/PDF sale con exactamente los filtros que hay en pantalla. Antes cada
 * uno armaba los suyos y el exporte se olvidaba de la búsqueda.
 */

export type TipoNotaFiltro = 'TODOS' | 'NV' | 'NP';

export const TIPOS_NOTA_OPCIONES: { id: TipoNotaFiltro; value: string }[] = [
    { id: 'TODOS', value: 'Todos los documentos' },
    { id: 'NV', value: 'Notas de venta' },
    { id: 'NP', value: 'Notas de pedido' },
];

export interface FiltrosInformales {
    search?: string;
    fechaInicio: string;
    fechaFin: string;
    /** Estado de pago (`TODOS` = sin filtro). */
    estadoPago?: string;
    /** Estado de fabricación de las OT (`TODOS` = sin filtro). */
    estadoOT?: string;
    tipoDoc?: TipoNotaFiltro;
    /** Filtro rápido "Pedidos sin convertir". */
    sinConvertir?: boolean;
    sedeId?: number | null;
    /** Solo si el usuario puede filtrar por vendedor. */
    usuarioId?: number | null;
    /** Solo las notas que llevan este producto (o una de sus variantes). */
    productoId?: number | null;
    clienteId?: number | null;
}

/** Filtros de las notas de venta/pedido para `comprobante/listar` y `comprobante/exportar-resumen`. */
export function paramsInformales(f: FiltrosInformales): Record<string, string | number> {
    const params: Record<string, string | number> = {
        tipoComprobante: 'INFORMAL',
        fechaInicio: f.fechaInicio,
        fechaFin: f.fechaFin,
    };
    const search = (f.search ?? '').trim();
    if (search) params.search = search;
    if (f.estadoPago && f.estadoPago !== 'TODOS') params.estadoPago = f.estadoPago;
    if (f.estadoOT && f.estadoOT !== 'TODOS') params.estadoOT = f.estadoOT;
    // "Pedidos sin convertir" ya implica nota de pedido: manda sobre el tipo elegido.
    if (f.sinConvertir) {
        params.sinConvertir = 'true';
        params.tipoDoc = 'NP';
    } else if (f.tipoDoc && f.tipoDoc !== 'TODOS') {
        params.tipoDoc = f.tipoDoc;
    }
    if (f.usuarioId) params.usuarioId = f.usuarioId;
    if (f.sedeId) params.sedeId = f.sedeId;
    if (f.productoId) params.productoId = f.productoId;
    if (f.clienteId) params.clienteId = f.clienteId;
    return params;
}

export interface FiltrosFormales {
    search?: string;
    fechaInicio: string;
    fechaFin: string;
    /** Estado SUNAT (`TODOS` = sin filtro). */
    estado?: string;
    soloPendientesSunat?: boolean;
    sedeId?: number | null;
    usuarioId?: number | null;
    /** Solo los comprobantes que llevan este producto (o una de sus variantes). */
    productoId?: number | null;
    clienteId?: number | null;
}

/** Filtros de boletas/facturas para `comprobante/listar` y `comprobante/exportar-resumen`. */
export function paramsFormales(f: FiltrosFormales): Record<string, string | number> {
    const params: Record<string, string | number> = {
        tipoComprobante: 'FORMAL',
        // Con "pendientes en SUNAT" el rango no aplica: salen los de cualquier mes.
        ...(f.soloPendientesSunat ? {} : { fechaInicio: f.fechaInicio, fechaFin: f.fechaFin }),
    };
    const search = (f.search ?? '').trim();
    if (search) params.search = search;
    if (f.estado && f.estado !== 'TODOS') params.estado = f.estado;
    if (f.soloPendientesSunat) params.soloPendientesSunat = 'true';
    if (f.usuarioId) params.usuarioId = f.usuarioId;
    if (f.sedeId) params.sedeId = f.sedeId;
    if (f.productoId) params.productoId = f.productoId;
    if (f.clienteId) params.clienteId = f.clienteId;
    return params;
}

/** Nombre del archivo exportado de las notas, según el recorte. */
export function nombreExporteInformales(f: Pick<FiltrosInformales, 'tipoDoc' | 'sinConvertir' | 'fechaInicio' | 'fechaFin'>): string {
    const base = f.sinConvertir
        ? 'pedidos_sin_convertir'
        : f.tipoDoc === 'NP'
            ? 'notas_de_pedido'
            : f.tipoDoc === 'NV'
                ? 'notas_de_venta'
                : 'notas_de_venta_y_pedido';
    return `${base}_${f.fechaInicio}_a_${f.fechaFin}`;
}
