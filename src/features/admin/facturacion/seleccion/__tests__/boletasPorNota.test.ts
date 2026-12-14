import { esErrorSinRespuesta, estadoDeRespuesta, mensajeFinal, motivoNoBoletasPorNota, resumenRevision, type RevisionNota } from '../boletasPorNota';
import type { NotaElegida } from '../seleccionNotas';

const nota = (o: Partial<NotaElegida> = {}): NotaElegida => ({
    id: 1, documento: 'NV01-00004231', tipoDoc: 'NV', clienteId: 9, cliente: 'ANA', telefono: '', total: 43,
    saldo: 0, moneda: 'PEN', fecha: '2026-11-02T11:25:44', nroDoc: '44351066', convertidoA: null, ...o,
});

const fila = (o: Partial<RevisionNota> = {}): RevisionNota => ({
    id: 1, documento: 'NV01-4231', cliente: 'ANA', total: 43, moneda: 'PEN', motivo: null, ...o,
});

describe('motivoNoBoletasPorNota', () => {
    it('sirve con clientes distintos y con una sola nota', () => {
        expect(motivoNoBoletasPorNota([nota(), nota({ id: 2, clienteId: 7 })])).toBeNull();
        expect(motivoNoBoletasPorNota([nota()])).toBeNull();
    });
    it('no sirve si todas ya tienen comprobante', () => {
        expect(motivoNoBoletasPorNota([nota({ convertidoA: 'B0A1-3' })])).toMatch(/ya tienen/);
        expect(motivoNoBoletasPorNota([nota({ convertidoA: 'B0A1-3' }), nota({ id: 2 })])).toBeNull();
    });
});

describe('resumenRevision', () => {
    it('suma solo lo que sale y no mezcla monedas', () => {
        const r = resumenRevision([
            fila({ total: 43.1 }), fila({ id: 2, total: 29.2 }),
            fila({ id: 3, total: 1000, motivo: 'Falta cobrar' }), fila({ id: 4, total: 10, moneda: 'USD' }),
        ]);
        expect(r.salen.map((f) => f.id)).toEqual([1, 2, 4]);
        expect(r.saltadas.map((f) => f.id)).toEqual([3]);
        expect(r.totalPEN).toBe(72.3);
        expect(r.totalUSD).toBe(10);
    });
});

describe('estadoDeRespuesta', () => {
    it('aceptada, por enviar o error', () => {
        expect(estadoDeRespuesta({ success: true, data: { boleta: 'B0A1-9', estado: 'EMITIDO' } })).toEqual({ tipo: 'emitida', boleta: 'B0A1-9' });
        expect(estadoDeRespuesta({ success: true, data: { boleta: 'B0A1-9', estado: 'FALLIDO_ENVIO', mensaje: 'ECONNRESET' } }))
            .toMatchObject({ tipo: 'por_enviar', boleta: 'B0A1-9' });
        expect(estadoDeRespuesta({ success: false, error: 'NV01-1: Ya está en B0A1-2' })).toEqual({ tipo: 'error', mensaje: 'NV01-1: Ya está en B0A1-2' });
    });
    it('sabe cuándo no hubo respuesta', () => {
        expect(esErrorSinRespuesta('timeout of 40000ms exceeded')).toBe(true);
        expect(esErrorSinRespuesta('Network Error')).toBe(true);
        expect(esErrorSinRespuesta('NV01-1: Ya está en B0A1-2')).toBe(false);
    });
});

describe('mensajeFinal', () => {
    it('separa lo aceptado de lo que falta enviar', () => {
        expect(mensajeFinal(3, 0)).toBe('3 boletas emitidas');
        expect(mensajeFinal(1, 0)).toBe('1 boleta emitida');
        expect(mensajeFinal(2, 1)).toBe('2 boletas emitidas y 1 por enviar a SUNAT');
        expect(mensajeFinal(0, 2)).toBe('2 por enviar a SUNAT');
    });
});
