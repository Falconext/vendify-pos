import { createContext, memo, useContext, useId, useState, type FormEvent } from 'react';
import { Icon } from '@iconify/react';
import type { EstadoCuponCheckout } from '@/features/tiendaCupon/useCuponCheckout';
import { montoLineaCupon } from '@/features/tiendaCupon/cuponTienda';

/**
 * Cupón de descuento en el checkout. Lo provee pages/tienda/Checkout.tsx y lo
 * pintan el resumen del checkout por defecto y los modales de confirmación
 * que usan todas las plantillas (ConfirmOrderModal, ModaConfirmOrderModal),
 * así ninguna plantilla tiene que tocar su CheckoutPage. Fuera del checkout
 * (sin proveedor) no se muestra nada.
 */
export const CuponTiendaContext = createContext<EstadoCuponCheckout | null>(null);

export const useCuponTienda = () => useContext(CuponTiendaContext);

interface SeccionProps {
    /** Color de la tienda para el botón. */
    color?: string;
    /** `resumen`: siempre abierto (columna del checkout). `modal`: plegado tras un enlace. */
    variante?: 'resumen' | 'modal';
}

function CuponTiendaSeccionBase({ color = '#111827', variante = 'modal' }: SeccionProps) {
    const ctx = useCuponTienda();
    const inputId = useId();
    const [abierto, setAbierto] = useState(variante === 'resumen');
    if (!ctx) return null;
    const { codigo, setCodigo, cupon, aplicando, mensaje, aplicar, quitar } = ctx;

    if (cupon) {
        return (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-left" data-testid="cupon-aplicado">
                <div className="flex min-w-0 items-center gap-2">
                    <Icon icon="solar:ticket-sale-bold" className="h-5 w-5 flex-shrink-0 text-emerald-600" />
                    <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-emerald-800">Cupón {cupon.codigo}</p>
                        <p className="text-xs text-emerald-700">{montoLineaCupon(cupon)}</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={quitar}
                    className="flex-shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-100"
                >
                    Quitar
                </button>
            </div>
        );
    }

    if (!abierto) {
        return (
            <div className="mb-4 text-left">
                <button
                    type="button"
                    onClick={() => setAbierto(true)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 underline-offset-2 hover:underline"
                >
                    <Icon icon="solar:ticket-sale-linear" className="h-4 w-4" />
                    ¿Tienes un cupón de descuento?
                </button>
                {mensaje?.tipo === 'error' && <p className="mt-1.5 text-xs font-medium text-red-600" role="alert">{mensaje.texto}</p>}
            </div>
        );
    }

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        if (!aplicando) void aplicar();
    };

    return (
        <form onSubmit={enviar} className="mb-4 text-left" noValidate>
            <label htmlFor={inputId} className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-400">
                Cupón de descuento
            </label>
            <div className="flex gap-2">
                <input
                    id={inputId}
                    type="text"
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                    placeholder="Ingresa tu código"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={40}
                    aria-invalid={mensaje?.tipo === 'error'}
                    className={`min-w-0 flex-1 rounded-xl border bg-gray-50 px-3 py-2.5 text-sm font-semibold uppercase tracking-wide text-gray-900 placeholder:font-normal placeholder:normal-case placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-gray-200 ${mensaje?.tipo === 'error' ? 'border-red-300' : 'border-gray-200'}`}
                />
                <button
                    type="submit"
                    disabled={aplicando || !codigo.trim()}
                    className="flex-shrink-0 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-opacity disabled:opacity-50"
                    style={{ backgroundColor: color }}
                >
                    {aplicando ? <Icon icon="line-md:loading-loop" className="h-5 w-5" /> : 'Aplicar'}
                </button>
            </div>
            {mensaje?.tipo === 'error' && <p className="mt-1.5 text-xs font-medium text-red-600" role="alert">{mensaje.texto}</p>}
        </form>
    );
}

export const CuponTiendaSeccion = memo(CuponTiendaSeccionBase);

/** Línea "Cupón XXXX  −S/ 10.00" para un resumen de totales. */
export function LineaCuponResumen({ className = 'flex justify-between text-sm text-gray-500' }: { className?: string }) {
    const ctx = useCuponTienda();
    if (!ctx?.cupon) return null;
    return (
        <div className={className} data-testid="linea-cupon">
            <span>Cupón {ctx.cupon.codigo}</span>
            <span className="font-bold text-[#16A34A]">{montoLineaCupon(ctx.cupon)}</span>
        </div>
    );
}
