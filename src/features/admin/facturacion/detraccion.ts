/**
 * Qué tipos de operación abren la detracción en el POS.
 *
 * El POS nació usando 0112 (bases viejas lo llamaban "detracción"), pero en el
 * catálogo de hoy 0112 dice "Venta interna - Anticipos" y la opción con el
 * nombre correcto es 0401 "Operaciones sujetas a detracción". Quien elegía esa
 * no veía la ventana de detracción. El servidor manda 1001 a SUNAT igual,
 * cualquiera sea el código elegido, siempre que la factura lleve detracción.
 */
export const CODIGOS_DETRACCION = ['0112', '0401', '1001', '1002', '1003', '1004'];

export const esOperacionDetraccion = (codigo?: string | null): boolean =>
    !!codigo && CODIGOS_DETRACCION.includes(codigo);
