/**
 * Página pública de rastreo del courier (misma regla que el backend,
 * common/couriers/rastreo-publico.ts). Sirve aunque el rastreo por el
 * intermediario esté caído.
 */
export function rastreoPublico(transportista?: string | null, nroOrden?: string | null): string | null {
    const t = String(transportista ?? '').toUpperCase();
    const nro = String(nroOrden ?? '').trim();
    if (!nro) return null;
    if (t === 'OLVA') return `https://tracking.olvacourier.com/?tracking=${encodeURIComponent(nro)}`;
    if (t === 'SHALOM_PRO' || t === 'SHALOM_COD' || t === 'SHALOM') return 'https://shalom.com.pe/rastrea';
    return null;
}

/** ¿El backend dijo que el courier no responde (503 COURIER_CAIDO)? */
export function esCaidaCourier(error: unknown): boolean {
    const r = (error as any)?.response;
    return r?.status === 503 || r?.data?.codigo === 'COURIER_CAIDO';
}
