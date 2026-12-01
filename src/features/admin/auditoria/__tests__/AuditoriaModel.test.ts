import { esDelicada, fechaHoraLima, filasDeCambio, nombreCampo, nombreModulo, textoValor } from '../AuditoriaModel';

describe('Auditoría · cómo se muestra un registro', () => {
    it('una edición sale campo por campo, con su nombre en cristiano', () => {
        const filas = filasDeCambio({
            antes: { precioUnitario: 50, couriersTienda: ['OLVA', 'SHALOM'], tiendaExigePago: false },
            despues: { precioUnitario: 35, couriersTienda: ['OLVA'], tiendaExigePago: true },
        });
        expect(filas).toEqual([
            { campo: 'precioUnitario', etiqueta: 'Precio', antes: '50.00', despues: '35.00' },
            { campo: 'couriersTienda', etiqueta: 'Agencias de envío', antes: 'OLVA, SHALOM', despues: 'OLVA' },
            { campo: 'tiendaExigePago', etiqueta: 'Exigir pago antes del pedido', antes: 'No', despues: 'Sí' },
        ]);
    });

    it('un precio de sede que vuelve al general no se muestra como 0.00', () => {
        const [fila] = filasDeCambio({ antes: { precioSede: 44 }, despues: { precioSede: null } });
        expect([fila.antes, fila.despues]).toEqual(['44.00', '—']);
    });

    it('algo eliminado no tiene después', () => {
        const filas = filasDeCambio({ antes: { nombre: 'Textiles SAC', nroDoc: '20100100100' }, despues: null });
        expect(filas.map((f) => [f.etiqueta, f.antes, f.despues])).toEqual([
            ['Nombre', 'Textiles SAC', '—'],
            ['Documento', '20100100100', '—'],
        ]);
    });

    it('los permisos guardados como texto JSON se leen como lista', () => {
        expect(textoValor('["caja","comprobantes"]')).toBe('caja, comprobantes');
        expect(textoValor('[]')).toBe('Ninguno');
    });

    it('vacíos, listas de objetos y secretos tapados', () => {
        expect(textoValor(null)).toBe('—');
        expect(textoValor('')).toBe('—');
        expect(textoValor([{ distrito: 'Lima' }, { distrito: 'Callao' }])).toBe('2 elementos');
        expect(textoValor('••••••')).toBe('••••••');
    });

    it('un campo o un área que no se conoce se muestra tal cual, no se pierde', () => {
        expect(nombreCampo('campoNuevo')).toBe('campoNuevo');
        expect(nombreModulo('OTRO')).toBe('OTRO');
        expect(nombreModulo('INVENTARIO')).toBe('Stock');
    });

    it('eliminar y anular se resaltan; editar no', () => {
        expect(esDelicada('ANULAR')).toBe(true);
        expect(esDelicada('ELIMINAR')).toBe(true);
        expect(esDelicada('EDITAR')).toBe(false);
    });

    it('la hora es la de Lima aunque el navegador esté en otra zona', () => {
        // 02:30 UTC del 1 de diciembre = 9:30 p. m. del 30 de noviembre en Lima.
        const texto = fechaHoraLima('2026-12-01T02:30:00.000Z');
        expect(texto).toContain('30/11/2026');
        expect(texto).toMatch(/0?9:30/);
        expect(fechaHoraLima('no es fecha')).toBe('');
    });
});
