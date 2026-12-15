// ─── Types ───────────────────────────────────────────────────────────────────

export interface OtroIngreso {
    concepto: string;
    tipo: string;
    monto: number;
}

export interface ProductoSinCosto {
    productoId: number;
    nombre: string;
    unidades: number;
    ingreso: number;
}

/** Compra sin productos del catálogo (gasolina, comida…), con su marca de "solo IGV". */
export interface CompraSinProducto {
    id: number;
    documento: string;
    proveedor: string;
    fecha: string;
    /** Soles, sin IGV. */
    neto: number;
    igv: number;
    /** La empresa no la pagó: solo se registra por su crédito de IGV. */
    soloCreditoIgv: boolean;
}

/** GET analisis-financiero/gastos-envio: lo pagado por envíos (EnvioDespacho.costoCourier). */
export interface GastoEnvioGrupo { nombre: string; envios: number; monto: number }
export interface GastosEnvioResumen {
    periodo: { fechaInicio: string; fechaFin: string };
    motorizados: { monto: number; envios: number; porRepartidor: GastoEnvioGrupo[] };
    fletes: { monto: number; envios: number; porCourier: GastoEnvioGrupo[] };
    total: number;
    enviosSinPago: number;
}

export interface PnlResponse {
    periodo: {
        mes: number;
        anio: number;
        label: string;
        tipo?: 'mes' | 'dia' | 'rango';
        fechaInicio?: string;
        fechaFin?: string;
    };
    /** Ventas sin IGV (valor de venta) de todos los documentos, incluidas notas de venta. */
    ventasNetas: number;
    /** Ventas totales cobradas, con IGV. */
    ventasConIgv?: number;
    /** Criterio del IGV configurado por la empresa (Configuración → Análisis financiero). */
    criterioIgv?: 'ELECTRONICOS' | 'TODOS' | 'NINGUNO';
    criterioIgvLabel?: string;
    /** IGV incluido en las ventas del período. */
    igvVentas?: number;
    costoBaseProductos: number;
    costosFijosProducto: number;
    costoMercaderia: number;
    unidadesVendidas: number;
    lineasProducto: number;
    lineasServicio: number;
    /** Productos vendidos cuya ficha tiene costo 0 (entran al P&L con costo cero). */
    productosSinCosto?: ProductoSinCosto[];
    gananciaBruta: number;
    margenBruto: number;
    otrosIngresos: number;
    otrosIngresosDetalle: OtroIngreso[];
    gastosTotales: number;
    gastoPublicidad: number;
    gastosPorCategoria: Array<{ categoria: string; etiqueta: string | null; monto: number }>;
    /** Lo pagado por envíos del período (plan con Gastos de envío). Ya está en gastosTotales. */
    gastosEnvioDespacho?: number;
    /** Hay envíos pagados y además gastos "Envíos" anotados a mano. */
    avisoEnviosManual?: boolean;
    /**
     * Gastos marcados como "de toda la empresa" (sin sede) que NO están sumados
     * arriba porque se está viendo una sede concreta. 0 en la vista consolidada.
     */
    gastosEmpresa?: number;
    /** Compras de consumo propio (Compra.esGasto) del período, netas de IGV. Ya suman en gastosTotales. */
    comprasConsumo?: number;
    /** IGV de esas compras (crédito fiscal, no gasto). */
    comprasConsumoIgv?: number;
    comprasConsumoCantidad?: number;
    /** Facturas registradas solo por su crédito de IGV: NO están en los gastos; su IGV sí es crédito. */
    comprasSoloIgv?: { cantidad: number; igv: number; neto: number };
    /** Compras sin productos del período (consumo y solo IGV), para revisarlas una por una. */
    comprasSinProducto?: CompraSinProducto[];
    /** IGV del mes frente a SUNAT: cobrado en electrónicos vs crédito fiscal de compras con factura. */
    igvSunat?: {
        cobrado: number;
        creditoCompras: number;
        comprasConFactura: number;
        aPagar: number;
        saldoAFavor: number;
        ahorro: number;
    };
    gananciaNeta: number;
    margenNeto: number;
    resumenDiario: RentabilidadDia[];
    /** Todos los días del período hasta hoy. Opcional: backend anterior no lo trae. */
    utilidadDiaria?: DiaUtilidad[];
    utilidadDiariaTotal?: TotalUtilidad;
    comparacion: {
        mesAnterior: { gananciaNeta: number; margenNeto: number; otrosIngresos: number } | null;
        variacionMonto: number | null;
        variacionPorcentaje: number | null;
    };
}

/** Un día del reporte de utilidad diaria (incluye días sin venta, en cero). */
export interface DiaUtilidad {
    fecha: string;
    ventasNetas: number;
    costoMercaderia: number;
    gananciaBruta: number;
    margenBruto: number;
    publicidad: number;
    otrosGastos: number;
    gastosOperativos: number;
    gananciaNeta: number;
    margenNeto: number;
    pedidos: number;
}

export interface TotalUtilidad {
    ventasNetas: number;
    costoMercaderia: number;
    gananciaBruta: number;
    margenBruto: number;
    gastosOperativos: number;
    gananciaNeta: number;
    margenNeto: number;
    pedidos: number;
    diasConVenta: number;
    diasSinVenta: number;
    /** Ganancia neta del período − suma de los días (otros ingresos, gastos sin día). */
    ajustesSinDia: number;
    gananciaNetaPeriodo: number;
}

export interface RentabilidadDia {
    fecha: any;
    ventasNetas: number;
    costoMercaderia: number;
    gananciaBruta: number;
    margenBruto: number;
    publicidad: number;
    otrosGastos: number;
    gastosOperativos: number;
    gananciaNeta: number;
    margenNeto: number;
    pedidos: number;
    roas: number | null;
    costoPublicidadPorPedido: number | null;
}

export interface EvolucionPoint {
    mes: number;
    anio: number;
    label: string;
    ventasNetas: number;
    gananciaBruta: number;
    gananciaNeta: number;
}

export interface GastoOperativo {
    id: number;
    mes: number;
    anio: number;
    fecha: string | null;
    recurrenteDiario: boolean;
    fechaInicio: string | null;
    fechaFin: string | null;
    categoria: string;
    etiqueta: string | null;
    monto: number;
    moneda?: string | null;
    tipoCambio?: number | string | null;
    cuentaBancariaId?: number | null;
    medioPago?: string | null;
    proveedor?: string | null;
    numeroDocumento?: string | null;
    numeroOperacion?: string | null;
    descripcion: string | null;
    creadoEn: string;
    // Gastos que vienen de la CAJA (MovimientoCaja EGRESO). Se muestran en su
    // propio bloque y en solo lectura: se corrigen en Caja, no acá.
    origen?: 'OPERATIVO' | 'CAJA';
    editable?: boolean;
    sedeNombre?: string | null;
    usuarioNombre?: string | null;
}

/** Un gasto es de caja chica (solo lectura) si el backend lo marcó así. */
export const esGastoDeCaja = (g: GastoOperativo): boolean =>
    g.origen === 'CAJA' || g.editable === false;

export interface IngresoManual {
    id: number;
    concepto: string;
    tipo: string;
    monto: number;
    fecha: string;
    descripcion?: string | null;
    creadoEn: string;
}

export interface IngresoFormData {
    concepto: string;
    tipo: string;
    monto: number;
    fecha: string;
    descripcion?: string;
}

export const TIPOS_INGRESO = [
    { key: 'SUSCRIPCION', label: 'Suscripción',      icon: 'solar:refresh-circle-bold-duotone',        esFinanciamiento: false },
    { key: 'VENTA',       label: 'Venta',             icon: 'solar:bag-bold-duotone',                   esFinanciamiento: false },
    { key: 'OTROS',       label: 'Otros',             icon: 'solar:box-bold-duotone',                   esFinanciamiento: false },
    { key: 'PRESTAMO',    label: 'Préstamo',          icon: 'solar:hand-money-bold-duotone',            esFinanciamiento: true  },
    { key: 'INVERSION',   label: 'Inversión',         icon: 'solar:graph-up-bold-duotone',              esFinanciamiento: true  },
    { key: 'CAPITAL',     label: 'Capital adicional', icon: 'solar:dollar-minimalistic-bold-duotone',   esFinanciamiento: true  },
] as const;

export const TIPOS_FINANCIAMIENTO = ['PRESTAMO', 'INVERSION', 'CAPITAL'] as const;

export function esFinanciamiento(tipo: string): boolean {
    return (TIPOS_FINANCIAMIENTO as readonly string[]).includes(tipo);
}

export interface GastoFormData {
    mes: number;
    anio: number;
    /** null / undefined = gasto de toda la empresa (no se carga a una sede). */
    sedeId?: number | null;
    fecha?: string;
    recurrenteDiario?: boolean;
    fechaInicio?: string;
    fechaFin?: string;
    categoria: string;
    etiqueta?: string;
    monto: number;
    moneda?: string;
    tipoCambio?: number;
    cuentaBancariaId?: number;
    medioPago?: string;
    proveedor?: string;
    numeroDocumento?: string;
    numeroOperacion?: string;
    descripcion?: string;
}

export const MEDIOS_PAGO_GASTO = [
    { key: 'TRANSFERENCIA', label: 'Transferencia' },
    { key: 'TARJETA',       label: 'Tarjeta' },
    { key: 'EFECTIVO',      label: 'Efectivo' },
    { key: 'YAPE',          label: 'Yape' },
    { key: 'PLIN',          label: 'Plin' },
] as const;

export function formatMonto(value: number, moneda?: string | null): string {
    const simbolo = moneda === 'USD' ? 'US$' : 'S/';
    return `${simbolo} ${value.toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

// ─── Constants ────────────────────────────────────────────────────────────────

export const CATEGORIAS_FIJAS = [
    { key: 'PUBLICIDAD',      label: 'Publicidad',     icon: 'solar:target-bold-duotone' },
    { key: 'SUELDOS',         label: 'Sueldos',        icon: 'solar:users-group-rounded-bold-duotone' },
    { key: 'ENVIOS',          label: 'Envíos',         icon: 'solar:delivery-bold-duotone' },
    { key: 'COMISIONES',      label: 'Comisiones',     icon: 'solar:card-bold-duotone' },
    { key: 'ALQUILER',        label: 'Alquiler',       icon: 'solar:home-bold-duotone' },
    { key: 'OTROS',           label: 'Otros',          icon: 'solar:box-bold-duotone' },
    { key: 'PERSONALIZADA',   label: 'Personalizada',  icon: 'solar:tag-bold-duotone' },
] as const;

export type CategoriaKey = typeof CATEGORIAS_FIJAS[number]['key'];

// ─── Helpers ─────────────────────────────────────────────────────────────────

// Categoría virtual del P&L: compras de consumo propio (no es un GastoOperativo).
export const CATEGORIA_COMPRAS = 'COMPRAS';
// Categoría virtual del P&L: lo pagado por envíos (Pago del flete / Pago al
// courier), con la característica `tieneGastosEnvio` del plan.
export const CATEGORIA_ENVIOS_DESPACHO = 'ENVIOS_DESPACHO';
export const AVISO_ENVIOS_MANUAL = "También tienes gastos 'Envíos' anotados a mano: revisa que no sean los mismos fletes.";

export function getCategoriaLabel(key: string): string {
    if (key === CATEGORIA_COMPRAS) return 'Compra';
    if (key === CATEGORIA_ENVIOS_DESPACHO) return 'Envíos (flete y motorizados)';
    const found = CATEGORIAS_FIJAS.find(c => c.key === key);
    return found ? found.label : key;
}

export function getCategoriaIcon(key: string): string {
    if (key === CATEGORIA_COMPRAS) return 'solar:cart-large-2-bold-duotone';
    if (key === CATEGORIA_ENVIOS_DESPACHO) return 'solar:scooter-bold-duotone';
    const found = CATEGORIAS_FIJAS.find(c => c.key === key);
    return found ? found.icon : 'solar:box-bold-duotone';
}

export function formatCurrency(value: number): string {
    return `S/ ${value.toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

export function formatPercent(value: number): string {
    return `${Math.abs(value).toFixed(1)}%`;
}

export function formatDate(value: string): string {
    const [year, month, day] = value.slice(0, 10).split('-');
    return `${day}/${month}/${year}`;
}

export const MESES_LABELS = [
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

export function getMesLabel(mes: number): string {
    return MESES_LABELS[mes - 1] ?? String(mes);
}

export function getMesFullLabel(mes: number): string {
    const full = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
    ];
    return full[mes - 1] ?? String(mes);
}
