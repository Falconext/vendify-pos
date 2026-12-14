/**
 * Varias notas de clientes distintos → una boleta por cada nota (AROMA360,
 * 27-11). El backend revisa qué sale (`comprobante/boletas-por-nota/revisar`)
 * y emite una por una (`comprobante/boletas-por-nota/:id`): cada boleta es la
 * conversión de su nota, sin volver a cobrar ni a descontar stock.
 */
import type { NotaElegida } from './seleccionNotas';

export interface RevisionNota {
    id: number;
    documento: string | null;
    cliente: string;
    total: number;
    moneda: 'PEN' | 'USD';
    /** Por qué se salta (null = sale). */
    motivo: string | null;
}

export type EstadoEmision =
    | { tipo: 'pendiente' }
    | { tipo: 'emitiendo' }
    | { tipo: 'emitida'; boleta: string }
    /** Creada, pero SUNAT no respondió: el reintento automático la envía. */
    | { tipo: 'por_enviar'; boleta: string; mensaje: string }
    | { tipo: 'error'; mensaje: string };

/** Por qué no se puede usar la opción (null = sí se puede). */
export function motivoNoBoletasPorNota(notas: NotaElegida[]): string | null {
    if (notas.length === 0) return 'Elige notas';
    if (notas.every((n) => n.convertidoA)) return 'Las notas elegidas ya tienen boleta o factura';
    return null;
}

const redondear = (n: number) => Math.round(n * 100) / 100;

/** Lo que va a salir, separado por moneda (no se suman soles con dólares). */
export function resumenRevision(filas: RevisionNota[]) {
    const salen = filas.filter((f) => !f.motivo);
    const total = (moneda: 'PEN' | 'USD') =>
        redondear(salen.filter((f) => f.moneda === moneda).reduce((s, f) => s + f.total, 0));
    return {
        salen,
        saltadas: filas.filter((f) => f.motivo),
        totalPEN: total('PEN'),
        totalUSD: total('USD'),
    };
}

/**
 * Qué hacer con la respuesta de una emisión. Solo una aceptada deja seguir
 * sola con la siguiente; cualquier otra cosa para el lote para que alguien
 * la mire (así un problema de credenciales no se repite en todas).
 */
export function estadoDeRespuesta(resp: { success: boolean; data?: any; error?: string }): EstadoEmision {
    if (!resp.success) return { tipo: 'error', mensaje: resp.error || 'No se pudo emitir' };
    const d = resp.data ?? {};
    const boleta = String(d.boleta ?? '');
    if (d.estado === 'EMITIDO') return { tipo: 'emitida', boleta };
    return {
        tipo: 'por_enviar',
        boleta,
        mensaje: d.mensaje
            ? `SUNAT no respondió (${d.mensaje}). Se reintenta sola.`
            : `Quedó ${String(d.estado ?? 'pendiente').toLowerCase()}. Se reintenta sola.`,
    };
}

/** Un error de red o de tiempo: no se sabe si la boleta salió. */
export const esErrorSinRespuesta = (mensaje: string) =>
    /timeout|network|Network Error|ECONN|aborted/i.test(mensaje);

/** "3 boletas emitidas", "2 boletas emitidas y 1 por enviar a SUNAT". */
export function mensajeFinal(aceptadas: number, porEnviar: number): string {
    const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
    const partes = [aceptadas > 0 ? plural(aceptadas, 'boleta emitida', 'boletas emitidas') : ''];
    if (porEnviar > 0) partes.push(`${porEnviar} por enviar a SUNAT`);
    return partes.filter(Boolean).join(aceptadas > 0 ? ' y ' : '') || 'Nada emitido';
}
