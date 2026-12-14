import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import useAlertStore from '@/zustand/alert';
import { ShalomAgenciaSelect } from '@/components/ShalomAgenciaSelect';
import { mensajeErrorShalom, shalomService } from '@/services/shalom.service';

const inp =
    'w-full h-10 px-3 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-red-400/30 focus:border-red-400 transition-all placeholder:text-slate-400';
const lbl = 'block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5';

export const TAMANOS_SHALOM: [string, string][] = [
    ['SOBRE', 'SOBRE (documentos)'], ['XXS', 'PAQUETE XXS (muy pequeño)'], ['XS', 'PAQUETE XS (pequeño)'],
    ['S', 'PAQUETE S'], ['M', 'PAQUETE M'], ['L', 'PAQUETE L (grande)'],
];

/**
 * Agencia de origen y tamaño por defecto para el Excel de carga masiva de
 * Shalom Pro, sin conectar la cuenta. Shalom rechaza el archivo si una fila no
 * trae ORIGEN o MERCADERIA, y antes esos datos solo se guardaban al conectar
 * la cuenta (plan Corporativo). Con la cuenta conectada se editan allá.
 */
export default function ShalomDatosExcel() {
    const alert = useAlertStore((s) => s.alert);
    const [cargando, setCargando] = useState(true);
    const [conectada, setConectada] = useState(false);
    const [guardando, setGuardando] = useState(false);
    const [form, setForm] = useState({ agenciaOrigenId: '', agenciaOrigenNombre: '', tamanoDefault: '' });

    useEffect(() => {
        let vivo = true;
        shalomService
            .getInstancia()
            .then((d) => {
                if (!vivo) return;
                setConectada(Boolean(d?.conectada));
                setForm({
                    agenciaOrigenId: d?.agenciaOrigenId ?? '',
                    agenciaOrigenNombre: d?.agenciaOrigenNombre ?? '',
                    // Sin tamaño guardado el servidor responde XS: se muestra vacío
                    // solo si tampoco hay agencia (nunca se configuró).
                    tamanoDefault: d?.agenciaOrigenId ? d?.tamanoDefault || '' : '',
                });
            })
            .catch(() => {})
            .finally(() => vivo && setCargando(false));
        return () => {
            vivo = false;
        };
    }, []);

    if (cargando || conectada) return null;

    const listo = Boolean(form.agenciaOrigenId && form.tamanoDefault);
    const guardar = async () => {
        if (!form.agenciaOrigenId) return alert('Elige tu agencia de origen de la lista.', 'warning');
        if (!form.tamanoDefault) return alert('Elige el tamaño de paquete por defecto.', 'warning');
        setGuardando(true);
        try {
            await shalomService.actualizarDatosExcel(form);
            alert('Datos del Excel de Shalom Pro guardados', 'success');
        } catch (e) {
            alert(mensajeErrorShalom(e, 'No se pudieron guardar los datos'), 'error');
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700" data-testid="shalom-datos-excel">
            <p className="text-sm font-bold text-gray-900 dark:text-white">Datos para el Excel de Shalom Pro</p>
            <p className="mt-0.5 text-xs leading-5 text-gray-500 dark:text-gray-400">
                Shalom pide en cada fila la agencia desde donde despachas y el tamaño del paquete. Configúralos una vez y el
                Excel de carga masiva saldrá completo.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                    <label className={lbl}>Agencia de origen</label>
                    <ShalomAgenciaSelect
                        value={form.agenciaOrigenNombre}
                        onChange={(v) => setForm((p) => ({ ...p, agenciaOrigenNombre: v, agenciaOrigenId: '' }))}
                        onSelectAgencia={(a) =>
                            setForm((p) => ({
                                ...p,
                                agenciaOrigenId: a.terId,
                                agenciaOrigenNombre: [a.nombre, a.provincia, a.departamento].filter(Boolean).join(' - '),
                            }))
                        }
                        placeholder="Buscar tu agencia Shalom de origen..."
                    />
                </div>
                <div>
                    <label className={lbl} htmlFor="shalom-excel-tamano">Tamaño de paquete por defecto</label>
                    <select
                        id="shalom-excel-tamano"
                        value={form.tamanoDefault}
                        onChange={(e) => setForm((p) => ({ ...p, tamanoDefault: e.target.value }))}
                        className={inp}
                    >
                        <option value="">Elige un tamaño</option>
                        {TAMANOS_SHALOM.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                    </select>
                    <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">Se usa en los envíos que no tienen tamaño propio.</p>
                </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                    type="button"
                    onClick={guardar}
                    disabled={guardando}
                    className="inline-flex items-center gap-2 rounded-xl bg-red-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-600 disabled:opacity-50"
                >
                    <Icon icon={guardando ? 'svg-spinners:180-ring-with-bg' : 'solar:diskette-bold'} width={16} /> Guardar
                </button>
                {!listo && <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">Sin estos datos, Shalom rechaza el Excel.</span>}
            </div>
        </div>
    );
}
