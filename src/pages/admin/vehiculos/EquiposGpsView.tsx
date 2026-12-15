import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { get } from '@/utils/fetch';
import useAlertStore from '@/zustand/alert';
import { useAuthStore } from '@/zustand/auth';
import { useDebounce } from '@/hooks/useDebounce';
import InputPro from '@/components/InputPro';
import Select from '@/components/Select';
import Button from '@/components/Button';
import type { IVehiculo } from '@/interfaces/vehiculo';
import {
    COLUMNAS_GPS, COLUMNAS_GPS_DEFAULT, printHojaGps, type ColumnaGps,
} from './hojaGpsPrint';

// Columnas elegidas: comodidad por navegador, no dato del negocio.
const LS_COLUMNAS = 'VEHICULOS_GPS_COLUMNAS';
const LS_IMEI_VISTO = 'VEHICULOS_GPS_IMEI_VISTO';
const leerColumnas = (): ColumnaGps[] => {
    try {
        const guardadas = JSON.parse(localStorage.getItem(LS_COLUMNAS) || 'null');
        const validas = Array.isArray(guardadas)
            ? guardadas.filter((c: string) => COLUMNAS_GPS.some((col) => col.id === c))
            : [];
        // IMEI llegó después (TECSI 15-11): quien ya mostraba "Equipo GPS" lo ve
        // aparecer al lado una sola vez; si después lo quita, se respeta.
        if (validas.includes('gpsEquipo') && !validas.includes('gpsImei') && !localStorage.getItem(LS_IMEI_VISTO)) {
            validas.splice(validas.indexOf('gpsEquipo') + 1, 0, 'gpsImei');
            localStorage.setItem(LS_COLUMNAS, JSON.stringify(validas));
        }
        localStorage.setItem(LS_IMEI_VISTO, '1');
        return validas.length ? validas : COLUMNAS_GPS_DEFAULT;
    } catch { return COLUMNAS_GPS_DEFAULT; }
};

/**
 * Base de datos de equipos GPS: la flota con dónde se ocultó cada equipo y su
 * chip, para elegir placas e imprimir la hoja que se lleva el técnico.
 */
export default function EquiposGpsView({ onEditar, recarga }: { onEditar: (v: IVehiculo) => void; recarga: number }) {
    const { alert } = useAlertStore();
    const auth = useAuthStore((s) => s.auth);
    const [vehiculos, setVehiculos] = useState<IVehiculo[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const debouncedSearch = useDebounce(search, 350);
    const [clienteId, setClienteId] = useState('');
    const [seleccion, setSeleccion] = useState<Set<number>>(new Set());
    const [columnas, setColumnas] = useState<ColumnaGps[]>(leerColumnas);

    const cargar = useCallback(async () => {
        setLoading(true);
        try {
            const resp: any = await get(`vehiculos?limit=1000&search=${encodeURIComponent(debouncedSearch)}`);
            setVehiculos(resp?.data?.data ?? []);
        } catch { alert('Error al cargar vehículos', 'error'); }
        finally { setLoading(false); }
    }, [debouncedSearch]);
    useEffect(() => { cargar(); }, [cargar, recarga]);

    // Los clientes salen de la flota cargada: solo los que tienen vehículos.
    const clienteOpts = useMemo(() => {
        const m = new Map<number, string>();
        vehiculos.forEach((v) => { if (v.cliente) m.set(v.cliente.id, v.cliente.nombre); });
        return [
            { id: '', value: 'Todos los clientes' },
            ...[...m.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([id, nombre]) => ({ id: String(id), value: nombre })),
        ];
    }, [vehiculos]);

    const visibles = useMemo(
        () => (clienteId ? vehiculos.filter((v) => String(v.cliente?.id) === clienteId) : vehiculos),
        [vehiculos, clienteId],
    );

    const todosMarcados = visibles.length > 0 && visibles.every((v) => seleccion.has(v.id));
    const alternarTodos = () => setSeleccion((s) => {
        const n = new Set(s);
        visibles.forEach((v) => (todosMarcados ? n.delete(v.id) : n.add(v.id)));
        return n;
    });
    const alternar = (id: number) => setSeleccion((s) => {
        const n = new Set(s);
        if (n.has(id)) n.delete(id); else n.add(id);
        return n;
    });

    const alternarColumna = (id: ColumnaGps) => setColumnas((cs) => {
        // Se respeta el orden de COLUMNAS_GPS, no el orden en que se marcan.
        const n = cs.includes(id) ? cs.filter((c) => c !== id) : COLUMNAS_GPS.map((c) => c.id).filter((c) => c === id || cs.includes(c));
        try { localStorage.setItem(LS_COLUMNAS, JSON.stringify(n)); } catch { /* noop */ }
        return n;
    });

    // Sin selección se imprime lo que está en pantalla (la flota filtrada).
    const aImprimir = seleccion.size ? vehiculos.filter((v) => seleccion.has(v.id)) : visibles;
    const imprimir = () => {
        if (!columnas.length) { alert('Marca al menos una columna', 'warning'); return; }
        if (!aImprimir.length) { alert('No hay vehículos para imprimir', 'warning'); return; }
        const ok = printHojaGps({ vehiculos: aImprimir, columnas, empresa: (auth as any)?.empresa });
        if (!ok) alert('El navegador bloqueó la ventana. Permite las ventanas emergentes e inténtalo de nuevo.', 'warning');
    };

    const sinGps = vehiculos.filter((v) => !v.gpsUbicacion && !v.gpsSim).length;
    const cols = COLUMNAS_GPS.filter((c) => columnas.includes(c.id));

    return (
        <div>
            {/* Filtros */}
            <div className="flex flex-col gap-3 border-b border-gray-100 p-5 dark:border-slate-800 lg:flex-row lg:items-end">
                <div className="w-full lg:max-w-xs">
                    <InputPro name="searchGps" value={search} onChange={(e) => setSearch(e.target.value)} label="Buscar placa, chip, IMEI o ubicación" isLabel error={null} />
                </div>
                <div className="w-full lg:max-w-xs">
                    <Select
                        name="clienteGps"
                        label="Cliente"
                        options={clienteOpts}
                        value={clienteOpts.find((o) => o.id === clienteId)?.value ?? 'Todos los clientes'}
                        isSearch
                        onChange={(id: any) => setClienteId(String(id ?? ''))}
                        error={null}
                    />
                </div>
                <div className="flex gap-2 lg:ml-auto">
                    {seleccion.size > 0 && (
                        <Button color="gray" outline onClick={() => setSeleccion(new Set())} className="whitespace-nowrap">Quitar selección</Button>
                    )}
                    <Button color="secondary" onClick={imprimir} className="flex items-center gap-2 whitespace-nowrap">
                        <Icon icon="solar:printer-bold" />
                        {seleccion.size ? `Imprimir ${seleccion.size} seleccionado${seleccion.size !== 1 ? 's' : ''}` : `Imprimir ${visibles.length} unidad${visibles.length !== 1 ? 'es' : ''}`}
                    </Button>
                </div>
            </div>

            {/* Columnas de la hoja */}
            <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-5 py-3 dark:border-slate-800">
                <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-gray-400">Columnas a imprimir</span>
                {COLUMNAS_GPS.map((c) => {
                    const on = columnas.includes(c.id);
                    return (
                        <button key={c.id} type="button" onClick={() => alternarColumna(c.id)}
                            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition ${on ? 'border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900' : 'border-gray-200 text-gray-500 hover:border-gray-300 dark:border-slate-700 dark:text-gray-400'}`}>
                            <Icon icon={on ? 'solar:check-circle-bold' : 'solar:add-circle-linear'} className="text-sm" />{c.label}
                        </button>
                    );
                })}
            </div>

            {sinGps > 0 && !loading && (
                <p className="mx-5 mt-4 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                    <Icon icon="solar:info-circle-bold" className="text-sm" />
                    {sinGps} vehículo{sinGps !== 1 ? 's' : ''} sin ubicación ni chip del GPS. Haz clic en la fila para completarlo.
                </p>
            )}

            {/* Tabla: lo mismo que saldrá impreso */}
            <div className="overflow-x-auto p-4">
                {loading ? (
                    <div className="flex justify-center py-16"><Icon icon="eos-icons:loading" className="text-4xl text-gray-300" /></div>
                ) : visibles.length === 0 ? (
                    <div className="py-16 text-center text-sm text-gray-500">No hay vehículos con ese filtro</div>
                ) : (
                    <table className="w-full min-w-[720px] text-left text-sm">
                        <thead>
                            <tr className="border-b border-gray-100 text-[11px] uppercase tracking-wide text-gray-400 dark:border-slate-800">
                                <th className="w-10 px-3 py-2">
                                    <input type="checkbox" aria-label="Seleccionar todos" checked={todosMarcados} onChange={alternarTodos} className="h-4 w-4 cursor-pointer accent-gray-900" />
                                </th>
                                {!columnas.includes('placa') && <th className="px-3 py-2 font-semibold">Placa</th>}
                                <th className="px-3 py-2 font-semibold">Cliente</th>
                                {cols.map((c) => <th key={c.id} className="px-3 py-2 font-semibold">{c.label}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {visibles.map((v) => {
                                const marcado = seleccion.has(v.id);
                                return (
                                    <tr key={v.id} onClick={() => onEditar(v)} title="Editar vehículo"
                                        className={`cursor-pointer border-b border-gray-50 transition hover:bg-gray-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40 ${marcado ? 'bg-gray-50 dark:bg-slate-800/40' : ''}`}>
                                        <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                                            <input type="checkbox" aria-label={`Seleccionar ${v.placa}`} checked={marcado} onChange={() => alternar(v.id)} className="h-4 w-4 cursor-pointer accent-gray-900" />
                                        </td>
                                        {!columnas.includes('placa') && <td className="whitespace-nowrap px-3 py-2.5 font-mono font-bold text-gray-800 dark:text-gray-100">{v.placa}</td>}
                                        <td className="px-3 py-2.5 text-xs text-gray-500 dark:text-gray-400">{v.cliente?.nombre || '—'}</td>
                                        {cols.map((c) => {
                                            const valor = c.valor(v);
                                            return (
                                                <td key={c.id} className={`px-3 py-2.5 ${c.id === 'placa' ? 'whitespace-nowrap font-mono font-bold text-gray-800 dark:text-gray-100' : 'text-gray-700 dark:text-gray-300'}`}>
                                                    {valor || <span className="text-gray-300 dark:text-gray-600">—</span>}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
