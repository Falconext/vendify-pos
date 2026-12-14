import apiClient from '@/utils/apiClient';

export interface OpcionesDescarga {
    /** Filtros por query string; se omiten los vacíos (`''`, null, undefined). */
    params?: Record<string, unknown>;
    /** Con cuerpo se manda por POST (p. ej. la lista de ids visibles). */
    cuerpo?: unknown;
    /** Los reportes grandes tardan: por defecto 2 minutos. */
    timeout?: number;
}

/** Quita los filtros vacíos para no mandar `?estado=&search=`. */
export function limpiarParams(params?: Record<string, unknown>): Record<string, unknown> {
    const limpio: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(params ?? {})) {
        if (v === undefined || v === null || v === '') continue;
        limpio[k] = v;
    }
    return limpio;
}

/**
 * Descarga un archivo del backend con la sesión del panel (CSV de lotes,
 * reportes Excel/PDF). Devuelve el mensaje de error o null si se descargó.
 */
export async function descargarArchivo(
    endpoint: string,
    nombre: string,
    opciones: OpcionesDescarga = {},
): Promise<string | null> {
    try {
        const config = {
            responseType: 'blob' as const,
            timeout: opciones.timeout ?? 120_000,
            params: limpiarParams(opciones.params),
        };
        const res =
            opciones.cuerpo !== undefined
                ? await apiClient.post(endpoint, opciones.cuerpo, config)
                : await apiClient.get(endpoint, config);
        const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = nombre;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return null;
    } catch (e: unknown) {
        const data = (e as { response?: { data?: unknown } })?.response?.data;
        // El error de un blob llega como blob: se lee su JSON.
        if (data instanceof Blob) {
            try {
                const json = JSON.parse(await data.text()) as { message?: string };
                if (json?.message) return json.message;
            } catch {
                /* sin cuerpo legible */
            }
        }
        return 'No se pudo descargar el archivo';
    }
}
