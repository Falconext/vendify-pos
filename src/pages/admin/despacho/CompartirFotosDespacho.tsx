/**
 * "Compartir con el cliente": le manda las fotos del paquete antes de salir.
 *
 * Primero por el WhatsApp del negocio (el servidor las manda como imágenes).
 * Si el negocio no tiene su número conectado o el envío falla, se abre wa.me
 * con el mismo mensaje y los enlaces: lo manda quien despacha desde el suyo.
 */
import { useState } from 'react';
import { Icon } from '@iconify/react';
import apiClient from '@/utils/apiClient';
import useAlertStore from '@/zustand/alert';
import { enlaceAlCliente } from './mensajeTrazabilidad';
import { mensajeFotosDespacho, type DatosFotosDespacho } from './mensajeFotosDespacho';

interface Props {
    comprobanteId: number;
    /** Celular del destinatario del envío. */
    celular?: string | null;
    /** Documento, cliente, courier y los enlaces de las fotos. */
    datos: DatosFotosDespacho;
    /** Se mandó por el número del negocio: la ficha se refresca (queda en el historial). */
    onEnviado?: () => void;
}

export function CompartirFotosDespacho({ comprobanteId, celular, datos, onEnviado }: Props) {
    const { alert } = useAlertStore();
    const [enviando, setEnviando] = useState(false);
    // Si el servidor no pudo, queda el enlace a la vista: el navegador puede
    // haber bloqueado la pestaña que se abre sola.
    const [porMiWhatsApp, setPorMiWhatsApp] = useState<string | null>(null);

    const sinFotos = datos.urls.length === 0;
    const sinCelular = String(celular ?? '').replace(/\D/g, '').length < 9;
    const pista = sinFotos
        ? 'Sube al menos una foto para compartirla.'
        : sinCelular
            ? 'Falta el celular del destinatario en el envío.'
            : null;

    const compartir = async () => {
        if (pista || enviando) return;
        setEnviando(true);
        setPorMiWhatsApp(null);
        let enviado = false;
        try {
            const { data } = await apiClient.post<any>(
                `/envio-despacho/comprobante/${comprobanteId}/evidencias/compartir`,
                { etapa: 'DESPACHO' },
            );
            const r = data?.data ?? data;
            enviado = Boolean(r?.enviado);
            if (enviado) {
                const n = Number(r?.fotos ?? 0);
                alert(
                    r?.medio === 'TEXTO'
                        ? 'Se enviaron los enlaces de las fotos al cliente'
                        : `${n === 1 ? 'Foto enviada' : `${n} fotos enviadas`} al cliente por WhatsApp`,
                    'success',
                );
                onEnviado?.();
            }
        } catch {
            // Cae al enlace: que el cliente reciba las fotos importa más que el porqué.
        } finally {
            setEnviando(false);
        }
        if (!enviado) {
            const enlace = enlaceAlCliente(String(celular), mensajeFotosDespacho(datos));
            setPorMiWhatsApp(enlace);
            window.open(enlace, '_blank', 'noopener');
        }
    };

    return (
        <div className="mt-2">
            <button
                type="button"
                onClick={compartir}
                disabled={Boolean(pista) || enviando}
                title={pista ?? 'Le manda al cliente las fotos de cómo sale su pedido'}
                className="w-full h-11 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-sm flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50 disabled:hover:bg-emerald-500 disabled:cursor-not-allowed"
            >
                <Icon
                    icon={enviando ? 'eos-icons:loading' : 'mdi:whatsapp'}
                    className={`text-lg ${enviando ? 'animate-spin' : ''}`}
                />
                {enviando ? 'Enviando…' : 'Compartir con el cliente'}
            </button>
            {pista && (
                <p className="mt-1.5 text-[11px] text-slate-400 text-center">{pista}</p>
            )}
            {porMiWhatsApp && (
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 text-center">
                    No salió por el WhatsApp del negocio.{' '}
                    <a
                        href={porMiWhatsApp}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-emerald-600 dark:text-emerald-400 underline"
                    >
                        Enviarlas desde mi WhatsApp
                    </a>
                </p>
            )}
        </div>
    );
}
