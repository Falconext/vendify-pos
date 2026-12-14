/**
 * Campo de placa de la guía: muestra la placa como la exige SUNAT mientras se
 * escribe ("f1p 946" → "F1P946") y avisa si no tiene 6 a 8 letras y números.
 *
 * PROGREMAX (10-12): la guía T003-15 salió con "F1P 946" y SUNAT la rechazó
 * (2567). Es un input propio y no InputPro porque InputPro guarda lo tecleado
 * en su estado local: el espacio se seguía viendo aunque el formulario ya
 * tuviera la placa limpia.
 */
import { useState } from "react";
import { AYUDA_PLACA, MENSAJE_PLACA_INVALIDA, normalizarPlaca, PLACA_VALIDA } from "./placaGuia";

interface Props {
    value?: string | null;
    onChange: (placa: string) => void;
    /** Sin etiqueta (lista de vehículos secundarios) se usa el placeholder. */
    label?: string;
    name?: string;
    placeholder?: string;
    className?: string;
}

const CampoPlaca = ({ value, onChange, label, name, placeholder, className }: Props) => {
    const [tocado, setTocado] = useState(false);
    const placa = normalizarPlaca(value);
    const invalida = tocado && !!placa && !PLACA_VALIDA.test(placa);
    return (
        <div className="relative">
            {label && (
                <label htmlFor={name} className="block text-[12px] font-bold text-[#6b645c] dark:text-slate-400 mb-1.5">
                    {label}
                </label>
            )}
            <input
                id={name}
                name={name}
                autoComplete="off"
                value={placa}
                placeholder={placeholder}
                onChange={(e) => onChange(normalizarPlaca(e.target.value))}
                onBlur={() => setTocado(true)}
                aria-invalid={invalida}
                className={
                    className ||
                    "w-full h-10 rounded-xl border border-[rgba(40,30,20,0.12)] bg-[#fffdfa] px-3 text-sm text-[#1d1915] placeholder:text-[#978f86] font-medium" +
                        " dark:bg-slate-800 dark:border-slate-700 dark:text-white dark:placeholder:text-slate-500" +
                        " outline-none hover:border-[rgba(40,30,20,0.2)] focus:ring-[3px] focus:ring-[rgba(40,30,20,0.07)] focus:border-[rgba(40,30,20,0.32)] dark:hover:border-slate-600 dark:focus:ring-white/10 dark:focus:border-slate-500"
                }
            />
            {invalida ? (
                <p data-placa-error className="text-[#D35130] font-bold text-xs mt-1">{MENSAJE_PLACA_INVALIDA}</p>
            ) : (
                <p data-placa-ayuda className="text-[11px] text-gray-500 dark:text-slate-400 mt-1">{AYUDA_PLACA}</p>
            )}
        </div>
    );
};

export default CampoPlaca;
