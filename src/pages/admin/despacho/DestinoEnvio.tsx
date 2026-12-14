/**
 * El destino de un envío en una celda: a dónde va, si es a domicilio o recojo
 * en agencia y, a domicilio, distrito/provincia y la referencia para llegar.
 *
 * Compacto a propósito: vive en tablas angostas. La referencia larga se corta
 * y queda completa en el `title`.
 */
import { destinoParaMostrar, type DestinoDeEnvio } from './direccionDomicilio';

export function DestinoEnvio({ envio, sinZona = false, className = '' }: {
    envio: DestinoDeEnvio | null | undefined;
    /** Quien llama ya pinta el distrito (chips del reparto propio). */
    sinZona?: boolean;
    className?: string;
}) {
    const d = destinoParaMostrar(envio);
    const zona = sinZona ? '' : d.zona;
    return (
        <div className={className}>
            <div className="truncate" title={d.principal || undefined}>{d.principal || '—'}</div>
            {d.tipo && (d.principal || zona) && (
                <div className="mt-0.5 flex items-center gap-1 text-[10px] leading-4">
                    <span className={`shrink-0 rounded px-1 font-bold ${d.tipo === 'DOMICILIO'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                        : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300'}`}>
                        {d.tipoCorto}
                    </span>
                    {zona && <span className="truncate text-slate-500 dark:text-slate-400">{zona}</span>}
                </div>
            )}
            {d.referencia && (
                <div className="truncate text-[10px] leading-4 text-slate-500 dark:text-slate-400" title={d.referencia}>
                    Ref.: {d.referencia}
                </div>
            )}
        </div>
    );
}
