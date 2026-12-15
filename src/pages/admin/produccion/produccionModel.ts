/**
 * Piezas compartidas de Recetas y Órdenes de producción: tipos, el costeo de la
 * receta mientras se arma (mismo cálculo que el backend en `costeo-receta.ts`)
 * y los estados de una orden.
 */

export type Costeo = {
  costoTotal: number;
  costoPorUnidad: number;
  precioVenta: number;
  margenPorcentaje: number | null;
  insumosSinCosto: number;
};

export type VarianteOption = {
  id: number;
  descripcion?: string;
  valoresAtributos?: unknown;
  stock?: number | string;
};

export type RecetaListada = {
  id: number;
  codigo: string;
  nombre: string;
  version: number;
  activo: boolean;
  rendimientoObjetivo: number | string;
  unidadRendimiento: string;
  mermaObjetivoPorcentaje?: number | string;
  productoFinal?: {
    id: number;
    codigo?: string;
    descripcion?: string;
    precioUnitario?: number | string;
    imagenUrl?: string | null;
    unidadMedida?: { codigo?: string } | null;
    variantes?: VarianteOption[];
  };
  componentes?: Array<{
    id: number;
    productoInsumoId: number;
    cantidadBase: number | string;
    unidadBase: string;
    productoInsumo?: {
      id: number;
      codigo?: string;
      descripcion?: string;
      costoPromedio?: number | string | null;
      stock?: number | string;
    };
  }>;
  _count?: { componentes?: number; ordenes?: number };
  costeo?: Costeo;
};

/** Producto tal como llega de `/productos`, con lo que la receta necesita. */
export type ProductoBuscado = {
  id: number;
  codigo?: string;
  descripcion?: string;
  codigoBarras?: string;
  imagenUrl?: string | null;
  costoPromedio?: number | string | null;
  precioUnitario?: number | string | null;
  unidadMedida?: { codigo?: string; nombre?: string } | null;
  variantes?: VarianteOption[];
};

export type InsumoForm = {
  /** Clave estable de la fila (las filas se agregan y quitan). */
  key: string;
  productoInsumoId: number | '';
  etiqueta: string;
  cantidadBase: number | '';
  unidadBase: string;
  costoUnitario: number;
};

const num = (v: unknown) => {
  const x = Number(v ?? 0);
  return Number.isFinite(x) ? x : 0;
};

const r2 = (v: number) => Math.round(v * 100) / 100;

export function costearInsumos(
  insumos: Array<Pick<InsumoForm, 'cantidadBase' | 'costoUnitario' | 'productoInsumoId'>>,
  rendimiento: unknown,
  precioVenta: unknown,
): Costeo {
  const validos = insumos.filter((i) => i.productoInsumoId);
  const costoTotal = validos.reduce((acc, i) => acc + num(i.cantidadBase) * num(i.costoUnitario), 0);
  const rinde = num(rendimiento);
  const costoPorUnidad = rinde > 0 ? costoTotal / rinde : 0;
  const precio = num(precioVenta);
  return {
    costoTotal: r2(costoTotal),
    costoPorUnidad: r2(costoPorUnidad),
    precioVenta: r2(precio),
    margenPorcentaje: precio > 0 ? r2(((precio - costoPorUnidad) / precio) * 100) : null,
    insumosSinCosto: validos.filter((i) => num(i.costoUnitario) <= 0).length,
  };
}

/** Tono del margen: rojo si pierde, ámbar si es delgado, verde si es sano. */
export function tonoMargen(margen: number | null): 'spruce' | 'saffron' | 'ember' | 'plain' {
  if (margen === null) return 'plain';
  if (margen < 0) return 'ember';
  if (margen < 20) return 'saffron';
  return 'spruce';
}

/** Siguiente código libre REC-001, REC-002… según los que ya existen. */
export function siguienteCodigoReceta(codigos: string[]): string {
  const max = codigos.reduce((acc, c) => {
    const m = /^REC-(\d+)$/i.exec(c.trim());
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 0);
  return `REC-${String(max + 1).padStart(3, '0')}`;
}

/** Lote sugerido para una orden: OP-AAAAMMDD-n (n = órdenes de ese día + 1). */
export function sugerirLote(lotesExistentes: string[], hoy = new Date()): string {
  const fecha = `${hoy.getFullYear()}${String(hoy.getMonth() + 1).padStart(2, '0')}${String(hoy.getDate()).padStart(2, '0')}`;
  const prefijo = `OP-${fecha}-`;
  const usados = new Set(lotesExistentes.map((l) => l.trim().toUpperCase()));
  let n = 1;
  while (usados.has(`${prefijo}${n}`)) n++;
  return `${prefijo}${n}`;
}

export const formatSoles = (v: unknown) => `S/ ${num(v).toFixed(2)}`;

export const formatCantidad = (v: unknown) => {
  const n = num(v);
  return Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
};

export type EstadoOrden = 'BORRADOR' | 'PLANIFICADA' | 'EN_PROCESO' | 'FINALIZADA' | 'ANULADA';

export const ESTADOS_ORDEN: Record<EstadoOrden, { label: string; tone: 'plain' | 'iris' | 'saffron' | 'spruce' | 'ember' }> = {
  BORRADOR: { label: 'Borrador', tone: 'plain' },
  PLANIFICADA: { label: 'Planificada', tone: 'iris' },
  EN_PROCESO: { label: 'En proceso', tone: 'saffron' },
  FINALIZADA: { label: 'Finalizada', tone: 'spruce' },
  ANULADA: { label: 'Anulada', tone: 'ember' },
};

/** Columnas del tablero. Borrador va junto a Planificada: ambas esperan inicio. */
export const COLUMNAS_TABLERO: Array<{ id: string; titulo: string; estados: EstadoOrden[]; ayuda: string }> = [
  { id: 'planificadas', titulo: 'Por iniciar', estados: ['BORRADOR', 'PLANIFICADA'], ayuda: 'Programadas, aún no se tocan los insumos.' },
  { id: 'proceso', titulo: 'En proceso', estados: ['EN_PROCESO'], ayuda: 'En el taller. Al finalizar se descuentan insumos.' },
  { id: 'finalizadas', titulo: 'Finalizadas', estados: ['FINALIZADA'], ayuda: 'Ya entró el producto terminado al stock.' },
];

/** Qué puede hacerse con una orden según su estado (mismas reglas que el backend). */
export function accionesOrden(estado: string) {
  return {
    iniciar: estado === 'BORRADOR' || estado === 'PLANIFICADA',
    finalizar: estado === 'EN_PROCESO',
    volverAPlanificar: estado === 'EN_PROCESO' || estado === 'ANULADA',
    anular: estado === 'BORRADOR' || estado === 'PLANIFICADA' || estado === 'EN_PROCESO',
  };
}

/** Merma real vs objetivo de la receta (solo órdenes cerradas). */
export function alertaMerma(orden: { estado: string; cantidadProducida?: unknown; mermaTotal?: unknown; receta?: { mermaObjetivoPorcentaje?: unknown } | null }) {
  if (orden.estado !== 'FINALIZADA') return null;
  const producida = num(orden.cantidadProducida);
  if (producida <= 0) return { label: 'Sin producción', tone: 'saffron' as const };
  const pct = (num(orden.mermaTotal) / producida) * 100;
  const objetivo = num(orden.receta?.mermaObjetivoPorcentaje);
  const texto = `Merma ${pct.toFixed(1)}%`;
  if (pct <= objetivo) return { label: texto, tone: 'spruce' as const };
  if (pct <= objetivo * 1.2 || objetivo === 0) return { label: texto, tone: 'saffron' as const };
  return { label: texto, tone: 'ember' as const };
}

/** Insumos que pide una orden: los de la receta escalados a la cantidad a producir. */
export function materialesParaOrden(receta: RecetaListada | undefined, cantidad: unknown) {
  if (!receta?.componentes?.length) return [];
  const rinde = num(receta.rendimientoObjetivo);
  const factor = rinde > 0 ? num(cantidad) / rinde : 0;
  return receta.componentes.map((c) => {
    const necesario = num(c.cantidadBase) * factor;
    return {
      id: c.productoInsumoId,
      descripcion: c.productoInsumo?.descripcion || `Insumo #${c.productoInsumoId}`,
      unidad: c.unidadBase,
      necesario,
      costo: necesario * num(c.productoInsumo?.costoPromedio),
    };
  });
}

const UNIDADES_CORTAS: Record<string, string> = {
  NIU: 'UN', ZZ: 'UN', KGM: 'KG', GRM: 'GR', LTR: 'LT', MLT: 'ML', MTR: 'M', CMT: 'CM', MTK: 'M2', MTQ: 'M3', BX: 'CAJA', PK: 'PAQ', BG: 'BOLSA', GLL: 'GAL', DZN: 'DOC', SET: 'JGO',
};

/** Unidad legible a partir del código SUNAT del producto (NIU → UN, KGM → KG). */
export function unidadCorta(codigo?: string | null): string {
  const c = (codigo || '').trim().toUpperCase();
  return UNIDADES_CORTAS[c] || c || 'UN';
}
