/**
 * "Así sale tu pedido": cuando el negocio no tiene su WhatsApp conectado, el
 * panel abre wa.me con este texto. Tiene que decir lo mismo que el que manda
 * el servidor, y no saludar con un nombre que no es nombre.
 */
import {
    courierParaCliente,
    esFotoDeDespacho,
    mensajeFotosDespacho,
} from '../mensajeFotosDespacho';
import { enlaceAlCliente } from '../mensajeTrazabilidad';

const FOTOS = ['https://s3/entregas/a.webp', 'https://s3/entregas/b.webp'];

describe('el mensaje con las fotos antes del despacho', () => {
    it('lleva el documento, el cliente, el courier y los enlaces (igual que el servidor)', () => {
        expect(
            mensajeFotosDespacho({
                documento: 'NP01-00000015',
                cliente: 'JUAN PEREZ',
                transportista: 'SHALOM_PRO',
                urls: FOTOS,
            }),
        ).toBe(
            [
                'Hola JUAN PEREZ, así sale tu pedido NP01-00000015.',
                'Lo enviamos por Shalom.',
                '',
                'Fotos de tu pedido antes del despacho:',
                'https://s3/entregas/a.webp',
                'https://s3/entregas/b.webp',
                '',
                'Guárdalas: son la constancia de cómo salió tu paquete.',
            ].join('\n'),
        );
    });

    it('no saluda con un nombre genérico ni inventa courier', () => {
        const texto = mensajeFotosDespacho({
            documento: 'B001-00000021',
            cliente: 'CLIENTES VARIOS',
            transportista: 'OTRO',
            urls: [FOTOS[0]],
        });
        expect(texto.startsWith('Hola, así sale tu pedido B001-00000021.')).toBe(true);
        expect(texto).not.toContain('Lo enviamos');
        expect(texto).toContain('Foto de tu pedido antes del despacho:');
    });

    it('nombra Olva, la otra agencia y el reparto propio', () => {
        expect(courierParaCliente('OLVA')?.nombre).toBe('Olva Courier');
        expect(courierParaCliente('OTRA_AGENCIA', ' Cavassa  Cargo ')?.nombre).toBe('Cavassa Cargo');
        expect(courierParaCliente('OTRA_AGENCIA', '')).toBeNull();
        expect(
            mensajeFotosDespacho({ documento: 'NV01-1', transportista: 'PROPIOS', urls: FOTOS }),
        ).toContain('Te lo llevamos con nuestro reparto.');
    });

    it('entra entero en el enlace de wa.me', () => {
        const enlace = enlaceAlCliente(
            '987654321',
            mensajeFotosDespacho({ documento: 'NP01-00000015', urls: FOTOS }),
        );
        expect(enlace.startsWith('https://wa.me/51987654321?text=')).toBe(true);
        expect(decodeURIComponent(enlace.split('text=')[1])).toContain(FOTOS[1]);
    });
});

describe('a qué bloque va cada foto', () => {
    it('sin etapa es prueba de entrega: lo que ya había', () => {
        expect(esFotoDeDespacho({})).toBe(false);
        expect(esFotoDeDespacho({ etapa: 'ENTREGA' })).toBe(false);
        expect(esFotoDeDespacho({ etapa: 'DESPACHO' })).toBe(true);
    });
});
