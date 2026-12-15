import { useState } from 'react';
import { Icon } from '@iconify/react';
import { AVISO_ENVIOS_MANUAL, GastosEnvioResumen, PnlResponse, formatCurrency } from '../RentabilidadModel';
import { AYUDA_ENVIOS, filasDeGasto } from './gastosEnvio';

/**
 * "¿En qué se fue el gasto?" (PUNTO FERRETERO, 10-12): los gastos del período
 * por categoría junto a lo pagado por envíos, de mayor a menor, para ver si
 * se va más en fletes, en motorizados o en otra cosa.
 *
 * Los envíos salen de lo anotado como "Pago del flete" / "Pago al courier" y
 * restan en la utilidad (línea "Envíos (flete y motorizados)" del P&L). Si
 * además hay gastos "Envíos" anotados a mano, se avisa: pueden ser los mismos.
 */

export default function GastosEnvioPanel({ pnl, gastosEnvio }: { pnl: PnlResponse; gastosEnvio: GastosEnvioResumen }) {
    const [abierta, setAbierta] = useState<string | null>(null);
    const filas = filasDeGasto(pnl, gastosEnvio);
    const max = Math.max(...filas.map((f) => f.monto), 1);

    return (
        <div className="bg-white dark:bg-[#111827] rounded-3xl p-6 shadow-sm border border-gray-100/50 dark:border-slate-800" data-testid="panel-gastos-envio">
            <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-2xl bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center">
                    <Icon icon="solar:chart-square-bold-duotone" className="text-orange-600 dark:text-orange-400 text-xl" />
                </div>
                <div className="min-w-0">
                    <h3 className="font-bold text-gray-900 dark:text-white text-base">¿En qué se fue el gasto?</h3>
                    <p className="text-xs text-gray-400 dark:text-gray-500">Gastos del periodo y envíos, de mayor a menor</p>
                </div>
            </div>

            <div className="space-y-2.5">
                {filas.map((f) => {
                    const conDetalle = f.esEnvio && (f.detalle?.length ?? 0) > 0;
                    const abiertaEsta = abierta === f.clave;
                    return (
                        <div key={f.clave} data-testid={`gasto-fila-${f.clave}`}>
                            <button
                                type="button"
                                disabled={!conDetalle}
                                onClick={() => setAbierta(abiertaEsta ? null : f.clave)}
                                className="w-full text-left disabled:cursor-default"
                            >
                                <div className="flex items-center justify-between gap-2 text-sm">
                                    <span className="flex items-center gap-2 min-w-0">
                                        <Icon icon={f.icono} className={`shrink-0 text-base ${f.esEnvio ? 'text-orange-500' : 'text-amber-500'}`} />
                                        <span className="truncate font-semibold text-gray-800 dark:text-gray-100">{f.nombre}</span>
                                        {f.esEnvio && (
                                            <span
                                                title={AYUDA_ENVIOS}
                                                data-testid="ayuda-envios"
                                                className="shrink-0 inline-flex items-center gap-0.5 rounded-full bg-orange-100 dark:bg-orange-900/30 px-1.5 py-0.5 text-[10px] font-bold text-orange-700 dark:text-orange-300"
                                            >
                                                Envíos
                                                <Icon icon="solar:info-circle-linear" className="text-xs" />
                                            </span>
                                        )}
                                        {conDetalle && (
                                            <Icon icon={abiertaEsta ? 'solar:alt-arrow-up-linear' : 'solar:alt-arrow-down-linear'} className="shrink-0 text-gray-400 text-xs" />
                                        )}
                                    </span>
                                    <span className="shrink-0 font-bold tabular-nums text-gray-900 dark:text-white">{formatCurrency(f.monto)}</span>
                                </div>
                                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-800">
                                    <div
                                        className={`h-full rounded-full ${f.esEnvio ? 'bg-orange-500' : 'bg-amber-400'}`}
                                        style={{ width: `${(f.monto / max) * 100}%` }}
                                    />
                                </div>
                            </button>
                            {conDetalle && abiertaEsta && (
                                <ul className="mt-2 ml-6 space-y-1" data-testid={`detalle-${f.clave}`}>
                                    {f.detalle!.map((d) => (
                                        <li key={d.nombre} className="flex justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
                                            <span className="truncate">{d.nombre} · {d.envios} envío{d.envios === 1 ? '' : 's'}</span>
                                            <span className="tabular-nums font-semibold text-gray-700 dark:text-gray-200">{formatCurrency(d.monto)}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    );
                })}
            </div>

            <div className="mt-4 pt-3 border-t border-gray-100 dark:border-slate-800 space-y-1.5">
                <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Total en envíos</span>
                    <span className="text-sm font-bold text-gray-900 dark:text-white tabular-nums" data-testid="total-envios">
                        {formatCurrency(gastosEnvio.total)}
                    </span>
                </div>
<p className="text-[11px] text-gray-400 dark:text-gray-500 leading-snug">
                    Ya restan en la utilidad como "Envíos (flete y motorizados)".
                </p>
                {pnl.avisoEnviosManual && (
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300" data-testid="aviso-envios-manual-panel">
                        {AVISO_ENVIOS_MANUAL}
                    </p>
                )}
                {gastosEnvio.enviosSinPago > 0 && (
                    <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400" data-testid="envios-sin-pago">
                        {gastosEnvio.enviosSinPago} envío{gastosEnvio.enviosSinPago === 1 ? '' : 's'} sin pago del flete anotado.
                    </p>
                )}
            </div>
        </div>
    );
}
