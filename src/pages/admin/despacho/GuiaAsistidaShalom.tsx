import { useState } from 'react';
import { Icon } from '@iconify/react';
import {
    URL_SHALOM_PRO,
    camposGuiaAsistida,
    erroresOrdenShalom,
    faltanParaGuiaAsistida,
    leerOrdenShalom,
    type DatosParaGuiaAsistida,
} from './datosGuiaAsistida';

/**
 * Crear la guía a mano en Shalom Pro, con los datos listos para copiar
 * (datosGuiaAsistida.ts). Es el camino que no depende de que Shalom acepte
 * el ingreso automático: el negocio la registra en pro.shalom.pe y pega aquí
 * lo que Shalom le devuelve.
 */
interface Props {
    datos: DatosParaGuiaAsistida;
    nroOrden: string;
    claveOrden: string;
    /** Shalom no responde o la guía quedó pendiente: se muestra abierto. */
    destacado?: boolean;
    onOrden: (orden: { nroOrden: string; claveOrden: string }) => void;
}

// El portapapeles moderno falla sin https o sin permiso (p. ej. entrando por la
// IP de la red local): se cae al método clásico antes de rendirse.
const copiar = async (texto: string): Promise<boolean> => {
    try {
        await navigator.clipboard.writeText(texto);
        return true;
    } catch {
        try {
            const area = document.createElement('textarea');
            area.value = texto;
            area.setAttribute('readonly', '');
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.appendChild(area);
            area.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(area);
            return ok;
        } catch {
            return false;
        }
    }
};

export function GuiaAsistidaShalom({ datos, nroOrden, claveOrden, destacado = false, onOrden }: Props) {
    const [abierto, setAbierto] = useState(destacado);
    const [copiado, setCopiado] = useState<string | null>(null);
    const [pegado, setPegado] = useState('');
    const [aviso, setAviso] = useState('');

    const campos = camposGuiaAsistida(datos);
    const faltan = faltanParaGuiaAsistida(datos);
    const errores = nroOrden || claveOrden ? erroresOrdenShalom(nroOrden, claveOrden) : [];
    const lista = Boolean(nroOrden) && errores.length === 0;

    const alCopiar = async (id: string, valor: string) => {
        const ok = await copiar(valor);
        setCopiado(ok ? id : null);
        if (!ok) setAviso('No se pudo copiar: selecciona el dato y cópialo a mano.');
        else setAviso('');
    };

    const alPegar = (texto: string) => {
        setPegado(texto);
        const leido = leerOrdenShalom(texto);
        if (!leido.nroOrden) {
            setAviso(texto.trim() ? 'No encontré un N° de orden en lo que pegaste. Escríbelo en las casillas de abajo.' : '');
            return;
        }
        setAviso(leido.claveOrden ? '' : 'Tomé el N° de orden. Falta el código de 4 letras o números: escríbelo en su casilla.');
        onOrden({ nroOrden: leido.nroOrden, claveOrden: leido.claveOrden || claveOrden });
    };

    if (!abierto) {
        return (
            <button
                type="button"
                onClick={() => setAbierto(true)}
                data-testid="guia-asistida-abrir"
                className="inline-flex h-9 items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition-colors hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-200"
            >
                <Icon icon="solar:clipboard-list-bold" className="text-base text-red-500" />
                Crearla yo en Shalom Pro (datos listos para copiar)
            </button>
        );
    }

    return (
        <div className="space-y-3 rounded-2xl border border-red-200 bg-white p-4 dark:border-red-900/40 dark:bg-slate-900/40" data-testid="guia-asistida">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-sm font-black text-slate-800 dark:text-white">Crear la guía en Shalom Pro</p>
                    <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                        Sirve aunque Shalom no esté respondiendo desde aquí. Regístrala en su web con estos datos y pega lo que te devuelva.
                    </p>
                </div>
                <button type="button" onClick={() => setAbierto(false)} aria-label="Ocultar" className="rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                    <Icon icon="solar:alt-arrow-up-linear" className="text-lg" />
                </button>
            </div>

            {faltan.length > 0 && (
                <p className="flex items-start gap-1.5 text-[11px] font-semibold leading-4 text-amber-700 dark:text-amber-400" data-testid="guia-asistida-faltan">
                    <Icon icon="solar:danger-triangle-bold" className="mt-0.5 shrink-0" />
                    Antes de ir a Shalom completa {faltan.join(', ')} en este despacho.
                </p>
            )}

            <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">1 · Abre Shalom Pro</p>
                <a
                    href={URL_SHALOM_PRO}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex h-9 items-center gap-2 rounded-xl bg-red-500 px-3 text-xs font-black text-white hover:opacity-90"
                >
                    <Icon icon="solar:square-top-down-bold" className="text-base" />
                    Abrir pro.shalom.pe
                </a>
            </div>

            <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">2 · Copia cada dato</p>
                <ul className="mt-1.5 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                    {campos.map((c) => (
                        <li key={c.id} className="flex items-center gap-3 px-3 py-2">
                            <div className="min-w-0 flex-1">
                                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{c.etiqueta}</p>
                                <p className="break-words text-sm font-semibold text-slate-800 dark:text-white" data-testid={`guia-asistida-${c.id}`}>{c.valor}</p>
                                {c.nota && <p className="text-[11px] leading-4 text-slate-500 dark:text-slate-400">{c.nota}</p>}
                            </div>
                            <button
                                type="button"
                                onClick={() => alCopiar(c.id, c.valor)}
                                aria-label={`Copiar ${c.etiqueta.toLowerCase()}`}
                                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition-colors ${copiado === c.id
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-900/20 dark:text-emerald-300'
                                    : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'}`}
                            >
                                <Icon icon={copiado === c.id ? 'solar:check-circle-bold' : 'solar:copy-linear'} className="text-sm" />
                                {copiado === c.id ? 'Copiado' : 'Copiar'}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>

            <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">3 · Pega lo que te dio Shalom</p>
                <textarea
                    value={pegado}
                    onChange={(e) => alPegar(e.target.value)}
                    rows={2}
                    placeholder="Pega el ticket o escribe el N° de orden y el código. Ej: 105916126 WNWM"
                    data-testid="guia-asistida-pegar"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                {aviso && <p className="mt-1 text-[11px] font-semibold leading-4 text-amber-700 dark:text-amber-400" data-testid="guia-asistida-aviso">{aviso}</p>}
                {errores.map((e) => (
                    <p key={e} className="mt-1 text-[11px] font-semibold leading-4 text-amber-700 dark:text-amber-400" data-testid="guia-asistida-error">{e}</p>
                ))}
                {lista && (
                    <p className="mt-1 flex items-start gap-1.5 text-[11px] font-semibold leading-4 text-emerald-700 dark:text-emerald-400" data-testid="guia-asistida-lista">
                        <Icon icon="solar:check-circle-bold" className="mt-0.5 shrink-0" />
                        Orden {nroOrden} con código {claveOrden.toUpperCase()}. Pulsa «Guardar cambios» para que quede en el despacho.
                    </p>
                )}
            </div>
        </div>
    );
}
