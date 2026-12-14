/**
 * Tarjeta de Autopartes (inicio): el precio "antes" y la etiqueta "En oferta"
 * solo con una oferta vigente real. Antes toda tarjeta decía "En oferta" y
 * tachaba un precio inventado (precio × 1.3).
 */
import { render, screen } from '@testing-library/react';
import ProductCardAutopartes from '../ProductCardAutopartes';

jest.mock('@iconify/react', () => ({ Icon: () => null }));

const dia = 86_400_000;
const iso = (dias: number) => new Date(Date.now() + dias * dia).toISOString();

const pintar = (producto: Record<string, unknown>) =>
  render(<ProductCardAutopartes producto={{ id: 1, descripcion: 'Filtro', stock: 5, ...producto }} slug="x" diseno={{}} onAddToCart={jest.fn()} />);

const tachados = () => Array.from(document.querySelectorAll('.line-through')).map((e) => e.textContent);

describe('Autopartes · tarjeta sin precios inventados', () => {
  it('sin oferta: precio normal, sin tachado ni "En oferta"', () => {
    pintar({ precioUnitario: 50 });
    expect(tachados()).toEqual([]);
    expect(screen.queryByText(/en oferta/i)).toBeNull();
    expect(screen.getByText('S/ 50.00')).toBeTruthy();
  });

  it('oferta vencida: precio normal', () => {
    pintar({ precioUnitario: 90, precioOferta: 60, fechaInicioOferta: iso(-10), fechaFinOferta: iso(-1) });
    expect(tachados()).toEqual([]);
    expect(screen.queryByText(/en oferta/i)).toBeNull();
    expect(screen.getByText('S/ 90.00')).toBeTruthy();
  });

  it('oferta vigente: tacha el precio regular y muestra el de oferta', () => {
    pintar({ precioUnitario: 100, precioOferta: 80, fechaInicioOferta: iso(-1), fechaFinOferta: iso(3) });
    expect(tachados()).toEqual(['S/ 100.00']);
    expect(screen.getByText(/en oferta/i)).toBeTruthy();
    expect(screen.getByText('S/ 80.00')).toBeTruthy();
  });

  it('ya normalizado por la tienda (precioOriginal = precio): sin tachado', () => {
    pintar({ precioUnitario: 50, precioOriginal: 50 });
    expect(tachados()).toEqual([]);
  });

  it('sin marca no inventa "Motor y Rendimiento"', () => {
    pintar({ precioUnitario: 50 });
    expect(screen.queryByText('Motor y Rendimiento')).toBeNull();
  });
});
