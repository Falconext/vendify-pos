import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { get } from '@/utils/fetch';
import { BRAND } from '@/lib/branding';

/**
 * Aviso de que Shalom u Olva no responden. Aparece solo cuando el courier está
 * caído y el negocio lo usa (backend: couriers/aviso), y se va solo cuando
 * vuelve. La idea es que el empresario se entere por nosotros, con calma y
 * sabiendo qué hacer, y no por una guía que no sale.
 */

type Courier = 'SHALOM' | 'OLVA';
interface CourierCaido { courier: Courier; desde: string | null }

const NOMBRE: Record<Courier, string> = { SHALOM: 'Shalom', OLVA: 'Olva' };
const CADA_MS = 5 * 60_000;
const CLAVE_CERRADO = 'AVISO_COURIERS_CERRADO';

export function tituloAviso(caidos: CourierCaido[]): string {
    const nombres = caidos.map((c) => NOMBRE[c.courier]);
    const quien = nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}` : nombres[0];
    return `${quien} ${nombres.length > 1 ? 'están' : 'está'} con fallas en ${nombres.length > 1 ? 'sus sistemas' : 'su sistema'}`;
}

export default function AvisoCouriers() {
    const [caidos, setCaidos] = useState<CourierCaido[]>([]);
    // Cerrarlo dura la sesión y solo para esa combinación: si se cae otro
    // courier, el aviso vuelve.
    const [cerrado, setCerrado] = useState<string | null>(() => {
        try { return sessionStorage.getItem(CLAVE_CERRADO); } catch { return null; }
    });

    useEffect(() => {
        let vivo = true;
        const revisar = async () => {
            const r = await get<{ caidos: CourierCaido[] }>('couriers/aviso');
            if (vivo && r.success) setCaidos((r as any).data?.caidos ?? []);
        };
        revisar();
        const id = setInterval(revisar, CADA_MS);
        return () => { vivo = false; clearInterval(id); };
    }, []);

    const clave = caidos.map((c) => c.courier).sort().join(',');
    if (!caidos.length || cerrado === clave) return null;

    const cerrar = () => {
        try { sessionStorage.setItem(CLAVE_CERRADO, clave); } catch { /* sin storage: solo se oculta ahora */ }
        setCerrado(clave);
    };

    return (
        <div role="status" className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 shadow-sm dark:border-amber-500/30 dark:bg-amber-950/25">
            <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-amber-100 dark:bg-amber-500/20">
                    <Icon icon="solar:delivery-bold" width={19} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-amber-900 dark:text-amber-300">
                        {tituloAviso(caidos)}
                    </p>
                    <p className="text-xs mt-0.5 leading-relaxed text-amber-800/90 dark:text-amber-400/80">
                        No es un problema de {BRAND.name} y no pierdes nada: puedes seguir vendiendo y registrando tus despachos.
                        Las guías que no salgan quedan pendientes y se generan solas cuando {caidos.length > 1 ? 'vuelvan' : 'vuelva'} (te avisamos).
                        Mientras tanto, el seguimiento automático y los avisos a tus clientes quedan en pausa y se ponen al día solos.
                        Si un envío no puede esperar, haz la guía en la web del courier y pega el N° de orden y la clave en el despacho: el envío sale igual.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={cerrar}
                    aria-label="Cerrar aviso"
                    className="shrink-0 rounded-lg p-1 text-amber-700/70 hover:bg-amber-100 hover:text-amber-900 dark:text-amber-400/70 dark:hover:bg-amber-500/20"
                >
                    <Icon icon="mdi:close" width={18} />
                </button>
            </div>
        </div>
    );
}
