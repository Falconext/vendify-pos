/**
 * El listado (`comprobante/listar?sinAdjuntos=true`) ya no trae el XML, el CDR
 * ni la respuesta completa de SUNAT en cada fila: dice si existen
 * (`tieneXml`, `tieneCdr`) y qué respondió SUNAT (`sunatCode`,
 * `sunatCdrEstado`). Los archivos se bajan por `/comprobante/:id/xml` y `/cdr`.
 *
 * Se sigue leyendo la forma anterior (`sunatXml`, `sunatCdrZip`,
 * `sunatCdrResponse`) para el detalle y para un servidor que aún no se actualizó.
 */
export const tieneXmlSunat = (item: any): boolean => item?.tieneXml ?? !!item?.sunatXml;

export const tieneCdrSunat = (item: any): boolean => item?.tieneCdr ?? !!item?.sunatCdrZip;

/** Código y estado con que respondió SUNAT/PSE; `label` cae al estado del comprobante. */
export function respuestaSunat(invoice: any): { code: string; label: string } {
    const rawEstado = String(invoice?.estadoEnvioSunat ?? '').toUpperCase();
    const qpseCode = String(
        invoice?.qpseCode ??
        invoice?.sunatCode ??
        invoice?.sunatCdrResponse?.code ??
        ''
    );

    const rawResponse = typeof invoice?.sunatCdrResponse === 'string'
        ? (() => {
            try {
                return JSON.parse(invoice.sunatCdrResponse);
            } catch {
                return null;
            }
        })()
        : invoice?.sunatCdrResponse;

    return {
        code: String(rawResponse?.code ?? qpseCode ?? ''),
        label: String(
            rawResponse?.state_label ?? rawResponse?.estado ?? invoice?.sunatCdrEstado ?? rawEstado
        ).toUpperCase(),
    };
}
