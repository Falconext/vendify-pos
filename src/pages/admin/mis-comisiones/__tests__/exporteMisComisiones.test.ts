import { nombreExporteMisComisiones, paramsExporteMisComisiones } from '../exporteMisComisiones';

describe('paramsExporteMisComisiones', () => {
    it('mes completo: exporta por mes/año, como la consulta', () => {
        expect(paramsExporteMisComisiones({ mes: 11, anio: 2026, desde: '2026-11-01', hasta: '2026-11-30' })).toEqual({ mes: 11, anio: 2026 });
        expect(paramsExporteMisComisiones({ mes: 2, anio: 2028, desde: '2028-02-01', hasta: '2028-02-29' })).toEqual({ mes: 2, anio: 2028 });
    });

    it('quincena o día: exporta el rango que se ve', () => {
        expect(paramsExporteMisComisiones({ mes: 11, anio: 2026, desde: '2026-11-01', hasta: '2026-11-15' })).toEqual({ fechaInicio: '2026-11-01', fechaFin: '2026-11-15' });
        expect(paramsExporteMisComisiones({ mes: 11, anio: 2026, desde: '2026-11-16', hasta: '2026-11-30' })).toEqual({ fechaInicio: '2026-11-16', fechaFin: '2026-11-30' });
        expect(paramsExporteMisComisiones({ mes: 11, anio: 2026, desde: '2026-11-28', hasta: '2026-11-28' })).toEqual({ fechaInicio: '2026-11-28', fechaFin: '2026-11-28' });
    });

    it('nombre del archivo según el recorte', () => {
        expect(nombreExporteMisComisiones({ mes: 3, anio: 2026 })).toBe('mis_comisiones_2026-03');
        expect(nombreExporteMisComisiones({ fechaInicio: '2026-11-01', fechaFin: '2026-11-15' })).toBe('mis_comisiones_2026-11-01_a_2026-11-15');
    });
});
