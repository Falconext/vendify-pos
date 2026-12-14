import { cambiaElCliente, resumenCotizacionEnEdicion } from '../cotizacionEnEdicion';

describe('cotización en edición (SITEMIM COT2-165)', () => {
    const mexichem = resumenCotizacionEnEdicion(900, {
        serie: 'COT2', correlativo: 165, cliente: { id: 41, nombre: 'MEXICHEM PERU S.A.' },
    });

    it('arma el número y el cliente de la cotización', () => {
        expect(mexichem).toEqual({ id: 900, numero: 'COT2-165', clienteId: 41, clienteNombre: 'MEXICHEM PERU S.A.' });
    });

    it('mismo cliente: no pregunta', () => {
        expect(cambiaElCliente(mexichem, 41)).toBe(false);
        expect(cambiaElCliente(mexichem, '41')).toBe(false);
    });

    it('otro cliente o sin cliente: pregunta', () => {
        expect(cambiaElCliente(mexichem, 77)).toBe(true);
        expect(cambiaElCliente(mexichem, null)).toBe(true);
    });

    it('sin cotización en edición (cotización nueva): nunca pregunta', () => {
        expect(cambiaElCliente(null, 77)).toBe(false);
    });

    it('cotización sin cliente a la que se le pone uno: pregunta', () => {
        const sinCliente = resumenCotizacionEnEdicion(5, { serie: 'COT1', correlativo: 3 });
        expect(sinCliente.numero).toBe('COT1-3');
        expect(cambiaElCliente(sinCliente, null)).toBe(false);
        expect(cambiaElCliente(sinCliente, 9)).toBe(true);
    });
});
