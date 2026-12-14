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

describe('Etiquetas con el diseño del negocio (GONBAQUI)', () => {
  // Hoja de GONBAQUI medida sobre su plantilla: 3 × 5 de 68 × 48.3 mm, pegadas.
  const HOJA_GONBAQUI = {
    ...CONFIG_ETIQUETAS_DEFAULT,
    columnas: 3,
    altoMm: 48.3,
    margenSupMm: 7.2,
    margenLatMm: 3,
    separacionMm: 0,
    modo: 'diseno' as const,
    fondo: 'data:image/jpeg;base64,/9j/AAAA',
    pesoEnGramos: true,
    unidadesComoKg: true,
  };

  it('entran 15 etiquetas por hoja', () => {
    expect(etiquetasPorHoja(HOJA_GONBAQUI)).toBe(15);
  });

  it('menos de 1 kg sale en gramos', () => {
    expect(armarEtiquetas([{ descripcion: 'A. sulfónico lineal', cantidad: 1, unidad: 'KGM', partes: 2 }], HOJA_GONBAQUI).map((e) => e.cantidad))
      .toEqual(['500 G', '500 G']);
    expect(armarEtiquetas([{ descripcion: 'Less 70%', cantidad: 1.5, unidad: 'KGM', partes: 1 }], HOJA_GONBAQUI)[0].cantidad).toBe('1.5 KG');
  });

  it('un producto en UND vendido por peso no sale "0.063 UND"', () => {
    expect(armarEtiquetas([{ descripcion: 'Aceite de coco', cantidad: 0.063, unidad: 'NIU', partes: 1 }], HOJA_GONBAQUI)[0].cantidad).toBe('63 G');
    // Sin la opción, igual que antes.
    expect(armarEtiquetas([{ descripcion: 'Aceite de coco', cantidad: 0.063, unidad: 'NIU', partes: 1 }])[0].cantidad).toBe('0.063 UND');
  });

  it('cada etiqueta lleva la imagen de fondo y el texto en la franja libre', () => {
    const html = htmlHojaEtiquetas([{ descripcion: 'Peróxido', cantidad: '50 G' }], HOJA_GONBAQUI, { nombre: 'GONBAQUI' });
    expect(html).toContain('class="fondo" src="data:image/jpeg;base64,/9j/AAAA"');
    expect(html).toContain('top: 30%; bottom: 15%');
    expect(html).toContain('grid-template-columns: repeat(3, 68mm)');
    expect(html).not.toContain('class="pie"');
  });

  it('un fondo que no es imagen no se dibuja', () => {
    const html = htmlHojaEtiquetas([{ descripcion: 'X', cantidad: '1 KG' }], { ...HOJA_GONBAQUI, fondo: 'javascript:alert(1)' }, { nombre: 'X' });
    expect(html).not.toContain('class="fondo"');
  });
});
