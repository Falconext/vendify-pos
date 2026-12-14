/**
 * ¿Esta Orden de Trabajo (o Nota de pedido) puede convertirse en Nota de venta?
 *
 * Vive fuera del JSX porque la versión anterior costó un cliente entero sin
 * que nadie lo notara. La condición incluía `saldo <= 0` —solo órdenes ya
 * cobradas— y LINNA MODA cobra CONTRAENTREGA: sus dos órdenes estaban en
 * PAGO_PARCIAL, así que el botón no aparecía nunca. Lo reportaron como "aún
 * no se pudo habilitar la opción", porque desde su lado la función no
 * existía.
 *
 * Una orden con saldo SÍ se convierte: el saldo viaja a la nota como cuenta
 * por cobrar y se cobra al entregar, que es justo lo que pide el
 * contraentrega. La nota tiene que existir ANTES de la entrega porque es con
 * ella que se programa el envío.
 */
export interface OrdenConvertible {
  tipoDoc?: unknown;
  convertidoA?: unknown;
  estadoEnvioSunat?: unknown;
}

/**
 * También la Nota de pedido (PUNTO FERRETERO, 27-11): el asesor levanta el
 * pedido sin tocar el inventario y administración lo convierte en Nota de
 * venta, que es donde baja el stock.
 */
const ORIGENES = ['OT', 'NP'];

/** Lo que hace falta saber de quien mira el menú. */
export interface QuienConvierte {
  rol?: unknown;
  soloNotasPedido?: unknown;
}

/**
 * El asesor de "Solo notas de pedido" no emite notas de venta: el servidor se
 * lo rechaza, así que la opción ni se le muestra.
 */
export const soloEmiteNotasDePedido = (usuario?: QuienConvierte | null): boolean =>
  String(usuario?.rol ?? '').toUpperCase() === 'USUARIO_EMPRESA' && Boolean(usuario?.soloNotasPedido);

export const puedeHacerNotaDeVenta = (
  item: OrdenConvertible | null | undefined,
  estadoEnvioSunat?: unknown,
  usuario?: QuienConvierte | null,
): boolean => {
  if (!item) return false;
  if (!ORIGENES.includes(String(item.tipoDoc))) return false;
  if (soloEmiteNotasDePedido(usuario)) return false;
  // Una orden anulada sería una venta por un trabajo dado de baja.
  const estado = estadoEnvioSunat ?? item.estadoEnvioSunat;
  if (estado === 'ANULADO') return false;
  // Ya convertida: una segunda nota duplicaría la venta, el stock y la
  // comisión. El backend lo rechaza igual; acá se esconde el botón para que
  // nadie llegue al error.
  if (item.convertidoA) return false;
  return true;
};

/**
 * ¿Este usuario puede editar el comprobante informal de la fila?
 *
 * El asesor de "Solo notas de pedido" edita sus pedidos, no la nota de venta
 * que administración ya generó. El servidor lo valida igual.
 */
export const puedeEditarInformal = (
  item: { tipoDoc?: unknown } | null | undefined,
  usuario?: QuienConvierte | null,
): boolean => {
  if (!item) return false;
  if (soloEmiteNotasDePedido(usuario)) return String(item.tipoDoc) === 'NP';
  return true;
};

/**
 * El POS del asesor de "Solo notas de pedido" siempre trabaja en nota de pedido.
 * Devuelve el comprobante al que hay que volver, o null si ya está bien.
 *
 * Se fuerza aparte del valor inicial porque ese se calcula una sola vez: si la
 * sesión terminaba de cargar después, o el POS heredaba el tipo de la última
 * venta, el asesor veía "NOTA DE VENTA" (el servidor igual se la rechazaba,
 * pero recién al emitir). La cotización es otra pantalla y no se toca.
 */
export function comprobanteForzadoDelAsesor(
  usuario: QuienConvierte | null | undefined,
  esCotizacion: boolean,
  tipoDocActual: unknown,
): { comprobante: 'NOTA DE PEDIDO'; tipoDoc: 'NP' } | null {
  if (esCotizacion || !soloEmiteNotasDePedido(usuario)) return null;
  if (String(tipoDocActual ?? '').toUpperCase() === 'NP') return null;
  return { comprobante: 'NOTA DE PEDIDO', tipoDoc: 'NP' };
}
