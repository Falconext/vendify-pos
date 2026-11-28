import type { ISede } from "../interfaces/auth";

/**
 * Sede con la que se retoma una sesión abierta.
 *
 * PROGREMAX, 27-11: en un navegador "Nueva salida" decía "Sede" y stock 0, y en
 * otro "Sede Principal" con 149. La sesión seguía viva pero el navegador no
 * tenía SEDE_ACTIVA guardada, y todo lo que lee stock "de esta sede" leía la
 * de ninguna. El token sí sabe en qué sede entró: de ahí se recupera. Puro,
 * para probarlo sin navegador.
 */
export function sedeParaRetomar(
  guardada: string | null,
  token: string | null,
  sedes: ISede[] | undefined | null,
): ISede | null {
  const lista = Array.isArray(sedes) ? sedes : [];
  let previa: ISede | null = null;
  try {
    previa = guardada ? JSON.parse(guardada) : null;
  } catch {
    previa = null;
  }
  // La guardada manda mientras siga activa: el administrador cambia de sede
  // sin token nuevo (setSedeActiva).
  if (previa?.id) {
    if (!lista.length) return previa;
    const vigente = lista.find((s) => s.id === previa!.id);
    if (vigente) return vigente;
  }
  const sedeToken = sedeDelToken(token);
  if (sedeToken != null) {
    const delToken = lista.find((s) => s.id === sedeToken);
    if (delToken) return delToken;
  }
  // Con una sola sede no hay nada que elegir.
  if (lista.length === 1) return lista[0];
  return null;
}

export function sedeDelToken(token: string | null): number | null {
  if (!token) return null;
  try {
    const parte = token.split(".")[1];
    if (!parte) return null;
    const json = atob(parte.replace(/-/g, "+").replace(/_/g, "/"));
    const id = Number(JSON.parse(json)?.sedeId);
    return Number.isFinite(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}
