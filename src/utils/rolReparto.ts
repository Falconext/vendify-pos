/**
 * Reparto propio (PUNTO FERRETERO, fase 3): quién es motorizado y quién jefe.
 *
 * - Motorizado: USUARIO_EMPRESA vinculado a un repartidor (`repartidorId`) y
 *   que no es jefe. Solo ve "Mis entregas"; el backend le cierra todo lo demás
 *   (403 "Tu usuario es de reparto…"), así que el panel ni lo intenta.
 * - Jefe de reparto: el administrador, o el usuario con `jefeReparto`.
 *
 * Aquí solo se decide qué pantalla mostrar; el permiso real lo pone el backend.
 */
export const RUTA_MIS_ENTREGAS = '/administrador/mis-entregas';
export const RUTA_PANEL_REPARTO = '/administrador/reparto';

const rolDe = (auth: any) => String(auth?.rol ?? '').toUpperCase();

/** Tiene un repartidor vinculado: puede abrir "Mis entregas". */
export function tieneRepartidor(auth: any): boolean {
    return auth?.repartidorId != null && auth?.repartidorId !== '';
}

/** Usuario de reparto puro: entra directo a sus entregas y no ve nada más. */
export function esMotorizado(auth: any): boolean {
    return rolDe(auth) === 'USUARIO_EMPRESA' && tieneRepartidor(auth) && !auth?.jefeReparto;
}

/** Puede ver el panel del jefe y asignar pedidos. */
export function esJefeReparto(auth: any): boolean {
    const rol = rolDe(auth);
    if (rol === 'ADMIN_EMPRESA' || rol === 'ADMIN_SISTEMA') return true;
    return rol === 'USUARIO_EMPRESA' && !!auth?.jefeReparto;
}

/**
 * A dónde mandar al motorizado cuando cae en cualquier otra pantalla del
 * panel. `null` = la ruta está bien (o el usuario no es motorizado).
 */
export function redireccionMotorizado(auth: any, pathname: string): string | null {
    if (!esMotorizado(auth)) return null;
    const limpio = String(pathname || '').replace(/\/+$/, '');
    return limpio === RUTA_MIS_ENTREGAS ? null : RUTA_MIS_ENTREGAS;
}
