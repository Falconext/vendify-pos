import { useState, useEffect } from 'react';
import { diaLima, hoyLima } from '@/utils/fechaLima';
import { Icon } from '@iconify/react';
import { useComprasStore } from '@/zustand/compras';
import Select from '@/components/Select';
import Modal from '@/components/Modal';
import { tipoCambioService } from '@/services/tipoCambio.service';
import { useCuentasBancariasStore } from '@/zustand/cuentasBancarias';

interface ModalRegistrarPagoCompraProps {
    isOpen: boolean;
    compra: any;
    onClose: () => void;
    onSuccess: () => void;
}

const ModalRegistrarPagoCompra = ({ isOpen, compra, onClose, onSuccess }: ModalRegistrarPagoCompraProps) => {
    const { registrarPagoCompra, loading } = useComprasStore();
    const [monto, setMonto] = useState('');
    const [medioPago, setMedioPago] = useState('EFECTIVO');
    const [observacion, setObservacion] = useState('');
    const [referencia, setReferencia] = useState('');
    // Día en que salió la plata (se anota a veces días después, y con la fecha
    // de hoy no cuadraba con el estado de cuenta del banco).
    const [fechaPago, setFechaPago] = useState(hoyLima());
    const [localCompra, setLocalCompra] = useState<any>(null);
    // Cuenta de la que sale una transferencia. Sin esto el abono no bajaba de
    // ninguna cuenta, y quien paga parte desde una y parte desde otra (IRBA:
    // BCP PRINCIPAL + CUENTA LIBRE) no tenía cómo registrarlo.
    const { cuentas, listar: listarCuentas } = useCuentasBancariasStore();
    const cuentasActivas = (cuentas || []).filter((c) => c.activo);
    const [cuentaBancariaId, setCuentaBancariaId] = useState(0);

    // Sync local state to preserve data during closing animation
    useEffect(() => {
        if (isOpen && compra) {
            setLocalCompra(compra);
        }
    }, [isOpen, compra]);

    // El modal siempre está montado: el monto y el N° de operación del pago
    // anterior no pueden quedar puestos para otra compra.
    useEffect(() => {
        if (!isOpen) return;
        setMonto('');
        setMedioPago('EFECTIVO');
        setObservacion('');
        setReferencia('');
        setFechaPago(hoyLima());
        setCuentaBancariaId(0);
        void listarCuentas();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    // Al pagar por Transferencia, autoseleccionar la primera cuenta activa.
    useEffect(() => {
        if (medioPago === 'TRANSFERENCIA' && !cuentaBancariaId && cuentasActivas.length > 0) {
            setCuentaBancariaId(cuentasActivas[0].id);
        }
    }, [medioPago, cuentas, cuentaBancariaId]);

    const saldoActual = Number(localCompra?.saldo || 0);
    const montoNum = Number(monto) || 0;
    const hoy = hoyLima();
    const emision = diaLima(localCompra?.fechaEmision);
    const errorFecha = !fechaPago
        ? 'Elige la fecha del pago.'
        : fechaPago > hoy
          ? 'No puede ser posterior a hoy.'
          : emision && fechaPago < emision
            ? `No puede ser anterior a la emisión de la compra (${emision.split('-').reverse().join('/')}).`
            : '';
    const pagoAtrasado = !errorFecha && fechaPago < hoy;
    const nuevoSaldo = Math.max(0, saldoActual - montoNum);

    // Compra en dólares: el abono va en US$ (misma moneda que el saldo) y se
    // valoriza en soles con el TC del día; la diferencia contra el TC con el que
    // se registró la compra es la diferencia de cambio.
    const esUSD = String(localCompra?.moneda || 'PEN').toUpperCase() === 'USD';
    const simbolo = esUSD ? '$' : 'S/';
    const tcCompra = Number(localCompra?.tipoCambio) || 0;
    const [tcPago, setTcPago] = useState<string>('');
    const [tcInfo, setTcInfo] = useState<{ fecha: string; venta: number } | null>(null);
    const [tcCargando, setTcCargando] = useState(false);
    useEffect(() => {
        if (!isOpen || !esUSD) return;
        let vivo = true;
        setTcCargando(true);
        tipoCambioService.consultar()
            .then((tc) => {
                if (!vivo || !tc?.venta) return;
                setTcInfo({ fecha: tc.fecha, venta: tc.venta });
                setTcPago(String(tc.venta));
            })
            .catch(() => { if (vivo) { setTcInfo(null); setTcPago(tcCompra ? String(tcCompra) : ''); } })
            .finally(() => { if (vivo) setTcCargando(false); });
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, esUSD]);
    // El modal siempre está montado: el monto, el N° de operación y el TC del pago
    // anterior no pueden quedar puestos para otra compra.
    useEffect(() => {
        if (!isOpen) return;
        setMonto('');
        setMedioPago('EFECTIVO');
        setObservacion('');
        setReferencia('');
        setTcPago('');
        setTcInfo(null);
    }, [isOpen]);
    const tcPagoNum = Number(tcPago) || 0;
    const montoSoles = esUSD ? montoNum * tcPagoNum : montoNum;
    const diferenciaCambio = esUSD && tcCompra > 0 && tcPagoNum > 0 ? (tcPagoNum - tcCompra) * montoNum : 0;

    const handleSubmit = async () => {
        if (montoNum <= 0) return;
        if (montoNum > saldoActual) return;
        if (!localCompra?.id) return;
        if (errorFecha) return;

        if (esUSD && !(tcPagoNum > 0)) return;

        const result = await registrarPagoCompra(localCompra.id, {
            monto: montoNum,
            medioPago,
            observacion: observacion || undefined,
            referencia: referencia || undefined,
            fecha: fechaPago,
            tipoCambio: esUSD ? tcPagoNum : undefined,
            cuentaBancariaId: medioPago === 'TRANSFERENCIA' && cuentaBancariaId ? cuentaBancariaId : undefined,
        });

        if (result && result.success) {
            onSuccess();
        }
    };

    const handlePagarTodo = () => {
        setMonto(saldoActual.toFixed(2));
    };

    return (
        <Modal
            isOpenModal={isOpen}
            closeModal={onClose}
            title={localCompra ? `Registrar Pago: ${localCompra.serie}-${localCompra.numero}` : 'Registrar Pago'}
            width="550px"
            icon="solar:hand-money-bold-duotone"
            iconClass="bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
        >
            <div className="flex flex-col">
                {/* Info de la Compra */}
                <div className="p-5 border-b border-gray-100 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-900/30">
                    <div className="grid grid-cols-2 gap-6 text-sm">
                        <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-gray-100 dark:border-transparent shadow-sm">
                            <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">Proveedor</p>
                            <p className="font-bold text-gray-900 dark:text-white truncate">{localCompra?.proveedor?.nombre || 'Sin nombre'}</p>
                            <p className="text-xs text-gray-500">{localCompra?.proveedor?.nroDoc || '-'}</p>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-gray-100 dark:border-transparent shadow-sm">
                            <p className="text-[10px] text-rose-500 font-bold uppercase mb-1">Saldo Pendiente</p>
                            <p className="text-xl font-black text-rose-600 dark:text-rose-400">{simbolo} {saldoActual.toFixed(2)}</p>
                            {esUSD && tcCompra > 0 && (
                                <p className="text-[11px] text-gray-500 dark:text-gray-400">Registrada al TC {tcCompra.toFixed(3)} · ≈ S/ {(saldoActual * tcCompra).toFixed(2)}</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Form */}
                <div className="p-6 space-y-5">
                    <div className="flex items-end gap-3">
                        <div className="flex-1">
                            <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-2 tracking-wider">Monto a Abonar</label>
                            <div className="relative group">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-1.5 border-r border-gray-200 dark:border-slate-700 pr-3 pointer-events-none group-focus-within:border-violet-500 transition-colors">
                                    <span className="text-gray-400 font-bold">{simbolo}</span>
                                </div>
                                <input
                                    type="number"
                                    value={monto}
                                    onChange={(e) => setMonto(e.target.value)}
                                    placeholder="0.00"
                                    step="0.01"
                                    max={saldoActual}
                                    className="w-full pl-14 pr-4 py-3 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 text-gray-900 dark:text-white rounded-xl focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 transition-all outline-none text-lg font-black"
                                />
                            </div>
                        </div>
                        <button
                            onClick={handlePagarTodo}
                            className="h-[52px] px-4 bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400 rounded-xl hover:bg-violet-100 dark:hover:bg-violet-500/20 transition-all text-xs font-black uppercase tracking-wider shadow-sm"
                        >
                            Pagar Todo
                        </button>
                    </div>

                    {esUSD && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-2 tracking-wider">TC del pago (S/ por US$)</label>
                                <input
                                    type="number"
                                    step="0.0001"
                                    value={tcPago}
                                    onChange={(e) => setTcPago(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 text-gray-900 dark:text-white rounded-xl focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 transition-all outline-none font-bold"
                                />
                                <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                                    {tcCargando ? 'Consultando TC de SUNAT…' : tcInfo ? `TC venta SUNAT de hoy: ${tcInfo.venta.toFixed(3)}. Si pagaste a otro TC, corrígelo.` : 'No se pudo obtener el TC de SUNAT: ingresa el TC al que pagaste.'}
                                </p>
                            </div>
                            <div className="bg-sky-50 dark:bg-sky-900/20 border border-sky-100 dark:border-sky-900/40 rounded-xl p-3 text-xs text-sky-900 dark:text-sky-200 space-y-1">
                                <div className="flex justify-between"><span>Sale de tu bolsillo</span><strong>S/ {montoSoles.toFixed(2)}</strong></div>
                                <div className="flex justify-between">
                                    <span>Diferencia de cambio</span>
                                    <strong className={diferenciaCambio > 0.004 ? 'text-rose-600' : diferenciaCambio < -0.004 ? 'text-emerald-600' : ''}>
                                        {diferenciaCambio > 0.004 ? `pérdida S/ ${diferenciaCambio.toFixed(2)}` : diferenciaCambio < -0.004 ? `ganancia S/ ${Math.abs(diferenciaCambio).toFixed(2)}` : 'S/ 0.00'}
                                    </strong>
                                </div>
                                <p className="text-[10px] text-sky-700/80 dark:text-sky-300/70">Frente al TC {tcCompra.toFixed(3)} con el que se registró la compra.</p>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <Select
                            error=""
                            label="Medio de Pago"
                            name="medioPago"
                            defaultValue="EFECTIVO"
                            onChange={(id: any, value: string) => setMedioPago(value)}
                            options={[
                                { value: 'EFECTIVO', label: 'Efectivo' },
                                { value: 'YAPE', label: 'Yape' },
                                { value: 'PLIN', label: 'Plin' },
                                { value: 'TRANSFERENCIA', label: 'Transferencia' },
                                { value: 'TARJETA', label: 'Tarjeta' },
                            ]}
                        />
                        <div>
                            <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-2 tracking-wider">Referencia (opcional)</label>
                            <input
                                type="text"
                                value={referencia}
                                onChange={(e) => setReferencia(e.target.value)}
                                placeholder="Nro. operación"
                                className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 text-gray-900 dark:text-white rounded-xl focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 transition-all outline-none"
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="fecha-pago-compra" className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-2 tracking-wider">Fecha de pago</label>
                        <input
                            id="fecha-pago-compra"
                            type="date"
                            value={fechaPago}
                            min={emision || undefined}
                            max={hoy}
                            onChange={(e) => setFechaPago(e.target.value)}
                            className={`w-full px-4 py-2.5 bg-white dark:bg-slate-900 border text-gray-900 dark:text-white rounded-xl focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 transition-all outline-none ${errorFecha ? 'border-rose-400' : 'border-gray-200 dark:border-slate-800'}`}
                        />
                        {errorFecha ? (
                            <p className="mt-1 text-[11px] font-semibold text-rose-600">{errorFecha}</p>
                        ) : pagoAtrasado && medioPago === 'EFECTIVO' ? (
                            <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-400">Como es de otro día, no se descuenta de la caja abierta de hoy.</p>
                        ) : null}
                    </div>

                    {medioPago === 'TRANSFERENCIA' && (
                        cuentasActivas.length === 0 ? (
                            <p className="text-[11px] text-amber-600 dark:text-amber-400">
                                No hay cuentas bancarias registradas. Agrégalas en <strong>Mi Negocio → Cuentas Bancarias</strong> para elegir de cuál sale el pago.
                            </p>
                        ) : (
                            <Select
                                label="Banco / Cuenta"
                                name="cuentaBancaria"
                                options={cuentasActivas.map((c) => ({ id: c.id, value: `${c.alias || c.banco} — ${c.numeroCuenta} (${c.moneda})` }))}
                                onChange={(id) => setCuentaBancariaId(Number(id))}
                                value={(() => { const c = cuentasActivas.find((x) => x.id === cuentaBancariaId); return c ? `${c.alias || c.banco} — ${c.numeroCuenta} (${c.moneda})` : ''; })()}
                                withLabel
                                error={null}
                            />
                        )
                    )}

                    <div>
                        <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-2 tracking-wider">Observación (opcional)</label>
                        <textarea
                            value={observacion}
                            onChange={(e) => setObservacion(e.target.value)}
                            placeholder="Notas adicionales..."
                            rows={2}
                            className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 text-gray-900 dark:text-white rounded-xl focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 transition-all outline-none resize-none"
                        />
                    </div>

                    {montoNum > 0 && (
                        <div className="bg-emerald-50 dark:bg-emerald-500/10 rounded-2xl p-4 border border-emerald-100 dark:border-emerald-500/20 flex items-center justify-between shadow-sm">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-md shadow-emerald-200 dark:shadow-none">
                                    <Icon icon="solar:double-alt-arrow-right-bold" />
                                </div>
                                <span className="text-xs font-bold text-gray-600 dark:text-gray-400 uppercase tracking-wider">Saldo Resultante:</span>
                            </div>
                            <span className={`text-xl font-black ${nuevoSaldo > 0 ? 'text-orange-600' : 'text-emerald-600'}`}>
                                {simbolo} {nuevoSaldo.toFixed(2)}
                            </span>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-5 border-t border-gray-100 dark:border-slate-800 flex gap-3 justify-end">
                    <button
                        onClick={onClose}
                        className="px-6 py-3 text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-slate-900 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition-all font-bold text-sm"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={loading || montoNum <= 0 || montoNum > saldoActual || (esUSD && !(tcPagoNum > 0)) || !!errorFecha}
                        className="px-8 py-3 btn-accent rounded-xl transition-all font-bold text-sm shadow-lg shadow-black/20 dark:shadow-none flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed group"
                    >
                        {loading ? (
                            <>
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                Procesando...
                            </>
                        ) : (
                            <>
                                <Icon icon="solar:check-circle-bold" className="text-lg group-hover:scale-125 transition-transform" />
                                Confirmar Pago
                            </>
                        )}
                    </button>
                </div>
            </div>
        </Modal>
    );
};

export default ModalRegistrarPagoCompra;
