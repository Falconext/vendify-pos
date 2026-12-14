/**
 * Qué le falta a cada paso de la guía, dicho campo por campo. Antes el aviso
 * era "Completa los datos de ruta y transporte requeridos" y no decía cuál:
 * PUNTO FERRETERO (19-11) escribió 180300 (la provincia de Ilo, no un
 * distrito) y no sabía por qué no avanzaba.
 */
import { faltaDatoDelConductor } from "./datosConductor";
import { MENSAJE_PLACA_INVALIDA, normalizarPlaca, PLACA_VALIDA } from "./placaGuia";

export interface DatosPasoGuia {
    serie?: string | null;
    fechaEmision?: string | null;
    fechaInicioTraslado?: string | null;
    pesoTotal?: number | string | null;
    destinatarioTipoDoc?: string | null;
    destinatarioNumDoc?: string | null;
    destinatarioRazonSocial?: string | null;
    partidaUbigeo?: string | null;
    partidaDireccion?: string | null;
    partidaCodigoEstablecimiento?: string | null;
    llegadaUbigeo?: string | null;
    llegadaDireccion?: string | null;
    llegadaCodigoEstablecimiento?: string | null;
    modoTransporte?: string | null;
    vehiculoM1oL?: boolean | null;
    tipoGuia?: string | null;
    transportistaRuc?: string | null;
    transportistaRazonSocial?: string | null;
    conductorNumDoc?: string | null;
    conductorNombre?: string | null;
    conductorApellidos?: string | null;
    conductorLicencia?: string | null;
    vehiculoPlaca?: string | null;
}

const t = (v: unknown) => String(v ?? "").trim();

/** Un ubigeo vale si es un distrito de la lista (6 dígitos que terminan en 00 son provincias). */
export type ExisteUbigeo = (codigo: string) => boolean;

function avisoUbigeo(etiqueta: string, codigo: string, existe: ExisteUbigeo): string | null {
    const c = t(codigo).replace(/\D/g, "");
    if (!c) return `Elige el distrito de ${etiqueta} de la lista (escribe el nombre y selecciónalo).`;
    if (c.length !== 6 || !existe(c)) {
        const esProvincia = c.length === 6 && c.endsWith("00");
        return esProvincia
            ? `El ubigeo de ${etiqueta} ${c} es una provincia, no un distrito: busca el distrito y selecciónalo de la lista.`
            : `El ubigeo de ${etiqueta} ${c} no existe: escribe el nombre del distrito y selecciónalo de la lista.`;
    }
    return null;
}

function avisoCodigo(etiqueta: string, codigo: string): string | null {
    const c = t(codigo);
    if (!c) return null; // vacío: se usa 0000 (domicilio fiscal)
    return /^\d{4}$/.test(c)
        ? null
        : `El código de establecimiento de ${etiqueta} debe tener 4 dígitos (por ejemplo 0000 para el domicilio fiscal) o quedar vacío.`;
}

export function faltantesPaso1(g: DatosPasoGuia): string[] {
    const f: string[] = [];
    if (!t(g.serie)) f.push("Escribe la serie de la guía (por ejemplo T001).");
    if (!t(g.fechaEmision)) f.push("Elige la fecha de emisión.");
    if (!t(g.fechaInicioTraslado)) f.push("Elige la fecha de inicio del traslado.");
    if (!(Number(g.pesoTotal) > 0)) f.push("Escribe el peso total (mayor a 0).");
    return f;
}

export function faltantesPaso2(g: DatosPasoGuia): string[] {
    const f: string[] = [];
    const doc = t(g.destinatarioNumDoc).replace(/\D/g, "");
    if (!doc) f.push("Escribe el DNI o RUC del destinatario y búscalo.");
    else if (t(g.destinatarioTipoDoc) === "6" && doc.length !== 11) f.push("El RUC del destinatario debe tener 11 dígitos.");
    else if (t(g.destinatarioTipoDoc) === "1" && doc.length !== 8) f.push("El DNI del destinatario debe tener 8 dígitos.");
    if (!t(g.destinatarioRazonSocial)) f.push("Falta el nombre o razón social del destinatario.");
    return f;
}

export function faltantesPaso3(g: DatosPasoGuia, existeUbigeo: ExisteUbigeo): string[] {
    const f: string[] = [];
    const a = avisoUbigeo("partida", t(g.partidaUbigeo), existeUbigeo);
    if (a) f.push(a);
    if (!t(g.partidaDireccion)) f.push("Escribe la dirección de partida.");
    const cp = avisoCodigo("partida", t(g.partidaCodigoEstablecimiento));
    if (cp) f.push(cp);
    const b = avisoUbigeo("llegada", t(g.llegadaUbigeo), existeUbigeo);
    if (b) f.push(b);
    if (!t(g.llegadaDireccion)) f.push("Escribe la dirección de llegada.");
    const cl = avisoCodigo("llegada", t(g.llegadaCodigoEstablecimiento));
    if (cl) f.push(cl);

    const publico = t(g.modoTransporte) === "01" || t(g.tipoGuia) === "TRANSPORTISTA";
    if (publico) {
        const ruc = t(g.transportistaRuc).replace(/\D/g, "");
        if (!ruc) f.push("Escribe el RUC del transportista y búscalo.");
        else if (ruc.length !== 11) f.push("El RUC del transportista debe tener 11 dígitos.");
        if (!t(g.transportistaRazonSocial)) f.push("Falta la razón social del transportista (búscala con la lupa).");
    } else if (t(g.modoTransporte) === "02" && !g.vehiculoM1oL) {
        // Auto ligero o moto (M1/L): SUNAT no pide placa ni conductor. El
        // aviso del paso ya lo decía, pero "Siguiente" igual los exigía.
        const c = faltaDatoDelConductor(g);
        if (c) f.push(c);
        // Con espacio o guion se limpia; si ni así tiene 6 a 8, SUNAT da 2567.
        const placa = normalizarPlaca(g.vehiculoPlaca);
        if (placa && !PLACA_VALIDA.test(placa)) f.push(`${MENSAJE_PLACA_INVALIDA}.`);
    }
    return f;
}

/** Un solo aviso con todo lo que falta, para corregirlo de una vez. */
export function avisoFaltantes(faltan: string[]): string {
    if (faltan.length === 1) return faltan[0];
    return `Te falta: ${faltan.map((x, i) => `${i + 1}) ${x}`).join("  ")}`;
}
