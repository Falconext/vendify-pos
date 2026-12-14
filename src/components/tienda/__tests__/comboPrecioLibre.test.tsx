/**
 * Un kit puede costar más (o lo mismo) que sus productos por separado (pedido
 * de PUNTO FERRETERO, 03-12). Sin ahorro, la tienda no muestra descuento,
 * precio tachado ni "Ahorras".
 */
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ComboCard from '../ComboCard';

const combo = (extra: Record<string, unknown>) => ({ id: 30, nombre: 'Combo bomba', items: [], ...extra });

it('más barato que por separado: descuento, precio normal tachado y ahorro', () => {
    render(<ComboCard combo={combo({ precioRegular: 849, precioCombo: 799, descuentoPorcentaje: 5.89 })} onAddToCart={() => {}} diseno={{}} />);
    expect(screen.getByText('-6%')).toBeInTheDocument();
    expect(screen.getByText(/Precio normal/)).toBeInTheDocument();
    expect(screen.getByText('Ahorras')).toBeInTheDocument();
});

it('más caro que por separado: solo su precio, sin descuento ni ahorro', () => {
    render(<ComboCard combo={combo({ precioRegular: 849, precioCombo: 899, descuentoPorcentaje: 0 })} onAddToCart={() => {}} diseno={{}} />);
    expect(screen.queryByText(/%$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Precio normal/)).not.toBeInTheDocument();
    expect(screen.queryByText('Ahorras')).not.toBeInTheDocument();
    expect(screen.getByText(/899/)).toBeInTheDocument();
});

it('un kit viejo con descuento negativo guardado tampoco muestra descuento', () => {
    render(<ComboCard combo={combo({ precioRegular: 100, precioCombo: 120, descuentoPorcentaje: -20 })} onAddToCart={() => {}} diseno={{}} />);
    expect(screen.queryByText(/-?-20%|-0%/)).not.toBeInTheDocument();
    expect(screen.queryByText('Ahorras')).not.toBeInTheDocument();
});
