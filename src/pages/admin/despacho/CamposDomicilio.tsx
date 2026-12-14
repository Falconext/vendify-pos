/**
 * Los campos propios de una entrega a domicilio: distrito, provincia y
 * referencia. La dirección la pinta cada modal (comparte campo con la agencia).
 *
 * En "recojo en agencia" no se muestran: ahí el destino es la agencia.
 */
import { useState } from 'react';
import { filtrarDistritos } from './repartoPropio';

const inp = "w-full h-10 px-3 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400/30 focus:border-indigo-400 transition-all placeholder:text-slate-400";
const lbl = "block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5";

export interface ValorDomicilio {
    distrito?: string | null;
    distritoUbigeo?: string | null;
    provincia?: string | null;
    departamento?: string | null;
    referencia?: string | null;
}

/** Lo que cambia al elegir un distrito de la lista de ubigeos. */
export const distritoElegido = (u: { codigo: string; distrito: string; provincia?: string; departamento?: string }) => ({
    distrito: u.distrito,
    distritoUbigeo: u.codigo,
    provincia: String(u.provincia ?? '').trim(),
    departamento: String(u.departamento ?? '').trim(),
});

/** Distrito borrado: lo que salió de él se va también. */
export const distritoBorrado = { distrito: '', distritoUbigeo: '', provincia: '', departamento: '' };

export function CamposDomicilio({ valor, onChange, ubigeos, conDistrito = true }: {
    valor: ValorDomicilio;
    onChange: (cambios: ValorDomicilio) => void;
    ubigeos?: any[];
    /** El reparto propio ya tiene su buscador de distrito: ahí no se repite. */
    conDistrito?: boolean;
}) {
    const [query, setQuery] = useState('');
    const [abierto, setAbierto] = useState(false);
    const opciones = filtrarDistritos(ubigeos, query);
    // Con el distrito elegido de la lista, la provincia es la del ubigeo.
    const provinciaAuto = Boolean(String(valor.distritoUbigeo ?? '').trim());
    const departamento = String(valor.departamento ?? '').trim();

    return (
        <div className="space-y-3">
            <div className={`grid grid-cols-1 gap-3 ${conDistrito ? 'sm:grid-cols-2' : ''}`}>
                {conDistrito && (
                    <div>
                        <label className={lbl}>Distrito</label>
                        <div className="relative">
                            <input type="text"
                                value={abierto ? query : (valor.distrito || '')}
                                onFocus={() => { setQuery(valor.distrito || ''); setAbierto(true); }}
                                onChange={e => {
                                    setQuery(e.target.value);
                                    setAbierto(true);
                                    // Escrito a mano (no está en la lista): se guarda el texto, sin ubigeo.
                                    onChange(!e.target.value
                                        ? distritoBorrado
                                        : provinciaAuto
                                            ? { ...distritoBorrado, distrito: e.target.value }
                                            : { distrito: e.target.value, distritoUbigeo: '' });
                                }}
                                onBlur={() => setTimeout(() => setAbierto(false), 150)}
                                placeholder="Escribe el distrito (ej: Ate, Wanchaq)"
                                className={inp} />
                            {abierto && opciones.length > 0 && (
                                <ul className="absolute z-20 mt-1 w-full max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
                                    {opciones.map((u: any) => (
                                        <li key={u.codigo}>
                                            <button type="button"
                                                onMouseDown={e => e.preventDefault()}
                                                onClick={() => { onChange(distritoElegido(u)); setQuery(u.distrito); setAbierto(false); }}
                                                className="w-full px-3 py-2 text-left text-sm hover:bg-indigo-50 dark:hover:bg-slate-700">
                                                <span className="font-semibold text-slate-800 dark:text-white">{u.distrito}</span>
                                                <span className="ml-2 text-[11px] text-slate-400">{u.provincia?.trim()} · {u.departamento}</span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                )}
                <div>
                    <label className={lbl}>Provincia</label>
                    <input type="text"
                        value={valor.provincia || ''}
                        onChange={e => onChange({ provincia: e.target.value })}
                        readOnly={provinciaAuto}
                        title={provinciaAuto ? 'Sale del distrito elegido' : undefined}
                        placeholder="Ej: Lima, Cusco"
                        className={inp + (provinciaAuto ? ' bg-slate-50 text-slate-500 dark:bg-slate-900/60' : '')} />
                    {provinciaAuto && departamento && (
                        <p className="mt-1 text-[11px] text-slate-400">Departamento: {departamento}</p>
                    )}
                </div>
            </div>
            <div>
                <label className={lbl}>Referencia</label>
                <input type="text"
                    value={valor.referencia || ''}
                    onChange={e => onChange({ referencia: e.target.value })}
                    maxLength={300}
                    placeholder="Frente al parque, portón verde…"
                    className={inp} />
            </div>
        </div>
    );
}
