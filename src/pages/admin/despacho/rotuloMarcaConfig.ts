import { quienLleva, type DatosRotulo } from './RotuloTicket';
import { documentoReal } from './RotuloEnvio100x150';

/**
 * Rótulo de envío con el diseño de la empresa: media hoja A4 (210×148 mm), dos
 * por hoja. Pedido GONBAQUI (13-11): lo armaban a mano en una hoja de cálculo
 * con su logo arriba, su franja de contacto abajo y, al centro, nombre y
 * apellido, destino, DNI, la agencia o el repartidor que lo lleva y "FRÁGIL".
 *
 * Se guarda en la empresa (`Empresa.rotuloConfig`, PUT /empresa/mia): el mismo
 * diseño en todos sus equipos.
 */
export interface RotuloMarcaConfig {
    /** 'marca': logo + franja de color armados por el sistema. 'fondo': la imagen de la empresa ocupa todo el rótulo. */
    modo: 'marca' | 'fondo';
    /** Imagen del diseño (data URL), media hoja A4 horizontal. */
    fondo?: string;
    colorBarra: string;
    /** Primera línea de la franja (rubros, eslogan). */
    pie: string;
    /** Segunda línea de la franja (WhatsApp, redes). */
    contacto: string;
    mostrarDni: boolean;
    mostrarDestino: boolean;
    mostrarAgencia: boolean;
    /** Con qué courier va (Shalom, Olva, inDrive), resaltado junto a la agencia. GONBAQUI 14-11. */
    mostrarCourier: boolean;
    mostrarCelular: boolean;
    /** Texto destacado al pie de los datos ("FRÁGIL"); vacío = no va. */
    destacado: string;
}

export const ROTULO_MARCA_DEFAULT: RotuloMarcaConfig = {
    modo: 'marca',
    fondo: '',
    colorBarra: '#1d4ed8',
    pie: '',
    contacto: '',
    mostrarDni: true,
    mostrarDestino: true,
    mostrarAgencia: true,
    mostrarCourier: true,
    mostrarCelular: false,
    destacado: 'FRÁGIL',
};

/** Lo guardado en la empresa sobre los valores por defecto; sin nada, null. */
export function rotuloMarcaDesdeEmpresa(raw: unknown): RotuloMarcaConfig | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const c = raw as Partial<RotuloMarcaConfig>;
    return {
        ...ROTULO_MARCA_DEFAULT,
        ...c,
        modo: c.modo === 'fondo' ? 'fondo' : 'marca',
        colorBarra: /^#[0-9a-f]{6}$/i.test(String(c.colorBarra ?? '')) ? String(c.colorBarra) : ROTULO_MARCA_DEFAULT.colorBarra,
    };
}

export interface LineasRotuloMarca {
    nombre: string;
    dni: string;
    /** Ciudad o distrito, en grande. */
    destino: string;
    /** Departamento - provincia - distrito o dirección, en chico. */
    destinoDetalle: string;
    /** Con qué courier o repartidor va: "SHALOM PRO", "INDRIVE". */
    courier: string;
    /** A qué agencia llega: "AGENCIA BAMBAMARCA". */
    agencia: string;
    celular: string;
    destacado: string;
}

const limpio = (t?: string | null) => String(t ?? '').replace(/\s+/g, ' ').trim();
const mayus = (t?: string | null) => limpio(t).toUpperCase();

/** Del "CAJAMARCA - HUALGAYOC - BAMBAMARCA" de Shalom, el último tramo es la ciudad. */
const ultimoTramo = (ubicacion: string) => {
    const partes = ubicacion.split(/\s*[-/,]\s*/).map((p) => p.trim()).filter(Boolean);
    return partes[partes.length - 1] ?? '';
};

export function lineasRotuloMarca(d: DatosRotulo, cfg: RotuloMarcaConfig): LineasRotuloMarca {
    const enAgencia = d.destino === 'AGENCIA' || (!d.destino && Boolean(d.agenciaNombre));
    const ubicacion = limpio(d.ubicacion);
    const agenciaNombre = mayus(d.agenciaNombre);
    // Envío marcado "a domicilio" pero sin distrito ni dirección y con agencia
    // escrita: el paquete va a esa agencia, y es lo que el rótulo debe decir.
    const vaAAgencia = enAgencia || (Boolean(agenciaNombre) && !limpio(d.distrito) && !limpio(d.direccion));
    const destino = vaAAgencia
        ? mayus(ultimoTramo(ubicacion) || d.agenciaNombre || d.distrito)
        : mayus(d.distrito || ultimoTramo(ubicacion) || d.direccion);
    // En agencia, la ruta completa; en reparto local, la dirección de entrega.
    const destinoDetalle = vaAAgencia ? mayus(ubicacion) : mayus(d.direccion);
    // La ruta "DPTO - PROV - DIST" solo la arma el catálogo de agencias de
    // Shalom: si no se eligió courier, igual se sabe con quién va.
    const courier = mayus(quienLleva(d)) || (vaAAgencia && ubicacion ? 'SHALOM' : '');
    const agencia = vaAAgencia && agenciaNombre ? `AGENCIA ${agenciaNombre.replace(/^AGENCIA\s+/, '')}` : '';
    const dni = documentoReal(d.dniDestinatario);
    return {
        nombre: mayus(d.nombreDestinatario),
        dni: cfg.mostrarDni && dni ? dni : '',
        destino: cfg.mostrarDestino ? destino : '',
        destinoDetalle: cfg.mostrarDestino && destinoDetalle !== destino ? destinoDetalle : '',
        courier: cfg.mostrarCourier ? courier : '',
        agencia: cfg.mostrarAgencia ? agencia : '',
        celular: cfg.mostrarCelular ? limpio(d.celular) : '',
        destacado: mayus(cfg.destacado),
    };
}

/** Datos de ejemplo para la vista previa del diseño. */
export const ROTULO_EJEMPLO: DatosRotulo = {
    nroOrden: null,
    claveOrden: null,
    nombreDestinatario: 'Palomino Espilco Jostin Alexander',
    dniDestinatario: '74125896',
    ubicacion: 'ICA - NASCA - MARCONA',
    agenciaNombre: 'MARCONA',
    direccion: '',
    celular: '987654321',
    transportista: 'SHALOM_PRO',
    destino: 'AGENCIA',
};

/** De a dos por hoja A4. */
export const enHojas = <T,>(items: T[]): T[][] => {
    const hojas: T[][] = [];
    for (let i = 0; i < items.length; i += 2) hojas.push(items.slice(i, i + 2));
    return hojas;
};
