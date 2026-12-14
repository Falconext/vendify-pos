import { faltantesGuiaSunat } from "../reglasSunatGuia";

const base = (extra: Record<string, any> = {}) => ({
    tipoGuia: "REMITENTE",
    tipoTraslado: "01",
    modoTransporte: "01",
    remitenteRuc: "20607846147",
    destinatarioTipoDoc: "6",
    destinatarioNumDoc: "20100070970",
    destinatarioRazonSocial: "CLIENTE SAC",
    transportistaRuc: "20100039207",
    transportistaRazonSocial: "RANSA COMERCIAL S.A.C",
    partidaUbigeo: "150114",
    partidaDireccion: "JR LOS ALPES 3",
    partidaCodigoEstablecimiento: "0000",
    llegadaUbigeo: "150116",
    llegadaDireccion: "AV AREQUIPA 1234",
    pesoTotal: 10,
    detalles: [{ descripcion: "POLO", cantidad: 5 }],
    ...extra,
});

describe("faltantesGuiaSunat (copia del backend)", () => {
    it("una guía completa no tiene faltantes", () => {
        expect(faltantesGuiaSunat(base())).toEqual([]);
    });

    it("público con datos del transportista pide vehículo y conductor", () => {
        expect(faltantesGuiaSunat(base({ datosTransportista: true })).join()).toMatch(/placa, DNI del conductor/);
    });

    it("recojo de bienes transformados pide tu empresa como destinatario y un código de 3 dígitos se rechaza", () => {
        const f = faltantesGuiaSunat(base({ tipoTraslado: "07", llegadaCodigoEstablecimiento: "000" }));
        expect(f.join()).toMatch(/tu propia empresa/);
        expect(f.join()).toMatch(/llegada de 4 dígitos/);
    });

    it("GRE-T subcontratada pide la empresa que subcontrata", () => {
        const f = faltantesGuiaSunat({ tipoGuia: "TRANSPORTISTA", transporteSubcontratado: true });
        expect(f.join()).toMatch(/RUC de la empresa que subcontrata/);
        expect(faltantesGuiaSunat({ tipoGuia: "TRANSPORTISTA", transporteSubcontratado: true, subcontratadorNumDoc: "20100039207", subcontratadorRazonSocial: "RANSA" })).toEqual([]);
    });
});
