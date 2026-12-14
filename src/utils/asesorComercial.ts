import { useAuthStore } from "@/zustand/auth";

/**
 * Restricciones de asesor (pedido de PUNTO FERRETERO 05-12, "Requerimientos de
 * actualización del aplicativo Krezka"). Cada una es una marca propia del
 * usuario en Usuarios, apagada por defecto: ninguna empresa cambia hasta que su
 * administrador la active. Solo valen para USUARIO_EMPRESA; el administrador
 * nunca queda recortado. Espejo de la app (src/utils/asesorComercial.ts); el
 * servidor exige la fecha y el N° de operación (restricciones-asesor.ts).
 */
type UsuarioAsesor = {
    rol?: string | null;
    ocultarCodigosCourier?: boolean | null;
    ocultarPedidosConvertidos?: boolean | null;
    exigirNroOperacion?: boolean | null;
    sinPanelesDespacho?: boolean | null;
    sinFechaRetroactiva?: boolean | null;
} | null | undefined;

type Marca = 'ocultarCodigosCourier' | 'ocultarPedidosConvertidos' | 'exigirNroOperacion' | 'sinPanelesDespacho' | 'sinFechaRetroactiva';

const tiene = (u: UsuarioAsesor, marca: Marca): boolean =>
    String(u?.rol ?? '').toUpperCase() === 'USUARIO_EMPRESA' && !!u?.[marca];

/** "Ocultar datos del courier": no ve código, N° de orden, tipo de paquete ni clave. */
export const ocultaCodigosCourier = (u: UsuarioAsesor): boolean => tiene(u, 'ocultarCodigosCourier');

/** "Ocultar pedidos ya convertidos": ve la nota de venta, no el pedido que la originó. */
export const ocultaPedidosConvertidos = (u: UsuarioAsesor): boolean => tiene(u, 'ocultarPedidosConvertidos');

/** "Exigir N° de operación en adelantos". */
export const exigeNroOperacion = (u: UsuarioAsesor): boolean => tiene(u, 'exigirNroOperacion');

/**
 * "Sin paneles de despacho": sin Couriers, guías de remisión ni editar un
 * despacho ya creado (coordinar uno nuevo sí). El Panel de ventas sí lo ve,
 * con sus ventas y sin las herramientas de logística (PUNTO FERRETERO 10-12).
 */
export const sinPanelesDespacho = (u: UsuarioAsesor): boolean => tiene(u, 'sinPanelesDespacho');

/** "Sin fechas pasadas": emite con la fecha de hoy. */
export const sinFechaRetroactiva = (u: UsuarioAsesor): boolean => tiene(u, 'sinFechaRetroactiva');

export function useRestriccionesAsesor() {
    const auth = useAuthStore((s: any) => s.auth);
    return {
        ocultarCodigos: ocultaCodigosCourier(auth),
        ocultarConvertidos: ocultaPedidosConvertidos(auth),
        pideOperacion: exigeNroOperacion(auth),
        sinPaneles: sinPanelesDespacho(auth),
        sinFechaPasada: sinFechaRetroactiva(auth),
    };
}

/**
 * ¿Se le esconde esta nota de pedido? Cuando administración ya la convirtió por
 * completo, ve solo la nota de venta que salió de ella (sigue a su nombre).
 * Convertida en parte, todavía tiene saldo: se queda.
 */
export function ocultarPedidoConvertido(
    item: { tipoDoc?: unknown; convertidoA?: string | null; porConvertir?: any; estadoEnvioSunat?: string | null } | null | undefined,
    asesor: boolean,
): boolean {
    if (!asesor || !item) return false;
    if (!['NP', 'OT'].includes(String(item.tipoDoc))) return false;
    return Boolean(item.convertidoA) && !item.porConvertir && item.estadoEnvioSunat !== 'ANULADO';
}

/** Medios que dejan número de operación (todo menos efectivo y crédito). */
export function medioConOperacion(medio: string | null | undefined): boolean {
    const m = String(medio ?? '').trim().toUpperCase();
    return m !== '' && !['EFECTIVO', 'CREDITO', 'CRÉDITO', 'MIXTO'].includes(m);
}

/**
 * ¿La referencia del pago es un N° de operación de verdad? Sin número, el
 * servidor guarda el propio documento ("NV01-169", "NV-ENVIO-12"): eso no
 * cuenta. Espejo de `esOperacionReal` (pos-bd `src/pago/nro-operacion-unico.ts`).
 */
export function operacionReal(valor: string | null | undefined): string | null {
    const ref = String(valor ?? '').trim();
    const mayus = ref.toUpperCase();
    if (!ref) return null;
    if (/^([A-Z0-9]{2,3}-)?[A-Z][A-Z0-9]{3}-\d+$/.test(mayus)) return null;
    if (/^[A-Z0-9]{2,3}-ENVIO-\d+$/.test(mayus)) return null;
    return mayus.replace(/[^A-Z0-9]/g, '').length >= 4 ? ref : null;
}

/** ¿A esta línea de cobro le falta el N° de operación? */
export function faltaOperacion(
    u: UsuarioAsesor,
    linea: { method?: string | null; amount?: number | null; referencia?: string | null },
): boolean {
    return exigeNroOperacion(u)
        && Number(linea.amount ?? 0) > 0
        && medioConOperacion(linea.method)
        && !operacionReal(linea.referencia);
}

export const AVISO_OPERACION = 'Escribe el N° de operación del pago (lo cruza administración con el banco).';

/**
 * Pantallas que "Sin paneles de despacho" quita: Couriers y las guías de
 * remisión. El Panel de ventas ya no (PUNTO FERRETERO 10-12): lo ve sin logística.
 */
export function esRutaDePanel(ruta: string | null | undefined): boolean {
    const r = String(ruta ?? '').split(/[?#]/)[0].replace(/\/+$/, '');
    return r === '/administrador/ventas/couriers'
        || r.startsWith('/administrador/facturacion/guia-remision')
        || r.startsWith('/administrador/guia-remision');
}
