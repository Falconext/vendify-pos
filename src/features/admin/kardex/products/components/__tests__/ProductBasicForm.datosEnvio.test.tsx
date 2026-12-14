/**
 * "Datos para envío" del producto (peso y medidas): solo se muestra con
 * Perfil → "Peso y medidas en los envíos" (Empresa.envioPesoMedidas). Apagado,
 * que es el valor por defecto, el formulario queda como antes.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

let auth: any = { rol: 'ADMIN_EMPRESA', empresa: { envioPesoMedidas: true } };
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: jest.fn(() => Promise.resolve({ data: {} })), post: jest.fn() } }));
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: Object.assign(() => ({ alert: jest.fn() }), { getState: () => ({ alert: jest.fn() }) }) }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: (sel: any) => sel({ auth }) }));
jest.mock('@/services/tipoCambio.service', () => ({ tipoCambioService: { obtenerHoy: jest.fn(() => Promise.resolve(null)), getHoy: jest.fn(() => Promise.resolve(null)) } }));
jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/components/BarcodeScannerInput', () => ({ BarcodeScannerInput: () => null }));
jest.mock('@/components/Select', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/Date', () => ({ Calendar: () => null }));
jest.mock('@/components/InputPro', () => ({ __esModule: true, default: (p: any) => <input name={p.name} aria-label={p.label} value={p.value ?? ''} onChange={p.onChange} readOnly={!p.onChange} /> }));
jest.mock('../ProductStockManager', () => ({ ProductStockManager: () => null }));
jest.mock('../ProductSedesDisponibles', () => ({ ProductSedesDisponibles: () => null }));
jest.mock('../ProductVariantsManager', () => ({ ProductVariantsManager: () => null }));
jest.mock('../ProductFinancialAnalysis', () => ({ ProductFinancialAnalysis: () => null }));
jest.mock('../ProductPriceListsPanel', () => ({ __esModule: true, default: () => null }));
jest.mock('../ModalEtiquetasBarras', () => ({ __esModule: true, default: () => null }));
jest.mock('../../useProductModalViewModel', () => ({ useProductModalViewModel: () => ({}) }));

import { ProductBasicForm } from '../ProductBasicForm';

const noop = () => {};
const baseVm = (formValues: any) => new Proxy({
    isFarmacia: false, esDrogueria: false, esFarmaceutico: false, isFabricacion: false, isRestaurante: false, isMobile: false, isEdit: true,
    features: {}, labels: {},
    productSections: { analisisAvanzado: false, codigos: false, fichaComputo: false, seriesGarantia: false, localizacion: false, ecommerce: false },
    formValues, errors: {}, unitOfMeasure: [], categories: [], brands: [], gruposModificadores: [], gruposSeleccionados: [],
    isCategorizing: false, tieneGestionProvisiones: false, tieneTienda: false, tieneGestionLotes: false,
    handleChange: noop, handleChangeSelect: noop, handleAutoCategorize: noop, handlePrecioUnitarioBlur: noop,
    setShowMedicamentoModal: noop, setShowLotesModal: noop, toggleGrupoSeleccionado: noop, setFormValues: noop, addCategory: noop, addBrand: noop,
    generandoCodigoBarras: false, generarCodigoBarras: noop,
} as any, { get: (t, k) => (k in t ? t[k] : (typeof k === 'string' && /^(set|handle|toggle|add|generar|on)/.test(k) ? noop : undefined)) });

const producto = { descripcion: 'TALADRO', precioUnitario: 35, tipoAfectacionIGV: '10', pesoGramos: 1500, altoCm: 10, anchoCm: 20, largoCm: 30 };

describe('Producto · sección "Datos para envío"', () => {
    it('con el interruptor encendido se muestra con sus cuatro campos', () => {
        auth = { rol: 'ADMIN_EMPRESA', empresa: { envioPesoMedidas: true } };
        render(<ProductBasicForm vm={baseVm(producto)} />);
        expect(screen.getByTestId('datos-envio-producto')).toBeInTheDocument();
        expect(screen.getByText('Datos para envío')).toBeInTheDocument();
        expect(screen.getByLabelText('Peso (kg)')).toHaveValue('1.5');
        for (const campo of ['Alto (cm)', 'Ancho (cm)', 'Largo (cm)']) {
            expect(screen.getByLabelText(campo)).toBeInTheDocument();
        }
    });

    it.each([
        ['apagado', { rol: 'ADMIN_EMPRESA', empresa: { envioPesoMedidas: false } }],
        ['sin el dato en la sesión', { rol: 'ADMIN_EMPRESA', empresa: {} }],
    ])('%s: no se muestra', (_caso, sesion) => {
        auth = sesion;
        render(<ProductBasicForm vm={baseVm(producto)} />);
        expect(screen.queryByTestId('datos-envio-producto')).toBeNull();
        expect(screen.queryByText('Datos para envío')).toBeNull();
        expect(screen.queryByLabelText('Peso (kg)')).toBeNull();
    });
});

describe('Producto · peso en kilos', () => {
    it('se escribe en kilos y llega al formulario en gramos', () => {
        auth = { rol: 'ADMIN_EMPRESA', empresa: { envioPesoMedidas: true } };
        const handleChange = jest.fn();
        const vm = baseVm(producto);
        vm.handleChange = handleChange;
        render(<ProductBasicForm vm={vm} />);
        const { fireEvent } = require('@testing-library/react');
        fireEvent.change(screen.getByLabelText('Peso (kg)'), { target: { value: '20' } });
        expect(handleChange).toHaveBeenLastCalledWith(expect.objectContaining({ target: expect.objectContaining({ name: 'pesoGramos', value: '20000' }) }));
    });
});
