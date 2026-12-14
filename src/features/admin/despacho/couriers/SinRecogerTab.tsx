import { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import useAlertStore from '@/zustand/alert';
import { useAuthStore } from '@/zustand/auth';
import { formatSoles } from '@/features/admin/finanzas/productos/ProductosModel';
import {
    FILTROS_DIAS, NIVEL_ESTILO, celularWhatsapp, csvSinRecoger, diasTexto, filtrarSinRecoger, mensajeRecordatorio, textoParaShalom,
    type FiltroDias, type PaqueteSinRecoger, type SinRecogerResponse,
} from './sinRecoger';

interface Props {
    data: SinRecogerResponse | null;
    cargando: boolean;
    error: string | null;
    onRecargar: () => void;
    /** Sin esto (usuario con "No cambia el estado del despacho") no se ofrece marcar devuelto. */
    onDevolver?: (ids: number[], nota: string) => Promise<number>;
}

/** Pestaña "Sin recoger" de Couriers: paquetes en la agencia y cuántos días llevan ahí. */
export default function SinRecogerTab({ data, cargando, error, onRecargar, onDevolver }: Props) {
    const alert = useAlertStore((s: any) => s.alert);
    const negocio = useAuthStore((s: any) => s.auth?.empresa?.nombreComercial || s.auth?.empresa?.razonSocial || 'nuestra tienda');
    const [dias, setDias] = useState<FiltroDias>(0);
    const [courier, setCourier] = useState('TODOS');
    const [busqueda, setBusqueda] = useState('');
    const [elegidos, setElegidos] = useState<Set<number>>(new Set());
    const [confirmando, setConfirmando] = useState(false);
    const [nota, setNota] = useState('');
    const [devolviendo, setDevolviendo] = useState(false);

    const paquetes = data?.paquetes ?? [];
    const couriers = useMemo(() => [...new Set(paquetes.map((p) => p.courier))], [paquetes]);
    const lista = useMemo(() => filtrarSinRecoger(paquetes, dias, courier, busqueda), [paquetes, dias, courier, busqueda]);
    const seleccion = lista.filter((p) => elegidos.has(p.comprobanteId));
    const objetivo = seleccion.length ? seleccion : lista;
    const todosMarcados = lista.length > 0 && lista.every((p) => elegidos.has(p.comprobanteId));

    const alternar = (id: number) => setElegidos((prev) => {
        const n = new Set(prev);
        if (n.has(id)) n.delete(id); else n.add(id);
        return n;
    });
    const alternarTodos = () => setElegidos(todosMarcados ? new Set() : new Set(lista.map((p) => p.comprobanteId)));

    const copiar = async () => {
        if (!objetivo.length) return;
        try {
            await navigator.clipboard.writeText(textoParaShalom(objetivo));
            alert(`Copiamos ${objetivo.length === 1 ? '1 envío' : `${objetivo.length} envíos`}. Pégalo en la agencia o en pro.shalom.pe para pedir el retorno.`, 'success');
        } catch {
            alert('No se pudo copiar. Descarga la lista en Excel.', 'error');
        }
    };
    const descargar = () => {
        if (!objetivo.length) return;
        const blob = new Blob(['﻿' + csvSinRecoger(objetivo)], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sin-recoger-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };
    const devolver = async () => {
        setDevolviendo(true);
        if (!onDevolver) return;
        const ok = await onDevolver(seleccion.map((p) => p.comprobanteId), nota);
        setDevolviendo(false);
        setConfirmando(false);
        setNota('');
        setElegidos(new Set());
        if (ok === seleccion.length) alert(ok === 1 ? 'Marcado como devuelto.' : `${ok} envíos marcados como devueltos.`, 'success');
        else alert(`Se marcaron ${ok} de ${seleccion.length}. Revisa los que quedaron en la lista.`, 'error');
    };

    if (cargando && !data) return <div className="h-72 animate-pulse rounded-3xl bg-gray-200 dark:bg-slate-800" />;

    return (
        <div className="space-y-4" data-testid="sin-recoger">
            <div className="rounded-2xl border border-sky-100 bg-sky-50/70 px-4 py-3 text-sm text-sky-800 dark:border-sky-900/40 dark:bg-sky-900/10 dark:text-sky-200">
                <p className="flex items-start gap-2">
                    <Icon icon="solar:info-circle-bold" className="mt-0.5 shrink-0" />
                    <span>
                        Paquetes que ya están en la agencia y el cliente no recoge. El retorno se pide directo en Shalom (agencia o pro.shalom.pe): Shalom no deja pedirlo desde otro sistema.
                        Usa <b>Copiar para Shalom</b> y, cuando el paquete vuelva, <b>Marcar como devuelto</b>.
                    </span>
                </p>
            </div>

            {error && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 dark:border-rose-900/50 dark:bg-rose-900/10">
                    <p className="flex items-center gap-2 text-sm text-rose-700 dark:text-rose-300"><Icon icon="solar:danger-triangle-bold" /> {error}</p>
                    <button onClick={onRecargar} className="h-9 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700">Reintentar</button>
                </div>
            )}

            <div className="grid grid-cols-3 gap-3">
                <Resumen label="En agencia" valor={data?.resumen.total ?? 0} tono="text-gray-900 dark:text-white" onClick={() => setDias(0)} activo={dias === 0} />
                <Resumen label={`${data?.resumen.diasAviso ?? 7}+ días · por vencer`} valor={data?.resumen.aviso ?? 0} tono="text-amber-600 dark:text-amber-400" onClick={() => setDias(7)} activo={dias === 7} />
                <Resumen label={`${data?.resumen.diasLimite ?? 15}+ días · pedir retorno`} valor={data?.resumen.vencidos ?? 0} tono="text-rose-600 dark:text-rose-400" onClick={() => setDias(15)} activo={dias === 15} />
            </div>

            <div className="rounded-3xl border border-gray-100/50 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#111827] sm:p-5">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {FILTROS_DIAS.map((f) => (
                            <button key={f.valor} onClick={() => setDias(f.valor)} aria-pressed={dias === f.valor}
                                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${dias === f.valor ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-slate-800 dark:text-gray-300'}`}>
                                {f.label}
                            </button>
                        ))}
                        {couriers.length > 1 && (
                            <select value={courier} onChange={(e) => setCourier(e.target.value)} aria-label="Courier" className="rounded-full border-0 bg-gray-100 py-1.5 pl-3 pr-7 text-xs font-semibold text-gray-600 dark:bg-slate-800 dark:text-gray-300">
                                <option value="TODOS">Todos los couriers</option>
                                {couriers.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-full sm:w-56">
                            <Icon icon="solar:magnifer-linear" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Cliente, orden, celular…" className="h-9 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-[#0F172A]" />
                        </div>
                        <button onClick={copiar} disabled={!objetivo.length} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-40">
                            <Icon icon="solar:copy-bold" /> Copiar para Shalom{seleccion.length ? ` (${seleccion.length})` : ''}
                        </button>
                        <button onClick={descargar} disabled={!objetivo.length} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 px-3 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 dark:border-slate-700 dark:text-gray-200 dark:hover:bg-slate-800">
                            <Icon icon="solar:file-download-bold" /> Excel
                        </button>
                        {onDevolver && (
                        <button onClick={() => setConfirmando(true)} disabled={!seleccion.length} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-200 px-3 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-40 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-900/20">
                            <Icon icon="solar:undo-left-round-bold" /> Marcar como devuelto{seleccion.length ? ` (${seleccion.length})` : ''}
                        </button>
                        )}
                        <button onClick={onRecargar} aria-label="Actualizar" className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-900 text-white hover:bg-gray-800"><Icon icon="solar:refresh-bold" /></button>
                    </div>
                </div>

                {!lista.length ? (
                    <div className="py-14 text-center">
                        <Icon icon="solar:box-minimalistic-bold-duotone" className="mx-auto text-4xl text-gray-300" />
                        <p className="mt-2 text-sm font-semibold text-gray-600 dark:text-gray-300">{paquetes.length ? 'Ningún paquete con ese filtro.' : 'No hay paquetes esperando en la agencia.'}</p>
                    </div>
                ) : (
                    <>
                        <div className="mt-4 hidden overflow-x-auto md:block">
                            <table className="w-full min-w-[900px] text-sm">
                                <thead>
                                    <tr className="text-left text-[11px] uppercase tracking-wider text-gray-400">
                                        <th className="w-8 pb-2"><input type="checkbox" checked={todosMarcados} onChange={alternarTodos} aria-label="Elegir todos" /></th>
                                        <th className="pb-2">Días</th><th className="pb-2">Cliente</th><th className="pb-2">Agencia</th><th className="pb-2">Orden / clave</th><th className="pb-2 text-right">Saldo</th><th className="pb-2 text-right">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                                    {lista.map((p) => (
                                        <tr key={p.comprobanteId} data-testid="fila-sin-recoger">
                                            <td className="py-3"><input type="checkbox" checked={elegidos.has(p.comprobanteId)} onChange={() => alternar(p.comprobanteId)} aria-label={`Elegir ${p.documento}`} /></td>
                                            <td className="py-3"><ChipDias p={p} /></td>
                                            <td className="py-3"><p className="font-semibold text-gray-900 dark:text-white">{p.cliente}</p><p className="text-xs text-gray-400">{p.documento}{p.celular ? ` · ${p.celular}` : ''}</p></td>
                                            <td className="py-3"><p className="text-gray-700 dark:text-gray-200">{p.agencia || '—'}</p><p className="text-xs text-gray-400">{p.courier}</p></td>
                                            <td className="py-3 font-mono text-xs text-gray-700 dark:text-gray-300">{p.nroOrden || '—'}{p.clave ? ` · ${p.clave}` : ''}</td>
                                            <td className="py-3 text-right font-semibold text-gray-900 dark:text-white">{p.saldo > 0 ? formatSoles(p.saldo) : '—'}</td>
                                            <td className="py-3 text-right"><Recordar p={p} negocio={negocio} /></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <ul className="mt-4 space-y-2 md:hidden">
                            {lista.map((p) => (
                                <li key={p.comprobanteId} data-testid="tarjeta-sin-recoger" className="rounded-2xl border border-gray-100 p-3 dark:border-slate-800">
                                    <div className="flex items-start gap-3">
                                        <input type="checkbox" className="mt-1" checked={elegidos.has(p.comprobanteId)} onChange={() => alternar(p.comprobanteId)} aria-label={`Elegir ${p.documento}`} />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-2"><p className="truncate font-semibold text-gray-900 dark:text-white">{p.cliente}</p><ChipDias p={p} /></div>
                                            <p className="truncate text-xs text-gray-500">{p.agencia || p.courier} · {p.nroOrden || 'sin orden'}{p.clave ? ` · ${p.clave}` : ''}</p>
                                            <div className="mt-2 flex items-center justify-between"><span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{p.saldo > 0 ? `Saldo ${formatSoles(p.saldo)}` : p.documento}</span><Recordar p={p} negocio={negocio} /></div>
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </div>

            {confirmando && (
                <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Marcar como devuelto">
                    <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl dark:bg-[#111827]">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">¿Ya volvieron {seleccion.length === 1 ? 'este paquete' : `estos ${seleccion.length} paquetes`}?</h3>
                        <p className="mt-2 text-sm text-gray-500">Quedan como <b>Devuelto</b> y salen de esta lista. Al cliente no le llega ningún aviso. Si la venta no va, anúlala o haz la nota de crédito desde Ventas para que el stock regrese.</p>
                        <textarea value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} rows={2} placeholder="Nota (opcional): ej. Shalom lo devolvió el 02-12" className="mt-4 w-full rounded-xl border border-gray-200 p-3 text-sm dark:border-slate-700 dark:bg-[#0F172A]" />
                        <div className="mt-4 flex justify-end gap-2">
                            <button onClick={() => setConfirmando(false)} disabled={devolviendo} className="h-10 rounded-xl px-4 text-sm font-semibold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-slate-800">Cancelar</button>
                            <button onClick={devolver} disabled={devolviendo} className="h-10 rounded-xl bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60">{devolviendo ? 'Marcando…' : 'Sí, marcar como devuelto'}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function Resumen({ label, valor, tono, onClick, activo }: { label: string; valor: number; tono: string; onClick: () => void; activo: boolean }) {
    return (
        <button onClick={onClick} className={`rounded-3xl border bg-white p-4 text-left shadow-sm transition-colors dark:bg-[#111827] ${activo ? 'border-indigo-300 dark:border-indigo-700' : 'border-gray-100/50 hover:border-gray-200 dark:border-slate-800'}`}>
            <p className={`text-2xl font-black ${tono}`}>{valor}</p>
            <p className="mt-1 text-[11px] font-semibold text-gray-500 sm:text-xs">{label}</p>
        </button>
    );
}

function ChipDias({ p }: { p: PaqueteSinRecoger }) {
    const e = NIVEL_ESTILO[p.nivel];
    return <span title={e.label} className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-bold ${e.chip}`}>{diasTexto(p.dias)}</span>;
}

function Recordar({ p, negocio }: { p: PaqueteSinRecoger; negocio: string }) {
    const cel = celularWhatsapp(p.celular);
    if (!cel) return <span className="text-xs text-gray-400">Sin celular</span>;
    const url = `https://wa.me/${cel}?text=${encodeURIComponent(mensajeRecordatorio(p, negocio))}`;
    return (
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-300">
            <Icon icon="ic:baseline-whatsapp" /> Recordar
        </a>
    );
}
