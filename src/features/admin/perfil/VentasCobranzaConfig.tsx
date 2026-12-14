import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { useEmpresasStore } from '@/zustand/empresas';
import { useAuthStore } from '@/zustand/auth';
import useAlertStore from '@/zustand/alert';
import type { OpcionVenta } from '@/utils/opcionesVentaEmpresa';
import { CAMPO_MENSAJE_NOTA, MENSAJES_NOTA_POR_DEFECTO, type TipoMensajeNota } from '@/utils/mensajesNota';
import {
    crearAgenciaPropia, desactivarAgenciaPropia, editarAgenciaPropia, todasLasAgenciasPropias,
    type AgenciaPropia, type AgenciaPropiaForm,
} from '@/features/admin/facturacion/components/agenciasPropias';

/**
 * Perfil → "Ventas y cobranza" (pedido de PUNTO FERRETERO, 08-12): seis
 * opciones por empresa, apagadas por defecto, los textos de WhatsApp de la
 * nota y el catálogo de agencias propias. Solo el administrador las cambia.
 */
const OPCIONES: { flag: OpcionVenta; titulo: string; detalle: string }[] = [
    { flag: 'notaCobranzaDetalle', titulo: 'Cobranza en el detalle de la nota', detalle: 'La nota de venta y la de pedido muestran cada pago (fecha, medio, N° de operación y voucher), los adelantos del pedido, lo pagado y el saldo.' },
    { flag: 'adelantoConVoucher', titulo: 'Foto del voucher al cobrar', detalle: 'Al vender o dejar un adelanto por Yape, Plin, transferencia o tarjeta se puede adjuntar la foto del voucher. Queda en el pago.' },
    { flag: 'agenciasPropiasActivo', titulo: 'Agencias propias en los envíos', detalle: 'Registra las agencias con las que envías (Marvisur, Cavassa…) con su flete. En "Otra agencia" se eligen de la lista y se anotan dirección, distrito, provincia y referencia.' },
    { flag: 'productoDatosLogisticosPos', titulo: 'Peso y medidas al elegir el producto', detalle: 'En el punto de venta, cada producto muestra su peso y sus medidas (largo × ancho × alto).' },
    { flag: 'whatsappBotonesNota', titulo: 'Botones de WhatsApp en la nota', detalle: 'En el detalle de la nota: pedir una reseña y avisar al cliente que su pedido se recibió o se envió.' },
    { flag: 'filtrosFechaRapidos', titulo: 'Filtros rápidos de fecha', detalle: 'En las listas de ventas: Hoy, Ayer, Esta semana y Este mes, además de las fechas de siempre.' },
    { flag: 'fotosDespachoObligatorias', titulo: 'Fotos del despacho obligatorias', detalle: 'Un envío por Shalom, Olva u otra agencia no pasa a En camino sin al menos una foto del paquete. La vendedora recibe un aviso y ve las fotos en el detalle de su venta.' },
];

const MENSAJES: { tipo: TipoMensajeNota; titulo: string }[] = [
    { tipo: 'resena', titulo: 'Pedir reseña' },
    { tipo: 'recibido', titulo: 'Pedido recibido' },
    { tipo: 'enviado', titulo: 'Pedido enviado' },
];

const INPUT = 'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-gray-100';
const AGENCIA_VACIA: AgenciaPropiaForm = { nombre: '', direccion: '', distrito: '', provincia: '', departamento: '', referencia: '', costoFlete: '' };

interface Props {
    empresa: any;
    savingFlag: string | null;
    onToggle: (flag: OpcionVenta, valor: boolean) => void;
}

export default function VentasCobranzaConfig({ empresa, savingFlag, onToggle }: Props) {
    return (
        <div className="space-y-5">
            <div className="space-y-3">
                {OPCIONES.map((o) => (
                    <label key={o.flag} className="flex items-start gap-3 rounded-lg border border-fuchsia-100 bg-fuchsia-50/40 p-3 transition-colors hover:bg-fuchsia-50 dark:border-fuchsia-900/30 dark:bg-fuchsia-900/10 dark:hover:bg-fuchsia-900/20 cursor-pointer">
                        <input
                            type="checkbox"
                            data-testid={`cfg-${o.flag}`}
                            checked={Boolean(empresa?.[o.flag])}
                            disabled={savingFlag === o.flag}
                            onChange={(e) => onToggle(o.flag, e.target.checked)}
                            className="mt-1 h-4 w-4 rounded border-gray-300 bg-white text-fuchsia-600 focus:ring-fuchsia-500 dark:border-slate-700 dark:bg-slate-800"
                        />
                        <div>
                            <p className="text-sm font-semibold text-gray-900 dark:text-white">{o.titulo}</p>
                            <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">{o.detalle}</p>
                            {savingFlag === o.flag && <p className="mt-1 text-xs text-fuchsia-600 dark:text-fuchsia-400">Guardando configuración...</p>}
                        </div>
                    </label>
                ))}
            </div>
            {Boolean(empresa?.whatsappBotonesNota) && <MensajesNota empresa={empresa} />}
            {Boolean(empresa?.agenciasPropiasActivo) && <AgenciasPropias />}
        </div>
    );
}

function MensajesNota({ empresa }: { empresa: any }) {
    const inicial = () => ({
        urlResenaNegocio: String(empresa?.urlResenaNegocio ?? ''),
        mensajeResena: String(empresa?.mensajeResena ?? ''),
        mensajePedidoRecibido: String(empresa?.mensajePedidoRecibido ?? ''),
        mensajePedidoEnviado: String(empresa?.mensajePedidoEnviado ?? ''),
    });
    const [form, setForm] = useState(inicial);
    const [guardando, setGuardando] = useState(false);

    const guardar = async () => {
        const url = form.urlResenaNegocio.trim();
        if (url && !/^https?:\/\/\S+$/i.test(url)) {
            useAlertStore.getState().alert('El enlace de reseñas debe empezar con https://', 'error');
            return;
        }
        const datos = {
            urlResenaNegocio: url || null,
            mensajeResena: form.mensajeResena.trim() || null,
            mensajePedidoRecibido: form.mensajePedidoRecibido.trim() || null,
            mensajePedidoEnviado: form.mensajePedidoEnviado.trim() || null,
        };
        try {
            setGuardando(true);
            await useEmpresasStore.getState().actualizarMiEmpresa(datos as any);
            useAuthStore.setState((st) => ({ auth: st.auth ? { ...st.auth, empresa: { ...(st.auth as any).empresa, ...datos } } : st.auth }));
            useAlertStore.getState().alert('Mensajes guardados', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudieron guardar los mensajes', 'error');
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="rounded-xl border border-gray-200 p-4 dark:border-slate-800" data-testid="cfg-mensajes-nota">
            <p className="mb-1 flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white"><Icon icon="mdi:whatsapp" className="text-emerald-600" /> Mensajes de WhatsApp de la nota</p>
            <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">Puedes usar {'{cliente}'}, {'{documento}'}, {'{total}'}, {'{negocio}'} y {'{resena}'}. Vacío, sale el texto de abajo.</p>
            <label className="mb-3 block">
                <span className="mb-1 block text-xs font-bold text-gray-600 dark:text-gray-300">Enlace para dejar una reseña (Google, Facebook…)</span>
                <input data-testid="cfg-url-resena" className={INPUT} value={form.urlResenaNegocio} onChange={(e) => setForm({ ...form, urlResenaNegocio: e.target.value })} placeholder="https://g.page/r/…" maxLength={300} />
            </label>
            {MENSAJES.map((m) => {
                const campo = CAMPO_MENSAJE_NOTA[m.tipo];
                return (
                    <label key={m.tipo} className="mb-3 block">
                        <span className="mb-1 flex items-center justify-between text-xs font-bold text-gray-600 dark:text-gray-300">
                            {m.titulo}
                            <button type="button" className="font-semibold text-violet-600 hover:underline dark:text-violet-400" onClick={() => setForm({ ...form, [campo]: MENSAJES_NOTA_POR_DEFECTO[m.tipo] })}>Restablecer</button>
                        </span>
                        <textarea data-testid={`cfg-${campo}`} rows={2} className={INPUT} value={form[campo]} onChange={(e) => setForm({ ...form, [campo]: e.target.value })} placeholder={MENSAJES_NOTA_POR_DEFECTO[m.tipo]} maxLength={600} />
                    </label>
                );
            })}
            <button type="button" data-testid="cfg-guardar-mensajes" disabled={guardando} onClick={guardar} className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-60">
                {guardando ? 'Guardando…' : 'Guardar mensajes'}
            </button>
        </div>
    );
}

function AgenciasPropias() {
    const [agencias, setAgencias] = useState<AgenciaPropia[]>([]);
    const [cargando, setCargando] = useState(true);
    const [editando, setEditando] = useState<{ id: number | null; datos: AgenciaPropiaForm } | null>(null);
    const [guardando, setGuardando] = useState(false);
    const alerta = useAlertStore.getState().alert;

    const cargar = useCallback(async () => {
        setCargando(true);
        try { setAgencias(await todasLasAgenciasPropias()); }
        catch (e: any) { useAlertStore.getState().alert(e?.message || 'No se pudieron cargar las agencias', 'error'); }
        finally { setCargando(false); }
    }, []);
    useEffect(() => { void cargar(); }, [cargar]);

    const guardar = async () => {
        if (!editando) return;
        const d = editando.datos;
        if (!String(d.nombre ?? '').trim()) { alerta('Escribe el nombre de la agencia', 'error'); return; }
        const costo = String(d.costoFlete ?? '').trim();
        const datos: AgenciaPropiaForm = {
            nombre: String(d.nombre).trim(),
            direccion: String(d.direccion ?? '').trim() || null,
            distrito: String(d.distrito ?? '').trim() || null,
            provincia: String(d.provincia ?? '').trim() || null,
            departamento: String(d.departamento ?? '').trim() || null,
            referencia: String(d.referencia ?? '').trim() || null,
            costoFlete: costo === '' ? null : Number(costo),
        };
        try {
            setGuardando(true);
            if (editando.id) await editarAgenciaPropia(editando.id, datos);
            else await crearAgenciaPropia(datos);
            setEditando(null);
            alerta('Agencia guardada', 'success');
            await cargar();
        } catch (e: any) {
            alerta(e?.message || 'No se pudo guardar la agencia', 'error');
        } finally {
            setGuardando(false);
        }
    };

    const cambiarActiva = async (a: AgenciaPropia) => {
        try {
            if (a.activo === false) await editarAgenciaPropia(a.id, { activo: true });
            else await desactivarAgenciaPropia(a.id);
            await cargar();
        } catch (e: any) {
            alerta(e?.message || 'No se pudo cambiar la agencia', 'error');
        }
    };

    const campo = (k: keyof AgenciaPropiaForm, label: string, extra: Record<string, any> = {}) => (
        <label className="block">
            <span className="mb-1 block text-xs font-bold text-gray-600 dark:text-gray-300">{label}</span>
            <input
                data-testid={`agencia-form-${k}`}
                className={INPUT}
                value={String(editando?.datos[k] ?? '')}
                onChange={(e) => setEditando((prev) => (prev ? { ...prev, datos: { ...prev.datos, [k]: e.target.value } } : prev))}
                {...extra}
            />
        </label>
    );

    return (
        <div className="rounded-xl border border-gray-200 p-4 dark:border-slate-800" data-testid="cfg-agencias-propias">
            <div className="mb-3 flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white"><Icon icon="solar:bus-bold-duotone" className="text-sky-600" /> Otras agencias</p>
                {!editando && (
                    <button type="button" data-testid="agencia-nueva" onClick={() => setEditando({ id: null, datos: { ...AGENCIA_VACIA } })} className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700">
                        + Agregar agencia
                    </button>
                )}
            </div>
            {editando && (
                <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg bg-sky-50/50 p-3 sm:grid-cols-2 dark:bg-sky-950/20">
                    {campo('nombre', 'Nombre *', { maxLength: 80, placeholder: 'Ej: Marvisur Arequipa' })}
                    {campo('costoFlete', 'Flete de siempre (S/)', { type: 'number', min: 0, step: 0.01 })}
                    {campo('direccion', 'Dirección', { maxLength: 200 })}
                    {campo('distrito', 'Distrito', { maxLength: 80 })}
                    {campo('provincia', 'Provincia', { maxLength: 80 })}
                    {campo('departamento', 'Departamento', { maxLength: 80 })}
                    <div className="sm:col-span-2">{campo('referencia', 'Referencia', { maxLength: 200 })}</div>
                    <div className="flex gap-2 sm:col-span-2">
                        <button type="button" data-testid="agencia-guardar" disabled={guardando} onClick={guardar} className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-60">{guardando ? 'Guardando…' : 'Guardar'}</button>
                        <button type="button" onClick={() => setEditando(null)} className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 dark:border-slate-700 dark:text-gray-200">Cancelar</button>
                    </div>
                </div>
            )}
            {cargando ? (
                <p className="text-xs text-gray-500">Cargando…</p>
            ) : agencias.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-gray-400">Todavía no hay agencias. Agrega las que usas para elegirlas al coordinar el envío.</p>
            ) : (
                <ul className="divide-y divide-gray-100 dark:divide-slate-800">
                    {agencias.map((a) => (
                        <li key={a.id} data-testid="agencia-fila" className={`flex items-center justify-between gap-3 py-2 ${a.activo === false ? 'opacity-50' : ''}`}>
                            <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{a.nombre}{a.activo === false ? ' (desactivada)' : ''}</p>
                                <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                                    {[a.direccion, a.distrito, a.provincia].filter(Boolean).join(' · ') || 'Sin dirección'}
                                    {Number(a.costoFlete) > 0 ? ` · flete S/ ${Number(a.costoFlete).toFixed(2)}` : ''}
                                </p>
                            </div>
                            <div className="flex shrink-0 gap-1">
                                <button type="button" data-testid="agencia-editar" onClick={() => setEditando({ id: a.id, datos: { nombre: a.nombre, direccion: a.direccion ?? '', distrito: a.distrito ?? '', provincia: a.provincia ?? '', departamento: a.departamento ?? '', referencia: a.referencia ?? '', costoFlete: a.costoFlete ?? '' } })} className="rounded-lg px-2 py-1 text-xs font-semibold text-violet-600 hover:bg-violet-50 dark:text-violet-400 dark:hover:bg-violet-900/20">Editar</button>
                                <button type="button" data-testid="agencia-activar" onClick={() => cambiarActiva(a)} className="rounded-lg px-2 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-slate-800">{a.activo === false ? 'Activar' : 'Desactivar'}</button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
