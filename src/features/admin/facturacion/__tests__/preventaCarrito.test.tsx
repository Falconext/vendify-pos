/**
 * Carrito del punto de venta en modo preventa (nota de pedido con
 * Empresa.preventaEnPedidos): la línea que no alcanza con el stock se ve
 * marcada PREVENTA y la cantidad se puede subir. Sin el modo, se bloquea como
 * siempre y no aparece ninguna etiqueta.
 */
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@iconify/react', () => ({ Icon: () => null }));
const alertMock = jest.fn();
jest.mock('@/zustand/alert', () => ({
    __esModule: true,
    default: Object.assign(() => ({ alert: alertMock }), { getState: () => ({ alert: alertMock }) }),
}));

import { POSCartLayout } from '../components/POSCartLayout';

const linea = (over: any = {}) => ({
    id: 7,
    descripcion: 'CEMENTO SOL 42.5KG',
    cantidad: 5,
    precioUnitario: 30,
    total: '150.00',
    stock: 2,
    ...over,
});

const montarVm = (over: any = {}) => ({
    products: [],
    productsInvoice: [linea()],
    monedaSimbolo: 'S/',
    // El view model real levanta el límite cuando la preventa está activa.
    permitirVentaSinStock: true,
    avisarSobreventa: false,
    preventaActiva: true,
    updateProductInvoice: jest.fn(),
    handleDeleteProductByIndex: jest.fn(),
    calculateLineItem: (item: any, cantidad: number) => ({
        cantidad,
        precioUnitario: Number(item.precioUnitario),
        total: (Number(item.precioUnitario) * cantidad).toFixed(2),
    }),
    ...over,
});

const cambiarCantidad = (valor: string) => {
    const input = document.querySelector('[data-qty-index="0"]') as HTMLInputElement;
    // Con foco: sin él, el carrito vuelve a poner la cantidad de la línea.
    input.focus();
    fireEvent.change(input, { target: { value: valor } });
    fireEvent.blur(input);
};

describe('carrito en modo preventa', () => {
    beforeEach(() => alertMock.mockClear());

    it('marca la línea que no alcanza con el stock y dice cuántas quedan en preventa', () => {
        render(<POSCartLayout vm={montarVm()} />);
        const etiqueta = screen.getByTestId('etiqueta-preventa');
        expect(etiqueta).toHaveTextContent(/preventa/i);
        expect(etiqueta).toHaveTextContent('3 en preventa');
    });

    it('la línea con stock suficiente no lleva etiqueta', () => {
        render(<POSCartLayout vm={montarVm({ productsInvoice: [linea({ stock: 40 })] })} />);
        expect(screen.queryByTestId('etiqueta-preventa')).toBeNull();
    });

    it('subir la cantidad por encima del stock no se bloquea', () => {
        const vm = montarVm();
        render(<POSCartLayout vm={vm} />);
        cambiarCantidad('9');
        expect(vm.updateProductInvoice).toHaveBeenCalledWith(0, expect.objectContaining({ cantidad: 9 }));
        expect(alertMock).not.toHaveBeenCalled();
    });

    it('la etiqueta sigue a la cantidad', () => {
        const { rerender } = render(<POSCartLayout vm={montarVm()} />);
        expect(screen.getByTestId('etiqueta-preventa')).toHaveTextContent('3 en preventa');
        rerender(<POSCartLayout vm={montarVm({ productsInvoice: [linea({ cantidad: 9 })] })} />);
        expect(screen.getByTestId('etiqueta-preventa')).toHaveTextContent('7 en preventa');
        rerender(<POSCartLayout vm={montarVm({ productsInvoice: [linea({ cantidad: 2 })] })} />);
        expect(screen.queryByTestId('etiqueta-preventa')).toBeNull();
    });

    it('variante con todo su stock apartado para otros pedidos: 1 unidad ya es PREVENTA', () => {
        // QA: variante 6457, 4 en el almacén y las 4 apartadas.
        const variante = linea({ id: 6457, descripcion: 'POLO - M', cantidad: 1, stock: 4, apartadoPreventa: 4, __esVariante: true });
        render(<POSCartLayout vm={montarVm({ productsInvoice: [variante] })} />);
        expect(screen.getByTestId('etiqueta-preventa')).toHaveTextContent('1 en preventa');
    });

    it('con parte del stock libre, dentro de lo libre no hay etiqueta', () => {
        const base = { stock: 10, apartadoPreventa: 4 };
        const { rerender } = render(<POSCartLayout vm={montarVm({ productsInvoice: [linea({ ...base, cantidad: 6 })] })} />);
        expect(screen.queryByTestId('etiqueta-preventa')).toBeNull();
        rerender(<POSCartLayout vm={montarVm({ productsInvoice: [linea({ ...base, cantidad: 8 })] })} />);
        expect(screen.getByTestId('etiqueta-preventa')).toHaveTextContent('2 en preventa');
    });

    it('un kit sin stock no se marca como preventa', () => {
        render(<POSCartLayout vm={montarVm({ productsInvoice: [linea({ id: null, comboId: 3, esKit: true, stock: 0 })] })} />);
        expect(screen.queryByTestId('etiqueta-preventa')).toBeNull();
    });

    it('al editar un pedido, la línea que ya era preventa conserva su etiqueta', () => {
        const guardada = linea({ stock: 999, esPreventa: true, cantidadAsignada: 2 });
        render(<POSCartLayout vm={montarVm({ productsInvoice: [guardada] })} />);
        expect(screen.getByTestId('etiqueta-preventa')).toHaveTextContent('3 en preventa');
    });
});

describe('carrito sin preventa (empresa sin el interruptor u otro documento)', () => {
    beforeEach(() => alertMock.mockClear());

    it('no hay etiqueta aunque falte stock', () => {
        render(<POSCartLayout vm={montarVm({ preventaActiva: false, permitirVentaSinStock: false })} />);
        expect(screen.queryByTestId('etiqueta-preventa')).toBeNull();
    });

    it('subir la cantidad por encima del stock se bloquea como siempre', () => {
        const vm = montarVm({ preventaActiva: false, permitirVentaSinStock: false, productsInvoice: [linea({ cantidad: 2 })] });
        render(<POSCartLayout vm={vm} />);
        cambiarCantidad('9');
        expect(vm.updateProductInvoice).not.toHaveBeenCalled();
        expect(alertMock).toHaveBeenCalledWith('Solo hay 2 disponibles de CEMENTO SOL 42.5KG', 'warning');
    });

    it('un view model viejo sin el campo no rompe ni marca nada', () => {
        const vm: any = montarVm({ permitirVentaSinStock: false });
        delete vm.preventaActiva;
        render(<POSCartLayout vm={vm} />);
        expect(screen.queryByTestId('etiqueta-preventa')).toBeNull();
    });
});
