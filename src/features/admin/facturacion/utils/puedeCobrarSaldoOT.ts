/**
 * ¿Se puede cobrar el saldo de esta Orden de Trabajo desde el panel?
 *
 * La barra de selección ("Cobrar") es para notas: una OT no se puede marcar, así
 * que el saldo de una orden solo se cobraba convirtiéndola. LINNA MODA (OT01-20,
 * 19-11) la convirtió por eso, editó la nota y el adelanto quedó cobrado dos veces.
 *
 * Ya convertida, el saldo vive en su nota y se cobra ahí; el backend también lo
 * rechaza, porque serían dos cobros por la misma venta.
 */
export interface OrdenConSaldo {
  tipoDoc?: unknown;
  convertidoA?: unknown;
  estadoEnvioSunat?: unknown;
  estadoPago?: unknown;
  saldo?: unknown;
}

export const puedeCobrarSaldoOT = (
  item: OrdenConSaldo | null | undefined,
  estadoEnvioSunat?: unknown,
): boolean => {
  if (!item || String(item.tipoDoc) !== 'OT') return false;
  if ((estadoEnvioSunat ?? item.estadoEnvioSunat) === 'ANULADO' || item.estadoPago === 'ANULADO') return false;
  if (item.convertidoA) return false;
  return Number(item.saldo ?? 0) > 0;
};
