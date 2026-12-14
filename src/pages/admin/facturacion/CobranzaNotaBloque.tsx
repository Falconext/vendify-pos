import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import moment from 'moment';
import { get } from '@/utils/fetch';
import { DRAWER_H3, DRAWER_ROW } from '@/components/DrawerHearth';
import { etiquetaMedioPago } from '@/utils/pagoMixto';

/**
 * Cobranza de la nota (opción `notaCobranzaDetalle`, pedido de PUNTO
 * FERRETERO): total, cada pago con su fecha, medio, N° de operación y voucher,
 * los adelantos que se dejaron en el pedido de origen, lo pagado y el saldo.
 */
interface PagoNota {
    id: number;
    fecha?: string | null;
    monto: number | string;
    medioPago?: string | null;
    referencia?: string | null;
    comprobanteUrl?: string | null;
    documento?: string | null;
}

export function estadoCobranza(total: number, pagado: number): 'COMPLETO' | 'PARCIAL' | 'PENDIENTE' {
    if (pagado > 0 && total - pagado <= 0.009) return 'COMPLETO';
    return pagado > 0 ? 'PARCIAL' : 'PENDIENTE';
}

const BADGE = {
    COMPLETO: { texto: 'Completo', clase: 'bg-[#dcf2ec] text-[#0a7a63] dark:bg-emerald-500/15 dark:text-emerald-300' },
    PARCIAL: { texto: 'Parcial', clase: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' },
    PENDIENTE: { texto: 'Pendiente', clase: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200' },
};

export default function CobranzaNotaBloque({ comprobanteId, total, moneda }: { comprobanteId: number; total: number; moneda: string }) {
    const [datos, setDatos] = useState<{ pagos: PagoNota[]; pagosOrigen: PagoNota[] } | null>(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        let vigente = true;
        setDatos(null);
        setError(false);
        get<any>(`pago/comprobante/${comprobanteId}/historial`)
            .then((resp: any) => {
                if (!vigente) return;
                if (resp?.success === false) { setError(true); return; }
                const d = resp?.data && !Array.isArray(resp.data) && 'pagos' in resp.data ? resp.data : resp;
                setDatos({ pagos: Array.isArray(d?.pagos) ? d.pagos : [], pagosOrigen: Array.isArray(d?.pagosOrigen) ? d.pagosOrigen : [] });
            })
            .catch(() => { if (vigente) setError(true); });
        return () => { vigente = false; };
    }, [comprobanteId]);

    const lineas = [
        ...(datos?.pagosOrigen ?? []).map((p) => ({ ...p, origen: true })),
        ...(datos?.pagos ?? []).map((p) => ({ ...p, origen: false })),
    ].filter((p) => Number(p.monto) > 0);
    const pagado = lineas.reduce((s, p) => s + Number(p.monto || 0), 0);
    const saldo = Math.max(0, total - pagado);
    const estado = estadoCobranza(total, pagado);

    return (
        <section data-testid="cobranza-bloque">
            <h3 className={DRAWER_H3}>
                Cobranza
                {datos && <span data-testid="cobranza-estado" className={`ml-2 rounded-full px-2 py-0.5 align-middle text-[11px] font-bold ${BADGE[estado].clase}`}>{BADGE[estado].texto}</span>}
            </h3>
            {!datos && !error && <p className="text-[13px] text-[#978f86]">Cargando pagos…</p>}
            {error && <p className="text-[13px] text-rose-600">No se pudieron cargar los pagos.</p>}
            {datos && (
                <>
                    {lineas.length === 0 && <p className="text-[13px] text-[#6b645c] dark:text-slate-400">Todavía no hay pagos registrados.</p>}
                    <ul>
                        {lineas.map((p) => (
                            <li key={`${p.origen ? 'o' : 'p'}-${p.id}`} data-testid="cobranza-pago" className={DRAWER_ROW}>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[14px] font-bold text-[#1d1915] dark:text-slate-100">
                                        {etiquetaMedioPago(String(p.medioPago || ''))}
                                        {p.origen && p.documento && <span className="ml-1.5 text-[12px] font-semibold text-[#6b645c] dark:text-slate-400">· Adelanto en {p.documento}</span>}
                                    </p>
                                    <p className="mt-0.5 text-[13px] text-[#6b645c] dark:text-slate-400">
                                        {p.fecha ? moment(p.fecha).format('DD/MM/YYYY') : '—'}
                                        {p.referencia ? ` · Op. ${p.referencia}` : ''}
                                        {p.comprobanteUrl && (
                                            <a href={p.comprobanteUrl} target="_blank" rel="noreferrer" data-testid="cobranza-voucher" className="ml-1.5 inline-flex items-center gap-0.5 font-semibold text-[#4a41c4] hover:underline dark:text-[#aaa4f5]">
                                                · <Icon icon="solar:gallery-linear" width={13} /> Ver voucher
                                            </a>
                                        )}
                                    </p>
                                </div>
                                <p className="shrink-0 text-[15px] font-bold tabular-nums text-[#1d1915] dark:text-slate-100">{moneda} {Number(p.monto).toFixed(2)}</p>
                            </li>
                        ))}
                    </ul>
                    <dl className="mt-3 grid grid-cols-3 gap-3 text-[13px]">
                        <div><dt className="font-semibold text-[#6b645c] dark:text-slate-400">Total</dt><dd className="font-bold tabular-nums text-[#1d1915] dark:text-slate-100">{moneda} {total.toFixed(2)}</dd></div>
                        <div><dt className="font-semibold text-[#6b645c] dark:text-slate-400">Pagado</dt><dd data-testid="cobranza-pagado" className="font-bold tabular-nums text-[#0a7a63] dark:text-emerald-300">{moneda} {pagado.toFixed(2)}</dd></div>
                        <div><dt className="font-semibold text-[#6b645c] dark:text-slate-400">Saldo</dt><dd data-testid="cobranza-saldo" className={`font-bold tabular-nums ${saldo > 0 ? 'text-[#b53f19] dark:text-orange-300' : 'text-[#1d1915] dark:text-slate-100'}`}>{moneda} {saldo.toFixed(2)}</dd></div>
                    </dl>
                </>
            )}
        </section>
    );
}
