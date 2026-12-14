import { descuentosDelPedido, resumenEntrega, textoCostoEnvio, totalDelPedido, type EntregaSeguimiento } from '../seguimientoPedido';

const entrega = (e: Partial<EntregaSeguimiento>): EntregaSeguimiento => ({
    tipo: 'DOMICILIO',
    costo: 0,
    motivoSinCosto: null,
    envioGratisDesde: null,
    tiempoPreparacionMin: null,
    recojo: null,
    agencia: null,
    ...e,
});
const S = (t: string) => t.replace(/\s/g, ' ');

describe('Seguimiento: entrega real', () => {
    it('recojo: sin "Delivery", con lugar, dirección, horario y preparación configurada', () => {
        const r = resumenEntrega({
            entrega: entrega({ tipo: 'RECOJO', tiempoPreparacionMin: 45, recojo: { lugar: 'Sede Norte', direccion: 'Jr. Norte 5', horario: 'Lun-Sáb 9-7' } }),
        });
        expect(r.titulo).toBe('Recojo en tienda');
        expect(r.costoEnvio).toBeNull();
        expect(r.preparacion).toBe('Preparación aprox. 45 min');
        expect(r.filas).toEqual([
            { etiqueta: 'Recoges en', valor: 'Sede Norte' },
            { etiqueta: 'Dirección', valor: 'Jr. Norte 5' },
            { etiqueta: 'Horario', valor: 'Lun-Sáb 9-7' },
        ]);
    });

    it('sin tiempo configurado no se inventa "20-30 min"', () => {
        expect(resumenEntrega({ entrega: entrega({ tipo: 'RECOJO', recojo: { lugar: null, direccion: null, horario: null } }) }).preparacion).toBeNull();
    });

    it('pedido terminado: ya no muestra tiempo de preparación', () => {
        expect(resumenEntrega({ entrega: entrega({ tiempoPreparacionMin: 30 }) }, true).preparacion).toBeNull();
    });

    it('delivery pagado: el costo real', () => {
        expect(S(resumenEntrega({ entrega: entrega({ costo: 12.5 }) }).costoEnvio!)).toMatch(/S\/ 12\.50/);
    });

    it('delivery en 0: dice por qué', () => {
        expect(S(textoCostoEnvio(entrega({ motivoSinCosto: 'UMBRAL', envioGratisDesde: 150 }))!)).toMatch(/^Gratis \(compra desde S\/ 150\.00\)$/);
        expect(textoCostoEnvio(entrega({ motivoSinCosto: 'CUPON' }))).toBe('Gratis (cupón)');
        expect(textoCostoEnvio(entrega({ motivoSinCosto: 'A_COORDINAR' }))).toBe('A coordinar');
        expect(textoCostoEnvio(entrega({ motivoSinCosto: 'SIN_COSTO' }))).toBe('Gratis');
    });

    it('agencia: courier, agencia, orden y que la clave llega aparte; sin minutos de preparación', () => {
        const r = resumenEntrega({
            entrega: entrega({
                tipo: 'AGENCIA',
                costo: 10,
                tiempoPreparacionMin: 30,
                agencia: { courier: 'Shalom', agencia: 'Shalom Cusco', numeroOrden: '123', tieneClave: true, estado: 'EN_AGENCIA' },
            }),
        });
        expect(r.titulo).toBe('Envío por agencia');
        expect(r.preparacion).toBeNull();
        expect(r.filas.map((f) => f.etiqueta)).toEqual(['Courier', 'Agencia', 'N.º de orden', 'Estado del envío', 'Clave de retiro']);
        expect(r.filas.find((f) => f.etiqueta === 'Estado del envío')?.valor).toBe('Listo para recoger en la agencia');
    });

    it('backend anterior sin `entrega`: recojo no se presenta como delivery gratis', () => {
        const r = resumenEntrega({ tipoEntrega: 'RECOJO', costoEnvio: 0, sede: { nombre: 'Centro', direccion: 'Av. 1' } });
        expect(r.costoEnvio).toBeNull();
        expect(r.filas[0]).toEqual({ etiqueta: 'Recoges en', valor: 'Centro' });
    });
});

describe('Seguimiento: descuentos y total', () => {
    it('cada promoción y el cupón como filas negativas', () => {
        const filas = descuentosDelPedido({
            promociones: [{ nombre: '2x1 polos', descuento: 15.5 }],
            descuentoPromociones: 15.5,
            descuentoCupon: 10,
            cuponCodigo: 'BIENVENIDA',
        });
        expect(filas.map((f) => ({ ...f, valor: S(f.valor) }))).toEqual([
            { etiqueta: '2x1 polos', valor: '- S/ 15.50' },
            { etiqueta: 'Cupón BIENVENIDA', valor: '- S/ 10.00' },
        ]);
    });

    it('sin descuentos no hay filas', () => {
        expect(descuentosDelPedido({ descuentoCupon: 0 })).toEqual([]);
    });

    it('el total es el cobrado (con descuentos), no subtotal + envío', () => {
        expect(totalDelPedido({ subtotal: 100, costoEnvio: 10, descuentoCupon: 10, total: 100 })).toBe(100);
        expect(totalDelPedido({ subtotal: 100, costoEnvio: 10, descuentoCupon: 10, descuentoPromociones: 5 })).toBe(95);
    });
});
