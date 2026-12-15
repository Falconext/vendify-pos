/**
 * Diálogos del reparto propio de "Mis entregas" (motorizado con usuario).
 * Solo dibujan y validan: quien los abre decide a qué endpoint va.
 *
 * En el celular salen pegados abajo, donde llega el pulgar.
 */
import { CampoPagoFlete, errorFlete, fleteCambiado } from '@/utils/pagoFlete';
import { useState, type ReactNode } from 'react';
import { Icon } from '@iconify/react';
import {
    MEDIOS_COBRO, MOTIVOS_NO_ENTREGA, errorCobro, errorNoEntregado, pideNroOperacion,
} from './repartoModelo';

export function DialogoReparto({ titulo, onCerrar, children, testId }: {
    titulo: string; onCerrar: () => void; children: ReactNode; testId?: string;
}) {
    return (
        <div className="fixed inset-0 z-[99999] flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
             role="dialog" aria-modal="true" aria-label={titulo} data-testid={testId}>
            <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-800 sm:rounded-3xl">
                <div className="mb-4 flex items-start justify-between gap-3">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">{titulo}</h3>
                    <button type="button" onClick={onCerrar} aria-label="Cerrar" data-testid="dialogo-cerrar"
                            className="-mr-1 -mt-1 rounded-full p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700">
                        <Icon icon="solar:close-circle-bold" width={24} />
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}

const claseCampo = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-3 text-base text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 dark:border-slate-600 dark:bg-slate-900 dark:text-white';
const claseBotonPrincipal = 'flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-base font-bold text-white disabled:opacity-60';
const claseBotonSecundario = 'w-full rounded-2xl py-3 text-sm font-bold text-gray-600 dark:text-gray-300';

/** Confirmación antes de un toque que no se puede deshacer. */
export function DialogoConfirmar({ titulo, mensaje, textoConfirmar, clase = 'bg-emerald-600', guardando, onConfirmar, onCerrar, children }: {
    titulo: string; mensaje?: string; textoConfirmar: string; clase?: string; guardando?: boolean;
    onConfirmar: () => void; onCerrar: () => void; children?: ReactNode;
}) {
    return (
        <DialogoReparto titulo={titulo} onCerrar={onCerrar} testId="dialogo-confirmar">
            {mensaje && <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">{mensaje}</p>}
            {children}
            <button type="button" onClick={onConfirmar} disabled={guardando} data-testid="confirmar-si"
                    className={`${claseBotonPrincipal} ${clase}`}>
                {guardando && <Icon icon="svg-spinners:180-ring-with-bg" width={20} />}
                {textoConfirmar}
            </button>
            <button type="button" onClick={onCerrar} disabled={guardando} data-testid="confirmar-no" className={claseBotonSecundario}>
                Cancelar
            </button>
        </DialogoReparto>
    );
}

/** "No se pudo entregar": motivo de una lista y nota (obligatoria con "Otro"). */
export function DialogoNoEntregado({ guardando, onGuardar, onCerrar, errorExterno }: {
    guardando?: boolean; onGuardar: (motivo: string, nota: string) => void; onCerrar: () => void;
    /** Error del servidor, para mostrarlo dentro del diálogo (queda tapado si va detrás). */
    errorExterno?: string | null;
}) {
    const [motivo, setMotivo] = useState('');
    const [nota, setNota] = useState('');
    const [error, setError] = useState<string | null>(null);

    const enviar = () => {
        const e = errorNoEntregado(motivo, nota);
        setError(e);
        if (!e) onGuardar(motivo, nota.trim());
    };

    return (
        <DialogoReparto titulo="No se pudo entregar" onCerrar={onCerrar} testId="dialogo-no-entregado">
            <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">¿Qué pasó? La tienda lo verá para reprogramar.</p>
            <div className="space-y-2">
                {MOTIVOS_NO_ENTREGA.map((m) => (
                    <button key={m.value} type="button" onClick={() => { setMotivo(m.value); setError(null); }}
                            data-testid={`motivo-${m.value}`} aria-pressed={motivo === m.value}
                            className={`flex w-full items-center justify-between rounded-2xl border-2 px-4 py-3.5 text-left text-base font-semibold ${
                                motivo === m.value
                                    ? 'border-red-500 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300'
                                    : 'border-gray-200 text-gray-700 dark:border-slate-600 dark:text-gray-200'
                            }`}>
                        {m.label}
                        {motivo === m.value && <Icon icon="solar:check-circle-bold" width={22} />}
                    </button>
                ))}
            </div>
            <textarea value={nota} onChange={(e) => { setNota(e.target.value); setError(null); }} rows={2}
                      data-testid="no-entregado-nota"
                      placeholder={motivo === 'OTRO' ? 'Cuenta qué pasó' : 'Nota (opcional)'}
                      className={`${claseCampo} mt-3`} />
            {(error || errorExterno) && <p className="mt-2 text-sm font-semibold text-red-600" data-testid="no-entregado-error">{error || errorExterno}</p>}
            <button type="button" onClick={enviar} disabled={guardando} data-testid="no-entregado-guardar"
                    className={`${claseBotonPrincipal} mt-4 bg-red-600`}>
                {guardando && <Icon icon="svg-spinners:180-ring-with-bg" width={20} />}
                Guardar
            </button>
            <button type="button" onClick={onCerrar} disabled={guardando} className={claseBotonSecundario}>Cancelar</button>
        </DialogoReparto>
    );
}

export interface DatosCobro {
    monto: number;
    medio: string;
    referencia?: string;
    /** Solo el jefe, con Gastos de envío en el plan: lo que se le paga al motorizado. */
    pagoFlete?: number;
}

/**
 * "Registrar cobro": el monto viene con lo que había que cobrar; el N° de
 * operación solo se pide si no fue efectivo. Lo usa también el jefe para
 * confirmar (con `titulo`/`textoGuardar` propios y lo declarado precargado).
 */
export function DialogoCobro({
    aCobrar, inicial, guardando, onGuardar, onCerrar, titulo = 'Registrar cobro', textoGuardar = 'Guardar cobro', children, errorExterno,
    pagoFlete,
}: {
    errorExterno?: string | null;
    /** Con esto sale "Pago del flete (S/)" con lo ya anotado. Sin esto, no sale. */
    pagoFlete?: { inicial: number | null; transportista?: string | null };
    aCobrar: number;
    inicial?: { monto?: number | null; medio?: string | null; referencia?: string | null };
    guardando?: boolean;
    onGuardar: (datos: DatosCobro) => void;
    onCerrar: () => void;
    titulo?: string;
    textoGuardar?: string;
    children?: ReactNode;
}) {
    const montoInicial = Number(inicial?.monto) > 0 ? Number(inicial?.monto) : Number(aCobrar) || 0;
    const [monto, setMonto] = useState(montoInicial > 0 ? montoInicial.toFixed(2) : '');
    const [medio, setMedio] = useState(
        MEDIOS_COBRO.some((m) => m.value === inicial?.medio) ? String(inicial?.medio) : 'EFECTIVO',
    );
    const [referencia, setReferencia] = useState(inicial?.referencia ?? '');
    const [error, setError] = useState<string | null>(null);
    const [flete, setFlete] = useState(
        pagoFlete?.inicial != null ? Number(pagoFlete.inicial).toFixed(2) : '',
    );
    const conOperacion = pideNroOperacion(medio);

    const enviar = () => {
        const e = errorCobro(monto, medio) ?? (pagoFlete ? errorFlete(flete) : null);
        setError(e);
        if (e) return;
        const ref = String(referencia || '').trim();
        const fleteNuevo = pagoFlete ? fleteCambiado(flete, pagoFlete.inicial) : null;
        onGuardar({
            monto: Math.round(Number(monto) * 100) / 100,
            medio,
            ...(conOperacion && ref ? { referencia: ref } : {}),
            ...(fleteNuevo !== null ? { pagoFlete: fleteNuevo } : {}),
        });
    };

    return (
        <DialogoReparto titulo={titulo} onCerrar={onCerrar} testId="dialogo-cobro">
            {children}
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-400">Monto cobrado (S/)</label>
            <input type="number" inputMode="decimal" step="0.01" min="0" value={monto} data-testid="cobro-monto"
                   onChange={(e) => { setMonto(e.target.value); setError(null); }}
                   className={`${claseCampo} text-2xl font-black`} />
            <label className="mb-1 mt-3 block text-xs font-bold uppercase tracking-wide text-gray-400">¿Cómo pagó?</label>
            <div className="grid grid-cols-2 gap-2">
                {MEDIOS_COBRO.map((m) => (
                    <button key={m.value} type="button" onClick={() => { setMedio(m.value); setError(null); }}
                            data-testid={`cobro-medio-${m.value}`} aria-pressed={medio === m.value}
                            className={`rounded-2xl border-2 px-3 py-3 text-sm font-bold ${
                                medio === m.value
                                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300'
                                    : 'border-gray-200 text-gray-700 dark:border-slate-600 dark:text-gray-200'
                            }`}>
                        {m.label}
                    </button>
                ))}
            </div>
            {conOperacion && (
                <>
                    <label className="mb-1 mt-3 block text-xs font-bold uppercase tracking-wide text-gray-400">N° de operación</label>
                    <input type="text" inputMode="numeric" value={referencia} data-testid="cobro-referencia"
                           onChange={(e) => setReferencia(e.target.value)} placeholder="El que sale en el comprobante"
                           className={claseCampo} />
                </>
            )}
            {pagoFlete && (
                <div className="mt-3">
                    <CampoPagoFlete
                        texto={flete}
                        onChange={(v) => { setFlete(v); setError(null); }}
                        transportista={pagoFlete.transportista ?? 'PROPIOS'}
                        claseEtiqueta="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-400"
                    />
                </div>
            )}
            {(error || errorExterno) && <p className="mt-2 text-sm font-semibold text-red-600" data-testid="cobro-error">{error || errorExterno}</p>}
            <button type="button" onClick={enviar} disabled={guardando} data-testid="cobro-guardar"
                    className={`${claseBotonPrincipal} mt-4 bg-blue-600`}>
                {guardando && <Icon icon="svg-spinners:180-ring-with-bg" width={20} />}
                {textoGuardar}
            </button>
            <button type="button" onClick={onCerrar} disabled={guardando} className={claseBotonSecundario}>Cancelar</button>
        </DialogoReparto>
    );
}
