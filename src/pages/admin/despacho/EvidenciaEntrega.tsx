/**
 * D3 — la prueba de que el pedido llegó.
 *
 * El reclamo "no me llegó" se resolvía de palabra: el negocio reenvía y pierde
 * el margen, o discute y pierde al cliente. Acá se sube la foto del paquete
 * entregado, queda con su hora y se puede mandar al cliente en un toque.
 */
import { useRef, useState, type ReactNode } from 'react';
import { Icon } from '@iconify/react';
import moment from 'moment';
import apiClient from '@/utils/apiClient';
import useAlertStore from '@/zustand/alert';
import { useAuthStore } from '@/zustand/auth';
import { prepararFoto } from '@/utils/fotoParaSubir';
import { useEstadoDespachoBloqueado } from '@/utils/estadoDespachoBloqueado';

const ACCENT = 'var(--accent, #7551FF)';

export interface Evidencia {
    id: number;
    url: string;
    tipo?: string | null;
    /** DESPACHO = foto del paquete antes de salir; ENTREGA (o nada) = prueba de entrega. */
    etapa?: string | null;
    nota?: string | null;
    tomadaEn: string;
    usuarioNombre?: string | null;
}

export type EtapaEvidencia = 'DESPACHO' | 'ENTREGA';

interface Props {
    comprobanteId: number;
    evidencias: Evidencia[];
    /** Para ofrecer "marcar entregado" solo cuando todavía no lo está. */
    yaEntregado: boolean;
    onCambio: (evidencias: Evidencia[]) => void;
    /** Avisa que el despacho cambió de estado, para refrescar la ficha. */
    onEntregado?: () => void;
    /**
     * Qué fotos maneja este bloque. `evidencias` y `onCambio` son solo las de
     * esa etapa. DESPACHO son las del paquete antes de salir: se pueden subir
     * en cualquier estado y nunca marcan entregado.
     */
    etapa?: EtapaEvidencia;
    /** Acciones propias del bloque, debajo de las fotos (p. ej. compartirlas). */
    children?: ReactNode;
}

const MAXIMO = 6;

const TIPO_LABEL: Record<string, string> = {
    FOTO_PAQUETE: 'Paquete entregado',
    FOTO_RECEPTOR: 'Quien recibió',
    FIRMA: 'Firma',
    DOCUMENTO: 'Documento',
};

/** Lo que cambia de un bloque al otro: los textos. El comportamiento es uno. */
const TEXTOS: Record<EtapaEvidencia, {
    titulo: string; vacio: string; foto: string; lleno: string; guardada: string; guardadas: string;
}> = {
    ENTREGA: {
        titulo: 'Evidencia de entrega',
        vacio: 'Sin foto de la entrega. Si el cliente reclama que no le llegó, no hay nada que mostrarle.',
        foto: 'Evidencia de entrega',
        lleno: 'Esta entrega ya tiene',
        guardada: 'Evidencia guardada',
        guardadas: 'evidencias guardadas',
    },
    DESPACHO: {
        titulo: 'Fotos antes del despacho',
        vacio: 'Sin fotos del paquete. Tómalas antes de despachar: el cliente ve cómo sale su pedido y quedan como constancia si reclama.',
        foto: 'Foto antes del despacho',
        lleno: 'Este envío ya tiene',
        guardada: 'Foto guardada',
        guardadas: 'fotos guardadas',
    },
};

export function EvidenciaEntrega({
    comprobanteId,
    evidencias,
    yaEntregado,
    onCambio,
    onEntregado,
    etapa = 'ENTREGA',
    children,
}: Props) {
    const { alert } = useAlertStore();
    const rol = useAuthStore((s) => s.auth?.rol);
    const puedeAnular = rol === 'ADMIN_EMPRESA' || rol === 'ADMIN_SISTEMA';
    // Con "No cambia el estado del despacho" sube la foto pero no lo da por entregado.
    const estadoBloqueado = useEstadoDespachoBloqueado();
    const esDespacho = etapa === 'DESPACHO';
    const txt = TEXTOS[etapa];
    // La foto del paquete antes de salir nunca marca entregado: todavía no salió.
    const ofreceMarcar = !esDespacho && !yaEntregado && !estadoBloqueado;

    const inputRef = useRef<HTMLInputElement>(null);
    const [subiendo, setSubiendo] = useState(false);
    const [ampliada, setAmpliada] = useState<Evidencia | null>(null);
    // Marcar entregado al subir solo tiene sentido si todavía no lo está.
    const [marcarEntregado, setMarcarEntregado] = useState(!yaEntregado);

    const quedan = MAXIMO - evidencias.length;

    const elegir = () => inputRef.current?.click();

    const subir = async (archivos: FileList | null) => {
        if (!archivos?.length) return;
        const seleccionados = Array.from(archivos).slice(0, Math.max(0, quedan));
        if (!seleccionados.length) {
            alert(`${txt.lleno} ${MAXIMO} fotos.`, 'warning');
            return;
        }

        setSubiendo(true);
        try {
            // Se convierte y reduce acá: el HEIC del iPhone no lo acepta el
            // servidor, y una foto de 12 MP por datos móviles no sube.
            const listas = await Promise.all(seleccionados.map((f) => prepararFoto(f)));

            const form = new FormData();
            for (const f of listas) form.append('fotos', f);
            if (marcarEntregado && ofreceMarcar) form.append('marcarEntregado', 'true');
            // Sin etapa el servidor la guarda como prueba de entrega, lo de siempre.
            if (esDespacho) form.append('etapa', 'DESPACHO');

            const { data } = await apiClient.post<any>(
                `/envio-despacho/comprobante/${comprobanteId}/evidencias`,
                form,
            );
            const payload = data?.data ?? data;
            // El servidor devuelve las de las dos etapas: acá van solo las de este bloque.
            onCambio(
                ((payload?.evidencias ?? []) as Evidencia[]).filter(
                    (e) => (e.etapa === 'DESPACHO') === esDespacho,
                ),
            );
            if (payload?.despacho) onEntregado?.();
            alert(
                listas.length === 1 ? txt.guardada : `${listas.length} ${txt.guardadas}`,
                'success',
            );
        } catch (e: any) {
            alert(
                e?.response?.data?.message ?? (esDespacho ? 'No se pudo guardar la foto' : 'No se pudo guardar la evidencia'),
                'error',
            );
        } finally {
            setSubiendo(false);
            // Sin esto, volver a elegir la misma foto no dispara el evento.
            if (inputRef.current) inputRef.current.value = '';
        }
    };

    const anular = async (ev: Evidencia) => {
        try {
            await apiClient.delete(`/envio-despacho/evidencias/${ev.id}`);
            onCambio(evidencias.filter((x) => x.id !== ev.id));
            setAmpliada(null);
            alert(esDespacho ? 'Foto anulada' : 'Evidencia anulada', 'success');
        } catch (e: any) {
            alert(e?.response?.data?.message ?? 'No se pudo anular', 'error');
        }
    };

    return (
        <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <Icon
                    icon={esDespacho ? 'solar:box-bold-duotone' : 'solar:camera-bold-duotone'}
                    className="text-sm"
                    style={{ color: ACCENT }}
                />
                {txt.titulo}
                {evidencias.length > 0 && (
                    <span className="text-emerald-600 dark:text-emerald-400">· {evidencias.length}</span>
                )}
            </p>

            {evidencias.length === 0 ? (
                <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 mb-3">
                    <Icon icon="solar:info-circle-bold-duotone" className="text-slate-400 text-lg mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {txt.vacio}
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-3 gap-2 mb-3">
                    {evidencias.map((ev) => (
                        <button
                            key={ev.id}
                            type="button"
                            onClick={() => setAmpliada(ev)}
                            title={`${esDespacho ? txt.foto : TIPO_LABEL[ev.tipo ?? ''] ?? 'Evidencia'} · ${moment(ev.tomadaEn).format('DD/MM HH:mm')}`}
                            className="relative group aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
                        >
                            <img
                                src={ev.url}
                                alt={esDespacho ? txt.foto : TIPO_LABEL[ev.tipo ?? ''] ?? 'Evidencia de entrega'}
                                loading="lazy"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                            <span className="absolute bottom-0 inset-x-0 bg-black/55 text-white text-[9px] font-bold py-0.5 text-center">
                                {moment(ev.tomadaEn).format('DD/MM HH:mm')}
                            </span>
                        </button>
                    ))}
                </div>
            )}

            {quedan > 0 && (
                <>
                    {ofreceMarcar && (
                        <label className="flex items-center gap-2 mb-2 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={marcarEntregado}
                                onChange={(e) => setMarcarEntregado(e.target.checked)}
                                className="w-4 h-4 rounded accent-emerald-500"
                            />
                            <span className="text-xs text-slate-600 dark:text-slate-300">
                                Marcar como <b>entregado</b> y avisar al cliente
                            </span>
                        </label>
                    )}

                    <input
                        ref={inputRef}
                        type="file"
                        accept="image/*"
                        // En el celular abre la cámara directo: el repartidor
                        // registra en la puerta, no al volver al local. Antes
                        // del despacho no se fuerza: la foto puede venir de la
                        // galería (la tomó otro, o llegó por WhatsApp).
                        capture={esDespacho ? undefined : 'environment'}
                        multiple
                        hidden
                        onChange={(e) => subir(e.target.files)}
                    />
                    <button
                        type="button"
                        onClick={elegir}
                        disabled={subiendo}
                        className="w-full h-11 rounded-2xl border-2 border-dashed font-black text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                        style={{ borderColor: ACCENT, color: ACCENT }}
                    >
                        <Icon
                            icon={subiendo ? 'eos-icons:loading' : 'solar:camera-add-bold-duotone'}
                            className={`text-lg ${subiendo ? 'animate-spin' : ''}`}
                        />
                        {subiendo ? 'Subiendo…' : 'Tomar o subir foto'}
                    </button>
                </>
            )}

            {children}

            {ampliada && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/80" onClick={() => setAmpliada(null)} />
                    <div className="relative max-w-md w-full">
                        <img
                            src={ampliada.url}
                            alt={txt.foto}
                            className="w-full rounded-2xl shadow-2xl"
                        />
                        <div className="mt-3 flex items-center gap-2 text-white text-xs">
                            <Icon icon="solar:clock-circle-bold-duotone" className="text-base" />
                            <span className="font-bold">
                                {moment(ampliada.tomadaEn).format('DD/MM/YYYY HH:mm')}
                            </span>
                            {ampliada.usuarioNombre && <span className="opacity-70">· {ampliada.usuarioNombre}</span>}
                            <a
                                href={ampliada.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ml-auto underline font-bold"
                            >
                                Abrir
                            </a>
                            {puedeAnular && (
                                <button
                                    type="button"
                                    onClick={() => anular(ampliada)}
                                    className="text-red-300 font-bold hover:text-red-200"
                                >
                                    Anular
                                </button>
                            )}
                        </div>
                        {ampliada.nota && <p className="mt-1 text-white/70 text-xs italic">{ampliada.nota}</p>}
                    </div>
                </div>
            )}
        </div>
    );
}
