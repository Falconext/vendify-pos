export interface Auth {
    token: string
    refreshToken: string
    user: IUser
}

export type TipoSede = 'PUNTO_DE_VENTA' | 'ALMACEN';

export interface ISede {
    id: number
    nombre: string
    codigo: string | null
    tipo: TipoSede
    esPrincipal: boolean
    /** Permite facturar aunque la sede sea tipo ALMACEN. */
    permiteFacturacion?: boolean
    activo: boolean
    /** Dirección propia del local (puede diferir de la fiscal del RUC). */
    direccion?: string | null
    /** false = el usuario entra a la sede pero no emite ventas ahí. */
    puedeVender?: boolean
}

export interface IUser {
    id: number
    nombre: string
    email: string
    rol: 'ADMIN_SISTEMA' | 'ADMIN_EMPRESA' | 'USUARIO_EMPRESA' | 'RESELLER'
    empresaId: any
    resellerId?: number
    estado: string
    empresa: any
    usuario: any
    permisos?: string[]
    sedes?: ISede[]
    subModulos?: { id: number; codigo: string; nombre: string; moduloId: number }[]
    sistemaNegocio?: string | null
    sistemaProducto?: string | null
    // Permiso opt-in: el admin lo ACTIVA para dar una capacidad
    // (anular/eliminar comprobantes), no para restringir.
    puedeAnularComprobantes?: boolean
    /** Solo gestiona fotos de productos. */
    soloImagenesProductos?: boolean
    // Reparto propio (ver utils/rolReparto.ts).
    /** Ve el panel del jefe de reparto y asigna pedidos. */
    jefeReparto?: boolean
    /** Vinculado a un repartidor: es motorizado y solo ve sus entregas. */
    repartidorId?: number | null
    repartidor?: { id: number; nombre: string } | null
    /** No da descuentos por línea ni globales. */
    bloquearDescuentos?: boolean
    // Restricciones de asesor (ver utils/asesorComercial.ts).
    ocultarCodigosCourier?: boolean
    ocultarPedidosConvertidos?: boolean
    exigirNroOperacion?: boolean
    sinPanelesDespacho?: boolean
    sinFechaRetroactiva?: boolean
    // Reparto propio (ver utils/rolReparto.ts).
    /** Ve el panel del jefe de reparto y asigna pedidos. */
    bloquearEstadoDespacho?: boolean
}

export interface IResponse {
    code: number;
    data: any;
    total?: number;
    message: string
    status: number
}

export interface IEmail {
    correo: string
}
