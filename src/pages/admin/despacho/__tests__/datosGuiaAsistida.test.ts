import { camposGuiaAsistida, erroresOrdenShalom, faltanParaGuiaAsistida, leerOrdenShalom, nombreTamanoShalom } from '../datosGuiaAsistida';

describe('guía asistida de Shalom · datos para copiar', () => {
    it('arma los datos en el orden de Shalom y deja el celular en 9 dígitos', () => {
        const campos = camposGuiaAsistida({
            origen: 'AV MALECON CHECA CDRA. 1', destino: 'ZARUMILLA - ZARUMILLA - TUMBES', dni: '00362614',
            nombre: 'Sarita  Infante de Silva', celular: '+51 982 906 659', tamano: 'PAQUETE XS (pequeño)', paquetes: 1, clave: '3618',
        });
        expect(campos.map((c) => c.id)).toEqual(['origen', 'destino', 'dni', 'nombre', 'celular', 'tamano', 'clave']);
        expect(campos.find((c) => c.id === 'celular')?.valor).toBe('982906659');
        expect(campos.find((c) => c.id === 'nombre')?.valor).toBe('Sarita Infante de Silva');
    });

    it('la cantidad solo sale si es más de un paquete y los vacíos no salen', () => {
        expect(camposGuiaAsistida({ destino: 'CUSCO', paquetes: 3 }).map((c) => c.id)).toEqual(['destino', 'paquetes']);
        expect(camposGuiaAsistida({})).toEqual([]);
    });

    it('avisa qué falta antes de ir a Shalom', () => {
        expect(faltanParaGuiaAsistida({ destino: 'CUSCO', dni: '', celular: '' })).toEqual(['el documento de quien recibe', 'el celular de quien recibe']);
        expect(faltanParaGuiaAsistida({ destino: 'CUSCO', dni: '1', celular: '9' })).toEqual([]);
    });
});

describe('guía asistida de Shalom · leer lo que devuelve Shalom', () => {
    it('lee el ticket de Shalom (Hierba Sana, 01-12)', () => {
        const ticket = 'DATOS TICKET SHALOM CORONEL PORTILLO - PUCALLPA CALLERIA CALLERIA JR JOSE GALVEZ - TERRESTRE NRO. ORDEN: 105916126CÓDIGO: WNWM Fecha Emisión: 2026-11-29 14:13:25';
        expect(leerOrdenShalom(ticket)).toEqual({ nroOrden: '105916126', claveOrden: 'WNWM' });
    });

    it('lee el encabezado del rastreo y los dos datos sueltos', () => {
        expect(leerOrdenShalom('Orden #106096103 · clave JCH3')).toEqual({ nroOrden: '106096103', claveOrden: 'JCH3' });
        expect(leerOrdenShalom('105916126 WNWM')).toEqual({ nroOrden: '105916126', claveOrden: 'WNWM' });
        expect(leerOrdenShalom(' 105916126 - wnwm ')).toEqual({ nroOrden: '105916126', claveOrden: '' });
        expect(leerOrdenShalom('código: wn4m orden 105916126')).toEqual({ nroOrden: '105916126', claveOrden: 'WN4M' });
    });

    it('solo el número: el código queda vacío, no se inventa', () => {
        expect(leerOrdenShalom('105916126')).toEqual({ nroOrden: '105916126', claveOrden: '' });
        expect(leerOrdenShalom('')).toEqual({ nroOrden: '', claveOrden: '' });
        expect(leerOrdenShalom('hola, ya la hice')).toEqual({ nroOrden: '', claveOrden: '' });
    });

    it('no toma la fecha ni el año como código', () => {
        expect(leerOrdenShalom('NRO. ORDEN: 105916126 Fecha 2026-11-29')).toEqual({ nroOrden: '105916126', claveOrden: '' });
    });

    it('valida el formato', () => {
        expect(erroresOrdenShalom('105916126', 'WNWM')).toEqual([]);
        expect(erroresOrdenShalom('', '')).toHaveLength(2);
        expect(erroresOrdenShalom('NV01-17', 'WNWM')[0]).toMatch(/solo números/);
        expect(erroresOrdenShalom('105916126', 'WNW')[0]).toMatch(/4 letras o números/);
    });
});

describe('guía asistida de Shalom · tamaño del paquete', () => {
    const productos = [{ id: 900002, nombre: 'PAQUETE XXS' }, { id: 900003, nombre: 'PAQUETE XS (pequeño)', porDefecto: true }];
    it('el elegido, o el de por defecto si no se eligió', () => {
        expect(nombreTamanoShalom(productos, 900002)).toBe('PAQUETE XXS');
        expect(nombreTamanoShalom(productos, null)).toBe('PAQUETE XS (pequeño)');
        expect(nombreTamanoShalom([], 900002)).toBeNull();
    });
});
