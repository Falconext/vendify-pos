/**
 * "Llegó a agencia" y "Llegó a destino" le avisan al cliente que YA puede
 * recoger su pedido. Hierba Sana, 30-11: el operador lo eligió para decir
 * "lo despaché por Shalom" y al cliente le llegó "está listo para recojo" el
 * mismo día del envío. Además, como el rastreo no repite un estado, cuando el
 * paquete llegó de verdad ya no salió ningún aviso.
 *
 * Antes de mandar ese aviso a mano se confirma que el paquete ya llegó.
 */
export const ESTADOS_DE_LLEGADA = new Set(['EN_AGENCIA', 'EN_DESTINO'])

/** ¿Hay que confirmar antes de pasar a este estado a mano? */
export function pideConfirmarLlegada(estadoActual: string | null | undefined, nuevo: string): boolean {
  return ESTADOS_DE_LLEGADA.has(nuevo) && !ESTADOS_DE_LLEGADA.has(String(estadoActual ?? ''))
}

export const TEXTO_CONFIRMAR_LLEGADA =
  'Al cliente le llega que su pedido ya está en la agencia de destino y que puede ir a recogerlo. ' +
  'Si recién lo enviaste, elige "Despachado / en camino": ese aviso le dice que ya salió y que le avisamos cuando llegue.'
