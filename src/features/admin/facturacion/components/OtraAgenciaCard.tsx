import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { get } from '@/utils/fetch';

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

interface Props {
    agenciaTransporte: string;
    claveEnvio: string;
    onChange: (campo: 'agenciaTransporte' | 'claveEnvio', valor: string) => void;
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
export default function OtraAgenciaCard({ agenciaTransporte, claveEnvio, onChange, error, inputClass, Field, sinClave }: Props) {
    const [sugeridas, setSugeridas] = useState<string[]>(AGENCIAS_COMUNES);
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
                <p className="text-[11px] text-sky-700 dark:text-sky-300 font-semibold flex items-start gap-1.5">
                    <Icon icon="solar:info-circle-bold-duotone" className="text-sm mt-px flex-shrink-0" />
                    El N° de guía va en "N° Orden courier". Sin rastreo automático: cambia el estado a mano y el cliente recibe el aviso con el nombre de la agencia.
                </p>
            </div>
        </div>
    );
}
