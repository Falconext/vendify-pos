import { Icon } from '@iconify/react';
import { VOUCHER_TIPOS } from '../voucherDeVenta';

/**
 * "Foto del voucher" del pago (opción `adelantoConVoucher`). Opcional: se sube
 * al pago de la venta después de emitir.
 */
export default function VoucherVentaInput({ archivo, onChange, testId = 'voucher-adelanto' }: { archivo: File | null; onChange: (f: File | null) => void; testId?: string }) {
    return (
        <div className="mt-2 flex items-center gap-2" data-testid="voucher-adelanto-bloque">
            <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-violet-300 bg-violet-50/50 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-50 dark:border-violet-800 dark:bg-violet-900/10 dark:text-violet-300">
                <Icon icon="solar:camera-add-linear" width={16} />
                <span className="truncate">{archivo ? archivo.name : 'Foto del voucher (opcional)'}</span>
                <input
                    type="file"
                    accept={VOUCHER_TIPOS}
                    data-testid={testId}
                    className="hidden"
                    onChange={(e) => onChange(e.target.files?.[0] ?? null)}
                />
            </label>
            {archivo && (
                <button type="button" onClick={() => onChange(null)} title="Quitar voucher" className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20">
                    <Icon icon="solar:trash-bin-minimalistic-linear" width={15} />
                </button>
            )}
        </div>
    );
}
