/**
 * Entrega a domicilio vs recojo en agencia (PUNTO FERRETERO, 28-11): cómo se
 * muestra el destino y cómo se precarga la dirección del cliente.
 */
import {
    avisoOrigenDireccion,
    destinoParaMostrar,
    precargaDomicilio,
    referenciaCorta,
    type UltimaDireccion,
} from '../direccionDomicilio';

const ULTIMA: UltimaDireccion = {
    origen: 'ENVIO_ANTERIOR',
    direccion: 'Jr. Los Pinos 456',
    distrito: 'Ate',
    distritoUbigeo: '150103',
    provincia: 'Lima',
    departamento: 'Lima',
    referencia: 'Frente al parque, portón verde',
    coordenadas: '-12.05,-77.04',
    celularDest: '999888777',
    nombreDestinatario: 'Ana Díaz',
};

describe('destino para mostrar', () => {
    it('a domicilio: dirección, distrito · provincia y referencia', () => {
        expect(destinoParaMostrar({
            tipoEnvio: 'DOMICILIO', agenciaDestino: 'Av. Sol 123', distrito: 'Wanchaq', provincia: 'Cusco', referencia: 'Portón azul',
        })).toEqual({ tipo: 'DOMICILIO', tipoCorto: 'Domicilio', principal: 'Av. Sol 123', zona: 'Wanchaq · Cusco', referencia: 'Portón azul' });
    });

    it('en agencia: solo la agencia, sin zona ni referencia', () => {
        expect(destinoParaMostrar({
            tipoEnvio: 'AGENCIA', agenciaDestino: 'Shalom Cusco Centro', distrito: 'Wanchaq', referencia: 'no aplica',
        })).toEqual({ tipo: 'AGENCIA', tipoCorto: 'Agencia', principal: 'Shalom Cusco Centro', zona: '', referencia: '' });
    });

    it('el enlace del cliente guarda "dirección - distrito": el distrito no sale dos veces', () => {
        const d = destinoParaMostrar({ tipoEnvio: 'DOMICILIO', agenciaDestino: 'Av. Sol 123 - Wanchaq', direccionDestino: 'Av. Sol 123', distrito: 'Wanchaq' });
        expect(d.principal).toBe('Av. Sol 123');
        expect(d.zona).toBe('Wanchaq');
    });

    it('"Lima · Lima" se queda en "Lima"; la raya del panel cuenta como vacío', () => {
        expect(destinoParaMostrar({ tipoEnvio: 'DOMICILIO', agenciaDestino: 'Av. A 1', distrito: 'Lima', provincia: 'LIMA' }).zona).toBe('Lima');
        expect(destinoParaMostrar({ tipoEnvio: '—', agenciaDestino: '—' })).toEqual({ tipo: null, tipoCorto: '', principal: '', zona: '', referencia: '' });
    });

    it('sin lo escrito en el formulario cae a direccionDestino', () => {
        expect(destinoParaMostrar({ tipoEnvio: 'DOMICILIO', direccionDestino: 'Calle 9' }).principal).toBe('Calle 9');
    });

    it('recorta una referencia larga para el rótulo', () => {
        expect(referenciaCorta('corta')).toBe('corta');
        const larga = referenciaCorta('x'.repeat(200), 50);
        expect(larga).toHaveLength(50);
        expect(larga.endsWith('…')).toBe(true);
    });
});

describe('precarga de la última dirección', () => {
    it('formulario vacío: llena todo', () => {
        expect(precargaDomicilio(ULTIMA, {})).toEqual({
            agenciaDestino: 'Jr. Los Pinos 456',
            distrito: 'Ate',
            distritoUbigeo: '150103',
            provincia: 'Lima',
            departamento: 'Lima',
            referencia: 'Frente al parque, portón verde',
            coordenadas: '-12.05,-77.04',
            celularDest: '999888777',
            nombreDestinatario: 'Ana Díaz',
        });
    });

    it('nunca pisa lo que el usuario escribió, ni le mezcla el distrito de otra dirección', () => {
        const actual = { agenciaDestino: 'Av. Otra 999', celularDest: '911111111' };
        expect(precargaDomicilio(ULTIMA, actual)).toEqual({ nombreDestinatario: 'Ana Díaz' });
    });

    it('misma dirección ya escrita: completa solo lo que falta', () => {
        const actual = { agenciaDestino: 'JR. LOS PINOS 456', distrito: 'Ate', referencia: 'Casa azul', celularDest: '911111111', nombreDestinatario: 'Luis' };
        expect(precargaDomicilio(ULTIMA, actual)).toEqual({
            distritoUbigeo: '150103', provincia: 'Lima', departamento: 'Lima', coordenadas: '-12.05,-77.04',
        });
    });

    it('lo que se trajo solo de la ficha sí se reemplaza por el último envío', () => {
        const deLaFicha = { agenciaDestino: 'Av. Fiscal 100', distrito: 'Miraflores' };
        const actual = { agenciaDestino: 'Av. Fiscal 100', distrito: 'Miraflores' };
        const p = precargaDomicilio(ULTIMA, actual, deLaFicha);
        expect(p.agenciaDestino).toBe('Jr. Los Pinos 456');
        expect(p.distrito).toBe('Ate');
        expect(p.distritoUbigeo).toBe('150103');
    });

    it('distrito escrito a mano distinto: se respeta y no recibe ubigeo ajeno', () => {
        const p = precargaDomicilio(ULTIMA, { distrito: 'Santa Anita' });
        expect(p.agenciaDestino).toBe('Jr. Los Pinos 456');
        expect(p.distrito).toBeUndefined();
        expect(p.distritoUbigeo).toBeUndefined();
        expect(p.provincia).toBeUndefined();
    });

    it('sin respuesta, sin origen o sin dirección: nada', () => {
        expect(precargaDomicilio(null, {})).toEqual({});
        expect(precargaDomicilio({ ...ULTIMA, origen: null }, {})).toEqual({});
        expect(precargaDomicilio({ ...ULTIMA, direccion: null }, {})).toEqual({});
    });
});

describe('aviso de dónde salió la dirección', () => {
    it('dice el origen mientras la dirección siga siendo la que se trajo', () => {
        expect(avisoOrigenDireccion(ULTIMA, 'Jr. Los Pinos 456')).toBe('Dirección del último envío de este cliente');
        expect(avisoOrigenDireccion({ ...ULTIMA, origen: 'CLIENTE' }, 'jr. los pinos 456 ')).toBe('Dirección de la ficha del cliente');
    });

    it('se va si el vendedor la cambia o si no hubo precarga', () => {
        expect(avisoOrigenDireccion(ULTIMA, 'Av. Otra 999')).toBe('');
        expect(avisoOrigenDireccion(null, 'Jr. Los Pinos 456')).toBe('');
        expect(avisoOrigenDireccion(ULTIMA, '')).toBe('');
    });
});
