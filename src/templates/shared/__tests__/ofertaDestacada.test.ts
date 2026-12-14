/** La oferta de la semana no inventa descuentos ni los lleva al carrito. */
import { ofertaDestacada, productoParaCarrito } from '../ofertaDestacada';

const AHORA = new Date(2026, 10, 11, 12, 0, 0);

describe('ofertaDestacada', () => {
  it('sin precioOferta: precio regular, sin % ni cuenta (antes 80% del precio)', () => {
    const o = ofertaDestacada({ precioUnitario: 100 }, AHORA);
    expect(o).toEqual({ enOferta: false, precioNormal: 100, precioFinal: 100, porcentajeDescuento: 0, finOferta: null });
  });
  it('oferta real vigente', () => {
    const o = ofertaDestacada({ precioUnitario: 100, precioOferta: 75 }, AHORA);
    expect(o.enOferta).toBe(true);
    expect(o.precioFinal).toBe(75);
    expect(o.porcentajeDescuento).toBe(25);
    expect(o.finOferta).toBeNull();
  });
  it('oferta vencida: se cobra el precio regular', () => {
    const o = ofertaDestacada({ precioUnitario: 100, precioOferta: 60, fechaFinOferta: '2026-11-10' }, AHORA);
    expect(o.enOferta).toBe(false);
    expect(o.precioFinal).toBe(100);
  });
  it('oferta que aún no empieza: precio regular', () => {
    expect(ofertaDestacada({ precioUnitario: 100, precioOferta: 60, fechaInicioOferta: '2026-11-20' }, AHORA).precioFinal).toBe(100);
  });
  it('precioOferta mayor, igual, 0 o negativo: no es oferta', () => {
    [120, 100, 0, -5].forEach((precioOferta) => {
      expect(ofertaDestacada({ precioUnitario: 100, precioOferta }, AHORA).precioFinal).toBe(100);
    });
  });
  it('con fecha de fin futura: cuenta regresiva hasta el fin del día', () => {
    const o = ofertaDestacada({ precioUnitario: 100, precioOferta: 80, fechaFinOferta: '2026-11-15' }, AHORA);
    expect(o.finOferta).toEqual(new Date(2026, 10, 15, 23, 59, 59, 999));
  });
  it('fecha de fin inválida: sin cuenta', () => {
    expect(ofertaDestacada({ precioUnitario: 100, precioOferta: 80, fechaFinOferta: 'xx' }, AHORA).finOferta).toBeNull();
  });
  it('producto normalizado (precioRegular + precioUnitario de oferta)', () => {
    const o = ofertaDestacada({ precioRegular: 200, precioUnitario: 150, precioOferta: 150 }, AHORA);
    expect(o.precioNormal).toBe(200);
    expect(o.precioFinal).toBe(150);
  });
  it('sin producto: todo en cero', () => {
    expect(ofertaDestacada(undefined, AHORA)).toMatchObject({ enOferta: false, precioFinal: 0, finOferta: null });
  });
});

describe('productoParaCarrito', () => {
  it('lleva al carrito el precio real', () => {
    const p = { id: 1, precioUnitario: 100 };
    expect(productoParaCarrito(p, ofertaDestacada(p, AHORA)).precioUnitario).toBe(100);
    const q = { id: 2, precioUnitario: 100, precioOferta: 70 };
    expect(productoParaCarrito(q, ofertaDestacada(q, AHORA))).toMatchObject({ precioUnitario: 70, precioOriginal: 100 });
  });
});
