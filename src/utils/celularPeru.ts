/**
 * Celular peruano del comprador en el checkout de la tienda.
 *
 * Válido: 9 dígitos que empiezan con 9 (móvil en Perú). Se aceptan espacios,
 * guiones, puntos y paréntesis como separadores, y el prefijo de país
 * +51 / 51 / 0051. El backend (crear-pedido.dto.ts) solo exige ≥ 6
 * caracteres: esta regla es más estricta y lo cumple siempre.
 */

/** Devuelve los 9 dígitos del celular, o null si no es un celular peruano. */
export function normalizarCelularPeru(valor: string | null | undefined): string | null {
  const texto = String(valor ?? '').trim();
  if (!texto) return null;
  // Solo dígitos, separadores habituales y un "+" al inicio.
  if (!/^\+?[\d\s().-]+$/.test(texto)) return null;
  let digitos = texto.replace(/\D/g, '');
  if (digitos.length === 13 && digitos.startsWith('0051')) digitos = digitos.slice(4);
  else if (digitos.length === 11 && digitos.startsWith('51')) digitos = digitos.slice(2);
  else if (texto.startsWith('+')) return null; // otro país o +51 con largo incorrecto
  return /^9\d{8}$/.test(digitos) ? digitos : null;
}

export const esCelularPeru = (valor: string | null | undefined): boolean => normalizarCelularPeru(valor) !== null;

/** Mensaje para el formulario, o null si el celular es válido. */
export function errorCelularPeru(valor: string | null | undefined): string | null {
  if (!String(valor ?? '').trim()) return 'El celular es requerido';
  if (esCelularPeru(valor)) return null;
  return 'Ingresa un celular de 9 dígitos que empiece con 9 (ej. 987 654 321)';
}
