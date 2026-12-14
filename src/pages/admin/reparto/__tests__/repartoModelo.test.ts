/**
 * Reparto propio: lo que no depende de React. Etiquetas, orden de las
 * entregas, enlace al mapa, qué botones tocan en cada estado y validaciones.
 */
import {
    MEDIOS_COBRO, MOTIVOS_NO_ENTREGA, accionesEntrega, contarFotos, coordenadasTexto, enlaceComoLlegar,
    errorCobro, errorNoEntregado, esPendiente, etiquetaMedio, etiquetaMotivo, etiquetaSituacion,
    mensajeParaMotorizado, ordenarEntregas, pideNroOperacion, soles, telefonoWhatsapp, urlsFotos, zonaTexto,
} from '../repartoModelo';

describe('etiquetas', () => {
    it('situación en castellano; lo desconocido se muestra tal cual', () => {
        expect(etiquetaSituacion('SIN_ASIGNAR')).toBe('Sin asignar');
        expect(etiquetaSituacion('NO_ENTREGADO')).toBe('No entregado');
        expect(etiquetaSituacion('RARO')).toBe('RARO');
        expect(etiquetaSituacion(null)).toBe('—');
    });

    it('los seis motivos del contrato, y manda el texto del backend si viene', () => {
        expect(MOTIVOS_NO_ENTREGA.map((m) => m.value)).toEqual([
            'CLIENTE_AUSENTE', 'DIRECCION_INCORRECTA', 'RECHAZO_PEDIDO', 'NO_TENIA_PAGO', 'REPROGRAMO_CLIENTE', 'OTRO',
        ]);
        expect(etiquetaMotivo('CLIENTE_AUSENTE')).toBe('No había nadie');
        expect(etiquetaMotivo('OTRO', 'Perro bravo en la puerta')).toBe('Perro bravo en la puerta');
        expect(etiquetaMotivo(null)).toBe('Sin motivo');
    });

    it('medios de cobro: los cinco del contrato, sin "No cobrar"', () => {
        expect(MEDIOS_COBRO.map((m) => m.value)).toEqual(['EFECTIVO', 'YAPE', 'PLIN', 'TRANSFERENCIA', 'POS']);
        expect(etiquetaMedio('YAPE')).toBe('Yape');
        expect(pideNroOperacion('EFECTIVO')).toBe(false);
        expect(pideNroOperacion('YAPE')).toBe(true);
        expect(pideNroOperacion('')).toBe(false);
    });

    it('soles con dos decimales', () => {
        expect(soles(35)).toBe('S/ 35.00');
        expect(soles(undefined)).toBe('S/ 0.00');
    });
});

describe('ordenarEntregas', () => {
    const e = (comprobanteId: number, situacion: string, turnoEnvio?: string) => ({ comprobanteId, situacion, turnoEnvio });

    it('lo que está en la calle primero, luego por salir (por turno), al final lo cerrado', () => {
        const lista = [e(1, 'ENTREGADO'), e(2, 'ASIGNADO', 'TARDE'), e(3, 'EN_CAMINO'), e(4, 'ASIGNADO', 'MANANA'), e(5, 'NO_ENTREGADO'), e(6, 'DEVUELTO')];
        expect(ordenarEntregas(lista).map((x) => x.comprobanteId)).toEqual([3, 4, 2, 5, 1, 6]);
    });

    it('no toca el arreglo original', () => {
        const lista = [e(2, 'ENTREGADO'), e(1, 'EN_CAMINO')];
        ordenarEntregas(lista);
        expect(lista.map((x) => x.comprobanteId)).toEqual([2, 1]);
    });

    it('pendiente = por salir o en camino', () => {
        expect(esPendiente({ situacion: 'ASIGNADO' })).toBe(true);
        expect(esPendiente({ situacion: 'EN_CAMINO' })).toBe(true);
        expect(esPendiente({ situacion: 'NO_ENTREGADO' })).toBe(false);
        expect(esPendiente({ situacion: 'ENTREGADO' })).toBe(false);
    });
});

describe('accionesEntrega (transiciones del contrato)', () => {
    it('por salir: puede salir y entregar, no "no se pudo"', () => {
        expect(accionesEntrega({ estado: 'CONFIRMADO', aCobrar: 0 })).toMatchObject({ salir: true, entregar: true, noEntregar: false, cobrar: false });
        expect(accionesEntrega({ estado: 'PREPARANDO' }).salir).toBe(true);
    });

    it('en camino: entregar o no se pudo', () => {
        expect(accionesEntrega({ estado: 'EN_CAMINO', aCobrar: 20 })).toMatchObject({ salir: false, entregar: true, noEntregar: true, cobrar: true });
    });

    it('entregado o devuelto: nada, salvo declarar el cobro de lo entregado', () => {
        expect(accionesEntrega({ estado: 'ENTREGADO', aCobrar: 20 })).toMatchObject({ salir: false, entregar: false, noEntregar: false, cobrar: true, cerrado: true });
        expect(accionesEntrega({ estado: 'DEVUELTO', aCobrar: 20 })).toMatchObject({ entregar: false, cobrar: false });
    });

    it('cobro ya confirmado por el jefe: no se corrige', () => {
        expect(accionesEntrega({ estado: 'ENTREGADO', aCobrar: 20, cobro: { monto: 20, medio: 'YAPE', confirmadoEn: '2026-11-28T15:00:00Z' } }).cobrar).toBe(false);
    });
});

describe('Cómo llegar', () => {
    it('por coordenadas si las hay (texto, objeto o arreglo)', () => {
        expect(coordenadasTexto('-12.0464, -77.0428')).toBe('-12.0464,-77.0428');
        expect(coordenadasTexto({ lat: -12.1, lng: -77.2 })).toBe('-12.1,-77.2');
        expect(coordenadasTexto({ latitud: '-12.1', longitud: '-77.2' })).toBe('-12.1,-77.2');
        expect(coordenadasTexto([-12.1, -77.2])).toBe('-12.1,-77.2');
        expect(enlaceComoLlegar({ coordenadas: '-12.0464,-77.0428', direccion: 'Av. Lima 123' }))
            .toBe('https://www.google.com/maps/dir/?api=1&destination=-12.0464%2C-77.0428');
    });

    it('coordenadas basura no cuentan', () => {
        expect(coordenadasTexto('')).toBeNull();
        expect(coordenadasTexto('abc,def')).toBeNull();
        expect(coordenadasTexto('0,0')).toBeNull();
        expect(coordenadasTexto('-120,-77')).toBeNull();
        expect(coordenadasTexto({})).toBeNull();
    });

    it('sin coordenadas, por el texto de la dirección con su distrito', () => {
        expect(enlaceComoLlegar({ direccion: 'Mz B Lt 5', distrito: 'Ancón', provincia: 'Lima' }))
            .toBe(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('Mz B Lt 5, Ancón, Lima')}`);
        expect(enlaceComoLlegar({})).toBeNull();
    });

    it('"Lima, Lima" no se repite', () => {
        expect(zonaTexto('Lima', 'LIMA')).toBe('Lima');
        expect(zonaTexto('Ate', 'Lima')).toBe('Ate, Lima');
        expect(zonaTexto(null, null)).toBe('');
    });

    it('WhatsApp: 51 delante del celular de 9 dígitos', () => {
        expect(telefonoWhatsapp('957 039 998')).toBe('51957039998');
        expect(telefonoWhatsapp('+51 957039998')).toBe('51957039998');
        expect(telefonoWhatsapp('')).toBe('');
    });
});

describe('validaciones', () => {
    it('no entregado: motivo obligatorio y nota obligatoria con OTRO', () => {
        expect(errorNoEntregado('', '')).toBe('Elige el motivo.');
        expect(errorNoEntregado('OTRO', '  ')).toBe('Escribe qué pasó.');
        expect(errorNoEntregado('OTRO', 'se inundó la calle')).toBeNull();
        expect(errorNoEntregado('CLIENTE_AUSENTE', '')).toBeNull();
    });

    it('cobro: monto mayor que cero y medio', () => {
        expect(errorCobro('', 'EFECTIVO')).toBe('Escribe cuánto cobraste.');
        expect(errorCobro('0', 'EFECTIVO')).toBe('Escribe cuánto cobraste.');
        expect(errorCobro('35', '')).toBe('Elige cómo te pagó.');
        expect(errorCobro('35.50', 'YAPE')).toBeNull();
    });
});

describe('fotos', () => {
    it('acepta conteo o lista', () => {
        expect(contarFotos(2)).toBe(2);
        expect(contarFotos([{ url: 'a' }, 'b'])).toBe(2);
        expect(contarFotos(undefined)).toBe(0);
        expect(urlsFotos([{ url: 'https://x/a.jpg' }, 'https://x/b.jpg', { id: 1 }])).toEqual(['https://x/a.jpg', 'https://x/b.jpg']);
        expect(urlsFotos(3)).toEqual([]);
    });
});

describe('mensaje para el motorizado sin usuario', () => {
    it('lleva pedido, destino y lo que cobra', () => {
        const texto = mensajeParaMotorizado(
            { referencia: 'NV01-12', destinatario: 'Rosa', direccion: 'Mz B Lt 5', distrito: 'Ancón', aCobrar: 35 },
        );
        expect(texto).toContain('*NV01-12* — Rosa');
        expect(texto).toContain('📍 Mz B Lt 5, Ancón');
        expect(texto.endsWith('💵 Cobrar S/ 35.00')).toBe(true);
    });

    it('pagado: lo dice', () => {
        expect(mensajeParaMotorizado({ referencia: 'NV01-13', cliente: 'Luis', aCobrar: 0 })).toContain('✅ Ya está pagado');
    });
});
