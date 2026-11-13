/**
 * Conexiones con SUNAT (Mi Perfil → Configuración). El backend nunca devuelve
 * los secretos: solo `tiene<Campo>`. Por eso un campo secreto vacío significa
 * "conservar el guardado" y NO se manda (mandar "" lo borraba).
 */

export interface DatosSire {
    clientId: string;
    clientSecret: string;
    usuarioSol: string;
    claveSol: string;
}

/** Cuerpo de `PUT /empresa/mia` para el SIRE. */
export function payloadSire(datos: DatosSire): Record<string, string> {
    const secret = datos.clientSecret.trim();
    return {
        sireClientId: datos.clientId.trim(),
        sireUsuarioSol: datos.usuarioSol.trim(),
        ...(secret ? { sireClientSecret: secret } : {}),
        ...(datos.claveSol ? { sireClaveSol: datos.claveSol } : {}),
    };
}

/** Cuerpo de `PUT /empresa/mia` para la Consulta de Validez. */
export function payloadSunatValidez(clientId: string, clientSecret: string): Record<string, string> {
    const secret = clientSecret.trim();
    return {
        sunatClientId: clientId,
        ...(secret ? { sunatClientSecret: secret } : {}),
    };
}

export type ComprobanteDefault = 'MANTENER_ULTIMO' | 'NOTA_DE_VENTA' | 'BOLETA' | 'FACTURA';

export const esRegimenRus = (regimen: unknown): boolean => String(regimen ?? '').toUpperCase() === 'RUS';

/**
 * Lo que de verdad hace el POS con lo guardado: una empresa RUS no emite
 * Factura, así que un "Siempre Factura" que quedó de antes arranca en Boleta.
 */
export function comprobanteDefaultEfectivo(guardado: unknown, regimen: unknown): ComprobanteDefault {
    const valor = String(guardado || 'MANTENER_ULTIMO').toUpperCase() as ComprobanteDefault;
    return valor === 'FACTURA' && esRegimenRus(regimen) ? 'BOLETA' : valor;
}
