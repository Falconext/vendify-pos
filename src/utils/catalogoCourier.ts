/**
 * Lista de agencias de Shalom/Olva tal como la devuelve el backend, con de
 * dónde salió cuando el courier no respondía (respaldo-agencias.ts). Antes una
 * lista vacía quedaba guardada toda la sesión: aunque el courier volviera, el
 * selector seguía vacío hasta recargar.
 */
export interface MetaCatalogo {
    /** 'memoria' | 'guardada' | 'historial' cuando vino de respaldo. */
    origen: string | null;
    guardadoEn: string | null;
    caido: boolean;
    mensaje: string | null;
}

export function leerCatalogo<T>(res: any): { data: T[]; meta: MetaCatalogo } {
    const w = res?.data?.data ?? res?.data ?? {};
    const raw = Array.isArray(w) ? w : (w?.data ?? []);
    return {
        data: Array.isArray(raw) ? raw : [],
        meta: {
            origen: w?.respaldo?.origen ?? null,
            guardadoEn: w?.respaldo?.guardadoEn ?? null,
            caido: Boolean(w?.caida?.caido) || Boolean(w?.respaldo),
            mensaje: w?.caida?.mensaje ?? null,
        },
    };
}

/** Una lista completa y fresca se guarda en la sesión; una de respaldo, solo 5 min. */
export function vigenciaCatalogoMs(meta: MetaCatalogo, total: number): number {
    if (total === 0) return 0;
    return meta.origen ? 5 * 60_000 : Number.POSITIVE_INFINITY;
}

export function avisoCatalogo(nombre: string, meta: MetaCatalogo): string | null {
    if (!meta.origen) return null;
    const fecha = meta.guardadoEn ? new Date(meta.guardadoEn).toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit' }) : null;
    if (meta.origen === 'historial') return `${nombre} no responde: se muestran las agencias que ya usaste en envíos. Si no está la tuya, escríbela.`;
    return `${nombre} no responde: lista de agencias guardada${fecha ? ` el ${fecha}` : ''}.`;
}
