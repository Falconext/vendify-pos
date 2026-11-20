// Reglas del selector de accesos de un usuario (ModalUsuario).
//
// Los submódulos de un usuario se guardan en una sola lista para todos los
// módulos, y el permiso los lee así: si la lista tiene algo, solo ve los
// submódulos que están en ella. Por eso un módulo marcado sin ninguno de sus
// submódulos queda vacío en el menú del vendedor. Al marcar un módulo (o al
// pasar de "Acceso completo" a módulos sueltos) se marcan también todos sus
// submódulos; el empresario después quita los que no quiera.

export interface EstadoPermisos {
  permisos: string[];
  subModuloIds: number[];
}

/** Marca o desmarca un módulo junto con todos sus submódulos. */
export function alternarModulo(
  estado: EstadoPermisos,
  codigo: string,
  subIdsDelModulo: number[],
): EstadoPermisos {
  const subs = estado.subModuloIds || [];
  if (estado.permisos.includes(codigo)) {
    return {
      permisos: estado.permisos.filter((p) => p !== codigo),
      subModuloIds: subs.filter((id) => !subIdsDelModulo.includes(id)),
    };
  }
  return {
    permisos: [...estado.permisos, codigo],
    subModuloIds: [...new Set([...subs, ...subIdsDelModulo])],
  };
}

/**
 * Al quitar "Acceso completo" se deja todo marcado módulo por módulo
 * (módulos y submódulos), igual a lo que tenía hasta ese momento.
 */
export function desdeAccesoCompleto(
  modulos: { codigo: string; subIds: number[] }[],
): EstadoPermisos {
  return {
    permisos: modulos.map((m) => m.codigo).filter(Boolean),
    subModuloIds: [...new Set(modulos.flatMap((m) => m.subIds))],
  };
}
