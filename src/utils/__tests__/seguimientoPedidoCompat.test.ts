import { descuentosDelPedido, resumenEntrega, totalDelPedido } from '../seguimientoPedido';

/**
 * Ventana de despliegue: Vercel y Railway no salen al mismo tiempo. La página
 * nueva tiene que leer la respuesta del backend anterior (fila del pedido con
 * Decimal como texto, sin `entrega`) y la del backend con lista blanca.
 */
const S = (t: string | null) => (t ?? '').replace(/\s/g, ' ');

describe('Seguimiento: compatibilidad entre versiones del backend', () => {
    it('backend anterior, delivery: costo cobrado y total con el cupón', () => {
        const viejo = { tipoEntrega: 'ENVIO', subtotal: '100', costoEnvio: '10', descuentoCupon: '10.00', cuponCodigo: 'HOLA', total: '100', empresa: { envioACoordinar: false } };
        const r = resumenEntrega(viejo);
        expect(r.tipo).toBe('DOMICILIO');
        expect(S(r.costoEnvio)).toBe('S/ 10.00');
        expect(totalDelPedido(viejo)).toBe(100);
        expect(descuentosDelPedido(viejo).map((f) => f.etiqueta)).toEqual(['Cupón HOLA']);
    });

    it('backend anterior, agencia: se deduce del courier elegido', () => {
        expect(resumenEntrega({ tipoEntrega: 'ENVIO', envioCourier: 'SHALOM', costoEnvio: 0, empresa: { envioACoordinar: true } })).toMatchObject({
            tipo: 'AGENCIA',
            costoEnvio: 'A coordinar',
        });
    });

    it('backend con lista blanca: usa el bloque `entrega` aunque falten los campos viejos', () => {
        const nuevo = {
            tipoEntrega: 'RECOJO',
            subtotal: 50,
            total: 50,
            costoEnvio: 0,
            descuentoCupon: 0,
            cuponCodigo: null,
            entrega: { tipo: 'RECOJO', costo: 0, motivoSinCosto: null, envioGratisDesde: null, tiempoPreparacionMin: null, recojo: { lugar: 'Principal', direccion: 'Av. 2', horario: null }, agencia: null },
        };
        const r = resumenEntrega(nuevo);
        expect(r.costoEnvio).toBeNull();
        expect(r.preparacion).toBeNull();
        expect(r.filas).toEqual([
            { etiqueta: 'Recoges en', valor: 'Principal' },
            { etiqueta: 'Dirección', valor: 'Av. 2' },
        ]);
        expect(descuentosDelPedido(nuevo)).toEqual([]);
    });
});
