import {
  armarEtiquetas,
  CONFIG_ETIQUETAS_DEFAULT,
  etiquetasPorHoja,
  htmlHojaEtiquetas,
  normalizarPartes,
  repartirCantidad,
} from '../etiquetasPedido';

describe('Etiquetas por pedido', () => {
  it('2 kg divididos en 2 dan dos etiquetas de 1 kg', () => {
    expect(armarEtiquetas([{ descripcion: 'Texapon L70', cantidad: 2, unidad: 'KGM', partes: 2 }])).toEqual([
      { descripcion: 'Texapon L70', cantidad: '1 KG' },
      { descripcion: 'Texapon L70', cantidad: '1 KG' },
    ]);
  });

  it('3 kg en 2 → 1.5 kg cada una (caso del video)', () => {
    expect(armarEtiquetas([{ descripcion: 'Ácido benzoico', cantidad: 3, unidad: 'KGM', partes: 2 }]).map((e) => e.cantidad))
      .toEqual(['1.5 KG', '1.5 KG']);
  });

  it('sin dividir sale una sola etiqueta con el total', () => {
    expect(armarEtiquetas([{ descripcion: 'Proteína de seda', cantidad: 5, unidad: 'KGM', partes: 1 }]))
      .toEqual([{ descripcion: 'Proteína de seda', cantidad: '5 KG' }]);
  });

  it('las partes siempre suman el total pedido', () => {
    const partes = repartirCantidad(1, 3);
    expect(partes).toEqual([0.333, 0.333, 0.334]);
    expect(partes.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
  });

  it('"Dividir en" inválido cuenta como 1 y tiene tope', () => {
    expect(normalizarPartes(0)).toBe(1);
    expect(normalizarPartes('abc')).toBe(1);
    expect(normalizarPartes(2.7)).toBe(2);
    expect(normalizarPartes(999)).toBe(50);
  });

  it('unidades: gramos, litros y unidades', () => {
    const r = armarEtiquetas([
      { descripcion: 'A', cantidad: 50, unidad: 'GRM', partes: 1 },
      { descripcion: 'B', cantidad: 0.5, unidad: 'LTR', partes: 1 },
      { descripcion: 'C', cantidad: 4, unidad: 'NIU', partes: 1 },
    ]);
    expect(r.map((e) => e.cantidad)).toEqual(['50 G', '0.5 L', '4 UND']);
  });

  it('pasa a otra hoja A4 cuando no entran más etiquetas', () => {
    const cfg = { ...CONFIG_ETIQUETAS_DEFAULT };
    const porHoja = etiquetasPorHoja(cfg);
    const html = htmlHojaEtiquetas(
      armarEtiquetas([{ descripcion: 'X', cantidad: porHoja + 1, unidad: 'NIU', partes: porHoja + 1 }]),
      cfg,
      { nombre: 'Marca' },
    );
    expect(html.match(/<section class="hoja">/g)).toHaveLength(2);
  });

  it('escapa el texto y en "solo texto" no pinta pie ni logo', () => {
    const html = htmlHojaEtiquetas(
      [{ descripcion: '<b>X</b>', cantidad: '1 KG' }],
      { ...CONFIG_ETIQUETAS_DEFAULT, modo: 'soloTexto', pie: 'Tel 999' },
      { nombre: 'Marca', logo: 'data:image/png;base64,AAA' },
    );
    expect(html).toContain('&lt;b&gt;X&lt;/b&gt;');
    expect(html).not.toContain('class="pie"');
    expect(html).not.toContain('class="logo"');
  });
});
