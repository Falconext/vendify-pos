import { cambiosDeLaNota, fechaCorta, lineasDelCarrito, resumenNotaEnEdicion } from '../notaEnEdicion';

describe('notaEnEdicion', () => {
    // DEMENVER NV01-13043: la nota de las 11:00 tenía una pistola de S/ 2.90.
    const nota = {
        id: 44880, serie: 'NV01', correlativo: 13043, fechaEmision: '2026-12-03T16:00:45.000Z', mtoImpVenta: 2.9,
        detalles: [{ descripcion: 'JGTE PISTOLA MISSION', cantidad: 1, mtoPrecioUnitario: 2.9 }],
    };

    it('resume la nota con su número, fecha y productos', () => {
        expect(resumenNotaEnEdicion(nota)).toEqual({
            id: 44880, numero: 'NV01-13043', fechaEmision: '2026-12-03T16:00:45.000Z', total: 2.9,
            lineas: [{ descripcion: 'JGTE PISTOLA MISSION', cantidad: 1, total: 2.9 }],
        });
    });

    it('la fecha se muestra en hora de Lima', () => {
        expect(fechaCorta('2026-12-03T16:00:45.000Z')).toBe('03/12/2026 11:00');
        expect(fechaCorta(null)).toBe('');
        expect(fechaCorta('no-es-fecha')).toBe('');
    });

    it('cambiar la pistola por la pijama: una quitada y una agregada', () => {
        const antes = resumenNotaEnEdicion(nota).lineas;
        const ahora = lineasDelCarrito([{ descripcion: 'PIJAMA 2 EN 1', cantidad: 1, total: '6.90' }]);
        expect(cambiosDeLaNota(antes, ahora)).toEqual({
            quitados: [{ descripcion: 'JGTE PISTOLA MISSION', cantidad: 1, total: 2.9 }],
            agregados: [{ descripcion: 'PIJAMA 2 EN 1', cantidad: 1, total: 6.9 }],
        });
    });

    it('sin cambios de productos: nada quitado ni agregado', () => {
        const antes = resumenNotaEnEdicion(nota).lineas;
        const ahora = lineasDelCarrito([{ descripcion: 'jgte pistola mission ', cantidad: 1, total: 2.9 }]);
        expect(cambiosDeLaNota(antes, ahora)).toEqual({ quitados: [], agregados: [] });
    });

    it('subir la cantidad cuenta como cambio de la línea', () => {
        const antes = resumenNotaEnEdicion(nota).lineas;
        const ahora = lineasDelCarrito([{ descripcion: 'JGTE PISTOLA MISSION', cantidad: 2, total: 5.8 }]);
        const { quitados, agregados } = cambiosDeLaNota(antes, ahora);
        expect(quitados).toHaveLength(1);
        expect(agregados).toEqual([{ descripcion: 'JGTE PISTOLA MISSION', cantidad: 2, total: 5.8 }]);
    });

    it('productos repetidos se emparejan uno a uno', () => {
        const l = { descripcion: 'A', cantidad: 1, total: 1 };
        expect(cambiosDeLaNota([l, l], [l])).toEqual({ quitados: [l], agregados: [] });
    });
});
