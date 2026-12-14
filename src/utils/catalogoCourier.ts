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

/**
 * Última lista buena de agencias guardada en este navegador. El 06-12 a las
 * 18:20 el selector dijo "Shalom no responde ahora y no hay lista guardada"
 * aunque el servidor sí tenía la lista: el pedido no volvió a tiempo. Con esta
 * copia el selector sigue funcionando aunque el pedido falle.
 */
export interface CatalogoLocal<T> {
    data: T[];
    guardadoEn: string;
}

export function guardarCatalogoLocal<T>(clave: string, data: T[]): void {
    if (!Array.isArray(data) || data.length === 0) return;
    try {
        localStorage.setItem(clave, JSON.stringify({ data, guardadoEn: new Date().toISOString() }));
    } catch {
        /* sin almacenamiento (privado, lleno): no pasa nada */
    }
}

export function leerCatalogoLocal<T>(clave: string): CatalogoLocal<T> | null {
    try {
        const raw = localStorage.getItem(clave);
        if (!raw) return null;
        const v = JSON.parse(raw);
        if (!Array.isArray(v?.data) || v.data.length === 0) return null;
        return { data: v.data as T[], guardadoEn: String(v.guardadoEn ?? '') };
    } catch {
        return null;
    }
}

/** Meta para una lista que salió de la copia del navegador (aviso "lista guardada el …"). */
export function metaCatalogoLocal(local: CatalogoLocal<unknown>): MetaCatalogo {
    return { origen: 'guardada', guardadoEn: local.guardadoEn || null, caido: true, mensaje: null };
}
