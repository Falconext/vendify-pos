import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { useNavigate } from 'react-router-dom';
import useAlertStore from '@/zustand/alert';
import {
    guiaDespachoService,
    mensajeErrorGuiaDespacho,
    type BorradorGuiaDespacho,
} from '@/services/guiaDespacho.service';

/**
 * Guía de remisión "a un toque" en el despacho (TIENDA MINERA 20-11): cuando
 * ya hay guía de Shalom u Olva, muestra la guía de remisión ya llena
 * (destinatario, llegada en la agencia, el courier de transportista, peso y
 * bultos) y la emite a SUNAT con un botón. `autoEmitir` cambia cuando el
 * negocio marcó "también emitir la guía de remisión" y acaba de salir la guía
 * del courier: entonces se emite sola si no falta nada.
 */
interface Props {
    comprobanteId: number;
    serie?: string;
    correlativo?: number;
    autoEmitir?: number;
}

const ESTADO: Record<string, string> = {
    EMITIDO: 'aceptada por SUNAT',
    ENVIADO: 'enviada, esperando a SUNAT',
    PENDIENTE: 'pendiente de envío a SUNAT',
    FALLIDO_ENVIO: 'no llegó a SUNAT, reenvíala desde Guías de remisión',
    RECHAZADO: 'rechazada por SUNAT',
};

export function GuiaRemisionDespacho({ comprobanteId, serie, correlativo, autoEmitir = 0 }: Props) {
    const { alert } = useAlertStore();
    const navigate = useNavigate();
    const [b, setB] = useState<BorradorGuiaDespacho | null>(null);
    const [error, setError] = useState('');
    const [cargando, setCargando] = useState(false);
    const [emitiendo, setEmitiendo] = useState(false);
    const [peso, setPeso] = useState('');
    const [bultos, setBultos] = useState('');
    const ultimoAuto = useRef(0);

    const cargar = useCallback(async () => {
        setCargando(true);
        setError('');
        try {
            const r = await guiaDespachoService.borrador(comprobanteId);
            setB(r);
            setPeso(String(r.dto.pesoTotal ?? ''));
            setBultos(String(r.dto.numeroBultos ?? ''));
            return r;
        } catch (e) {
            setError(mensajeErrorGuiaDespacho(e, 'No se pudo armar la guía de remisión.'));
            return null;
        } finally {
            setCargando(false);
        }
    }, [comprobanteId]);

    useEffect(() => { void cargar(); }, [cargar]);

    const emitir = useCallback(async (borrador: BorradorGuiaDespacho | null = b) => {
        if (emitiendo || !borrador || borrador.existente || borrador.faltantes.length) return;
        setEmitiendo(true);
        try {
            const r = await guiaDespachoService.emitir(comprobanteId, {
                pesoTotal: Number(peso) > 0 ? Number(peso) : undefined,
                numeroBultos: Number(bultos) > 0 ? Number(bultos) : undefined,
            });
            const numero = `${r.guia.serie}-${r.guia.correlativo}`;
            if (r.sunatError) {
                alert(`Guía de remisión ${numero} creada, pero SUNAT no la recibió todavía: ${r.sunatError}. Puedes reenviarla desde Guías de remisión.`, 'warning');
            } else {
                alert(`Guía de remisión ${numero} emitida`, 'success');
            }
            await cargar();
        } catch (e) {
            alert(mensajeErrorGuiaDespacho(e, 'No se pudo emitir la guía de remisión.'), 'error');
        } finally {
            setEmitiendo(false);
        }
    }, [alert, b, bultos, cargar, comprobanteId, emitiendo, peso]);

    // Recién salió la guía del courier con la casilla marcada: se arma con los
    // datos nuevos y, si no falta nada, se emite sin otro clic.
    useEffect(() => {
        if (!autoEmitir || autoEmitir === ultimoAuto.current) return;
        ultimoAuto.current = autoEmitir;
        void cargar().then((r) => {
            if (r && !r.existente && !r.faltantes.length) void emitir(r);
            else if (r && r.faltantes.length) alert('La guía de remisión no se emitió sola: revisa lo que falta en la tarjeta de abajo.', 'warning');
        });
    }, [autoEmitir, cargar, emitir, alert]);

    const abrirFormulario = () => navigate('/administrador/facturacion/guia-remision', {
        state: { generarDesdeComprobante: { id: comprobanteId, serie, correlativo } },
    });

    if (cargando && !b) {
        return <p className="text-[11px] text-slate-400" data-testid="gre-cargando">Armando la guía de remisión…</p>;
    }
    if (error && !b) {
        return (
            <p className="flex items-start gap-1.5 rounded-xl bg-white p-3 text-[11px] leading-4 text-slate-500 dark:bg-slate-900/40 dark:text-slate-400" data-testid="gre-error">
                <Icon icon="solar:info-circle-bold" className="mt-0.5 shrink-0 text-slate-400" />
                {error}
            </p>
        );
    }
    if (!b) return null;

    if (b.existente) {
        const e = b.existente;
        return (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-900/20 dark:text-emerald-300" data-testid="gre-existente">
                <Icon icon="solar:document-text-bold" className="shrink-0 text-base" />
                <span className="flex-1">
                    Guía de remisión <b>{e.serie}-{e.correlativo}</b> · {ESTADO[e.estadoSunat] ?? e.estadoSunat?.toLowerCase()}
                </span>
                <button type="button" onClick={() => navigate('/administrador/facturacion/guia-remision')} className="font-bold underline">
                    Ver guías
                </button>
            </div>
        );
    }

    const d = b.dto;
    const nCourier = b.courier === 'SHALOM' ? 'Shalom' : 'Olva';
    const productos = d.detalles.length;
    return (
        <div className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-4 dark:border-indigo-900/40 dark:bg-slate-900/40" data-testid="gre-borrador">
            <div className="flex items-center gap-2">
                <Icon icon="solar:document-add-bold" className="text-lg text-indigo-500" />
                <p className="text-sm font-black text-slate-800 dark:text-slate-100">Guía de remisión (SUNAT)</p>
                {b.siguiente && <span className="ml-auto text-[11px] font-bold text-slate-400">Saldrá como {b.siguiente.serie}-{b.siguiente.correlativo}</span>}
            </div>
            <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 text-[11px] leading-4 sm:grid-cols-2">
                <div><dt className="font-bold text-slate-400">Recibe</dt><dd className="text-slate-700 dark:text-slate-200">{d.destinatarioRazonSocial || '—'} · {d.destinatarioNumDoc || 'sin documento'}</dd></div>
                <div><dt className="font-bold text-slate-400">Transportista</dt><dd className="text-slate-700 dark:text-slate-200">{d.transportistaRazonSocial}</dd></div>
                <div><dt className="font-bold text-slate-400">Sale de</dt><dd className="text-slate-700 dark:text-slate-200">{d.partidaDireccion || '—'}</dd></div>
                <div><dt className="font-bold text-slate-400">Llega a (agencia {nCourier})</dt><dd className="text-slate-700 dark:text-slate-200">{d.llegadaDireccion || '—'}</dd></div>
                <div className="sm:col-span-2"><dt className="font-bold text-slate-400">Bienes</dt><dd className="text-slate-700 dark:text-slate-200">{productos} {productos === 1 ? 'producto' : 'productos'} de la venta: {d.detalles.slice(0, 3).map((x) => `${x.cantidad} ${x.descripcion}`).join(', ')}{productos > 3 ? '…' : ''}</dd></div>
            </dl>
            <div className="grid grid-cols-2 gap-3">
                <label className="text-[11px] font-bold text-slate-500">
                    Peso total (kg)
                    <input type="number" min="0" step="0.1" value={peso} onChange={(e) => setPeso(e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" data-testid="gre-peso" />
                </label>
                <label className="text-[11px] font-bold text-slate-500">
                    Bultos
                    <input type="number" min="1" step="1" value={bultos} onChange={(e) => setBultos(e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" data-testid="gre-bultos" />
                </label>
            </div>
            {b.faltantes.length > 0 && (
                <p className="flex items-start gap-1.5 text-[11px] leading-4 font-semibold text-amber-700 dark:text-amber-400" data-testid="gre-faltantes">
                    <Icon icon="solar:danger-triangle-bold" className="mt-0.5 shrink-0" />
                    Para emitirla falta {b.faltantes.join('; ')}. Complétala en el formulario.
                </p>
            )}
            <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void emitir()} disabled={emitiendo || b.faltantes.length > 0}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-black text-white shadow-lg shadow-indigo-600/20 hover:opacity-90 disabled:opacity-50" data-testid="gre-emitir">
                    <Icon icon={emitiendo ? 'eos-icons:loading' : 'solar:plain-bold'} className="text-lg" />
                    {emitiendo ? 'Enviando a SUNAT…' : 'Emitir guía de remisión'}
                </button>
                <button type="button" onClick={abrirFormulario}
                    className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
                    Revisar en el formulario
                </button>
            </div>
            <p className="text-[11px] leading-4 text-slate-400">Una guía emitida a SUNAT no se puede corregir, solo dar de baja: revisa el peso y los bultos antes.</p>
        </div>
    );
}
