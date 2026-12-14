/**
 * Voucher del pago (opción `adelantoConVoucher`): se pega al pago que la venta
 * acaba de registrar, de preferencia el que no es en efectivo.
 */
jest.mock('@/utils/fetch', () => ({ get: jest.fn() }));
const subir = jest.fn();
jest.mock('@/zustand/pagos', () => ({ usePagosStore: { getState: () => ({ subirComprobantePago: subir }) } }));
import { get } from '@/utils/fetch';
import { pagoParaVoucher, subirVoucherDeVenta, emparejarPagosConLineas, subirVouchersMixto } from '../voucherDeVenta';

describe('pago para el voucher', () => {
    it('el más reciente que no es efectivo; si no hay, el más reciente', () => {
        const pagos = [
            { id: 1, monto: 20, medioPago: 'YAPE', fecha: '2026-12-09T10:00:00Z' },
            { id: 2, monto: 10, medioPago: 'EFECTIVO', fecha: '2026-12-09T11:00:00Z' },
            { id: 3, monto: 0, medioPago: 'PLIN', fecha: '2026-12-09T12:00:00Z' },
        ];
        expect(pagoParaVoucher(pagos)?.id).toBe(1);
        expect(pagoParaVoucher([pagos[1]])?.id).toBe(2);
        expect(pagoParaVoucher([])).toBeNull();
    });
    it('sube al pago elegido y avisa si no hay pago', async () => {
        (get as jest.Mock).mockResolvedValueOnce({ success: true, data: { pagos: [{ id: 9, monto: 50, medioPago: 'YAPE' }] } });
        subir.mockResolvedValueOnce({ success: true });
        const f = new File(['x'], 'v.jpg', { type: 'image/jpeg' });
        expect(await subirVoucherDeVenta(5, f)).toEqual({ ok: true });
        expect(subir).toHaveBeenCalledWith(9, f);
        (get as jest.Mock).mockResolvedValueOnce({ success: true, data: { pagos: [] } });
        expect((await subirVoucherDeVenta(5, f)).ok).toBe(false);
    });
});

describe('pago mixto: un voucher por línea', () => {
    const pagos = [
        { id: 10, medioPago: 'EFECTIVO', monto: 20 },
        { id: 11, medioPago: 'YAPE', monto: 30, referencia: 'A1' },
        { id: 12, medioPago: 'YAPE', monto: 30, referencia: 'B2' },
        { id: 13, medioPago: 'TRANSFERENCIA', monto: 50 },
    ];
    it('empareja por medio, monto y N° de operación, sin repetir pagos', () => {
        expect(emparejarPagosConLineas(pagos, [
            { method: 'Yape', amount: 30, referencia: 'b2' },
            { method: 'YAPE', amount: 30, referencia: 'A1' },
            { method: 'Transferencia', amount: 50 },
            { method: 'PLIN', amount: 30 },
        ])).toEqual([12, 11, 13, null]);
    });
    it('sube cada foto a su pago y cuenta las que no encontró', async () => {
        (get as jest.Mock).mockResolvedValue({ data: { pagos } });
        subir.mockReset(); subir.mockResolvedValue({ success: true });
        const a = new File(['a'], 'a.png'), b = new File(['b'], 'b.png');
        const fallidos = await subirVouchersMixto(5, [
            { method: 'YAPE', amount: 30, referencia: 'B2', archivo: a },
            { method: 'PLIN', amount: 99, archivo: b },
        ]);
        expect(subir).toHaveBeenCalledTimes(1);
        expect(subir).toHaveBeenCalledWith(12, a);
        expect(fallidos).toBe(1);
    });
});
