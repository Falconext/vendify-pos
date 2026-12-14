import { canalVentaInfo } from '@/utils/canalesVenta';

/**
 * Exportar "lo que se ve" en el panel de ventas.
 *
 * El panel filtra en el navegador (pestaña, búsqueda, courier, estado, canal…)
 * y el exporte solo mandaba fechas, sede y vendedor: uno filtraba "Shalom, en
 * camino", exportaba, y el Excel traía todas las ventas del rango. Ahora se
 * mandan los ids de las filas visibles y el backend exporta exactamente esas
 * (con su mismo candado de sede y vendedor).
 */

/** Tope del backend (`MAX_IDS_EXPORT` en comprobante/filtros-listado.ts). */
export const MAX_IDS_EXPORT = 5000;

/** Valor del filtro de canal para "ventas sin canal marcado". */
export const CANAL_SIN_MARCAR = '__SIN_CANAL__';

interface FilaExportable {
    comprobanteId: number | null;
}

/**
 * Ids de comprobante de las filas visibles, sin repetir y en el orden de la
 * tabla. Los pedidos de la tienda que todavía no tienen comprobante no se
 * pueden exportar por este camino: se cuentan aparte para avisar.
 */
export function idsParaExportar(filas: FilaExportable[]): { ids: number[]; sinComprobante: number } {
    const ids = new Set<number>();
    let sinComprobante = 0;
    for (const f of filas) {
        const id = Number(f.comprobanteId);
        if (f.comprobanteId != null && Number.isInteger(id) && id > 0) ids.add(id);
        else sinComprobante += 1;
    }
    return { ids: [...ids], sinComprobante };
}

/** ¿La fila pasa el filtro de canal de venta? Vacío = todos. */
export function pasaFiltroCanal(canalVenta: string | null | undefined, filtro: string): boolean {
    if (!filtro) return true;
    const canal = String(canalVenta ?? '').trim().toUpperCase();
    if (filtro === CANAL_SIN_MARCAR) return !canal;
    return canal === filtro.toUpperCase();
}

const ETIQUETA_TAB: Record<string, string> = {
    VENTAS: 'Ventas sin despacho',
    CON_DESPACHO: 'Con despacho',
    POR_COBRAR: 'Por cobrar',
};

export interface FiltrosPanel {
    tab?: string;
    busqueda?: string;
    fechaEnvio?: string;
    courier?: string;
    estado?: string;
    repartidor?: string;
    vendedor?: string;
    metodoPago?: string;
    producto?: string;
    serie?: string;
    dni?: string;
    canal?: string;
    sede?: string;
}

/**
 * Los filtros puestos, en una línea, para la cabecera del archivo: quien abre
 * el Excel una semana después tiene que saber qué recorte es.
 */
export function describirFiltrosPanel(f: FiltrosPanel): string {
    const canal = f.canal === CANAL_SIN_MARCAR ? 'Sin canal' : canalVentaInfo(f.canal)?.nombre ?? f.canal;
    const partes: Array<[string, string | undefined]> = [
        ['Pestaña', f.tab ? ETIQUETA_TAB[f.tab] : undefined],
        ['Sale el', f.fechaEnvio],
        ['Sede', f.sede],
        ['Vendedor', f.vendedor],
        ['Courier', f.courier],
        ['Estado', f.estado],
        ['Repartidor', f.repartidor],
        ['Medio de pago', f.metodoPago],
        ['Canal', f.canal ? canal : undefined],
        ['Producto', f.producto?.trim()],
        ['Serie', f.serie?.trim()],
        ['Doc. cliente', f.dni?.trim()],
        ['Búsqueda', f.busqueda?.trim()],
    ];
    return partes
        .filter(([, v]) => Boolean(v))
        .map(([k, v]) => `${k}: ${v}`)
        .join(' · ');
}
