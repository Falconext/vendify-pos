/**
 * Panel del jefe de reparto (reparto propio = transportista PROPIOS).
 *
 * Qué resuelve en el día: qué pedidos faltan asignar, quién lleva qué, qué
 * no se pudo entregar y por qué, y qué plata declaró cada motorizado y
 * todavía no se recibió. Se refresca solo cada minuto.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import moment from 'moment';
import { useAuthStore } from '@/zustand/auth';
import { tieneGastosEnvio } from '@/utils/pagoFlete';
import useAlertStore from '@/zustand/alert';
import { esJefeReparto, esMotorizado, tieneRepartidor, RUTA_MIS_ENTREGAS } from '@/utils/rolReparto';
import {
    SITUACIONES, SITUACIONES_ORDEN, etiquetaMedio, mensajeParaMotorizado, soles, telefonoWhatsapp,
    type FilaReparto, type MotorizadoOpcion, type RespuestaPedidosJefe, type ResumenJefe, type SituacionReparto,
} from './repartoModelo';
import {
    asignarPedidos, confirmarCobro, devolverPedido, listarMotorizados, listarPedidosJefe, reprogramarPedido,
} from './repartoApi';
import { FilaJefe, REJILLA_JEFE, cobroPorConfirmar, filaCerrada, type AccionJefe } from './FilaJefe';
import { ModalAsignar, ModalDevolver, ModalFotos, ModalReprogramar } from './ModalesJefe';
import { DialogoCobro, type DatosCobro } from './DialogosReparto';

const REFRESCO_MS = 60_000;
const LIMITE = 50;
const RESUMEN_VACIO: ResumenJefe = {
    sinAsignar: 0, asignados: 0, enCamino: 0, entregados: 0, noEntregados: 0, devueltos: 0,
    porConfirmarCobro: 0, montoPorConfirmar: 0, montoPorCobrar: 0,
};

/** Tarjetas del resumen: cuál cuenta del resumen va con cuál situación. */
const TARJETAS: { situacion: SituacionReparto; clave: keyof ResumenJefe; titulo: string; color: string }[] = [
    { situacion: 'SIN_ASIGNAR', clave: 'sinAsignar', titulo: 'Sin asignar', color: 'text-gray-700 dark:text-gray-200' },
    { situacion: 'ASIGNADO', clave: 'asignados', titulo: 'Asignados', color: 'text-blue-600 dark:text-blue-300' },
    { situacion: 'EN_CAMINO', clave: 'enCamino', titulo: 'En camino', color: 'text-amber-600 dark:text-amber-300' },
    { situacion: 'ENTREGADO', clave: 'entregados', titulo: 'Entregados', color: 'text-emerald-600 dark:text-emerald-300' },
    { situacion: 'NO_ENTREGADO', clave: 'noEntregados', titulo: 'No entregados', color: 'text-red-600 dark:text-red-300' },
];
const CLAVE_RESUMEN: Partial<Record<SituacionReparto, keyof ResumenJefe>> = {
    SIN_ASIGNAR: 'sinAsignar', ASIGNADO: 'asignados', EN_CAMINO: 'enCamino',
    ENTREGADO: 'entregados', NO_ENTREGADO: 'noEntregados', DEVUELTO: 'devueltos',
};

type Modal =
    | { tipo: 'asignar'; ids: number[]; actual?: number | null }
    | { tipo: 'reprogramar' | 'devolver' | 'cobro' | 'fotos'; fila: FilaReparto }
    | null;

export default function PanelJefeReparto() {
    const auth = useAuthStore((s: any) => s.auth);
    // "Pago del flete" al confirmar el cobro: plan con Gastos de envío.
    const conGastosEnvio = tieneGastosEnvio(auth);
    const { alert } = useAlertStore();
    const autorizado = esJefeReparto(auth);
    const hoy = useMemo(() => moment().format('YYYY-MM-DD'), []);

    const [fecha, setFecha] = useState(hoy);
    const [situacion, setSituacion] = useState<SituacionReparto | ''>('');
    const [repartidorId, setRepartidorId] = useState<number | null>(null);
    const [soloPorConfirmar, setSoloPorConfirmar] = useState(false);
    const [buscarTexto, setBuscarTexto] = useState('');
    const [buscar, setBuscar] = useState('');
    const [page, setPage] = useState(1);

    const [respuesta, setRespuesta] = useState<RespuestaPedidosJefe | null>(null);
    const [motorizados, setMotorizados] = useState<MotorizadoOpcion[]>([]);
    const [cargando, setCargando] = useState(true);
    const [refrescando, setRefrescando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [seleccion, setSeleccion] = useState<Set<number>>(new Set());
    const [modal, setModal] = useState<Modal>(null);
    const [guardando, setGuardando] = useState(false);
    const pedido = useRef(0);

    // La búsqueda espera a que se deje de escribir.
    useEffect(() => {
        const id = window.setTimeout(() => { setBuscar(buscarTexto.trim()); setPage(1); }, 400);
        return () => window.clearTimeout(id);
    }, [buscarTexto]);

    const cargar = useCallback(async (silencioso = false) => {
        const turno = ++pedido.current;
        if (silencioso) setRefrescando(true); else setCargando(true);
        try {
            const r = await listarPedidosJefe({
                fecha: fecha || undefined,
                situacion: situacion || undefined,
                repartidorId,
                buscar,
                page,
                limit: LIMITE,
            });
            if (turno !== pedido.current) return;
            setRespuesta({
                data: Array.isArray(r?.data) ? r.data : [],
                total: Number(r?.total) || 0,
                page: Number(r?.page) || page,
                totalPages: Number(r?.totalPages) || 1,
                resumen: { ...RESUMEN_VACIO, ...(r?.resumen ?? {}) },
                porRepartidor: Array.isArray(r?.porRepartidor) ? r.porRepartidor : [],
            });
            setError(null);
        } catch (e: any) {
            if (turno !== pedido.current) return;
            if (silencioso) alert(e.message, 'error'); else setError(e.message);
        } finally {
            if (turno === pedido.current) { setCargando(false); setRefrescando(false); }
        }
    }, [fecha, situacion, repartidorId, buscar, page, alert]);

    useEffect(() => {
        if (!autorizado) return;
        void cargar();
        const id = window.setInterval(() => { void cargar(true); }, REFRESCO_MS);
        return () => window.clearInterval(id);
    }, [cargar, autorizado]);

    useEffect(() => {
        if (!autorizado) return;
        listarMotorizados()
            .then((lista) => setMotorizados(Array.isArray(lista) ? lista : []))
            .catch((e: any) => alert(e.message, 'error'));
    }, [autorizado, alert]);

    const filas = respuesta?.data ?? [];
    const resumen = respuesta?.resumen ?? RESUMEN_VACIO;
    const porRepartidor = respuesta?.porRepartidor ?? [];
    const visibles = useMemo(() => (soloPorConfirmar ? filas.filter(cobroPorConfirmar) : filas), [filas, soloPorConfirmar]);
    const asignables = useMemo(() => visibles.filter((f) => !filaCerrada(f)), [visibles]);
    const idsMarcados = useMemo(() => asignables.filter((f) => seleccion.has(f.comprobanteId)).map((f) => f.comprobanteId), [asignables, seleccion]);
    const todosMarcados = asignables.length > 0 && idsMarcados.length === asignables.length;

    /** Motorizados sin usuario: no entran al sistema, se les manda el pedido por WhatsApp. */
    const sinUsuario = useMemo(() => {
        const ids = new Set<number>();
        motorizados.forEach((m) => { if (!m.usuario) ids.add(m.id); });
        porRepartidor.forEach((r) => { if (r.tieneUsuario) ids.delete(r.repartidorId); else ids.add(r.repartidorId); });
        return ids;
    }, [motorizados, porRepartidor]);

    const cambiarFiltro = (fn: () => void) => { fn(); setPage(1); setSeleccion(new Set()); };

    const marcar = (id: number) => setSeleccion((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });
    const marcarTodos = () => setSeleccion(todosMarcados ? new Set() : new Set(asignables.map((f) => f.comprobanteId)));

    const ejecutar = async (fn: () => Promise<any>, ok: (r: any) => string) => {
        setGuardando(true);
        try {
            const r = await fn();
            alert(ok(r), 'success');
            setModal(null);
            void cargar(true);
            return true;
        } catch (e: any) {
            alert(e.message, 'error');
            return false;
        } finally {
            setGuardando(false);
        }
    };

    const guardarAsignacion = async (repId: number | null) => {
        if (modal?.tipo !== 'asignar') return;
        const ids = modal.ids;
        setGuardando(true);
        try {
            const r = await asignarPedidos(ids, repId);
            const omitidos = Array.isArray(r?.omitidos) ? r.omitidos : [];
            const hechos = Number(r?.asignados) || 0;
            const verbo = repId == null ? 'sin motorizado' : 'asignado';
            if (omitidos.length > 0) {
                alert(`${hechos} ${verbo}${hechos === 1 ? '' : 's'}. ${omitidos.length} no se cambi${omitidos.length === 1 ? 'ó' : 'aron'}: ${omitidos[0]?.motivo ?? 'ya cerrado'}.`, 'warning');
            } else {
                alert(repId == null ? 'Asignación quitada.' : `${hechos} pedido${hechos === 1 ? '' : 's'} asignado${hechos === 1 ? '' : 's'}.`, 'success');
            }
            setModal(null);
            setSeleccion(new Set());
            void cargar(true);
        } catch (e: any) {
            alert(e.message, 'error');
        } finally {
            setGuardando(false);
        }
    };

    /** Abre WhatsApp con los datos del pedido escritos para el motorizado sin usuario. */
    const avisarMotorizado = (fila: FilaReparto) => {
        const celular = telefonoWhatsapp(
            fila.repartidor?.celular ?? motorizados.find((m) => m.id === fila.repartidorId)?.celular,
        );
        // Sin celular se abre WhatsApp sin destinatario: se elige a mano y la entrega no se frena.
        window.open(`https://wa.me/${celular}?text=${encodeURIComponent(mensajeParaMotorizado(fila))}`, '_blank', 'noopener,noreferrer');
    };

    const alAccionar = (accion: AccionJefe, fila: FilaReparto) => {
        if (accion === 'avisar') { avisarMotorizado(fila); return; }
        if (accion === 'asignar') { setModal({ tipo: 'asignar', ids: [fila.comprobanteId], actual: fila.repartidorId ?? null }); return; }
        setModal({ tipo: accion, fila });
    };

    if (!autorizado) return <Navigate to={esMotorizado(auth) ? RUTA_MIS_ENTREGAS : '/administrador'} replace />;

    const totalPages = respuesta?.totalPages ?? 1;
    const cobroModal = modal?.tipo === 'cobro' ? modal.fila.cobro : null;

    return (
        <div data-testid="reparto-jefe" className="space-y-4">
            {/* Cabecera */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-xl font-black text-gray-900 dark:text-white">
                        <Icon icon="solar:scooter-bold-duotone" className="text-amber-500" width={26} />
                        Reparto propio
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Asigna los pedidos a tus motorizados y recibe lo que cobraron.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {tieneRepartidor(auth) && (
                        <Link to={RUTA_MIS_ENTREGAS} data-testid="reparto-ir-mis-entregas"
                              className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-bold text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-300">
                            <Icon icon="solar:delivery-bold-duotone" width={18} />
                            Mis entregas
                        </Link>
                    )}
                    <input type="date" value={fecha} onChange={(e) => cambiarFiltro(() => setFecha(e.target.value))} data-testid="reparto-fecha" aria-label="Fecha de entrega"
                           className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200" />
                    <button type="button" onClick={() => cambiarFiltro(() => setFecha(fecha ? '' : hoy))} data-testid="reparto-todos-pendientes"
                            aria-pressed={!fecha} title="Pendientes de cualquier día, más lo de hoy"
                            className={`rounded-xl border px-3 py-2 text-sm font-bold ${
                                !fecha
                                    ? 'border-blue-200 bg-blue-100 text-blue-700 dark:border-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-300'
                            }`}>
                        Todo lo pendiente
                    </button>
                    <button type="button" onClick={() => void cargar(true)} disabled={refrescando || cargando} data-testid="reparto-actualizar"
                            className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-300">
                        <Icon icon={refrescando ? 'svg-spinners:180-ring-with-bg' : 'solar:refresh-bold'} width={18} />
                        Actualizar
                    </button>
                </div>
            </div>

            {/* Resumen */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6" data-testid="reparto-resumen-jefe">
                {TARJETAS.map((t) => (
                    <button key={t.situacion} type="button" data-testid={`resumen-${t.situacion}`} aria-pressed={situacion === t.situacion}
                            onClick={() => cambiarFiltro(() => { setSoloPorConfirmar(false); setSituacion(situacion === t.situacion ? '' : t.situacion); })}
                            className={`rounded-2xl border bg-white p-3 text-left transition-all dark:bg-slate-800 ${
                                situacion === t.situacion ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-gray-100 hover:border-gray-300 dark:border-slate-700'
                            }`}>
                        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-gray-400">
                            <Icon icon={SITUACIONES[t.situacion].icono} width={14} />
                            {t.titulo}
                        </p>
                        <p className={`text-2xl font-black ${t.color}`}>{resumen[t.clave]}</p>
                    </button>
                ))}
                <button type="button" data-testid="resumen-por-confirmar" aria-pressed={soloPorConfirmar}
                        onClick={() => { setSoloPorConfirmar((v) => !v); setSeleccion(new Set()); }}
                        className={`rounded-2xl border bg-amber-50 p-3 text-left transition-all dark:bg-amber-900/10 ${
                            soloPorConfirmar ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-amber-100 hover:border-amber-300 dark:border-amber-900/40'
                        }`}>
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-700/80 dark:text-amber-300/80">
                        <Icon icon="solar:wallet-money-bold-duotone" width={14} />
                        Por confirmar cobro
                    </p>
                    <p className="text-2xl font-black text-amber-700 dark:text-amber-300">{resumen.porConfirmarCobro}</p>
                    <p className="text-xs font-bold text-amber-700/80 dark:text-amber-300/80">{soles(resumen.montoPorConfirmar)}</p>
                </button>
            </div>
            {resumen.montoPorCobrar > 0 && (
                <p className="text-xs text-gray-500 dark:text-gray-400" data-testid="reparto-por-cobrar">
                    Falta cobrar en la calle: <b className="text-gray-700 dark:text-gray-200">{soles(resumen.montoPorCobrar)}</b>
                </p>
            )}

            {/* Franja por motorizado */}
            {porRepartidor.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1" data-testid="reparto-motorizados">
                    {porRepartidor.map((r) => {
                        const activo = repartidorId === r.repartidorId;
                        return (
                            <button key={r.repartidorId} type="button" data-testid={`motorizado-${r.repartidorId}`} aria-pressed={activo}
                                    onClick={() => cambiarFiltro(() => setRepartidorId(activo ? null : r.repartidorId))}
                                    className={`min-w-[190px] shrink-0 rounded-2xl border bg-white p-3 text-left dark:bg-slate-800 ${
                                        activo ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-gray-100 hover:border-gray-300 dark:border-slate-700'
                                    }`}>
                                <p className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
                                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: r.color || '#94a3b8' }} />
                                    <span className="truncate">{r.nombre}</span>
                                    {!r.tieneUsuario && (
                                        <span className="shrink-0 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold text-gray-500 dark:bg-slate-700 dark:text-gray-300" title="No tiene usuario: se le manda el enlace por WhatsApp">
                                            sin usuario
                                        </span>
                                    )}
                                </p>
                                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                    {r.asignados} por salir · {r.enCamino} en camino
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{r.entregados} entregados</span>
                                    {r.noEntregados > 0 && <span className="font-bold text-red-600 dark:text-red-300"> · {r.noEntregados} no</span>}
                                </p>
                                {Number(r.montoDeclarado) > 0 && (
                                    <p className="mt-0.5 text-xs font-bold text-amber-700 dark:text-amber-300">Declaró {soles(r.montoDeclarado)}</p>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Pestañas + búsqueda */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1 overflow-x-auto rounded-xl bg-gray-100 p-1 dark:bg-slate-800" role="tablist" data-testid="reparto-tabs">
                    {(['', ...SITUACIONES_ORDEN] as (SituacionReparto | '')[]).map((s) => {
                        const clave = s ? CLAVE_RESUMEN[s] : undefined;
                        return (
                            <button key={s || 'TODOS'} type="button" role="tab" aria-selected={situacion === s} data-testid={`tab-${s || 'TODOS'}`}
                                    onClick={() => cambiarFiltro(() => { setSoloPorConfirmar(false); setSituacion(s); })}
                                    className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold ${
                                        situacion === s ? 'bg-white text-gray-900 shadow-sm dark:bg-slate-600 dark:text-white' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'
                                    }`}>
                                {s ? SITUACIONES[s].label : 'Todos'}
                                {clave ? ` (${resumen[clave]})` : ''}
                            </button>
                        );
                    })}
                </div>
                <div className="relative w-full sm:w-72">
                    <Icon icon="solar:magnifer-linear" width={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input type="search" value={buscarTexto} onChange={(e) => setBuscarTexto(e.target.value)} data-testid="reparto-buscar"
                           placeholder="Buscar pedido, cliente o teléfono"
                           className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200" />
                </div>
            </div>

            {/* Acción en lote */}
            {idsMarcados.length > 0 && (
                <div className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-blue-600 px-4 py-2.5 text-white shadow-lg" data-testid="reparto-barra-lote">
                    <span className="text-sm font-bold">{idsMarcados.length} pedido{idsMarcados.length === 1 ? '' : 's'} marcado{idsMarcados.length === 1 ? '' : 's'}</span>
                    <span className="flex items-center gap-2">
                        <button type="button" onClick={() => setSeleccion(new Set())} className="rounded-xl px-3 py-1.5 text-xs font-bold text-white/80 hover:bg-white/10">
                            Quitar marcas
                        </button>
                        <button type="button" onClick={() => setModal({ tipo: 'asignar', ids: idsMarcados })} data-testid="reparto-asignar-lote"
                                className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-sm font-bold text-blue-700">
                            <Icon icon="solar:user-plus-bold" width={16} />
                            Asignar a…
                        </button>
                    </span>
                </div>
            )}

            {/* Lista */}
            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white dark:border-slate-700 dark:bg-slate-800">
                <div className={`hidden border-b border-gray-100 bg-gray-50 px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-gray-400 dark:border-slate-700 dark:bg-slate-900/40 ${REJILLA_JEFE}`}>
                    <input type="checkbox" checked={todosMarcados} onChange={marcarTodos} disabled={asignables.length === 0} data-testid="reparto-marcar-todos"
                           aria-label="Marcar todos" className="h-5 w-5 rounded border-gray-300 text-blue-600 dark:border-slate-600" />
                    <span>Pedido</span><span>Cliente</span><span>Motorizado</span><span>Situación</span><span>Cobro</span><span className="text-right">Acciones</span>
                </div>
                {asignables.length > 0 && (
                    <label className="flex items-center gap-2 border-b border-gray-100 px-3 py-2 text-xs font-bold text-gray-500 dark:border-slate-700 lg:hidden">
                        <input type="checkbox" checked={todosMarcados} onChange={marcarTodos} data-testid="reparto-marcar-todos-movil"
                               className="h-5 w-5 rounded border-gray-300 text-blue-600 dark:border-slate-600" />
                        Marcar todos
                    </label>
                )}

                {cargando ? (
                    <p className="px-4 py-12 text-center text-sm text-gray-500" data-testid="reparto-cargando">Cargando el reparto…</p>
                ) : error ? (
                    <div className="px-4 py-10 text-center" data-testid="reparto-error">
                        <Icon icon="solar:danger-triangle-bold-duotone" width={40} className="mx-auto mb-2 text-red-400" />
                        <p className="text-sm text-gray-600 dark:text-gray-300">{error}</p>
                        <button type="button" onClick={() => void cargar()} className="mt-3 rounded-xl bg-gray-900 px-4 py-2 text-sm font-bold text-white dark:bg-slate-600">
                            Reintentar
                        </button>
                    </div>
                ) : visibles.length === 0 ? (
                    <div className="px-4 py-12 text-center" data-testid="reparto-vacio">
                        <Icon icon="solar:box-minimalistic-bold-duotone" width={44} className="mx-auto mb-2 text-gray-300" />
                        <p className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                            {soloPorConfirmar ? 'No hay cobros por confirmar en esta lista.'
                                : buscar || situacion || repartidorId != null ? 'Ningún pedido con esos filtros.'
                                : 'No hay pedidos de reparto propio para este día.'}
                        </p>
                    </div>
                ) : (
                    visibles.map((f) => (
                        <FilaJefe key={f.comprobanteId} fila={f} marcada={seleccion.has(f.comprobanteId)}
                                  sinUsuario={f.repartidorId != null && sinUsuario.has(f.repartidorId)}
                                  onMarcar={marcar} onAccion={alAccionar} />
                    ))
                )}
            </div>

            {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 text-sm" data-testid="reparto-paginas">
                    <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="rounded-xl border border-gray-200 px-3 py-1.5 font-bold text-gray-600 disabled:opacity-40 dark:border-slate-700 dark:text-gray-300">
                        Anterior
                    </button>
                    <span className="text-gray-500 dark:text-gray-400">Página {page} de {totalPages} · {respuesta?.total ?? 0} pedidos</span>
                    <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}
                            className="rounded-xl border border-gray-200 px-3 py-1.5 font-bold text-gray-600 disabled:opacity-40 dark:border-slate-700 dark:text-gray-300">
                        Siguiente
                    </button>
                </div>
            )}

            {modal?.tipo === 'asignar' && (
                <ModalAsignar cantidad={modal.ids.length} actual={modal.actual} motorizados={motorizados} guardando={guardando}
                              onGuardar={guardarAsignacion} onCerrar={() => setModal(null)} />
            )}
            {modal?.tipo === 'reprogramar' && (
                <ModalReprogramar fila={modal.fila} motorizados={motorizados} guardando={guardando} onCerrar={() => setModal(null)}
                                  onGuardar={(body) => void ejecutar(() => reprogramarPedido(modal.fila.comprobanteId, body), () => 'Pedido reprogramado.')} />
            )}
            {modal?.tipo === 'devolver' && (
                <ModalDevolver fila={modal.fila} guardando={guardando} onCerrar={() => setModal(null)}
                               onGuardar={(nota) => void ejecutar(() => devolverPedido(modal.fila.comprobanteId, nota), () => 'Pedido marcado como devuelto.')} />
            )}
            {modal?.tipo === 'cobro' && (
                <DialogoCobro titulo={`Confirmar cobro · ${modal.fila.referencia}`} textoGuardar="Recibí el dinero"
                              aCobrar={modal.fila.aCobrar} inicial={cobroModal ?? undefined} guardando={guardando} onCerrar={() => setModal(null)}
                              pagoFlete={conGastosEnvio ? { inicial: modal.fila.costoCourier ?? null, transportista: 'PROPIOS' } : undefined}
                              onGuardar={(datos: DatosCobro) => void ejecutar(() => confirmarCobro(modal.fila.comprobanteId, datos), () => `Cobro confirmado. El pago quedó registrado en la venta${datos.pagoFlete != null ? ` y el flete (S/ ${datos.pagoFlete.toFixed(2)}) en el envío` : ''}.`)}>
                    <div className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100" data-testid="cobro-declarado">
                        {cobroModal?.declaradoEn ? (
                            <>
                                <p className="font-bold">
                                    {cobroModal.declaradoPor || modal.fila.repartidor?.nombre || 'El motorizado'} declaró {soles(cobroModal.monto)} · {etiquetaMedio(cobroModal.medio)}
                                    {cobroModal.referencia ? ` · Op. ${cobroModal.referencia}` : ''}
                                </p>
                                <p className="text-xs">{moment(cobroModal.declaradoEn).format('DD/MM HH:mm')} · había que cobrar {soles(modal.fila.aCobrar)}</p>
                            </>
                        ) : (
                            <p>El motorizado no registró el cobro. Había que cobrar <b>{soles(modal.fila.aCobrar)}</b>.</p>
                        )}
                    </div>
                    <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
                        Al confirmar se registra el pago en la venta a tu nombre. Corrige el monto si recibiste otra cosa.
                    </p>
                </DialogoCobro>
            )}
            {modal?.tipo === 'fotos' && <ModalFotos fila={modal.fila} onCerrar={() => setModal(null)} />}
        </div>
    );
}
