/**
 * Etiquetas de combos / packs (15-12): el mismo modal de productos imprime la
 * etiqueta del combo con su precio; al escanearla en el POS entra el combo.
 */
import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

const post = jest.fn();
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { post: (...a: unknown[]) => post(...a) } }));
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: { getState: () => ({ alert: jest.fn() }) } }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: (sel: (s: unknown) => unknown) => sel({ auth: { empresa: { razonSocial: 'Demo' } } }) }));
jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('react-to-print', () => ({ useReactToPrint: () => jest.fn() }));

import ModalEtiquetasBarras from '../ModalEtiquetasBarras';

const etiqueta = (over: Record<string, unknown> = {}) => ({
  id: 5,
  codigo: '2900000000053',
  nombre: 'Kit Parrillero',
  descripcion: 'Kit Parrillero',
  codigoBarras: '2900000000053',
  valido: true,
  precio: 49.9,
  variante: null,
  esVariante: false,
  stock: 3,
  ...over,
});

describe('ModalEtiquetasBarras con combos', () => {
  beforeEach(() => post.mockReset());

  it('pide las etiquetas a /combos y habla de combos, sin la opción de variante', async () => {
    post.mockResolvedValue({ data: { data: [etiqueta()] } });
    render(<ModalEtiquetasBarras isOpen onClose={() => {}} comboIds={[5]} />);
    await waitFor(() => expect(screen.getAllByText('Kit Parrillero').length).toBeGreaterThan(0));
    expect(post).toHaveBeenCalledWith('/combos/codigos-barras/etiquetas', { comboIds: [5] });
    expect(screen.getByText('Combo')).toBeInTheDocument();
    expect(screen.getByText('Nombre del combo')).toBeInTheDocument();
    expect(screen.queryByText('Variante (color / talla)')).not.toBeInTheDocument();
    expect(screen.getByText(/1 de 1 combos/)).toBeInTheDocument();
    // El precio de la etiqueta es el del combo.
    fireEvent.click(screen.getByLabelText('Precio'));
    expect(screen.getAllByText('S/ 49.90').length).toBeGreaterThan(0);
  });

  it('"Generar los que faltan" va a /combos/codigos-barras/generar', async () => {
    post
      .mockResolvedValueOnce({ data: { data: [etiqueta({ codigoBarras: null, valido: false })] } })
      .mockResolvedValueOnce({ data: { data: { generados: [{ id: 5, codigoBarras: '2900000000053' }] } } })
      .mockResolvedValueOnce({ data: { data: [etiqueta()] } });
    render(<ModalEtiquetasBarras isOpen onClose={() => {}} comboIds={[5]} />);
    await waitFor(() => expect(screen.getByText(/1 combo sin código de barras/)).toBeInTheDocument());
    expect(screen.getByText(/prefijo 29/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Generar los que faltan'));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/combos/codigos-barras/generar', { comboIds: [5] }),
    );
  });

  it('con productos sigue usando /productos', async () => {
    post.mockResolvedValue({ data: { data: [] } });
    render(<ModalEtiquetasBarras isOpen onClose={() => {}} productoIds={[7]} />);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/productos/codigos-barras/etiquetas', { productoIds: [7] }),
    );
    expect(screen.getByText('Variante (color / talla)')).toBeInTheDocument();
  });
});
