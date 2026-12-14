import { Icon } from "@iconify/react";
import { CANALES_VENTA } from "@/utils/canalesVenta";

interface Props {
    value: string | null | undefined;
    onChange: (canal: string | null) => void;
    className?: string;
}

/**
 * "¿De dónde llegó la venta?" — opcional. Tocar el canal elegido lo quita.
 * Sirve para ver en el Dashboard qué canal vende más.
 */
const CanalVentaPicker = ({ value, onChange, className = "" }: Props) => (
    <div data-testid="canal-venta-picker" className={className}>
        <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            <Icon icon="solar:map-arrow-square-bold-duotone" width={13} className="text-violet-500" />
            ¿De dónde llegó la venta? <span className="font-medium normal-case tracking-normal text-gray-400">(opcional)</span>
        </p>
        <div className="flex flex-wrap gap-1.5">
            {CANALES_VENTA.map((c) => {
                const activo = value === c.codigo;
                return (
                    <button
                        key={c.codigo}
                        type="button"
                        data-canal={c.codigo}
                        aria-pressed={activo}
                        onClick={() => onChange(activo ? null : c.codigo)}
                        className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${activo
                            ? 'border-violet-500 bg-violet-600 text-white'
                            : 'border-gray-200 bg-white text-gray-600 hover:border-violet-300 dark:border-white/10 dark:bg-white/5 dark:text-gray-300'}`}
                    >
                        <Icon icon={c.icono} width={13} style={activo ? undefined : { color: c.color }} />
                        {c.nombre}
                    </button>
                );
            })}
        </div>
    </div>
);

export default CanalVentaPicker;
