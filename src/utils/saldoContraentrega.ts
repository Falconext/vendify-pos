/**
 * ¿El saldo de esta venta lo cobra el courier o el repartidor al entregar?
 *
 * Pedido de PUNTO FERRETERO (03-12): la nota de venta con adelanto y envío
 * contraentrega salía como "CRÉDITO" y el cliente se alarmaba ("yo no te estoy
 * pidiendo crédito"). Por dentro sigue siendo un saldo por cobrar; en lo que ve
 * el cliente se dice "Saldo contraentrega". Mismo criterio que el panel de
 * despacho (envio-despacho.service `cobra` y reparto-propio `aCobrarDe`).
 */
export interface EnvioParaCobro {
    transportista?: string | null;
    montoCOD?: number | string | null;
    tipoVentaReparto?: string | null;
    cobroConfirmadoEn?: string | Date | null;
}

export function esEnvioContraentrega(envio: EnvioParaCobro | null | undefined): boolean {
    if (!envio) return false;
    // El repartidor ya rindió lo cobrado: no queda nada contraentrega.
    if (envio.cobroConfirmadoEn) return false;
    const transportista = String(envio.transportista ?? '').toUpperCase();
    if (Number(envio.montoCOD ?? 0) > 0 || transportista.includes('COD')) return true;
    const tipo = String(envio.tipoVentaReparto ?? '').toUpperCase();
    return tipo === 'CONTRAENTREGA' || tipo === 'CONTRAENTREGA_CAMBIO';
}
