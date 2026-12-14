import { AYUDA_PLACA, errorPlacaGuia, MENSAJE_PLACA_INVALIDA, normalizarPlaca } from "../placaGuia";
import { faltantesPaso3 } from "../faltantesPasoGuia";
import { aplicarVehiculo } from "../transporteGuardado";

// PROGREMAX, T003-15 (10-12): SUNAT rechazó la placa "F1P 946" (cód. 2567).
describe("placa de la guía", () => {
    it.each([
        ["F1P 946", "F1P946"],
        ["F1P-946", "F1P946"],
        ["f1p946", "F1P946"],
        ["abc-123", "ABC123"],
        [" a.b c ", "ABC"],
    ])("%p se muestra %p", (entrada, salida) => {
        expect(normalizarPlaca(entrada)).toBe(salida);
    });

    it("mismo mensaje que el servidor y ayuda corta", () => {
        expect(MENSAJE_PLACA_INVALIDA).toBe("La placa debe tener de 6 a 8 letras y números, sin espacios ni guiones (ej. F1P946)");
        expect(AYUDA_PLACA).toBe("Sin espacios ni guiones, como F1P946");
    });

    it("antes de emitir: placa corta no pasa, con espacio sí", () => {
        const privado = { tipoGuia: "REMITENTE", modoTransporte: "02" };
        expect(errorPlacaGuia({ ...privado, vehiculoPlaca: "AB 1" })).toBe(MENSAJE_PLACA_INVALIDA);
        expect(errorPlacaGuia({ ...privado, vehiculoPlaca: "F1P 946" })).toBeNull();
        expect(errorPlacaGuia({ ...privado, vehiculoPlaca: "F1P946", vehiculosSecundarios: [{ placa: "x1" }] })).toBe(MENSAJE_PLACA_INVALIDA);
        // Transporte público sin datos del transportista o M1/L: la placa no va a SUNAT.
        expect(errorPlacaGuia({ tipoGuia: "REMITENTE", modoTransporte: "01", vehiculoPlaca: "AB 1" })).toBeNull();
        expect(errorPlacaGuia({ ...privado, vehiculoM1oL: true, vehiculoPlaca: "" })).toBeNull();
    });

    it("el paso de transporte avisa la placa corta", () => {
        const base = {
            partidaUbigeo: "150101", partidaDireccion: "AV 1", llegadaUbigeo: "150102", llegadaDireccion: "AV 2",
            modoTransporte: "02", conductorNumDoc: "40538989", conductorNombre: "A", conductorApellidos: "B",
            conductorLicencia: "H40538989",
        };
        const existe = () => true;
        expect(faltantesPaso3({ ...base, vehiculoPlaca: "AB 1" }, existe)).toContain(`${MENSAJE_PLACA_INVALIDA}.`);
        expect(faltantesPaso3({ ...base, vehiculoPlaca: "F1P 946" }, existe)).toEqual([]);
    });

    it("un vehículo guardado entra con la placa limpia", () => {
        const f = aplicarVehiculo({} as any, { placa: "f1p-946", autorizacion: "", nroAutorizacion: "", entidadEmisora: "", descripcion: "", conductorHabitual: "", veces: 1 } as any);
        expect(f.vehiculoPlaca).toBe("F1P946");
    });
});
