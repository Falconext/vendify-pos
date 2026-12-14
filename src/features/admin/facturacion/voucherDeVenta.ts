import { get } from '@/utils/fetch';
import { usePagosStore } from '@/zustand/pagos';

/**
 * "Voucher del adelanto" (opción `adelantoConVoucher`): la foto se elige en el
 * POS y se sube después de emitir, al pago que la venta acaba de registrar.
 * El pago lo crea el servidor al emitir; aquí solo se le pega la imagen.
 */
export const VOUCHER_TIPOS = 'image/*,application/pdf';

const esEfectivo = (medio: unknown) => String(medio ?? '').trim().toUpperCase() === 'EFECTIVO';

/** El pago al que va el voucher: el más reciente con monto, mejor si no es en efectivo. */
export function pagoParaVoucher(pagos: any[]): any | null {
    const conMonto = (Array.isArray(pagos) ? pagos : []).filter((p) => Number(p?.monto) > 0);
    const orden = [...conMonto].sort((a, b) => {
        const fa = Date.parse(a?.fecha ?? '') || 0;
        const fb = Date.parse(b?.fecha ?? '') || 0;
        return fb - fa || Number(b?.id ?? 0) - Number(a?.id ?? 0);
    });
    return orden.find((p) => !esEfectivo(p?.medioPago)) ?? orden[0] ?? null;
}

export async function subirVoucherDeVenta(comprobanteId: number, archivo: File): Promise<{ ok: boolean; error?: string }> {
    const resp: any = await get(`pago/comprobante/${comprobanteId}/historial`);
    if (resp?.success === false) return { ok: false, error: resp.error };
    const datos = resp?.data && 'pagos' in resp.data ? resp.data : resp;
    const pago = pagoParaVoucher(datos?.pagos ?? []);
    if (!pago?.id) return { ok: false, error: 'la venta no tiene un pago registrado' };
    const r = await usePagosStore.getState().subirComprobantePago(Number(pago.id), archivo);
    return r.success ? { ok: true } : { ok: false, error: r.error };
}

const norm = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();

/**
 * Pago mixto: el servidor crea un pago por línea. Para cada línea, el id del
 * pago de su mismo medio y monto (mejor si también el mismo N° de operación);
 * cada pago se usa una sola vez. Igual que la app (utils/voucherMixto.ts).
 */
export function emparejarPagosConLineas(pagos: any[], lineas: { method: string; amount: number; referencia?: string | null }[]): (number | null)[] {
    const libres = (Array.isArray(pagos) ? pagos : []).filter((p) => p?.id && Number(p?.monto) > 0);
    const usados = new Set<number>();
    return lineas.map((l) => {
        const candidatos = libres.filter((p) => !usados.has(p.id) && norm(p.medioPago) === norm(l.method) && Math.abs(Number(p.monto) - Number(l.amount)) < 0.01);
        const ref = norm(l.referencia);
        const elegido = (ref && candidatos.find((p) => norm(p.referencia) === ref)) || candidatos[0];
        if (!elegido) return null;
        usados.add(Number(elegido.id));
        return Number(elegido.id);
    });
}

/** Sube la foto de cada línea del pago mixto. Devuelve cuántas no se pudieron subir. */
export async function subirVouchersMixto(comprobanteId: number, lineas: { method: string; amount: number; referencia?: string | null; archivo: File }[]): Promise<number> {
    if (!lineas.length) return 0;
    const resp: any = await get(`pago/comprobante/${comprobanteId}/historial`);
    if (resp?.success === false) return lineas.length;
    const datos = resp?.data && 'pagos' in resp.data ? resp.data : resp;
    const ids = emparejarPagosConLineas(datos?.pagos ?? [], lineas);
    let fallidos = 0;
    for (let i = 0; i < lineas.length; i++) {
        const id = ids[i];
        if (!id) { fallidos++; continue; }
        const r = await usePagosStore.getState().subirComprobantePago(id, lineas[i].archivo);
        if (!r.success) fallidos++;
    }
    return fallidos;
}
