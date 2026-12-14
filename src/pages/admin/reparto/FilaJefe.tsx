/**
 * Un pedido en el panel del jefe. Una sola pieza que en el celular es tarjeta
 * y en escritorio es fila (misma rejilla que la cabecera, `REJILLA_JEFE`).
 */
import { Icon } from '@iconify/react';
import moment from 'moment';
import {
    SITUACIONES, contarFotos, etiquetaMedio, etiquetaMotivo, etiquetaSituacion, etiquetaTurno, soles, zonaTexto,
    type FilaReparto, type SituacionReparto,
} from './repartoModelo';

export const REJILLA_JEFE = 'lg:grid lg:grid-cols-[28px_1.1fr_2fr_1.3fr_1.5fr_1.3fr_auto] lg:items-center lg:gap-3';

export type AccionJefe = 'asignar' | 'avisar' | 'reprogramar' | 'devolver' | 'cobro' | 'fotos';

interface Props {
    fila: FilaReparto;
    marcada: boolean;
    /** El motorizado asignado no tiene usuario: se le manda el pedido por WhatsApp. */
    sinUsuario: boolean;
    onMarcar: (comprobanteId: number) => void;
    onAccion: (accion: AccionJefe, fila: FilaReparto) => void;
}

const botonAccion = 'inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-1.5 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-50 dark:border-slate-600 dark:text-gray-300 dark:hover:bg-slate-700';

export const filaCerrada = (f: { situacion?: string | null }) => f.situacion === 'ENTREGADO' || f.situacion === 'DEVUELTO';
export const cobroPorConfirmar = (f: FilaReparto) => !!f.cobro?.declaradoEn && !f.cobro?.confirmadoEn;

export function FilaJefe({ fila, marcada, sinUsuario, onMarcar, onAccion }: Props) {
    const cerrada = filaCerrada(fila);
    const situacion = SITUACIONES[fila.situacion as SituacionReparto];
    const zona = zonaTexto(fila.distrito, fila.provincia);
    const fotos = contarFotos(fila.fotosEntrega) + contarFotos(fila.fotosDespacho);
    const turno = etiquetaTurno(fila.turnoEnvio);
    const cobro = fila.cobro;
    const porConfirmar = cobroPorConfirmar(fila);
    // Sin declaración igual se puede confirmar si ya se entregó y quedó saldo.
    const puedeConfirmar = !cobro?.confirmadoEn && Number(fila.aCobrar) > 0 && (porConfirmar || fila.situacion === 'ENTREGADO');

    return (
        <div data-testid={`fila-reparto-${fila.comprobanteId}`} data-situacion={fila.situacion}
             className={`border-b border-gray-100 px-3 py-3 last:border-b-0 dark:border-slate-700 ${REJILLA_JEFE} ${marcada ? 'bg-blue-50/60 dark:bg-blue-900/10' : ''}`}>
            <div className="float-left mr-3 lg:float-none lg:mr-0">
                <input type="checkbox" checked={marcada} disabled={cerrada} onChange={() => onMarcar(fila.comprobanteId)}
                       data-testid={`check-reparto-${fila.comprobanteId}`} aria-label={`Seleccionar ${fila.referencia}`}
                       className="h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500/30 disabled:opacity-30 dark:border-slate-600" />
            </div>

            <div className="min-w-0">
                <p className="font-mono text-xs font-bold text-gray-800 dark:text-gray-100">{fila.referencia}</p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    {fila.fechaEstimada ? moment.utc(fila.fechaEstimada).format('DD/MM') : 'Sin fecha'}{turno ? ` · ${turno}` : ''}
                    {Number(fila.paquetes) > 1 ? ` · ${fila.paquetes} paq.` : ''}
                </p>
            </div>

            <div className="mt-1 min-w-0 lg:mt-0">
                <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{fila.destinatario || fila.cliente || 'Cliente'}</p>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                    {[fila.direccion, zona].filter(Boolean).join(', ') || 'Sin dirección'}
                </p>
                {fila.referencia_direccion && (
                    <p className="truncate text-xs italic text-gray-500 dark:text-gray-400" title={fila.referencia_direccion}>
                        Ref.: {fila.referencia_direccion}
                    </p>
                )}
                {fila.telefono && <p className="text-xs text-gray-500 dark:text-gray-400">{fila.telefono}</p>}
            </div>

            <div className="mt-2 min-w-0 lg:mt-0">
                {fila.repartidor ? (
                    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-bold text-gray-700 dark:bg-slate-700 dark:text-gray-200">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: fila.repartidor.color || '#94a3b8' }} />
                        <span className="truncate">{fila.repartidor.nombre}</span>
                        {sinUsuario && <Icon icon="solar:link-bold" width={12} className="shrink-0 text-gray-400" />}
                    </span>
                ) : (
                    <span className="text-xs font-bold text-gray-400">Sin motorizado</span>
                )}
            </div>

            <div className="mt-2 min-w-0 lg:mt-0">
                <span data-testid="fila-situacion" className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${situacion?.clase ?? 'bg-gray-100 text-gray-700'}`}>
                    {etiquetaSituacion(fila.situacion)}
                </span>
                {fila.noEntregado && fila.situacion !== 'ENTREGADO' && (
                    <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-300" data-testid="fila-no-entregado">
                        {etiquetaMotivo(fila.noEntregado.motivo, fila.noEntregado.motivoTexto)}
                    </p>
                )}
                {Number(fila.noEntregado?.intentos) > 0 && (
                    <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400" data-testid="fila-intentos">
                        {fila.noEntregado!.intentos} intento{fila.noEntregado!.intentos === 1 ? '' : 's'} fallido{fila.noEntregado!.intentos === 1 ? '' : 's'}
                    </p>
                )}
                {fila.entregadoEn && fila.situacion === 'ENTREGADO' && (
                    <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">{moment(fila.entregadoEn).format('DD/MM HH:mm')}</p>
                )}
            </div>

            <div className="mt-2 min-w-0 lg:mt-0" data-testid="fila-cobro">
                {Number(fila.aCobrar) > 0 || cobro ? (
                    <>
                        <p className="text-sm font-black text-gray-900 dark:text-white">
                            {Number(fila.aCobrar) > 0 ? `Cobrar ${soles(fila.aCobrar)}` : 'Cobrado'}
                        </p>
                        {cobro?.confirmadoEn ? (
                            <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                Recibido {soles(cobro.monto)} · {etiquetaMedio(cobro.medio)}
                            </p>
                        ) : porConfirmar ? (
                            <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                Declaró {soles(cobro!.monto)} · {etiquetaMedio(cobro!.medio)}
                            </p>
                        ) : null}
                    </>
                ) : (
                    <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Ya pagado</p>
                )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5 lg:mt-0 lg:max-w-[260px] lg:justify-end">
                {!cerrada && (
                    <button type="button" onClick={() => onAccion('asignar', fila)} data-testid="accion-asignar" className={botonAccion}
                            title={fila.repartidor ? 'Cambiar motorizado' : 'Asignar motorizado'}>
                        <Icon icon="solar:user-plus-bold" width={14} />
                        {fila.repartidor ? 'Cambiar' : 'Asignar'}
                    </button>
                )}
                {!cerrada && fila.repartidor && sinUsuario && (
                    <button type="button" onClick={() => onAccion('avisar', fila)} data-testid="accion-avisar"
                            className={`${botonAccion} !border-emerald-200 !text-emerald-700 dark:!border-emerald-900 dark:!text-emerald-300`}
                            title="Mandarle por WhatsApp los datos de la entrega">
                        <Icon icon="ic:baseline-whatsapp" width={14} />
                        WhatsApp
                    </button>
                )}
                {puedeConfirmar && (
                    <button type="button" onClick={() => onAccion('cobro', fila)} data-testid="accion-confirmar-cobro"
                            className={`${botonAccion} !border-amber-300 !bg-amber-50 !text-amber-800 dark:!border-amber-800 dark:!bg-amber-900/20 dark:!text-amber-200`}
                            title="Confirmar que recibiste el dinero">
                        <Icon icon="solar:wallet-money-bold" width={14} />
                        Confirmar cobro
                    </button>
                )}
                {!cerrada && (
                    <button type="button" onClick={() => onAccion('reprogramar', fila)} data-testid="accion-reprogramar" className={botonAccion}
                            title="Cambiar fecha, turno o motorizado">
                        <Icon icon="solar:calendar-bold" width={14} />
                        Reprogramar
                    </button>
                )}
                {fotos > 0 && (
                    <button type="button" onClick={() => onAccion('fotos', fila)} data-testid="accion-fotos" className={botonAccion} title="Ver fotos">
                        <Icon icon="solar:gallery-bold" width={14} />
                        Fotos ({fotos})
                    </button>
                )}
                {!cerrada && (
                    <button type="button" onClick={() => onAccion('devolver', fila)} data-testid="accion-devolver"
                            className={`${botonAccion} !text-red-600 dark:!text-red-300`} title="Marcar como devuelto">
                        <Icon icon="solar:undo-left-round-bold" width={14} />
                        Devolver
                    </button>
                )}
            </div>
        </div>
    );
}
