/**
 * Selector de variantes con preventas: cuando parte del stock de una talla ya
 * está apartada para otros pedidos, el vendedor lo ve antes de elegirla. Sin
 * nada apartado (o en una empresa sin preventas) el modal queda como siempre.
 */
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@iconify/react', () => ({ Icon: () => null }));

import ModalSeleccionVariante from '../components/ModalSeleccionVariante';

const padre = (variantes: any[]) => ({ id: 6400, descripcion: 'Polo básico', moneda: 'PEN', variantes });
const talla = (extra: any = {}) => ({
    id: 6457, codigo: 'POLO-M', estado: 'ACTIVO', valoresAtributos: { Talla: 'M' }, precioUnitario: 35, stock: 4, ...extra,
});

describe('ModalSeleccionVariante con preventas', () => {
    it('dice cuántas quedan libres cuando hay stock apartado', () => {
        render(<ModalSeleccionVariante isOpen onClose={jest.fn()} onSelect={jest.fn()} permitirSinStock product={padre([talla({ apartadoPreventa: 4 })])} />);
        expect(screen.getByText('Stock: 4')).toBeInTheDocument();
        expect(screen.getByTestId('variante-libre-6457')).toHaveTextContent('0 libres · 4 apartadas para preventas');
    });

    it('la variante con todo apartado se puede elegir igual (entra como preventa)', () => {
        const onSelect = jest.fn();
        const v = talla({ apartadoPreventa: 4 });
        const p = padre([v]);
        render(<ModalSeleccionVariante isOpen onClose={jest.fn()} onSelect={onSelect} permitirSinStock product={p} />);
        fireEvent.click(screen.getByText('M'));
        expect(onSelect).toHaveBeenCalledWith(p, v);
    });

    it('sin nada apartado no agrega ningún texto', () => {
        render(
            <ModalSeleccionVariante isOpen onClose={jest.fn()} onSelect={jest.fn()}
                product={padre([talla({ apartadoPreventa: 0 }), talla({ id: 6458, codigo: 'POLO-L', valoresAtributos: { Talla: 'L' } })])} />,
        );
        expect(screen.queryByTestId('variante-libre-6457')).toBeNull();
        expect(screen.queryByTestId('variante-libre-6458')).toBeNull();
        expect(screen.getAllByText('Stock: 4')).toHaveLength(2);
    });
});
