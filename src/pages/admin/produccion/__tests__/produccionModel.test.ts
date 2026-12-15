import {
  accionesOrden,
  alertaMerma,
  costearInsumos,
  materialesParaOrden,
  siguienteCodigoReceta,
  sugerirLote,
  tonoMargen,
  unidadCorta,
} from '../produccionModel';

describe('costearInsumos', () => {
  it('suma cantidad × costo de cada insumo y reparte entre lo que rinde', () => {
    const c = costearInsumos(
      [
        { productoInsumoId: 1, cantidadBase: 2, costoUnitario: 3.5 },
        { productoInsumoId: 2, cantidadBase: 0.5, costoUnitario: 10 },
        { productoInsumoId: '', cantidadBase: 9, costoUnitario: 99 },
      ],
      4,
      5,
    );
    expect(c).toEqual({ costoTotal: 12, costoPorUnidad: 3, precioVenta: 5, margenPorcentaje: 40, insumosSinCosto: 0 });
  });

  it('sin precio no hay margen; cuenta insumos sin costo', () => {
    const c = costearInsumos([{ productoInsumoId: 1, cantidadBase: 1, costoUnitario: 0 }], 1, 0);
    expect(c.margenPorcentaje).toBeNull();
    expect(c.insumosSinCosto).toBe(1);
  });
});

describe('ayudas', () => {
  it('tono del margen', () => {
    expect(tonoMargen(null)).toBe('plain');
    expect(tonoMargen(-5)).toBe('ember');
    expect(tonoMargen(10)).toBe('saffron');
    expect(tonoMargen(35)).toBe('spruce');
  });

  it('siguiente código de receta', () => {
    expect(siguienteCodigoReceta([])).toBe('REC-001');
    expect(siguienteCodigoReceta(['REC-002', 'rec-010', 'OTRO-99'])).toBe('REC-011');
  });

  it('lote sugerido no repite los del día', () => {
    const hoy = new Date(2026, 10, 20);
    expect(sugerirLote([], hoy)).toBe('OP-20261120-1');
    expect(sugerirLote(['OP-20261120-1', 'op-20261120-2'], hoy)).toBe('OP-20261120-3');
  });

  it('unidad legible desde el código SUNAT', () => {
    expect(unidadCorta('NIU')).toBe('UN');
    expect(unidadCorta('KGM')).toBe('KG');
    expect(unidadCorta(undefined)).toBe('UN');
    expect(unidadCorta('XYZ')).toBe('XYZ');
  });
});

describe('órdenes', () => {
  it('acciones según estado (las mismas que permite el backend)', () => {
    expect(accionesOrden('PLANIFICADA')).toEqual({ iniciar: true, finalizar: false, volverAPlanificar: false, anular: true });
    expect(accionesOrden('EN_PROCESO')).toEqual({ iniciar: false, finalizar: true, volverAPlanificar: true, anular: true });
    expect(accionesOrden('FINALIZADA')).toEqual({ iniciar: false, finalizar: false, volverAPlanificar: false, anular: false });
  });

  it('merma solo en órdenes cerradas, comparada con la de la receta', () => {
    expect(alertaMerma({ estado: 'EN_PROCESO' })).toBeNull();
    expect(alertaMerma({ estado: 'FINALIZADA', cantidadProducida: 100, mermaTotal: 2, receta: { mermaObjetivoPorcentaje: 5 } })?.tone).toBe('spruce');
    expect(alertaMerma({ estado: 'FINALIZADA', cantidadProducida: 100, mermaTotal: 20, receta: { mermaObjetivoPorcentaje: 5 } })?.tone).toBe('ember');
  });

  it('materiales escalados a la cantidad a producir', () => {
    const receta: any = {
      rendimientoObjetivo: 10,
      componentes: [{ productoInsumoId: 7, cantidadBase: 2, unidadBase: 'KG', productoInsumo: { descripcion: 'Fierro', costoPromedio: 5 } }],
    };
    expect(materialesParaOrden(receta, 25)).toEqual([{ id: 7, descripcion: 'Fierro', unidad: 'KG', necesario: 5, costo: 25 }]);
  });
});
