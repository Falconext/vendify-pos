/**
 * Modales del panel del jefe de reparto: asignar (uno o varios), reprogramar,
 * devolver y ver fotos. Confirmar cobro reutiliza `DialogoCobro`.
 */
import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import moment from 'moment';
import apiClient from '@/utils/apiClient';
import { DialogoReparto } from './DialogosReparto';
import { TURNOS_REPARTO, urlsFotos, type FilaReparto, type MotorizadoOpcion } from './repartoModelo';

const claseCampo = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 dark:border-slate-600 dark:bg-slate-900 dark:text-white';
const botonPrincipal = 'flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50';
const botonSecundario = 'w-full rounded-xl py-2.5 text-sm font-bold text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-slate-700';

/** Lista de motorizados para elegir; `null` = quitar la asignación. */
function ListaMotorizados({ motorizados, valor, onCambio, conQuitar }: {
    motorizados: MotorizadoOpcion[]; valor: number | null | undefined;
    onCambio: (id: number | null) => void; conQuitar?: boolean;
}) {
    const activos = motorizados.filter((m) => m.activo !== false || m.id === valor);
    return (
        <div className="max-h-72 space-y-1.5 overflow-y-auto" data-testid="lista-motorizados">
            {activos.length === 0 && (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
                    No hay motorizados activos. Créalos en Usuarios → Repartidores.
                </p>
            )}
            {activos.map((m) => (
                <button key={m.id} type="button" onClick={() => onCambio(m.id)} aria-pressed={valor === m.id}
                        data-testid={`motorizado-opcion-${m.id}`}
                        className={`flex w-full items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left ${
                            valor === m.id ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-slate-600'
                        }`}>
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: m.color || '#94a3b8' }} />
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-gray-900 dark:text-white">{m.nombre}</span>
                        <span className="block truncate text-xs text-gray-500 dark:text-gray-400">
                            {m.usuario ? 'Con usuario: ve sus entregas en el sistema' : 'Sin usuario: se le manda el pedido por WhatsApp'}
                        </span>
                    </span>
                    {valor === m.id && <Icon icon="solar:check-circle-bold" width={20} className="text-blue-600" />}
                </button>
            ))}
            {conQuitar && (
                <button type="button" onClick={() => onCambio(null)} aria-pressed={valor === null}
                        data-testid="motorizado-opcion-ninguno"
                        className={`flex w-full items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left text-sm font-bold ${
                            valor === null ? 'border-red-400 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300' : 'border-gray-200 text-gray-600 dark:border-slate-600 dark:text-gray-300'
                        }`}>
                    <Icon icon="solar:user-cross-bold" width={18} />
                    Quitar asignación
                </button>
            )}
        </div>
    );
}

export function ModalAsignar({ cantidad, actual, motorizados, guardando, onGuardar, onCerrar }: {
    cantidad: number; actual?: number | null; motorizados: MotorizadoOpcion[]; guardando?: boolean;
    onGuardar: (repartidorId: number | null) => void; onCerrar: () => void;
}) {
    // undefined = todavía no eligió nada.
    const [valor, setValor] = useState<number | null | undefined>(actual ?? undefined);
    return (
        <DialogoReparto titulo={cantidad === 1 ? 'Asignar motorizado' : `Asignar ${cantidad} pedidos`} onCerrar={onCerrar} testId="modal-asignar">
            <ListaMotorizados motorizados={motorizados} valor={valor} onCambio={setValor} conQuitar />
            <button type="button" disabled={guardando || valor === undefined} onClick={() => onGuardar(valor ?? null)}
                    data-testid="asignar-guardar" className={`${botonPrincipal} mt-4`}>
                {guardando && <Icon icon="svg-spinners:180-ring-with-bg" width={18} />}
                {valor === null ? 'Quitar asignación' : 'Asignar'}
            </button>
            <button type="button" onClick={onCerrar} disabled={guardando} className={botonSecundario}>Cancelar</button>
        </DialogoReparto>
    );
}

export function ModalReprogramar({ fila, motorizados, guardando, onGuardar, onCerrar }: {
    fila: FilaReparto; motorizados: MotorizadoOpcion[]; guardando?: boolean;
    onGuardar: (body: { fechaEstimada?: string; repartidorId?: number | null; turnoEnvio?: string }) => void;
    onCerrar: () => void;
}) {
    const fechaActual = fila.fechaEstimada ? moment.utc(fila.fechaEstimada).format('YYYY-MM-DD') : '';
    const [fecha, setFecha] = useState(
        // No entregado hoy → lo normal es mañana.
        fila.situacion === 'NO_ENTREGADO' ? moment().add(1, 'day').format('YYYY-MM-DD') : (fechaActual || moment().format('YYYY-MM-DD')),
    );
    const [turno, setTurno] = useState(fila.turnoEnvio || '');
    const [repartidorId, setRepartidorId] = useState<number | null>(fila.repartidorId ?? null);

    const enviar = () => {
        onGuardar({
            ...(fecha ? { fechaEstimada: fecha } : {}),
            ...(turno ? { turnoEnvio: turno } : {}),
            // Solo viaja si cambió: así no se pisa una asignación sin querer.
            ...(repartidorId !== (fila.repartidorId ?? null) ? { repartidorId } : {}),
        });
    };

    return (
        <DialogoReparto titulo={`Reprogramar ${fila.referencia}`} onCerrar={onCerrar} testId="modal-reprogramar">
            <div className="grid grid-cols-2 gap-3">
                <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-400">Nueva fecha</label>
                    <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} data-testid="reprogramar-fecha" className={claseCampo} />
                </div>
                <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-400">Turno</label>
                    <select value={turno} onChange={(e) => setTurno(e.target.value)} data-testid="reprogramar-turno" className={claseCampo}>
                        <option value="">Sin turno</option>
                        {TURNOS_REPARTO.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                </div>
            </div>
            <label className="mb-1 mt-3 block text-xs font-bold uppercase tracking-wide text-gray-400">Motorizado</label>
            <ListaMotorizados motorizados={motorizados} valor={repartidorId} onCambio={setRepartidorId} conQuitar />
            <button type="button" disabled={guardando || !fecha} onClick={enviar} data-testid="reprogramar-guardar" className={`${botonPrincipal} mt-4`}>
                {guardando && <Icon icon="svg-spinners:180-ring-with-bg" width={18} />}
                Reprogramar
            </button>
            <button type="button" onClick={onCerrar} disabled={guardando} className={botonSecundario}>Cancelar</button>
        </DialogoReparto>
    );
}

export function ModalDevolver({ fila, guardando, onGuardar, onCerrar }: {
    fila: FilaReparto; guardando?: boolean; onGuardar: (nota: string) => void; onCerrar: () => void;
}) {
    const [nota, setNota] = useState('');
    return (
        <DialogoReparto titulo={`¿Devolver ${fila.referencia}?`} onCerrar={onCerrar} testId="modal-devolver">
            <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
                El pedido de <b>{fila.destinatario || fila.cliente || 'este cliente'}</b> queda como devuelto y sale del reparto.
                No se le avisa al cliente y no se puede deshacer desde aquí.
            </p>
            <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={2} placeholder="Motivo (opcional)"
                      data-testid="devolver-nota" className={claseCampo} />
            <button type="button" disabled={guardando} onClick={() => onGuardar(nota)} data-testid="devolver-guardar"
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50">
                {guardando && <Icon icon="svg-spinners:180-ring-with-bg" width={18} />}
                Sí, devolver
            </button>
            <button type="button" onClick={onCerrar} disabled={guardando} className={botonSecundario}>Cancelar</button>
        </DialogoReparto>
    );
}

type FotoVista = { url: string; etapa: string };

/**
 * Fotos del pedido. Si la fila ya trae las URLs se usan; si solo trae el
 * conteo se piden a la ficha de evidencias del despacho.
 */
export function ModalFotos({ fila, onCerrar }: { fila: FilaReparto; onCerrar: () => void }) {
    const deLaFila: FotoVista[] = [
        ...urlsFotos(fila.fotosDespacho).map((url) => ({ url, etapa: 'DESPACHO' })),
        ...urlsFotos(fila.fotosEntrega).map((url) => ({ url, etapa: 'ENTREGA' })),
    ];
    const [fotos, setFotos] = useState<FotoVista[]>(deLaFila);
    const [cargando, setCargando] = useState(deLaFila.length === 0);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (deLaFila.length > 0) return;
        let vivo = true;
        apiClient.get(`/envio-despacho/comprobante/${fila.comprobanteId}/evidencias`)
            .then((res: any) => {
                if (!vivo) return;
                const payload = res?.data?.data ?? res?.data;
                const lista = Array.isArray(payload) ? payload : (payload?.evidencias ?? []);
                setFotos(lista.filter((e: any) => e?.url).map((e: any) => ({ url: e.url, etapa: e.etapa === 'DESPACHO' ? 'DESPACHO' : 'ENTREGA' })));
            })
            .catch(() => { if (vivo) setError('No se pudieron cargar las fotos.'); })
            .finally(() => { if (vivo) setCargando(false); });
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fila.comprobanteId]);

    return (
        <DialogoReparto titulo={`Fotos de ${fila.referencia}`} onCerrar={onCerrar} testId="modal-fotos">
            {cargando && <p className="py-6 text-center text-sm text-gray-500">Cargando fotos…</p>}
            {error && <p className="py-6 text-center text-sm text-red-600">{error}</p>}
            {!cargando && !error && fotos.length === 0 && <p className="py-6 text-center text-sm text-gray-500">Este pedido no tiene fotos.</p>}
            <div className="grid grid-cols-2 gap-2">
                {fotos.map((f, i) => (
                    <a key={`${f.url}-${i}`} href={f.url} target="_blank" rel="noreferrer" className="relative block overflow-hidden rounded-xl bg-gray-100 dark:bg-slate-700">
                        <img src={f.url} alt={f.etapa === 'DESPACHO' ? 'Antes del despacho' : 'Entrega'} className="h-36 w-full object-cover" loading="lazy" />
                        <span className="absolute bottom-1 left-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white">
                            {f.etapa === 'DESPACHO' ? 'Antes de salir' : 'Entrega'}
                        </span>
                    </a>
                ))}
            </div>
        </DialogoReparto>
    );
}
