/**
 * "Pago del flete" (PUNTO FERRETERO, 10-12): al registrar el pago final de una
 * venta con envío —o al confirmar el cobro del motorizado— el encargado anota
 * cuánto le pagó al motorizado o a la agencia por ese envío.
 *
 * Se guarda en el despacho (`costoCourier`, el "Pago al courier" de Coordinar
 * envío), nunca en el pago de la venta. De ahí salen el reporte de envíos por
 * repartidor y los gastos de envío de Finanzas. Solo con la característica
 * `tieneGastosEnvio` del plan (desde Corporativo).
 */
import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import apiClient from '@/utils/apiClient';
import { hasPlanFeature } from '@/utils/permissions';

export const FEATURE_GASTOS_ENVIO = 'tieneGastosEnvio';

export const tieneGastosEnvio = (auth: any) => hasPlanFeature(auth, FEATURE_GASTOS_ENVIO);

export const MAXIMO_FLETE = 100000;

/**
 * Lo escrito en el campo: `null` = vacío (no se toca), `NaN` = no sirve,
 * o el monto redondeado a céntimos.
 */
export function leerMontoFlete(texto: string | null | undefined): number | null {
    const t = String(texto ?? '').trim().replace(',', '.');
    if (!t) return null;
    const n = Number(t);
    if (!Number.isFinite(n) || n < 0 || n > MAXIMO_FLETE) return NaN;
    return Math.round(n * 100) / 100;
}

export const errorFlete = (texto: string | null | undefined): string | null =>
    Number.isNaN(leerMontoFlete(texto)) ? 'El pago del flete no es válido.' : null;

/** El monto a guardar, solo si cambió respecto de lo que ya estaba anotado. */
export function fleteCambiado(texto: string, inicial: number | null | undefined): number | null {
    const n = leerMontoFlete(texto);
    if (n === null || Number.isNaN(n)) return null;
    if (inicial != null && Math.abs(Number(inicial) - n) < 0.005) return null;
    return n;
}

const aTexto = (n: number | null | undefined) => (n != null && Number.isFinite(Number(n)) ? Number(n).toFixed(2) : '');

export interface EstadoPagoFlete {
    tieneDespacho: boolean;
    costoCourier?: number | null;
    transportista?: string | null;
    agrupadaEn?: string | null;
}

const dato = (r: any) => r?.data?.data ?? r?.data;

/** El motivo que dio el servidor, o qué hacer si no hubo respuesta. */
export function mensajeFlete(error: any): string {
    const m = error?.response?.data?.message;
    if (Array.isArray(m)) return m.join('. ');
    if (typeof m === 'string' && m) return m;
    return 'anótalo en Coordinar envío → Pago al courier.';
}

export async function consultarPagoFlete(comprobanteId: number): Promise<EstadoPagoFlete> {
    return dato(await apiClient.get(`/envio-despacho/comprobante/${comprobanteId}/pago-flete`));
}

export async function guardarPagoFlete(comprobanteId: number, costoCourier: number) {
    return dato(await apiClient.patch(`/envio-despacho/comprobante/${comprobanteId}/pago-flete`, { costoCourier }));
}

/**
 * Para Registrar pago: averigua si la venta tiene envío y trae lo ya anotado.
 * Sin la característica del plan no llama al servidor y el campo no sale.
 */
export function usePagoFleteDeVenta(comprobanteId: number | null | undefined, activo: boolean) {
    const [estado, setEstado] = useState<EstadoPagoFlete | null>(null);
    const [texto, setTexto] = useState('');

    useEffect(() => {
        let vivo = true;
        setEstado(null);
        setTexto('');
        if (!activo || !comprobanteId) return;
        consultarPagoFlete(comprobanteId)
            .then((e) => {
                if (!vivo || !e) return;
                setEstado(e);
                setTexto(aTexto(e.costoCourier));
            })
            .catch(() => { /* Sin envío visible o sin permiso: el campo no sale. */ });
        return () => { vivo = false; };
    }, [comprobanteId, activo]);

    const visible = Boolean(activo && estado?.tieneDespacho);
    return {
        visible,
        texto,
        setTexto,
        estado,
        error: visible ? errorFlete(texto) : null,
        /** Monto a guardar si cambió; `null` = no tocar. */
        porGuardar: visible ? fleteCambiado(texto, estado?.costoCourier ?? null) : null,
    };
}

const claseCampo = 'w-full h-10 pl-10 pr-3 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400/30 focus:border-indigo-400 transition-all placeholder:text-slate-400';

export function etiquetaDeEnvio(transportista?: string | null): string {
    const t = String(transportista ?? '').toUpperCase();
    if (t === 'PROPIOS') return 'al motorizado';
    if (t.includes('SHALOM')) return 'a Shalom';
    if (t.includes('OLVA')) return 'a Olva';
    return 'al motorizado o a la agencia';
}

/** El campo "Pago del flete (S/)", con la ayuda de qué es. */
export function CampoPagoFlete({
    texto, onChange, transportista, agrupadaEn, error, claseEtiqueta,
}: {
    texto: string;
    onChange: (v: string) => void;
    transportista?: string | null;
    agrupadaEn?: string | null;
    error?: string | null;
    claseEtiqueta?: string;
}) {
    return (
        <div data-testid="campo-pago-flete">
            <label className={claseEtiqueta ?? 'block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5'}>
                Pago del flete (S/) <span className="normal-case font-medium text-slate-400">(opcional)</span>
            </label>
            <div className="relative">
                <Icon icon="solar:delivery-bold-duotone" className="absolute left-3 top-1/2 -translate-y-1/2 text-indigo-500 text-lg pointer-events-none" />
                <input
                    type="number" inputMode="decimal" step="0.01" min={0} value={texto}
                    onChange={(e) => onChange(e.target.value)} placeholder="0.00"
                    data-testid="input-pago-flete" className={claseCampo}
                />
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Lo que le pagaste {etiquetaDeEnvio(transportista)} por este envío. Sale en Finanzas como gasto de envío. Vacío = no se cambia.
                {agrupadaEn ? ` Es el envío de ${agrupadaEn}: el monto es de todo el paquete.` : ''}
            </p>
            {error && <p className="mt-1 text-[11px] font-semibold text-rose-600" data-testid="error-pago-flete">{error}</p>}
        </div>
    );
}
