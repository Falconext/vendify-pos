import { render, screen } from '@testing-library/react';
import { RotuloMarca } from '../RotuloMarca';
import HojasRotuloMarca from '../RotuloMarca';
import { enHojas, lineasRotuloMarca, ROTULO_MARCA_DEFAULT, rotuloMarcaDesdeEmpresa } from '../rotuloMarcaConfig';
import type { DatosRotulo } from '../RotuloTicket';

/**
 * Rótulo con el diseño de la empresa (GONBAQUI, 13-11): nombre y apellido,
 * destino, DNI, la agencia o el repartidor que lo lleva y "FRÁGIL".
 */
const shalom: DatosRotulo = {
    nroOrden: '123', claveOrden: null, nombreDestinatario: 'Sarmiento Zavala Geoffrey Anthony Luis', dniDestinatario: '10734715871'.slice(0, 8),
    ubicacion: 'CAJAMARCA - HUALGAYOC - BAMBAMARCA', agenciaNombre: 'BAMBAMARCA', direccion: '', transportista: 'SHALOM_PRO', destino: 'AGENCIA', celular: '987654321',
};
const indrive: DatosRotulo = {
    nroOrden: null, claveOrden: null, nombreDestinatario: 'Ana Pérez', dniDestinatario: '00000000', ubicacion: '', agenciaNombre: '',
    direccion: 'Av. Los Olivos 123', distrito: 'San Martín de Porres', transportista: 'PROPIOS', repartidor: 'inDrive', destino: 'LOCAL',
};

describe('qué lleva el rótulo de marca', () => {
    it('Shalom: ciudad en grande, ruta completa, DNI, courier y agencia, FRÁGIL', () => {
        expect(lineasRotuloMarca(shalom, ROTULO_MARCA_DEFAULT)).toEqual({
            nombre: 'SARMIENTO ZAVALA GEOFFREY ANTHONY LUIS',
            dni: '10734715',
            destino: 'BAMBAMARCA',
            destinoDetalle: 'CAJAMARCA - HUALGAYOC - BAMBAMARCA',
            courier: 'SHALOM PRO',
            agencia: 'AGENCIA BAMBAMARCA',
            celular: '',
            destacado: 'FRÁGIL',
        });
    });

    it('reparto local: distrito, dirección y quién lo lleva (repartidor); DNI de relleno no sale', () => {
        const l = lineasRotuloMarca(indrive, ROTULO_MARCA_DEFAULT);
        expect(l.destino).toBe('SAN MARTÍN DE PORRES');
        expect(l.destinoDetalle).toBe('AV. LOS OLIVOS 123');
        expect(l.courier).toBe('INDRIVE');
        expect(l.agencia).toBe('');
        expect(l.dni).toBe('');
    });

    it('envío "a domicilio" sin dirección pero con agencia: sale la agencia como destino', () => {
        const l = lineasRotuloMarca({ ...shalom, destino: 'LOCAL', ubicacion: '', agenciaNombre: 'MARCONA', distrito: '', direccion: '' }, ROTULO_MARCA_DEFAULT);
        expect(l.destino).toBe('MARCONA');
        expect(l.courier).toBe('SHALOM PRO');
        expect(l.agencia).toBe('AGENCIA MARCONA');
    });

    it('agencia de Shalom sin courier elegido: igual dice SHALOM (GONBAQUI 14-11)', () => {
        expect(lineasRotuloMarca({ ...shalom, transportista: null }, ROTULO_MARCA_DEFAULT).courier).toBe('SHALOM');
    });

    it('config guardada antes del 14-11 (sin mostrarCourier): el courier sale igual', () => {
        const viejo = rotuloMarcaDesdeEmpresa({ mostrarAgencia: false, mostrarDni: false })!;
        const l = lineasRotuloMarca(shalom, viejo);
        expect(l.courier).toBe('SHALOM PRO');
        expect(l.agencia).toBe('');
    });

    it('lo que el empresario apaga no sale; destacado vacío = sin FRÁGIL', () => {
        const l = lineasRotuloMarca(shalom, { ...ROTULO_MARCA_DEFAULT, mostrarDni: false, mostrarCourier: false, mostrarAgencia: false, mostrarCelular: true, destacado: '' });
        expect(l.dni).toBe('');
        expect(l.courier).toBe('');
        expect(l.agencia).toBe('');
        expect(l.celular).toBe('987654321');
        expect(l.destacado).toBe('');
    });

    it('la config guardada se completa con los valores por defecto y limpia lo inválido', () => {
        expect(rotuloMarcaDesdeEmpresa(null)).toBeNull();
        const c = rotuloMarcaDesdeEmpresa({ modo: 'raro', colorBarra: 'rojo', pie: 'Cosmética' })!;
        expect(c.modo).toBe('marca');
        expect(c.colorBarra).toBe(ROTULO_MARCA_DEFAULT.colorBarra);
        expect(c.pie).toBe('Cosmética');
        expect(c.destacado).toBe('FRÁGIL');
    });

    it('de a dos por hoja', () => {
        expect(enHojas([1, 2, 3]).map((h) => h.length)).toEqual([2, 1]);
    });
});

describe('render', () => {
    it('pinta nombre, destino, agencia y FRÁGIL; con franja de la marca', () => {
        render(<RotuloMarca d={shalom} cfg={{ ...ROTULO_MARCA_DEFAULT, pie: 'Cosmética · Hogar', contacto: 'WhatsApp 902 848 858' }} marca="Gonbaqui" />);
        expect(screen.getByTestId('rotulo-marca-nombre').textContent).toBe('SARMIENTO ZAVALA GEOFFREY ANTHONY LUIS');
        expect(screen.getByTestId('rotulo-marca-destino').textContent).toBe('BAMBAMARCA');
        expect(screen.getByTestId('rotulo-marca-courier').textContent).toBe('SHALOM PRO');
        expect(screen.getByTestId('rotulo-marca-agencia').textContent).toBe('AGENCIA BAMBAMARCA');
        expect(screen.getByTestId('rotulo-marca-destacado').textContent).toBe('FRÁGIL');
        expect(screen.getByText('COSMÉTICA · HOGAR')).toBeTruthy();
        expect(screen.getByText('GONBAQUI')).toBeTruthy();
    });

    it('con su imagen de fondo: el diseño es la imagen y no se arma logo ni franja', () => {
        const fondo = 'data:image/png;base64,AAAA';
        render(<RotuloMarca d={shalom} cfg={{ ...ROTULO_MARCA_DEFAULT, modo: 'fondo', fondo, pie: 'Cosmética' }} marca="Gonbaqui" logo="https://x/logo.png" />);
        expect(screen.getByTestId('rotulo-marca').getAttribute('style')).toContain(fondo);
        expect(screen.queryByText('GONBAQUI')).toBeNull();
        expect(screen.queryByText('COSMÉTICA')).toBeNull();
        expect(screen.getByTestId('rotulo-marca-destacado').textContent).toBe('FRÁGIL');
    });

    it('3 rótulos = 2 hojas A4', () => {
        render(<HojasRotuloMarca rotulos={[shalom, indrive, shalom]} cfg={ROTULO_MARCA_DEFAULT} />);
        expect(screen.getAllByTestId('rotulo-marca-hoja')).toHaveLength(2);
        expect(screen.getAllByTestId('rotulo-marca')).toHaveLength(3);
    });
});
