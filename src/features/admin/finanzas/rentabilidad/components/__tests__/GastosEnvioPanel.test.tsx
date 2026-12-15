/**
 * "¿En qué se fue el gasto?" (PUNTO FERRETERO 10-12): gastos del periodo y lo
 * pagado a motorizados y en fletes, de mayor a menor. Los envíos van aparte:
 * no suman a la utilidad.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import GastosEnvioPanel from '../GastosEnvioPanel';
import { filasDeGasto } from '../gastosEnvio';

jest.mock('@iconify/react', () => ({ Icon: () => null }));

const pnl: any = {
    gastosPorCategoria: [
        { categoria: 'SUELDOS', etiqueta: null, monto: 900 },
        { categoria: 'ENVIOS', etiqueta: 'Shalom octubre', monto: 40 },
        { categoria: 'ENVIOS', etiqueta: null, monto: 20 },
        { categoria: 'COMPRAS', etiqueta: null, monto: 500 },
        // Ya restan en la utilidad: en el ranking van partidos, no como fila propia.
        { categoria: 'ENVIOS_DESPACHO', etiqueta: null, monto: 1120 },
    ],
    gastosEnvioDespacho: 1120,
    avisoEnviosManual: true,
};
const envio = {
    periodo: { fechaInicio: '2026-12-01', fechaFin: '2026-12-31' },
    motorizados: { monto: 120, envios: 10, porRepartidor: [{ nombre: 'Luis', envios: 6, monto: 80 }, { nombre: 'Ana', envios: 4, monto: 40 }] },
    fletes: { monto: 1000, envios: 30, porCourier: [{ nombre: 'Shalom', envios: 30, monto: 1000 }] },
    total: 1120,
    enviosSinPago: 3,
};

describe('Gastos de envío en Finanzas', () => {
    it('suma por categoría, deja fuera las compras y ordena de mayor a menor con los envíos marcados', () => {
        const filas = filasDeGasto(pnl, envio);
        expect(filas.map((f) => [f.clave, f.monto, f.esEnvio])).toEqual([
            ['ENVIO_FLETES', 1000, true],
            ['SUELDOS', 900, false],
            ['ENVIO_MOTORIZADOS', 120, true],
            ['ENVIOS', 60, false],
        ]);
    });

    it('sin datos de envío (plan sin la característica) no agrega filas de envío', () => {
        expect(filasDeGasto(pnl, null).some((f) => f.esEnvio)).toBe(false);
    });

    it('muestra el ranking, la aclaración de que no suma a la utilidad y el detalle por motorizado', () => {
        render(<GastosEnvioPanel pnl={pnl} gastosEnvio={envio} />);
        expect(screen.getByText('¿En qué se fue el gasto?')).toBeInTheDocument();
        expect(screen.getByText('Motorizados (reparto propio)')).toBeInTheDocument();
        expect(screen.getByText('Fletes (Shalom, Olva, agencias)')).toBeInTheDocument();
        expect(screen.getAllByTestId('ayuda-envios')[0]).toHaveAttribute('title', expect.stringContaining('Resta en la utilidad'));
        expect(screen.getByText(/Ya restan en la utilidad como "Envíos \(flete y motorizados\)"/)).toBeInTheDocument();
        expect(screen.queryByText(/no se suman/i)).not.toBeInTheDocument();
        expect(screen.getByTestId('aviso-envios-manual-panel')).toHaveTextContent("También tienes gastos 'Envíos' anotados a mano: revisa que no sean los mismos fletes.");
        expect(screen.getByTestId('envios-sin-pago')).toHaveTextContent('3 envíos sin pago del flete anotado.');
        expect(screen.queryByTestId('detalle-ENVIO_MOTORIZADOS')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Motorizados (reparto propio)'));
        expect(screen.getByTestId('detalle-ENVIO_MOTORIZADOS')).toHaveTextContent('Luis · 6 envíos');
    });
});

describe('Envíos en la utilidad (pantalla)', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { partesGastos, filasPnl } = require('../../reporteRentabilidad');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const GastosPanel = require('../GastosPanel').default;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const PnlTable = require('../PnlTable').default;

    it('la tarjeta de gastos separa operativos, compras y envíos', () => {
        expect(partesGastos({ gastosTotales: 2580, comprasConsumo: 500, gastosEnvioDespacho: 1120 })).toEqual({
            comprasGasto: 500, enviosGasto: 1120, gastosRegistrados: 960,
        });
        expect(partesGastos({ gastosTotales: 960 })).toEqual({ comprasGasto: 0, enviosGasto: 0, gastosRegistrados: 960 });
    });

    it('el Estado de Resultados y su PDF traen la línea "Envíos (flete y motorizados)"', () => {
        const filas = filasPnl({ ...pnl, ventasNetas: 5000, gananciaBruta: 3000, costoMercaderia: 2000, gastosTotales: 2580, gananciaNeta: 420, margenBruto: 60, margenNeto: 8.4 } as any);
        expect(filas.some((f: any) => f.label === 'Envíos (flete y motorizados)' && f.valor === 1120)).toBe(true);
    });

    it('Gastos Operativos suma los envíos al total del periodo', () => {
        render(<GastosPanel gastos={[]} onAgregar={() => {}} onEditar={() => {}} onEliminar={() => {}} comprasConsumo={0} enviosDespacho={84} />);
        expect(screen.getByTestId('gastos-envios-despacho')).toHaveTextContent('Envíos (flete y motorizados)');
        expect(screen.getByTestId('gastos-total-periodo')).toHaveTextContent('84.00');
    });

    it('el P&L avisa si también hay "Envíos" anotados a mano', () => {
        const base: any = { ...pnl, periodo: { mes: 12, anio: 2026, label: 'Diciembre 2026' }, ventasNetas: 5000, costoMercaderia: 2000, costoBaseProductos: 2000, costosFijosProducto: 0, gananciaBruta: 3000, margenBruto: 60, otrosIngresos: 0, otrosIngresosDetalle: [], gastosTotales: 2080, gastoPublicidad: 0, gananciaNeta: 920, margenNeto: 18.4, unidadesVendidas: 0, lineasProducto: 0, lineasServicio: 0, comparacion: { variacionPorcentaje: null, variacionMonto: null } };
        const { unmount } = render(<PnlTable pnl={base} />);
        expect(screen.getByTestId('aviso-envios-manual')).toBeInTheDocument();
        expect(screen.getByText('Envíos (flete y motorizados)')).toBeInTheDocument();
        unmount();
        render(<PnlTable pnl={{ ...base, avisoEnviosManual: false }} />);
        expect(screen.queryByTestId('aviso-envios-manual')).not.toBeInTheDocument();
    });
});
