import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import apiClient from '@/utils/apiClient';
import { rastreoPublico } from '@/utils/rastreoPublico';

/**
 * Estado del courier en el despacho (Shalom/Olva caídos, 19-11):
 * - aviso si el intermediario no responde,
 * - "Guía pendiente" con su reintento automático y "Reintentar ahora",
 * - enlace al rastreo público del courier.
 */
export interface GuiaPendienteInfo {
    pendiente: boolean;
    intentos: number;
    proximo: string | null;
    error: string | null;
}

interface Props {
    courier: 'SHALOM' | 'OLVA';
    transportista: string;
    nroOrden?: string | null;
    claveOrden?: string | null;
    pendiente: GuiaPendienteInfo | null;
    onReintentar?: () => void;
    reintentando?: boolean;
}

const NOMBRE = { SHALOM: 'Shalom', OLVA: 'Olva' } as const;
const MAX_INTENTOS = 12;

export function GuiaCourierEstado({ courier, transportista, nroOrden, claveOrden, pendiente, onReintentar, reintentando }: Props) {
    const n = NOMBRE[courier];
    const [caida, setCaida] = useState<{ caido: boolean; desde: string | null } | null>(null);

    useEffect(() => {
        let vivo = true;
        apiClient.get<any>(`/${courier.toLowerCase()}/estado`)
            .then((r) => { if (vivo) setCaida(r.data?.data ?? r.data ?? null); })
            .catch(() => {});
        return () => { vivo = false; };
    }, [courier]);

    const url = rastreoPublico(transportista, nroOrden);
    const desde = caida?.desde ? new Date(caida.desde).toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit' }) : null;
    const proximo = pendiente?.proximo ? new Date(pendiente.proximo).toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit' }) : null;

    if (!caida?.caido && !pendiente?.pendiente && !url) return null;
    return (
        <div className="space-y-2">
            {caida?.caido && (
                <p data-testid="courier-caido" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800 dark:border-amber-900/40 dark:bg-amber-900/15 dark:text-amber-300">
                    <Icon icon="solar:cloud-cross-bold" className="mt-0.5 shrink-0 text-base" />
                    <span>
                        <b>{n} no está respondiendo{desde ? ` desde las ${desde}` : ''}</b> (es un problema de su sistema).
                        Puedes guardar la venta y el despacho igual: la guía se genera sola cuando {n} vuelva, o hazla en la web de {n} y pega el N° de orden.
                    </span>
                </p>
            )}
            {pendiente?.pendiente && (
                <div data-testid="guia-pendiente" className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-800 dark:border-sky-900/40 dark:bg-sky-900/15 dark:text-sky-300">
                    <Icon icon="solar:history-bold" className="shrink-0 text-base" />
                    <span className="flex-1 min-w-[180px]">
                        <b>Guía {n} pendiente</b> · reintento {Math.min(pendiente.intentos, MAX_INTENTOS)}/{MAX_INTENTOS}
                        {proximo ? ` · el próximo a las ${proximo}` : ''}. Te avisamos cuando salga.
                    </span>
                    {onReintentar && (
                        <button type="button" onClick={onReintentar} disabled={reintentando}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sky-600 px-3 font-bold text-white disabled:opacity-50">
                            <Icon icon={reintentando ? 'eos-icons:loading' : 'solar:refresh-bold'} />
                            Reintentar ahora
                        </button>
                    )}
                </div>
            )}
            {url && (
                <a data-testid="rastreo-publico" href={url} target="_blank" rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 underline underline-offset-2 dark:text-indigo-400">
                    <Icon icon="solar:map-arrow-square-bold" />
                    Rastrear en {n}{courier === 'SHALOM' && claveOrden ? ` (N° ${nroOrden} · código ${claveOrden})` : ''}
                </a>
            )}
        </div>
    );
}
