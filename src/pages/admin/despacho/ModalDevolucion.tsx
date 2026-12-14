import { createPortal } from 'react-dom';
import { Icon } from '@iconify/react';

/**
 * Boleta o factura (serie B… / F…): SUNAT no deja anularlas directo, se
 * anulan con nota de crédito. Nota de venta, OT, ticket y el resto sí.
 */
export const esVentaFormal = (referencia: string | null | undefined) => /^[BF][A-Z0-9]{3}-/i.test(String(referencia ?? ''));

export const NOTA_DEVOLUCION = 'El cliente no se quedó el pedido: venta anulada y productos devueltos al stock.';

interface Props {
    referencia: string;
    cliente: string;
    procesando: boolean;
    onSoloDevuelto: () => void;
    onAnular: () => void;
    onCancelar: () => void;
}

/**
 * Al marcar un envío como "Devuelto" (pedido de un negocio, 03-12): si el
 * producto volvió y el cliente no lo compró, se anula la venta ahí mismo y el
 * stock vuelve solo, con la nota en el historial del envío. Para boleta o
 * factura se indica emitir la nota de crédito.
 */
export function ModalDevolucion({ referencia, cliente, procesando, onSoloDevuelto, onAnular, onCancelar }: Props) {
    const formal = esVentaFormal(referencia);
    return createPortal(
        <div className="fixed inset-0 z-[1000000] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" onClick={procesando ? undefined : onCancelar}>
            <div role="dialog" aria-label="Envío devuelto" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-[#111827]" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between bg-red-600 px-5 py-3 text-white">
                    <div className="flex items-center gap-2">
                        <Icon icon="solar:arrow-left-bold-duotone" className="text-xl" />
                        <p className="text-sm font-bold">Envío devuelto · {referencia}</p>
                    </div>
                    <button type="button" onClick={onCancelar} disabled={procesando} aria-label="Cerrar" className="rounded-lg p-1 hover:bg-white/15">
                        <Icon icon="mdi:close" className="text-lg" />
                    </button>
                </div>

                <div className="space-y-3 p-5 text-sm text-slate-700 dark:text-slate-300">
                    <p>
                        {cliente ? <><strong>{cliente}</strong> no recibió el pedido</> : 'El pedido no se entregó'} y regresó. ¿Qué pasa con la venta?
                    </p>
                    {formal ? (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-300">
                            Es una boleta o factura: SUNAT no permite anularla directo. Para que los productos vuelvan al stock, emite la
                            nota de crédito de anulación desde <strong>Comprobantes → Generar NC (Anular)</strong>.
                        </div>
                    ) : (
                        <ul className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600 dark:bg-slate-800/50 dark:text-slate-400">
                            <li>• <strong>Anular la venta</strong>: los productos vuelven al stock y la venta deja de contar en tus ventas. El envío y la venta quedan guardados como devuelto y anulada.</li>
                            <li>• Si el cliente ya te había pagado, ese cobro se quita del registro: la devolución del dinero la haces aparte.</li>
                            <li>• Si solo regresó una parte o vas a volver a enviarlo, elige <strong>Solo marcar devuelto</strong> y ajusta el stock en Kardex.</li>
                        </ul>
                    )}
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 px-5 py-4 sm:flex-row sm:justify-end dark:border-slate-800">
                    <button
                        type="button"
                        onClick={onSoloDevuelto}
                        disabled={procesando}
                        className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                        Solo marcar devuelto
                    </button>
                    {!formal && (
                        <button
                            type="button"
                            onClick={onAnular}
                            disabled={procesando}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                            <Icon icon={procesando ? 'svg-spinners:180-ring' : 'solar:box-bold-duotone'} className="text-base" />
                            Anular la venta y devolver al stock
                        </button>
                    )}
                </div>
            </div>
        </div>,
        document.body,
    );
}
