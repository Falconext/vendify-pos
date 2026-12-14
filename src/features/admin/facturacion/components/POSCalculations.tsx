import { useEffect, useMemo, useRef, useState } from "react";
import CanalVentaPicker from "@/components/CanalVentaPicker";
import { createPortal } from "react-dom";
import ModalConfirm from '@/components/ModalConfirm';
import { Icon } from "@iconify/react";
import { AnimatePresence, motion } from "framer-motion";
import { useCuentasBancariasStore } from "@/zustand/cuentasBancarias";
import useAlertStore from "@/zustand/alert";
import { useDebounce } from "@/hooks/useDebounce";
import { get } from "@/utils/fetch";
import EmitidoContent from "@/pages/admin/facturacion/modalResponseInvoice/EmitidoContent";
import { descripcionParaImpresion } from "@/utils/descripcion-vehiculo";
import type { PaymentLine } from "../useFacturacionViewModel";
import { getFormatoImpresionDefault } from "@/utils/formatoImpresion";
import ComprobantePrintPage from "@/pages/admin/facturacion/comprobanteImprimir";
import { type FormatoImpresion } from "@/utils/formatoImpresion";
import { avisosDestinatario } from '../envioDeVenta';
import ModalCorregirMedioPago from "@/pages/admin/facturacion/ModalCorregirMedioPago";
import { useAuthStore } from "@/zustand/auth";
import { ventaBloqueadaEnSede } from "@/utils/ventaEnSede";
import { medioExtra, metodosDelPos } from "@/utils/mediosPago";
import { medioConOperacion } from "@/utils/asesorComercial";
import VoucherVentaInput from "./VoucherVentaInput";


const METODO_LOGOS: Record<string, string> = {
    Efectivo: '/assets/pagos/efectivo.png',
    Yape: '/assets/pagos/yape.png',
    Plin: '/assets/pagos/plin.png',
    Transferencia: '/assets/pagos/transferencia.png',
    Tarjeta: '/assets/pagos/tarjeta.png',
};

/**
 * Aviso "este pago necesita Boleta o Factura" (Perfil → Configuración →
 * posExigirCpeMedioPago). Vive en la columna de métodos de pago, con el mismo
 * lenguaje visual de las tarjetas de método: el cambio es un clic y no se pierde
 * ni el carrito ni el cobro. Factura solo si el cliente tiene RUC.
 */
/**
 * RUC para la factura, escrito en la misma ventana de pago. Mientras se escribe
 * (RUC o razón social) se sugieren los clientes con RUC ya guardados; Enter o
 * un clic en la sugerencia deja la venta en Factura con ese cliente. Un RUC
 * nuevo de 11 dígitos se trae de SUNAT y se registra. No se pierde el cobro.
 */
function RucParaFactura({ vm, onCancelar }: { vm: any; onCancelar?: () => void }) {
    const [texto, setTexto] = useState('');
    const [sugeridos, setSugeridos] = useState<any[]>([]);
    const [activo, setActivo] = useState(0);
    const q = useDebounce(texto.trim(), 250);

    useEffect(() => {
        if (q.length < 3) { setSugeridos([]); return; }
        let vigente = true;
        get(`clientes?search=${encodeURIComponent(q)}&limit=8`).then((resp: any) => {
            if (!vigente) return;
            const lista = resp?.data?.clientes ?? resp?.data?.data ?? [];
            const conRuc = (Array.isArray(lista) ? lista : [])
                .filter((c: any) => String(c?.nroDoc || '').replace(/\D/g, '').length === 11)
                .slice(0, 5);
            setSugeridos(conRuc);
            setActivo(0);
        });
        return () => { vigente = false; };
    }, [q]);

    const elegir = (ruc: string) => { if (!vm.rucFacturaLoading) vm.facturarConRuc(ruc); };
    const enviar = () => {
        const soloDigitos = texto.replace(/\D/g, '');
        // Un RUC completo manda sobre la sugerencia (la lista busca "contiene").
        if (/^\d{11}$/.test(texto.trim())) return elegir(soloDigitos);
        if (sugeridos[activo]) return elegir(sugeridos[activo].nroDoc);
        useAlertStore.getState().alert('Escribe el RUC (11 dígitos) o elige un cliente de la lista', 'warning');
    };

    return (
        <div data-enter-nativo data-testid="pos-ruc-factura" className="mt-2.5">
            <div className="flex gap-1.5">
                <input
                    autoFocus
                    aria-label="RUC o razón social del cliente"
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); enviar(); }
                        else if (e.key === 'ArrowDown' && sugeridos.length) { e.preventDefault(); setActivo((i) => Math.min(i + 1, sugeridos.length - 1)); }
                        else if (e.key === 'ArrowUp' && sugeridos.length) { e.preventDefault(); setActivo((i) => Math.max(i - 1, 0)); }
                        else if (e.key === 'Escape' && onCancelar) { e.preventDefault(); e.stopPropagation(); onCancelar(); }
                    }}
                    placeholder="RUC o razón social del cliente"
                    className="min-w-0 flex-1 rounded-lg border border-violet-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-violet-400"
                />
                <button
                    type="button"
                    onClick={enviar}
                    disabled={vm.rucFacturaLoading || !texto.trim()}
                    title="Buscar"
                    className="grid w-8 shrink-0 place-items-center rounded-lg bg-violet-600 text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <Icon icon={vm.rucFacturaLoading ? 'svg-spinners:180-ring' : 'solar:magnifer-linear'} width={15} />
                </button>
            </div>
            {sugeridos.length > 0 && (
                <ul role="listbox" className="mt-1 overflow-hidden rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg">
                    {sugeridos.map((c, i) => (
                        <li key={c.id ?? c.nroDoc} role="option" aria-selected={i === activo}>
                            <button
                                type="button"
                                onMouseEnter={() => setActivo(i)}
                                onClick={() => elegir(c.nroDoc)}
                                className={`flex w-full items-baseline gap-2 px-2.5 py-1.5 text-left text-xs ${i === activo ? 'bg-violet-50 dark:bg-violet-900/30' : ''}`}
                            >
                                <span className="shrink-0 font-bold tabular-nums text-gray-900 dark:text-white">{c.nroDoc}</span>
                                <span className="truncate text-gray-500 dark:text-gray-400">{c.nombre}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/**
 * Factura elegida pero el cliente no tiene RUC (p. ej. "Cliente por definir"):
 * en vez de emitir una factura sin cliente, se pide el RUC acá mismo.
 */
function FacturaSinRucCard({ vm }: { vm: any }) {
    return (
        <div data-testid="pos-factura-sin-ruc" className="mt-3 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-2.5">
            <p className="text-xs font-extrabold text-gray-900 dark:text-white">Falta el RUC para la factura</p>
            <RucParaFactura vm={vm} />
        </div>
    );
}

function CpeRequeridoCard({ vm }: { vm: any }) {
    const medios: string = vm.cpeRequeridoMedios || 'este medio';
    const actual: string = String(vm.formValues?.comprobante || 'comprobante interno').toLowerCase();
    const tieneRuc = String(vm.selectedClient?.nroDoc || '').length === 11;
    const [pidiendoRuc, setPidiendoRuc] = useState(false);
    return (
        <div data-testid="pos-cpe-requerido" className="mt-4 rounded-2xl border border-violet-200 dark:border-violet-800/60 bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-violet-950/40 dark:to-indigo-950/30 p-4">
            <div className="flex items-start gap-3">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-violet-600 text-white flex items-center justify-center shadow-lg shadow-violet-500/30">
                    <Icon icon="solar:document-add-bold" width={20} />
                </div>
                <div className="min-w-0">
                    <p className="text-sm font-extrabold text-gray-900 dark:text-white leading-tight">Este pago va con Boleta o Factura</p>
                    <p className="mt-1 text-xs text-gray-600 dark:text-gray-300 leading-snug">
                        Tu empresa pide comprobante electrónico cuando el cliente paga por <span className="font-bold">{medios}</span>. La {actual} no se puede emitir así: elige uno para continuar o cobra en efectivo.
                    </p>
                </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
                <button
                    type="button"
                    onClick={() => vm.cambiarComprobanteA('BOLETA')}
                    className="flex flex-col items-center gap-1 rounded-xl border-2 border-violet-600 bg-violet-600 text-white px-3 py-3 transition-all hover:bg-violet-700 active:scale-[0.98] shadow-md shadow-violet-500/25"
                >
                    <Icon icon="solar:bill-list-bold" width={22} />
                    <span className="text-sm font-extrabold">Boleta</span>
                    <span className="text-[10px] opacity-80">DNI o sin documento</span>
                </button>
                <button
                    type="button"
                    onClick={() => (tieneRuc ? vm.cambiarComprobanteA('FACTURA') : setPidiendoRuc(true))}
                    disabled={vm.esRUS}
                    data-testid="pos-cpe-factura"
                    title={vm.esRUS ? 'Régimen RUS: solo Boleta' : (!tieneRuc ? 'El cliente elegido no tiene RUC' : undefined)}
                    className={`flex flex-col items-center gap-1 rounded-xl border-2 px-3 py-3 transition-all active:scale-[0.98] ${vm.esRUS
                        ? 'border-gray-200 dark:border-slate-700 bg-gray-100 dark:bg-slate-800 text-gray-400 cursor-not-allowed'
                        : 'border-violet-200 dark:border-violet-800 bg-white dark:bg-slate-900 text-violet-700 dark:text-violet-300 hover:border-violet-500 hover:bg-violet-50 dark:hover:bg-violet-900/30'}`}
                >
                    <Icon icon="solar:document-text-bold" width={22} />
                    <span className="text-sm font-extrabold">Factura</span>
                    <span className={`text-[10px] ${tieneRuc ? 'opacity-70' : 'text-amber-600 dark:text-amber-400 font-semibold'}`}>{tieneRuc ? 'Cliente con RUC' : 'Escribe el RUC'}</span>
                </button>
            </div>
            {pidiendoRuc && !tieneRuc && <RucParaFactura vm={vm} onCancelar={() => setPidiendoRuc(false)} />}
        </div>
    );
}

// Línea marcada como operación gratuita (Catálogo 07: 11-16/21/31-37) — el P.U. sigue
// siendo informativo, pero el importe cobrado es 0. No suma al importe total.
/**
 * Los formatos que ofrece el modal. A5 sigue disponible en "Configurar
 * formato": acá no se usa, y tener tres botones para elegir entre ticket y A4
 * solo estorba en el momento de cobrar.
 */
const FORMATOS_PREVIEW: FormatoImpresion[] = ['TICKET', 'A4'];

/**
 * Ancho real de cada formato en px (96 dpi) y cuánto se achica para que entre
 * en el panel del modal. Mismos valores que el modal "Configurar formato".
 */
const PREVIEW_DIMS: Record<FormatoImpresion, { width: number; scale: number }> = {
    A4: { width: 794, scale: 0.5 },
    A5: { width: 559, scale: 0.7 },
    TICKET: { width: 302, scale: 1 },
};

export const POSCalculations = ({ vm, printFn, handleOpenNewTab, printFormValues, ticketEmitido }: { vm: any, printFn: any, handleOpenNewTab: any, printFormValues?: any, ticketEmitido?: any }) => {
    const total: number = vm.totalAdjusted ?? 0;
    const { cuentas, listar } = useCuentasBancariasStore();
    const cuentasActivas = cuentas.filter((cuenta) => cuenta.activo !== false);
    // Modal "Continuar pago": tipos de pago (izq) + preview del comprobante (der)
    const [showPago, setShowPago] = useState(false);
    // Formato de la vista previa del modal. Arranca en TICKET porque es lo que
    // se imprime en el mostrador; A4 está para revisar antes de emitir.
    const [formatoPreview, setFormatoPreview] = useState<FormatoImpresion>('TICKET');

    useEffect(() => {
        listar();
    }, [listar]);

    // Farmacia: ítems con receta pendiente
    const recetasPendientes = vm.isFarmaciaRetail
        ? (vm.productsInvoice || []).filter((p: any) => p.pendienteReceta).length
        : 0;
    const hayRecetasPendientes = recetasPendientes > 0;
    const hayProductos = Array.isArray(vm.productsInvoice) && vm.productsInvoice.length > 0;

    // Una nota de crédito no cobra nada: devuelve o anula. Pedir método de pago,
    // monto recibido y vuelto para anular una boleta no tiene sentido y confunde.
    //
    // Saltearlo es seguro: `crearFormal` deriva el tipo 07 a `crearNotaCredito`
    // (comprobante.service.ts), que nunca registra un pago en caja, y los valores
    // que el modal habría fijado ya son los correctos por defecto — paymentMethod
    // arranca en 'Efectivo' y formaPagoTipo cae a 'Contado'.
    //
    // La nota de DÉBITO queda fuera a propósito: esa sí recorre el flujo completo
    // de `crearFormal`, que llega a registrarPagosDeEmision.
    const esNotaCredito = ['NOTA DE CREDITO', 'NOTA DE CRÉDITO'].includes(
        String(vm.formValues?.comprobante || '').toUpperCase(),
    );
    const emiteSinPasoDePago = vm.isQuotationRoute || esNotaCredito;
    const { auth: authPos, sedeActiva: sedeActivaPos } = useAuthStore();
    // Los de siempre + los que la empresa activó en Configuración (Izipay, Niubiz…).
    const METODOS = useMemo(() => metodosDelPos((authPos as any)?.empresa), [authPos]);
    // Cotización, nota de pedido y OT no son venta: siguen. El backend lo rechaza igual.
    const noEsVenta = ['NP', 'OT'].includes(String(vm.formValues?.tipoDoc || ''));
    const sinVentaEnSede =
        !emiteSinPasoDePago &&
        !noEsVenta &&
        !(vm.isEditNotaVenta && !vm.editaHaciaFormal) &&
        ventaBloqueadaEnSede(authPos as any, sedeActivaPos?.id);

    // Confirmación explícita antes de anular. Emitir la nota quedó a un clic al
    // sacarle el paso de pago —que no cobraba nada, pero obligaba a detenerse—, y
    // sin ninguna pausa es fácil anular el documento de al lado sin darse cuenta.
    // Anular es irreversible: una vez que SUNAT acepta la nota, no se deshace.
    const [confirmarNota, setConfirmarNota] = useState(false);
    const docAnulado = String(vm.formValues?.numDocAfectado || `${vm.serie || ''}-${vm.correlative || ''}`)
        .toUpperCase()
        .replace(/^-|-$/g, '');
    const motivoNota = (vm.typesOperation as any[])
        ?.find((op: any) => op.id === Number(vm.formValues?.motivoId))?.descripcion || 'Nota de crédito';

    // Editando una nota ya cobrada: el cobro es solo el SALDO (nuevo total − lo
    // ya pagado). "Exacto", el vuelto, el faltante y el pago mixto se miden
    // contra este monto; sin pago previo es el total, como siempre.
    const pagoPrevio: number = Number(vm.pagoPrevio ?? 0);
    const enModoSaldo = pagoPrevio > 0;
    // Nota de pedido con adelanto: se cobra el adelanto, no el total.
    const adelantoNota: number = Number(vm.adelantoNotaContado ?? 0);
    const cobroObjetivo: number = enModoSaldo ? Number(vm.montoACobrar ?? 0) : (adelantoNota > 0 ? adelantoNota : total);
    const aDevolver: number = enModoSaldo ? Number(vm.montoADevolver ?? 0) : 0;
    const sinCobroPendiente = enModoSaldo && cobroObjetivo <= 0;
    const [corrigiendoPago, setCorrigiendoPago] = useState(false);
    // Efectivo simple con un monto recibido menor a lo que se cobra.
    const faltanteEfectivo: number = Number(vm.faltanteEfectivo ?? 0);

    // Split payment helpers
    const splitTotal = (vm.splitPayments as PaymentLine[])
        .reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const splitRemaining = Math.max(0, cobroObjetivo - splitTotal);
    const splitExcess = Math.max(0, splitTotal - cobroObjetivo);
    const splitCashTotal = (vm.splitPayments as PaymentLine[])
        .filter((p) => String(p.method).trim().toUpperCase() === 'EFECTIVO')
        .reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const sinCobrarAhora = Boolean(vm.sinCobrarAhora);
    const avisosEnvio = vm.envioActivo ? avisosDestinatario(vm.envioData ?? {}, vm.selectedClient) : [];
    const splitValid = sinCobroPendiente || sinCobrarAhora || Math.abs(splitTotal - cobroObjetivo) < 0.01 || (splitExcess > 0 && splitCashTotal + 0.01 >= splitExcess);
    const splitChange = splitValid ? Number(splitExcess.toFixed(2)) : 0;

    const updateSplitAmount = (idx: number, value: number) => {
        vm.setSplitPayments((curr: PaymentLine[]) => {
            const next = [...curr];
            next[idx] = { ...next[idx], amount: value };
            return next;
        });
    };

    const updateSplitMethod = (idx: number, method: string) => {
        vm.setSplitPayments((curr: PaymentLine[]) => {
            const next = [...curr];
            const cuentaId = method === 'Transferencia' ? (cuentasActivas[0]?.id || null) : null;
            next[idx] = { ...next[idx], method, referencia: '', cuentaBancariaId: cuentaId, cuentaBancariaLabel: accountLabel(cuentaId), tarjetaMarca: '', tarjetaTipo: method === 'Tarjeta' ? 'Débito' : '', tarjetaUltimos4: '' };
            return next;
        });
    };

    const updateSplitDetail = (idx: number, patch: Partial<PaymentLine>) => {
        vm.setSplitPayments((curr: PaymentLine[]) => {
            const next = [...curr];
            next[idx] = { ...next[idx], ...patch };
            return next;
        });
    };

    const addSplitRow = () => {
        vm.setSplitPayments((curr: PaymentLine[]) => {
            if (curr.length >= 5) return curr;
            const usedMethods = curr.map((p) => p.method);
            const nextMethod = METODOS.find(m => !usedMethods.includes(m)) ?? 'Efectivo';
            return [...curr, { method: nextMethod, amount: 0 }];
        });
    };

    const removeSplitRow = (idx: number) => {
        vm.setSplitPayments((curr: PaymentLine[]) => {
            if (curr.length <= 2) return curr;
            return curr.filter((_: any, i: number) => i !== idx);
        });
        vm.quitarVoucherMixto?.(idx);
    };

    const handleFillRemaining = (idx: number) => {
        vm.setSplitPayments((curr: PaymentLine[]) => {
            const otherTotal = curr.reduce((s, p, i) => i === idx ? s : s + (Number(p.amount) || 0), 0);
            const fill = parseFloat(Math.max(0, cobroObjetivo - otherTotal).toFixed(2));
            const next = [...curr];
            next[idx] = { ...next[idx], amount: fill };
            return next;
        });
    };

    // Yape y Plin también: el N° de operación es lo que se busca al conciliar.
    const needsReference = (method?: string) => ['TRANSFERENCIA', 'TARJETA', 'YAPE', 'PLIN'].includes(String(method || '').toUpperCase());
    const needsBankAccount = (method?: string) => String(method || '').toUpperCase() === 'TRANSFERENCIA';
    // Últimos 4 DÍGITOS de la cuenta: con formatos con guiones (BCP "191-1234567-0-29")
    // `slice(-4)` devolvía "0-29" y así salía impreso en el ticket.
    const ultimos4 = (numero?: string | null) => String(numero ?? '').replace(/\D/g, '').slice(-4);
    // Etiqueta que va al ticket ("Cuenta: …"): si el negocio le puso alias a la
    // cuenta, ese alias basta (ya la identifica y suele incluir al titular); sin
    // alias, banco + terminación para distinguirla.
    const accountLabel = (id?: number | null) => {
        const cuenta = cuentasActivas.find((item) => item.id === Number(id));
        if (!cuenta) return '';
        if (cuenta.alias?.trim()) return cuenta.alias.trim();
        const fin = ultimos4(cuenta.numeroCuenta);
        return `${cuenta.banco || ''}${fin ? ` ····${fin}` : ''}`.trim();
    };
    const selectedCuentaId = vm.paymentDetail?.cuentaBancariaId || (needsBankAccount(vm.paymentMethod) ? cuentasActivas[0]?.id : null);

    useEffect(() => {
        if (needsBankAccount(vm.paymentMethod) && !vm.paymentDetail?.cuentaBancariaId && cuentasActivas[0]?.id) {
            vm.setPaymentDetail((curr: PaymentLine) => ({ ...curr, cuentaBancariaId: cuentasActivas[0].id, cuentaBancariaLabel: accountLabel(cuentasActivas[0].id) }));
        }
    }, [vm.paymentMethod, cuentasActivas[0]?.id]);

    const renderPaymentTraceFields = (
        line: PaymentLine,
        onChange: (patch: Partial<PaymentLine>) => void,
        dense = false,
    ) => {
        if (!needsReference(line.method)) return null;
        const inputClass = `${dense ? 'py-1.5 text-[11px]' : 'py-2 text-xs'} w-full rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 font-semibold text-gray-800 dark:text-white outline-none focus:ring-1 focus:ring-emerald-400`;
        return (
            <div className={`${dense ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-2 gap-2'} ${dense ? 'mt-1' : ''}`}>
                {needsBankAccount(line.method) && (
                    <select
                        value={line.cuentaBancariaId || selectedCuentaId || ''}
                        onChange={(e) => {
                            const id = Number(e.target.value) || null;
                            onChange({ cuentaBancariaId: id, cuentaBancariaLabel: accountLabel(id) });
                        }}
                        className={inputClass}
                    >
                        <option value="">Cuenta destino</option>
                        {cuentasActivas.map((cuenta) => (
                            <option key={cuenta.id} value={cuenta.id}>
                                {(cuenta.alias || cuenta.banco)} ··{ultimos4(cuenta.numeroCuenta)}
                            </option>
                        ))}
                    </select>
                )}
                {String(line.method || '').toUpperCase() === 'TARJETA' && (
                    <select
                        value={line.tarjetaTipo || 'Débito'}
                        onChange={(e) => onChange({ tarjetaTipo: e.target.value })}
                        className={inputClass}
                    >
                        <option value="Débito">Débito</option>
                        <option value="Crédito">Crédito</option>
                    </select>
                )}
                <input
                    value={line.referencia || ''}
                    onChange={(e) => onChange({ referencia: e.target.value })}
                    placeholder={`${line.method?.toUpperCase() === 'TARJETA' ? 'N° voucher / operación' : 'N° operación'}${vm.pideOperacion ? ' (obligatorio)' : ''}`}
                    data-testid="pago-referencia"
                    className={inputClass}
                />
                {String(line.method || '').toUpperCase() === 'TARJETA' && (
                    <input
                        value={line.tarjetaUltimos4 || ''}
                        onChange={(e) => onChange({ tarjetaUltimos4: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                        placeholder="Últimos 4"
                        className={inputClass}
                    />
                )}
            </div>
        );
    };

    // ── Valores para la vista previa (mismo formato que el ticket impreso) ──
    const empresaPreview = vm.auth?.empresa;
    const clientePreview = vm.selectedClient;
    const isCreditoPreview = vm.formValues?.medioPago === 'Crédito';
    const comprobanteRawPreview = String(vm.formValues?.comprobante || '').toUpperCase()
        || (vm.formValues?.tipoComprobante === '01' ? 'FACTURA' : 'BOLETA');
const clientePreviewNombre = clientePreview?.nombre || vm.formValuesClient?.nombre || 'CLIENTE VARIOS';
    const clientePreviewDoc = clientePreview?.nroDoc || vm.formValuesClient?.nroDoc || '';
    const clientePreviewDireccion = (clientePreview?.direccion || vm.formValuesClient?.direccion || '').toString().trim();
    // Pago inicial (adelanto) en una venta a crédito: mixto = suma de líneas; simple = campo adelanto.
    const inicialCreditoPreview = isCreditoPreview
        ? (vm.isMixedPayment ? splitTotal : Number(vm.adelanto || 0))
        : 0;
    const metodoPreviewLabel = vm.isMixedPayment ? 'MIXTO' : (isCreditoPreview ? (inicialCreditoPreview > 0 ? String(vm.adelantoMetodo || 'EFECTIVO').toUpperCase() : 'CRÉDITO') : String(vm.paymentMethod || 'EFECTIVO').toUpperCase());
    const vueltoPreview = isCreditoPreview ? 0 : (vm.isMixedPayment ? splitChange : (vm.isCashPayment ? (vm.vueltoCalculado || 0) : 0));
    const creditoMensaje = inicialCreditoPreview > 0
        ? `Venta a crédito con pago inicial de S/ ${inicialCreditoPreview.toFixed(2)} (${metodoPreviewLabel}). El resto queda a crédito.`
        : 'Venta a crédito — no requiere método de pago (o configura un pago inicial en “Configurar venta”).';
    // Preferir el vendedor de campo elegido; si no hay, el emisor.
    const vendedorCampoNombrePreview = vm.vendedorCampoId
        ? (vm.vendedoresCampo?.find((u: any) => u.id === vm.vendedorCampoId)?.nombre)
        : null;
const simboloPreview = vm.monedaSimbolo || 'S/';

    // ── Transición del modal: pago → procesando → emitido (dentro del mismo modal) ──
    const emitStep: 'pago' | 'procesando' | 'emitido' = vm.IsOpenModalSuccessInvoice
        ? (vm.isLoading ? 'procesando' : 'emitido')
        : 'pago';
    const isEmitPhase = vm.IsOpenModalSuccessInvoice;
    const closeEmitido = () => { vm.closeModalResponse?.(); setShowPago(false); };

    // Impresión automática (opt-in por empresa): apenas el comprobante queda
    // emitido se abre la impresión en el formato configurado, sin que la cajera
    // tenga que elegirlo. El ref evita repetirla si el componente se re-renderiza
    // mientras el modal sigue abierto; se rearma al cerrar el modal.
    const autoImpresionHecha = useRef(false);
    useEffect(() => {
        if (emitStep !== 'emitido') {
            if (emitStep === 'pago') autoImpresionHecha.current = false;
            return;
        }
        if (autoImpresionHecha.current) return;
        if (vm.auth?.empresa?.imprimirAutomatico !== true) return;
        autoImpresionHecha.current = true;
        handleOpenNewTab(getFormatoImpresionDefault(vm.auth?.empresa));
    }, [emitStep, vm.auth?.empresa?.imprimirAutomatico, handleOpenNewTab, vm.auth?.empresa]);
    const facturaSinRuc = !vm.isQuotationRoute && String(vm.formValues?.tipoDoc || '') === '01'
        && String(vm.selectedClient?.nroDoc || '').replace(/\D/g, '').length !== 11;
    // Mismas condiciones que deshabilitan el botón EMITIR/ACTUALIZAR.
    const emitirBloqueado = vm.cpeRequeridoPorMedioPago || (!isCreditoPreview && ((vm.isMixedPayment && !splitValid) || faltanteEfectivo > 0));

    // Enter emite (pedido de cajeros: escribir el monto y Enter, sin ir al mouse).
    // El ref evita una doble emisión si se mantiene o repite la tecla mientras la
    // primera petición todavía no cambió el modal a "procesando".
    const emitiendoConEnter = useRef(false);
    useEffect(() => {
        if (!showPago || emitStep !== 'pago') {
            emitiendoConEnter.current = false;
            return;
        }
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Enter' || e.repeat || e.isComposing || e.defaultPrevented) return;
            if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
            const el = e.target as HTMLElement | null;
            const tag = el?.tagName;
            // EMITIR, Cancelar y la X ya responden al Enter por sí mismos. En el
            // resto de botones (Efectivo, Yape, Exacto…) el foco queda ahí tras el
            // clic, y lo esperado es que Enter emita, no que vuelva a elegir Yape.
            // En un textarea o un select el Enter tiene su propio uso.
            if (el?.closest('[data-enter-nativo]')) return;
            if (tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'A') return;
            if (el?.closest('[role="listbox"], [role="combobox"], [role="menu"]')) return;
            e.preventDefault();
            if (emitirBloqueado || emitiendoConEnter.current) return;
            emitiendoConEnter.current = true;
            Promise.resolve(vm.addInvoiceReceipt()).finally(() => {
                emitiendoConEnter.current = false;
            });
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [showPago, emitStep, emitirBloqueado, vm.addInvoiceReceipt]);

    const continuarPago = () => {
        if (!hayProductos || sinVentaEnSede) return;
        if (esNotaCredito) {
            setConfirmarNota(true);
        } else if (emiteSinPasoDePago) {
            vm.addInvoiceReceipt();
        } else {
            // Incluye la EDICIÓN de una nota de venta: pasa por el paso de
            // pago para poder registrar/actualizar el cobro (parcial/mixto).
            setShowPago(true);
        }
    };

    // Atajos del mostrador (pedido DEMENVER): Enter en la venta abre "Continuar
    // pago" y Esc en "emitido" cierra para la siguiente venta (Esc en el pago
    // vuelve al carrito). Solo el paso de pago: cotización y nota de crédito
    // emiten directo y no deben salir de una tecla.
    const hayOtraVentana = () => Boolean(document.querySelector('[data-krk-modal], .fixed.inset-0[class*="z-[9999"]'));
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.defaultPrevented || e.repeat || e.isComposing) return;
            if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
            const el = e.target as HTMLElement | null;
            if (e.key === 'Escape') {
                if (hayOtraVentana()) return;
                if (emitStep === 'emitido') {
                    e.preventDefault();
                    closeEmitido();
                    setTimeout(() => vm.barcodeRef?.current?.focus(), 80);
                } else if (showPago && emitStep === 'pago') {
                    e.preventDefault();
                    setShowPago(false);
                }
                return;
            }
            if (e.key !== 'Enter' || showPago || isEmitPhase) return;
            if (emiteSinPasoDePago || hayRecetasPendientes || !hayProductos) return;
            if (hayOtraVentana()) return;
            const tag = el?.tagName;
            if (tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
            // En un campo con texto, Enter es de ese campo (buscar, escanear,
            // cantidad…); vacío, ya no tiene nada que hacer y pasa a cobrar.
            if (tag === 'INPUT' && String((el as HTMLInputElement).value || '').trim() !== '') return;
            if (el?.closest('[role="listbox"], [role="combobox"], [role="menu"]')) return;
            e.preventDefault();
            continuarPago();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    const elegirMetodo = (m: string) => {
        vm.setPaymentMethod(m);
        vm.setPaymentDetail((curr: PaymentLine) => ({
            ...curr,
            method: m,
            cuentaBancariaId: needsBankAccount(m) ? (curr.cuentaBancariaId || cuentasActivas[0]?.id || null) : null,
            cuentaBancariaLabel: needsBankAccount(m) ? accountLabel(curr.cuentaBancariaId || cuentasActivas[0]?.id) : '',
            referencia: '',
            tarjetaTipo: m === 'Tarjeta' ? (curr.tarjetaTipo || 'Débito') : '',
            tarjetaUltimos4: '',
        }));
    };

    // Flechas para recorrer los métodos de pago (pedido DEMENVER): la grilla es
    // de 3 columnas, así que ←/→ avanzan de a uno y ↑/↓ de a una fila. En un
    // campo de texto o número las flechas son del campo (cursor, monto).
    const metodoActual = vm.paymentMethod;
    useEffect(() => {
        if (!showPago || emitStep !== 'pago' || vm.isMixedPayment) return;
        if (vm.formValues?.medioPago === 'Crédito') return;
        const PASO: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
        const onKey = (e: KeyboardEvent) => {
            const paso = PASO[e.key];
            if (!paso || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
            const el = e.target as HTMLElement | null;
            if (el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || el?.tagName === 'SELECT' || el?.isContentEditable) return;
            if (!document.querySelector('[data-metodo-pago]')) return;
            const actual = Math.max(0, METODOS.indexOf(metodoActual));
            const destino = actual + paso;
            if (destino < 0 || destino >= METODOS.length) return;
            e.preventDefault();
            elegirMetodo(METODOS[destino]);
            (document.querySelector(`[data-metodo-pago="${METODOS[destino]}"]`) as HTMLElement | null)?.focus();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    const handleModalOverlay = () => {
        if (emitStep === 'pago') setShowPago(false);
        else if (emitStep === 'emitido') closeEmitido();
        // en 'procesando' no se cierra
    };

    return (
        <div className="p-3 pt-2 md:p-5 md:pb-8 bg-white dark:bg-[#111827] border-t border-gray-100 dark:border-slate-800">
            <div className="space-y-1 md:space-y-2 mb-3 md:mb-4">
                {vm.preciosSinIgvActivo && (
                    // Perfil → Configuración → "Mis precios son sin IGV". Por venta se
                    // puede apagar: a ese cliente se le cobra el precio con IGV incluido.
                    <div data-testid="pos-sumar-igv" className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 dark:border-amber-900/40 bg-amber-50/60 dark:bg-amber-950/20 px-2.5 py-1.5">
                        <p data-testid="aviso-precios-sin-igv" className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                            <Icon icon="solar:info-circle-linear" width={13} className="shrink-0" />
                            <span className="truncate">
                                {vm.sumarIgvVenta ? 'Precios sin IGV: se suma el 18 % a lo gravado' : 'Precios con IGV incluido: no se suma nada'}
                            </span>
                        </p>
                        <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[11px] font-bold text-gray-700 dark:text-gray-200">
                            <span>Sumar IGV a mis precios</span>
                            <input
                                type="checkbox"
                                role="switch"
                                data-testid="pos-sumar-igv-toggle"
                                checked={Boolean(vm.sumarIgvVenta)}
                                onChange={(e) => vm.setSumarIgvVenta(e.target.checked)}
                                className="peer sr-only"
                            />
                            <span aria-hidden className="relative h-4 w-7 rounded-full bg-gray-300 transition-colors peer-checked:bg-amber-500 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-400 dark:bg-slate-600 after:absolute after:left-0.5 after:top-0.5 after:h-3 after:w-3 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-3" />
                        </label>
                    </div>
                )}
                <div className="flex justify-between text-sm text-gray-700 dark:text-white font-medium">
                    <span>Op. Gravada</span>
                    <span>{vm.monedaSimbolo} {vm.opGravadaAdjusted.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm text-gray-700 dark:text-white font-medium">
                    <span>IGV (18%)</span>
                    <span>{vm.monedaSimbolo} {vm.igvAdjusted.toFixed(2)}</span>
                </div>
                {vm.opExoneradaAdjusted > 0 && (
                    <div className="flex justify-between text-sm text-gray-700 dark:text-white font-medium">
                        <span>Op. Exonerada</span>
                        <span>{vm.monedaSimbolo} {vm.opExoneradaAdjusted.toFixed(2)}</span>
                    </div>
                )}
                {vm.opInafectaAdjusted > 0 && (
                    <div className="flex justify-between text-sm text-gray-700 dark:text-white font-medium">
                        <span>Op. Inafecta</span>
                        <span>{vm.monedaSimbolo} {vm.opInafectaAdjusted.toFixed(2)}</span>
                    </div>
                )}
                {vm.finalDiscount > 0 && (
                    <div className="flex justify-between text-sm text-green-600 font-medium">
                        <span>Descuento</span>
                        <span>- {vm.monedaSimbolo} {vm.finalDiscount.toFixed(2)}</span>
                    </div>
                )}
                <div className="flex justify-between text-xl font-black text-gray-800 dark:text-white pt-2 border-t border-gray-200 dark:border-slate-800">
                    <span>TOTAL</span>
                    <span>{vm.monedaSimbolo} {total.toFixed(2)}</span>
                </div>

                {/* Adelanto field for NP and OT */}
                {(vm.formValues.tipoDoc === 'NP' || vm.formValues.tipoDoc === 'OT') && !vm.isQuotationRoute && (
                    <div className="mt-3 pt-3 border-t border-gray-200 dark:border-slate-800">
                        {/* Al editar al contado este campo no hace nada: lo cobrado y el saldo se ven en el cobro. */}
                        {!(vm.isEditNotaVenta && vm.formValues.medioPago !== 'Crédito') && (<>
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300 block mb-1">
                            Adelanto (opcional)
                        </label>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">S/</span>
                            <input
                                type="number"
                                value={vm.adelanto || ''}
                                onChange={(e) => vm.setAdelanto(Number(e.target.value) || 0)}
                                placeholder="0.00"
                                step="0.01"
                                max={total}
                                className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-gray-900 focus:border-gray-900"
                            />
                        </div>
                        {vm.adelanto > 0 && (
                            <div className="mt-2 p-2 bg-gray-100 dark:bg-slate-800 rounded-lg">
                                <div className="flex justify-between text-sm">
                                    <span className="text-gray-600 dark:text-gray-400">Saldo pendiente:</span>
                                    <span className="font-bold text-orange-600 dark:text-orange-400">
                                        S/ {Math.max(0, total - vm.adelanto).toFixed(2)}
                                    </span>
                                </div>
                            </div>
                        )}
                        </>)}

                        {/* Descontar stock: solo para Nota de Pedido y solo el administrador */}
                        {vm.formValues.tipoDoc === 'NP' && vm.puedeDescontarStockNP && (
                            <label className="mt-3 flex items-start gap-2 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={vm.descontarStockNP}
                                    onChange={(e) => vm.setDescontarStockNP(e.target.checked)}
                                    className="mt-0.5 h-4 w-4 rounded border-gray-300 dark:border-slate-700 text-gray-900 focus:ring-gray-900"
                                />
                                <span className="text-xs text-gray-700 dark:text-gray-300">
                                    Descontar del stock ahora
                                    <span className="block text-[11px] text-gray-500 dark:text-gray-400">
                                        Si lo dejas sin marcar, el stock recién baja al convertir el pedido en boleta/factura.
                                    </span>
                                </span>
                            </label>
                        )}
                    </div>
                )}
            </div>

            {/* Quotation-specific fields */}
            {vm.isQuotationRoute && (
                <div className="border-t">
                    <button
                        onClick={() => vm.setIsQuotationConfigModalOpen(true)}
                        className="w-full flex items-center justify-between py-2 px-1 hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                        <span className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                            <Icon icon="solar:settings-bold-duotone" className="text-gray-900" />
                            Configuración Cotización
                        </span>
                    </button>
                </div>
            )}

            {/* Farmacia: indicador de recetas pendientes */}
            {hayRecetasPendientes && (
                <div className="w-full mb-2 px-1">
                    <div className="flex items-center justify-between bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg px-3 py-1.5 text-xs">
                        <span className="text-red-700 dark:text-red-300 font-semibold">
                            📋 {recetasPendientes} producto(s) requieren receta
                        </span>
                    </div>
                </div>
            )}
            {sinVentaEnSede && (
                <div className="mb-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-300">
                    <Icon icon="solar:cart-cross-bold" className="mt-0.5 flex-none text-base" />
                    <span>No tienes venta habilitada en <b>{sedeActivaPos?.nombre ?? 'esta sede'}</b>. Puedes cotizar y consultar stock; para vender cambia de sede o pídele a tu administrador que te la habilite.</span>
                </div>
            )}
            <div className="flex gap-3">
                {vm.isQuotationRoute && (
                    <button
                        onClick={() => printFn()}
                        className="flex-1 py-3.5 px-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-bold hover:from-green-700 hover:to-emerald-700 transition-all flex items-center justify-center gap-2"
                    >
                        <Icon icon="solar:download-bold" className="text-xl" />
                        Exportar PDF
                    </button>
                )}
                <button
                    data-testid="pos-continuar-pago"
                    onClick={continuarPago}
                    disabled={hayRecetasPendientes || !hayProductos || sinVentaEnSede}
                    className={`flex-1 py-3 md:py-3.5 text-white rounded-xl font-bold hover:opacity-90 transition-all flex items-center justify-center gap-2 text-sm ${hayRecetasPendientes || sinVentaEnSede
                        ? 'bg-gray-400 cursor-not-allowed'
                        : !hayProductos
                            ? 'bg-gray-400 cursor-not-allowed'
                        : vm.isEditNotaVenta && !vm.isQuotationRoute
                            ? 'bg-amber-600 shadow-sm border border-amber-700'
                        : 'btn-accent shadow-sm border border-violet-700'
                        }`}
                    title={!hayProductos ? 'Agrega productos antes de continuar' : undefined}
                >
                    <Icon icon={vm.isQuotationRoute ? (vm.isEditMode ? "solar:pen-bold" : "solar:diskette-bold") : "solar:card-send-bold"} className="text-lg text-white" />
                    <span className="text-white">{vm.isQuotationRoute ? (vm.isEditMode ? "ACTUALIZAR" : "GUARDAR") : esNotaCredito ? "EMITIR NOTA DE CRÉDITO" : vm.isEditNotaVenta && !vm.editaHaciaFormal ? `ACTUALIZAR ${vm.notaEnEdicion?.numero || "PAGO"}` : "CONTINUAR PAGO"}</span>
                </button>
            </div>

            {/* Última parada antes de un documento irreversible: qué se anula y por cuánto. */}
            <ModalConfirm
                isOpenModal={confirmarNota}
                setIsOpenModal={setConfirmarNota}
                title="¿Anular este documento?"
                information={`Vas a emitir una nota de crédito sobre ${docAnulado} por ${simboloPreview} ${Number(total || 0).toFixed(2)} (${motivoNota}). Revisa que sea el documento correcto: una vez que SUNAT la acepte, la anulación no se puede deshacer.`}
                confirmText={`Sí, anular ${docAnulado}`}
                confirmColor="danger"
                confirmSubmit={() => {
                    setConfirmarNota(false);
                    vm.addInvoiceReceipt();
                }}
            />

            {corrigiendoPago && vm.editNotaVentaId != null && (
                <ModalCorregirMedioPago
                    comprobanteId={vm.editNotaVentaId}
                    onClose={() => setCorrigiendoPago(false)}
                    onCorregido={vm.alCorregirMedioPago}
                />
            )}
            {/* ── MODAL CONTINUAR PAGO → transición a EMITIDO dentro del mismo modal ── */}
            {(showPago || vm.IsOpenModalSuccessInvoice) && createPortal(
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-6 font-jakarta"
                    onClick={handleModalOverlay}
                >
                    <motion.div
                        layout
                        // Sin `layoutDependency` el modal se re-anima cada vez que
                        // su contenido cambia de alto —el logo del ticket carga
                        // después y lo reacomoda—, y eso es el parpadeo al abrir.
                        // Así solo anima cuando de verdad cambia de tamaño: al
                        // pasar de "pago" (ancho) a "emitido" (angosto).
                        layoutDependency={isEmitPhase}
                        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                        className={`w-full ${isEmitPhase ? 'max-w-md' : 'max-w-4xl'} max-h-[92vh] overflow-hidden rounded-2xl bg-white dark:bg-[#0f1535] shadow-2xl flex flex-col`}
                        onClick={(e) => e.stopPropagation()}
                    >
                    <AnimatePresence mode="wait" initial={false}>
                    {emitStep === 'pago' ? (
                    <motion.div
                        key="pago"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -32, scale: 0.985 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="flex flex-col flex-1 min-h-0"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 dark:border-white/10 shrink-0">
                            <div className="flex items-center gap-2">
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-violet-500/30">
                                    <Icon icon="solar:card-send-bold" width={18} />
                                </div>
                                <div>
                                    <h3 className="text-base font-extrabold text-gray-900 dark:text-white leading-none">Continuar pago</h3>
                                    <p className="text-xs text-gray-400">{vm.formValues?.medioPago === 'Crédito' ? 'Revisa y confirma el comprobante a crédito' : 'Elige el método de pago y confirma'}</p>
                                </div>
                            </div>
                            <button data-enter-nativo onClick={() => setShowPago(false)} className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors">
                                <Icon icon="solar:close-circle-bold" width={22} />
                            </button>
                        </div>

                        {/* Body: split. En venta a crédito no hay método de pago, así que
                            se usa una sola columna centrada (solo la vista previa). */}
                        <div className={`grid grid-cols-1 ${vm.formValues?.medioPago === 'Crédito' ? '' : 'md:grid-cols-2'} gap-0 overflow-y-auto flex-1 min-h-0`}>
                            {/* IZQUIERDA: métodos de pago (oculto en crédito) */}
                            <div className={`p-5 border-b md:border-b-0 md:border-r border-gray-100 dark:border-white/10 ${vm.formValues?.medioPago === 'Crédito' ? 'hidden' : ''}`}>
                                {vm.envioActivo && (
                                    <div data-testid="pos-resumen-envio" className={`mb-4 rounded-xl border p-3 text-xs ${avisosEnvio.length > 0 ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-100' : 'border-gray-200 bg-gray-50 text-gray-700 dark:border-white/10 dark:bg-white/5 dark:text-gray-200'}`}>
                                        <p className="font-black">Envío para {vm.envioData?.nombreDestinatario || vm.selectedClient?.nombre || 'el cliente'}</p>
                                        <p className="mt-0.5 break-words">{[vm.envioData?.celularDest, vm.envioData?.agenciaDestino, vm.envioData?.distrito].filter(Boolean).join(' · ')}</p>
                                        {avisosEnvio.map((t: string) => <p key={t} className="mt-1 font-bold">{t}</p>)}
                                    </div>
                                )}
                                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Método de pago</h4>
                                {adelantoNota > 0 && !enModoSaldo && (
                                    <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200" data-testid="cobro-adelanto-nota">
                                        Cobras ahora el adelanto: S/ {adelantoNota.toFixed(2)} · Saldo pendiente: S/ {Math.max(0, total - adelantoNota).toFixed(2)}
                                    </div>
                                )}
                                {vm.formValues?.medioPago === 'Crédito' ? (
                                    <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-4 text-sm text-amber-700 dark:text-amber-300">
                                        {creditoMensaje}
                                    </div>
                                ) : (
                <div className="mb-1">
                    {vm.notaTeniaSaldo && (
                        <div className="mb-3" data-testid="pos-no-cobrar">
                            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="¿Cobrar el saldo ahora?">
                                {[{ v: true, t: 'No cobrar ahora' }, { v: false, t: 'Cobrar ahora' }].map(({ v, t }) => (
                                    <button
                                        key={t}
                                        type="button"
                                        role="radio"
                                        aria-checked={Boolean(vm.noCobrarAhora) === v}
                                        onClick={() => vm.setNoCobrarAhora(v)}
                                        className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${Boolean(vm.noCobrarAhora) === v
                                            ? 'border-violet-500 bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-200'
                                            : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-900 dark:text-gray-300'}`}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>
                            {sinCobrarAhora && (
                                <p data-testid="pos-no-cobrar-aviso" className="mt-2 text-[11px] font-semibold leading-snug text-gray-600 dark:text-gray-300">
                                    No cobras nada ahora: el saldo de S/ {cobroObjetivo.toFixed(2)} sigue pendiente y no entra plata a caja.
                                </p>
                            )}
                        </div>
                    )}
                    {enModoSaldo && (
                        <div data-testid="pos-pago-previo" className="mb-3 rounded-xl border border-violet-200 dark:border-violet-800/60 bg-violet-50/70 dark:bg-violet-950/30 p-3">
                            <div className="grid grid-cols-3 gap-2 text-center">
                                <div>
                                    <p className="text-[9px] font-black uppercase tracking-wide text-gray-400">Nuevo total</p>
                                    <p className="text-sm font-black text-gray-800 dark:text-white">S/ {total.toFixed(2)}</p>
                                </div>
                                <div>
                                    <p className="text-[9px] font-black uppercase tracking-wide text-gray-400">Ya pagado</p>
                                    <p className="text-sm font-black text-emerald-600 dark:text-emerald-300">S/ {pagoPrevio.toFixed(2)}</p>
                                </div>
                                {aDevolver > 0 ? (
                                    <div>
                                        <p className="text-[9px] font-black uppercase tracking-wide text-amber-600">A devolver</p>
                                        <p className="text-sm font-black text-amber-600 dark:text-amber-300">S/ {aDevolver.toFixed(2)}</p>
                                    </div>
                                ) : (
                                    <div>
                                        <p className="text-[9px] font-black uppercase tracking-wide text-violet-600">{sinCobrarAhora ? 'Saldo pendiente' : 'Saldo a cobrar'}</p>
                                        <p className="text-sm font-black text-violet-700 dark:text-violet-300">S/ {cobroObjetivo.toFixed(2)}</p>
                                    </div>
                                )}
                            </div>
                            {!sinCobrarAhora && <p className="mt-2 text-[11px] leading-snug text-gray-500 dark:text-gray-400">
                                {aDevolver > 0
                                    ? `El cliente pagó más que el nuevo total: devuélvele S/ ${aDevolver.toFixed(2)}. No hay nada que cobrar.`
                                    : sinCobroPendiente
                                        ? 'Lo ya pagado cubre el nuevo total. No hay nada que cobrar.'
                                        : `Cobra solo la diferencia. Ingresa lo que el cliente entrega ahora; el vuelto se calcula sobre S/ ${cobroObjetivo.toFixed(2)}.`}
                            </p>}
                            {vm.editNotaVentaId != null && (
                                <button
                                    type="button"
                                    data-testid="pos-corregir-medio-pago"
                                    onClick={() => setCorrigiendoPago(true)}
                                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-violet-700 hover:underline dark:text-violet-300"
                                >
                                    <Icon icon="solar:pen-2-linear" />
                                    ¿Se registró con otro método? Corregir método de pago
                                </button>
                            )}
                        </div>
                    )}
                    {!sinCobroPendiente && !sinCobrarAhora && (<>
                    {/* Toggle simple / mixto */}
                    <div className="flex items-center justify-end mb-2">
                        <button
                            type="button"
                            onClick={() => vm.setIsMixedPayment(!vm.isMixedPayment)}
                            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-all border ${vm.isMixedPayment
                                ? 'bg-violet-500 text-white border-violet-500'
                                : 'bg-white dark:bg-slate-800 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-slate-700 hover:border-violet-400'
                                }`}
                        >
                            <Icon icon="solar:card-2-bold-duotone" width={13} />
                            Pago Mixto
                        </button>
                    </div>

                    {!vm.isMixedPayment ? (
                        /* Modo simple — un solo método */
                        <div className="space-y-2">
                            <div className="grid grid-cols-3 gap-2.5">
                                {METODOS.map((m) => (
                                    <button
                                        key={m}
                                        data-metodo-pago={m}
                                        onClick={() => elegirMetodo(m)}
                                        className={`flex flex-col items-center justify-center gap-2 p-4 aspect-square rounded-2xl text-xs md:text-sm font-bold transition-all border ${vm.paymentMethod === m
                                            ? '!bg-emerald-500 text-white border-none shadow-md shadow-emerald-200/50'
                                            : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700'
                                            }`}
                                    >
                                        {METODO_LOGOS[m]
                                            ? <img src={METODO_LOGOS[m]} alt={m} className="h-11 w-11 object-contain" />
                                            : <span className="grid h-11 w-11 place-items-center rounded-xl text-white" style={{ backgroundColor: vm.paymentMethod === m ? 'rgba(255,255,255,0.2)' : medioExtra(m)?.color }}><Icon icon={medioExtra(m)?.icono || 'solar:card-bold'} width={24} /></span>}
                                        <span>{m}</span>
                                    </button>
                                ))}
                            </div>

                            {vm.isCashPayment && (
                                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                                    <div className="relative">
                                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400">S/</span>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={vm.pay || ''}
                                            onChange={(e) => vm.setPay(Number(e.target.value) || 0)}
                                            placeholder={`Recibido ${cobroObjetivo.toFixed(2)}`}
                                            data-testid="pos-recibido"
                                            className="w-full pl-7 pr-16 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-800 text-xs font-bold text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-300"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => vm.setPay(Number(cobroObjetivo.toFixed(2)))}
                                            className="absolute right-1 top-1/2 -translate-y-1/2 px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-[9px] font-black text-emerald-700 dark:text-emerald-300"
                                        >
                                            Exacto
                                        </button>
                                    </div>
                                    <div className={`min-w-[88px] rounded-lg px-2.5 py-1.5 text-right ${vm.vueltoCalculado > 0 ? 'bg-emerald-50 dark:bg-emerald-950/30' : 'bg-gray-50 dark:bg-slate-800'}`}>
                                        <p className="text-[9px] font-black uppercase text-gray-400">Vuelto</p>
                                        <p className={`text-xs font-black ${vm.vueltoCalculado > 0 ? 'text-emerald-600 dark:text-emerald-300' : 'text-gray-400'}`}>
                                            S/ {vm.vueltoCalculado.toFixed(2)}
                                        </p>
                                    </div>
                                </div>
                            )}

                            {renderPaymentTraceFields(
                                { ...vm.paymentDetail, method: vm.paymentMethod, amount: cobroObjetivo },
                                (patch) => vm.setPaymentDetail((curr: PaymentLine) => ({ ...curr, ...patch })),
                            )}
                            {vm.pideVoucher && medioConOperacion(vm.paymentMethod) && (
                                <VoucherVentaInput archivo={vm.voucherVenta} onChange={vm.setVoucherVenta} />
                            )}
                        </div>
                    ) : (
                        /* Modo mixto — múltiples métodos con montos */
                        <div className="space-y-2">
                            {(vm.splitPayments as PaymentLine[]).map((sp, idx) => (
                                <div key={idx} className="rounded-xl border border-gray-100 dark:border-slate-800 p-1.5">
                                    <div className="flex items-center gap-1.5">
                                        <select
                                            value={sp.method}
                                            onChange={(e) => updateSplitMethod(idx, e.target.value)}
                                            className="flex-1 min-w-0 text-xs py-1.5 px-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-1 focus:ring-violet-400"
                                        >
                                            {METODOS.map(m => <option key={m} value={m}>{m}</option>)}
                                        </select>
                                        <div className="relative w-24">
                                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-gray-400">S/</span>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={sp.amount || ''}
                                                onChange={(e) => updateSplitAmount(idx, parseFloat(e.target.value) || 0)}
                                                placeholder="0.00"
                                                className="w-full pl-7 pr-2 py-1.5 text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-violet-400"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            title="Completar con el resto"
                                            onClick={() => handleFillRemaining(idx)}
                                            className="p-1.5 rounded-lg bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400 hover:bg-violet-100 transition-colors"
                                        >
                                            <Icon icon="solar:arrow-down-bold-duotone" width={13} />
                                        </button>
                                        {vm.splitPayments.length > 2 && (
                                            <button
                                                type="button"
                                                onClick={() => removeSplitRow(idx)}
                                                className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                                            >
                                                <Icon icon="solar:close-circle-bold" width={13} />
                                            </button>
                                        )}
                                    </div>
                                    {renderPaymentTraceFields(sp, (patch) => updateSplitDetail(idx, patch), true)}
                                    {vm.pideVoucher && String(sp.method ?? '').trim().toUpperCase() !== 'EFECTIVO' && (
                                        <VoucherVentaInput archivo={vm.vouchersMixto?.[idx] ?? null} onChange={(f) => vm.setVoucherMixto(idx, f)} testId={`voucher-mixto-${idx}`} />
                                    )}
                                </div>
                            ))}

                            {/* Resumen y agregar fila */}
                            <div className="flex items-center justify-between pt-1">
                                <button
                                    type="button"
                                    onClick={addSplitRow}
                                    disabled={vm.splitPayments.length >= 5}
                                    className="text-[10px] text-violet-600 dark:text-violet-400 hover:underline disabled:opacity-40 flex items-center gap-1"
                                >
                                    <Icon icon="solar:add-circle-bold" width={12} />
                                    Agregar método
                                </button>
                                <div className={`text-[11px] font-bold ${splitValid ? 'text-emerald-600' : splitRemaining > 0 ? 'text-orange-500' : 'text-red-500'}`}>
                                    {splitValid
                                        ? splitChange > 0 ? `Vuelto S/ ${splitChange.toFixed(2)}` : '✓ Completo'
                                        : splitRemaining > 0
                                            ? `Falta S/ ${splitRemaining.toFixed(2)}`
                                            : `Excede S/ ${splitExcess.toFixed(2)} sin efectivo para vuelto`}
                                </div>
                            </div>
                        </div>
                    )}
                    </>)}
                </div>
                                )}
                                {vm.cpeRequeridoPorMedioPago && <CpeRequeridoCard vm={vm} />}
                                {facturaSinRuc && <FacturaSinRucCard vm={vm} />}
                                {/* Debajo del método de pago, para no quitarle sitio a la vista previa */}
                                {vm.formValues?.comprobante !== 'COTIZACION' && (
                                    <CanalVentaPicker value={vm.canalVenta} onChange={vm.setCanalVenta} className="mt-5 border-t border-gray-100 pt-4 dark:border-white/10" />
                                )}
                            </div>{/* /IZQUIERDA métodos de pago */}

                            {/* DERECHA: preview del comprobante — mismo formato que el ticket impreso */}
                            <div className="p-5 bg-gray-50 dark:bg-[#0b1030]">
                                {vm.formValues?.medioPago === 'Crédito' && (
                                    <div className="mx-auto mb-3 flex max-w-[300px] items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
                                        <Icon icon="solar:hand-money-bold-duotone" width={16} />
                                        {creditoMensaje}
                                    </div>
                                )}
                                {vm.formValues?.medioPago === 'Crédito' && vm.cpeRequeridoPorMedioPago && (
                                    <div className="mx-auto mb-3 max-w-[300px]"><CpeRequeridoCard vm={vm} /></div>
                                )}
                                {vm.formValues?.medioPago === 'Crédito' && facturaSinRuc && (
                                    <div className="mx-auto mb-3 max-w-[300px]"><FacturaSinRucCard vm={vm} /></div>
                                )}
                                {vm.formValues?.medioPago === 'Crédito' && vm.formValues?.comprobante !== 'COTIZACION' && (
                                    <CanalVentaPicker value={vm.canalVenta} onChange={vm.setCanalVenta} className="mx-auto mb-4 max-w-[420px]" />
                                )}
                                <div className="mb-3 flex items-center justify-between gap-2">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Vista previa del comprobante</h4>
                                    {/* Los mismos formatos que en "Configurar formato", para que lo
                                        que se ve acá sea lo que sale impreso. */}
                                    <div className="inline-flex rounded-lg bg-gray-100 p-0.5 dark:bg-slate-800">
                                        {FORMATOS_PREVIEW.map((f) => (
                                            <button
                                                key={f}
                                                type="button"
                                                onClick={() => setFormatoPreview(f)}
                                                className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${formatoPreview === f
                                                    ? 'bg-white text-violet-600 shadow-sm dark:bg-slate-600 dark:text-violet-200'
                                                    : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
                                            >
                                                {f === 'TICKET' ? 'Ticket' : f}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                {/* El comprobante REAL, el mismo componente que imprime. Antes acá
                                    había una maqueta escrita a mano que no coincidía con el papel. */}
                                <div className="mx-auto flex justify-center overflow-auto" style={{ maxHeight: '58vh' }}>
                                    <div
                                        style={{
                                            width: PREVIEW_DIMS[formatoPreview].width,
                                            transform: `scale(${PREVIEW_DIMS[formatoPreview].scale})`,
                                            transformOrigin: 'top center',
                                        }}
                                    >
                                        <div className="bg-white shadow-xl">
                                            <ComprobantePrintPage
                                                id="preview-continuar-pago"
                                                company={vm.authWithBranding}
                                                qrCodeDataUrl={vm.qrCodeDataUrl}
                                                productsInvoice={vm.productsInvoice}
                                                total={vm.totalAdjusted}
                                                mode="vista previa"
                                                size={formatoPreview}
                                                includeProductImages={vm.includeProductImages}
                                                quotationCurrency={vm.quotationCurrency}
                                                formValues={printFormValues ?? vm.formValues}
                                                serie={vm.serie}
                                                correlative={vm.correlative}
                                                discount={String(vm.finalDiscount ?? 0)}
                                                receipt={vm.formValues?.comprobante}
                                                selectedClient={vm.snapshotClient ?? vm.selectedClient}
                                                totalInWords={vm.totalInWords}
                                                observation={vm.formValues?.observaciones || vm.formValues?.motivo}
                                                retencionData={vm.retencionData}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>{/* /body split */}

                        {/* Footer: emitir */}
                        <div className="flex items-center justify-end gap-3 px-5 py-3.5 border-t border-gray-100 dark:border-white/10">
                            <button data-enter-nativo onClick={() => setShowPago(false)} className="px-4 py-2.5 rounded-xl text-sm font-bold text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors">
                                Cancelar
                            </button>
                            <button
                                data-enter-nativo
                                data-testid="pos-emitir"
                                onClick={() => vm.addInvoiceReceipt()}
                                disabled={emitirBloqueado}
                                title={vm.cpeRequeridoPorMedioPago ? 'Cambia a Boleta o Factura para emitir' : 'Atajo: Enter'}
                                className={`px-6 py-2.5 rounded-xl text-sm font-bold text-white flex items-center gap-2 transition-all ${emitirBloqueado ? 'bg-gray-400 cursor-not-allowed' : vm.isEditNotaVenta ? 'bg-amber-600 hover:bg-amber-700 shadow-lg shadow-amber-500/30' : 'btn-accent shadow-lg shadow-black/20'}`}
                            >
                                <Icon icon={vm.isEditMode && !vm.editaHaciaFormal ? "solar:pen-bold" : "solar:printer-minimalistic-bold"} width={18} />
                                {vm.isEditMode && !vm.editaHaciaFormal ? `ACTUALIZAR ${vm.notaEnEdicion?.numero || ''}`.trim() : 'EMITIR'}
                                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-white/20 text-white/90">Enter ↵</kbd>
                            </button>
                        </div>
                    </motion.div>
                    ) : (
                    <motion.div
                        key="emitido"
                        initial={{ opacity: 0, x: 28, scale: 0.98 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                    >
                        <EmitidoContent
                            isLoading={vm.isLoading}
                            comprobante={vm.formValues?.comprobante}
                            siguienteComprobante={vm.comprobanteInicialConfigurado?.comprobante}
                            auth={vm.auth}
                            serie={vm.serie}
                            correlative={vm.correlative}
                            dataReceipt={vm.dataReceipt}
                            client={vm.snapshotClient ?? vm.selectedClient}
                            company={vm.authWithBranding}
                            // Lo emitido, no el carrito en vivo (ver ticketCongelado.ts).
                            productsInvoice={ticketEmitido?.productsInvoice ?? vm.productsInvoice}
                            formValues={{ ...vm.formValues, mtoImpVenta: ticketEmitido?.total ?? vm.totalAdjusted }}
                            observation={ticketEmitido?.observation ?? vm.formValues?.observaciones}
                            isPendiente={vm.isComprobantePendiente}
                            pendienteMensaje={vm.pendienteMensaje}
                            isUpdate={vm.isEditMode && !vm.editaHaciaFormal}
                            hasDespacho={vm.despachoCreado}
                            handleOpenNewTab={handleOpenNewTab}
                            closeModal={closeEmitido}
                        />
                    </motion.div>
                    )}
                    </AnimatePresence>
                    </motion.div>
                </motion.div>,
                document.body,
            )}
        </div>
    );
};
