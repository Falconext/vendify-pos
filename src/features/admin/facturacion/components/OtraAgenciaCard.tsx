import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { get } from '@/utils/fetch';
import { useOpcionVenta } from '@/utils/opcionesVentaEmpresa';
import { agenciasPropias, type AgenciaPropia } from './agenciasPropias';

export const OTRA_AGENCIA = 'OTRA_AGENCIA';

// Las de provincia que más se usan; se suman las que la empresa ya escribió.
const AGENCIAS_COMUNES = [
    'Cavassa Cargo', 'Emtrafesa Cargo', 'Marvisur', 'Flores Cargo', 'Cruz del Sur Cargo',
    'Civa Cargo', 'Oltursa Cargo', 'Movil Bus Cargo', 'Turismo Dias Cargo', 'Tepsa Cargo', 'Urbano Express',
];

let usadasCache: Promise<string[]> | null = null;
const agenciasUsadas = () => {
    usadasCache ??= get<string[]>('envio-despacho/agencias-transporte')
        .then((r: any) => (Array.isArray(r?.data) ? r.data : []))
        .catch(() => {
            usadasCache = null;
            return [];
        });
    return usadasCache;
};

/** Campos que el envío por otra agencia guarda con "Agencias propias" prendida. */
export type CampoOtraAgencia = 'agenciaTransporte' | 'claveEnvio' | 'direccionDestino' | 'distrito' | 'provincia' | 'referencia' | 'costoCourier';

interface Props {
    agenciaTransporte: string;
    claveEnvio: string;
    onChange: (campo: CampoOtraAgencia, valor: string) => void;
    /** El envío completo: con "Agencias propias" se leen dirección, distrito, provincia, referencia y flete. */
    envio?: Record<string, any>;
    error?: string;
    inputClass: string;
    Field: any;
    /** Usuario con "Datos de Shalom protegidos": no ve ni escribe la clave. */
    sinClave?: boolean;
}

/**
 * Envío por una agencia que no es Shalom ni Olva (Cavassa, Emtrafesa…, 26-11).
 * El nombre se guarda en `agenciaTransporte`; la agencia de destino y el N° de
 * guía van en los campos de siempre. Sin rastreo automático.
 */
export default function OtraAgenciaCard({ agenciaTransporte, claveEnvio, onChange, envio, error, inputClass, Field, sinClave }: Props) {
    const [sugeridas, setSugeridas] = useState<string[]>(AGENCIAS_COMUNES);
    // "Agencias propias" (Perfil › Ventas y cobranza, apagada por defecto): las
    // agencias que registró el administrador, con sus datos y su flete.
    const conAgenciasPropias = useOpcionVenta('agenciasPropiasActivo');
    const [propias, setPropias] = useState<AgenciaPropia[]>([]);
    useEffect(() => {
        if (!conAgenciasPropias) return;
        let vigente = true;
        void agenciasPropias().then((lista) => { if (vigente) setPropias(lista); });
        return () => { vigente = false; };
    }, [conAgenciasPropias]);
    const valor = (campo: CampoOtraAgencia) => String(envio?.[campo] ?? '');
    const elegirPropia = (a: AgenciaPropia) => {
        onChange('agenciaTransporte', a.nombre);
        // Solo completa lo que está vacío: lo que ya escribió la vendedora se respeta.
        const sugerido: [CampoOtraAgencia, unknown][] = [
            ['direccionDestino', a.direccion], ['distrito', a.distrito], ['provincia', a.provincia],
            ['referencia', a.referencia], ['costoCourier', Number(a.costoFlete) > 0 ? a.costoFlete : ''],
        ];
        for (const [campo, v] of sugerido) {
            if (!valor(campo).trim() && v !== null && v !== undefined && String(v).trim()) onChange(campo, String(v));
        }
    };
    useEffect(() => {
        let vigente = true;
        void agenciasUsadas().then((usadas) => {
            if (!vigente) return;
            const vistas = new Set(usadas.map((u) => u.toUpperCase()));
            setSugeridas([...usadas, ...AGENCIAS_COMUNES.filter((a) => !vistas.has(a.toUpperCase()))]);
        });
        return () => { vigente = false; };
    }, []);

    return (
        <div className="rounded-2xl border border-sky-200 dark:border-sky-900/50" data-testid="otra-agencia">
            <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-sky-600 to-sky-500 rounded-t-2xl">
                <Icon icon="solar:bus-bold-duotone" className="text-white text-base" />
                <span className="text-white text-xs font-black tracking-wide">Envío por otra agencia</span>
            </div>
            <div className="p-4 bg-sky-50/30 dark:bg-sky-950/10 space-y-3">
                {conAgenciasPropias && propias.length > 0 && (
                    <div className="flex flex-wrap gap-2" data-testid="agencias-propias">
                        {propias.map((a) => (
                            <button
                                key={a.id}
                                type="button"
                                data-testid="agencia-propia-opcion"
                                onClick={() => elegirPropia(a)}
                                className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${agenciaTransporte.trim().toUpperCase() === a.nombre.trim().toUpperCase()
                                    ? 'border-sky-600 bg-sky-600 text-white'
                                    : 'border-sky-200 bg-white text-sky-700 hover:border-sky-400 dark:border-sky-800 dark:bg-slate-800 dark:text-sky-300'}`}
                            >
                                {a.nombre}{Number(a.costoFlete) > 0 ? ` · S/ ${Number(a.costoFlete).toFixed(2)}` : ''}
                            </button>
                        ))}
                    </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                    <Field label="Agencia de transporte" required error={error}>
                        <input
                            type="text"
                            list="agencias-transporte"
                            value={agenciaTransporte}
                            onChange={(e) => onChange('agenciaTransporte', e.target.value)}
                            placeholder="Ej: Cavassa Cargo"
                            maxLength={80}
                            className={inputClass}
                        />
                        <datalist id="agencias-transporte">
                            {sugeridas.map((a) => <option key={a} value={a} />)}
                        </datalist>
                    </Field>
                    {!sinClave && (
                        <Field label="Clave de retiro">
                            <input
                                type="text"
                                value={claveEnvio}
                                onChange={(e) => onChange('claveEnvio', e.target.value.slice(0, 12))}
                                placeholder="Si la agencia da una"
                                className={inputClass.replace(/border-red-\S+/g, '')}
                            />
                        </Field>
                    )}
                </div>
                {conAgenciasPropias && (
                    <div className="grid grid-cols-2 gap-3" data-testid="otra-agencia-datos">
                        <Field label="Dirección de la agencia">
                            <input type="text" data-testid="envio-direccion-agencia" value={valor('direccionDestino')} onChange={(e) => onChange('direccionDestino', e.target.value)} placeholder="Dónde recoge el cliente" maxLength={200} className={inputClass.replace(/border-red-\S+/g, '')} />
                        </Field>
                        <Field label="Distrito">
                            <input type="text" data-testid="envio-distrito" value={valor('distrito')} onChange={(e) => onChange('distrito', e.target.value)} placeholder="Ej: Cercado" maxLength={80} className={inputClass.replace(/border-red-\S+/g, '')} />
                        </Field>
                        <Field label="Provincia">
                            <input type="text" data-testid="envio-provincia" value={valor('provincia')} onChange={(e) => onChange('provincia', e.target.value)} placeholder="Ej: Arequipa" maxLength={80} className={inputClass.replace(/border-red-\S+/g, '')} />
                        </Field>
                        <Field label="Costo del flete (S/)">
                            <input type="number" min={0} step={0.01} data-testid="envio-costo-flete" value={valor('costoCourier')} onChange={(e) => onChange('costoCourier', e.target.value)} placeholder="Lo que cobra la agencia" className={inputClass.replace(/border-red-\S+/g, '')} />
                        </Field>
                        <div className="col-span-2">
                            <Field label="Referencia">
                                <input type="text" data-testid="envio-referencia" value={valor('referencia')} onChange={(e) => onChange('referencia', e.target.value)} placeholder="Ej: frente al mercado" maxLength={200} className={inputClass.replace(/border-red-\S+/g, '')} />
                            </Field>
                        </div>
                    </div>
                )}
                <p className="text-[11px] text-sky-700 dark:text-sky-300 font-semibold flex items-start gap-1.5">
                    <Icon icon="solar:info-circle-bold-duotone" className="text-sm mt-px flex-shrink-0" />
                    El N° de guía va en "N° Orden courier". Sin rastreo automático: cambia el estado a mano y el cliente recibe el aviso con el nombre de la agencia.
                </p>
            </div>
        </div>
    );
}
