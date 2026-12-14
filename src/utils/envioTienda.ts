/**
 * El negocio puede coordinar el envío aparte (Configuración de la tienda). Con
 * costo cero la tienda decía "Envío: Gratis", y eso le prometía al cliente algo
 * que el negocio no ofrece, también con el recojo elegido por defecto.
 */
export const textoEnvioSinCosto = (
    envioACoordinar?: boolean | null,
    tipoEntrega?: string | null,
    aceptaRecojo?: boolean | null,
) => {
    if (!envioACoordinar) return 'Gratis';
    return tipoEntrega === 'RECOJO' && aceptaRecojo !== false ? 'Recojo en tienda' : 'A coordinar';
};

/**
 * Cambia el beneficio "Envío gratis" que traen de fábrica algunas plantillas.
 * Con `umbral` (envioGratisDesdeSoles real) el monto sale de la configuración:
 * > 0 → "En compras desde S/ X"; 0 → ya no se promete envío gratis. Sin
 * `umbral` (undefined) se deja el texto como estaba.
 */
export const beneficiosSegunEnvio = <T extends { title: string; text: string }>(
    beneficios: T[],
    envioACoordinar?: boolean | null,
    umbral?: number | null,
): T[] => {
    const esEnvioGratis = (b: T) => /env[ií]o gratis/i.test(b.title);
    if (envioACoordinar) {
        return beneficios.map((b) => (esEnvioGratis(b) ? { ...b, title: 'Envío a coordinar', text: 'Lo acordamos contigo' } : b));
    }
    if (umbral === undefined || umbral === null) return beneficios;
    return beneficios.map((b) => {
        if (!esEnvioGratis(b)) return b;
        return umbral > 0
            ? { ...b, text: `En compras desde S/ ${Number(umbral).toLocaleString('es-PE', { maximumFractionDigits: 2 })}` }
            : { ...b, title: 'Envío a domicilio', text: 'El costo se calcula al pagar' };
    });
};

/** Línea de anuncio con el envío gratis REAL, o null si no hay umbral. */
export const anuncioEnvioGratis = (umbral: number, envioACoordinar?: boolean | null): string | null =>
    !envioACoordinar && umbral > 0
        ? `Envío gratis en compras desde S/ ${Number(umbral).toLocaleString('es-PE', { maximumFractionDigits: 2 })}`
        : null;
