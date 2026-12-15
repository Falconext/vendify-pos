export interface ClaveInicialDatos {
    usuario: string;
    clave: string;
}

/**
 * La clave que el servidor generó al crear la cuenta, tal como viene en la
 * respuesta. Devuelve null si no vino (servidor anterior, o la clave la
 * escribió quien creó la cuenta): en ese caso no se muestra nada.
 */
export function leerClaveInicial(respuesta: any, usuario?: string | null): ClaveInicialDatos | null {
    const clave = respuesta?.claveInicial;
    if (typeof clave !== 'string' || !clave.trim()) return null;
    return { usuario: String(usuario || respuesta?.email || '').trim(), clave };
}
