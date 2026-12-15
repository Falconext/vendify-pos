import {
    diasDe,
    escalaEvolucion,
    filasPnl,
    gastoEnSoles,
    hayAjusteSinDia,
    kpisRentabilidad,
    logoComoDataUrl,
    mejorDia,
    monto,
    nombreArchivoReporte,
    pct,
    rangoLegible,
    referenciaPnl,
    resumenGastos,
    resumenIngresos,
    tituloPeriodo,
} from '../reporteRentabilidad';

// es-PE separa miles con coma: 1,234.50.
const S = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const pnlBase: any = {
    periodo: { mes: 11, anio: 2026, label: 'Noviembre' },
    ventasNetas: 1000,
    ventasConIgv: 1180,
    igvVentas: 180,
    criterioIgv: 'ELECTRONICOS',
    criterioIgvLabel: 'IGV descontado solo en electrónicos',
    costoBaseProductos: 380,
    costosFijosProducto: 20,
    costoMercaderia: 400,
    gananciaBruta: 600,
    margenBruto: 60,
    otrosIngresos: 50,
    otrosIngresosDetalle: [{ concepto: 'Alquiler de vitrina', tipo: 'OTROS', monto: 50 }],
    gastosTotales: 250,
    comprasConsumo: 70,
    gastosPorCategoria: [
        { categoria: 'SUELDOS', etiqueta: null, monto: 150 },
        { categoria: 'PERSONALIZADA', etiqueta: 'Luz', monto: 30 },
        { categoria: 'COMPRAS', etiqueta: 'Gasolina', monto: 70 },
    ],
    gananciaNeta: 400,
    margenNeto: 40,
    resumenDiario: [],
    comparacion: { mesAnterior: null, variacionMonto: null, variacionPorcentaje: 12.5 },
};

describe('kpisRentabilidad', () => {
    it('arma las cinco tarjetas con los mismos textos que la pantalla', () => {
        const kpis = kpisRentabilidad(pnlBase, 1);
        expect(kpis.map((k) => k.titulo)).toEqual([
            'Ventas Netas', 'Ingresos Manuales', 'Ganancia Bruta', 'Gastos + compras', 'Ganancia Neta Real',
        ]);
        expect(kpis[0]).toMatchObject({ valor: S(1000), sub: `Sin IGV · ${S(1180)} con IGV` });
        expect(kpis[1].sub).toBe('Suma a la ganancia · 1 registro');
        expect(kpis[2].sub).toBe(`Margen 60.0% · Costo real ${S(400)}`);
        expect(kpis[3].sub).toBe(`Gastos op. ${S(180)} · Compras ${S(70)}`);
        // La neta con IGV suma el IGV de las ventas, igual que la tarjeta.
        expect(kpis[4]).toMatchObject({ valor: S(400), sub: `Margen 40.0% · ${S(580)} con IGV` });
    });

    it('dice lo que quedó fuera: solo IGV y gastos de empresa viendo una sede', () => {
        const kpis = kpisRentabilidad({
            ...pnlBase, comprasConsumo: 0, gastosEmpresa: 90,
            comprasSoloIgv: { cantidad: 2, igv: 18, neto: 100 },
        }, 0);
        expect(kpis[3].sub).toBe(`Gastos op. ${S(250)} · Fuera: ${S(100)} solo IGV · ${S(90)} de empresa no incluidos`);
    });

    it('sin datos no rompe y usa los textos vacíos', () => {
        const kpis = kpisRentabilidad(null, 0);
        expect(kpis[0].valor).toBe(S(0));
        expect(kpis[1].sub).toBe('Sin ingresos manuales este mes');
        expect(kpis[3].sub).toBe('Sin gastos registrados');
        expect(kpis[4].sub).toBeUndefined();
    });

    it('criterio NINGUNO: ventas brutas', () => {
        const kpis = kpisRentabilidad({ ...pnlBase, igvVentas: 0, criterioIgv: 'NINGUNO' }, 0);
        expect(kpis[0].sub).toBe('Ventas brutas (sin descontar IGV)');
        expect(kpis[4].sub).toBe('Margen 40.0%');
    });
});

describe('filasPnl', () => {
    it('sigue el orden de la tabla y separa gastos de compras de consumo', () => {
        const filas = filasPnl(pnlBase);
        expect(filas.map((f) => `${f.tipo}:${f.label}`)).toEqual([
            'fila:Ventas totales (con IGV)',
            'fila:− IGV de facturas, boletas y notas de crédito/débito',
            'fila:Ventas Netas (sin IGV)',
            'seccion:Otros Ingresos',
            'fila:Otros — Alquiler de vitrina',
            'resultado:Total Ingresos',
            'fila:Costo Real de Productos',
            'fila:Costo base vendido',
            'fila:Costos fijos (envío/empaque)',
            'resultado:Ganancia Bruta',
            'seccion:Gastos Operativos',
            'fila:Sueldos',
            'fila:Personalizada — Luz',
            'seccion:Compras de consumo (sin IGV)',
            'fila:Compra — Gasolina',
            'resultado:Ganancia Neta',
        ]);
        expect(filas.find((f) => f.label === 'Total Ingresos')?.valor).toBe(1050);
        expect(filas[filas.length - 1]).toMatchObject({ valor: 400, margen: 40, tono: 'neta-positiva' });
    });

    it('sin IGV ni ingresos: solo Ventas Netas y una pérdida en rojo', () => {
        const filas = filasPnl({ ...pnlBase, igvVentas: 0, otrosIngresos: 0, gastosPorCategoria: [], gananciaNeta: -20, margenNeto: -2 });
        expect(filas[0].label).toBe('Ventas Netas');
        expect(filas.some((f) => f.tipo === 'seccion')).toBe(false);
        expect(filas[filas.length - 1].tono).toBe('neta-negativa');
    });

    it('la barra se mide contra el mayor monto', () => {
        expect(referenciaPnl(pnlBase)).toBe(1180);
        expect(referenciaPnl({ ...pnlBase, ventasNetas: 0, ventasConIgv: 0, otrosIngresos: 0 })).toBe(1);
    });
});

describe('utilidad por día', () => {
    const dia = (fecha: string, ventas: number, neta: number, pedidos: number) => ({
        fecha, ventasNetas: ventas, costoMercaderia: 0, gananciaBruta: ventas, margenBruto: 100,
        publicidad: 0, otrosGastos: 0, gastosOperativos: ventas - neta, gananciaNeta: neta, margenNeto: 0, pedidos,
    });

    it('arma el total desde resumenDiario si el backend no lo manda', () => {
        const { dias, total } = diasDe({ ...pnlBase, gananciaNeta: 150, resumenDiario: [dia('2026-11-01T05:00:00Z', 100, 60, 2), dia('2026-11-02', 0, 0, 0), dia('2026-11-03', 80, 80, 1)] });
        expect(dias[0].fecha).toBe('2026-11-01');
        expect(total).toMatchObject({ ventasNetas: 180, gananciaNeta: 140, pedidos: 3, diasConVenta: 2, diasSinVenta: 1, ajustesSinDia: 10, gananciaNetaPeriodo: 150 });
        expect(mejorDia(dias)?.fecha).toBe('2026-11-03');
        expect(hayAjusteSinDia(total)).toBe(true);
        expect(hayAjusteSinDia({ ...total, ajustesSinDia: 0.01 })).toBe(false);
    });

    it('formatea con signo menos', () => {
        expect(monto(-12.5)).toBe(`−${S(12.5)}`);
        expect(pct(-3.14)).toBe('−3.1%');
    });
});

describe('gastos e ingresos', () => {
    it('convierte USD con su tipo de cambio y separa caja chica', () => {
        const g = (extra: any) => ({ id: 1, categoria: 'OTROS', monto: 10, ...extra });
        expect(gastoEnSoles(g({ moneda: 'USD', tipoCambio: 3.8 }) as any)).toBeCloseTo(38);
        const r = resumenGastos([g({}), g({ id: 2, moneda: 'USD', tipoCambio: '3.5' }), g({ id: 3, origen: 'CAJA', monto: 5 })] as any, 70);
        expect(r.totalOperativos).toBeCloseTo(45);
        expect(r.totalCaja).toBe(5);
        expect(r.total).toBeCloseTo(120);
        expect(r.deCaja).toHaveLength(1);
    });

    it('los préstamos no cuentan como operacionales', () => {
        const r = resumenIngresos([{ tipo: 'VENTA', monto: '40' }, { tipo: 'PRESTAMO', monto: 100 }] as any);
        expect(r).toEqual({ operacional: 40, financiamiento: 100, total: 140 });
    });
});

describe('encabezado y archivo', () => {
    it('período y rango legibles', () => {
        expect(tituloPeriodo('mes', 11, 2026, '2026-11-01', '2026-11-30')).toBe('Noviembre 2026');
        expect(tituloPeriodo('dia', 11, 2026, '2026-11-03', '2026-11-03')).toBe('03/11/2026');
        expect(rangoLegible('2026-11-01', '2026-11-15')).toBe('01/11/2026 al 15/11/2026');
    });

    it('nombre de archivo con la sede sin tildes', () => {
        expect(nombreArchivoReporte('2026-11-01', '2026-11-30', 'Sede Créditos Lima')).toBe('analisis-financiero-2026-11-01_a_2026-11-30-sede-creditos-lima.pdf');
        expect(nombreArchivoReporte('2026-11-03', '2026-11-03', 'Todas las sedes')).toBe('analisis-financiero-2026-11-03.pdf');
        expect(nombreArchivoReporte('2026-11-03', '2026-11-03', null)).toBe('analisis-financiero-2026-11-03.pdf');
    });

    it('escala del gráfico contra el mayor valor absoluto', () => {
        expect(escalaEvolucion([{ ventasNetas: 100, gananciaBruta: 50, gananciaNeta: -300 }] as any)).toBe(300);
        expect(escalaEvolucion([])).toBe(1);
    });
});

describe('logoComoDataUrl', () => {
    it('base64 suelto y data URL no se descargan', async () => {
        const f = jest.fn();
        await expect(logoComoDataUrl('/9j/abc', f as any)).resolves.toBe('data:image/jpeg;base64,/9j/abc');
        await expect(logoComoDataUrl('iVBORw0', f as any)).resolves.toBe('data:image/png;base64,iVBORw0');
        await expect(logoComoDataUrl('data:image/png;base64,xx', f as any)).resolves.toBe('data:image/png;base64,xx');
        await expect(logoComoDataUrl('', f as any)).resolves.toBeUndefined();
        expect(f).not.toHaveBeenCalled();
    });

    it('una URL se baja y se convierte; si falla o no es PNG/JPG, sin logo', async () => {
        const png = new Blob(['x'], { type: 'image/png' });
        const ok = jest.fn().mockResolvedValue({ ok: true, blob: () => Promise.resolve(png) });
        await expect(logoComoDataUrl('https://s3/logo.png?firma=1', ok as any)).resolves.toMatch(/^data:image\/png;base64,/);
        const svg = jest.fn().mockResolvedValue({ ok: true, blob: () => Promise.resolve(new Blob(['<svg/>'], { type: 'image/svg+xml' })) });
        await expect(logoComoDataUrl('https://s3/logo.svg', svg as any)).resolves.toBeUndefined();
        const caido = jest.fn().mockRejectedValue(new Error('CORS'));
        await expect(logoComoDataUrl('https://s3/logo.png', caido as any)).resolves.toBeUndefined();
        const noOk = jest.fn().mockResolvedValue({ ok: false });
        await expect(logoComoDataUrl('https://s3/logo.png', noOk as any)).resolves.toBeUndefined();
    });
});
