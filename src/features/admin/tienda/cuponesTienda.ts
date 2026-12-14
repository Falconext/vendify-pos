/**
 * Cupones de la tienda en el panel (Tienda Virtual → Cupones): formulario,
 * validaciones (las mismas que el backend, para avisar antes de guardar),
 * payload y el estado que se muestra en la lista.
 */
import { normalizarCodigoCupon, type TipoCuponTienda } from '@/features/tiendaCupon/cuponTienda';
import { formatoSoles } from '@/utils/moneda';

export type AlcanceCuponTienda = 'TODO' | 'CATEGORIAS' | 'PRODUCTOS';

/** Cupón como lo devuelve `GET /tienda/cupones`. Fechas: YYYY-MM-DD de Lima. */
export interface CuponTiendaAdmin {
    id: number;
    codigo: string;
    descripcion: string | null;
    tipo: TipoCuponTienda;
    valor: number;
    montoMinimo: number | null;
    descuentoMaximo: number | null;
    fechaInicio: string | null;
    fechaFin: string | null;
    usosMaximos: number | null;
    usosPorCliente: number | null;
    soloPrimeraCompra: boolean;
    activo: boolean;
    alcance: AlcanceCuponTienda;
    categoriaIds: number[];
    productoIds: number[];
    usos: number;
    descuentoOtorgado: number;
}

/** El formulario guarda texto tal como se escribe; se convierte al guardar. */
export interface FormCupon {
    codigo: string;
    descripcion: string;
    tipo: TipoCuponTienda;
    valor: string;
    montoMinimo: string;
    descuentoMaximo: string;
    fechaInicio: string;
    fechaFin: string;
    usosMaximos: string;
    usosPorCliente: string;
    soloPrimeraCompra: boolean;
    activo: boolean;
    alcance: AlcanceCuponTienda;
    categoriaIds: number[];
    productoIds: number[];
}

export const FORM_CUPON_VACIO: FormCupon = {
    codigo: '',
    descripcion: '',
    tipo: 'PORCENTAJE',
    valor: '',
    montoMinimo: '',
    descuentoMaximo: '',
    fechaInicio: '',
    fechaFin: '',
    usosMaximos: '',
    usosPorCliente: '',
    soloPrimeraCompra: false,
    activo: true,
    alcance: 'TODO',
    categoriaIds: [],
    productoIds: [],
};

const texto = (n: number | null | undefined) => (n == null ? '' : String(n));

export function formDesdeCupon(c: CuponTiendaAdmin): FormCupon {
    return {
        codigo: c.codigo,
        descripcion: c.descripcion ?? '',
        tipo: c.tipo,
        valor: c.tipo === 'ENVIO_GRATIS' ? '' : texto(c.valor),
        montoMinimo: texto(c.montoMinimo),
        descuentoMaximo: texto(c.descuentoMaximo),
        fechaInicio: c.fechaInicio ?? '',
        fechaFin: c.fechaFin ?? '',
        usosMaximos: texto(c.usosMaximos),
        usosPorCliente: texto(c.usosPorCliente),
        soloPrimeraCompra: c.soloPrimeraCompra,
        activo: c.activo,
        alcance: c.alcance,
        categoriaIds: [...(c.categoriaIds ?? [])],
        productoIds: [...(c.productoIds ?? [])],
    };
}

const FORMATO_CODIGO = /^[A-Z0-9Ñ_-]{3,30}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const numero = (s: string): number | null => {
    const limpio = String(s ?? '').trim().replace(',', '.');
    if (!limpio) return null;
    const n = Number(limpio);
    return Number.isFinite(n) ? n : NaN;
};

export type ErroresCupon = Partial<Record<keyof FormCupon, string>>;

/** Errores por campo; vacío = se puede guardar. */
export function validarFormCupon(f: FormCupon): ErroresCupon {
    const e: ErroresCupon = {};
    const codigo = normalizarCodigoCupon(f.codigo);
    if (!codigo) e.codigo = 'El código es obligatorio';
    else if (!FORMATO_CODIGO.test(codigo)) e.codigo = 'De 3 a 30 letras, números, guion o guion bajo';

    const valor = numero(f.valor);
    if (f.tipo === 'PORCENTAJE') {
        if (valor == null || Number.isNaN(valor) || valor < 1 || valor > 100) e.valor = 'Entre 1 y 100';
    } else if (f.tipo === 'MONTO_FIJO') {
        if (valor == null || Number.isNaN(valor) || !(valor > 0)) e.valor = 'Debe ser mayor a 0';
    }

    const minimo = numero(f.montoMinimo);
    if (minimo != null && (Number.isNaN(minimo) || minimo < 0)) e.montoMinimo = 'Monto inválido';
    const tope = numero(f.descuentoMaximo);
    if (f.tipo === 'PORCENTAJE' && tope != null && (Number.isNaN(tope) || tope < 0)) e.descuentoMaximo = 'Monto inválido';

    if (f.fechaInicio && !FECHA.test(f.fechaInicio)) e.fechaInicio = 'Fecha inválida';
    if (f.fechaFin && !FECHA.test(f.fechaFin)) e.fechaFin = 'Fecha inválida';
    if (!e.fechaInicio && !e.fechaFin && f.fechaInicio && f.fechaFin && f.fechaFin < f.fechaInicio) {
        e.fechaFin = 'No puede ser anterior al inicio';
    }

    for (const campo of ['usosMaximos', 'usosPorCliente'] as const) {
        const n = numero(f[campo]);
        if (n != null && (Number.isNaN(n) || !Number.isInteger(n) || n < 1)) e[campo] = 'Número entero desde 1';
    }

    if (f.alcance === 'CATEGORIAS' && !f.categoriaIds.length) e.categoriaIds = 'Elige al menos una categoría';
    if (f.alcance === 'PRODUCTOS' && !f.productoIds.length) e.productoIds = 'Elige al menos un producto';
    return e;
}

/** Body de POST/PUT /tienda/cupones. */
export function payloadCupon(f: FormCupon) {
    const n = (s: string) => {
        const v = numero(s);
        return v == null || Number.isNaN(v) ? null : v;
    };
    return {
        codigo: normalizarCodigoCupon(f.codigo),
        descripcion: f.descripcion.trim() || null,
        tipo: f.tipo,
        valor: f.tipo === 'ENVIO_GRATIS' ? 0 : n(f.valor) ?? 0,
        montoMinimo: n(f.montoMinimo),
        descuentoMaximo: f.tipo === 'PORCENTAJE' ? n(f.descuentoMaximo) : null,
        fechaInicio: f.fechaInicio || null,
        fechaFin: f.fechaFin || null,
        usosMaximos: n(f.usosMaximos),
        usosPorCliente: n(f.usosPorCliente),
        soloPrimeraCompra: f.soloPrimeraCompra,
        activo: f.activo,
        alcance: f.alcance,
        categoriaIds: f.alcance === 'CATEGORIAS' ? f.categoriaIds : [],
        productoIds: f.alcance === 'PRODUCTOS' ? f.productoIds : [],
    };
}

export type EstadoCuponLista = 'ACTIVO' | 'INACTIVO' | 'PROGRAMADO' | 'VENCIDO' | 'AGOTADO';

/** Hoy en Lima (YYYY-MM-DD). */
export const hoyLima = (d = new Date()) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(d);

/** Lo que el dueño necesita ver: ¿se puede canjear hoy y, si no, por qué? */
export function estadoCupon(c: CuponTiendaAdmin, hoy = hoyLima()): EstadoCuponLista {
    if (!c.activo) return 'INACTIVO';
    if (c.fechaFin && c.fechaFin < hoy) return 'VENCIDO';
    if (c.usosMaximos != null && c.usos >= c.usosMaximos) return 'AGOTADO';
    if (c.fechaInicio && c.fechaInicio > hoy) return 'PROGRAMADO';
    return 'ACTIVO';
}

export const ETIQUETA_ESTADO: Record<EstadoCuponLista, string> = {
    ACTIVO: 'Activo',
    INACTIVO: 'Inactivo',
    PROGRAMADO: 'Programado',
    VENCIDO: 'Vencido',
    AGOTADO: 'Agotado',
};

/** "10 % de descuento (máx. S/ 40.00)", "S/ 15.00 de descuento", "Envío gratis". */
export function resumenBeneficio(c: Pick<CuponTiendaAdmin, 'tipo' | 'valor' | 'descuentoMaximo'>): string {
    if (c.tipo === 'ENVIO_GRATIS') return 'Envío gratis';
    if (c.tipo === 'MONTO_FIJO') return `${formatoSoles(c.valor)} de descuento`;
    const tope = c.descuentoMaximo ? ` (máx. ${formatoSoles(c.descuentoMaximo)})` : '';
    return `${Number(c.valor)} % de descuento${tope}`;
}

/** Condiciones en una línea: mínimo, vigencia, alcance, usos. */
export function resumenCondiciones(c: CuponTiendaAdmin): string[] {
    const partes: string[] = [];
    if (c.montoMinimo) partes.push(`Compra mínima ${formatoSoles(c.montoMinimo)}`);
    const fecha = (iso: string) => iso.split('-').reverse().join('/');
    if (c.fechaInicio && c.fechaFin) partes.push(`Del ${fecha(c.fechaInicio)} al ${fecha(c.fechaFin)}`);
    else if (c.fechaFin) partes.push(`Hasta el ${fecha(c.fechaFin)}`);
    else if (c.fechaInicio) partes.push(`Desde el ${fecha(c.fechaInicio)}`);
    if (c.alcance === 'CATEGORIAS') partes.push(`${c.categoriaIds.length} categoría${c.categoriaIds.length === 1 ? '' : 's'}`);
    if (c.alcance === 'PRODUCTOS') partes.push(`${c.productoIds.length} producto${c.productoIds.length === 1 ? '' : 's'}`);
    if (c.usosPorCliente) partes.push(`${c.usosPorCliente} uso${c.usosPorCliente === 1 ? '' : 's'} por cliente`);
    if (c.soloPrimeraCompra) partes.push('Solo primera compra');
    return partes;
}

/** Normaliza la fila de la API (Decimal como string, arrays nulos). */
export function normalizarCuponAdmin(raw: Record<string, unknown>): CuponTiendaAdmin {
    const n = (v: unknown) => (v == null || v === '' ? null : Number(v));
    const tipo = raw.tipo === 'MONTO_FIJO' || raw.tipo === 'ENVIO_GRATIS' ? raw.tipo : 'PORCENTAJE';
    const alcance = raw.alcance === 'CATEGORIAS' || raw.alcance === 'PRODUCTOS' ? raw.alcance : 'TODO';
    return {
        id: Number(raw.id),
        codigo: String(raw.codigo ?? ''),
        descripcion: raw.descripcion ? String(raw.descripcion) : null,
        tipo,
        valor: Number(raw.valor ?? 0),
        montoMinimo: n(raw.montoMinimo),
        descuentoMaximo: n(raw.descuentoMaximo),
        fechaInicio: raw.fechaInicio ? String(raw.fechaInicio).slice(0, 10) : null,
        fechaFin: raw.fechaFin ? String(raw.fechaFin).slice(0, 10) : null,
        usosMaximos: n(raw.usosMaximos),
        usosPorCliente: n(raw.usosPorCliente),
        soloPrimeraCompra: raw.soloPrimeraCompra === true,
        activo: raw.activo !== false,
        alcance,
        categoriaIds: Array.isArray(raw.categoriaIds) ? raw.categoriaIds.map(Number) : [],
        productoIds: Array.isArray(raw.productoIds) ? raw.productoIds.map(Number) : [],
        usos: Number(raw.usos ?? 0),
        descuentoOtorgado: Number(raw.descuentoOtorgado ?? 0),
    };
}
