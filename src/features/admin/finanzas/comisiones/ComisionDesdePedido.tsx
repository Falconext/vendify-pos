import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { get, put } from '@/utils/fetch';
import useAlertStore from '@/zustand/alert';

/**
 * "Comisión desde el pedido N° del día": los primeros pedidos de cada vendedor
 * en el día no pagan (p. ej. desde el 11; en temporada baja, desde el 6).
 * Vacío = paga desde el primero. Aplica a las ventas que se registren desde
 * que se guarda; las comisiones ya calculadas no cambian.
 */
export default function ComisionDesdePedido() {
    const alertFn = useAlertStore((s) => s.alert);
    const [guardado, setGuardado] = useState<number | null>(null);
    const [valor, setValor] = useState('');
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        get<{ desdePedido: number | null }>('/comisiones/desde-pedido')
            .then((r) => {
                const n = r.data?.desdePedido ?? null;
                setGuardado(n);
                setValor(n ? String(n) : '');
            })
            .catch(() => undefined);
    }, []);

    const cambio = (valor.trim() === '' ? null : Number(valor)) !== guardado;

    const guardar = async () => {
        const n = valor.trim() === '' ? null : Number(valor);
        if (n !== null && (!Number.isInteger(n) || n < 1)) {
            alertFn('Escribe un número de pedido entero (por ejemplo 11) o déjalo vacío', 'warning');
            return;
        }
        setGuardando(true);
        try {
            const r = await put<{ desdePedido: number | null }>('/comisiones/desde-pedido', { desdePedido: n });
            if (!r.success) throw new Error(r.error);
            const final = r.data?.desdePedido ?? null;
            setGuardado(final);
            setValor(final ? String(final) : '');
            alertFn(final ? `Desde hoy la comisión se paga desde el pedido ${final} del día` : 'La comisión se paga desde el primer pedido', 'success');
        } catch (e: any) {
            alertFn(e?.message || 'No se pudo guardar', 'error');
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="flex flex-col gap-3 rounded-2xl border border-gray-100/50 bg-white p-4 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300">
                    <Icon icon="solar:cup-star-bold-duotone" width={22} />
                </span>
                <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 dark:text-white">Meta diaria para ganar comisión</p>
                    <p className="text-xs text-gray-500 dark:text-slate-400">
                        {guardado
                            ? `Cada vendedor cobra comisión desde su pedido ${guardado} del día; los primeros ${guardado - 1} no pagan.`
                            : 'Hoy se paga comisión desde el primer pedido. Pon un número para pedir una meta diaria.'}
                    </p>
                </div>
            </div>
            <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-gray-500 dark:text-slate-400" htmlFor="desde-pedido">Desde el pedido N°</label>
                <input
                    id="desde-pedido"
                    type="number"
                    min={1}
                    placeholder="1"
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    className="h-10 w-20 rounded-xl border border-gray-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                    type="button"
                    onClick={() => void guardar()}
                    disabled={!cambio || guardando}
                    className="h-10 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-40"
                >
                    {guardando ? 'Guardando…' : 'Guardar'}
                </button>
            </div>
        </div>
    );
}
