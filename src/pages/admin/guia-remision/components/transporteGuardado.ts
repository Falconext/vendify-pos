import type { IConductorGuardado, IVehiculoGuardado } from "@/zustand/guia-remision";
import { limpiarLicencia } from "./datosConductor";
import { normalizarPlaca } from "./placaGuia";

/**
 * Vehículos y conductores ya usados (o registrados en Logística) para la guía
 * con transporte privado. Pedido del 19-11: los despachos de última hora
 * obligaban a escribir placa, TUC, DNI, nombres y licencia completos cada vez.
 */

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "");
const norm = (t: unknown) => sinAcentos(String(t ?? "")).toUpperCase().trim();
const placaDe = (t: unknown) => norm(t).replace(/[^A-Z0-9]/g, "");

/** Cada palabra escrita tiene que aparecer: "juan qui" encuentra a JUAN QUISPE. */
const coincide = (q: string, ...campos: unknown[]) => {
    const palabras = norm(q).split(/\s+/).filter(Boolean);
    if (palabras.length === 0) return true;
    const texto = campos.map(norm).join(" ");
    const compacto = campos.map(placaDe).join(" ");
    return palabras.every((p) => texto.includes(p) || compacto.includes(placaDe(p)));
};

export function buscarTransporte(
    vehiculos: IVehiculoGuardado[] = [],
    conductores: IConductorGuardado[] = [],
    q = "",
    max = 6,
) {
    return {
        vehiculos: vehiculos.filter((v) => coincide(q, v.placa, v.descripcion, v.autorizacion)).slice(0, max),
        conductores: conductores.filter((c) => coincide(q, c.numDoc, c.nombres, c.apellidos, c.licencia)).slice(0, max),
    };
}

type Form = Record<string, any>;

export function datosDeConductor(c: IConductorGuardado): Form {
    return {
        conductorTipoDoc: c.tipoDoc || "1",
        conductorNumDoc: c.numDoc,
        conductorNombre: c.nombres,
        conductorApellidos: c.apellidos,
        conductorLicencia: limpiarLicencia(c.licencia || ""),
    };
}

/**
 * Lo que cambia en el formulario al elegir un vehículo. El TUC y la autorización
 * son de ESE vehículo: se reemplazan siempre, aunque vengan vacíos. Conservar el
 * anterior dejaba la guía con el TUC de otro vehículo (visto en el QA del 19-11
 * al pasar de uno con TUC a otro sin TUC). Si el vehículo tiene un chofer
 * habitual y todavía no se eligió conductor, se propone ese.
 */
export function aplicarVehiculo(form: Form, v: IVehiculoGuardado, conductores: IConductorGuardado[] = []): Form {
    const next: Form = {
        ...form,
        vehiculoPlaca: normalizarPlaca(v.placa),
        vehiculoAutorizacion: v.autorizacion || "",
        vehiculoNroAutorizacion: v.nroAutorizacion || "",
        vehiculoEntidadEmisora: v.entidadEmisora || "",
    };
    const habitual = v.conductorHabitual && conductores.find((c) => c.numDoc === v.conductorHabitual);
    if (habitual && !String(form.conductorNumDoc || "").trim()) Object.assign(next, datosDeConductor(habitual));
    return next;
}

export const aplicarConductor = (form: Form, c: IConductorGuardado): Form => ({ ...form, ...datosDeConductor(c) });
