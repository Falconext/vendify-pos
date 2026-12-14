/**
 * Montos en soles para la tienda pública: "S/ 1,234.50".
 *
 * `toFixed(2)` dejaba "S/ 1234.50" sin separador de miles. Se usa el formato
 * es-PE (coma de miles, punto decimal), igual que el resto del sistema.
 * Valores vacíos o no numéricos se muestran como S/ 0.00.
 */
const FORMATO = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatoSoles(monto: number | string | null | undefined): string {
  const n = Number(monto);
  const valor = Number.isFinite(n) ? n : 0;
  // Evita "S/ -0.00" en redondeos de montos ínfimos negativos.
  return `S/ ${FORMATO.format(Math.abs(valor) < 0.005 ? 0 : valor)}`;
}
