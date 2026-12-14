import { LEGACY_MODULE_ROUTES, LEGACY_SUBMODULE_ROUTES, MODULE_META, subItemsDelModulo } from './sidebarMeta';

/**
 * A dónde entra un usuario cuando toca un módulo o inicia sesión.
 *
 * Cada módulo tiene una pantalla por defecto (Comprobantes → "Comprobantes
 * SUNAT"). Pero qué submenús ve cada usuario lo configura el administrador en
 * Usuarios → permisos: si le quitó justo esa pantalla, mandarlo ahí lo dejaba en
 * una opción que su menú ya no muestra. Entonces entra por la primera que sí
 * tiene. Nada depende del rol ni de una marca en duro: solo de lo configurado.
 */
type Modulo = { id?: number; codigo?: string; ruta?: string | null; subModulos?: any[] };

const rutaDeSubmodulo = (sm: any): string | null => sm?.ruta || LEGACY_SUBMODULE_ROUTES[sm?.codigo] || null;

/** Todos los submódulos que el módulo podría tener (plan o catálogo), sin filtrar por usuario. */
const catalogoDelModulo = (auth: any, modulo: Modulo): any[] => {
  const delPlan = ((auth?.empresa?.plan?.subModulosAsignados ?? []) as any[])
    .map((psm) => psm?.subModulo)
    .filter((sm) => sm && sm.moduloId === modulo?.id);
  return [...delPlan, ...((modulo?.subModulos ?? []) as any[])];
};

export function rutaDeEntradaDelModulo(auth: any, modulo: Modulo): string {
  const codigo = String(modulo?.codigo ?? '');
  const porDefecto = MODULE_META[codigo]?.navRoute?.(auth) ?? modulo?.ruta ?? LEGACY_MODULE_ROUTES[codigo] ?? '#';
  const visibles = subItemsDelModulo(auth, modulo).filter((i) => i.ruta && i.ruta !== '#');
  if (visibles.length === 0 || visibles.some((i) => i.ruta === porDefecto)) return porDefecto;
  // La pantalla por defecto solo se cambia si ES un submenú que este usuario no
  // tiene; si no pertenece a ningún submenú (un panel propio del módulo), se respeta.
  const esSubmenuOculto = catalogoDelModulo(auth, modulo).some((sm) => rutaDeSubmodulo(sm) === porDefecto);
  return esSubmenuOculto ? visibles[0].ruta : porDefecto;
}

/**
 * Corrige una ruta de aterrizaje (la que calcula `getRedirectPath`): si es la
 * pantalla por defecto de un módulo y el usuario no la tiene, la primera que sí.
 */
export function rutaDeAterrizaje(auth: any, ruta: string): string {
  const modulos = ((auth?.empresa?.plan?.modulosAsignados ?? []) as any[]).map((m) => m?.modulo).filter(Boolean);
  for (const modulo of modulos) {
    const codigo = String(modulo.codigo ?? '');
    const porDefecto = MODULE_META[codigo]?.navRoute?.(auth) ?? modulo.ruta ?? LEGACY_MODULE_ROUTES[codigo];
    if (porDefecto && porDefecto === ruta) return rutaDeEntradaDelModulo(auth, modulo);
  }
  return ruta;
}
