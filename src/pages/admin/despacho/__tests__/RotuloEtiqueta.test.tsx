/**
 * Etiqueta 80×50: tamaño fijo en mm y los datos que el negocio pega en el
 * paquete (referencia, courier, orden, destinatario, DNI/celular/clave, destino).
 */
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import RotuloEtiqueta from '../RotuloEtiqueta';
import { leerRotuloFormato, guardarRotuloFormato, rotuloPageStyle } from '../rotuloFormato';

it('pinta 80×50 mm con todos los datos y salto de página cuando se pide', () => {
    render(<RotuloEtiqueta saltoDePagina d={{
        referencia: 'NV01-00000014', courier: 'Shalom PRO', nroOrden: '96696478', claveEnvio: '1010',
        nombreDestinatario: 'ORTEGA ROLDAN, DIEGO JESUS', dniDestinatario: '47065472', celular: '991065217',
        ubicacion: 'CUSCO - CUSCO - CUSCO', agenciaNombre: 'CUSCO PARQUE INDUSTRIAL', direccion: 'Av. Industrial 123',
    }} />);
    const el = screen.getByTestId('rotulo-etiqueta');
    expect(el).toHaveStyle({ width: '80mm', height: '50mm', pageBreakAfter: 'always' });
    expect(el).toHaveTextContent('NV01-00000014 · Shalom PRO · Orden 96696478');
    expect(el).toHaveTextContent('ORTEGA ROLDAN, DIEGO JESUS');
    expect(el).toHaveTextContent('DNI 47065472 · CEL 991065217 · CLAVE 1010');
    expect(el).toHaveTextContent('CUSCO PARQUE INDUSTRIAL');
    expect(el).toHaveTextContent('CUSCO - CUSCO - CUSCO');
});

it('sin datos opcionales no rompe y usa la dirección como destino', () => {
    render(<RotuloEtiqueta d={{ nombreDestinatario: 'ROSA QUISPE', celular: '987654321', direccion: 'Av. Los Olivos 123' }} />);
    const el = screen.getByTestId('rotulo-etiqueta');
    expect(el).toHaveTextContent('ROSA QUISPE');
    expect(el).toHaveTextContent('CEL');
    expect(el).not.toHaveTextContent('DNI');
    expect(el).toHaveTextContent('Av. Los Olivos 123');
    expect(el).not.toHaveTextContent('CLAVE');
});

it('a domicilio dice el tipo, la zona y la referencia en una sola línea; en agencia no', () => {
    const { rerender } = render(<RotuloEtiqueta d={{ nombreDestinatario: 'ROSA QUISPE', destino: 'LOCAL', agenciaNombre: 'Av. Los Olivos 123', direccion: 'Av. Los Olivos 123', distrito: 'Comas', provincia: 'Lima', referenciaDireccion: 'Frente al parque, portón verde' }} />);
    const el = screen.getByTestId('rotulo-etiqueta');
    expect(el).toHaveTextContent('DESTINO · DOMICILIO');
    expect(screen.getByTestId('rotulo-etiqueta-zona')).toHaveTextContent('Comas · Lima');
    const ref = screen.getByTestId('rotulo-etiqueta-como-llegar');
    expect(ref).toHaveTextContent('Ref.: Frente al parque, portón verde');
    // Alto fijo: una línea y lo que sobra se corta.
    expect(ref.style.whiteSpace).toBe('nowrap');
    expect(ref.style.textOverflow).toBe('ellipsis');
    rerender(<RotuloEtiqueta d={{ nombreDestinatario: 'ROSA QUISPE', destino: 'AGENCIA', agenciaNombre: 'PAITA', referenciaDireccion: 'no aplica' }} />);
    expect(screen.getByTestId('rotulo-etiqueta')).toHaveTextContent('DESTINO · AGENCIA');
    expect(screen.queryByTestId('rotulo-etiqueta-como-llegar')).toBeNull();
});

it('el formato se recuerda por empresa y define el @page', () => {
    expect(leerRotuloFormato(63)).toBe('TICKET');
    guardarRotuloFormato(63, 'ETIQUETA_80X50');
    expect(leerRotuloFormato(63)).toBe('ETIQUETA_80X50');
    expect(leerRotuloFormato(64)).toBe('TICKET');
    expect(rotuloPageStyle('ETIQUETA_80X50')).toContain('size: 80mm 50mm');
    expect(rotuloPageStyle('TICKET')).toContain('size: 80mm 200mm');
});
