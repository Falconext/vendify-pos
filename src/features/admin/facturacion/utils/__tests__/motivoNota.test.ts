import { esCorreccionCuotas, esMontoGlobalNC, esMontoSueltoND, lineaDelMotivo, motivoPorId } from "../motivoNota";

// Ids como están en producción: los nuevos (08-13) no siguen el orden del código.
const MOTIVOS = [
    { id: 4, tipo: "CREDITO", codigo: "04" },
    { id: 7, tipo: "CREDITO", codigo: "07" },
    { id: 8, tipo: "DEBITO", codigo: "01" },
    { id: 10, tipo: "DEBITO", codigo: "03" },
    { id: 13, tipo: "CREDITO", codigo: "10" },
    { id: 15, tipo: "CREDITO", codigo: "13" },
];

describe("motivos de nota por tipo y código", () => {
    it("los ids de siempre siguen armando la misma línea", () => {
        expect(lineaDelMotivo(motivoPorId(MOTIVOS, 4))).toBe("Descuento Global");
        expect(lineaDelMotivo(motivoPorId(MOTIVOS, 8))).toBe("Intereses por mora");
        expect(lineaDelMotivo(motivoPorId(MOTIVOS, 10))).toBe("Penalidad");
        expect(lineaDelMotivo(motivoPorId(MOTIVOS, 7))).toBeNull();
    });

    it("otros conceptos y corrección de cuotas se reconocen por código, no por id", () => {
        expect(esMontoGlobalNC(motivoPorId(MOTIVOS, 13))).toBe(true);
        expect(esCorreccionCuotas(motivoPorId(MOTIVOS, 15))).toBe(true);
        // El id 10 es una ND: no es "otros conceptos" de NC.
        expect(esMontoGlobalNC(motivoPorId(MOTIVOS, 10))).toBe(false);
        expect(esMontoSueltoND(motivoPorId(MOTIVOS, 10))).toBe(true);
    });
});
