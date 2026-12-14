import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import moment from 'moment';
import { get } from '@/utils/fetch';
import { DRAWER_H3 } from '@/components/DrawerHearth';

/**
 * Fotos del paquete que subió el almacén antes de despacharlo (opción
 * `fotosDespachoObligatorias`, pedido de PUNTO FERRETERO 10-12). Solo se miran:
 * la vendedora las ve en su venta sin entrar al panel de despacho.
 */
interface FotoDespacho {
    id: number;
    url: string;
    tomadaEn?: string | null;
    usuarioNombre?: string | null;
}

export function fotosDeRespuesta(resp: any): FotoDespacho[] {
    const d = Array.isArray(resp) ? resp : Array.isArray(resp?.data) ? resp.data : Array.isArray(resp?.data?.data) ? resp.data.data : [];
    return d.filter((f: any) => f && typeof f.url === 'string' && f.url);
}

export default function FotosDespachoNota({ comprobanteId }: { comprobanteId: number }) {
    const [fotos, setFotos] = useState<FotoDespacho[] | null>(null);

    useEffect(() => {
        let vigente = true;
        setFotos(null);
        get<any>(`envio-despacho/comprobante/${comprobanteId}/evidencias?etapa=DESPACHO`)
            .then((resp: any) => {
                if (!vigente) return;
                // Sin despacho el servidor responde 404: no hay nada que mostrar.
                if (resp?.code === 0 || resp?.success === false) { setFotos(null); return; }
                setFotos(fotosDeRespuesta(resp));
            })
            .catch(() => { if (vigente) setFotos(null); });
        return () => { vigente = false; };
    }, [comprobanteId]);

    if (fotos === null) return null;
    return (
        <section data-testid="fotos-despacho-nota">
            <h3 className={DRAWER_H3}>
                <Icon icon="solar:box-bold-duotone" className="inline mr-1 -mt-0.5" />
                Fotos del despacho
            </h3>
            {fotos.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-gray-400">El almacén todavía no sube las fotos del paquete.</p>
            ) : (
                <>
                    <div className="grid grid-cols-3 gap-2">
                        {fotos.map((f) => (
                            <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-xl border border-gray-200 dark:border-slate-700">
                                <img src={f.url} alt="Foto del paquete" loading="lazy" className="h-full w-full object-cover" />
                            </a>
                        ))}
                    </div>
                    <p className="mt-1.5 text-[11px] text-gray-500 dark:text-gray-400">
                        {fotos[fotos.length - 1].usuarioNombre ? `Subidas por ${fotos[fotos.length - 1].usuarioNombre}` : 'Subidas por el almacén'}
                        {fotos[fotos.length - 1].tomadaEn ? ` · ${moment(fotos[fotos.length - 1].tomadaEn).format('DD/MM/YYYY HH:mm')}` : ''}
                    </p>
                </>
            )}
        </section>
    );
}
