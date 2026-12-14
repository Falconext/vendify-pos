/**
 * "Así sale tu pedido": el mensaje con las fotos del paquete ANTES de
 * despacharlo (PUNTO FERRETERO, 28-11).
 *
 * El servidor lo manda por el WhatsApp del negocio; cuando no puede (sin
 * número conectado por QR), el panel abre wa.me con este mismo texto. Es el
 * espejo de `mensaje-fotos-despacho.ts` del backend: el cliente tiene que leer
 * lo mismo salga por donde salga.
 */

export interface DatosFotosDespacho {
    /** Serie-correlativo del documento: "NP01-00000015". */
    documento?: string | null;
    cliente?: string | null;
    transportista?: string | null;
    /** Con OTRA_AGENCIA: el nombre de la empresa de transporte. */
    agenciaTransporte?: string | null;
    urls: string[];
}

const COURIERS: Record<string, string> = {
    OLVA: 'Olva Courier',
    URBANO: 'Urbano Express',
    CRUZ_SUR: 'Cruz del Sur',
};

/** Cómo se le nombra el courier al cliente. `null` = la línea no sale. */
export function courierParaCliente(
    transportista?: string | null,
    agenciaTransporte?: string | null,
): { nombre: string; propio: boolean } | null {
    const t = String(transportista ?? '').trim();
    const clave = t.toUpperCase();
    if (!clave || clave === 'OTRO') return null;
    if (clave === 'PROPIOS') return { nombre: 'nuestro reparto', propio: true };
    if (clave === 'OTRA_AGENCIA') {
        const agencia = String(agenciaTransporte ?? '').replace(/\s+/g, ' ').trim();
        return agencia ? { nombre: agencia, propio: false } : null;
    }
    // Shalom PRO / Shalom COD son planes del negocio: al cliente le basta "Shalom".
    if (clave.includes('SHALOM')) return { nombre: 'Shalom', propio: false };
    return { nombre: COURIERS[clave] ?? t, propio: false };
}

/** "WSP 9…" y "CLIENTES VARIOS" no son nombres: no se saluda con ellos. */
function nombreParaSaludo(cliente?: string | null): string {
    const n = String(cliente ?? '').replace(/\s+/g, ' ').trim();
    if (!n || /^WSP\s/i.test(n) || /^CLIENTES?\s+VARIOS$/i.test(n)) return '';
    return n;
}

export function mensajeFotosDespacho(d: DatosFotosDespacho): string {
    const nombre = nombreParaSaludo(d.cliente);
    const documento = String(d.documento ?? '').trim();
    const lineas = [
        `Hola${nombre ? ` ${nombre}` : ''}, así sale tu pedido${documento ? ` ${documento}` : ''}.`,
    ];
    const courier = courierParaCliente(d.transportista, d.agenciaTransporte);
    if (courier) {
        lineas.push(
            courier.propio
                ? `Te lo llevamos con ${courier.nombre}.`
                : `Lo enviamos por ${courier.nombre}.`,
        );
    }
    const urls = d.urls.filter(Boolean);
    if (urls.length) {
        lineas.push(
            '',
            urls.length === 1
                ? 'Foto de tu pedido antes del despacho:'
                : 'Fotos de tu pedido antes del despacho:',
            ...urls,
        );
    }
    lineas.push('', 'Guárdalas: son la constancia de cómo salió tu paquete.');
    return lineas.join('\n');
}

/** Lo que no dice su etapa es prueba de entrega: todo lo anterior a este cambio. */
export function esFotoDeDespacho(e: { etapa?: string | null }): boolean {
    return String(e.etapa ?? '').toUpperCase() === 'DESPACHO';
}
