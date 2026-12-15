/**
 * Credenciales de terceros de una empresa (clave del PSE, secretos de SUNAT,
 * tokens…). El servidor ya no las devuelve: en su lugar manda `••••••••` y un
 * `tiene<Campo>` en true. Acá se decide qué mostrar y qué reenviar al guardar.
 */
export const TEXTO_SECRETO_GUARDADO = 'Guardada — escribe para cambiarla';

/** `contrasenaPse` → `tieneContrasenaPse`. */
export function campoTiene(campo: string): string {
  return `tiene${campo.charAt(0).toUpperCase()}${campo.slice(1)}`;
}

/** ¿El valor es (o contiene) el relleno de puntos y no una clave real? */
export function esMarcadorSecreto(valor: unknown): boolean {
  return typeof valor === 'string' && valor.includes('••••');
}

/** ¿La empresa ya tiene esa credencial guardada, aunque no se vea? */
export function secretoGuardado(empresa: any, campo: string): boolean {
  if (!empresa) return false;
  return empresa[campoTiene(campo)] === true || esMarcadorSecreto(empresa[campo]);
}

/**
 * Lo que va en el campo del formulario: vacío si el servidor mandó el relleno
 * (nunca se muestra ni se copia como si fuera la clave), o el valor real si
 * un servidor anterior todavía lo entrega.
 */
export function valorInicialSecreto(empresa: any, campo: string): string {
  const valor = empresa?.[campo];
  if (typeof valor !== 'string' || esMarcadorSecreto(valor)) return '';
  return valor;
}

/** Qué credenciales de la lista están guardadas sin verse. */
export function secretosGuardados(empresa: any, campos: readonly string[]): Record<string, boolean> {
  const guardados: Record<string, boolean> = {};
  for (const campo of campos) guardados[campo] = secretoGuardado(empresa, campo);
  return guardados;
}

/**
 * Antes de guardar: quita las credenciales que el usuario no tocó (siguen
 * vacías y ya estaban guardadas) y cualquier valor que lleve el relleno.
 */
export function quitarSecretosSinCambio<T extends Record<string, any>>(
  datos: T,
  guardados: Record<string, boolean>,
  campos: readonly string[],
): T {
  const copia: Record<string, any> = { ...datos };
  for (const campo of campos) {
    if (!(campo in copia)) continue;
    const valor = copia[campo];
    const vacio = valor == null || (typeof valor === 'string' && valor.trim() === '');
    if (esMarcadorSecreto(valor) || (vacio && guardados[campo])) delete copia[campo];
  }
  return copia as T;
}
