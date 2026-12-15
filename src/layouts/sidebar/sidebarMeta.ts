import { detectarFuncionesRubro } from '@/utils/rubro-features';
import { hasPlanFeature, hasSubPermission } from '@/utils/permissions';
import { tieneModuloProduccion } from '@/utils/moduloProduccion';
import { sinPanelesDespacho } from '@/utils/asesorComercial';
import { esJefeReparto } from '@/utils/rolReparto';

const isDesktopBuild = String(import.meta.env.VITE_VENDIFY_DESKTOP || '').toLowerCase() === 'true';

export interface SidebarSubItem {
  codigo: string;
  nombre: string;
  ruta: string;
  end?: boolean;
}

export interface ModuleMeta {
  condition?: (auth: any) => boolean;
  labelOverride?: (auth: any) => string | undefined;
  iconOverride?: (auth: any) => string | undefined;
  navRoute?: (auth: any) => string;
  pathPrefix?: (auth: any) => string;
  exactPath?: boolean;
}

export interface SubModuleMeta {
  condition?: (auth: any) => boolean;
  labelOverride?: (auth: any) => string | undefined;
  end?: boolean;
}

const isRestaurante = (auth: any) => {
  const r = auth?.empresa?.rubro?.nombre?.toLowerCase() || '';
  return r.includes('restaurante') || r.includes('comida') || r.includes('alimento');
};

const isFarmacia = (auth: any) => {
  const r = auth?.empresa?.rubro?.nombre?.toLowerCase() || '';
  return r.includes('farmacia') || r.includes('botica') || r.includes('medicament') || r.includes('drogueria') || r.includes('droguería');
};

const isVehicular = (auth: any) => {
  const r = auth?.empresa?.rubro?.nombre?.toLowerCase() || '';
  return (
    r.includes('vehicular') ||
    r.includes('vehiculo') ||
    r.includes('vehículo') ||
    r.includes('alarma') ||
    r.includes('gps') ||
    r.includes('rastreo') ||
    r.includes('monitoreo') ||
    (r.includes('seguridad') && (
      r.includes('integral') ||
      r.includes('electronica') ||
      r.includes('electrónica') ||
      r.includes('tecsi')
    ))
  );
};

// Fallback routes for modules that don't have ruta set in DB yet
export const LEGACY_MODULE_ROUTES: Record<string, string> = {
  dashboard: '/administrador',
  kardex: '/administrador/kardex/productos',
  produccion: '/administrador/produccion/recetas',
  comprobantes: '/administrador/facturacion/comprobantes',
  cotizaciones: '/administrador/facturacion/cotizaciones',
  'guias-remision': '/administrador/facturacion/guia-remision',
  clientes: '/administrador/clientes',
  compras: '/administrador/compras',
  reportes: '/administrador/finanzas/dashboard',
  contabilidad: '/administrador/contabilidad/reporte',
  caja: '/administrador/ventas/caja',
  pagos: '/administrador/ventas/pagos',
  tienda: '/administrador/tienda/pedidos',
  usuarios: '/administrador/usuarios',
  sedes: '/administrador/sedes',
  notificaciones: '/administrador/notificaciones',
  ventas: '/administrador/ventas',
  finanzas: '/administrador/mi-negocio/marketing/finanzas',
  'mi-negocio': '/administrador/ecommerce/resumen',
  ecommerce: '/administrador/mi-negocio/resumen',
  marketing: '/administrador/mi-negocio/marketing/campanas',
  vehiculos: '/administrador/vehiculos',
  'contratos-vehiculares': '/administrador/vehiculos/contratos',
};

// Fallback routes for submodules that don't have ruta set in DB yet
export const LEGACY_SUBMODULE_ROUTES: Record<string, string> = {
  'kardex:dashboard': '/administrador/kardex/dashboard',
  'kardex:productos': '/administrador/kardex/productos',
  'kardex:traslados': '/administrador/kardex/traslados',
  'kardex:combos': '/administrador/kardex/combos',
  'kardex:movimientos': '/administrador/kardex',
  'kardex:reservas': '/administrador/reservas',
  'kardex:series-garantias': '/administrador/kardex/series-garantias',
  'kardex:mermas': '/administrador/kardex/mermas',
  'kardex:listas-precio': '/administrador/kardex/listas-precio',
  'comprobantes:lista': '/administrador/facturacion/comprobantes',
  'comprobantes:emitir': '/administrador/facturacion/nuevo',
  'comprobantes:informales': '/administrador/facturacion/comprobantes-informales',
  'cotizaciones:lista': '/administrador/facturacion/cotizaciones',
  'cotizaciones:nueva': '/administrador/facturacion/cotizaciones/nuevo',
  'compras:gestion': '/administrador/compras',
  'compras:proveedores': '/administrador/compras/proveedores',
  'compras:ordenes': '/administrador/compras/ordenes',
  'reportes:formal': '/administrador/contabilidad/reporte',
  'reportes:informal': '/administrador/contabilidad/reporte-informales',
  'reportes:finanzas': '/administrador/finanzas/dashboard',
  'contabilidad:sire-ventas': '/administrador/sire/ventas',
  'contabilidad:sire-compras': '/administrador/sire/compras',
  'tienda:pedidos': '/administrador/tienda/pedidos',
  'tienda:libro-reclamaciones': '/administrador/tienda/libro-reclamaciones',
  'tienda:reviews': '/administrador/tienda/reviews',
  'tienda:blog': '/administrador/tienda/blog',
  'tienda:modificadores': '/administrador/tienda/modificadores',
  'tienda:cupones': '/administrador/tienda/cupones',
  'tienda:configuracion': '/administrador/tienda/configuracion',
  'tienda:template': '/administrador/tienda/template',
  'usuarios:gestion': '/administrador/usuarios',
  'usuarios:repartidores': '/administrador/usuarios/repartidores',
  'usuarios:clientes': '/administrador/usuarios/clientes',
  'usuarios:proveedores': '/administrador/usuarios/proveedores',
  'ventas:panel': '/administrador/ventas',
  'ventas:reparto': '/administrador/reparto',
  'ventas:preventas': '/administrador/ventas/preventas',
  'ventas:encuestas': '/administrador/ventas/encuestas',
  'tienda:despacho': '/administrador/ventas',
  'tienda:repartidores': '/administrador/repartidores',
  'tienda:vendedores': '/administrador/usuarios/vendedores',
};

export const MODULE_META: Record<string, ModuleMeta> = {
  dashboard: {
    navRoute: () => '/administrador',
    pathPrefix: () => '/administrador',
  },

  kardex: {
    labelOverride: (auth) => isRestaurante(auth) ? 'Catálogo' : undefined,
    iconOverride: (auth) => isRestaurante(auth) ? 'solar:chef-hat-bold-duotone' : 'solar:box-bold-duotone',
    navRoute: () => '/administrador/kardex/productos',
    pathPrefix: () => '/administrador/kardex',
  },

  produccion: {
    condition: tieneModuloProduccion,
    navRoute: () => '/administrador/produccion/recetas',
    pathPrefix: () => '/administrador/produccion',
  },

  comprobantes: {
    navRoute: () => '/administrador/facturacion/comprobantes',
    pathPrefix: () => '/administrador/facturacion',
  },

  cotizaciones: {
    navRoute: () => '/administrador/facturacion/cotizaciones',
    pathPrefix: () => '/administrador/facturacion/cotizaciones',
  },

  'guias-remision': {
    // "Sin paneles de despacho" (Usuarios) también quita las guías.
    condition: (auth) => auth?.empresa?.tipoEmpresa === 'FORMAL' && !sinPanelesDespacho(auth),
    navRoute: () => '/administrador/facturacion/guia-remision',
    pathPrefix: () => '/administrador/facturacion/guia-remision',
  },

  compras: {
    navRoute: () => '/administrador/compras',
    pathPrefix: (auth) => {
      const p = auth?._location ?? '';
      return p.includes('por_pagar') ? '___' : '/administrador/compras';
    },
  },

  reportes: {
    navRoute: (auth) =>
      auth?.empresa?.tipoEmpresa === 'INFORMAL'
        ? '/administrador/contabilidad/reporte-informales'
        : '/administrador/contabilidad/reporte',
    pathPrefix: () => '/administrador/contabilidad',
  },

  contabilidad: {
    navRoute: (auth) =>
      auth?.empresa?.tipoEmpresa === 'INFORMAL'
        ? '/administrador/contabilidad/reporte-informales'
        : '/administrador/contabilidad/reporte',
    pathPrefix: () => '/administrador/contabilidad',
  },

  finanzas: {
    navRoute: () => '/administrador/mi-negocio/marketing/finanzas',
    pathPrefix: () => '/administrador/mi-negocio/marketing/finanzas',
    exactPath: true,
  },

  'mi-negocio': {
    navRoute: () => '/administrador/mi-negocio/resumen',
    pathPrefix: () => '/administrador/mi-negocio',
  },

  ecommerce: {
    navRoute: () => '/administrador/mi-negocio/resumen',
    pathPrefix: () => '/administrador/mi-negocio',
  },

  marketing: {
    navRoute: () => '/administrador/mi-negocio/marketing/campanas',
    pathPrefix: () => '/administrador/mi-negocio/marketing',
  },

  ventas: {
    navRoute: () => '/administrador/ventas',
    pathPrefix: () => '/administrador/ventas',
  },

  caja: {
    // Bancos vive como pestaña dentro de la página de Caja (mismo módulo).
    labelOverride: () => 'Caja y Bancos',
    navRoute: () => '/administrador/ventas/caja',
    pathPrefix: () => '/administrador/ventas/caja',
  },

  pagos: {
    navRoute: () => '/administrador/ventas/pagos',
    pathPrefix: () => '/administrador/ventas/pagos',
  },

  tienda: {
    condition: (auth) => !isDesktopBuild && hasPlanFeature(auth, 'tieneTienda'),
    navRoute: () => '/administrador/tienda/pedidos',
    pathPrefix: () => '/administrador/tienda',
  },

  usuarios: {
    navRoute: () => '/administrador/usuarios',
    pathPrefix: () => '/administrador/usuarios',
  },

  clientes: {
    navRoute: () => '/administrador/clientes',
    pathPrefix: () => '/administrador/clientes',
  },

  vehiculos: {
    condition: (auth) => isVehicular(auth),
    navRoute: () => '/administrador/vehiculos',
    pathPrefix: () => '/administrador/vehiculos',
  },
};

/**
 * Todo submódulo del menú existe en la tabla `SubModulo` (Sistema → Módulos) y
 * se da por plan y por usuario. Acá solo quedan las condiciones que no dependen
 * del plan: rubro y características vendibles. Antes varios estaban escritos en
 * duro (`extraItems`) y no se podían gestionar; ver la migración
 * 20261213100000_submodulos_del_menu de la API.
 */
export const SUBMODULE_META: Record<string, SubModuleMeta> = {
  // Mi negocio → Agenda: solo si el plan tiene la característica.
  'mi-negocio:agenda': { condition: (auth) => hasPlanFeature(auth, 'tieneAgenda') },
  // Tablero de couriers: solo si el plan tiene Shalom u Olva.
  'ventas:couriers': { condition: (auth) => (hasPlanFeature(auth, 'tieneShalom') || hasPlanFeature(auth, 'tieneOlva')) && !sinPanelesDespacho(auth) },
  // Reparto propio: el panel del jefe. Solo el administrador o quien tenga "Jefe de reparto".
  'ventas:reparto': { condition: esJefeReparto },
  // Preventas en notas de pedido: solo si la empresa activó el interruptor.
  'ventas:preventas': { condition: (auth) => Boolean(auth?.empresa?.preventaEnPedidos) },
  // Encuestas de satisfacción: resultados por asesor. Solo el administrador.
  'ventas:encuestas': { condition: (auth) => auth?.rol === 'ADMIN_EMPRESA' || auth?.rol === 'ADMIN_SISTEMA' },
  // Usuarios → "Sin paneles de venta y despacho": el asesor no ve el Panel de ventas ni el de despacho.
  'tienda:despacho': { condition: (auth) => !sinPanelesDespacho(auth) },
  'kardex:lotes': { condition: (auth) => isFarmacia(auth) },
  'kardex:libro-control': { condition: (auth) => isFarmacia(auth) },
  'clientes:medicos': {
    condition: (auth) => isFarmacia(auth),
    labelOverride: () => '🩺 Médicos',
  },
  // `end`: "Vehículos registrados" no se marca activo en /vehiculos/contratos.
  'vehiculos:lista': { end: true },
  'comprobantes:lista': {
    condition: (auth) => auth?.empresa?.tipoEmpresa === 'FORMAL',
    end: true,
  },
  'reportes:formal': {
    condition: (auth) => auth?.empresa?.tipoEmpresa === 'FORMAL',
  },
  'reportes:informal': {
    condition: (auth) => auth?.empresa?.tipoEmpresa === 'INFORMAL',
  },
  'contabilidad:sire-ventas': {
    condition: (auth) => auth?.empresa?.tipoEmpresa === 'FORMAL',
  },
  'contabilidad:sire-compras': {
    condition: (auth) => auth?.empresa?.tipoEmpresa === 'FORMAL',
  },
  'kardex:combos': {
    condition: (auth) => !isFarmacia(auth),
  },
  'kardex:movimientos': { end: true },
  'cotizaciones:lista': { end: true },
  'compras:gestion': { end: true },
  // Con "Sin paneles de despacho" también: la asesora ve el panel sin logística (PanelVentasView).
  'ventas:panel': { end: true },
  'usuarios:gestion': { end: true },
  'usuarios:usuarios': { end: true },
  'kardex:productos': {
    labelOverride: (auth) => isRestaurante(auth) ? 'Platos' : undefined,
  },
  'kardex:series-garantias': {
    condition: (auth) => detectarFuncionesRubro(auth?.empresa?.rubro).controlSeriesGarantia,
  },
};

const porOrden = (a: any, b: any) => (a.orden ?? 0) - (b.orden ?? 0);

/**
 * Submenú de un módulo: los submódulos que el plan le asignó (o, si el plan no
 * eligió ninguno de ese módulo, todos los del módulo), filtrados por el permiso
 * del usuario y por las condiciones de SUBMODULE_META. Sin ítems fijos: lo que
 * no está en la tabla no sale.
 */
export const subItemsDelModulo = (auth: any, modulo: any): SidebarSubItem[] => {
  const moduloId = modulo?.id ?? 0;
  const delPlan = ((auth?.empresa?.plan?.subModulosAsignados ?? []) as any[])
    .map(({ subModulo }) => subModulo)
    .filter((sm) => sm?.moduloId === moduloId);
  const fuente = delPlan.length > 0 ? delPlan : ((modulo?.subModulos ?? []) as any[]);
  const vistos = new Set<string>();
  return [...fuente].sort(porOrden).flatMap((sm): SidebarSubItem[] => {
    if (!sm?.codigo || vistos.has(sm.codigo)) return [];
    vistos.add(sm.codigo);
    if (!hasSubPermission(auth, sm.codigo)) return [];
    // `trim`: en la tabla puede haber códigos con espacio ('ventas:panel ').
    const meta = SUBMODULE_META[String(sm.codigo).trim()];
    if (meta?.condition && !meta.condition(auth)) return [];
    return [{
      codigo: sm.codigo,
      nombre: meta?.labelOverride?.(auth) ?? sm.nombre ?? sm.codigo,
      ruta: sm.ruta || LEGACY_SUBMODULE_ROUTES[String(sm.codigo).trim()] || '#',
      end: meta?.end,
    }];
  });
};

/**
 * Nombre de la pantalla para la migaja de la cabecera: el de la opción del menú
 * cuya ruta coincide (la más específica gana). Al entrar por URL o recargar no
 * hay clic que lo fije y antes salía la ruta cruda ("Produccion/recetas").
 */
export const etiquetaDeRuta = (pathname: string, auth: any, modulos: any[]): string | null => {
  let mejor: { nombre: string; largo: number } | null = null;
  for (const modulo of modulos) {
    for (const item of subItemsDelModulo(auth, modulo)) {
      if (!item.ruta || item.ruta === '#') continue;
      const coincide = pathname === item.ruta || pathname.startsWith(`${item.ruta}/`);
      if (coincide && (!mejor || item.ruta.length > mejor.largo)) mejor = { nombre: item.nombre, largo: item.ruta.length };
    }
  }
  return mejor?.nombre ?? null;
};
