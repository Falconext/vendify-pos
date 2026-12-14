import { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import Modal from '@/components/Modal';
import { post } from '@/utils/fetch';
import { documentoCorto, simbolo, type NotaElegida } from './seleccionNotas';
import {
    esErrorSinRespuesta,
    estadoDeRespuesta,
    mensajeFinal,
    resumenRevision,
    type EstadoEmision,
    type RevisionNota,
} from './boletasPorNota';

interface Props {
    notas: NotaElegida[];
    onClose: () => void;
    /** Se emitió al menos una: hay que recargar la lista al cerrar. */
    onTerminado: (mensaje: string) => void;
}

type Fase = 'revisando' | 'confirmar' | 'emitiendo' | 'detenido' | 'terminado';

const monto = (moneda: 'PEN' | 'USD', n: number) => `${simbolo(moneda)} ${n.toFixed(2)}`;

/** Notas de venta → elegir varias → "Emitir una boleta por cada nota". */
export default function ModalBoletasPorNota({ notas, onClose, onTerminado }: Props) {
    const [fase, setFase] = useState<Fase>('revisando');
    const [filas, setFilas] = useState<RevisionNota[]>([]);
    const [estados, setEstados] = useState<Record<number, EstadoEmision>>({});
    const [error, setError] = useState('');
    const cancelado = useRef(false);

    useEffect(() => {
        let vivo = true;
        (async () => {
            const resp: any = await post('comprobante/boletas-por-nota/revisar', { ids: notas.map((n) => n.id) });
            if (!vivo) return;
            if (!resp.success) {
                setError(resp.error || 'No se pudieron revisar las notas');
                setFase('detenido');
                return;
            }
            setFilas(resp.data as RevisionNota[]);
            setFase('confirmar');
        })();
        return () => { vivo = false; };
    }, [notas]);

    const r = resumenRevision(filas);
    const emitidas = Object.values(estados).filter((e) => e.tipo === 'emitida' || e.tipo === 'por_enviar').length;
    const porEnviar = Object.values(estados).filter((e) => e.tipo === 'por_enviar').length;
    const pendientes = r.salen.filter((f) => !estados[f.id] || estados[f.id].tipo === 'pendiente');

    const emitir = async () => {
        if (fase === 'emitiendo') return;
        cancelado.current = false;
        setError('');
        setFase('emitiendo');
        for (const f of pendientes) {
            if (cancelado.current) break;
            setEstados((prev) => ({ ...prev, [f.id]: { tipo: 'emitiendo' } }));
            // Emitir incluye esperar a SUNAT: más que el timeout general.
            const resp: any = await post(`comprobante/boletas-por-nota/${f.id}`, {}, { timeout: 40000 });
            const estado = estadoDeRespuesta(resp);
            setEstados((prev) => ({ ...prev, [f.id]: estado }));
            if (estado.tipo !== 'emitida') {
                setError(
                    estado.tipo === 'error' && esErrorSinRespuesta(estado.mensaje)
                        ? `No llegó la respuesta de ${f.documento}: pudo haberse emitido. Cierra y recarga la lista antes de seguir.`
                        : `Se detuvo en ${f.documento}. Revísalo y sigue con las demás si está bien.`,
                );
                setFase('detenido');
                return;
            }
        }
        setFase(cancelado.current ? 'detenido' : 'terminado');
    };

    const cerrar = () => {
        if (fase === 'emitiendo') {
            cancelado.current = true;
            return;
        }
        if (emitidas > 0) onTerminado(mensajeFinal(emitidas - porEnviar, porEnviar));
        else onClose();
    };

    const totales = [r.totalPEN > 0 ? monto('PEN', r.totalPEN) : '', r.totalUSD > 0 ? monto('USD', r.totalUSD) : '']
        .filter(Boolean)
        .join(' + ');

    return (
        <Modal isOpenModal closeModal={cerrar} title="Una boleta por cada nota" icon="solar:bill-list-bold-duotone" width="620px" position="right">
            <div className="space-y-4 p-4" data-testid="modal-boletas-por-nota">
                {fase === 'revisando' ? (
                    <p className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                        <Icon icon="svg-spinners:180-ring" /> Revisando las notas…
                    </p>
                ) : (
                    <>
                        {filas.length > 0 && (
                            <div className="rounded-2xl bg-gray-50 p-4 dark:bg-slate-800/60">
                                <p className="text-2xl font-black tabular-nums text-gray-900 dark:text-white" data-testid="bpn-cantidad">
                                    {r.salen.length} boleta{r.salen.length === 1 ? '' : 's'}
                                </p>
                                <p className="text-xs text-gray-500">
                                    {r.salen.length > 0 ? `Por ${totales}, cada una a nombre del cliente de su nota. ` : ''}
                                    Se emiten con fecha de hoy y van a SUNAT. El cobro y el stock de las notas no cambian.
                                </p>
                                {r.saltadas.length > 0 && (
                                    <p className="mt-1 text-xs font-semibold text-amber-700 dark:text-amber-300" data-testid="bpn-saltadas">
                                        {r.saltadas.length} nota{r.saltadas.length === 1 ? '' : 's'} no sale{r.saltadas.length === 1 ? '' : 'n'} (abajo dice por qué)
                                    </p>
                                )}
                            </div>
                        )}

                        <div className="max-h-[50vh] divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-100 dark:divide-slate-800 dark:border-slate-800">
                            {filas.map((f) => {
                                const e = estados[f.id];
                                return (
                                    <div key={f.id} className={`flex items-start justify-between gap-3 px-3 py-2 text-sm ${f.motivo ? 'opacity-70' : ''}`} data-testid={`bpn-fila-${f.id}`}>
                                        <div className="min-w-0">
                                            <p className="font-semibold text-gray-800 dark:text-gray-100">
                                                {f.documento ? documentoCorto(f.documento) : `#${f.id}`}
                                                <span className="ml-2 font-normal text-gray-500">{f.cliente}</span>
                                            </p>
                                            {f.motivo && <p className="text-xs text-amber-700 dark:text-amber-300">{f.motivo}</p>}
                                            {e?.tipo === 'por_enviar' && <p className="text-xs text-amber-700 dark:text-amber-300">{e.mensaje}</p>}
                                            {e?.tipo === 'error' && <p className="text-xs text-rose-600">{e.mensaje}</p>}
                                        </div>
                                        <div className="shrink-0 text-right tabular-nums">
                                            <p className="font-bold text-gray-900 dark:text-white">{monto(f.moneda, f.total)}</p>
                                            <p className="text-[11px]" data-testid={`bpn-estado-${f.id}`}>
                                                {f.motivo ? <span className="text-gray-400">no sale</span>
                                                    : e?.tipo === 'emitiendo' ? <span className="text-blue-600">emitiendo…</span>
                                                    : e?.tipo === 'emitida' ? <span className="font-semibold text-emerald-600">{e.boleta} ✓</span>
                                                    : e?.tipo === 'por_enviar' ? <span className="font-semibold text-amber-600">{e.boleta} · por enviar</span>
                                                    : e?.tipo === 'error' ? <span className="font-semibold text-rose-600">no salió</span>
                                                    : <span className="text-gray-400">por emitir</span>}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-200" data-testid="bpn-error">{error}</p>}
                        {fase === 'terminado' && (
                            <p className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-200" data-testid="bpn-listo">
                                Listo: {mensajeFinal(emitidas - porEnviar, porEnviar)}.
                            </p>
                        )}

                        {fase === 'terminado' || (fase === 'detenido' && filas.length === 0) || r.salen.length === 0 ? (
                            <button type="button" onClick={cerrar} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 px-6 py-3 text-sm font-bold text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:text-gray-200">
                                Cerrar
                            </button>
                        ) : (
                            <button type="button" onClick={fase === 'emitiendo' ? cerrar : emitir} disabled={pendientes.length === 0 && fase !== 'emitiendo'} data-testid="bpn-emitir"
                                className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-black text-white shadow-lg transition disabled:opacity-50 ${fase === 'emitiendo' ? 'bg-gray-700 hover:bg-gray-800' : 'bg-blue-600 shadow-blue-500/20 hover:bg-blue-700'}`}>
                                <Icon icon={fase === 'emitiendo' ? 'svg-spinners:180-ring' : 'solar:bill-check-bold'} className="text-lg" />
                                {fase === 'emitiendo'
                                    ? `Emitiendo ${emitidas + 1} de ${r.salen.length}… (detener)`
                                    : fase === 'detenido'
                                        ? `Seguir con ${pendientes.length} nota${pendientes.length === 1 ? '' : 's'}`
                                        : `Emitir ${r.salen.length} boleta${r.salen.length === 1 ? '' : 's'}`}
                            </button>
                        )}
                    </>
                )}
            </div>
        </Modal>
    );
}
