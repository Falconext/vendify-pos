/**
 * Al cambiar la propia contraseña el servidor cierra las demás sesiones y
 * devuelve tokens nuevos para la actual. Si vienen, se guardan; si no (servidor
 * anterior), no se toca nada.
 */
export function guardarTokensRenovados(datos: any): boolean {
  const accessToken = datos?.accessToken;
  const refreshToken = datos?.refreshToken;
  if (typeof accessToken !== 'string' || !accessToken) return false;
  localStorage.setItem('ACCESS_TOKEN', accessToken);
  if (typeof refreshToken === 'string' && refreshToken) localStorage.setItem('REFRESH_TOKEN', refreshToken);
  return true;
}
