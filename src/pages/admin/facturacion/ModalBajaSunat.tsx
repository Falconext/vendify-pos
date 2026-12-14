import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@iconify/react/dist/iconify.js';
import { get, post } from '@/utils/fetch';

/**
 * Baja de una boleta o factura en SUNAT sin nota de crédito: solo comprobantes
 * NO entregados al cliente y dentro de los 7 días. La factura va en una
 * comunicación de baja y la boleta en el resumen diario; el comprobante queda
 * anulado (stock y cobros) recién cuando SUNAT acepta.
 */
interface EstadoBaja {
    tipo: 'RA' | 'RC' | null;
    ultimoDia: string;
    enPlazo: boolean;
    baja: null | { id: number; estado: string; identificador: string; mensaje?: string | null; creadoEn: string };
}

interface Props {
    comprobante: { id: number; comprobante: string; serie: string; correlativo: number; client?: string; total?: string };
    onClose: () => void;
    /** SUNAT aceptó: recargar el listado. */
    onAnulado: () => void;
}

const fechaCorta = (dia?: string) => (dia ? dia.split('-').reverse().join('/') : '');

export default function ModalBajaSunat({ comprobante, onClose, onAnulado }: Props) {
    const [estado, setEstado] = useState<EstadoBaja | null>(null);
    const [cargando, setCargando] = useState(true);
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState('');
    const [motivo, setMotivo] = useState('');
    const [noEntregado, setNoEntregado] = useState(false);

    const consultar = useCallback(async () => {
        setCargando(true);
        const r = await get<EstadoBaja>(`comprobante/${comprobante.id}/baja-sunat`);
        setCargando(false);
        if (!r.success || !r.data) return setError(r.error || 'No se pudo consultar la baja.');
        setError('');
        setEstado(r.data);
        if (r.data.baja?.estado === 'ACEPTADA') onAnulado();
    }, [comprobante.id, onAnulado]);

    useEffect(() => { void consultar(); }, [consultar]);

    const enviar = async () => {
        setEnviando(true);
        setError('');
        const r = await post<EstadoBaja>(`comprobante/${comprobante.id}/baja-sunat`, { motivo, noEntregado });
        setEnviando(false);
        if (!r.success || !r.data) return setError(r.error || 'No se pudo enviar la baja.');
        setEstado(r.data);
        if (r.data.baja?.estado === 'ACEPTADA') onAnulado();
    };

    const numero = `${comprobante.serie}-${String(comprobante.correlativo).padStart(8, '0')}`;
    const esFactura = comprobante.comprobante === 'FACTURA';
    const baja = estado?.baja;
    const enTramite = baja && ['ENVIANDO', 'ENVIADA'].includes(baja.estado);
    const puedePedir = estado?.enPlazo && (!baja || ['RECHAZADA', 'ERROR'].includes(baja.estado));

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" data-modal-baja-sunat>
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-lg border border-rose-200 dark:border-rose-800/40 max-h-[92vh] overflow-y-auto">
                <div className="flex items-center gap-3 p-5 border-b border-gray-100 dark:border-slate-800">
                    <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center flex-shrink-0">
                        <Icon icon="solar:close-circle-bold-duotone" className="text-rose-500" width={20} />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-gray-900 dark:text-white truncate">Dar de baja en SUNAT — {numero}</p>
                        <p className="text-xs text-gray-500 dark:text-slate-400 truncate">
                            {[comprobante.client, comprobante.total].filter(Boolean).join(' · ')}
                        </p>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 dark:text-slate-500" aria-label="Cerrar">
                        <Icon icon="solar:close-circle-bold-duotone" width={20} />
                    </button>
                </div>

                <div className="p-5 space-y-4 text-sm text-gray-700 dark:text-slate-300">
                    {cargando && !estado && <p className="text-xs text-gray-500">Consultando…</p>}

                    {baja?.estado === 'ACEPTADA' && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-800/40 dark:bg-emerald-950/30 p-3 text-emerald-800 dark:text-emerald-300">
                            <p className="font-semibold">SUNAT aceptó la baja ({baja.identificador}).</p>
                            <p className="text-xs mt-1">El comprobante quedó anulado: se devolvió el stock y se quitaron sus cobros.</p>
                        </div>
                    )}

                    {enTramite && (
                        <div className="rounded-xl border border-sky-200 bg-sky-50 dark:border-sky-800/40 dark:bg-sky-950/30 p-3 text-sky-800 dark:text-sky-300">
                            <p className="font-semibold">Baja enviada, SUNAT todavía la está procesando ({baja!.identificador}).</p>
                            <p className="text-xs mt-1">Mientras tanto el comprobante sigue vigente. El sistema la vuelve a consultar solo cada 10 minutos.</p>
                            <button type="button" onClick={() => void consultar()} disabled={cargando} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline disabled:opacity-50">
                                <Icon icon="solar:refresh-bold-duotone" width={14} /> {cargando ? 'Consultando…' : 'Consultar ahora'}
                            </button>
                        </div>
                    )}

                    {baja && ['RECHAZADA', 'ERROR'].includes(baja.estado) && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-800/40 dark:bg-amber-950/30 p-3 text-amber-800 dark:text-amber-300">
                            <p className="font-semibold">{baja.estado === 'RECHAZADA' ? 'SUNAT rechazó la baja' : 'No se pudo enviar la baja'} ({baja.identificador}).</p>
                            {baja.mensaje && <p className="text-xs mt-1 break-words">{baja.mensaje}</p>}
                            <p className="text-xs mt-1">El comprobante sigue vigente. Puedes intentarlo de nuevo o anularlo con una nota de crédito.</p>
                        </div>
                    )}

                    {estado && !estado.enPlazo && baja?.estado !== 'ACEPTADA' && !enTramite && (
                        <div className="rounded-xl border border-gray-200 bg-gray-50 dark:border-slate-700 dark:bg-slate-800/50 p-3">
                            <p className="font-semibold">El plazo para darlo de baja venció el {fechaCorta(estado.ultimoDia)}.</p>
                            <p className="text-xs mt-1">Ahora solo se puede anular con una nota de crédito ("Generar NC (Anular)").</p>
                        </div>
                    )}

                    {puedePedir && (
                        <>
                            <p className="text-xs text-gray-600 dark:text-slate-400">
                                {esFactura
                                    ? 'Se enviará a SUNAT una comunicación de baja.'
                                    : 'Se informará a SUNAT como anulada en el resumen diario de boletas.'}{' '}
                                Puedes hacerlo hasta el <b>{fechaCorta(estado!.ultimoDia)}</b>. Después solo queda la nota de crédito.
                            </p>
                            <label className="block">
                                <span className="text-xs font-semibold">Motivo de la baja</span>
                                <input
                                    value={motivo}
                                    onChange={(e) => setMotivo(e.target.value)}
                                    maxLength={100}
                                    placeholder="Ej.: error en el RUC del cliente"
                                    className="mt-1 w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                                    data-baja-motivo
                                />
                            </label>
                            <label className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-800/40 bg-rose-50/60 dark:bg-rose-950/20 p-3 cursor-pointer">
                                <input type="checkbox" checked={noEntregado} onChange={(e) => setNoEntregado(e.target.checked)} className="mt-0.5" data-baja-no-entregado />
                                <span className="text-xs">
                                    Confirmo que este comprobante <b>NO se entregó al cliente</b> (no se imprimió para él ni se le envió por WhatsApp, correo o enlace).
                                    Si ya lo recibió, SUNAT exige anularlo con una nota de crédito.
                                </span>
                            </label>
                        </>
                    )}

                    {error && <p className="text-xs text-rose-600 dark:text-rose-400 break-words" data-baja-error>{error}</p>}
                </div>

                <div className="flex justify-end gap-2 px-5 pb-5">
                    <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800">
                        Cerrar
                    </button>
                    {puedePedir && (
                        <button
                            type="button"
                            onClick={() => void enviar()}
                            disabled={enviando || !noEntregado || motivo.trim().length < 3}
                            className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            data-baja-enviar
                        >
                            {enviando ? 'Enviando a SUNAT…' : baja ? 'Intentar de nuevo' : 'Dar de baja'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
