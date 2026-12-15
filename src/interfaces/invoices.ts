export type IInvoices = {
  id: number
  ublVersion: string
  tipoOperacionId: number
  tipoDoc: string
  serie: string
  correlativo: number
  fechaEmision: string
  /** Última edición de la nota desde el POS; la emisión no cambia. */
  editadoEn?: string | null
  formaPagoTipo: string
  formaPagoMoneda: string
  tipoMoneda: string
  fechaRecojo: string
  estadoPago: string
  observaciones: string
  ordenCompraCliente?: string
  sunatCdrZip: string
  sunatXml: string,
  // Listado con sinAdjuntos: en vez del XML/CDR, si existen y qué respondió SUNAT.
  tieneXml?: boolean
  tieneCdr?: boolean
  sunatCode?: string | null
  sunatCdrEstado?: string | null
  s3XmlUrl?: string
  s3CdrUrl?: string
  saldo: number
  sede: {
    nombre: string
  },
  usuario?: {
    id: number
    nombre: string
  } | null
  // Cobranza en campo: vendedor de campo atribuido (se muestra en vez del usuario).
  vendedorCampoId?: number | null
  vendedorCampoNombre?: string | null
  numeroOrdenTrabajo: string
  mtoDescuentoGlobal: number
  mtoOperGravadas: number
  mtoIGV: number
  mtoOperInafectas: number
  s3PdfUrl: string
  valorVenta: number
  totalImpuestos: number
  subTotal: number
  mtoImpVenta: number
  estadoEnvioSunat: string
  /** "SERIE-CORRELATIVO" del comprobante formal en que se convirtió este informal, si ya ocurrió. */
  convertidoA?: string | null
  /** Si se convirtió solo en parte: las líneas que faltan, su total y lo cobrado aún sin aplicar. */
  porConvertir?: { detalles: any[]; total: number; yaCobrado: number } | null
  envioDespacho?: {
    id: number
    comprobanteId: number
    estado: string
    transportista?: string | null
    tipoEnvio?: string | null
    agenciaDestino?: string | null
    direccionDestino?: string | null
    celularDest?: string | null
    nroPaquetes?: number | null
    turnoEnvio?: string | null
    creadoEn?: string
  } | null
  medioPago: any
  clienteId: number
  empresaId: number
  tipDocAfectado: string
  numDocAfectado: string
  motivoId: number
  creadoEn: string
  cliente: {
    id: number
    nombre: string
    nroDoc: string
    persona: string
  }
  detalles: Array<{
    producto: {
      id: number
      descripcion: string
    }
    unidad: string
    descripcion: string
    cantidad: number
    mtoValorUnitario: number
    mtoValorVenta: number
    mtoBaseIgv: number
    porcentajeIgv: number
    igv: number
    totalImpuestos: number
    mtoPrecioUnitario: number
  }>
  leyendas: Array<{
    code: string
    value: string
  }>
  motivo: {
    codigo: string
    descripcion: string
  }
  tipoOperacion: {
    codigo: string
    descripcion: string
  }
  comprobante: string
  sunatErrorMsg?: string | null
  sunatRetriesCount?: number
}


export interface IFormInvoice {
    // Solo presentes al reimprimir o cuando la emisión ya los devolvió; los usa
    // el QR de SUNAT del comprobante impreso.
    fechaEmision?: string | null;
    s3PdfUrl?: string | null;
  sedeId?: number
  comprobante: string
  tipoDoc: string
  tipoOperacionId?: number
  relatedInvoiceId: string
  vuelto: number,
  clienteNombre: string
  medioPago: string
  discount: number
  tipDocAfectado: string,
  motivoId: number,
  motivo: string
  numDocAfectado: string
  observaciones: string
  ordenCompraCliente?: string
  clienteId: number
  detalles: Array<{
    productId: number
    quantity: number
  }>
  currencyCode: string
  // Optional fields for Credit/Detraction/Retention
  cuotas?: Array<{ monto: number, fechaVencimiento: string }>
  formaPagoTipo?: string
}
