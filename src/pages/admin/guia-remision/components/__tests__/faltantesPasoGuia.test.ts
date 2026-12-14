import { avisoFaltantes, faltantesPaso1, faltantesPaso2, faltantesPaso3 } from "../faltantesPasoGuia";

const existe = (c: string) => ["150132", "180301"].includes(c);
const ruta = {
    partidaUbigeo: "150132", partidaDireccion: "Cal. Fernando II 2460", partidaCodigoEstablecimiento: "",
    llegadaUbigeo: "180301", llegadaDireccion: "Ilo pampa inalámbrica", llegadaCodigoEstablecimiento: "",
    modoTransporte: "01", transportistaRuc: "20512528458", transportistaRazonSocial: "SHALOM EMPRESARIAL S.A.C.",
};

describe("avisos de la guía campo por campo (PUNTO FERRETERO 19-11)", () => {
    it("la ruta completa pasa", () => {
        expect(faltantesPaso3(ruta, existe)).toEqual([]);
    });
    it("180300 es la provincia de Ilo: lo dice y pide el distrito", () => {
        const f = faltantesPaso3({ ...ruta, llegadaUbigeo: "180300" }, existe);
        expect(f).toHaveLength(1);
        expect(f[0]).toMatch(/llegada 180300 es una provincia/);
    });
    it("ubigeo vacío o inventado", () => {
        expect(faltantesPaso3({ ...ruta, partidaUbigeo: "" }, existe)[0]).toMatch(/Elige el distrito de partida/);
        expect(faltantesPaso3({ ...ruta, partidaUbigeo: "999999" }, existe)[0]).toMatch(/no existe/);
    });
    it("código de establecimiento: vacío vale, '1' no", () => {
        const f = faltantesPaso3({ ...ruta, llegadaCodigoEstablecimiento: "1" }, existe);
        expect(f[0]).toMatch(/4 dígitos/);
        expect(faltantesPaso3({ ...ruta, partidaCodigoEstablecimiento: "0000" }, existe)).toEqual([]);
    });
    it("privado con vehículo M1 o L no pide placa ni conductor (YARTEC 27-11)", () => {
        const privado = { ...ruta, modoTransporte: "02", transportistaRuc: "", transportistaRazonSocial: "" };
        expect(faltantesPaso3(privado, existe).join(" ")).toMatch(/placa del vehículo/);
        expect(faltantesPaso3({ ...privado, vehiculoM1oL: true }, existe)).toEqual([]);
    });
    it("transporte público: RUC y razón social del transportista", () => {
        const f = faltantesPaso3({ ...ruta, transportistaRuc: "2051", transportistaRazonSocial: "" }, existe);
        expect(f.join(" ")).toMatch(/11 dígitos/);
        expect(f.join(" ")).toMatch(/razón social del transportista/);
    });
    it("transporte privado: pide los datos del conductor", () => {
        const f = faltantesPaso3({ ...ruta, modoTransporte: "02", transportistaRuc: "", transportistaRazonSocial: "" }, existe);
        expect(f[0]).toMatch(/placa del vehículo/);
    });
    it("varios faltantes van juntos y numerados", () => {
        const f = faltantesPaso3({ ...ruta, llegadaUbigeo: "180300", partidaDireccion: "" }, existe);
        expect(avisoFaltantes(f)).toMatch(/^Te falta: 1\) .*2\) /);
    });
    it("pasos 1 y 2", () => {
        expect(faltantesPaso1({ serie: "T001", fechaEmision: "x", fechaInicioTraslado: "x", pesoTotal: 0 })).toEqual(["Escribe el peso total (mayor a 0)."]);
        expect(faltantesPaso2({ destinatarioTipoDoc: "6", destinatarioNumDoc: "2048", destinatarioRazonSocial: "X" })[0]).toMatch(/11 dígitos/);
        expect(faltantesPaso2({ destinatarioTipoDoc: "1", destinatarioNumDoc: "45879632", destinatarioRazonSocial: "Juan" })).toEqual([]);
    });
});
