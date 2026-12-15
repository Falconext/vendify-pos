// Código de barra ADICIONAL de un producto. unidadesPorPaquete > 1 = código de
// PAQUETE (ej. six-pack): comparte el mismo stock, pero al escanearlo se
// vende/descuenta esa cantidad de unidades en vez de 1.
export type ICodigoBarraExtra = {
  codigo: string
  unidadesPorPaquete?: number
  // Precio TOTAL del paquete (opcional): si se define, escanear este código
  // cobra ese total en vez de precioUnitario × unidades (packs más baratos).
  precioPaquete?: number | null
  // Nombre propio del paquete (ej. "SIX PACK CERVEZA PILSEN"): descripción de
  // la línea al vender por este código.
  alias?: string | null
  // Imagen propia del paquete: URL S3, o data-URI base64 al subir una nueva.
  imagenUrl?: string | null
  imagenUrlDisplay?: string | null
}

/** Categoría en su forma corta (id + nombre), como la devuelve el backend. */
export type ICategoriaResumen = {
  id: number
  nombre: string
}

export type IProduct = {
  id: number
  codigo: string
  descripcion: string
  categoriaId: number
  unidadMedidaId: number
  tipoAfectacionIGV: string
  moneda?: string
  precioUnitario: string
  valorUnitario: string
  igvPorcentaje: string
  stock: number
  stockBase?: number
  stockReservado?: number
  stockDisponibleVenta?: number
  localizacion?: string
  porcentajeVenta?: number
  porcentajeProvision?: number
  loteFefoCodigo?: string | null
  loteFefoVencimiento?: string | Date | null
  loteFefoCostoUnitario?: number | null
  stockMinimo?: number
  stockMaximo?: number
  sedeStockConfig?: {
    sedeId: number
    stock?: number
    stockMinimo?: number
    stockMaximo?: number | null
    ubicacionSede?: string | null
    visibleEnSede?: boolean
    vendibleEnSede?: boolean
    precioUnitarioSede?: number | null
    precioOfertaSede?: number | null
  } | null
  /** false = existe en la empresa pero NO está asignado a la sede consultada. */
  disponibleEnSede?: boolean
  estado: string
  creadoEn: string
  empresaId: number
  costoPromedio?: number
  costoUnitario: number
  costoFijo?: number
  comisionPorVenta?: number
  comisionPorcentaje?: number
  /** No paga comisión al vendedor (delivery, servicios). */
  sinComision?: boolean
  imagenUrl?: string | null
  imagenUrlDisplay?: string | null
  imagenesExtra?: string[]
  unidadMedida: {
    id: number
    codigo: string
    nombre: string
  }
  categoria: {
    id: number
    nombre: string
    empresaId: number
  }
  /**
   * Otras categorías donde también aparece (la principal es `categoria`).
   * Ausente = backend anterior a la función: no se muestra el campo.
   */
  categoriasExtra?: ICategoriaResumen[]
  marca?: {
    id: number
    nombre: string
  }
  // Campos Farmacia
  principioActivo?: string
  concentracion?: string
  presentacion?: string
  laboratorio?: string
  requiereReceta?: boolean
  controlado?: boolean
  refrigerado?: boolean
  // Campos Bodega/Supermercado
  codigoBarras?: string
  codigosBarrasExtra?: ICodigoBarraExtra[]
  codProdSunat?: string
  // Datos para envío: peso (g) y medidas (cm) con los que se arma el paquete.
  pesoGramos?: number | string | null
  altoCm?: number | string | null
  anchoCm?: number | string | null
  largoCm?: number | string | null
  // Paquetes en que viaja una unidad; vacío = va en la caja común.
  paquetesEnvio?: number | string | null
  unidadCompra?: string
  unidadVenta?: string
  factorConversion?: number
  // Campos Ofertas
  precioOferta?: number | null
  fechaInicioOferta?: string | Date | null
  fechaFinOferta?: string | Date | null
  // Precios por Mayorista
  preciosMayorista?: { cantidadMinima: number; precio: number }[]
  atributosTecnicos?: Record<string, any>
  descripcionLarga?: string | null
  opcionesAtributos?: any
  valoresAtributos?: any
  productoPadreId?: number | null
  variantes?: IProduct[]
}



export type IFormProduct = {
    /** Qué se le puede prometer al cliente. Vacío = se deduce del stock. */
    disponibilidad?: 'INMEDIATA' | 'BAJO_PEDIDO' | 'NO_DISPONIBLE' | 'NO_COMERCIAL';
    /** Empuje frente a productos equivalentes (1 baja … 4 muy alta). */
    prioridadVenta?: number;
    /** Órganos y sistemas sobre los que actúa, separados por coma (búsqueda de la tienda). */
    organos?: string | null;
    sistemas?: string | null;
  productoId: number
  descripcion: string,
  categoriaNombre: string
  disponibleParaVenta: boolean
  categoriaId: string | number | null,
  /** Otras categorías (ids) donde también aparece. No incluye la principal. */
  categoriasExtraIds?: number[],
  marcaNombre?: string
  marcaId?: number | null,
  afectacionNombre: string
  unidadMedidaNombre: string
  estado: string
  tipoAfectacionIGV: string
  moneda?: string
  precioUnitario: number,
  stock: number,
  localizacion?: string,
  porcentajeVenta?: number,
  porcentajeProvision?: number,
  stockMinimo?: number,
  stockMaximo?: number,
  visibleEnSede?: boolean,
  vendibleEnSede?: boolean,
  precioUnitarioSede?: number | null,
  precioOfertaSede?: number | null,
  ubicacionSede?: string | null,
  /** Sedes (ids) donde el producto queda disponible. */
  sedesDisponibles?: number[],
  codigo: string,
  unidadMedidaId: number
  costoPromedio?: number
  costoUnitario?: number
  costoFijo?: number
  comisionPorVenta?: number
  comisionPorcentaje?: number
  /** Comisión (monto) de sábado y domingo; vacío = la de siempre. */
  comisionFinDeSemana?: string | number
  /** No paga comisión al vendedor (delivery, servicios). */
  sinComision?: boolean
  imagenUrl?: string | null
  // Campos Farmacia
  principioActivo?: string
  concentracion?: string
  presentacion?: string
  laboratorio?: string
  requiereReceta?: boolean
  controlado?: boolean
  refrigerado?: boolean
  // Campos Bodega/Supermercado
  codigoBarras?: string
  codigosBarrasExtra?: ICodigoBarraExtra[]
  codProdSunat?: string
  // Datos para envío: peso (g) y medidas (cm) con los que se arma el paquete.
  pesoGramos?: number | string | null
  altoCm?: number | string | null
  anchoCm?: number | string | null
  largoCm?: number | string | null
  // Paquetes en que viaja una unidad; vacío = va en la caja común.
  paquetesEnvio?: number | string | null
  unidadCompra?: string
  unidadVenta?: string
  factorConversion?: number
  // Campos Ofertas
  precioOferta?: number | null
  fechaInicioOferta?: string | Date | null
  fechaFinOferta?: string | Date | null
  // Precios por Mayorista
  preciosMayorista?: { cantidadMinima: number; precio: number }[]
  atributosTecnicos?: Record<string, any>
  descripcionLarga?: string | null
  opcionesAtributos?: any
  valoresAtributos?: any
  productoPadreId?: number | null
  variantesConfig?: any[]
}
