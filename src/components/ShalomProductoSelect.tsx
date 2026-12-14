import { useEffect, useState } from 'react';
import { shalomService, type LimitesRuta, type ShalomProducto, type ShalomTarifa } from '@/services/shalom.service';

const inp = 'w-full h-10 px-3 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400/30 focus:border-indigo-400 transition-all';

const soles = (n: number) => `S/ ${n.toFixed(2)}`;

const ORDEN_TAMANOS = ['SOBRE', 'XXS', 'XS', 'S', 'M', 'L', 'OTRA'];
/** ¿La agencia de destino recibe ese tamaño? (sin límite informado, sí). */
export const agenciaRecibe = (maxPackage: string | null | undefined, key: string | undefined) => {
    if (!maxPackage || !key) return true;
    const max = ORDEN_TAMANOS.indexOf(String(maxPackage).toUpperCase());
    const pedido = ORDEN_TAMANOS.indexOf(String(key).toUpperCase());
    return max < 0 || pedido < 0 || pedido <= max;
};

/**
 * Tamaño del paquete que se registra en Shalom (SOBRE, XXS, XS, S, M, L): lista
 * fija universal (ya no depende del catálogo de la cuenta, que cuando fallaba
 * dejaba el selector vacío y todo salía XS). Si se conoce la agencia de destino
 * se cotiza la ruta y cada tamaño muestra cuánto pagará el cliente al recoger.
 */
export function ShalomProductoSelect({ value, onChange, destinoId, onTarifa, onProductos, disabled, medidas }: {
    value?: number | string | null;
    onChange: (id: number | undefined) => void;
    /** ter_id de la agencia de destino: con él se muestran los precios. */
    destinoId?: string | number | null;
    /** Devuelve la tarifa cotizada (para el resumen del despacho). */
    onTarifa?: (t: ShalomTarifa | null) => void;
    /** La lista de tamaños, para quien necesite el nombre del elegido. */
    onProductos?: (p: ShalomProducto[]) => void;
    /** Tamaño ya guardado que este usuario no puede cambiar. */
    disabled?: boolean;
    /** Peso y medidas del envío: para cotizar "Otra medida". */
    medidas?: { pesoKg?: number; largoCm?: number; anchoCm?: number; altoCm?: number };
}) {
    // Hasta qué recibe la agencia de destino (Shalom/Mathyu): sin gastar consultas.
    const [limites, setLimites] = useState<LimitesRuta | null>(null);
    const [cotizacionOtra, setCotizacionOtra] = useState<{ precio: number | null; error?: string; cargando?: boolean } | null>(null);
    useEffect(() => {
        let vivo = true;
        setLimites(null);
        setCotizacionOtra(null);
        if (!destinoId) return;
        shalomService.limitesRuta(destinoId).then(l => { if (vivo) setLimites(l); }).catch(() => { if (vivo) setLimites(null); });
        return () => { vivo = false; };
    }, [destinoId]);
    const [productos, setProductos] = useState<ShalomProducto[]>([]);
    const [cargando, setCargando] = useState(true);
    const [tarifa, setTarifa] = useState<ShalomTarifa | null>(null);
    const [cotizando, setCotizando] = useState(false);

    useEffect(() => {
        let vivo = true;
        shalomService.productos()
            .then(p => { if (vivo) { setProductos(p); onProductos?.(p); } })
            .catch(() => { if (vivo) setProductos([]); })
            .finally(() => { if (vivo) setCargando(false); });
        return () => { vivo = false; };
    }, []);

    useEffect(() => {
        let vivo = true;
        if (!destinoId) { setTarifa(null); onTarifa?.(null); return; }
        setCotizando(true);
        // Un reintento: la primera cotización de una ruta puede fallar por tiempo.
        shalomService.tarifa(destinoId)
            .catch(() => new Promise(r => setTimeout(r, 1500)).then(() => shalomService.tarifa(destinoId)))
            .then(t => { if (vivo) { setTarifa(t); onTarifa?.(t); } })
            .catch(() => { if (vivo) { setTarifa(null); onTarifa?.(null); } })
            .finally(() => { if (vivo) setCotizando(false); });
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [destinoId]);

    const precioDe = (id: number) => tarifa?.tamanos.find(t => t.id === id)?.precio ?? null;
    const porDefecto = productos.find(p => p.porDefecto);
    const seleccionado = value != null && value !== '' ? Number(value) : null;
    const precioSel = seleccionado != null ? precioDe(seleccionado) : (porDefecto ? precioDe(porDefecto.id) : null);

    return (
        <div>
            <select
                value={seleccionado != null ? String(seleccionado) : ''}
                disabled={cargando || disabled}
                onChange={e => onChange(e.target.value ? Number(e.target.value) : undefined)}
                className={inp}
                data-testid="shalom-tamano"
            >
                <option value="">
                    {cargando ? 'Cargando tamaños…' : `Usar el predeterminado${porDefecto ? ` (${porDefecto.key})` : ''}`}
                </option>
                {productos.map(p => {
                    const precio = precioDe(p.id);
                    const recibe = agenciaRecibe(limites?.destino?.limiteRecibe?.maxPackage, p.key);
                    return (
                        <option key={p.id} value={p.id} disabled={!recibe}>
                            {p.nombre}{precio != null ? ` · ${soles(precio)}` : ''}{recibe ? '' : ' · esta agencia no lo recibe'}
                        </option>
                    );
                })}
            </select>
            {limites?.destino?.limiteRecibe?.label && (
                <p className="mt-1 text-[11px] leading-4 font-semibold text-amber-700 dark:text-amber-300" data-testid="shalom-limite-agencia">
                    La agencia {limites.destino.nombre} recibe: {limites.destino.limiteRecibe.label}.
                </p>
            )}
            {productos.find(p => p.id === seleccionado)?.key === 'OTRA' && (
                <div className="mt-2 rounded-lg border border-indigo-200 dark:border-indigo-800/50 bg-indigo-50/60 dark:bg-indigo-950/20 px-2.5 py-2 text-[11px] leading-4 text-indigo-800 dark:text-indigo-200" data-testid="shalom-otra-medida">
                    <p>Otra medida: Shalom cobra por peso y medidas. Completa peso, largo, ancho y alto abajo.</p>
                    {destinoId && (
                        <div className="mt-1.5 flex items-center gap-2">
                            <button
                                type="button"
                                disabled={cotizacionOtra?.cargando || !(Number(medidas?.pesoKg) > 0 && Number(medidas?.largoCm) > 0 && Number(medidas?.anchoCm) > 0 && Number(medidas?.altoCm) > 0)}
                                onClick={async () => {
                                    setCotizacionOtra({ precio: null, cargando: true });
                                    try {
                                        const q = await shalomService.cotizarOtraMedida({ destinoId: destinoId!, pesoKg: Number(medidas?.pesoKg), largoCm: Number(medidas?.largoCm), anchoCm: Number(medidas?.anchoCm), altoCm: Number(medidas?.altoCm) });
                                        setCotizacionOtra({ precio: q?.precio ?? null });
                                    } catch (e: any) {
                                        setCotizacionOtra({ precio: null, error: e?.response?.data?.message || 'No se pudo cotizar.' });
                                    }
                                }}
                                className="rounded-md bg-indigo-600 px-2 py-1 font-semibold text-white disabled:opacity-50"
                                data-testid="shalom-cotizar-otra"
                            >
                                {cotizacionOtra?.cargando ? 'Cotizando…' : 'Cotizar flete'}
                            </button>
                            {cotizacionOtra && !cotizacionOtra.cargando && (
                                <span data-testid="shalom-cotizacion-otra">
                                    {cotizacionOtra.error ? cotizacionOtra.error : cotizacionOtra.precio != null ? <>Flete: <b>{soles(cotizacionOtra.precio)}</b> por bulto</> : 'Shalom no devolvió precio.'}
                                </span>
                            )}
                        </div>
                    )}
                </div>
            )}
            <p className="mt-1 text-[11px] leading-4 text-slate-500 dark:text-slate-400" data-testid="shalom-tamano-ayuda">
                {!destinoId
                    ? 'Elige la agencia de destino para ver cuánto cuesta cada tamaño en esa ruta.'
                    : cotizando
                        ? 'Cotizando la ruta en Shalom…'
                        : tarifa
                            ? <>Flete para esta ruta{precioSel != null ? <>: <b>{soles(precioSel)}</b></> : ''}{tarifa.leadTime ? ` · llega en ~${tarifa.leadTime}` : ''}. Lo paga el cliente al recoger, según tu acuerdo con Shalom.</>
                            : 'No se pudo cotizar la ruta; la guía igual se genera con el tamaño elegido.'}
            </p>
        </div>
    );
}
