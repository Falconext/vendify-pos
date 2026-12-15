/**
 * Aviso de la clave inicial: se queda en pantalla hasta que la persona lo
 * cierra, muestra usuario y clave, permite copiarla y avisa que no vuelve a
 * mostrarse. Sin clave (servidor anterior) no pinta nada.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import ClaveInicialModal from '../ClaveInicialModal';

const DATOS = { usuario: 'admin@cliente.pe', clave: 'Mn3-bV6c' };

describe('ClaveInicialModal', () => {
    const writeText = jest.fn();

    beforeEach(() => {
        writeText.mockReset();
        Object.assign(navigator, { clipboard: { writeText } });
    });

    it('no muestra nada si no hay clave', () => {
        render(<ClaveInicialModal datos={null} onClose={jest.fn()} />);
        expect(screen.queryByTestId('clave-inicial')).toBeNull();
    });

    it('muestra usuario, clave y el aviso de guardarla', () => {
        render(<ClaveInicialModal datos={DATOS} onClose={jest.fn()} />);
        expect(screen.getByTestId('clave-inicial-usuario').textContent).toBe('admin@cliente.pe');
        expect(screen.getByTestId('clave-inicial-valor').textContent).toBe('Mn3-bV6c');
        expect(screen.getByText(/Guárdala ahora: no se volverá a mostrar/)).toBeTruthy();
    });

    it('copia la clave y lo confirma', async () => {
        writeText.mockResolvedValue(undefined);
        render(<ClaveInicialModal datos={DATOS} onClose={jest.fn()} />);
        await act(async () => { fireEvent.click(screen.getByTestId('clave-inicial-copiar')); });
        expect(writeText).toHaveBeenCalledWith('Mn3-bV6c');
        expect(screen.getByText('Clave copiada.')).toBeTruthy();
    });

    it('si el navegador no deja copiar, lo dice', async () => {
        writeText.mockRejectedValue(new Error('denegado'));
        render(<ClaveInicialModal datos={DATOS} onClose={jest.fn()} />);
        await act(async () => { fireEvent.click(screen.getByTestId('clave-inicial-copiar')); });
        expect(screen.getByText(/No se pudo copiar/)).toBeTruthy();
    });

    it('sigue en pantalla hasta que se cierra a mano', () => {
        jest.useFakeTimers();
        const onClose = jest.fn();
        render(<ClaveInicialModal datos={DATOS} onClose={onClose} />);
        act(() => { jest.advanceTimersByTime(60000); });
        expect(screen.getByTestId('clave-inicial-valor')).toBeTruthy();
        expect(onClose).not.toHaveBeenCalled();
        fireEvent.click(screen.getByTestId('clave-inicial-cerrar'));
        expect(onClose).toHaveBeenCalledTimes(1);
        jest.useRealTimers();
    });
});
