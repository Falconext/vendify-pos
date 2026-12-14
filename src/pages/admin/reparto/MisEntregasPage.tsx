/**
 * "Mis entregas": el panel del motorizado que tiene usuario.
 *
 * Es lo único que ve (ver `rolReparto.ts` y `PanelSegunUsuario`): sus pedidos
 * del día, lo pendiente primero, y cuatro acciones —salir, entregado, no se
 * pudo, cobré—. Lo que avisa al cliente o no se puede deshacer pide confirmar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import moment from 'moment';
import { useAuthStore } from '@/zustand/auth';
import useAlertStore from '@/zustand/alert';
import { tieneRepartidor } from '@/utils/rolReparto';
import {
    contarFotos, esPendiente, ordenarEntregas, soles,
    type EntregaMotorizado, type ResumenMotorizado,
} from './repartoModelo';
import {
    declararCobro, listarMisEntregas, marcarEstadoEntrega, marcarNoEntregado, subirFotosEntrega,
} from './repartoApi';
import { TarjetaEntrega, type AccionEntrega } from './TarjetaEntrega';
import { DialogoCobro, DialogoConfirmar, DialogoNoEntregado, type DatosCobro } from './DialogosReparto';

const REFRESCO_MS = 60_000;
const RESUMEN_VACIO: ResumenMotorizado = { pendientes: 0, enCamino: 0, entregados: 0, noEntregados: 0, cobradoDeclarado: 0 };

type Dialogo = { accion: AccionEntrega; entrega: EntregaMotorizado } | null;

export default function MisEntregasPage() {
    const auth = useAuthStore((s: any) => s.auth);
    const { alert } = useAlertStore();
    const hoy = useMemo(() => moment().format('YYYY-MM-DD'), []);
    const [fecha, setFecha] = useState(hoy);
    const [entregas, setEntregas] = useState<EntregaMotorizado[]>([]);
    const [resumen, setResumen] = useState<ResumenMotorizado>(RESUMEN_VACIO);
    const [nombre, setNombre] = useState<string>('');
    const [cargando, setCargando] = useState(true);
    const [refrescando, setRefrescando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pestana, setPestana] = useState<'PENDIENTES' | 'HECHAS'>('PENDIENTES');
    const [dialogo, setDialogo] = useState<Dialogo>(null);
    const [guardando, setGuardando] = useState(false);
    const [subiendoFoto, setSubiendoFoto] = useState<number | null>(null);
    const conAcceso = tieneRepartidor(auth);
    // Evita que una respuesta vieja (otra fecha) pise a la nueva.
    const pedido = useRef(0);

    const cargar = useCallback(async (silencioso = false) => {
        const turno = ++pedido.current;
        if (silencioso) setRefrescando(true); else setCargando(true);
        try {
            const r = await listarMisEntregas(fecha, 'TODAS');
            if (turno !== pedido.current) return;
            setEntregas(Array.isArray(r?.data) ? r.data : []);
            setResumen({ ...RESUMEN_VACIO, ...(r?.resumen ?? {}) });
            setNombre(r?.repartidor?.nombre ?? '');
            setError(null);
        } catch (e: any) {
            if (turno !== pedido.current) return;
            // En el refresco automático no se borra lo que ya está en pantalla.
            if (silencioso) alert(e.message, 'error'); else setError(e.message);
        } finally {
            if (turno === pedido.current) { setCargando(false); setRefrescando(false); }
        }
    }, [fecha, alert]);

    useEffect(() => {
        if (!conAcceso) return;
        void cargar();
        const id = window.setInterval(() => { void cargar(true); }, REFRESCO_MS);
        return () => window.clearInterval(id);
    }, [cargar, conAcceso]);

    const pendientes = useMemo(() => ordenarEntregas(entregas.filter(esPendiente)), [entregas]);
    const hechas = useMemo(() => ordenarEntregas(entregas.filter((e) => !esPendiente(e))), [entregas]);
    const visibles = pestana === 'PENDIENTES' ? pendientes : hechas;

    /** Aplica lo que devolvió el backend y refresca los totales del día. */
    const aplicar = (respuesta: any, id: number) => {
        if (respuesta && typeof respuesta === 'object' && respuesta.comprobanteId === id) {
            setEntregas((prev) => prev.map((e) => (e.comprobanteId === id ? { ...e, ...respuesta } : e)));
        }
        void cargar(true);
    };

    const ejecutar = async (fn: () => Promise<any>, id: number, ok: string): Promise<boolean> => {
        setGuardando(true);
        try {
            aplicar(await fn(), id);
            alert(ok, 'success');
            return true;
        } catch (e: any) {
            alert(e.message, 'error');
            return false;
        } finally {
            setGuardando(false);
        }
    };

    const confirmarSalida = async () => {
        if (!dialogo) return;
        const { entrega } = dialogo;
        if (await ejecutar(() => marcarEstadoEntrega(entrega.comprobanteId, 'EN_CAMINO'), entrega.comprobanteId, 'Listo, en camino.')) setDialogo(null);
    };

    const confirmarEntrega = async () => {
        if (!dialogo) return;
        const { entrega } = dialogo;
        const ok = await ejecutar(() => marcarEstadoEntrega(entrega.comprobanteId, 'ENTREGADO'), entrega.comprobanteId, 'Entrega registrada.');
        if (!ok) return;
        // Si había que cobrar y todavía no lo declaró, se le pide de frente.
        if (Number(entrega.aCobrar) > 0 && !entrega.cobro?.declaradoEn) setDialogo({ accion: 'cobro', entrega });
        else setDialogo(null);
    };

    const guardarNoEntregado = async (motivo: string, nota: string) => {
        if (!dialogo) return;
        const { entrega } = dialogo;
        if (await ejecutar(() => marcarNoEntregado(entrega.comprobanteId, motivo, nota), entrega.comprobanteId, 'Guardado. La tienda ya lo sabe.')) setDialogo(null);
    };

    const guardarCobro = async (datos: DatosCobro) => {
        if (!dialogo) return;
        const { entrega } = dialogo;
        if (await ejecutar(() => declararCobro(entrega.comprobanteId, datos), entrega.comprobanteId, 'Cobro registrado.')) setDialogo(null);
    };

    const subirFotos = async (entrega: EntregaMotorizado, archivos: File[]) => {
        setSubiendoFoto(entrega.comprobanteId);
        try {
            await subirFotosEntrega(entrega.comprobanteId, archivos);
            // El contador sube ya: el recargo de abajo trae el dato real.
            setEntregas((prev) => prev.map((e) => (e.comprobanteId === entrega.comprobanteId
                ? { ...e, fotosEntrega: contarFotos(e.fotosEntrega) + Math.min(archivos.length, 6) }
                : e)));
            setDialogo((d) => (d && d.entrega.comprobanteId === entrega.comprobanteId
                ? { ...d, entrega: { ...d.entrega, fotosEntrega: contarFotos(d.entrega.fotosEntrega) + Math.min(archivos.length, 6) } }
                : d));
            alert('Foto subida.', 'success');
            void cargar(true);
        } catch (e: any) {
            alert(e.message, 'error');
        } finally {
            setSubiendoFoto(null);
        }
    };

    if (!conAcceso) return <Navigate to="/administrador" replace />;

    const esHoy = fecha === hoy;
    const fotosDialogo = dialogo ? contarFotos(dialogo.entrega.fotosEntrega) : 0;

    return (
        <div data-testid="mis-entregas" className="mx-auto w-full max-w-md space-y-3 pb-10">
            <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                    <h1 className="text-xl font-black text-gray-900 dark:text-white">Mis entregas</h1>
                    <p className="truncate text-sm text-gray-500 dark:text-gray-400">
                        {nombre || auth?.repartidor?.nombre || auth?.nombre || ''}{esHoy ? ' · hoy' : ''}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value || hoy)} data-testid="mis-entregas-fecha"
                           aria-label="Fecha"
                           className="rounded-xl border border-gray-200 bg-white px-2 py-2.5 text-sm text-gray-700 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200" />
                    <button type="button" onClick={() => void cargar(true)} disabled={refrescando || cargando} aria-label="Actualizar"
                            data-testid="mis-entregas-actualizar"
                            className="rounded-xl border border-gray-200 bg-white p-2.5 text-gray-600 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-300">
                        <Icon icon={refrescando ? 'svg-spinners:180-ring-with-bg' : 'solar:refresh-bold'} width={20} />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-3 gap-2" data-testid="mis-entregas-resumen">
                <div className="rounded-2xl bg-emerald-50 p-3 text-center dark:bg-emerald-900/20">
                    <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300" data-testid="resumen-entregados">{resumen.entregados}</p>
                    <p className="text-[11px] font-bold uppercase text-emerald-700/70 dark:text-emerald-300/70">Entregados</p>
                </div>
                <div className="rounded-2xl bg-red-50 p-3 text-center dark:bg-red-900/20">
                    <p className="text-2xl font-black text-red-600 dark:text-red-300" data-testid="resumen-no-entregados">{resumen.noEntregados}</p>
                    <p className="text-[11px] font-bold uppercase text-red-600/70 dark:text-red-300/70">No entregados</p>
                </div>
                <div className="rounded-2xl bg-blue-50 p-3 text-center dark:bg-blue-900/20">
                    <p className="text-lg font-black leading-8 text-blue-700 dark:text-blue-300" data-testid="resumen-cobrado">{soles(resumen.cobradoDeclarado)}</p>
                    <p className="text-[11px] font-bold uppercase text-blue-700/70 dark:text-blue-300/70">Cobrado</p>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-gray-100 p-1 dark:bg-slate-800" role="tablist">
                {([['PENDIENTES', 'Pendientes', pendientes.length], ['HECHAS', 'Hechas', hechas.length]] as const).map(([clave, texto, n]) => (
                    <button key={clave} type="button" role="tab" aria-selected={pestana === clave} onClick={() => setPestana(clave)}
                            data-testid={`tab-${clave.toLowerCase()}`}
                            className={`rounded-xl py-3 text-sm font-bold ${
                                pestana === clave ? 'bg-white text-gray-900 shadow-sm dark:bg-slate-600 dark:text-white' : 'text-gray-500 dark:text-gray-400'
                            }`}>
                        {texto} ({n})
                    </button>
                ))}
            </div>

            {cargando ? (
                <p className="py-10 text-center text-sm text-gray-500" data-testid="mis-entregas-cargando">Cargando tus entregas…</p>
            ) : error ? (
                <div className="rounded-3xl bg-white p-6 text-center shadow-sm dark:bg-slate-800" data-testid="mis-entregas-error">
                    <Icon icon="solar:danger-triangle-bold-duotone" width={40} className="mx-auto mb-2 text-red-400" />
                    <p className="text-sm text-gray-600 dark:text-gray-300">{error}</p>
                    <button type="button" onClick={() => void cargar()} className="mt-4 rounded-2xl bg-gray-900 px-6 py-3 text-sm font-bold text-white dark:bg-slate-600">
                        Reintentar
                    </button>
                </div>
            ) : visibles.length === 0 ? (
                <div className="rounded-3xl bg-white p-8 text-center shadow-sm dark:bg-slate-800" data-testid="mis-entregas-vacio">
                    <Icon icon={pestana === 'PENDIENTES' ? 'solar:cup-star-bold-duotone' : 'solar:box-minimalistic-bold-duotone'} width={44} className="mx-auto mb-2 text-gray-300" />
                    <p className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                        {pestana === 'PENDIENTES'
                            ? (entregas.length > 0 ? 'No te queda nada pendiente.' : 'No tienes entregas para este día.')
                            : 'Todavía no cerraste ninguna entrega.'}
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {visibles.map((e) => (
                        <TarjetaEntrega key={e.comprobanteId} entrega={e}
                                        ocupada={guardando && dialogo?.entrega.comprobanteId === e.comprobanteId}
                                        subiendoFoto={subiendoFoto === e.comprobanteId}
                                        onAccion={(accion, entrega) => setDialogo({ accion, entrega })}
                                        onFotos={subirFotos} />
                    ))}
                </div>
            )}

            {dialogo?.accion === 'salir' && (
                <DialogoConfirmar titulo="¿Sales con este pedido?" textoConfirmar="Sí, salgo ahora" clase="bg-amber-500"
                                  mensaje={`${dialogo.entrega.referencia} · ${dialogo.entrega.destinatario || 'Cliente'}. Se le avisará al cliente que su pedido va en camino.`}
                                  guardando={guardando} onConfirmar={confirmarSalida} onCerrar={() => setDialogo(null)} />
            )}

            {dialogo?.accion === 'entregar' && (
                <DialogoConfirmar titulo="¿Ya lo entregaste?" clase="bg-emerald-600"
                                  textoConfirmar={fotosDialogo > 0 ? 'Sí, entregado' : 'Entregar sin foto'}
                                  mensaje={`${dialogo.entrega.referencia} · ${dialogo.entrega.destinatario || 'Cliente'}. Después no se puede cambiar.`}
                                  guardando={guardando} onConfirmar={confirmarEntrega} onCerrar={() => setDialogo(null)}>
                    {Number(dialogo.entrega.aCobrar) > 0 && !dialogo.entrega.cobro?.declaradoEn && (
                        <p className="mb-3 rounded-xl bg-gray-900 px-3 py-2 text-sm font-bold text-white">
                            Recuerda cobrar {soles(dialogo.entrega.aCobrar)}
                        </p>
                    )}
                    {fotosDialogo === 0 ? (
                        <label data-testid="entregar-pedir-foto"
                               className="mb-3 flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-400 py-4 text-base font-bold text-emerald-700 dark:text-emerald-300">
                            <Icon icon={subiendoFoto ? 'svg-spinners:180-ring-with-bg' : 'solar:camera-bold'} width={22} />
                            {subiendoFoto ? 'Subiendo…' : 'Primero toma la foto'}
                            <input type="file" accept="image/*" capture="environment" multiple hidden disabled={!!subiendoFoto}
                                   data-testid="entregar-input-foto"
                                   onChange={(e) => { const a = Array.from(e.target.files ?? []); e.target.value = ''; if (a.length) void subirFotos(dialogo.entrega, a); }} />
                        </label>
                    ) : (
                        <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300" data-testid="entregar-con-foto">
                            <Icon icon="solar:camera-bold" width={18} />
                            {fotosDialogo} foto{fotosDialogo === 1 ? '' : 's'} de la entrega
                        </p>
                    )}
                </DialogoConfirmar>
            )}

            {dialogo?.accion === 'noEntregado' && (
                <DialogoNoEntregado guardando={guardando} onGuardar={guardarNoEntregado} onCerrar={() => setDialogo(null)} />
            )}

            {dialogo?.accion === 'cobro' && (
                <DialogoCobro aCobrar={dialogo.entrega.aCobrar}
                              inicial={dialogo.entrega.cobro?.declaradoEn
                                  ? dialogo.entrega.cobro
                                  : { medio: dialogo.entrega.formaPagoCobro }}
                              guardando={guardando} onGuardar={guardarCobro} onCerrar={() => setDialogo(null)}>
                    <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
                        {dialogo.entrega.referencia} · había que cobrar <b>{soles(dialogo.entrega.aCobrar)}</b>
                    </p>
                </DialogoCobro>
            )}
        </div>
    );
}
