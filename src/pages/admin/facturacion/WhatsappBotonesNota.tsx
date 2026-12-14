import { Icon } from '@iconify/react';
import { DRAWER_BTN } from '@/components/DrawerHearth';
import { celularParaWhatsapp, linkWhatsappNota, llenarMensajeNota, plantillaMensajeNota, type TipoMensajeNota } from '@/utils/mensajesNota';

/**
 * Botones de WhatsApp en la nota (opción `whatsappBotonesNota`): pedir una
 * reseña y avisar al cliente que su pedido se recibió o se envió. Abren el
 * WhatsApp del celular de la venta con el texto armado; no envían nada solos.
 */
const BOTONES: { tipo: TipoMensajeNota; texto: string; icono: string }[] = [
    { tipo: 'resena', texto: 'Pedir reseña', icono: 'solar:star-linear' },
    { tipo: 'recibido', texto: 'Pedido recibido', icono: 'solar:box-linear' },
    { tipo: 'enviado', texto: 'Pedido enviado', icono: 'solar:delivery-linear' },
];

export default function WhatsappBotonesNota({ empresa, celular, cliente, documento, total }: {
    empresa: any;
    celular: string | null | undefined;
    cliente: string;
    documento: string;
    total: string;
}) {
    const urlResena = String(empresa?.urlResenaNegocio ?? '').trim();
    const negocio = String(empresa?.nombreComercial || empresa?.razonSocial || '').trim();
    const tieneCelular = Boolean(celularParaWhatsapp(celular));

    const abrir = (tipo: TipoMensajeNota) => {
        const texto = llenarMensajeNota(plantillaMensajeNota(empresa, tipo), { cliente, documento, total, negocio, resena: urlResena });
        const link = linkWhatsappNota(celular, texto);
        if (link) window.open(link, '_blank');
    };

    return (
        <div className="mt-3" data-testid="wsp-botones-nota">
            <div className="flex flex-wrap gap-2">
                {BOTONES.map((b) => {
                    const sinResena = b.tipo === 'resena' && !urlResena;
                    return (
                        <button
                            key={b.tipo}
                            type="button"
                            data-testid={`wsp-${b.tipo}`}
                            disabled={!tieneCelular || sinResena}
                            title={sinResena ? 'Agrega el enlace de reseñas en Perfil › Ventas y cobranza' : undefined}
                            onClick={() => abrir(b.tipo)}
                            className={`${DRAWER_BTN} disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                            <Icon icon={b.icono} width={16} className="text-[#0a8f74]" />
                            {b.texto}
                        </button>
                    );
                })}
            </div>
            {!tieneCelular && <p className="mt-1.5 text-[12px] text-[#6b645c] dark:text-slate-400">El cliente no tiene un celular válido en la venta.</p>}
            {tieneCelular && !urlResena && <p className="mt-1.5 text-[12px] text-[#6b645c] dark:text-slate-400">Para pedir reseñas, agrega tu enlace en Perfil › Ventas y cobranza.</p>}
        </div>
    );
}
