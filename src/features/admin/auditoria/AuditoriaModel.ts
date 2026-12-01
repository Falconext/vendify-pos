export interface RegistroAuditoria {
    id: number;
    usuarioId: number | null;
    usuarioNombre: string;
    modulo: string;
    accion: string;
    entidad: string | null;
    entidadId: string | null;
    descripcion: string;
    antes: Record<string, unknown> | null;
    despues: Record<string, unknown> | null;
    ip: string | null;
    creadoEn: string;
}

export interface PaginacionAuditoria {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

export interface FiltrosAuditoria {
    fechaInicio: string;
    fechaFin: string;
    modulo: string;
    usuarioId: string;
}

export const MODULOS: Record<string, { nombre: string; icono: string }> = {
    COMPROBANTES: { nombre: 'Comprobantes', icono: 'solar:bill-list-linear' },
    PRODUCTOS: { nombre: 'Productos y precios', icono: 'solar:tag-price-linear' },
    INVENTARIO: { nombre: 'Stock', icono: 'solar:box-linear' },
    CAJA: { nombre: 'Caja', icono: 'solar:wallet-money-linear' },
    USUARIOS: { nombre: 'Usuarios y permisos', icono: 'solar:users-group-two-rounded-linear' },
    CONFIGURACION: { nombre: 'Configuración', icono: 'solar:settings-linear' },
    CLIENTES: { nombre: 'Clientes', icono: 'solar:user-linear' },
    PROVEEDORES: { nombre: 'Proveedores', icono: 'solar:delivery-linear' },
};

export const nombreModulo = (codigo: string) => MODULOS[codigo]?.nombre ?? codigo;

/** Acciones que quitan o anulan algo: van resaltadas en la lista. */
const ACCIONES_DELICADAS = new Set(['ELIMINAR', 'ANULAR', 'RECHAZAR']);
export const esDelicada = (accion: string) => ACCIONES_DELICADAS.has(accion);

/** Cómo se llama cada campo guardado en el antes/después. */
const CAMPOS: Record<string, string> = {
    descripcion: 'Nombre',
    nombre: 'Nombre',
    codigo: 'Código',
    precioUnitario: 'Precio',
    precioSede: 'Precio de la sede',
    precioOfertaSede: 'Precio de oferta de la sede',
    costoFijo: 'Costo',
    precioOferta: 'Precio de oferta',
    stock: 'Stock',
    estado: 'Estado',
    tipoDoc: 'Tipo de documento',
    serie: 'Serie',
    correlativo: 'Número',
    mtoImpVenta: 'Total',
    tipoMoneda: 'Moneda',
    estadoEnvioSunat: 'Estado en SUNAT',
    estadoPago: 'Estado de pago',
    tipoMovimiento: 'Movimiento',
    monto: 'Monto',
    categoriaGasto: 'Categoría',
    descripcionGasto: 'Detalle',
    metodoPago: 'Medio de pago',
    estadoAprobacion: 'Aprobación',
    email: 'Correo',
    rol: 'Rol',
    permisos: 'Permisos de módulos',
    password: 'Contraseña',
    sedeId: 'Sede',
    bloquearEdicionPrecioVenta: 'No puede editar precios',
    ocultarPrecioCosto: 'No ve los costos',
    ocultarPedidosEcommerce: 'No ve pedidos de la tienda',
    convertirEnSupervisor: 'Es supervisor',
    noPermitirVentaProductosGratuitos: 'No puede vender productos gratis',
    restringirTransferenciasASuSede: 'Solo transfiere desde su sede',
    bloquearCrearEliminarProductos: 'No puede crear ni eliminar productos',
    bloquearDescuentos: 'No puede dar descuentos',
    soloImagenesProductos: 'Solo edita imágenes de productos',
    puedeAnularComprobantes: 'Puede anular comprobantes',
    soloNotasPedido: 'Solo emite notas de pedido',
    inventarioSoloLectura: 'Inventario solo lectura',
    datosCourierProtegidos: 'Datos de courier protegidos',
    jefeReparto: 'Jefe de reparto',
    nombreComercial: 'Nombre comercial',
    direccion: 'Dirección',
    yapeNumero: 'Número de Yape',
    yapeQrUrl: 'QR de Yape',
    plinNumero: 'Número de Plin',
    plinQrUrl: 'QR de Plin',
    bancoNombre: 'Banco',
    banco: 'Banco',
    numeroCuenta: 'Número de cuenta',
    cci: 'CCI',
    titular: 'Titular',
    moneda: 'Moneda',
    activo: 'Activo',
    cuentaDetraccionBN: 'Cuenta de detracciones',
    mediosPagoExtra: 'Medios de pago',
    criterioIgvVentas: 'Criterio de IGV',
    preciosSinIgv: 'Precios sin IGV',
    permitirVentaSinStock: 'Vender sin stock',
    permitirStockNegativo: 'Stock negativo',
    requiereAprobacionGastos: 'Los gastos requieren aprobación',
    requiereAprobacionCompras: 'Las compras requieren aprobación',
    requiereCajaParaEmitir: 'Caja obligatoria para vender',
    usuarioPse: 'Usuario de facturación (PSE)',
    contrasenaPse: 'Contraseña de facturación (PSE)',
    sunatClientId: 'Credencial SUNAT (id)',
    sunatClientSecret: 'Credencial SUNAT (clave)',
    shalomEmail: 'Cuenta de Shalom',
    shalomPassword: 'Contraseña de Shalom',
    slugTienda: 'Dirección web de la tienda',
    dominioTienda: 'Dominio propio',
    whatsappTienda: 'WhatsApp de la tienda',
    aceptaEfectivo: 'Pago en efectivo',
    tiendaExigePago: 'Exigir pago antes del pedido',
    tiendaAdelantoMinimoPct: 'Adelanto mínimo (%)',
    aceptaEnvio: 'Envío a domicilio',
    aceptaRecojo: 'Recojo en tienda',
    couriersTienda: 'Agencias de envío',
    costoEnvioFijo: 'Costo de envío',
    envioGratisDesdeSoles: 'Envío gratis desde',
    envioACoordinar: 'Envío a coordinar',
    envioSoloZonas: 'Envío solo a zonas',
    zonasEnvio: 'Zonas de envío',
    minimoCompra: 'Compra mínima',
    tiendaVentaSinStock: 'Vender sin stock en la tienda',
    tiendaOcultarAgotados: 'Ocultar agotados',
    esPrincipal: 'Sede principal',
    permiteFacturacion: 'Emite comprobantes',
    nroDoc: 'Documento',
    persona: 'Tipo',
};

export const nombreCampo = (campo: string) => CAMPOS[campo] ?? campo;

/** Un valor guardado, dicho como lo leería el dueño. */
export function textoValor(valor: unknown): string {
    if (valor === null || valor === undefined || valor === '') return '—';
    if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
    if (Array.isArray(valor)) {
        if (valor.length === 0) return 'Ninguno';
        return valor.every((v) => typeof v !== 'object' || v === null)
            ? valor.join(', ')
            : `${valor.length} elemento${valor.length === 1 ? '' : 's'}`;
    }
    if (typeof valor === 'object') return JSON.stringify(valor);
    // `permisos` se guarda como texto JSON: '["caja","comprobantes"]'.
    if (typeof valor === 'string' && /^\[.*\]$/.test(valor.trim())) {
        try {
            const lista = JSON.parse(valor);
            if (Array.isArray(lista)) return textoValor(lista);
        } catch {
            /* se muestra tal cual */
        }
    }
    return String(valor);
}

/** Campos que son plata: se muestran con dos decimales. */
const MONTOS = new Set([
    'precioUnitario',
    'precioSede',
    'precioOfertaSede',
    'costoFijo',
    'precioOferta',
    'mtoImpVenta',
    'monto',
    'costoEnvioFijo',
    'envioGratisDesdeSoles',
    'minimoCompra',
]);

/** El valor de un campo: los montos con sus decimales, el resto como `textoValor`. */
export function textoCampo(campo: string, valor: unknown): string {
    if (MONTOS.has(campo) && valor !== null && valor !== undefined && valor !== '' && !Number.isNaN(Number(valor))) {
        return Number(valor).toFixed(2);
    }
    return textoValor(valor);
}

export interface FilaCambio {
    campo: string;
    etiqueta: string;
    antes: string;
    despues: string;
}

/** El antes y el después, campo por campo, para la tabla del detalle. */
export function filasDeCambio(registro: Pick<RegistroAuditoria, 'antes' | 'despues'>): FilaCambio[] {
    const antes = registro.antes ?? {};
    const despues = registro.despues ?? {};
    const campos = [...new Set([...Object.keys(antes), ...Object.keys(despues)])];
    return campos.map((campo) => ({
        campo,
        etiqueta: nombreCampo(campo),
        antes: registro.antes ? textoCampo(campo, antes[campo]) : '—',
        despues: registro.despues ? textoCampo(campo, despues[campo]) : '—',
    }));
}

const FORMATO_FECHA = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
});

/** Fecha y hora en Lima, sin depender de la zona del navegador. */
export function fechaHoraLima(iso: string): string {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : FORMATO_FECHA.format(d);
}
