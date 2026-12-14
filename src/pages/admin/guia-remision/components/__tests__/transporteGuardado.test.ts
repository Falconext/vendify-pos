import { aplicarConductor, aplicarVehiculo, buscarTransporte } from "../transporteGuardado";

const vehiculos = [
    { placa: "BXR845", autorizacion: "15M22031234E", nroAutorizacion: "", entidadEmisora: "", descripcion: "", conductorHabitual: "44556677", veces: 3 },
    { placa: "AAA111", autorizacion: "", nroAutorizacion: "", entidadEmisora: "", descripcion: "Hyundai H100", conductorHabitual: "", veces: 0 },
];
const conductores = [
    { tipoDoc: "1", numDoc: "44556677", nombres: "JUAN", apellidos: "QUISPE MAMANI", licencia: "Q44556677", veces: 2 },
    { tipoDoc: "1", numDoc: "70112233", nombres: "ROSA", apellidos: "LIMA PEÑA", licencia: "A70112233", veces: 1 },
];

describe("vehículos y conductores guardados en la guía", () => {
    it("busca por una parte de la placa, con o sin guion", () => {
        expect(buscarTransporte(vehiculos, conductores, "bxr").vehiculos.map((v) => v.placa)).toEqual(["BXR845"]);
        expect(buscarTransporte(vehiculos, conductores, "BXR-84").vehiculos.map((v) => v.placa)).toEqual(["BXR845"]);
        expect(buscarTransporte(vehiculos, conductores, "hyundai").vehiculos.map((v) => v.placa)).toEqual(["AAA111"]);
    });

    it("busca al conductor por nombre, apellido o DNI, sin importar acentos", () => {
        expect(buscarTransporte(vehiculos, conductores, "juan qui").conductores.map((c) => c.numDoc)).toEqual(["44556677"]);
        expect(buscarTransporte(vehiculos, conductores, "pena").conductores.map((c) => c.numDoc)).toEqual(["70112233"]);
        expect(buscarTransporte(vehiculos, conductores, "7011").conductores.map((c) => c.numDoc)).toEqual(["70112233"]);
    });

    it("sin texto muestra todos (los más usados primero, como vienen)", () => {
        const r = buscarTransporte(vehiculos, conductores, "");
        expect(r.vehiculos).toHaveLength(2);
        expect(r.conductores).toHaveLength(2);
    });

    it("elegir el vehículo llena placa y TUC, y propone su chofer habitual si no hay conductor", () => {
        const f = aplicarVehiculo({ vehiculoPlaca: "", conductorNumDoc: "" }, vehiculos[0], conductores);
        expect(f).toMatchObject({
            vehiculoPlaca: "BXR845", vehiculoAutorizacion: "15M22031234E",
            conductorNumDoc: "44556677", conductorNombre: "JUAN", conductorApellidos: "QUISPE MAMANI", conductorLicencia: "Q44556677", conductorTipoDoc: "1",
        });
    });

    it("no pisa el conductor ya elegido", () => {
        const f = aplicarVehiculo({ conductorNumDoc: "70112233", conductorNombre: "ROSA" }, vehiculos[1], conductores);
        expect(f).toMatchObject({ vehiculoPlaca: "AAA111", conductorNumDoc: "70112233", conductorNombre: "ROSA" });
    });

    it("cambiar de vehículo no arrastra el TUC del anterior", () => {
        const conBxr = aplicarVehiculo({}, vehiculos[0], conductores);
        expect(conBxr.vehiculoAutorizacion).toBe("15M22031234E");
        const f = aplicarVehiculo(conBxr, vehiculos[1], conductores);
        expect(f).toMatchObject({ vehiculoPlaca: "AAA111", vehiculoAutorizacion: "", vehiculoNroAutorizacion: "", vehiculoEntidadEmisora: "" });
    });

    it("elegir el conductor llena sus cinco datos", () => {
        expect(aplicarConductor({ vehiculoPlaca: "BXR845" }, conductores[1])).toEqual({
            vehiculoPlaca: "BXR845", conductorTipoDoc: "1", conductorNumDoc: "70112233",
            conductorNombre: "ROSA", conductorApellidos: "LIMA PEÑA", conductorLicencia: "A70112233",
        });
    });
});
