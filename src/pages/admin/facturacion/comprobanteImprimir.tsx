import moment from 'moment';
import React, { useEffect, useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { BRAND } from '@/lib/branding';
import { elemCfg, lineasDeTexto, ticketPx } from '@/features/admin/cotizaciones/cotizFormatoElementos';
import { useAuthStore } from '@/zustand/auth';
import { descripcionParaImpresion } from '@/utils/descripcion-vehiculo';
import { direccionSedeParaImprimir } from '@/utils/direccionSede';
import { imprimeDetalleAdicional, lineasDetalleAdicional } from '@/utils/detalleAdicional';
import { useQrSunat } from '@/utils/qrSunat';
import { lineasPagoMixto } from '@/utils/pagoMixto';
import { esEnvioContraentrega } from '@/utils/saldoContraentrega';

// Factor para pasar de precio (con IGV) a valor (sin IGV) en una línea. Se saca de
// la propia línea cuando ya está persistida, así respeta la afectación real de cada
// ítem sin asumir 18%; en el carrito en vivo aún no existen esos montos, así que se
// deduce del código de afectación (Catálogo 07: 10-17 gravado, el resto sin IGV).
const factorSinIgv = (item: any): number => {
    const pu = Number(item?.mtoPrecioUnitario || 0);
    const vu = Number(item?.mtoValorUnitario || 0);
    if (pu > 0 && vu > 0) return vu / pu;
    const n = Number(item?.tipoAfectacionIGV ?? item?.tipAfeIgv ?? 10);
    return n >= 10 && n <= 17 ? 1 / 1.18 : 1;
};

const ComprobantePrintPage = ({
    productsInvoice,
    totalInWords,
    qrCodeDataUrl,
    componentRef,
    observation,
    company,
    formValues,
    mode,
    total,
    receipt,
    selectedClient,
    discount,
    printFn,
    size,
    includeProductImages = false,
    quotationDiscount = 0,
    quotationValidity = 7,
    quotationSignature = '',
    quotationTerms = '',
    quotationPaymentType = 'CONTADO',
    quotationAdvance = 0,
    quotationCurrency = 'PEN',
    retencionData = null,
    id: idRoot,
}: any) => {

    // Moneda de la cotización: solo afecta el formato COTIZACIÓN (no la facturación SUNAT)
    const esUSD = String(quotationCurrency).toUpperCase() === 'USD';
    const monedaSimbolo = esUSD ? 'US$' : 'S/';
    const monedaNombre = esUSD ? 'DÓLARES' : 'SOLES';
    const sonEnMoneda = esUSD
        ? String(totalInWords || '').replace(/SOLES/gi, 'DÓLARES AMERICANOS').replace(/SOL\b/gi, 'DÓLAR AMERICANO')
        : totalInWords;

    // Dirección de la sede emisora: en reimpresión viene en formValues.sede
    // (backend listar); en emisión se toma la sede activa de la sesión.
    // Solo se muestra si es otro local que la dirección fiscal del RUC.
    const sedeActiva = useAuthStore((s) => s.sedeActiva);
    const sedeDireccion = direccionSedeParaImprimir(
        formValues?.sede?.direccion || sedeActiva?.direccion,
        company?.empresa?.direccion,
    );

    const localComponentRef = useRef(null);

    useEffect(() => {
        // Force re-render or update logic if needed
        // This ensures the component updates when props change
    }, [productsInvoice, totalInWords, qrCodeDataUrl, observation, company, formValues, mode, total, receipt, selectedClient, discount, size, includeProductImages, quotationDiscount, quotationValidity, quotationSignature, retencionData]);

    const totalReceipt = productsInvoice?.reduce((sum: any, p: any) => sum + Number(p.total || p.mtoPrecioUnitario * p.cantidad || 0), 0);
    const totalPrices = productsInvoice?.reduce((sum: any, p: any) => {
        const cant = Number(p.cantidad || 0);
        // Precio de lista de la línea: en creación viene precioUnitario; en reimpresión se
        // reconstruye sumando el descuento guardado (mtoDescuento) al precio ya rebajado.
        const grossLine = p.precioUnitario != null
            ? Number(p.precioUnitario) * cant
            : Number(p.mtoPrecioUnitario || 0) * cant + Number(p.mtoDescuento || 0);
        return sum + grossLine;
    }, 0);

    // Configuración del formato (visibilidad + tamaño por elemento).
    // Cada tipo de comprobante tiene su propio formato independiente:
    // cotización, nota de venta, factura y boleta.
    // Notas de crédito/débito usan el formato de factura, igual que el PDF del backend.
    const _rc = String(receipt || '').toUpperCase();
    const usaFormatoFactura = _rc === 'FACTURA' || /^NOTA DE (CR[EÉ]DITO|D[EÉ]BITO)$/.test(_rc);
    const formatoConfig = usaFormatoFactura
        ? (company?.empresa as any)?.facturaFormatoConfig
        : _rc === 'BOLETA'
        ? (company?.empresa as any)?.boletaFormatoConfig
        : _rc === 'NOTA DE VENTA'
        ? (company?.empresa as any)?.notaVentaFormatoConfig
        : (company?.empresa as any)?.cotizFormatoConfig;
    const esFormatoFiscal = usaFormatoFactura || _rc === 'BOLETA';
    // A5 puede tener tamaños propios (desvinculados del general de A4). Ver
    // sizeOverride en cotizFormatoElementos.
    const fc = (key: string) => elemCfg(formatoConfig, key, esFormatoFiscal, size === 'A5' ? 'A5' : undefined);
    const px = (key: string) => `${fc(key).size}px`;
    // Perfil → Configuración → "Mostrar la marca del sistema": pie de marca en todos los formatos.
    const mostrarMarcaSistema = (company?.empresa as any)?.mostrarMarcaSistema !== false;
    // Perfil → Configuración → "Mostrar el usuario al pie".
    const mostrarUsuarioPdf = (company?.empresa as any)?.mostrarUsuarioPdf !== false;
    // Ticket: tamaño configurado escalado a la base del ticket (ver ticketPx).
    const tpx = (key: string, base?: number) => `${ticketPx(formatoConfig, key, esFormatoFiscal, base)}px`;
    // Modo "precios unitarios sin IGV": la columna pasa a ser el VALOR unitario.
    // También en factura/boleta, para quien vende "precio + IGV".
    const sinIgv = fc('preciosSinIgv').visible;
    const fValor = (item: any) => (sinIgv ? factorSinIgv(item) : 1);
    // En el ticket solo factura/boleta: en la nota de venta la opción siempre
    // cambió solo el A4, y al extenderla el 18-11 a IRBA le salió 66.10 en vez
    // de 78.00 (la tenía activa en su formato de nota).
    const sinIgvTicket = sinIgv && esFormatoFiscal;

    const round2 = (n: any) => parseFloat(n?.toFixed(2)) || 0;
    const parseAmount = (value: any, fallback = 0): number => {
        if (value === null || value === undefined || value === '') return fallback;
        if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
        const normalized = String(value).replace(/\s/g, '').replace(',', '.');
        const parsed = Number(normalized);
        return Number.isFinite(parsed) ? parsed : fallback;
    };
    const formatCantidad = (value: any): string => {
        const cantidad = parseAmount(value, 0);
        if (Number.isInteger(cantidad)) return String(cantidad);
        return cantidad.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
    };

console.log(formValues)
    console.log(company)
    const rawBase64 = company?.empresa?.logo;
    const logoDataUrl = (() => {
        if (!rawBase64) return undefined;
        const t = rawBase64.trim();
        if (t.startsWith('data:')) return t;
        if (/^https?:\/\//i.test(t) || t.startsWith('/')) return t;
        return `data:${t.startsWith('/9j/') ? 'image/jpeg' : 'image/png'};base64,${t}`;
    })();

    // Fallback: Detect retention from observation if data prop is missing
    const hasRetentionText = observation?.toUpperCase().includes("RETENCIÓN") && observation?.toUpperCase().includes("3%");
    const calculatedRetention = hasRetentionText ? Number((Number(total) * 0.03).toFixed(2)) : 0;

    const displayRetencionMonto = retencionData ? Number(retencionData.montoDetraccion || 0) : calculatedRetention;
    const shouldShowRetention = retencionData || (hasRetentionText && calculatedRetention > 0);
    const isDocumentoFiscal = ['01', '03', '07', '08'].includes(String(formValues?.tipoDoc || ''));
    // Detalle multilínea bajo el título de cada ítem (cotización de servicios). No
    // se imprime en factura/boleta/notas: el XML de SUNAT solo lleva el título.
    const muestraDetalleAdicional =
        imprimeDetalleAdicional(formValues?.tipoDoc) &&
        !/^(FACTURA|BOLETA|NOTA DE CR|NOTA DE D)/i.test(String(receipt || ''));
    const detalleLineas = (item: any): string[] =>
        muestraDetalleAdicional ? lineasDetalleAdicional(item?.detalleAdicional) : [];
    const explicitDiscount = parseAmount(
        formValues?.mtoDescuentoGlobal ??
        formValues?.totalDescuentos ??
        discount,
        0
    );
    const netTotalFallback = Math.max(0, totalReceipt - explicitDiscount);
    // Descuento por línea guardado en el comprobante (reimpresión desde la lista). En el
    // ticket de creación los ítems del carrito no lo traen, así que el ahorro se deduce de
    // (totalPrices - totalReceipt). Nota: mtoDescuentoGlobal llega como 0 (no null) en la
    // reimpresión, por lo que la cadena `??` lo cortaría; por eso se suma explícitamente.
    const lineDiscountsSum = productsInvoice?.reduce(
        (s: number, p: any) => s + Number(p?.mtoDescuento || 0), 0
    ) || 0;
    const headerGlobalDiscount = parseAmount(
        formValues?.totalDescuentos ??
        formValues?.mtoDescuentos ??
        formValues?.mtoDescuentoGlobal,
        0
    );
    const fallbackDiscount = totalPrices > totalReceipt ? totalPrices - totalReceipt : 0;
    const totalDescuentos = (lineDiscountsSum + headerGlobalDiscount) > 0
        ? lineDiscountsSum + headerGlobalDiscount
        : (parseAmount(discount, 0) || fallbackDiscount);
    const mtoOperGravadas = parseAmount(formValues?.mtoOperGravadas, netTotalFallback / 1.18);
    const mtoOperGratuitas = parseAmount(formValues?.mtoOperGratuitas, 0);
    const mtoOperInafectas = parseAmount(formValues?.mtoOperInafectas, 0);
    const mtoOperExoneradas = parseAmount(formValues?.mtoOperExoneradas, 0);
    const mtoIcbper = parseAmount(formValues?.icbper ?? formValues?.mtoIcbper, 0);
    const mtoIgv = parseAmount(formValues?.mtoIGV, netTotalFallback - (netTotalFallback / 1.18));
    const mtoImpVenta = parseAmount(formValues?.mtoImpVenta, netTotalFallback);

    // QR de SUNAT al pie (opt-in por empresa en Perfil → Configuración). Apunta
    // al PDF del comprobante si ya existe; si no, lleva la cadena normativa.
    // Devuelve '' cuando está apagado o el documento no es electrónico.
    const qrSunat = useQrSunat(
        {
            tipoDoc: formValues?.tipoDoc,
            serie: formValues?.serie,
            correlativo: formValues?.correlativo,
            mtoIGV: mtoIgv,
            mtoImpVenta,
            fechaEmision: formValues?.fechaEmision,
            s3PdfUrl: formValues?.s3PdfUrl,
        },
        company?.empresa,
        selectedClient,
    );
    // Porcentaje de descuento (respecto al bruto), para mostrarlo junto al monto en soles
    const descuentoPct = totalDescuentos > 0 && totalPrices > 0
        ? Math.round((totalDescuentos / totalPrices) * 1000) / 10
        : (Number(quotationDiscount) > 0 ? Number(quotationDiscount) : 0);
    const normalizePaymentLabel = (value: any): string =>
        String(value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .toUpperCase();
    const cuotasCredito = Array.isArray(formValues?.cuotas) ? formValues.cuotas : [];
    const hasCreditInstallments = cuotasCredito.length > 0;
    const paymentConditionCode = normalizePaymentLabel(formValues?.formaPagoTipo || formValues?.medioPago);
    const medioPagoCode = normalizePaymentLabel(formValues?.medioPago);
    const isCreditPayment = paymentConditionCode === 'CREDITO' || medioPagoCode === 'CREDITO' || hasCreditInstallments;
    const isMixedPayment = medioPagoCode === 'MIXTO';
    const paymentConditionLabel = isCreditPayment ? 'CRÉDITO' : 'CONTADO';
    const paymentMethodLabel = isCreditPayment
        ? 'CRÉDITO'
        : (formValues?.medioPago ? String(formValues.medioPago).toUpperCase() : 'EFECTIVO');
    const displayVuelto = isCreditPayment ? 0 : parseAmount(formValues?.vuelto, 0);
    // Al reimprimir el desglose viene del comprobante guardado, no de `splitPayments`.
    const lineasMixtas = isMixedPayment ? lineasPagoMixto(formValues) : [];
    const splitPaidTotal = lineasMixtas.reduce((sum, sp) => sum + sp.amount, 0);
    const paymentDetails = (() => {
        let pd = formValues?.paymentDetails;
        if (typeof pd === 'string') { try { pd = JSON.parse(pd); } catch { pd = null; } }
        return pd || {};
    })();
    // Pago inicial (adelanto) de una venta a crédito. En emisión llega explícito en
    // formValues.pagoInicialMonto/pagoInicialMetodo; en reimpresión se deduce del saldo
    // pendiente del comprobante y, en su defecto, del detalle de pago guardado (que en
    // créditos con inicial registra solo el adelanto con su método real).
    const pdMetodo = normalizePaymentLabel(paymentDetails?.method);
    const pdInicial = paymentDetails?.mode === 'MIXTO' && Array.isArray(paymentDetails?.splitPayments)
        ? paymentDetails.splitPayments.reduce((s: number, l: any) => s + parseAmount(l?.amount, 0), 0)
        : (pdMetodo && pdMetodo !== 'CREDITO' ? parseAmount(paymentDetails?.amount, 0) : 0);
    const saldoRaw = formValues?.saldo;
    const hasSaldo = saldoRaw !== null && saldoRaw !== undefined && saldoRaw !== '';
    const pagoInicialCredito = !isCreditPayment
        ? 0
        : formValues?.pagoInicialMonto != null
            ? Math.min(parseAmount(formValues.pagoInicialMonto, 0), mtoImpVenta)
            : hasSaldo
                ? Math.max(0, round2(mtoImpVenta - parseAmount(saldoRaw, 0)))
                : (pdInicial < mtoImpVenta ? pdInicial : 0);
    const pagoInicialMetodo = String(
        formValues?.pagoInicialMetodo
        || (paymentDetails?.mode === 'MIXTO' ? 'MIXTO' : '')
        || (pdMetodo && pdMetodo !== 'CREDITO' ? paymentDetails.method : '')
        || (medioPagoCode && medioPagoCode !== 'CREDITO' ? formValues?.medioPago : '')
        || 'EFECTIVO'
    ).toUpperCase();
    const saldoCredito = Math.max(0, round2(mtoImpVenta - pagoInicialCredito));
    // Celular del cliente: el de su ficha; si no lo tiene, el que se anotó al
    // coordinar el envío de la venta.
    const celularCliente = String(
        selectedClient?.telefono?.trim?.() || formValues?.envioDespacho?.celularDest?.trim?.() || ''
    );
    // Nota EDITADA que ya estaba cobrada (ver utils/cobroEdicion): el vuelto es
    // sobre el saldo, así que se imprime lo pagado antes y lo recibido ahora, y
    // PAGADO pasa a ser el total cubierto (20.80 antes + 50 recibido − 25.80 de
    // vuelto = 45). Sin estos datos, PAGADO = total + vuelto daba 70.80.
    const pagoAnteriorEdicion = isCreditPayment ? 0 : parseAmount(paymentDetails?.pagoAnterior, 0);
    const recibidoEdicion = pagoAnteriorEdicion > 0 ? parseAmount(paymentDetails?.recibido, 0) : 0;
    const devolucionEdicion = pagoAnteriorEdicion > 0 ? parseAmount(paymentDetails?.devolucion, 0) : 0;
    // Al contado con saldo (adelanto, o nota editada sin cobrar): lo pagado es lo
    // que entró, no el total. Sin esto la nota salía como pagada completa.
    const saldoContado = !isCreditPayment && hasSaldo ? round2(Math.max(0, parseAmount(saldoRaw, 0))) : 0;
    // Nota de venta con envío contraentrega y saldo: el cliente lo paga al
    // recibir, no es un crédito. Se dice así en lo que él ve (utils/saldoContraentrega).
    const contraentrega =
        receipt === 'NOTA DE VENTA' &&
        esEnvioContraentrega(formValues?.envioDespacho) &&
        (isCreditPayment ? saldoCredito : saldoContado) > 0.009;
    const condicionVisible = contraentrega ? 'CONTRAENTREGA' : paymentConditionLabel;
    const etiquetaSaldo = contraentrega ? 'SALDO CONTRAENTREGA:' : 'SALDO PENDIENTE:';
    const displayPagado = isCreditPayment
        ? pagoInicialCredito
        : saldoContado > 0
            ? round2(Math.max(0, mtoImpVenta - saldoContado))
            : pagoAnteriorEdicion > 0
            ? round2(mtoImpVenta)
            : (splitPaidTotal > 0 ? splitPaidTotal : mtoImpVenta + displayVuelto);
    const splitPaymentDetails = Array.isArray(paymentDetails?.splitPayments)
        ? paymentDetails.splitPayments
        : (Array.isArray(formValues?.splitPayments) ? formValues.splitPayments : []);
    const singlePaymentDetail = paymentDetails?.mode === 'SIMPLE' ? paymentDetails : {
        method: paymentMethodLabel,
        amount: mtoImpVenta,
        referencia: paymentDetails?.referencia,
        cuentaBancariaLabel: paymentDetails?.cuentaBancariaLabel,
        tarjetaTipo: paymentDetails?.tarjetaTipo,
        tarjetaMarca: paymentDetails?.tarjetaMarca,
        tarjetaUltimos4: paymentDetails?.tarjetaUltimos4,
    };
    const formatPaymentExtra = (payment: any) => {
        const extras = [];
        if (payment?.cuentaBancariaLabel && fc('cuentaMedioPago').visible) extras.push(`Cuenta: ${payment.cuentaBancariaLabel}`);
        if (payment?.referencia) extras.push(`Op/Voucher: ${payment.referencia}`);
        const method = (payment?.method || '').toUpperCase();
        if (method === 'TARJETA') {
            const tarjeta = [payment?.tarjetaMarca, payment?.tarjetaTipo, payment?.tarjetaUltimos4 ? `****${payment.tarjetaUltimos4}` : ''].filter(Boolean).join(' ');
            if (tarjeta) extras.push(`Tarjeta: ${tarjeta}`);
        }
        return extras;
    };
    // Cobranza en campo: prioriza el vendedor de campo atribuido. Soporta tanto el
    // row plano del panel (formValues.vendedor) como el comprobante crudo del detalle.
    const vendedorNombre = (formValues?.vendedorCampoNombre || formValues?.vendedor || formValues?.usuario?.nombre || company?.nombre || 'ADMIN').toString().toUpperCase();
    // Contacto de la cabecera: SIEMPRE el del negocio (credenciales principales /
    // ADMIN_EMPRESA, que el backend expone en empresa.contactoPrincipal), no el del
    // usuario que está emitiendo: sin ese dato queda vacío, nunca el correo o el
    // celular personal de la vendedora.
    const contactoPrincipal = (company?.empresa as any)?.contactoPrincipal;
    const empresaNumero = (
        company?.empresa?.celular ||
        company?.empresa?.telefono ||
        ''
    ).toString().trim();
    const empresaEmail = (contactoPrincipal?.email || '').toString().trim();

    console.log(formValues)

    const isScreenHidden = mode === 'off';

    return (
        <div
            // El id se puede sobrescribir: el modal "Continuar pago" muestra una
            // vista previa a la vez que el POS mantiene su instancia oculta para
            // imprimir, y dos nodos con el mismo id es HTML inválido.
            id={idRoot || 'print-root'}
            // Los estilos de comprobante enganchan por este atributo, no por el
            // id, justamente para que valgan en las dos instancias.
            data-print-root=""
            data-size={size}
            aria-hidden={isScreenHidden}
            className={isScreenHidden ? 'pointer-events-none opacity-0 fixed -left-[200vw] top-0 z-[-1]' : 'bg-[#fff]'}
        >
            <div
                ref={componentRef || localComponentRef}
                className={`bg-[#fff] text-[#111] py-0 text-sm ${size === 'TICKET' ? 'px-4 pt-3 pb-2' : 'px-5 pt-5 pb-10'}`}
                style={{
                    width: size === 'TICKET' ? '80mm' : (size === 'A5' ? '148mm' : '210mm'),
                    margin: '0 auto',
                    minHeight: size === 'TICKET' ? '330mm' : (size === 'A5' ? '210mm' : '297mm'),
                    fontFamily:
                        size === 'TICKET'
                            ? 'VT323, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'
                            : 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
                    lineHeight: size === 'TICKET' ? 1.05 : undefined,
                    letterSpacing: size === 'TICKET' ? '0.1px' : undefined
                }}
            >
                {size === 'TICKET' ? (
                    <div className="">
                        {fc('logo').visible && logoDataUrl && <img src={logoDataUrl} alt="logo" className="mx-auto mb-1 object-contain" style={{ maxWidth: company?.empresa?.ticketLogoSize ?? 96, maxHeight: company?.empresa?.ticketLogoSize ?? 96, width: '100%', height: 'auto', objectFit: 'contain', display: 'block', margin: '0 auto 4px' }} />}
                        {fc('razonSocial').visible && <p className="text-center font-bold" style={{ fontSize: tpx('razonSocial') }}>{company?.empresa?.razonSocial?.toUpperCase()}</p>}
                        {/* Cada dato del encabezado lleva su propio tamaño configurado (modal "Configurar formato"). */}
                        <p className="text-center" style={{ fontSize: '16px' }}>
                            {fc('nombreComercial').visible && company?.empresa?.nombreComercial && <span style={{ fontSize: tpx('nombreComercial') }}>{company?.empresa?.nombreComercial?.toUpperCase()}<br /></span>}
                            {fc('direccion').visible && <span style={{ fontSize: tpx('direccion') }}>DIRECCION: {company?.empresa?.direccion?.toUpperCase()}<br /></span>}
                            {fc('direccion').visible && sedeDireccion && <span style={{ fontSize: tpx('direccion') }}>SEDE: {sedeDireccion}<br /></span>}
                            {fc('rubro').visible && company?.empresa?.rubro?.nombre && <span style={{ fontSize: tpx('rubro') }}>RUBRO: {company?.empresa?.rubro?.nombre?.toUpperCase()}<br /></span>}
                            {fc('celular').visible && empresaNumero && <span style={{ fontSize: tpx('celular') }}>CELULAR: {empresaNumero}<br /></span>}
                            {fc('email').visible && empresaEmail && <span style={{ fontSize: tpx('email') }}>EMAIL: {empresaEmail}<br /></span>}
                            {fc('web').visible && (company?.empresa as any)?.paginaWeb && <span style={{ fontSize: tpx('web') }}>WEB: {(company?.empresa as any).paginaWeb}<br /></span>}
                            <span className="">RUC: {company?.empresa?.ruc}</span>
                        </p>
                        <hr className="my-1 border-dashed border-[#222]" />
                        <h2 className={`text-[16px] text-center font-bold`}>{receipt === "COTIZACIÓN" ? "COTIZACIÓN DE VENTA ELECTRÓNICA" : /VENTA$/i.test(String(receipt || '')) ? `${receipt} ELECTRÓNICA` : `${receipt} DE VENTA ELECTRÓNICA`}<br />{formValues?.serie}-{formValues?.correlativo}</h2>
                        <hr className="my-1 border-dashed border-[#222]" />
                        {fc('datosCliente').visible && (
                        <div>
                            <p style={{ fontSize: tpx('datosCliente') }}><span className="">FECHA/HORA:</span> {moment(formValues?.fechaEmision).format('DD/MM/YYYY HH:mm:ss')}</p>
                            {/* Nota editada después de emitirse: arriba la venta original, aquí cuándo se cambió (DEMENVER NV01-13043). */}
                            {formValues?.editadoEn && <p style={{ fontSize: tpx('datosCliente') }} data-testid="ticket-editada"><span className="">EDITADA:</span> {moment(formValues.editadoEn).format('DD/MM/YYYY HH:mm:ss')}</p>}
                            <p style={{ fontSize: tpx('datosCliente') }}><span className="">RAZON SOCIAL:</span> {selectedClient?.nombre?.toUpperCase() || ''}</p>
                            <p style={{ fontSize: tpx('datosCliente') }}><span className="">NÚMERO DE DOCUMENTO:</span> {selectedClient?.nroDoc || ''}</p>
                            {celularCliente && <p style={{ fontSize: tpx('datosCliente') }} data-testid="ticket-celular-cliente"><span className="">CELULAR:</span> {celularCliente}</p>}
                            <p style={{ fontSize: tpx('datosCliente') }}><span className="">DIRECCION:</span> {selectedClient?.direccion?.toUpperCase() || ''}</p>
                        </div>
                        )}
                        {/* Información de Detracción - ANTES de productos */}
                        {fc('detraccion').visible && formValues?.tipoDetraccion && (
                            <>
                                <hr className="my-1 border-dashed border-[#222]" />
                                <div className="">
                                    <p className="font-bold mb-1" style={{ fontSize: tpx('detraccion') }}>OPERACIÓN SUJETA A DETRACCIÓN</p>
                                    <div className="space-y-0.5">
                                        <div className="flex justify-between">
                                            <span className="font-bold" style={{ fontSize: tpx('detraccion') }}>Tipo Detracción:</span>
                                            <span style={{ fontSize: tpx('detraccion') }}>{formValues.tipoDetraccion?.codigo} - {formValues.tipoDetraccion?.descripcion} ({formValues.tipoDetraccion?.porcentaje}%)</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="font-bold" style={{ fontSize: tpx('detraccion') }}>Monto Detracción:</span>
                                            <span style={{ fontSize: tpx('detraccion') }}>S/ {Number(formValues.montoDetraccion || 0).toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="font-bold" style={{ fontSize: tpx('detraccion') }}>Cuenta BN:</span>
                                            <span style={{ fontSize: tpx('detraccion') }}>{formValues.cuentaBancoNacion || '-'}</span>
                                        </div>
                                        {formValues.medioPagoDetraccion && (
                                            <div className="flex justify-between">
                                                <span className="font-bold" style={{ fontSize: tpx('detraccion') }}>Medio de Pago:</span>
                                                <span style={{ fontSize: tpx('detraccion') }}>{formValues.medioPagoDetraccion?.codigo} - {formValues.medioPagoDetraccion?.descripcion}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </>
                        )}
                        <hr className="my-1 border-dashed border-[#222]" />
                        <div className="">
                            <div className="flex text-center">
                                <span className="basis-[16%] shrink-0 text-center" style={{ fontSize: tpx('productos') }}>CANT.</span>
                                <span className="basis-[44%] shrink-0 text-left" style={{ fontSize: tpx('productos') }}>DESCRIPCION</span>
                                <span className="basis-[20%] shrink-0 text-center" style={{ fontSize: tpx('productos') }}>{sinIgvTicket ? 'V.U.' : 'P.U.'}</span>
                                <span className="basis-[20%] shrink-0 text-center" style={{ fontSize: tpx('productos') }}>IMP.</span>
                            </div>
                            {productsInvoice?.map((item: any, i: any) => (
                                <div key={i} className="flex">
                                    <span className="basis-[16%] shrink-0 text-center" style={{ fontSize: tpx('productos') }}>{item?.cantidad || 0}</span>
                                    <span className="basis-[44%] shrink-0 text-left" style={{ fontSize: tpx('productos') }}>
                                        <span style={descripcionParaImpresion(item?.descripcion, item?.atributosTecnicos).includes('\n') ? { whiteSpace: 'pre-line', lineHeight: 1.7 } : undefined}>{descripcionParaImpresion(item?.descripcion, item?.atributosTecnicos).toUpperCase() || ''}</span>
                                        {detalleLineas(item).map((l, idx) => (
                                            <span key={`da-${idx}`} className="block" style={{ fontSize: tpx('productos', 13) }}>{l}</span>
                                        ))}
                                        {item?.lotes && item.lotes.length > 0 && (
                                            <div className="flex flex-col mt-0.5">
                                                {item.lotes.map((l: any, idx: number) => (
                                                    <span key={idx} style={{ fontSize: tpx('productos', 12) }}>Lote: {l.lote} Venc: {moment(l.fechaVencimiento).format('DD/MM/YYYY')}</span>
                                                ))}
                                            </div>
                                        )}
                                        {/* Lote directo desde DetalleComprobante (farmacia POS) */}
                                        {!item?.lotes?.length && item?.lote && (
                                            <div className="mt-0.5" style={{ fontSize: tpx('productos', 12) }}>
                                                Lote: {item.lote.lote}{item.lote.fechaVencimiento ? ` Venc: ${moment(item.lote.fechaVencimiento).format('DD/MM/YYYY')}` : ''}
                                            </div>
                                        )}
                                        {/* Datos de receta médica */}
                                        {item?.numeroReceta && (
                                            <div className="mt-0.5 text-gray-600" style={{ fontSize: tpx('productos', 12) }}>
                                                Receta: {item.numeroReceta}
                                                {item.medicoNombre ? ` — Dr. ${item.medicoNombre}` : ''}
                                                {item.dniPaciente ? ` — Pac. DNI: ${item.dniPaciente}` : ''}
                                            </div>
                                        )}
                                    </span>
                                    <span className="basis-[20%] shrink-0 text-center" style={{ fontSize: tpx('productos') }}>{(Number(
                                        item?.precioUnitario != null
                                            ? item.precioUnitario
                                            : Number(item?.mtoPrecioUnitario || item?.producto?.precioUnitario || 0) + (Number(item?.mtoDescuento || 0) / Number(item?.cantidad || 1))
                                    ) * (sinIgvTicket ? factorSinIgv(item) : 1)).toFixed(2)}</span>
                                    <span className="basis-[20%] shrink-0 text-center" style={{ fontSize: tpx('productos') }}>{Number(
                                        (item?.precioUnitario != null
                                            ? Number(item.precioUnitario)
                                            : Number(item?.mtoPrecioUnitario || item?.producto?.precioUnitario || 0) + (Number(item?.mtoDescuento || 0) / Number(item?.cantidad || 1))
                                        ) * Number(item?.cantidad || 0) * (sinIgvTicket ? factorSinIgv(item) : 1)
                                    ).toFixed(2)}</span>
                                </div>
                            ))}
                        </div>
                        <hr className="my-1 border-dashed border-[#222]" />
                        {fc('sonTexto').visible && <p style={{ fontSize: tpx('sonTexto') }}>SON: {totalInWords || ''}</p>}
                        <hr className="my-1 border-dashed border-[#222]" />
                        {fc('subTotal').visible && totalDescuentos > 0 && (
                            <label className="flex justify-between" style={{ fontSize: tpx('subTotal') }}>
                                <div className="">SUBTOTAL:</div>
                                <div>{round2(totalPrices).toFixed(2)}</div>
                            </label>
                        )}
                        {fc('descuentos').visible && totalDescuentos > 0 && (
                            <label className="flex justify-between" style={{ fontSize: tpx('descuentos') }}>
                                <div className="">DESCUENTO:</div>
                                <div>- {round2(totalDescuentos).toFixed(2)}</div>
                            </label>
                        )}
                        {fc('opGravadas').visible && <label className="flex justify-between" style={{ fontSize: tpx('opGravadas') }}><div className="">TOTAL GRAVADAS:</div> <div>{round2(mtoOperGravadas).toFixed(2)}</div></label>}
                        {fc('opExoneradas').visible && round2(mtoOperExoneradas) > 0 && <label className="flex justify-between" style={{ fontSize: tpx('opExoneradas') }}><div className="">OP. EXONERADAS:</div> <div>{round2(mtoOperExoneradas).toFixed(2)}</div></label>}
                        {fc('opInafectas').visible && round2(mtoOperInafectas) > 0 && <label className="flex justify-between" style={{ fontSize: tpx('opInafectas') }}><div className="">OP. INAFECTAS:</div> <div>{round2(mtoOperInafectas).toFixed(2)}</div></label>}
                        {fc('igv').visible && <label className="flex justify-between" style={{ fontSize: tpx('igv') }}><div className="">I.G.V 18.00 %:</div> <div>{round2(mtoIgv).toFixed(2)}</div></label>}
                        {fc('montoTotal').visible && <label className="flex justify-between" style={{ fontSize: tpx('montoTotal') }}><div className="">IMPORTE TOTAL:</div> <div>{round2(mtoImpVenta).toFixed(2)}</div></label>}
                        {
                            shouldShowRetention && (
                                <>
                                    <label className={`text-[16px] flex justify-between`}>
                                        <div className="">RETENCIÓN (3%):</div>
                                        <div>{displayRetencionMonto.toFixed(2)}</div>
                                    </label>
                                    <label className={`text-[16px] flex justify-between font-bold`}>
                                        <div className="">IMPORTE NETO:</div>
                                        <div>{Number(mtoImpVenta - displayRetencionMonto).toFixed(2)}</div>
                                    </label>
                                </>
                            )
                        }
                        <hr className="my-1 border-dashed border-[#222]" />
                        <p className={`text-[16px] flex justify-between gap-3`}>
                            <span>CONDICIÓN DE PAGO:</span>
                            <span className="text-right">{condicionVisible}</span>
                        </p>
                        {isCreditPayment && pagoInicialCredito > 0 && (
                            <p className={`text-[16px] flex justify-between gap-3`}>
                                <span>ADELANTO:</span>
                                <span className="text-right">{pagoInicialMetodo} {monedaSimbolo} {pagoInicialCredito.toFixed(2)}</span>
                            </p>
                        )}
                        {isCreditPayment && (
                            <p className={`text-[16px] flex justify-between gap-3`}>
                                <span>{etiquetaSaldo}</span>
                                <span className="text-right">{monedaSimbolo} {saldoCredito.toFixed(2)}</span>
                            </p>
                        )}
                        {hasCreditInstallments && !contraentrega && (
                            <div className="mt-1 mb-1">
                                <p className="text-[15px]">CUOTAS:</p>
                                {cuotasCredito.map((cuota: any, idx: number) => (
                                    <div key={idx} className="mb-0.5">
                                        <p className={`text-[15px] uppercase`}>
                                            CUOTA {idx + 1}
                                        </p>
                                        <p className={`text-[15px] flex justify-between gap-3`}>
                                            <span>{moment(cuota.fechaVencimiento).format('DD/MM/YYYY')}</span>
                                            <span>S/ {Number(cuota.monto).toFixed(2)}</span>
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                        {lineasMixtas.length > 0 ? (
                            <div>
                                <p className={`text-[16px] font-bold`}>MEDIOS DE PAGO:</p>
                                {lineasMixtas.map((sp, idx) => {
                                    const detail = splitPaymentDetails[idx] || sp;
                                    return (
                                        <div key={idx} className="mb-0.5">
                                            <p className={`text-[16px] flex justify-between`}>
                                                <span>{sp.method?.toUpperCase()}:</span>
                                                <span>S/ {Number(sp.amount).toFixed(2)}</span>
                                            </p>
                                            {formatPaymentExtra(detail).map((line) => (
                                                <p key={line} className={`${size === 'TICKET' ? 'text-[14px]' : 'text-[10px]'} text-left`}>{line}</p>
                                            ))}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <>
                                <p className={`text-[16px] flex justify-between gap-3`}>
                                    <span>MEDIO DE PAGO:</span>
                                    <span className="text-right">
                                        {isCreditPayment && pagoInicialCredito > 0
                                            ? `${pagoInicialMetodo} ${monedaSimbolo} ${pagoInicialCredito.toFixed(2)}`
                                            : contraentrega && isCreditPayment
                                                ? 'CONTRAENTREGA'
                                                : paymentMethodLabel}
                                    </span>
                                </p>
                                {formatPaymentExtra(singlePaymentDetail).map((line) => (
                                    <p key={line} className={`${size === 'TICKET' ? 'text-[14px]' : 'text-[10px]'}`}>{line}</p>
                                ))}
                            </>
                        )}
                        {pagoAnteriorEdicion > 0 && (
                            <p className={`text-[16px] flex justify-between`}>
                                <span>PAGO ANTERIOR:</span>
                                <span>S/ {pagoAnteriorEdicion.toFixed(2)}</span>
                            </p>
                        )}
                        {recibidoEdicion > 0 && (
                            <p className={`text-[16px] flex justify-between`}>
                                <span>RECIBIDO:</span>
                                <span>S/ {recibidoEdicion.toFixed(2)}</span>
                            </p>
                        )}
                        {(devolucionEdicion > 0 || fc('vuelto').visible) && (
                        <p className={`text-[16px] flex justify-between`}>
                            <span>{devolucionEdicion > 0 ? 'DEVOLUCIÓN:' : 'VUELTO:'}</span>
                            <span>S/ {(devolucionEdicion > 0 ? devolucionEdicion : displayVuelto).toFixed(2)}</span>
                        </p>
                        )}
                        <p className={`text-[16px] flex justify-between`}>
                            <span>{saldoContado > 0 && displayPagado > 0 ? 'ADELANTO:' : 'PAGADO:'}</span>
                            <span>{monedaSimbolo} {displayPagado.toFixed(2)}</span>
                        </p>
                        {saldoContado > 0 && (
                            <p className={`text-[16px] flex justify-between`} data-testid="ticket-saldo">
                                <span>{etiquetaSaldo}</span>
                                <span>{monedaSimbolo} {saldoContado.toFixed(2)}</span>
                            </p>
                        )}
                        <p className={`text-[16px] flex justify-between`}>
                            <span>VENDEDOR:</span>
                            <span className="text-right">{vendedorNombre}</span>
                        </p>
                        <hr className="my-1 border-dashed border-[#222]" />
                        {formValues?.ordenCompraCliente && <p style={{ fontSize: tpx('observaciones') }}><span className="">N° ORDEN DE COMPRA : </span>{String(formValues.ordenCompraCliente).toUpperCase()}</p>}
                        {fc('observaciones').visible && <p style={{ fontSize: tpx('observaciones') }}><span className="">OBSERVACIONES : </span>{observation?.toUpperCase() || ''}</p>}
                        {mostrarMarcaSistema && (
                        <div className="uppercase">
                            {(() => {
                                const reseller = company?.empresa?.reseller;
                                const brandName = reseller?.nombre || BRAND.name;
                                const developerName = reseller?.whiteLabelNombre || brandName;
                                const brandWebsite = reseller?.whiteLabelWebsite || BRAND.website;
                                return (
                                    <>
                                        <p className={`text-[15px] text-center mt-4`}>
                                            Sistema punto de venta - {brandName}.</p>
                                        <p className={`text-[15px] text-center`}>Desarrollado por {developerName}.</p>
                                        {fc('marcaWeb').visible && <p className={`text-[15px] text-center`}>{brandWebsite}.</p>}
                                    </>
                                );
                            })()}
                        </div>
                        )}
                        {qrSunat && (
                            <>
                                <hr className="my-1 border-dashed border-[#222]" />
                                <div className="text-center">
                                    <img src={qrSunat} alt="QR SUNAT" className="mx-auto" style={{ width: '26mm', height: '26mm' }} />
                                    <p className="text-[11px]">Escanea para ver tu comprobante en línea</p>
                                </div>
                            </>
                        )}
                        <hr className="my-1 border-dashed border-[#222]" />
                        {fc('gracias').visible && (() => {
                            // Ticket: el mismo mensaje configurable que A4/A5 (Configurar formato →
                            // Mensaje de agradecimiento). Vacío = el texto por defecto de siempre.
                            const propio = lineasDeTexto(fc('gracias').texto);
                            if (propio.length) return propio.map((l, i) => (
                                <p key={i} className="text-center" style={{ fontSize: tpx('gracias', 15) }}>{l.toUpperCase()}</p>
                            ));
                            return <p className="text-center" style={{ fontSize: tpx('gracias', 15) }}>GRACIAS POR SU COMPRA, VUELVA PRONTO !</p>;
                        })()}
                        {fc('gracias').visible && <hr className="my-1 border-dashed border-[#222]" />}
                    </div>
                ) : (
                    <div className="w-full text-xs font-sans">
                        {(receipt === "COTIZACIÓN" || receipt === "NOTA DE VENTA") ? (
                            <div className="w-full">
                                {/* Header with Emisor and Cliente Boxes */}
                                {/* RESTORED: Header with Logo and Company Info */}
                                <div className="flex justify-between items-start mb-4">
                                    {fc('logo').visible && logoDataUrl && <img src={logoDataUrl} alt="logo" className="object-contain object-left" style={{ width: fc('logo').size, height: fc('logo').size, objectFit: 'contain', objectPosition: 'left' }} />}
                                    <div className="flex-1 ml-4">
                                        {fc('razonSocial').visible && <h6 className="font-bold leading-tight" style={{ fontSize: px('razonSocial') }}>{company?.empresa?.razonSocial?.toUpperCase()}</h6>}
                                        <div className="leading-snug">
                                            {fc('direccion').visible && <div style={{ fontSize: px('direccion') }}>{company?.empresa?.direccion}</div>}
                                            {fc('direccion').visible && sedeDireccion && <div style={{ fontSize: px('direccion') }}>SEDE: {sedeDireccion}</div>}
                                            {fc('rubro').visible && <div style={{ fontSize: px('rubro') }}>{company?.empresa?.rubro?.nombre?.toUpperCase()}</div>}
                                            {fc('nombreComercial').visible && company?.empresa?.nombreComercial && <div style={{ fontSize: px('nombreComercial') }}>{company?.empresa?.nombreComercial}</div>}
                                            {fc('celular').visible && empresaNumero && <div style={{ fontSize: px('celular') }}>CELULAR: {empresaNumero}</div>}
                                            {fc('email').visible && empresaEmail && <div style={{ fontSize: px('email') }}>EMAIL: {empresaEmail}</div>}
                                            {fc('web').visible && (company?.empresa as any)?.paginaWeb && <div style={{ fontSize: px('web') }}>WEB: {(company?.empresa as any).paginaWeb}</div>}
                                        </div>
                                    </div>
                                    <div className="border border-black px-4 pt-4 pb-2 text-center ml-4">
                                        <div className="text-xs">RUC: {company?.empresa?.ruc}</div>
                                        <div className="text-lg font-bold">{receipt === "COTIZACIÓN" ? "COTIZACIÓN" : "NOTA DE VENTA"}</div>
                                        {/* <div className='font-bold text-lg'>ELECTRONICA</div> */}
                                        <div>{formValues?.serie}-{formValues?.correlativo}</div>
                                    </div>
                                </div>

                                {/* Datos de Cliente + Cotización en un solo cuadro (sin labels) */}
                                {(fc('datosCliente').visible || fc('datosCotizacion').visible) && (
                                <div className="flex gap-6 mb-4 border border-black rounded-lg p-3">
                                    {fc('datosCliente').visible && (
                                    <div className="flex-1" style={{ fontSize: px('datosCliente') }}>
                                        <div className="grid grid-cols-[70px_1fr] gap-y-1">
                                            <span className="font-bold">CLIENTE:</span>
                                            <span className="break-words">{selectedClient?.nombre?.toUpperCase()}</span>

                                            <span className="font-bold">RUC:</span>
                                            <span>{selectedClient?.nroDoc}</span>

                                            <span className="font-bold">EMAIL:</span>
                                            <span className="break-all">{selectedClient?.email || '-'}</span>

                                            <span className="font-bold">CELULAR:</span>
                                            <span>{celularCliente || '-'}</span>

                                            <span className="font-bold">DIR:</span>
                                            <span className="break-words leading-tight">{selectedClient?.direccion?.toUpperCase() || '-'}</span>
                                        </div>
                                    </div>
                                    )}
                                    {fc('datosCotizacion').visible && (
                                    <div className={`flex-1 ${fc('datosCliente').visible ? 'border-l border-gray-300 pl-6' : ''}`} style={{ fontSize: px('datosCotizacion') }}>
                                        <div className="grid grid-cols-[110px_1fr] gap-y-1">
                                            <span className="font-bold">FECHA EMISIÓN:</span>
                                            <span>{moment(formValues?.fechaEmision).format('DD/MM/YYYY')}</span>

                                            {receipt === "COTIZACIÓN" && (<>
                                            <span className="font-bold">CONDICIÓN:</span>
                                            <span>
                                                {(() => {
                                                    // Robusto: acepta el código (CREDITO_30) y también datos
                                                    // legacy guardados como texto ("CREDITO 30 DÍAS").
                                                    const raw = String(quotationPaymentType || 'CONTADO').toUpperCase();
                                                    if (raw.startsWith('ADELANTO')) return `ADELANTO ${quotationAdvance}%`;
                                                    if (raw.includes('CREDITO') || raw.includes('CRÉDITO')) {
                                                        const dias = raw.match(/\d+/)?.[0];
                                                        return dias ? `CREDITO ${dias} DIAS` : 'CREDITO';
                                                    }
                                                    return 'CONTADO';
                                                })()}
                                            </span>

                                            <span className="font-bold">VALIDEZ:</span>
                                            <span>{quotationValidity} días</span>
                                            </>)}

                                            <span className="font-bold">MONEDA:</span>
                                            <span>{monedaNombre}</span>

                                            {receipt === "NOTA DE VENTA" && (<>
                                                <span className="font-bold">FORMA PAGO:</span>
                                                <span>{condicionVisible}</span>

                                                {isCreditPayment ? (<>
                                                    {pagoInicialCredito > 0 && (<>
                                                        <span className="font-bold">ADELANTO:</span>
                                                        <span>{pagoInicialMetodo} {monedaSimbolo} {pagoInicialCredito.toFixed(2)}</span>
                                                    </>)}
                                                    <span className="font-bold">{etiquetaSaldo}</span>
                                                    <span>{monedaSimbolo} {saldoCredito.toFixed(2)}</span>
                                                    {formValues?.fechaVencimientoCredito && !contraentrega && (<>
                                                        <span className="font-bold">VENCIMIENTO:</span>
                                                        <span>{moment(formValues.fechaVencimientoCredito).format('DD/MM/YYYY')}</span>
                                                    </>)}
                                                </>) : (<>
                                                    <span className="font-bold">MEDIO PAGO:</span>
                                                    <span>{isMixedPayment ? 'MIXTO' : paymentMethodLabel}</span>
                                                    {saldoContado > 0 && (<>
                                                        {displayPagado > 0 && (<>
                                                            <span className="font-bold">ADELANTO:</span>
                                                            <span>{monedaSimbolo} {displayPagado.toFixed(2)}</span>
                                                        </>)}
                                                        <span className="font-bold">{etiquetaSaldo}</span>
                                                        <span>{monedaSimbolo} {saldoContado.toFixed(2)}</span>
                                                    </>)}
                                                </>)}
                                            </>)}
                                        </div>
                                    </div>
                                    )}
                                </div>
                                )}
                                {receipt === "NOTA DE VENTA" && hasCreditInstallments && cuotasCredito.length > 1 && !contraentrega && (
                                    <div className="mb-4 border border-gray-300 rounded-md p-2">
                                        <div className="text-xs font-bold mb-1">CUOTAS:</div>
                                        <div className="grid grid-cols-2 gap-2">
                                            {cuotasCredito.map((cuota: any, idx: number) => (
                                                <div key={idx} className="text-[10px] px-1">
                                                    <div className="uppercase">CUOTA {idx + 1}</div>
                                                    <div className="flex justify-between gap-3">
                                                        <span>{moment(cuota.fechaVencimiento).format('DD/MM/YYYY')}</span>
                                                        <span>S/ {Number(cuota.monto).toFixed(2)}</span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Product Table */}
                                <div className="w-full mb-4" style={{ fontSize: px('productos') }}>
                                    {/* Table Header */}
                                    <div className="flex bg-gray-300 text-black font-bold border border-gray-400 py-1">
                                        <div className="w-[8%] text-center border-r border-gray-400">N°</div>
                                        <div className="w-[10%] text-center border-r border-gray-400">CANT.</div>
                                        <div className="w-[10%] text-center border-r border-gray-400">UNIDAD</div>
                                        {includeProductImages && <div className="w-[10%] text-center border-r border-gray-400">IMAGEN</div>}
                                        {/* <div className="w-[10%] text-center border-r border-gray-400">CÓDIGO</div> */}
                                        <div className={`flex-1 text-center border-r border-gray-400 px-2`}>DESCRIPCIÓN</div>
                                        {/* <div className="w-[10%] text-center border-r border-gray-400">V.UNIT.</div> */}
                                        {/* <div className="w-[8%] text-center border-r border-gray-400">IGV.</div> */}
                                        <div className="w-[9%] text-center border-r border-gray-400">MONEDA</div>
                                        <div className="w-[10%] text-center border-r border-gray-400">{sinIgv ? 'V.UNIT.' : 'P.UNIT.'}</div>
                                        <div className="w-[10%] text-center">{sinIgv ? 'V.VENTA' : 'TOTAL'}</div>
                                    </div>

                                    {/* Table Body */}
                                    {productsInvoice?.map((item: any, i: number) => {
                                        const cant = Number(item?.cantidad || 0);
                                        // Precio final (ya con descuento) para el importe de la línea.
                                        const pUnitFinal = Number(item?.mtoPrecioUnitario || item?.precioUnitario || item?.producto?.precioUnitario || 0);
                                        // Precio de lista para la columna P.UNIT: en reimpresión = final + descuento por unidad.
                                        const pUnitBruto = item?.precioUnitario != null
                                            ? Number(item.precioUnitario)
                                            : pUnitFinal + (Number(item?.mtoDescuento || 0) / (cant || 1));
                                        const totalBruto = Number(item?.total || (pUnitFinal * cant));
                                        // Con el formato en "precios sin IGV" la columna pasa a ser el VALOR
                                        // unitario y el importe el valor de venta. El factor se saca de la
                                        // propia línea para respetar la afectación real de cada ítem.
                                        const f = sinIgv ? factorSinIgv(item) : 1;
                                        const pUnit = pUnitBruto * f;
                                        const totalItem = totalBruto * f;

                                        return (
                                            <div key={i} className="flex border-b border-l border-r border-gray-300" style={{ fontSize: px('productos') }}>
                                                <div className="w-[8%] text-center border-r border-gray-300 py-1">{i + 1}</div>
                                                <div className="w-[10%] text-center border-r border-gray-300 py-1">{formatCantidad(cant)}</div>
                                                <div className="w-[10%] text-center border-r border-gray-300 py-1">{item?.unidad?.toUpperCase() || item?.unidadMedida?.toUpperCase() || 'NIU'}</div>
                                                {includeProductImages && (
                                                    <div className="w-[10%] flex justify-center items-center border-r border-gray-300 py-1">
                                                        {item.imagenUrl ? <img src={item.imagenUrl} className="w-8 h-8 object-cover" alt="" /> : '-'}
                                                    </div>
                                                )}
                                                {/* <div className="w-[10%] text-center border-r border-gray-300 py-1">{item?.codigo || '-'}</div> */}
                                                <div className="flex-1 text-left border-r border-gray-300 px-2 py-1">
                                                    <div style={descripcionParaImpresion(item?.descripcion, item?.atributosTecnicos).includes('\n') ? { whiteSpace: 'pre-line', lineHeight: 1.7 } : undefined}>{descripcionParaImpresion(item?.descripcion, item?.atributosTecnicos).toUpperCase()}</div>
                                                    {detalleLineas(item).map((l, idx) => (
                                                        <div key={`da-${idx}`} className="font-normal" style={{ whiteSpace: 'normal', lineHeight: 1.35 }}>{l}</div>
                                                    ))}
                                                </div>
                                                {/* <div className="w-[10%] text-right border-r border-gray-300 px-1 py-1">{round2(pUnit / 1.18).toFixed(2)}</div> */}
                                                {/* <div className="w-[8%] text-right border-r border-gray-300 px-1 py-1">{round2(pUnit - (pUnit / 1.18)).toFixed(2)}</div> */}
                                                <div className="w-[9%] text-center border-r border-gray-300 py-1">{monedaSimbolo}</div>
                                                <div className="w-[10%] text-right border-r border-gray-300 px-1 py-1">{pUnit.toFixed(2)}</div>
                                                <div className="w-[10%] text-right px-1 py-1">{totalItem.toFixed(2)}</div>
                                            </div>
                                        )
                                    })}
                                </div>

                                {/* Total in Words & Footer Section */}
                                {fc('sonTexto').visible && (
                                <div className={`border border-black rounded-lg p-2 mb-2 font-bold bg-gray-50 ${fc('sonIzquierda').visible ? 'text-left' : 'text-center'}`} style={{ fontSize: px('sonTexto') }}>
                                    SON: {sonEnMoneda}
                                </div>
                                )}

                                <div className="border border-black rounded-lg p-3">
                                    <div className="flex justify-between items-start">
                                        <div className="w-2/3 pr-4">
                                            {formValues?.ordenCompraCliente && (
                                            <div className="font-bold mb-1" style={{ fontSize: px('observaciones') }}>N° ORDEN DE COMPRA: {String(formValues.ordenCompraCliente).toUpperCase()}</div>
                                            )}
                                            {fc('observaciones').visible && (<>
                                            <div className="font-bold mb-1" style={{ fontSize: px('observaciones') }}>OBSERVACIONES:</div>
                                            {(() => {
                                                // Cada línea escrita por el empresario se imprime en su propio
                                                // renglón (el HTML colapsa los saltos), sin viñetas ni numeración.
                                                const lineas = lineasDeTexto(observation);
                                                if (!lineas.length) return <div style={{ fontSize: px('observaciones') }} />;
                                                return lineas.map((l, i) => (
                                                    <div key={i} style={{ fontSize: px('observaciones') }}>{l.toUpperCase()}</div>
                                                ));
                                            })()}
                                            </>)}

                                            {quotationTerms && (
                                                <div className="mt-2 text-xs">
                                                    <span className="font-bold">TÉRMINOS:</span> {quotationTerms}
                                                </div>
                                            )}

                                            {/* Cuentas bancarias: se muestran como tabla compacta al pie del documento */}

                                            {/* Detracción — toggle configurable + solo si la cotización tiene detracción */}
                                            {fc('detraccion').visible && formValues?.tipoDetraccion && (
                                                <div className="mt-4" style={{ fontSize: px('detraccion') }}>
                                                    <p className="font-bold">DETRACCIÓN</p>
                                                    <p>{formValues.tipoDetraccion?.codigo} - {formValues.tipoDetraccion?.descripcion} ({formValues.tipoDetraccion?.porcentaje}%)</p>
                                                    <p>MONTO A DETRAER: S/ {Number(formValues.montoDetraccion || 0).toFixed(2)}</p>
                                                    {formValues.cuentaBancoNacion && <p>CTA. BANCO DE LA NACIÓN: {formValues.cuentaBancoNacion}</p>}
                                                    {formValues.medioPagoDetraccion && <p>MEDIO DE PAGO: {formValues.medioPagoDetraccion?.codigo} - {formValues.medioPagoDetraccion?.descripcion}</p>}
                                                </div>
                                            )}
                                        </div>

                                        <div className="w-1/3 text-right space-y-1">
                                            {fc('opGravadas').visible && (
                                            <div className="flex justify-between" style={{ fontSize: px('opGravadas') }}>
                                                <span className="font-bold">OP. GRAVADAS:</span>
                                                <span>{monedaSimbolo} {round2(mtoOperGravadas).toFixed(2)}</span>
                                            </div>)}
                                            {fc('opExoneradas').visible && (
                                            <div className="flex justify-between" style={{ fontSize: px('opExoneradas') }}>
                                                <span className="font-bold">OP. EXONERADAS:</span>
                                                <span>{monedaSimbolo} 0.00</span>
                                            </div>)}
                                            {fc('opInafectas').visible && (
                                            <div className="flex justify-between" style={{ fontSize: px('opInafectas') }}>
                                                <span className="font-bold">OP. INAFECTAS:</span>
                                                <span>{monedaSimbolo} 0.00</span>
                                            </div>)}
                                            {fc('opGratuitas').visible && (
                                            <div className="flex justify-between" style={{ fontSize: px('opGratuitas') }}>
                                                <span className="font-bold">OP. GRATUITAS:</span>
                                                <span>{monedaSimbolo} 0.00</span>
                                            </div>)}
                                            {fc('subTotal').visible && (
                                            <div className="flex justify-between font-bold" style={{ fontSize: px('subTotal') }}>
                                                <span>SUB TOTAL:</span>
                                                <span>{monedaSimbolo} {round2(mtoOperGravadas).toFixed(2)}</span>
                                            </div>)}
                                            {fc('descuentos').visible && (
                                            <div className="flex justify-between" style={{ fontSize: px('descuentos') }}>
                                                <span>DESCUENTO{descuentoPct > 0 ? ` (${descuentoPct}%)` : ''}:</span>
                                                <span>{monedaSimbolo} {round2(totalDescuentos).toFixed(2)}</span>
                                            </div>)}
                                            {fc('igv').visible && (
                                            <div className="flex justify-between" style={{ fontSize: px('igv') }}>
                                                <span className="font-bold">IGV 18%:</span>
                                                <span>{monedaSimbolo} {round2(mtoIgv).toFixed(2)}</span>
                                            </div>)}
                                            {fc('montoTotal').visible && (
                                            <div className="flex justify-between font-bold border-t border-black pt-1 mt-1" style={{ fontSize: px('montoTotal') }}>
                                                <span>MONTO TOTAL:</span>
                                                <span>{monedaSimbolo} {round2(mtoImpVenta).toFixed(2)}</span>
                                            </div>)}
                                        </div>
                                    </div>

                                    {/* QR de pago (Yape / Plin) — dentro del cuadro, debajo del monto total. Opcional según el formato. */}
                                    {fc('qrPagos').visible && (() => {
                                        const emp = company?.empresa as any;
                                        const qrs = [
                                            { label: 'Yape', url: emp?.yapeQrUrl, numero: emp?.yapeNumero },
                                            { label: 'Plin', url: emp?.plinQrUrl, numero: emp?.plinNumero },
                                        ].filter((q) => q.url);
                                        if (qrs.length === 0) return null;
                                        const qrSize = fc('qrPagos').size;
                                        return (
                                            <div className="flex justify-end gap-6 mt-3">
                                                {qrs.map((q, i) => (
                                                    <div key={i} className="flex flex-col items-center">
                                                        <div className="font-bold text-[11px] mb-1">{q.label}</div>
                                                        <img src={q.url} alt={`QR ${q.label}`} style={{ width: qrSize, height: qrSize, objectFit: 'contain' }} className="border border-gray-300" />
                                                        {q.numero && <div className="text-[10px] mt-1">{q.numero}</div>}
                                                    </div>
                                                ))}
                                            </div>
                                        );
                                    })()}
                                </div>

                                {/* Cuentas bancarias — tabla compacta al pie del documento */}
                                {fc('cuentas').visible && (() => {
                                    const emp = company?.empresa as any;
                                    const nuevas = (Array.isArray(emp?.cuentasBancarias) ? emp.cuentasBancarias : [])
                                        .filter((c: any) => c.mostrarEnCotizacion !== false);
                                    const cuentas = nuevas.length > 0
                                        ? nuevas.map((c: any) => ({
                                            banco: (c.banco || '').toUpperCase(),
                                            moneda: c.moneda === 'USD' ? 'DÓLARES' : 'SOLES',
                                            numeroCuenta: c.numeroCuenta || '',
                                            cci: c.cci || '',
                                        }))
                                        : (emp?.bancoNombre
                                            ? [{ banco: String(emp.bancoNombre).toUpperCase(), moneda: emp?.monedaCuenta || 'SOLES', numeroCuenta: emp?.numeroCuenta || '', cci: emp?.cci || '' }]
                                            : []);
                                    if (cuentas.length === 0) return null;
                                    return (
                                        <table className="w-full mt-4 border-collapse" style={{ fontSize: px('cuentas') }}>
                                            <thead>
                                                <tr>
                                                    <th className="border border-black px-2 py-0.5 text-center bg-gray-100">BANCO</th>
                                                    <th className="border border-black px-2 py-0.5 text-center bg-gray-100">MONEDA</th>
                                                    <th className="border border-black px-2 py-0.5 text-center bg-gray-100">CUENTA</th>
                                                    <th className="border border-black px-2 py-0.5 text-center bg-gray-100">CCI</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {cuentas.map((c: any, i: number) => (
                                                    <tr key={i}>
                                                        <td className="border border-black px-2 py-0.5 text-center font-bold">{c.banco}</td>
                                                        <td className="border border-black px-2 py-0.5 text-center">{c.moneda}</td>
                                                        <td className="border border-black px-2 py-0.5 text-center">{c.numeroCuenta}</td>
                                                        <td className="border border-black px-2 py-0.5 text-center">{c.cci}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    );
                                })()}


                                {/* Custom Footer: Gracias / Vuelva Pronto */}
                                <div className="mt-8 text-center text-[10px]">
                                    {fc('gracias').visible && (<>
                                    {(() => {
                                        // Mensaje del pie configurable por empresa (Configurar formato →
                                        // Mensaje de agradecimiento). Vacío = el texto por defecto de siempre.
                                        const propio = lineasDeTexto(fc('gracias').texto);
                                        if (propio.length) return propio.map((l, i) => (
                                            <div key={i} className={`font-bold ${i === propio.length - 1 ? 'mb-8' : 'mb-1'}`} style={{ fontSize: px('gracias') }}>
                                                {l.toUpperCase()}
                                            </div>
                                        ));
                                        return (<>
                                            <div className="font-bold mb-1" style={{ fontSize: px('gracias') }}>
                                                GRACIAS POR ELEGIR {company?.empresa?.nombreComercial?.toUpperCase() || company?.empresa?.razonSocial?.toUpperCase()} PARA CUBRIR SUS REQUERIMIENTOS
                                            </div>
                                            <div className="font-bold mb-8" style={{ fontSize: px('gracias') }}>VUELVA PRONTO</div>
                                        </>);
                                    })()}
                                    </>)}

                                    <div className="flex justify-between items-end border-t border-gray-400 pt-1">
                                        <div className="text-left text-[10px] text-gray-500 font-mono">
                                            {mostrarUsuarioPdf && <>USUARIO: {formValues?.vendedor || 'ADMIN'} {moment().format('DD/MM/YYYY HH:mm')}</>}
                                        </div>

                                        {mostrarMarcaSistema && (
                                        <div className="text-right text-[10px] text-gray-500">
                                            {(() => {
                                                const reseller = company?.empresa?.reseller;
                                                const brandName = reseller?.whiteLabelNombre || BRAND.name;
                                                const brandWebsite = reseller?.whiteLabelWebsite || BRAND.website;
                                                return (
                                                    <>
                                                        <div className="font-bold italic">{brandName} ™</div>
                                                        {fc('marcaWeb').visible && <div>Comprobante emitido a través de {brandWebsite}</div>}
                                                    </>
                                                );
                                            })()}
                                        </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            /* Standard invoice footer (Existing Logic for non-quotation) */
                            <div className="w-full">
                                {/* Encabezado: cada línea respeta visibilidad y tamaño del formato (facturaFormatoConfig / boletaFormatoConfig) */}
                                <div className="flex justify-between items-start">
                                    {fc('logo').visible && logoDataUrl && <img src={logoDataUrl} alt="logo" className="object-contain object-left" style={{ width: fc('logo').size, height: fc('logo').size, objectFit: 'contain', objectPosition: 'left' }} />}
                                    <div className="flex-1 ml-4">
                                        {fc('razonSocial').visible && <h6 className="font-bold leading-tight" style={{ fontSize: px('razonSocial') }}>{company?.empresa?.razonSocial?.toUpperCase()}</h6>}
                                        <div className="leading-snug">
                                            {fc('direccion').visible && <div style={{ fontSize: px('direccion') }}>{company?.empresa?.direccion}</div>}
                                            {fc('direccion').visible && sedeDireccion && <div style={{ fontSize: px('direccion') }}>SEDE: {sedeDireccion}</div>}
                                            {fc('rubro').visible && company?.empresa?.rubro?.nombre && <div style={{ fontSize: px('rubro') }}>{company?.empresa?.rubro?.nombre?.toUpperCase()}</div>}
                                            {fc('nombreComercial').visible && company?.empresa?.nombreComercial && <div style={{ fontSize: px('nombreComercial') }}>{company?.empresa?.nombreComercial}</div>}
                                            {fc('celular').visible && empresaNumero && <div style={{ fontSize: px('celular') }}>CELULAR: {empresaNumero}</div>}
                                            {fc('email').visible && empresaEmail && <div style={{ fontSize: px('email') }}>EMAIL: {empresaEmail}</div>}
                                            {fc('web').visible && (company?.empresa as any)?.paginaWeb && <div style={{ fontSize: px('web') }}>WEB: {(company?.empresa as any).paginaWeb}</div>}
                                        </div>
                                    </div>
                                    <div className="border border-black px-4 pt-4 pb-2 text-center ml-4">
                                        <div className="text-xs">RUC: {company?.empresa?.ruc}</div>
                                        <div className="text-lg font-bold">{receipt}</div>
                                        <div className='font-bold text-lg'>ELECTRONICA</div>
                                        <div>{formValues?.serie}-{formValues?.correlativo}</div>
                                    </div>
                                </div>
                                <div className="mt-4 mb-4">
                                    {/* Datos de Cliente + Comprobante en un solo cuadro (mismo estilo que cotización) */}
                                    {(fc('datosCliente').visible || fc('datosCotizacion').visible) && (
                                    <div className="flex gap-6 mb-2 border border-black rounded-lg p-3">
                                        {fc('datosCliente').visible && (
                                        <div className="flex-1" style={{ fontSize: px('datosCliente') }}>
                                            <div className="grid grid-cols-[80px_1fr] gap-y-1">
                                                <span className="font-bold">CLIENTE:</span>
                                                <span className="break-words">{selectedClient?.nombre?.toUpperCase() || '-'}</span>

                                                <span className="font-bold">RUC:</span>
                                                <span>{selectedClient?.nroDoc || '-'}</span>

                                                <span className="font-bold">EMAIL:</span>
                                                <span className="break-all">{selectedClient?.email || '-'}</span>

                                                <span className="font-bold">CELULAR:</span>
                                                <span>{celularCliente || '-'}</span>

                                                <span className="font-bold">DIR:</span>
                                                <span className="break-words leading-tight">{selectedClient?.direccion?.toUpperCase() || '-'}</span>
                                            </div>
                                        </div>
                                        )}
                                        {fc('datosCotizacion').visible && (
                                        <div className={`flex-1 ${fc('datosCliente').visible ? 'border-l border-gray-300 pl-6' : ''}`} style={{ fontSize: px('datosCotizacion') }}>
                                            <div className="grid grid-cols-[115px_1fr] gap-y-1">
                                                <span className="font-bold">FECHA:</span>
                                                <span>{moment(formValues?.fechaEmision || new Date()).format('DD/MM/YYYY')}</span>

                                                <span className="font-bold">HORA:</span>
                                                <span>{moment(formValues?.fechaEmision || new Date()).format('h:mm:ss a')}</span>

                                                {formValues?.editadoEn && (<>
                                                    <span className="font-bold">EDITADA:</span>
                                                    <span data-testid="a4-editada">{moment(formValues.editadoEn).format('DD/MM/YYYY h:mm:ss a')}</span>
                                                </>)}

                                                <span className="font-bold">MONEDA:</span>
                                                <span>SOLES</span>

                                                <span className="font-bold">FORMA PAGO:</span>
                                                <span>{paymentConditionLabel}</span>

                                                {lineasMixtas.length > 0 ? (
                                                    <>
                                                        <span className="font-bold">MEDIOS PAGO:</span>
                                                        <span>
                                                            {lineasMixtas.map((sp, idx) => {
                                                                const detail = splitPaymentDetails[idx] || sp;
                                                                return (
                                                                    <span key={idx} className="block">
                                                                        <span className="flex justify-between">
                                                                            <span>{sp.method?.toUpperCase()}:</span>
                                                                            <span>S/ {Number(sp.amount).toFixed(2)}</span>
                                                                        </span>
                                                                        {formatPaymentExtra(detail).map((line) => (
                                                                            <span key={line} className="block text-[10px] text-gray-700">{line}</span>
                                                                        ))}
                                                                    </span>
                                                                );
                                                            })}
                                                        </span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <span className="font-bold">MEDIO PAGO:</span>
                                                        <span>
                                                            {isCreditPayment
                                                                ? (pagoInicialCredito > 0 ? `${pagoInicialMetodo} S/ ${pagoInicialCredito.toFixed(2)}` : 'CRÉDITO S/ 0.00')
                                                                : `${paymentMethodLabel} S/ ${round2(mtoImpVenta).toFixed(2)}`}
                                                            {formatPaymentExtra(singlePaymentDetail).map((line) => (
                                                                <span key={line} className="block text-[10px] text-gray-700">{line}</span>
                                                            ))}
                                                        </span>
                                                    </>
                                                )}

                                                {pagoAnteriorEdicion > 0 && (<>
                                                    <span className="font-bold">PAGO ANTERIOR:</span>
                                                    <span>S/ {pagoAnteriorEdicion.toFixed(2)}</span>
                                                </>)}
                                                {recibidoEdicion > 0 && (<>
                                                    <span className="font-bold">RECIBIDO:</span>
                                                    <span>S/ {recibidoEdicion.toFixed(2)}</span>
                                                </>)}

                                                {(devolucionEdicion > 0 || fc('vuelto').visible) && (<>
                                                    <span className="font-bold">{devolucionEdicion > 0 ? 'DEVOLUCIÓN:' : 'VUELTO:'}</span>
                                                    <span>{monedaSimbolo} {(devolucionEdicion > 0 ? devolucionEdicion : displayVuelto).toFixed(2)}</span>
                                                </>)}

                                                <span className="font-bold">{(saldoContado > 0 || (isCreditPayment && saldoCredito > 0)) && displayPagado > 0 ? 'ADELANTO:' : 'PAGADO:'}</span>
                                                <span>{monedaSimbolo} {displayPagado.toFixed(2)}</span>

                                                {saldoContado > 0 && (<>
                                                    <span className="font-bold">SALDO PENDIENTE:</span>
                                                    <span>{monedaSimbolo} {saldoContado.toFixed(2)}</span>
                                                </>)}

                                                {isCreditPayment && saldoCredito > 0 && (<>
                                                    <span className="font-bold">SALDO PENDIENTE:</span>
                                                    <span>{monedaSimbolo} {saldoCredito.toFixed(2)}</span>
                                                </>)}

                                                <span className="font-bold">VENDEDOR:</span>
                                                <span>{vendedorNombre}</span>
                                            </div>
                                        </div>
                                        )}
                                    </div>
                                    )}

                                    {hasCreditInstallments && (
                                        <div className="mt-2 border p-2 border-gray-300 rounded-md">
                                            <div className="text-xs mb-1">CUOTAS:</div>
                                            <div className="grid grid-cols-2 gap-2">
                                                {cuotasCredito.map((cuota: any, idx: number) => (
                                                    <div key={idx} className="text-[10px] px-1">
                                                        <div className="uppercase">CUOTA {idx + 1}</div>
                                                        <div className="flex justify-between gap-3">
                                                            <span>{moment(cuota.fechaVencimiento).format('DD/MM/YYYY')}</span>
                                                            <span>S/ {Number(cuota.monto).toFixed(2)}</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                                {/* Información de Detracción - ANTES de productos */}
                                {fc('detraccion').visible && formValues?.tipoDetraccion && (
                                    <div className="p-3 mt-3" style={{ fontSize: px('detraccion') }}>
                                        <p className="font-bold mb-2">OPERACIÓN SUJETA A DETRACCIÓN</p>
                                        <div className="grid grid-cols-2 gap-x-8 gap-y-1">
                                            <div className="flex">
                                                <span className="font-bold w-[130px]">Tipo Detracción:</span>
                                                <span>{formValues.tipoDetraccion?.codigo} - {formValues.tipoDetraccion?.descripcion} ({formValues.tipoDetraccion?.porcentaje}%)</span>
                                            </div>
                                            <div className="flex">
                                                <span className="font-bold w-[100px]">Cuenta BN:</span>
                                                <span>{formValues.cuentaBancoNacion || '-'}</span>
                                            </div>
                                            <div className="flex">
                                                <span className="font-bold w-[130px]">Monto Detracción:</span>
                                                <span>S/ {Number(formValues.montoDetraccion || 0).toFixed(2)}</span>
                                            </div>
                                            {formValues.medioPagoDetraccion && (
                                                <div className="flex">
                                                    <span className="font-bold w-[100px]">Medio de Pago:</span>
                                                    <span>{formValues.medioPagoDetraccion?.codigo} - {formValues.medioPagoDetraccion?.descripcion}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                                <div className="w-full mb-3">
                                    <div className="flex bg-gray-300 text-black font-bold border border-gray-400 py-1" style={{ fontSize: px('productos') }}>
                                        <div className="w-[8%] text-center border-r border-gray-400">N°</div>
                                        <div className="w-[10%] text-center border-r border-gray-400">CANT.</div>
                                        <div className="w-[10%] text-center border-r border-gray-400">UNIDAD</div>
                                        {includeProductImages && <div className="w-[10%] text-center border-r border-gray-400">IMAGEN</div>}
                                        <div className="flex-1 text-center border-r border-gray-400 px-2">DESCRIPCIÓN</div>
                                        <div className="w-[9%] text-center border-r border-gray-400">MONEDA</div>
                                        <div className="w-[10%] text-center border-r border-gray-400">{sinIgv ? 'V.UNIT.' : 'P.UNIT.'}</div>
                                        <div className="w-[10%] text-center">{sinIgv ? 'V.VENTA' : 'TOTAL'}</div>
                                    </div>

                                    {productsInvoice?.map((item: any, i: number) => {
                                        const cant = Number(item?.cantidad || 0);
                                        // Precio final (ya con descuento) para el importe de la línea.
                                        const pUnitFinal = Number(item?.mtoPrecioUnitario || item?.precioUnitario || item?.producto?.precioUnitario || 0);
                                        // Precio de lista para la columna P.UNIT: en reimpresión = final + descuento por unidad.
                                        const pUnit = item?.precioUnitario != null
                                            ? Number(item.precioUnitario)
                                            : pUnitFinal + (Number(item?.mtoDescuento || 0) / (cant || 1));
                                        const totalItem = Number(item?.total || (pUnitFinal * cant));

                                        return (
                                            <div key={i} className="flex border-b border-l border-r border-gray-300" style={{ fontSize: px('productos') }}>
                                                <div className="w-[8%] text-center border-r border-gray-300 py-1">{i + 1}</div>
                                                <div className="w-[10%] text-center border-r border-gray-300 py-1">{formatCantidad(cant)}</div>
                                                <div className="w-[10%] text-center border-r border-gray-300 py-1">{item?.unidad?.toUpperCase() || item?.unidadMedida?.toUpperCase() || 'NIU'}</div>
                                                {includeProductImages && (
                                                    <div className="w-[10%] flex justify-center items-center border-r border-gray-300 py-1">
                                                        {item.imagenUrl ? <img src={item.imagenUrl} className="w-8 h-8 object-cover" alt="" /> : '-'}
                                                    </div>
                                                )}
                                                <div className="flex-1 text-left border-r border-gray-300 px-2 py-1">
                                                    <div style={descripcionParaImpresion(item?.descripcion, item?.atributosTecnicos).includes('\n') ? { whiteSpace: 'pre-line', lineHeight: 1.7 } : undefined}>{descripcionParaImpresion(item?.descripcion, item?.atributosTecnicos).toUpperCase()}</div>
                                                    {detalleLineas(item).map((l, idx) => (
                                                        <div key={`da-${idx}`} className="font-normal" style={{ lineHeight: 1.35 }}>{l}</div>
                                                    ))}
                                                    {item?.lotes && item.lotes.length > 0 && (
                                                        <div className="flex flex-col mt-0.5">
                                                            {item.lotes.map((l: any, idx: number) => (
                                                                <span key={idx} className="text-[9px] text-gray-500">Lote: {l.lote} | Venc: {moment(l.fechaVencimiento).format('DD/MM/YYYY')}</span>
                                                            ))}
                                                        </div>
                                                    )}
                                                    {/* Lote directo desde DetalleComprobante (farmacia POS) */}
                                                    {!item?.lotes?.length && item?.lote && (
                                                        <div className="text-[9px] text-gray-500 mt-0.5">
                                                            Lote: {item.lote.lote}{item.lote.fechaVencimiento ? ` | Venc: ${moment(item.lote.fechaVencimiento).format('DD/MM/YYYY')}` : ''}
                                                        </div>
                                                    )}
                                                    {/* Datos de receta médica */}
                                                    {item?.numeroReceta && (
                                                        <div className="text-[9px] text-gray-500 mt-0.5">
                                                            Receta: {item.numeroReceta}
                                                            {item.medicoNombre ? ` — Dr. ${item.medicoNombre}` : ''}
                                                            {item.dniPaciente ? ` — Pac. DNI: ${item.dniPaciente}` : ''}
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="w-[9%] text-center border-r border-gray-300 py-1">S/</div>
                                                <div className="w-[10%] text-right border-r border-gray-300 px-1 py-1">{(pUnit * fValor(item)).toFixed(2)}</div>
                                                <div className="w-[10%] text-right px-1 py-1">{(totalItem * fValor(item)).toFixed(2)}</div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {fc('sonTexto').visible && (
                                <div className={`border border-black rounded-lg p-2 mb-2 font-bold bg-gray-50 ${fc('sonIzquierda').visible ? 'text-left' : 'text-center'}`} style={{ fontSize: px('sonTexto') }}>
                                    SON: {totalInWords || ''}
                                </div>
                                )}

                                <div className="border border-black rounded-lg p-3 relative mb-10">
                                    <div className="flex justify-between items-start gap-4">
                                        <div className="w-2/3 pr-2">
                                            {formValues?.ordenCompraCliente && (
                                            <div className="font-bold mb-1" style={{ fontSize: px('observaciones') }}>N° ORDEN DE COMPRA: {String(formValues.ordenCompraCliente).toUpperCase()}</div>
                                            )}
                                            {fc('observaciones').visible && (<>
                                            <div className="font-bold mb-1" style={{ fontSize: px('observaciones') }}>OBSERVACIONES:</div>
                                            <div style={{ fontSize: px('observaciones') }}>{observation?.toUpperCase() || ''}</div>
                                            </>)}
                                            <div className="text-xs mt-2">
                                                Representación impresa del Comprobante de Pago Electrónico.
                                                <br />
                                                Autorizado mediante Resolución de Intendencia N° 080-005-000153/SUNAT.
                                                <br />
                                                Emite a través de APISPERU - Proveedor Autorizado por SUNAT.
                                            </div>
                                        </div>

                                        <div className="w-1/3 text-right space-y-0.5">
                                            {isDocumentoFiscal && (
                                                <>
                                                    {fc('opGravadas').visible && <div className="flex justify-between" style={{ fontSize: px('opGravadas') }}><span className="font-bold">OP. GRAVADAS:</span><span>S/ {round2(mtoOperGravadas).toFixed(2)}</span></div>}
                                                    {fc('opExoneradas').visible && <div className="flex justify-between" style={{ fontSize: px('opExoneradas') }}><span className="font-bold">OP. EXONERADAS:</span><span>S/ {round2(mtoOperExoneradas).toFixed(2)}</span></div>}
                                                    {fc('opInafectas').visible && <div className="flex justify-between" style={{ fontSize: px('opInafectas') }}><span className="font-bold">OP. INAFECTAS:</span><span>S/ {round2(mtoOperInafectas).toFixed(2)}</span></div>}
                                                    {fc('opGratuitas').visible && <div className="flex justify-between" style={{ fontSize: px('opGratuitas') }}><span className="font-bold">OP. GRATUITAS:</span><span>S/ {round2(mtoOperGratuitas).toFixed(2)}</span></div>}
                                                    {fc('icbper').visible && <div className="flex justify-between" style={{ fontSize: px('icbper') }}><span className="font-bold">ICBPER:</span><span>S/ {round2(mtoIcbper).toFixed(2)}</span></div>}
                                                    {fc('subTotal').visible && <div className="flex justify-between" style={{ fontSize: px('subTotal') }}><span className="font-bold">SUB TOTAL:</span><span>S/ {round2(mtoOperGravadas + mtoOperExoneradas + mtoOperInafectas).toFixed(2)}</span></div>}
                                                    {fc('descuentos').visible && <div className="flex justify-between" style={{ fontSize: px('descuentos') }}><span>DESCUENTOS TOTAL:</span><span>S/ {round2(totalDescuentos).toFixed(2)}</span></div>}
                                                    {fc('igv').visible && <div className="flex justify-between" style={{ fontSize: px('igv') }}><span className="font-bold">IGV 18%:</span><span>S/ {round2(mtoIgv).toFixed(2)}</span></div>}
                                                </>
                                            )}
                                            {!isDocumentoFiscal && totalDescuentos > 0 && (
                                                <div className="flex justify-between">
                                                    <span>DESCUENTO:</span>
                                                    <span>- S/ {round2(totalDescuentos).toFixed(2)}</span>
                                                </div>
                                            )}
                                            {fc('montoTotal').visible && (
                                            <div className="flex justify-between items-center font-bold border-t border-black pt-1 mt-1" style={{ fontSize: px('montoTotal') }}>
                                                <span>MONTO TOTAL:</span>
                                                <span>S/ {round2(mtoImpVenta).toFixed(2)}</span>
                                            </div>
                                            )}
                                            {shouldShowRetention && (
                                                <>
                                                    <div className="flex justify-between"><span className="font-bold">RETENCIÓN (3%):</span><span>S/ {displayRetencionMonto.toFixed(2)}</span></div>
                                                    <div className="flex justify-between font-bold"><span>IMPORTE NETO:</span><span>S/ {Number(mtoImpVenta - displayRetencionMonto).toFixed(2)}</span></div>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* QR de pago (Yape / Plin) — oculto por defecto, se activa desde el formato */}
                                    {fc('qrPagos').visible && (() => {
                                        const emp = company?.empresa as any;
                                        const qrs = [
                                            { label: 'Yape', url: emp?.yapeQrUrl, numero: emp?.yapeNumero },
                                            { label: 'Plin', url: emp?.plinQrUrl, numero: emp?.plinNumero },
                                        ].filter((q) => q.url);
                                        if (qrs.length === 0) return null;
                                        const qrSize = fc('qrPagos').size;
                                        return (
                                            <div className="flex justify-end gap-6 mt-3">
                                                {qrs.map((q, i) => (
                                                    <div key={i} className="flex flex-col items-center">
                                                        <div className="font-bold text-[11px] mb-1">{q.label}</div>
                                                        <img src={q.url} alt={`QR ${q.label}`} style={{ width: qrSize, height: qrSize, objectFit: 'contain' }} className="border border-gray-300" />
                                                        {q.numero && <div className="text-[10px] mt-1">{q.numero}</div>}
                                                    </div>
                                                ))}
                                            </div>
                                        );
                                    })()}
                                </div>

                                {/* Cuentas bancarias — misma tabla compacta que la cotización */}
                                {fc('cuentas').visible && (() => {
                                    const emp = company?.empresa as any;
                                    const nuevas = (Array.isArray(emp?.cuentasBancarias) ? emp.cuentasBancarias : [])
                                        .filter((c: any) => c.mostrarEnCotizacion !== false);
                                    const cuentas = nuevas.length > 0
                                        ? nuevas.map((c: any) => ({
                                            banco: (c.banco || '').toUpperCase(),
                                            moneda: c.moneda === 'USD' ? 'DÓLARES' : 'SOLES',
                                            numeroCuenta: c.numeroCuenta || '',
                                            cci: c.cci || '',
                                        }))
                                        : (emp?.bancoNombre
                                            ? [{ banco: String(emp.bancoNombre).toUpperCase(), moneda: emp?.monedaCuenta || 'SOLES', numeroCuenta: emp?.numeroCuenta || '', cci: emp?.cci || '' }]
                                            : []);
                                    if (cuentas.length === 0) return null;
                                    return (
                                        <table className="w-full -mt-6 mb-4 border-collapse" style={{ fontSize: px('cuentas') }}>
                                            <thead>
                                                <tr>
                                                    <th className="border border-black px-2 py-0.5 text-center bg-gray-100">BANCO</th>
                                                    <th className="border border-black px-2 py-0.5 text-center bg-gray-100">MONEDA</th>
                                                    <th className="border border-black px-2 py-0.5 text-center bg-gray-100">CUENTA</th>
                                                    <th className="border border-black px-2 py-0.5 text-center bg-gray-100">CCI</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {cuentas.map((c: any, i: number) => (
                                                    <tr key={i}>
                                                        <td className="border border-black px-2 py-0.5 text-center font-bold">{c.banco}</td>
                                                        <td className="border border-black px-2 py-0.5 text-center">{c.moneda}</td>
                                                        <td className="border border-black px-2 py-0.5 text-center">{c.numeroCuenta}</td>
                                                        <td className="border border-black px-2 py-0.5 text-center">{c.cci}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    );
                                })()}

                                {qrSunat && (
                                    <div className="mt-6 text-center">
                                        <img src={qrSunat} alt="QR SUNAT" className="mx-auto" style={{ width: 110, height: 110 }} />
                                        <p className="text-[9px] text-gray-500 mt-1">Escanea para ver tu comprobante en línea</p>
                                    </div>
                                )}

                                <div className="mt-8 text-center text-[10px]">
                                    {fc('gracias').visible && (<>
                                    <div className="font-bold mb-1" style={{ fontSize: px('gracias') }}>
                                        GRACIAS POR ELEGIR {company?.empresa?.nombreComercial?.toUpperCase() || company?.empresa?.razonSocial?.toUpperCase()} PARA CUBRIR SUS REQUERIMIENTOS
                                    </div>
                                    <div className="font-bold mb-8" style={{ fontSize: px('gracias') }}>VUELVA PRONTO</div>
                                    </>)}

                                    <div className="flex justify-between items-end border-t border-gray-400 pt-1">
                                        <div className="text-left text-[10px] text-gray-500 font-mono">
                                            {mostrarUsuarioPdf && <>USUARIO: {formValues?.vendedor || 'ADMIN'} {moment().format('DD/MM/YYYY HH:mm')}</>}
                                        </div>

                                        {mostrarMarcaSistema && (
                                        <div className="text-right text-[10px] text-gray-500">
                                            {(() => {
                                                const reseller = company?.empresa?.reseller;
                                                const brandName = reseller?.whiteLabelNombre || BRAND.name;
                                                const brandWebsite = reseller?.whiteLabelWebsite || BRAND.website;
                                                return (
                                                    <>
                                                        <div className="font-bold italic">{brandName} ™</div>
                                                        {fc('marcaWeb').visible && <div>Comprobante emitido a través de {brandWebsite}</div>}
                                                    </>
                                                );
                                            })()}
                                        </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div >
    );
};

export default ComprobantePrintPage;
