import { useState, useEffect, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { Icon } from '@iconify/react';
import apiClient from '@/utils/apiClient';
import { avisoCatalogo, guardarCatalogoLocal, leerCatalogo, leerCatalogoLocal, metaCatalogoLocal, vigenciaCatalogoMs, type MetaCatalogo } from '@/utils/catalogoCourier';

export interface ShalomAgencia {
    terId: string;
    nombre: string;
    departamento: string;
    provincia: string;
    distrito: string;
    ubigeo: string;
    label: string;
    direccion?: string;
    /** Nombre y etiqueta que se mostraban antes: despachos ya guardados los traen. */
    nombreAnterior?: string;
    labelAnterior?: string;
}

interface Props {
    value: string;
    onChange: (value: string) => void;
    /** Se dispara solo al elegir del listado: entrega la agencia con su ter_id. */
    onSelectAgencia?: (agencia: ShalomAgencia) => void;
    invalid?: boolean;
    placeholder?: string;
    className?: string;
}

let _cache: ShalomAgencia[] | null = null;
let _vence = 0;
let _meta: MetaCatalogo | null = null;
let _fetching: Promise<ShalomAgencia[]> | null = null;

const CLAVE_LOCAL = 'SHALOM_AGENCIAS';
// Shalom tarda a veces: con lista guardada el servidor responde en ~8 s; sin
// ella espera a Shalom. El corte general del panel (12 s) quedaba corto.
const TIMEOUT_AGENCIAS_MS = 30_000;

const pedirAgencias = () => apiClient.get<any>('/shalom/agencias', { timeout: TIMEOUT_AGENCIAS_MS });

// Lista vacía o de respaldo no se queda para toda la sesión (catalogoCourier.ts).
// Si el pedido falla se reintenta una vez y, si no, se usa la última lista
// buena guardada en este navegador.
async function fetchAgencias(): Promise<ShalomAgencia[]> {
    if (_cache && Date.now() < _vence) return _cache;
    if (_fetching) return _fetching;
    _fetching = pedirAgencias()
        .catch(() => new Promise((r) => setTimeout(r, 1500)).then(pedirAgencias))
        .then((res) => {
            const { data, meta } = leerCatalogo<ShalomAgencia>(res);
            if (data.length === 0) throw new Error('sin agencias');
            _meta = meta;
            _cache = data;
            _vence = Date.now() + vigenciaCatalogoMs(meta, data.length);
            if (!meta.origen) guardarCatalogoLocal(CLAVE_LOCAL, data);
            return data;
        })
        .catch(() => {
            if (_cache?.length) return _cache;
            const local = leerCatalogoLocal<ShalomAgencia>(CLAVE_LOCAL);
            if (!local) return [];
            _meta = metaCatalogoLocal(local);
            _cache = local.data;
            _vence = Date.now() + vigenciaCatalogoMs(_meta, local.data.length);
            return local.data;
        })
        .finally(() => { _fetching = null; });
    return _fetching;
}

function strip(s: string) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

const inp = 'w-full h-10 px-3 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400/30 focus:border-indigo-400 transition-all placeholder:text-slate-400';
const invalidInp = 'border-red-400 dark:border-red-500 focus:border-red-500 focus:ring-red-400/20';

export function ShalomAgenciaSelect({ value, onChange, onSelectAgencia, invalid, placeholder, className }: Props) {
    const [agencias, setAgencias] = useState<ShalomAgencia[]>([]);
    const [query, setQuery] = useState(value ?? '');
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [dropPos, setDropPos] = useState({ top: 0, left: 0, width: 0 });
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setLoading(true);
        fetchAgencias().then((data) => { setAgencias(data); setLoading(false); });
    }, []);

    useEffect(() => { setQuery(value ?? ''); }, [value]);

    // Recalculate dropdown position when opened
    useEffect(() => {
        if (!open || !inputRef.current) return;
        const rect = inputRef.current.getBoundingClientRect();
        setDropPos({ top: rect.bottom + 4, left: rect.left, width: rect.width });

        const onScroll = () => {
            if (!inputRef.current) return;
            const r = inputRef.current.getBoundingClientRect();
            setDropPos({ top: r.bottom + 4, left: r.left, width: r.width });
        };
        window.addEventListener('scroll', onScroll, true);
        return () => window.removeEventListener('scroll', onScroll, true);
    }, [open]);

    // Close on outside click
    useEffect(() => {
        if (!open) return;
        const handler = (e: MouseEvent) => {
            if (inputRef.current && !inputRef.current.closest('[data-shalom-select]')?.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [open]);

    const results = useCallback(() => {
        if (!query.trim()) return agencias.slice(0, 80);
        const q = strip(query);
        return agencias
            .filter((a) => strip([a.label, a.distrito, a.nombreAnterior, a.direccion].filter(Boolean).join(' ')).includes(q))
            .slice(0, 60);
    }, [query, agencias])();

    const handleSelect = (a: ShalomAgencia) => {
        const display = [a.nombre, a.provincia, a.departamento].filter(Boolean).join(' - ');
        setQuery(display);
        onChange(display);
        onSelectAgencia?.(a);
        setOpen(false);
    };

    const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        const v = e.target.value;
        setQuery(v);
        onChange(v);
        setOpen(true);
    };

    const showDrop = open;

    let dropContent: React.ReactNode;
    if (loading) {
        dropContent = (
            <div className="px-4 py-3 text-xs text-slate-500 flex items-center gap-2">
                <Icon icon="eos-icons:loading" className="animate-spin text-indigo-400" />
                Cargando agencias Shalom...
            </div>
        );
    } else if (agencias.length === 0) {
        dropContent = (
            <div className="px-4 py-3 text-xs text-red-500">
                Shalom no responde ahora y no hay lista guardada. Escribe el nombre de la agencia (por ejemplo "Ilo - Pampa Inalámbrica"): la guía la busca sola cuando Shalom vuelva.
            </div>
        );
    } else if (results.length === 0) {
        dropContent = (
            <div className="px-4 py-3 text-xs text-slate-500">
                No se encontraron agencias para "{query}"
            </div>
        );
    } else {
        dropContent = results.map((a) => (
            <button
                key={a.terId || a.label}
                type="button"
                onMouseDown={() => handleSelect(a)}
                className="w-full text-left px-3 py-2 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors flex flex-col gap-0.5"
            >
                <span className="text-sm font-semibold text-slate-800 dark:text-white">{a.nombre}</span>
                <span className="text-[11px] text-slate-400">{[a.distrito, a.provincia, a.departamento].filter(Boolean).join(' · ')}</span>
                {a.direccion && <span data-testid="agencia-opcion-direccion" className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">{a.direccion}</span>}
            </button>
        ));
    }

    const dropdown = showDrop ? ReactDOM.createPortal(
        <div
            style={{ position: 'fixed', top: dropPos.top, left: dropPos.left, width: dropPos.width, zIndex: 99999 }}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl max-h-56 overflow-y-auto"
            onMouseDown={e => e.preventDefault()}
        >
            {dropContent}
        </div>,
        document.body,
    ) : null;

    const elegida = agencias.find((a) => a.label === value || a.labelAnterior === value);

    return (
        <div data-shalom-select="" className={`relative ${className ?? ''}`}>
            <div className="relative">
                <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={handleInput}
                    onFocus={() => setOpen(true)}
                    onBlur={() => setTimeout(() => setOpen(false), 150)}
                    placeholder={placeholder ?? 'Buscar agencia Shalom...'}
                    className={`${inp} pr-8 ${invalid ? invalidInp : ''}`}
                    autoComplete="off"
                />
                <span className="absolute inset-y-0 right-2.5 flex items-center pointer-events-none">
                    {loading
                        ? <Icon icon="eos-icons:loading" className="text-sm animate-spin text-slate-400" />
                        : <Icon icon="solar:buildings-2-bold-duotone" className="text-sm text-indigo-400" />
                    }
                </span>
            </div>
            {/* El mismo nombre puede repetirse entre locales de un distrito: la dirección confirma cuál es. */}
            {elegida?.direccion && (
                <p data-testid="agencia-elegida-direccion" className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    {elegida.direccion}
                </p>
            )}
            {avisoCatalogo('Shalom', _meta ?? { origen: null, guardadoEn: null, caido: false, mensaje: null }) && (
                <p data-testid="agencias-respaldo" className="mt-1 text-[11px] leading-snug text-amber-600 dark:text-amber-400">
                    {avisoCatalogo('Shalom', _meta!)}
                </p>
            )}
            {dropdown}
        </div>
    );
}
