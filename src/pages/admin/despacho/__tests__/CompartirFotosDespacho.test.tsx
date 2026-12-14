/**
 * "Compartir con el cliente" las fotos antes del despacho.
 *
 * Lo que se protege: que el cliente reciba las fotos aunque el negocio no
 * tenga su WhatsApp conectado (se abre wa.me con el mismo mensaje), y que el
 * botón no se pueda tocar cuando no hay nada que mandar ni a quién.
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const postMock = jest.fn((_url: string, _body?: unknown): Promise<any> =>
    Promise.resolve({ data: { data: { enviado: true, medio: 'IMAGEN', fotos: 2 } } }),
);
const alertMock = jest.fn();

jest.mock('@/utils/apiClient', () => ({
    __esModule: true,
    default: { post: (u: string, b: any) => postMock(u, b) },
}));
jest.mock('@/zustand/alert', () => ({
    __esModule: true,
    default: () => ({ alert: alertMock }),
}));
jest.mock('@iconify/react', () => ({ Icon: () => null }));

import { CompartirFotosDespacho } from '../CompartirFotosDespacho';

const DATOS = {
    documento: 'NP01-00000015',
    cliente: 'JUAN PEREZ',
    transportista: 'OLVA',
    urls: ['https://s3/entregas/a.webp', 'https://s3/entregas/b.webp'],
};
const boton = () => screen.getByRole('button', { name: /compartir con el cliente/i });

let abrir: jest.SpyInstance;
beforeEach(() => {
    postMock.mockClear();
    alertMock.mockClear();
    abrir = jest.spyOn(window, 'open').mockImplementation(() => null);
});
afterEach(() => abrir.mockRestore());

describe('compartir las fotos antes del despacho', () => {
    it('las manda por el número del negocio y refresca la ficha', async () => {
        const onEnviado = jest.fn();
        render(<CompartirFotosDespacho comprobanteId={99} celular="987654321" datos={DATOS} onEnviado={onEnviado} />);
        fireEvent.click(boton());

        await waitFor(() => expect(onEnviado).toHaveBeenCalled());
        expect(postMock).toHaveBeenCalledWith(
            '/envio-despacho/comprobante/99/evidencias/compartir',
            { etapa: 'DESPACHO' },
        );
        expect(alertMock).toHaveBeenCalledWith('2 fotos enviadas al cliente por WhatsApp', 'success');
        expect(abrir).not.toHaveBeenCalled();
    });

    it('si el negocio no tiene su WhatsApp conectado abre wa.me con el mismo mensaje', async () => {
        postMock.mockResolvedValueOnce({
            data: { data: { enviado: false, medio: 'TEXTO', fotos: 0, motivo: 'sin número' } },
        });
        render(<CompartirFotosDespacho comprobanteId={99} celular="987654321" datos={DATOS} />);
        fireEvent.click(boton());

        await waitFor(() => expect(abrir).toHaveBeenCalled());
        const enlace = String(abrir.mock.calls[0][0]);
        expect(enlace.startsWith('https://wa.me/51987654321?text=')).toBe(true);
        const texto = decodeURIComponent(enlace.split('text=')[1]);
        expect(texto).toContain('así sale tu pedido NP01-00000015');
        expect(texto).toContain('https://s3/entregas/b.webp');
        // Y queda el enlace a la vista, por si el navegador bloqueó la pestaña.
        expect(screen.getByText(/desde mi whatsapp/i).closest('a')).toHaveAttribute('href', enlace);
    });

    it('un error del servidor también cae a wa.me', async () => {
        postMock.mockRejectedValueOnce(new Error('500'));
        render(<CompartirFotosDespacho comprobanteId={99} celular="987654321" datos={DATOS} />);
        fireEvent.click(boton());
        await waitFor(() => expect(abrir).toHaveBeenCalled());
    });

    it('sin fotos o sin celular no se puede tocar, y dice por qué', () => {
        const { rerender } = render(
            <CompartirFotosDespacho comprobanteId={99} celular="987654321" datos={{ ...DATOS, urls: [] }} />,
        );
        expect(boton()).toBeDisabled();
        expect(screen.getByText(/sube al menos una foto/i)).toBeInTheDocument();

        rerender(<CompartirFotosDespacho comprobanteId={99} celular="" datos={DATOS} />);
        expect(boton()).toBeDisabled();
        expect(screen.getByText(/falta el celular/i)).toBeInTheDocument();
        fireEvent.click(boton());
        expect(postMock).not.toHaveBeenCalled();
    });
});
