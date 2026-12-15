import React, { useState, useEffect, useRef } from "react";
import { lineaXmlSinIgv } from '@/features/admin/compras/utils/igvLinea';
import { BarcodeScannerInput } from "@/components/BarcodeScannerInput";
import Modal from "@/components/Modal";
import Button from "@/components/Button";
import InputPro from "@/components/InputPro";
import Select from "@/components/Select";
import { Icon } from "@iconify/react/dist/iconify.js";
import useAlertStore from "@/zustand/alert";
import { useAuthStore } from "@/zustand/auth";
import { useSedesStore } from "@/zustand/sedes";
import { useComprasStore } from "@/zustand/compras";
import { useCuentasBancariasStore } from "@/zustand/cuentasBancarias";
import { useClientsStore } from "@/zustand/clients";
import { useProductsStore } from "@/zustand/products";
import { get } from "@/utils/fetch";
import moment from "moment";
import { Calendar } from "@/components/Date";
import apiClient from "@/utils/apiClient";
import ModalConfirm from "@/components/ModalConfirm";
import { usaLotesFarmaciaRubro } from "@/utils/rubro-features";
import { hasPlanFeature } from "@/utils/permissions";
import { tipoCambioService } from "@/services/tipoCambio.service";
import { errorDePagoMixto, montoDelResto, pagosParaEnviar, parteVacia, type ParteDePago } from "@/features/admin/compras/utils/pagoMixto";

const METODOS_PAGO_COMPRA = [
    { id: 'EFECTIVO', value: 'Efectivo' },
    { id: 'TRANSFERENCIA', value: 'Transferencia' },
    { id: 'YAPE', value: 'Yape / Plin' },
    { id: 'TARJETA', value: 'Tarjeta' },
];
const nombreMetodo = (id: string) => METODOS_PAGO_COMPRA.find((m) => m.id === String(id).toUpperCase())?.value || id;

const PROV_DOC_TYPES = [
    { key: 'RUC', label: 'RUC', digits: 11 },
    { key: 'DNI', label: 'DNI', digits: 8 },
    { key: 'CE',  label: 'C.E.', digits: null },
];

interface ModalNuevaCompraProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess?: () => void;
    // Si viene una compra (con id), el modal opera en modo EDICIÓN.
    compra?: any;
}

/**
 * Afectación IGV del producto (Catálogo 07): solo los códigos 10-17 son
 * gravados; exonerados (20), inafectos (30) y exportación (40) se compran sin
 * IGV (medicinas de farmacia, agro…). Sin dato → gravado.
 */
const esGravadoAfectacion = (tipoAfectacionIGV: unknown) => {
    const cod = String(tipoAfectacionIGV ?? '10').trim();
    return cod === '' || cod.startsWith('1');
};
/** Una línea es gravada salvo que se haya marcado `_gravado: false` al elegir el producto. */
const esGravadoItem = (item: any) => item?._gravado !== false;
/**
 * ¿Se puede marcar la línea "Sin IGV" a mano? Sí en las escritas a mano y en
 * productos gravados (taxi, combustible o gastos de personas naturales que no
 * cobran IGV: el comprobante sale con IGV 0). Un producto exonerado/inafecto
 * ya va sin IGV y no se puede gravar desde aquí: manda su afectación.
 */
const puedeMarcarSinIgv = (item: any, productos: any[]) => {
    const id = Number(item?.productoId || 0);
    if (!id) return true;
    const prod = productos.find((p: any) => Number(p.id) === id);
    return esGravadoAfectacion(prod?.tipoAfectacionIGV ?? '10');
};

const ModalNuevaCompra = ({ isOpen, onClose, onSuccess, compra }: ModalNuevaCompraProps) => {
    const isEdit = !!compra?.id;
    const { crearCompra, editarCompra } = useComprasStore();
    const { cuentas, listar: listarCuentas } = useCuentasBancariasStore();
    const { getAllClients, clients, resetClients, getClientFromDoc } = useClientsStore();
    const { getAllProducts, products, resetProducts } = useProductsStore();
    const { alert } = useAlertStore();
    const { auth, sedeActiva } = useAuthStore();
    // Distribución por sede: lista de sedes de la empresa; la cabecera de la
    // compra entra a la sede activa de la sesión (vendify no tiene selector).
    const { sedes, listarSedes } = useSedesStore();
    const sedeDestinoId: number = Number(sedeActiva?.id || 0);
    useEffect(() => { if (isOpen) listarSedes(); }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps
    const rubroNombre = (auth as any)?.empresa?.rubro?.nombre;
    const esRubroFarmaceutico = usaLotesFarmaciaRubro(rubroNombre);
    const tieneGestionLotes = hasPlanFeature(auth as any, 'tieneGestionLotes') || esRubroFarmaceutico;

    // Data states
    const [supplierOptions, setSupplierOptions] = useState<any[]>([]);
    const [productOptions, setProductOptions] = useState<any[]>([]);

    // Form states
    const [header, setHeader] = useState({
        serie: 'F001',
        tipoDoc: 'FACTURA',
        numero: '',
        fechaEmision: moment().format('YYYY-MM-DD'),
        fechaVencimiento: moment().format('YYYY-MM-DD'),
        moneda: 'PEN',
        tipoCambio: 1.0,
        proveedorId: 0,
        observaciones: ''
    });
    // Compra en dólares: el TC se sugiere desde SUNAT (TC venta de la fecha de
    // emisión) y el usuario puede corregirlo con el que figura en la factura.
    // Los montos del documento quedan en US$; al kardex el costo entra en soles.
    const esUSD = header.moneda === 'USD';
    const simbolo = esUSD ? '$' : 'S/';
    const [tcInfo, setTcInfo] = useState<{ fecha: string; venta: number } | null>(null);
    const [tcCargando, setTcCargando] = useState(false);
    const [tcManual, setTcManual] = useState(false);
    // true mientras el TC mostrado es el que se guardó con la compra (edición).
    const [tcGuardado, setTcGuardado] = useState(false);
    useEffect(() => {
        if (!esUSD || tcManual) return;
        let vivo = true;
        setTcCargando(true);
        tipoCambioService.consultar(header.fechaEmision || undefined)
            .then((tc) => {
                if (!vivo || !tc?.venta) return;
                setTcInfo({ fecha: tc.fecha, venta: tc.venta });
                setHeader((h) => ({ ...h, tipoCambio: tc.venta }));
            })
            .catch(() => { if (vivo) setTcInfo(null); })
            .finally(() => { if (vivo) setTcCargando(false); });
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [esUSD, header.fechaEmision, tcManual]);

    const [payment, setPayment] = useState({
        condicionPago: 'CONTADO',
        montoPagadoInicial: 0,
        metodoPagoInicial: 'EFECTIVO',
        cuentaBancariaId: 0,
        numeroOperacion: ''
    });

    // Pago mixto al contado: la primera parte es "el resto" (ver utils/pagoMixto).
    const [pagoMixto, setPagoMixto] = useState(false);
    const [partes, setPartes] = useState<ParteDePago[]>([]);
    // Pagos de una compra ya guardada: si fueron varios, al editar se muestran
    // en vez del selector de un solo método.
    const [pagosExistentes, setPagosExistentes] = useState<any[]>([]);
    const [cuotas, setCuotas] = useState<any[]>([]);

    // Item entry state
    const itemVacio = {
        productoId: 0,
        descripcion: '',
        cantidad: 1,
        precioUnitario: 0,
        lote: '',
        fechaVencimiento: ''
    };
    const [currentItem, setCurrentItem] = useState(itemVacio);

    const [items, setItems] = useState<any[]>([]);
    // Distribución por sede: índice de la línea cuyo panel "Distribuir" está
    // abierto y las cantidades por sede que se están repartiendo.
    const [distribuyendoIdx, setDistribuyendoIdx] = useState<number | null>(null);
    const [distribucion, setDistribucion] = useState<Record<number, number | ''>>({});
    // true = los precios ingresados YA incluyen IGV (ej: ticket de caja, proveedor informal)
    // false = los precios son NETOS sin IGV (default: factura formal de proveedor)
    const [incluyeIgv, setIncluyeIgv] = useState(false);
    // Reset key para limpiar el Select de producto al agregar un ítem
    const [productSelectKey, setProductSelectKey] = useState(0);

    const [barcodeInput, setBarcodeInput] = useState('');
    const [barcodeLoading, setBarcodeLoading] = useState(false);
    const barcodeRef = useRef<HTMLInputElement>(null);

    // Compra por PAQUETE (código de caja escaneado, ej. caja x20): el bodeguero
    // habla en cajas y en el precio final **CON IGV** (como lo ve en la boleta
    // del proveedor: "el six-pack me costó 36"). El sistema convierte a
    // unidades y, si la compra está en modo "precios sin IGV" (default), le
    // quita el IGV internamente. El stock y el kardex siempre van en unidades.
    //
    // Flujo "caja de supermercado": cada escaneo AGREGA/ACUMULA la línea
    // directo en la tabla (sin presionar Agregar). El bloque morado queda como
    // editor en vivo de la línea escaneada (pkgLineId → items[i]._scanKey).
    const [pkg, setPkg] = useState<{ unidades: number; nombre: string; esGravado: boolean } | null>(null);
    const [pkgCajas, setPkgCajas] = useState('1');
    const [pkgCosto, setPkgCosto] = useState('');
    const [pkgLineKey, setPkgLineKey] = useState<string | null>(null);

    // Costo unitario para la línea a partir del costo del paquete CON IGV,
    // según el modo de la compra (con/sin IGV).
    const costoUnitDesdePaquete = (costoCajaConIgv: number, unidades: number, esGravado: boolean) => {
        const costoCajaLinea = incluyeIgv || !esGravado
            ? costoCajaConIgv
            : costoCajaConIgv / 1.18;
        return unidades > 0 ? Number((costoCajaLinea / unidades).toFixed(4)) : 0;
    };

    const etiquetaPaquete = (base: string, cajas: number, unidades: number) =>
        unidades > 1 ? `${base} (${cajas} paq. x${unidades})` : base;

    // Editor en vivo: cambios en el bloque morado actualizan la línea ya agregada.
    const aplicarPaquete = (cajasStr: string, costoStr: string, unidades: number, esGravado: boolean) => {
        if (!pkgLineKey) return;
        const cajas = Math.max(0, Number(cajasStr) || 0);
        const costoCajaConIgv = Math.max(0, Number(costoStr) || 0);
        const precioUnitario = costoUnitDesdePaquete(costoCajaConIgv, unidades, esGravado);
        setItems(prev => prev.map((it: any) => {
            if (it._scanKey !== pkgLineKey) return it;
            const cantidad = cajas * unidades;
            return {
                ...it,
                cantidad,
                precioUnitario,
                descripcion: etiquetaPaquete(it._descripcionBase ?? it.descripcion, cajas, unidades),
                _pkgCajas: cajas,
                subtotal: cantidad * precioUnitario,
            };
        }));
    };

    // El checkbox dice cómo leer los costos que el empresario TECLEÓ: marcar
    // "incluyen IGV" después de escribir 9.60 (lo que dice la factura) debe
    // dejar 9.60 y bajar el total a 192, no subir la línea a 11.328 (reclamo
    // minimarket 31-10). Solo se convierten las líneas que salieron del bloque
    // de paquete, cuyo costo de caja se ingresó siempre CON IGV.
    const prevIncluyeIgv = useRef(incluyeIgv);
    useEffect(() => {
        if (prevIncluyeIgv.current === incluyeIgv) return;
        prevIncluyeIgv.current = incluyeIgv;
        const factor = incluyeIgv ? 1.18 : 1 / 1.18;
        setItems(prev => prev.map((it: any) => {
            if (it._pkgCajas == null) return it;
            // Exonerado/inafecto: su precio no lleva IGV, no se convierte.
            if (!esGravadoItem(it)) return it;
            const raw = Number(it.precioUnitario || 0) * factor;
            // Snap a 2 decimales cuando el residuo es solo ruido de precisión
            // (ej. 5.999946 → 6.00); si la fracción es real (5.0847) se conservan
            // los 4 decimales para que el total siga cuadrando exacto.
            const r2 = Number(raw.toFixed(2));
            const precioUnitario = Math.abs(raw - r2) < 0.001 ? r2 : Number(raw.toFixed(4));
            return { ...it, precioUnitario, subtotal: (Number(it.cantidad) || 0) * precioUnitario };
        }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [incluyeIgv]);

    // Estado panel "Nuevo Proveedor" inline
    const [showNuevoProveedor, setShowNuevoProveedor] = useState(false);
    const [nuevoProvForm, setNuevoProvForm] = useState({ tipoDoc: 'RUC', nroDoc: '', nombre: '', direccion: '', email: '', telefono: '' });
    const [nuevoProvErrors, setNuevoProvErrors] = useState<Record<string, string>>({});
    const [savingProveedor, setSavingProveedor] = useState(false);
    const [lookingUpDoc, setLookingUpDoc] = useState(false);

    // XML import
    const xmlInputRef = useRef<HTMLInputElement>(null);
    const [isParsingXml, setIsParsingXml] = useState(false);
    // Foto IA (lee una foto de la factura/boleta con IA y pre-llena la compra)
    const fotoInputRef = useRef<HTMLInputElement>(null);
    // Input aparte para "Adjuntar foto" (evidencia): sube la imagen sin leerla
    // con IA ni sobrescribir los datos de la compra.
    const fotoEvidenciaInputRef = useRef<HTMLInputElement>(null);
    const [isParsingFoto, setIsParsingFoto] = useState(false);
    const [isUploadingFoto, setIsUploadingFoto] = useState(false);
    // URL en S3 de la foto de la factura/boleta leída por IA. Se guarda con la
    // compra y se muestra como evidencia en el detalle.
    const [fotoUrl, setFotoUrl] = useState<string | null>(null);
    // Compra de consumo propio (gasolina, útiles, comida, servicios): no es
    // inventario y entra al Análisis Financiero como gasto del mes, neto de IGV.
    // null = automático (true cuando ninguna línea es un producto del catálogo).
    const [esGasto, setEsGasto] = useState<boolean | null>(null);
    // Factura que la empresa no pagó: se registra solo por su crédito de IGV
    // (KREZKA, 02-11). Solo en compras sin productos del catálogo.
    const [soloCreditoIgv, setSoloCreditoIgv] = useState(false);
    const [supplierDisplay, setSupplierDisplay] = useState('');
    const [xmlBanner, setXmlBanner] = useState<{ matched: number; total: number; proveedor: boolean } | null>(null);
    const [xmlSupplierInfo, setXmlSupplierInfo] = useState<{ ruc: string; nombre: string } | null>(null);
    const [linkingRowIndex, setLinkingRowIndex] = useState<number | null>(null);
    const [linkProductIdByRow, setLinkProductIdByRow] = useState<Record<number, number>>({});
    const [showConfirmUnlinked, setShowConfirmUnlinked] = useState(false);

    // Reset form when modal opens
    useEffect(() => {
        if (isOpen) {
            resetClients();
            resetProducts();
            setHeader({
                serie: 'F001',
                tipoDoc: 'FACTURA',
                numero: '',
                fechaEmision: moment().format('YYYY-MM-DD'),
                fechaVencimiento: moment().format('YYYY-MM-DD'),
                moneda: 'PEN',
                tipoCambio: 1.0,
                proveedorId: 0,
                observaciones: ''
            });
            setTcManual(false);
            setTcGuardado(false);
            setTcInfo(null);
            setPayment({
                condicionPago: 'CONTADO',
                montoPagadoInicial: 0,
                metodoPagoInicial: 'EFECTIVO',
                cuentaBancariaId: 0,
                numeroOperacion: ''
            });
            setPagoMixto(false);
            setPartes([]);
            setPagosExistentes([]);
            listarCuentas();
            setItems([]);
            // También lo que quedó a medio cargar y la clasificación de la compra
            // anterior: el producto se veía en blanco pero "Agregar" lo agregaba.
            setCurrentItem(itemVacio);
            setPkg(null);
            setPkgCajas('1');
            setPkgCosto('');
            setPkgLineKey(null);
            setDistribuyendoIdx(null);
            setDistribucion({});
            setEsGasto(null);
            setIncluyeIgv(false);
            setCuotas([]);
            setBarcodeInput('');
            setSupplierDisplay('');
            setFotoUrl(null);
            setXmlBanner(null);
            setXmlSupplierInfo(null);
            setLinkingRowIndex(null);
            setLinkProductIdByRow({});
            setShowConfirmUnlinked(false);
            setShowNuevoProveedor(false);
            setNuevoProvForm({ tipoDoc: 'RUC', nroDoc: '', nombre: '', direccion: '', email: '', telefono: '' });
            setNuevoProvErrors({});
            setProductSelectKey(k => k + 1);
        }
    }, [isOpen]);

    // Modo EDICIÓN: precargar la compra existente. Corre DESPUÉS del reset de
    // arriba (mismo trigger isOpen), por lo que sobreescribe los valores en blanco.
    useEffect(() => {
        if (!isOpen || !compra?.id) return;
        let cancelled = false;
        (async () => {
            try {
                const resp: any = await get(`compras/${compra.id}`);
                const d = resp?.data;
                if (!d || cancelled) return;
                setHeader({
                    serie: d.serie || 'F001',
                    tipoDoc: d.tipoDoc || 'FACTURA',
                    numero: d.numero || '',
                    fechaEmision: d.fechaEmision ? moment(d.fechaEmision).format('YYYY-MM-DD') : moment().format('YYYY-MM-DD'),
                    fechaVencimiento: d.fechaVencimiento ? moment(d.fechaVencimiento).format('YYYY-MM-DD') : (d.fechaEmision ? moment(d.fechaEmision).format('YYYY-MM-DD') : moment().format('YYYY-MM-DD')),
                    moneda: d.moneda || 'PEN',
                    tipoCambio: Number(d.tipoCambio || 1) || 1,
                    proveedorId: Number(d.proveedorId || 0),
                    observaciones: d.observaciones || '',
                });
                // Al editar se respeta el TC con el que se registró la compra
                // (no se pisa con el de SUNAT): es el TC histórico del documento.
                setTcManual(String(d.moneda || 'PEN') === 'USD');
                setTcGuardado(String(d.moneda || 'PEN') === 'USD');
                const provLabel = `${d.proveedor?.nroDoc || ''} - ${d.proveedor?.nombre || ''}`.trim();
                if (d.proveedorId) {
                    setSupplierOptions([{ id: Number(d.proveedorId), value: provLabel }]);
                    setSupplierDisplay(provLabel);
                }
                setFotoUrl(d.fotoUrl || null);
                setEsGasto(typeof d.esGasto === 'boolean' ? d.esGasto : null);
                setSoloCreditoIgv(d.soloCreditoIgv === true);
                // Restaurar condición de pago: si la compra tiene cuotas guardadas es
                // a CRÉDITO; de lo contrario, CONTADO. El método de pago se toma del
                // primer pago registrado, si existe.
                let cuotasGuardadas: any[] = [];
                if (d.cuotas) {
                    try {
                        cuotasGuardadas = Array.isArray(d.cuotas) ? d.cuotas : JSON.parse(d.cuotas);
                    } catch { cuotasGuardadas = []; }
                }
                const esCredito = Array.isArray(cuotasGuardadas) && cuotasGuardadas.length > 0;
                const primerPago = Array.isArray(d.pagos) && d.pagos.length > 0 ? d.pagos[0] : null;
                setPagosExistentes(Array.isArray(d.pagos) ? d.pagos : []);
                setPayment((p) => ({
                    ...p,
                    condicionPago: esCredito ? 'CREDITO' : 'CONTADO',
                    metodoPagoInicial: primerPago?.metodoPago || p.metodoPagoInicial,
                    numeroOperacion: primerPago?.referencia || '',
                    cuentaBancariaId: Number(primerPago?.cuentaBancariaId || 0),
                }));
                setCuotas(esCredito ? cuotasGuardadas.map((c: any) => ({
                    monto: Number(c.monto || 0),
                    fechaVencimiento: c.fechaVencimiento ? moment(c.fechaVencimiento).format('YYYY-MM-DD') : moment().add(30, 'days').format('YYYY-MM-DD'),
                })) : []);
                // El precioUnitario se guarda NETO (sin IGV). Para mostrar los
                // números tal como se teclearon: si TODOS los netos × 1.18 caen
                // en montos exactos de 2 decimales (la compra se ingresó CON
                // IGV, ej. 5.0847 → 6.00), se restaura ese modo; si no, se
                // carga en neto con 4 decimales para no perder centavos
                // (antes se redondeaba a 2 y el total salía 359.66 en vez de 360).
                const dets = (d.detalles || []);
                const conv = dets.map((det: any) => {
                    const neto = Number(det.precioUnitario) || 0;
                    // Exonerado/inafecto: la línea va sin IGV; su precio se
                    // muestra tal cual y no decide el modo con/sin IGV. Manda la
                    // afectación actual del producto (así una compra antigua
                    // grabada con IGV sobre un exonerado se corrige al guardar).
                    // Y una línea de producto gravado que se guardó SIN IGV
                    // (orden pactada sin IGV con el proveedor) sigue sin IGV:
                    // si no, reabrirla le sumaba 18% al total ya cerrado.
                    const seGuardoConIgv = Number(det.igv) > 0 || Number(det.subtotal) === 0;
                    const gravado = det.producto
                        ? esGravadoAfectacion(det.producto.tipoAfectacionIGV) && seGuardoConIgv
                        : seGuardoConIgv;
                    const conIgv = neto * 1.18;
                    const r2 = Math.round(conIgv * 100) / 100;
                    return { neto, gravado, conIgvLimpio: Math.abs(conIgv - r2) < 0.001 ? r2 : null };
                });
                const netoEsLimpio = (n: number) => Math.abs(n - Math.round(n * 100) / 100) < 0.0005;
                const gravadas = conv.filter((c: any) => c.gravado);
                const restaurarConIgv = gravadas.length > 0
                    && gravadas.every((c: any) => c.conIgvLimpio != null)
                    && gravadas.some((c: any) => !netoEsLimpio(c.neto));
                setIncluyeIgv(restaurarConIgv);
                prevIncluyeIgv.current = restaurarConIgv;
                setItems(dets.map((det: any, i: number) => ({
                    productoId: Number(det.productoId || 0),
                    descripcion: det.descripcion || det.producto?.descripcion || '',
                    cantidad: Number(det.cantidad || 0),
                    _gravado: conv[i].gravado,
                    precioUnitario: restaurarConIgv && conv[i].gravado
                        ? conv[i].conIgvLimpio!
                        : Math.round(conv[i].neto * 10000) / 10000,
                    lote: det.lote || '',
                    fechaVencimiento: det.fechaVencimiento ? moment(det.fechaVencimiento).format('YYYY-MM-DD') : '',
                    // Distribución por sede: la línea recuerda a qué sede entró.
                    sedeId: det.sedeId ? Number(det.sedeId) : undefined,
                    numerosSerie: Array.isArray(det.seriesGarantias) ? det.seriesGarantias.map((s: any) => s.numeroSerie) : undefined,
                    garantiaMeses: Array.isArray(det.seriesGarantias) && det.seriesGarantias[0]?.garantiaMeses != null ? Number(det.seriesGarantias[0].garantiaMeses) : undefined,
                })));
            } catch {
                if (!cancelled) alert('No se pudo cargar la compra para editar.', 'error');
            }
        })();
        return () => { cancelled = true; };
    }, [isOpen, compra?.id]); // eslint-disable-line react-hooks/exhaustive-deps

    // Auto-focus barcode input when modal opens
    useEffect(() => {
        if (isOpen) {
            setTimeout(() => barcodeRef.current?.focus(), 150);
        }
    }, [isOpen]);

    // Al pagar por Transferencia, autoseleccionar la primera cuenta bancaria activa.
    useEffect(() => {
        if (payment.metodoPagoInicial === 'TRANSFERENCIA' && !payment.cuentaBancariaId) {
            const activas = (cuentas || []).filter((c) => c.activo);
            if (activas.length > 0) setPayment((p) => ({ ...p, cuentaBancariaId: activas[0].id }));
        }
    }, [payment.metodoPagoInicial, cuentas]);

    // Update options when store changes
    useEffect(() => {
        setSupplierOptions((clients || []).map(c => ({ id: c.id, value: `${c.nroDoc} - ${c.nombre}` })));
    }, [clients]);

    // Etiqueta talla/color de una variante: {Color:"Rojo",Talla:"M"} -> "Rojo / M"
    const etiquetaAtributos = (v: any): string =>
        v?.valoresAtributos && typeof v.valoresAtributos === 'object'
            ? Object.values(v.valoresAtributos).filter(Boolean).join(' / ')
            : '';

    useEffect(() => {
        // Los productos con variantes (talla/color) se expanden: una opción por variante,
        // así la compra ingresa el stock a la variante correcta.
        setProductOptions((products || []).flatMap((p: any) => {
            const variantes = Array.isArray(p?.variantes)
                ? p.variantes.filter((v: any) => String(v?.estado || 'ACTIVO').toUpperCase() === 'ACTIVO')
                : [];
            if (variantes.length > 0) {
                return variantes.map((v: any) => {
                    const label = etiquetaAtributos(v);
                    return {
                        id: v.id,
                        value: `${v.codigo} - ${p.descripcion}${label ? ' (' + label + ')' : ''} (Stock: ${v.stock ?? 0})`,
                        data: { ...v, descripcion: `${p.descripcion}${label ? ' - ' + label : ''}` },
                    };
                });
            }
            return [{ id: p.id, value: `${p.codigo} - ${p.descripcion} (Stock: ${p.stock})`, data: p }];
        }));
    }, [products]);

    // Handlers
    const handleSupplierSearch = (query: string, cb: () => void) => {
        getAllClients({ search: query, persona: 'PROVEEDOR', limit: 20 }, cb);
    };

    const handleProductSearch = (query: string, cb: () => void) => {
        // El stock mostrado debe ser el de la sede activa (no el global sumado de
        // todas las sedes). Si no hay sede, el backend cae al global.
        getAllProducts({ search: query, limit: 20, sedeId: sedeActiva?.id || undefined }, cb);
    };

    const onSupplierChange = (id: any) => {
        setHeader(h => ({ ...h, proveedorId: Number(id) }));
        setSupplierDisplay('');
    };

    const onProductChange = (id: any, value: string) => {
        const nid = Number(id);
        let prod: any = products.find(p => p.id === nid);
        let descripcion = prod?.descripcion;
        let costo = prod?.costoUnitario;
        // Afectación IGV (exonerado/inafecto → la línea va sin IGV).
        let gravado = esGravadoAfectacion(prod?.tipoAfectacionIGV);
        // Si no es un producto padre, buscar entre las variantes
        if (!prod) {
            for (const p of (products as any[])) {
                const v = (p?.variantes || []).find((x: any) => x.id === nid);
                if (v) {
                    prod = v;
                    const label = etiquetaAtributos(v);
                    descripcion = `${p.descripcion}${label ? ' - ' + label : ''}`;
                    costo = v.costoUnitario ?? p.costoUnitario;
                    gravado = esGravadoAfectacion(v.tipoAfectacionIGV ?? p.tipoAfectacionIGV);
                    break;
                }
            }
        }
        if (prod) {
            setPkg(null); // producto elegido del buscador: se compra en unidades
            setPkgLineKey(null);
            setCurrentItem({
                ...currentItem,
                productoId: prod.id,
                descripcion,
                precioUnitario: costo || 0,
                _gravado: gravado,
            } as any);
        }
    };

    const handleBarcodeScan = async (codigo: string) => {
        const trimmed = codigo.trim();
        if (!trimmed) return;
        setBarcodeLoading(true);
        try {
            const resp: any = await get(`productos/barcode/${encodeURIComponent(trimmed)}`);
            if (resp.code === 1 && resp.data) {
                const prod = resp.data;
                // Si se escaneó un producto padre con variantes, no ingresar stock al padre:
                // pedir que se elija la variante desde el buscador (cada variante tiene su código).
                const tieneVariantes = Array.isArray(prod?.variantes)
                    && prod.variantes.some((v: any) => String(v?.estado || 'ACTIVO').toUpperCase() === 'ACTIVO');
                if (tieneVariantes) {
                    alert(`"${prod.descripcion}" tiene variantes (talla/color). Selecciónala desde el buscador de productos, o escanea el código de la variante específica.`, 'warning');
                    setBarcodeInput('');
                    return;
                }
                // Código de PAQUETE escaneado (ej. caja x20): se activa el modo
                // "compra por cajas" — el usuario ingresa cajas y costo POR CAJA,
                // y el sistema convierte a unidades (el stock se lleva en unidades).
                const unidadesPorPaquete = Math.max(1, Number(prod.unidadesPorPaquete ?? 1) || 1);
                const nombrePaquete = (prod.aliasPaquete || prod.descripcion) as string;
                // El bloque de paquete SIEMPRE habla CON IGV (como el empresario ve
                // la boleta del proveedor); la conversión al modo de la compra
                // (con/sin IGV) se hace al escribir la línea.
                const esGravadoScan = esGravadoAfectacion(prod.tipoAfectacionIGV);
                const costoNetoSug = Number(prod.costoUnitario) || 0;
                const costoConIgvSug = esGravadoScan
                    ? Math.round(costoNetoSug * 1.18 * 100) / 100
                    : costoNetoSug;

                // ── Flujo "caja de supermercado": el escaneo agrega/acumula la
                // línea DIRECTO en la tabla, sin pasar por el botón Agregar.
                // Mismo producto + mismo formato (paquete/unidad) = misma línea.
                const scanKey = `${prod.id}|x${unidadesPorPaquete}`;
                let cajasResultantes = 1;
                let costoCajaConIgvActual = costoConIgvSug * unidadesPorPaquete;
                const existente: any = items.find((it: any) => it._scanKey === scanKey);
                if (existente) {
                    cajasResultantes = (Number(existente._pkgCajas) || 1) + 1;
                    // Respetar el costo que el usuario ya haya ajustado en la línea
                    const costoUnitActual = Number(existente.precioUnitario) || 0;
                    costoCajaConIgvActual = (incluyeIgv || !esGravadoScan
                        ? costoUnitActual
                        : costoUnitActual * 1.18) * unidadesPorPaquete;
                    const cantidad = cajasResultantes * unidadesPorPaquete;
                    setItems(prev => prev.map((it: any) => it._scanKey !== scanKey ? it : {
                        ...it,
                        cantidad,
                        descripcion: etiquetaPaquete(it._descripcionBase ?? prod.descripcion, cajasResultantes, unidadesPorPaquete),
                        _pkgCajas: cajasResultantes,
                        subtotal: cantidad * (Number(it.precioUnitario) || 0),
                    }));
                } else {
                    const precioUnitario = costoUnitDesdePaquete(costoCajaConIgvActual, unidadesPorPaquete, esGravadoScan);
                    setItems(prev => [...prev, {
                        productoId: prod.id,
                        descripcion: etiquetaPaquete(prod.descripcion, 1, unidadesPorPaquete),
                        cantidad: unidadesPorPaquete,
                        precioUnitario,
                        lote: '',
                        fechaVencimiento: '',
                        subtotal: unidadesPorPaquete * precioUnitario,
                        _controlSeries: leerControlSeries(prod.atributosTecnicos),
                        _scanKey: scanKey,
                        _descripcionBase: prod.descripcion,
                        _pkgCajas: 1,
                    } as any]);
                }

                // Bloque morado = editor en vivo de la línea escaneada (solo paquetes)
                if (unidadesPorPaquete > 1) {
                    setPkg({ unidades: unidadesPorPaquete, nombre: nombrePaquete, esGravado: esGravadoScan });
                    setPkgCajas(String(cajasResultantes));
                    setPkgCosto(costoCajaConIgvActual ? String(Number((costoCajaConIgvActual / 1).toFixed(2))) : '');
                    setPkgLineKey(scanKey);
                } else {
                    setPkg(null);
                    setPkgLineKey(null);
                }
                setBarcodeInput('');
            } else {
                alert(`Producto no encontrado: ${trimmed}`, 'error');
                setBarcodeInput('');
            }
        } catch {
            alert(`Código de barras no encontrado: ${trimmed}`, 'error');
            setBarcodeInput('');
        } finally {
            setBarcodeLoading(false);
            barcodeRef.current?.focus();
        }
    };

    const updateItem = (idx: number, field: string, value: any) => {
        setItems(prev => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item));
        // Si editan inline la línea vinculada al bloque de paquete, sincronizar
        // el bloque para que no queden dos verdades (y el bloque no pise luego
        // el ajuste manual del usuario).
        const it: any = items[idx];
        if (!it || !pkg || !pkgLineKey || it._scanKey !== pkgLineKey) return;
        if (field === 'precioUnitario') {
            const unit = Number(value) || 0;
            const unitConIgv = incluyeIgv || !pkg.esGravado ? unit : unit * 1.18;
            setPkgCosto(String(Number((unitConIgv * pkg.unidades).toFixed(2))));
        } else if (field === 'cantidad') {
            const cant = Number(value) || 0;
            if (cant > 0 && cant % pkg.unidades === 0) {
                const cajas = cant / pkg.unidades;
                setPkgCajas(String(cajas));
                setItems(prev => prev.map((x: any, i) => i !== idx ? x : {
                    ...x,
                    descripcion: etiquetaPaquete(x._descripcionBase ?? x.descripcion, cajas, pkg.unidades),
                    _pkgCajas: cajas,
                }));
            } else {
                // Cantidad suelta (no múltiplo del paquete): la línea deja de ser
                // "paquetes exactos" — se desvincula el bloque y se limpia el sufijo.
                setItems(prev => prev.map((x: any, i) => i !== idx ? x : {
                    ...x,
                    descripcion: x._descripcionBase ?? x.descripcion,
                    _scanKey: undefined,
                }));
                setPkg(null);
                setPkgLineKey(null);
            }
        }
    };

    // Lee el flag "controlar series/garantía" desde los atributos técnicos del producto.
    const leerControlSeries = (attrs: any): boolean => {
        if (!attrs) return false;
        const control = String(attrs.controlSeries ?? attrs.requiereSerie ?? '').toLowerCase();
        return attrs.controlSeries === true || attrs.requiereSerie === true || ['true', 'si', 'sí', '1'].includes(control);
    };

    // Determina si el producto (o su padre, para variantes) controla series.
    const productoControlaSeries = (productoId?: number): boolean => {
        if (!productoId) return false;
        const nid = Number(productoId);
        let prod: any = (products as any[]).find(p => Number(p.id) === nid);
        if (!prod) {
            for (const p of (products as any[])) {
                const v = (p?.variantes || []).find((x: any) => Number(x.id) === nid);
                if (v) { prod = p; break; } // controlSeries vive en el producto padre
            }
        }
        return prod ? leerControlSeries(prod.atributosTecnicos) : false;
    };

    // Prioriza el flag cacheado en el ítem (ej. escaneo por código de barras) y
    // cae al lookup en la lista de productos.
    const itemRequiereSeries = (item: any): boolean =>
        item?._controlSeries ?? productoControlaSeries(item?.productoId);

    const vincularItemXml = (idx: number) => {
        const productoId = Number(linkProductIdByRow[idx] || 0);
        if (!productoId) {
            alert('Selecciona un producto para vincular esta línea.', 'error');
            return;
        }

        const prod = products.find((p: any) => Number(p.id) === productoId);
        if (!prod) {
            alert('No se encontró el producto seleccionado. Vuelve a buscarlo.', 'error');
            return;
        }

        setItems(prev => prev.map((item, i) => (
            i === idx
                ? {
                    ...item,
                    productoId: prod.id,
                    // Lo que dice el XML (línea sin IGV) manda sobre la afectación.
                    _gravado: esGravadoAfectacion((prod as any).tipoAfectacionIGV) && item._gravado !== false,
                    _sinVincular: false,
                    _vinculadoManual: true,
                    _productoVinculadoLabel: `${prod.codigo} - ${prod.descripcion}`,
                }
                : item
        )));

        setXmlBanner((prev) => {
            if (!prev) return prev;
            const sinVincularAntes = items.filter((it: any) => it._sinVincular).length;
            const matched = sinVincularAntes > 0 ? Math.min(prev.total, prev.matched + 1) : prev.matched;
            return { ...prev, matched };
        });

        setLinkingRowIndex(null);
        setLinkProductIdByRow((prev) => {
            const next = { ...prev };
            delete next[idx];
            return next;
        });
    };

    // Aplica al formulario los datos de una compra importada (XML o FOTO IA).
    const aplicarDatosImportados = (data: any, origen: 'xml' | 'foto') => {
        const etiqueta = origen === 'foto' ? 'Foto leída' : 'XML importado';
        setHeader(h => ({
            ...h,
            tipoDoc: data.tipoDoc || h.tipoDoc,
            serie: data.serie || h.serie,
            numero: data.numero || h.numero,
            fechaEmision: data.fechaEmision || h.fechaEmision,
            fechaVencimiento: data.fechaEmision || h.fechaVencimiento,
            moneda: data.moneda || h.moneda,
            proveedorId: data.proveedorId || 0,
        }));

        const proveedorLabel = [data.proveedorRuc, data.proveedorNombre].filter(Boolean).join(' - ');
        if (proveedorLabel) setSupplierDisplay(proveedorLabel);
        setXmlSupplierInfo({
            ruc: String(data.proveedorRuc || '').trim(),
            nombre: String(data.proveedorNombre || '').trim(),
        });
        if (data.proveedorId) {
            setSupplierOptions([{ id: data.proveedorId, value: proveedorLabel }]);
        }

        const importedItems = (data.items || []).map((item: any) => ({
            productoId: item.productoId || 0,
            descripcion: item.productoDescripcion || item.descripcion,
            cantidad: item.cantidad,
            precioUnitario: item.precioUnitario,
            lote: '',
            fechaVencimiento: '',
            subtotal: item.subtotal,
            // El XML dice por línea si el proveedor cobró IGV: una línea con
            // valor y sin IGV (exonerado, o proveedor que no lo cobra) entra
            // "Sin IGV". Si no, el total salía con 18% de más. La foto (IA)
            // no trae IGV por línea (el backend manda igv: 0 en cada una), así
            // que solo se decide con el XML.
            ...(origen === 'xml' && lineaXmlSinIgv(item) ? { _gravado: false } : {}),
            _fromXml: true,
            _codigoXml: item.codigo,
            _sinVincular: !item.productoId,
        }));
        setItems(importedItems);

        const matched = importedItems.filter((i: any) => !i._sinVincular).length;
        setXmlBanner({ matched, total: importedItems.length, proveedor: !!data.proveedorId });

        if (!data.proveedorId) {
            alert(`${etiqueta}. Proveedor no encontrado (RUC: ${data.proveedorRuc}) — selecciónalo manualmente.`, 'error');
        } else {
            alert(`${etiqueta}: ${matched}/${importedItems.length} productos vinculados.`, 'success');
        }
    };

    const handleXmlFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        setIsParsingXml(true);
        setXmlBanner(null);
        try {
            const formData = new FormData();
            formData.append('file', file);
            const res = await apiClient.post('/compras/parse-xml', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const data = res.data?.data ?? res.data;
            aplicarDatosImportados(data, 'xml');
        } catch (err: any) {
            alert(err?.response?.data?.message || 'Error al procesar el XML. Verifica que sea una factura SUNAT válida.', 'error');
        } finally {
            setIsParsingXml(false);
        }
    };

    // Sube una FOTO de la factura/boleta; la IA la lee y pre-llena la compra.
    const handleImagenFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        setIsParsingFoto(true);
        setXmlBanner(null);
        try {
            const formData = new FormData();
            formData.append('file', file);
            const res = await apiClient.post('/compras/parse-imagen', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const data = res.data?.data ?? res.data;
            if (data?.fotoUrl) setFotoUrl(data.fotoUrl);
            aplicarDatosImportados(data, 'foto');
        } catch (err: any) {
            alert(err?.response?.data?.message || 'No se pudo leer la foto. Prueba con una imagen más nítida y bien iluminada.', 'error');
        } finally {
            setIsParsingFoto(false);
        }
    };

    // Adjunta una foto como evidencia SIN leerla con IA: solo la sube a S3 y
    // guarda su URL. No modifica proveedor ni ítems. Ideal para agregarle la
    // foto a una compra que ya se registró sin ella.
    const handleFotoEvidenciaSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        setIsUploadingFoto(true);
        try {
            const formData = new FormData();
            formData.append('file', file);
            const res = await apiClient.post('/compras/subir-foto', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const data = res.data?.data ?? res.data;
            if (data?.fotoUrl) {
                setFotoUrl(data.fotoUrl);
                alert('Foto adjuntada. Guarda la compra para conservarla.', 'success');
            } else {
                alert('No se pudo adjuntar la foto.', 'error');
            }
        } catch (err: any) {
            alert(err?.response?.data?.message || 'No se pudo adjuntar la foto.', 'error');
        } finally {
            setIsUploadingFoto(false);
        }
    };

    const addItem = () => {
        if (!currentItem.productoId) {
            alert("Seleccione un producto", "error");
            return;
        }
        if (currentItem.cantidad <= 0) {
            alert("Cantidad inválida", "error");
            return;
        }

        setItems([...items, { ...currentItem, subtotal: currentItem.cantidad * currentItem.precioUnitario }]);
        setCurrentItem({ productoId: 0, descripcion: '', cantidad: 1, precioUnitario: 0, lote: '', fechaVencimiento: '' });
        setPkg(null);
        setPkgLineKey(null);
        // Incrementar key fuerza remount del Select y limpia la selección visual
        setProductSelectKey(k => k + 1);
    };

    // ── Nuevo proveedor inline ────────────────────────────────────────────
    const handleNuevoProvDocChange = async (value: string) => {
        setNuevoProvForm(prev => ({ ...prev, nroDoc: value }));
        const clean = value.trim();
        const { tipoDoc } = nuevoProvForm;
        const shouldLookup = (tipoDoc === 'RUC' && clean.length === 11) || (tipoDoc === 'DNI' && clean.length === 8);
        if (!shouldLookup) return;
        setLookingUpDoc(true);
        try {
            const result = await getClientFromDoc(clean, tipoDoc);
            if (result) {
                setNuevoProvForm(prev => ({
                    ...prev,
                    nombre:    result.nombre_completo || result.nombre_o_razon_social || prev.nombre,
                    direccion: result.direccion || result.direccion_completa || prev.direccion,
                }));
            }
        } catch { /* silent */ } finally {
            setLookingUpDoc(false);
        }
    };

    const guardarNuevoProveedor = async () => {
        const errs: Record<string, string> = {};
        if (!nuevoProvForm.nroDoc.trim()) errs.nroDoc = 'Requerido';
        if (!nuevoProvForm.nombre.trim()) errs.nombre = 'Requerido';
        setNuevoProvErrors(errs);
        if (Object.keys(errs).length > 0) return;

        setSavingProveedor(true);
        try {
            const payload = { ...nuevoProvForm, persona: 'PROVEEDOR', estado: 'ACTIVO' };
            const res = await apiClient.post('/clientes', payload);
            const creado = res?.data?.data || res?.data;
            if (creado?.id) {
                const label = `${creado.nroDoc} - ${creado.nombre}`;
                setSupplierOptions(prev => [{ id: creado.id, value: label }, ...prev]);
                setHeader(h => ({ ...h, proveedorId: creado.id }));
                setSupplierDisplay(label);
                setShowNuevoProveedor(false);
                setNuevoProvForm({ tipoDoc: 'RUC', nroDoc: '', nombre: '', direccion: '', email: '', telefono: '' });
                setNuevoProvErrors({});
                alert('Proveedor creado y seleccionado.', 'success');
            }
        } catch (e: any) {
            alert(e?.response?.data?.message || 'Error al crear proveedor', 'error');
        } finally {
            setSavingProveedor(false);
        }
    };

    const removeItem = (index: number) => {
        // Si se elimina la línea vinculada al bloque de paquete, cerrarlo.
        if (pkgLineKey && (items[index] as any)?._scanKey === pkgLineKey) {
            setPkg(null);
            setPkgLineKey(null);
        }
        const newItems = [...items];
        newItems.splice(index, 1);
        setItems(newItems);
        setDistribuyendoIdx(null);
    };

    // ── Distribución por sede ────────────────────────────────────────────────
    // Una línea puede repartirse entre sedes: se convierte en N líneas (una por
    // sede con cantidad > 0) del mismo producto/costo, cada una con su `sedeId`.
    // El backend registra el ingreso de kardex en la sede de cada línea; la
    // compra (factura, proveedor, total) sigue siendo una sola.
    const sedesActivas: any[] = (sedes || []).filter((s: any) => s.activo !== false);
    const multiSede = sedesActivas.length > 1;
    const nombreSede = (id?: number) => {
        const s = sedesActivas.find((x: any) => x.id === Number(id));
        return s ? s.nombre : '';
    };
    const abrirDistribucion = (idx: number) => {
        const it: any = items[idx];
        const inicial: Record<number, number | ''> = {};
        sedesActivas.forEach((s: any) => { inicial[s.id] = ''; });
        // Por defecto todo en la sede actual de la línea (o la de la cabecera).
        const actual = Number(it?.sedeId || sedeDestinoId || sedesActivas[0]?.id);
        if (actual) inicial[actual] = Number(it?.cantidad) || 0;
        setDistribucion(inicial);
        setDistribuyendoIdx(idx);
    };
    const totalDistribuido = Object.values(distribucion).reduce<number>((a, v) => a + (Number(v) || 0), 0);
    const aplicarDistribucion = () => {
        if (distribuyendoIdx == null) return;
        const it: any = items[distribuyendoIdx];
        const cantidad = Number(it?.cantidad) || 0;
        if (Math.abs(totalDistribuido - cantidad) > 0.0001) {
            alert(`La distribución suma ${totalDistribuido} y la línea tiene ${cantidad}. Deben coincidir.`, 'error');
            return;
        }
        const partes = sedesActivas
            .map((s: any) => ({ sedeId: s.id, cantidad: Number(distribucion[s.id]) || 0 }))
            .filter(p => p.cantidad > 0);
        if (!partes.length) return;
        const { numerosSerie, ...base } = it;
        const nuevas = partes.map((p, i) => ({
            ...base,
            cantidad: p.cantidad,
            sedeId: p.sedeId,
            // Las series/IMEI no se pueden repartir automáticamente: quedan en la primera línea.
            numerosSerie: i === 0 ? numerosSerie : undefined,
            _scanKey: i === 0 ? base._scanKey : undefined,
        }));
        setItems(prev => [...prev.slice(0, distribuyendoIdx), ...nuevas, ...prev.slice(distribuyendoIdx + 1)]);
        setDistribuyendoIdx(null);
    };

    // Totals — cuando incluyeIgv, el precio ingresado ya trae el IGV embebido.
    // Las líneas de productos exonerados/inafectos no llevan IGV en ningún
    // modo: su precio es el neto y suman directo al total (misma regla que el
    // backend, que recalcula por afectación del producto).
    const brutoGravado = items.reduce((acc, item) => acc + (esGravadoItem(item) ? item.cantidad * item.precioUnitario : 0), 0);
    const brutoNoGravado = items.reduce((acc, item) => acc + (esGravadoItem(item) ? 0 : item.cantidad * item.precioUnitario), 0);
    const opNoGravada = parseFloat(brutoNoGravado.toFixed(2));
    const subtotal = incluyeIgv
        ? parseFloat((brutoGravado / 1.18).toFixed(2))
        : parseFloat(brutoGravado.toFixed(2));
    const igv = incluyeIgv
        ? parseFloat((parseFloat(brutoGravado.toFixed(2)) - subtotal).toFixed(2))
        : parseFloat((subtotal * 0.18).toFixed(2));
    const total = parseFloat((subtotal + igv + opNoGravada).toFixed(2));

    const guardarCompra = async () => {
        let proveedorId = Number(header.proveedorId || 0);
        if (!proveedorId && xmlSupplierInfo?.ruc && xmlSupplierInfo?.nombre) {
            try {
                const tipoDoc = xmlSupplierInfo.ruc.length === 11 ? 'RUC' : 'DNI';
                const payloadProveedor = {
                    nombre: xmlSupplierInfo.nombre,
                    tipoDoc,
                    nroDoc: xmlSupplierInfo.ruc,
                    persona: 'PROVEEDOR',
                    direccion: '',
                    email: '',
                    telefono: '',
                    ubigeo: '',
                    departamento: '',
                    provincia: '',
                    distrito: '',
                };
                const creado = await apiClient.post('/clientes', payloadProveedor);
                const proveedorCreado = creado?.data?.data || creado?.data;
                if (proveedorCreado?.id) {
                    proveedorId = Number(proveedorCreado.id);
                    setHeader((h) => ({ ...h, proveedorId }));
                    const label = `${xmlSupplierInfo.ruc} - ${xmlSupplierInfo.nombre}`;
                    setSupplierOptions((prev) => {
                        const existe = prev.some((o: any) => Number(o.id) === proveedorId);
                        return existe ? prev : [{ id: proveedorId, value: label }, ...prev];
                    });
                    setSupplierDisplay(label);
                }
            } catch (e: any) {
                const msg = String(e?.response?.data?.message || '').toLowerCase();
                // Si ya existe, intentar resolverlo buscando por documento.
                if (msg.includes('ya existe')) {
                    try {
                        const listResp = await apiClient.get(`/clientes?search=${encodeURIComponent(xmlSupplierInfo.ruc)}&limit=10`);
                        const data = listResp?.data?.data || listResp?.data;
                        const encontrados = Array.isArray(data?.clientes) ? data.clientes : [];
                        const match = encontrados.find((c: any) => String(c.nroDoc || '').trim() === xmlSupplierInfo.ruc);
                        if (match?.id) {
                            proveedorId = Number(match.id);
                            setHeader((h) => ({ ...h, proveedorId }));
                            const label = `${match.nroDoc} - ${match.nombre}`;
                            setSupplierOptions((prev) => {
                                const existe = prev.some((o: any) => Number(o.id) === proveedorId);
                                return existe ? prev : [{ id: proveedorId, value: label }, ...prev];
                            });
                            setSupplierDisplay(label);
                        }
                    } catch {
                        // fallback to validation below
                    }
                }
            }
        }

        if (!proveedorId) {
            // Escribir el RUC no basta: hay que elegirlo de la lista o crearlo.
            alert('Elige el proveedor de la lista (búscalo por RUC o nombre y tócalo). Si no está registrado, créalo con el botón "Nuevo".', "error");
            setShowNuevoProveedor(true);
            return;
        }
        if (items.length === 0) {
            alert("Agregue al menos un producto", "error");
            return;
        }

        // Rubro farmacéutico: lote + fecha de vencimiento obligatorios por ítem
        if (esRubroFarmaceutico) {
            for (const item of items) {
                if (!item.lote?.trim()) {
                    alert(`El producto "${item.descripcion}" requiere código de lote (rubro farmacéutico).`, "error");
                    return;
                }
                if (!item.fechaVencimiento) {
                    alert(`El producto "${item.descripcion}" requiere fecha de vencimiento (rubro farmacéutico).`, "error");
                    return;
                }
            }
        }

        if (esUSD && !(Number(header.tipoCambio) > 0)) {
            alert("Indica el tipo de cambio (S/ por US$) para registrar la compra en dólares.", "error");
            return;
        }

        const usaPagoMixto = pagoMixto && payment.condicionPago === 'CONTADO' && !isEdit;
        if (usaPagoMixto) {
            const problema = errorDePagoMixto(total, partes);
            if (problema) {
                alert(problema, "error");
                return;
            }
        }

        // Sin marcar a mano, la compra es gasto cuando ninguna línea es un producto del catálogo.
        const esGastoAuto = items.length > 0 && items.every((i: any) => !i.productoId);
        const esGastoEfectivo = esGasto === null ? esGastoAuto : esGasto;
        const payload = {
            ...header,
            tipoCambio: esUSD ? Number(header.tipoCambio) : 1,
            proveedorId,
            proveedorNombre: supplierDisplay?.split(' - ').slice(1).join(' - ') || xmlSupplierInfo?.nombre || '',
            proveedorRuc: supplierDisplay?.split(' - ')[0] || xmlSupplierInfo?.ruc || '',
            items: undefined,
            detalles: items.map(i => ({
                productoId: i.productoId || undefined,
                descripcion: i.descripcion,
                cantidad: i.cantidad,
                precioUnitario: i.precioUnitario,
                incluyeIgv,
                // Línea sin IGV aunque el producto sea gravado: el backend la
                // respeta en vez de volver a decidir por la afectación.
                gravado: esGravadoItem(i) ? undefined : false,
                lote: i.lote || undefined,
                fechaVencimiento: i.fechaVencimiento || undefined,
                codigoXml: i._codigoXml || undefined,
                numerosSerie: (i.numerosSerie && i.numerosSerie.length) ? i.numerosSerie : undefined,
                garantiaMeses: i.garantiaMeses || undefined,
                // Distribución por sede (vacío = sede destino de la cabecera).
                sedeId: i.sedeId ? Number(i.sedeId) : undefined,
            })),
            formaPago: payment.condicionPago,
            montoPagadoInicial: payment.condicionPago === 'CONTADO' ? total : Number(payment.montoPagadoInicial),
            metodoPagoInicial: payment.metodoPagoInicial,
            // Pago mixto: cada parte con su método; solo el efectivo sale de la caja.
            pagosIniciales: usaPagoMixto ? pagosParaEnviar(total, partes) : undefined,
            cuentaBancariaIdInicial: payment.metodoPagoInicial === 'TRANSFERENCIA' ? (payment.cuentaBancariaId || undefined) : undefined,
            referenciaInicial: payment.metodoPagoInicial === 'TRANSFERENCIA' ? (payment.numeroOperacion || undefined) : undefined,
            // Siempre se envía (url o null) para que también se pueda quitar la
            // foto al editar; en edición el estado ya trae la foto existente.
            fotoUrl: fotoUrl || null,
            esGasto: esGastoEfectivo,
            // Con un producto del catálogo deja de aplicar (el backend lo rechazaría).
            soloCreditoIgv: soloCreditoIgv && esGastoAuto,
            cuotas: payment.condicionPago === 'CREDITO' ? cuotas : undefined,
            subtotal,
            igv,
            total
        };

        const success = isEdit
            ? await editarCompra(Number(compra.id), payload)
            : await crearCompra(payload);
        if (success) {
            onClose();
            if (onSuccess) onSuccess();
        }
    };

    const handleSubmit = async () => {
        // En una compra de consumo propio, que las líneas no muevan stock es
        // lo que se quiere: avisarlo como si fuera un problema solo confunde.
        // Solo cuando el usuario la marcó a propósito. El modo automático la
        // daba por gasto si TODAS las líneas venían sueltas, y una factura leída
        // con IA cuyo único producto no se reconoció se guardaba sin aviso y sin
        // sumar stock (PUNTO FERRETERO 19-11, CUT-60P).
        const sinVincular = esGasto === true ? 0 : items.filter(i => i._sinVincular).length;
        if (sinVincular > 0) {
            setShowConfirmUnlinked(true);
            return;
        }
        await guardarCompra();
    };

    const confirmGuardarConSinVincular = async () => {
        setShowConfirmUnlinked(false);
        await guardarCompra();
    };

    return (
        <Modal
            isOpenModal={isOpen}
            closeModal={onClose}
            title={isEdit ? "Editar Compra" : "Nueva Compra"}
            icon="solar:cart-plus-bold-duotone"
            width="1200px"
            position="right"
        >
            <form autoComplete="off" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
                <div className="px-4 pb-4 space-y-5">
                    {isEdit && (
                        <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                            <Icon icon="solar:info-circle-bold-duotone" className="mt-0.5 text-base shrink-0" />
                            <span>Estás editando una compra. Se ajustará el stock según los cambios. Puedes corregir el N° de operación del pago inicial (transferencia); los abonos adicionales se gestionan desde el historial de pagos.</span>
                        </div>
                    )}
                    {/* Datos del Documento */}
                    <div className="p-4 rounded-xl border border-gray-200 dark:border-transparent mt-5">
                        <h3 className="text-sm font-bold text-gray-800 dark:text-white mb-3 uppercase tracking-wide">Datos del Documento</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Proveedor + botón nuevo proveedor */}
                            <div className="md:col-span-2 space-y-2">
                                <div className="flex gap-2 items-end">
                                    <div className="flex-1">
                                        <Select
                                            label="Proveedor"
                                            name="proveedor"
                                            options={supplierOptions}
                                            onChange={onSupplierChange}
                                            isSearch
                                            handleGetData={handleSupplierSearch}
                                            withLabel
                                            error={null}
                                            placeholder="Buscar proveedor..."
                                            value={supplierDisplay || supplierOptions.find((o: any) => Number(o.id) === Number(header.proveedorId))?.value || ''}
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setShowNuevoProveedor(v => !v)}
                                        title="Crear nuevo proveedor"
                                        className={`flex-shrink-0 flex items-center gap-1.5 px-3 h-[42px] rounded-xl border text-xs font-semibold transition-all ${showNuevoProveedor ? 'bg-violet-600 text-white border-violet-600' : 'bg-white dark:bg-slate-800 text-violet-600 dark:text-violet-400 border-violet-200 dark:border-violet-800 hover:bg-violet-50 dark:hover:bg-violet-900/20'}`}
                                    >
                                        <Icon icon={showNuevoProveedor ? "solar:close-circle-bold" : "solar:add-circle-bold"} width={16} />
                                        {showNuevoProveedor ? 'Cancelar' : 'Nuevo'}
                                    </button>
                                </div>

                                {/* Panel inline: crear nuevo proveedor */}
                                {showNuevoProveedor && (
                                    <div className="p-4 rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/50 dark:bg-violet-900/10 space-y-3">
                                        <p className="text-xs font-bold text-violet-700 dark:text-violet-400 uppercase tracking-wide flex items-center gap-1.5">
                                            <Icon icon="solar:user-plus-bold-duotone" width={14} />
                                            Nuevo Proveedor
                                        </p>

                                        {/* Tipo de documento */}
                                        <div className="flex gap-2 flex-wrap">
                                            {PROV_DOC_TYPES.map(dt => (
                                                <button
                                                    key={dt.key}
                                                    type="button"
                                                    onClick={() => setNuevoProvForm(p => ({ ...p, tipoDoc: dt.key, nroDoc: '' }))}
                                                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${nuevoProvForm.tipoDoc === dt.key ? 'bg-violet-600 text-white border-violet-600' : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-300 border-gray-300 dark:border-slate-600 hover:border-violet-400'}`}
                                                >
                                                    {dt.label}
                                                </button>
                                            ))}
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                            <div className="relative">
                                                <InputPro
                                                    autocomplete="off"
                                                    label={nuevoProvForm.tipoDoc === 'RUC' ? 'RUC (11 dígitos)' : nuevoProvForm.tipoDoc === 'DNI' ? 'DNI (8 dígitos)' : 'N° Documento'}
                                                    name="nuevoProvNroDoc"
                                                    value={nuevoProvForm.nroDoc}
                                                    onChange={e => handleNuevoProvDocChange(e.target.value)}
                                                    isLabel
                                                    error={nuevoProvErrors.nroDoc}
                                                />
                                                {lookingUpDoc && (
                                                    <span className="absolute right-3 top-[34px]">
                                                        <Icon icon="svg-spinners:270-ring-with-bg" width={14} className="text-violet-500" />
                                                    </span>
                                                )}
                                            </div>
                                            <div className="md:col-span-2">
                                                <InputPro
                                                    autocomplete="off"
                                                    label="Razón Social / Nombre"
                                                    name="nuevoProvNombre"
                                                    value={nuevoProvForm.nombre}
                                                    onChange={e => setNuevoProvForm(p => ({ ...p, nombre: e.target.value }))}
                                                    isLabel
                                                    error={nuevoProvErrors.nombre}
                                                />
                                            </div>
                                            <div>
                                                <InputPro autocomplete="off" label="Teléfono (Opc.)" name="nuevoProvTel" value={nuevoProvForm.telefono} onChange={e => setNuevoProvForm(p => ({ ...p, telefono: e.target.value }))} isLabel />
                                            </div>
                                            <div className="md:col-span-2">
                                                <InputPro autocomplete="off" label="Dirección (Opc.)" name="nuevoProvDir" value={nuevoProvForm.direccion} onChange={e => setNuevoProvForm(p => ({ ...p, direccion: e.target.value }))} isLabel />
                                            </div>
                                        </div>

                                        <div className="flex justify-end gap-2 pt-1">
                                            <button type="button" onClick={() => { setShowNuevoProveedor(false); setNuevoProvErrors({}); }} className="px-3 py-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:text-gray-900 transition-colors">
                                                Cancelar
                                            </button>
                                            <Button
                                                outline
                                                color="black"
                                                onClick={guardarNuevoProveedor}
                                                className="!bg-[var(--accent)] !text-white !border-none !text-xs !py-1.5 shadow-sm"
                                            >
                                                {savingProveedor ? <Icon icon="svg-spinners:270-ring-with-bg" width={14} /> : <Icon icon="solar:check-circle-bold" width={14} />}
                                                {savingProveedor ? 'Guardando...' : 'Guardar Proveedor'}
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                            <InputPro autocomplete="off" label="Serie" name="doc_serie_compra" id="doc_serie_compra" value={header.serie} onChange={(e) => setHeader({ ...header, serie: e.target.value })} isLabel />
                            <InputPro autocomplete="off" label="Nro. Comprobante" name="doc_correlativo" id="doc_correlativo" value={header.numero} onChange={(e) => setHeader({ ...header, numero: e.target.value })} isLabel />
                            <Calendar
                                text="Fecha Emisión"
                                name="fechaEmision"
                                value={header.fechaEmision ? moment(header.fechaEmision).format('DD/MM/YYYY') : ''}
                                onChange={(date: string, name: string) => {
                                    if (moment(date, 'DD/MM/YYYY', true).isValid()) {
                                        setHeader({ ...header, fechaEmision: moment(date, 'DD/MM/YYYY').format('YYYY-MM-DD') });
                                    }
                                }}
                            />
                            <Calendar
                                text="Fecha Vencimiento"
                                name="fechaVencimiento"
                                value={header.fechaVencimiento ? moment(header.fechaVencimiento).format('DD/MM/YYYY') : ''}
                                onChange={(date: string, name: string) => {
                                    if (moment(date, 'DD/MM/YYYY', true).isValid()) {
                                        setHeader({ ...header, fechaVencimiento: moment(date, 'DD/MM/YYYY').format('YYYY-MM-DD') });
                                    }
                                }}
                            />
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-1.5">Moneda</label>
                                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-gray-100 dark:bg-slate-800">
                                    {([['PEN', 'S/ Soles'], ['USD', 'US$ Dólares']] as const).map(([cod, label]) => (
                                        <button
                                            key={cod}
                                            type="button"
                                            onClick={() => {
                                                setTcManual(false);
                                                setTcGuardado(false);
                                                setHeader((h) => ({ ...h, moneda: cod, tipoCambio: cod === 'PEN' ? 1 : h.tipoCambio }));
                                            }}
                                            className={`py-2 rounded-lg text-sm font-bold transition-colors ${header.moneda === cod
                                                ? 'bg-white dark:bg-slate-700 text-violet-700 dark:text-violet-300 shadow-sm'
                                                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700'}`}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <InputPro
                                    autocomplete="off"
                                    type="number"
                                    step="0.0001"
                                    label="Tipo de cambio (S/ por US$)"
                                    name="tipoCambio"
                                    value={esUSD ? String(header.tipoCambio ?? '') : '1'}
                                    disabled={!esUSD}
                                    onChange={(e) => { setTcManual(true); setTcGuardado(false); setHeader({ ...header, tipoCambio: e.target.value === '' ? ('' as any) : Number(e.target.value) }); }}
                                    isLabel
                                />
                                {esUSD && (
                                    <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400 flex items-center gap-1">
                                        {tcCargando ? (
                                            <><Icon icon="svg-spinners:270-ring-with-bg" width={11} /> Consultando TC de SUNAT…</>
                                        ) : tcManual ? (
                                            <>{tcGuardado ? 'TC con el que se registró esta compra.' : 'TC ingresado a mano.'} <button type="button" className="text-violet-600 font-semibold" onClick={() => { setTcManual(false); setTcGuardado(false); }}>Usar TC SUNAT</button></>
                                        ) : tcInfo ? (
                                            <>TC venta SUNAT del {moment(tcInfo.fecha).format('DD/MM/YYYY')}: {tcInfo.venta.toFixed(3)}. Si la factura trae otro, corrígelo.</>
                                        ) : (
                                            <>No se pudo obtener el TC de SUNAT: ingresa el de la factura.</>
                                        )}
                                    </p>
                                )}
                            </div>
                            <div className="md:col-span-2">
                                <InputPro autocomplete="off" label="Observaciones" name="observaciones" value={header.observaciones} onChange={(e) => setHeader({ ...header, observaciones: e.target.value })} isLabel />
                            </div>
                        </div>
                        {/* Consumo propio vs inventario: decide si la compra resta en el P&L del mes
                            o si su costo recién aparece cuando se venden los productos. */}
                        {(() => {
                            const auto = items.length > 0 && items.every((i: any) => !i.productoId);
                            const activo = esGasto === null ? auto : esGasto;
                            return (
                                <label data-testid="compra-es-gasto" className={`mt-3 flex items-start gap-3 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors ${activo ? 'border-orange-300 bg-orange-50/60 dark:border-orange-800 dark:bg-orange-900/15' : 'border-gray-200 dark:border-slate-700 hover:border-orange-300'}`}>
                                    <input type="checkbox" className="mt-0.5 accent-orange-500" checked={activo} onChange={(e) => setEsGasto(e.target.checked)} />
                                    <span className="min-w-0">
                                        <span className="block text-sm font-semibold text-gray-900 dark:text-white">
                                            Compra de consumo propio (gasto, no inventario)
                                            {esGasto === null && <span className="ml-2 text-[10px] font-bold uppercase tracking-wide text-gray-400">automático</span>}
                                        </span>
                                        <span className="block text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                                            {activo
                                                ? 'Gasolina, útiles, comida, servicios… Se resta en el Análisis Financiero del mes (neto, sin IGV: ese IGV es tu crédito fiscal).'
                                                : 'Mercadería para vender: entra al inventario y su costo se descuenta cuando vendas esos productos.'}
                                        </span>
                                    </span>
                                </label>
                            );
                        })()}
                        {/* Solo cuando ninguna línea es del catálogo: una compra con
                            productos entró al inventario, la empresa la tiene. */}
                        {items.length > 0 && items.every((i: any) => !i.productoId) && (
                            <label data-testid="compra-solo-credito-igv" className={`mt-2 flex items-start gap-3 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors ${soloCreditoIgv ? 'border-indigo-300 bg-indigo-50/60 dark:border-indigo-800 dark:bg-indigo-900/15' : 'border-gray-200 dark:border-slate-700 hover:border-indigo-300'}`}>
                                <input type="checkbox" className="mt-0.5 accent-indigo-500" checked={soloCreditoIgv} onChange={(e) => setSoloCreditoIgv(e.target.checked)} />
                                <span className="min-w-0">
                                    <span className="block text-sm font-semibold text-gray-900 dark:text-white">Solo para crédito de IGV (la empresa no la pagó)</span>
                                    <span className="block text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                                        {soloCreditoIgv
                                            ? 'Va al registro de compras y su IGV cuenta como crédito fiscal, pero no resta de tu ganancia ni de tu caja.'
                                            : 'Márcalo si registras esta factura solo por su IGV y no salió dinero de la empresa.'}
                                    </span>
                                </span>
                            </label>
                        )}
                        {esUSD && (
                            <div className="mt-3 flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800 dark:border-sky-900/40 dark:bg-sky-900/20 dark:text-sky-200">
                                <Icon icon="solar:info-circle-bold" width={15} className="mt-px shrink-0" />
                                <span>Los costos y el total se registran en <strong>dólares</strong> tal como figuran en la factura. Al inventario el costo entra en soles al TC indicado, y así queda fijo para tus reportes.</span>
                            </div>
                        )}
                    </div>

                    {/* Detalle de Productos */}
                    <div className="p-4 rounded-xl border border-gray-200 dark:border-transparent">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="text-sm font-bold text-gray-800 dark:text-white uppercase tracking-wide">Detalle de Productos</h3>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => fotoInputRef.current?.click()}
                                    disabled={isParsingFoto}
                                    className="flex items-center gap-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:text-violet-800 dark:hover:text-violet-300 disabled:opacity-50 transition-colors bg-violet-50 dark:bg-violet-900/30 px-3 py-1.5 rounded-lg"
                                >
                                    <Icon icon={isParsingFoto ? "svg-spinners:270-ring-with-bg" : "solar:camera-bold-duotone"} width={14} />
                                    {isParsingFoto ? 'Leyendo foto...' : 'Subir foto (IA)'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => fotoEvidenciaInputRef.current?.click()}
                                    disabled={isUploadingFoto}
                                    title="Adjunta una foto de la factura/boleta como evidencia, sin leerla ni modificar los datos"
                                    className="flex items-center gap-1.5 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 disabled:opacity-50 transition-colors bg-teal-50 dark:bg-teal-900/30 px-3 py-1.5 rounded-lg"
                                >
                                    <Icon icon={isUploadingFoto ? "svg-spinners:270-ring-with-bg" : "solar:paperclip-bold-duotone"} width={14} />
                                    {isUploadingFoto ? 'Subiendo...' : (fotoUrl ? 'Cambiar foto' : 'Adjuntar foto')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => xmlInputRef.current?.click()}
                                    disabled={isParsingXml}
                                    className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 disabled:opacity-50 transition-colors bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1.5 rounded-lg"
                                >
                                    <Icon icon={isParsingXml ? "svg-spinners:270-ring-with-bg" : "solar:upload-minimalistic-bold-duotone"} width={14} />
                                    {isParsingXml ? 'Procesando...' : 'Importar XML'}
                                </button>
                            </div>
                        </div>
                        <input
                            ref={xmlInputRef}
                            type="file"
                            accept=".xml,application/xml,text/xml"
                            className="hidden"
                            onChange={handleXmlFileSelect}
                        />
                        <input
                            ref={fotoInputRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={handleImagenFileSelect}
                        />
                        <input
                            ref={fotoEvidenciaInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/jpg,image/webp"
                            capture="environment"
                            className="hidden"
                            onChange={handleFotoEvidenciaSelect}
                        />

                        {/* Foto adjunta (evidencia de la factura/boleta leída por IA) */}
                        {fotoUrl && (
                            <div className="mb-3 flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40">
                                <a href={fotoUrl} target="_blank" rel="noopener noreferrer" className="shrink-0">
                                    <img src={fotoUrl} alt="Foto de la compra" className="h-14 w-14 object-cover rounded-lg border border-slate-200 dark:border-slate-700" />
                                </a>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Foto de la factura/boleta adjunta</p>
                                    <a href={fotoUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] text-accent-brand hover:underline">Ver en tamaño completo</a>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setFotoUrl(null)}
                                    title="Quitar foto"
                                    className="shrink-0 text-slate-400 hover:text-rose-500 transition-colors"
                                >
                                    <Icon icon="solar:close-circle-bold-duotone" width={20} />
                                </button>
                            </div>
                        )}

                        {/* Banner resultado XML */}
                        {xmlBanner && (
                            <div className={`mb-3 p-3 rounded-xl text-xs flex items-start gap-2 border ${xmlBanner.matched === xmlBanner.total && xmlBanner.proveedor ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-800/30' : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'}`}>
                                <Icon icon={xmlBanner.matched === xmlBanner.total && xmlBanner.proveedor ? "solar:check-circle-bold-duotone" : "solar:info-circle-bold-duotone"} width={16} className="mt-0.5 shrink-0" />
                                <span className="flex-1">
                                    <strong>XML importado:</strong> {xmlBanner.total} producto(s), {xmlBanner.matched} vinculado(s) automáticamente.
                                    {!xmlBanner.proveedor && <span className="block mt-0.5">Proveedor no encontrado — selecciónalo manualmente.</span>}
                                    {xmlBanner.matched < xmlBanner.total && <span className="block mt-0.5">Los items sin vincular no actualizarán el kardex de stock.</span>}
                                </span>
                                <button type="button" onClick={() => setXmlBanner(null)} className="opacity-40 hover:opacity-80 shrink-0 transition-opacity">
                                    <Icon icon="solar:close-circle-bold" width={14} />
                                </button>
                            </div>
                        )}

                        {/* Barcode scanner input */}
                        <BarcodeScannerInput
                            className="mb-4"
                            inputRef={barcodeRef}
                            value={barcodeInput}
                            onChange={(e) => setBarcodeInput(e.target.value)}
                            onScan={handleBarcodeScan}
                            loading={barcodeLoading}
                            placeholder="Escanea el código (entra solo) o escríbelo y presiona Enter..."
                        />

                        {/* Compra por paquete (código de caja escaneado) */}
                        {pkg && (
                            <div className="mb-3 p-3 rounded-xl border border-violet-200 dark:border-violet-800/40 bg-violet-50/60 dark:bg-violet-900/10">
                                <div className="flex items-center justify-between mb-2">
                                    <p className="text-xs font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
                                        <Icon icon="solar:check-circle-bold" width={16} className="text-emerald-500" />
                                        Agregado a la compra · {pkg.nombre} (x{pkg.unidades} unidades) — escanea otra vez para sumar 1 paquete, o ajusta aquí:
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => { setPkg(null); setPkgLineKey(null); }}
                                        className="text-[11px] text-violet-500 hover:underline font-medium"
                                        title="Cerrar el editor — la línea ya quedó en la compra"
                                    >
                                        Listo ✓
                                    </button>
                                </div>
                                <div className="grid grid-cols-12 gap-3 items-end">
                                    <div className="col-span-3">
                                        <InputPro
                                            autocomplete="off"
                                            type="number"
                                            label="N° de paquetes"
                                            name="pkgCajas"
                                            value={pkgCajas}
                                            onChange={(e: any) => {
                                                setPkgCajas(e.target.value);
                                                aplicarPaquete(e.target.value, pkgCosto, pkg.unidades, pkg.esGravado);
                                            }}
                                            isLabel
                                        />
                                    </div>
                                    <div className="col-span-3">
                                        <InputPro
                                            autocomplete="off"
                                            type="number"
                                            label={`Costo por paquete (${simbolo}) — precio final`}
                                            name="pkgCosto"
                                            value={pkgCosto}
                                            onChange={(e: any) => {
                                                setPkgCosto(e.target.value);
                                                aplicarPaquete(pkgCajas, e.target.value, pkg.unidades, pkg.esGravado);
                                            }}
                                            isLabel
                                        />
                                    </div>
                                    <div className="col-span-6 pb-2">
                                        <p className="text-xs text-violet-700 dark:text-violet-300 font-semibold">
                                            = {(Math.max(0, Number(pkgCajas) || 0) * pkg.unidades).toLocaleString('es-PE')} unidades
                                            {Number(pkgCosto) > 0 && (
                                                <> a {simbolo} {(Number(pkgCosto) / pkg.unidades).toFixed(2)} c/u
                                                    <span className="ml-2 px-2 py-0.5 rounded-md bg-violet-100 dark:bg-violet-900/30 text-violet-800 dark:text-violet-200">
                                                        Total: {simbolo} {(Math.max(0, Number(pkgCajas) || 0) * Number(pkgCosto)).toFixed(2)}
                                                    </span>
                                                </>
                                            )}
                                        </p>
                                        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                                            Pon el precio final que pagaste por el paquete (tal como sale en la boleta del proveedor, IGV incluido). El sistema hace el desglose solo y el stock ingresa en unidades sueltas.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Add Item Form */}
                        <div className="grid grid-cols-12 gap-3 mb-4 items-end p-3 rounded-xl border border-gray-100 dark:border-slate-800">
                            <div className="col-span-4">
                                <Select
                                    key={productSelectKey}
                                    label="Producto"
                                    name="producto"
                                    options={productOptions}
                                    onChange={onProductChange}
                                    isSearch
                                    handleGetData={handleProductSearch}
                                    withLabel
                                    error={null}
                                    placeholder="Buscar producto..."
                                    defaultValue={currentItem.descripcion || undefined}
                                />
                            </div>
                            <div className="col-span-2">
                                <InputPro autocomplete="off" type="number" label="Cantidad" name="cantidad" value={currentItem.cantidad} onChange={(e) => setCurrentItem({ ...currentItem, cantidad: Number(e.target.value) })} isLabel />
                            </div>
                            <div className="col-span-2">
                                <InputPro autocomplete="off" type="number" label="Costo Unit." name="precioUnitario" value={currentItem.precioUnitario} onChange={(e) => setCurrentItem({ ...currentItem, precioUnitario: Number(e.target.value) })} isLabel />
                            </div>
                            {tieneGestionLotes && (
                            <div className="col-span-2">
                                <InputPro autocomplete="off" label={esRubroFarmaceutico ? "Lote *" : "Lote (Opc.)"} name="lote" value={currentItem.lote} onChange={(e) => setCurrentItem({ ...currentItem, lote: e.target.value })} isLabel />
                            </div>
                            )}
                            <div className="col-span-2">
                                <Calendar
                                    text="Venc. (Opc.)"
                                    placeholder="F. vencimiento"
                                    portal
                                    name="fechaVencimientoItem"
                                    onChange={(date: string) => {
                                        if (moment(date, 'DD/MM/YYYY', true).isValid()) {
                                            setCurrentItem({ ...currentItem, fechaVencimiento: moment(date, 'DD/MM/YYYY').format('YYYY-MM-DD') });
                                        }
                                    }}
                                />
                            </div>
                            <div className="col-span-2">
                                <Button outline color="black" onClick={addItem} className="w-full justify-center !bg-[var(--accent)] !text-white !border-none shadow-md shadow-black/20 hover:opacity-90">
                                    Agregar
                                    <Icon width={25} icon="solar:add-circle-bold" className="ml-2" />
                                </Button>
                            </div>
                        </div>

                        {/* Items Table */}
                        <div className="border border-gray-100 dark:border-slate-800 rounded-xl overflow-x-auto">
                            <table className="w-full min-w-[640px] text-sm text-left">
                                <thead className="bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-300 font-medium border-b border-gray-200 dark:border-slate-700">
                                    <tr>
                                        <th className="px-3 py-2">Producto</th>
                                        <th className="px-3 py-2 text-center">Cant.</th>
                                        <th className="px-3 py-2 text-right">Costo</th>
                                        <th className="px-3 py-2 text-right">Subtotal</th>
                                        <th className="px-3 py-2 text-center"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                                    {items.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-3 py-10 text-center text-gray-400 dark:text-gray-500">
                                                <Icon icon="solar:box-linear" width={32} className="mx-auto mb-2 opacity-30" />
                                                <p className="text-sm">No hay productos agregados</p>
                                            </td>
                                        </tr>
                                    ) : items.map((item, idx) => (
                                        <tr key={idx} className={`hover:bg-gray-50/50 dark:hover:bg-slate-800/50 transition-colors ${item._sinVincular ? 'border-l-2 border-l-slate-300 dark:border-l-slate-600' : ''}`}>
                                            <td className="px-3 py-3">
                                                <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                                                    <span className="font-medium text-gray-800 dark:text-white text-sm">{item.descripcion}</span>
                                                    {item._fromXml && (
                                                        item._sinVincular ? (
                                                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-600">
                                                                Sin vincular{item._codigoXml ? ` · ${item._codigoXml}` : ''}
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 dark:text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-100 dark:border-emerald-800/30">
                                                                <Icon icon="solar:check-circle-bold" width={10} />
                                                                XML
                                                            </span>
                                                        )
                                                    )}
                                                    {item._vinculadoManual && (
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 dark:text-indigo-300 px-1.5 py-0.5 rounded border border-indigo-100 dark:border-indigo-800/30">
                                                            <Icon icon="solar:link-bold" width={10} />
                                                            Vinculado
                                                        </span>
                                                    )}
                                                    {!esGravadoItem(item) && (
                                                        <span
                                                            title="Esta línea no lleva IGV (producto exonerado/inafecto, o compra pactada sin IGV)"
                                                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-700 bg-teal-50 dark:bg-teal-900/30 dark:text-teal-300 px-1.5 py-0.5 rounded border border-teal-100 dark:border-teal-800/30"
                                                        >
                                                            Sin IGV
                                                        </span>
                                                    )}
                                                </div>
                                                {item._sinVincular && (
                                                    <div className="mb-2 p-2 rounded-lg border border-slate-200 dark:border-transparent bg-slate-50/60 dark:bg-slate-800/40">
                                                        {linkingRowIndex === idx ? (
                                                            <div className="flex flex-col md:flex-row gap-2">
                                                                <div className="flex-1 min-w-[260px]">
                                                                    <Select
                                                                        label="Vincular con producto"
                                                                        name={`link_producto_${idx}`}
                                                                        options={productOptions}
                                                                        onChange={(id: any) => setLinkProductIdByRow(prev => ({ ...prev, [idx]: Number(id) }))}
                                                                        isSearch
                                                                        handleGetData={handleProductSearch}
                                                                        withLabel
                                                                        error={null}
                                                                        placeholder="Busca el producto interno..."
                                                                    />
                                                                </div>
                                                                <div className="flex items-end gap-2">
                                                                    <Button
                                                                        outline
                                                                        color="black"
                                                                        className="!bg-[var(--accent)] !text-white !border-none"
                                                                        onClick={() => vincularItemXml(idx)}
                                                                    >
                                                                        Vincular
                                                                    </Button>
                                                                    <Button
                                                                        outline
                                                                        color="black"
                                                                        className="!bg-gray-200 !text-gray-700 !border-none"
                                                                        onClick={() => setLinkingRowIndex(null)}
                                                                    >
                                                                        Cancelar
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() => setLinkingRowIndex(idx)}
                                                                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                                                            >
                                                                <Icon icon="solar:link-bold" width={12} />
                                                                Vincular este ítem al inventario
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                                <div className="flex gap-2 items-end">
                                                    {tieneGestionLotes && (
                                                    <div className="w-28">
                                                        <InputPro
                                                            placeholder="Lote..."
                                                            name={`lote_${idx}`}
                                                            value={item.lote || ''}
                                                            onChange={e => updateItem(idx, 'lote', e.target.value)}
                                                            autocomplete="off"
                                                        />
                                                    </div>
                                                    )}
                                                    <div className="flex-1 min-w-[140px]">
                                                        <Calendar
                                                            text=""
                                                            placeholder="F. vencimiento (opcional)"
                                                            portal
                                                            name={`venc_${idx}`}
                                                            value={item.fechaVencimiento ? moment(item.fechaVencimiento).format('DD/MM/YYYY') : ''}
                                                            onChange={(date: string) => {
                                                                if (moment(date, 'DD/MM/YYYY', true).isValid()) {
                                                                    updateItem(idx, 'fechaVencimiento', moment(date, 'DD/MM/YYYY').format('YYYY-MM-DD'));
                                                                }
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                                {multiSede && (
                                                    <div className="mt-2 flex flex-wrap items-center gap-2">
                                                        <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded border ${item.sedeId && Number(item.sedeId) !== sedeDestinoId ? 'text-blue-700 bg-blue-50 border-blue-200 dark:text-blue-300 dark:bg-blue-900/20 dark:border-blue-800/40' : 'text-gray-500 bg-gray-50 border-gray-200 dark:text-gray-400 dark:bg-slate-800 dark:border-slate-700'}`}>
                                                            <Icon icon="solar:shop-bold-duotone" width={11} />
                                                            {nombreSede(item.sedeId || sedeDestinoId) || 'Sede destino'}
                                                        </span>
                                                        <select
                                                            value={item.sedeId || sedeDestinoId || ''}
                                                            onChange={e => updateItem(idx, 'sedeId', e.target.value ? Number(e.target.value) : undefined)}
                                                            className="text-[11px] rounded-md border border-gray-200 bg-white px-1.5 py-0.5 text-gray-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-gray-300"
                                                            title="Sede a la que entra esta línea"
                                                        >
                                                            {sedesActivas.map((s: any) => (
                                                                <option key={s.id} value={s.id}>{s.nombre}</option>
                                                            ))}
                                                        </select>
                                                        {distribuyendoIdx !== idx && (
                                                            <button
                                                                type="button"
                                                                onClick={() => abrirDistribucion(idx)}
                                                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 dark:text-blue-300"
                                                                title="Repartir esta cantidad entre varias sedes"
                                                            >
                                                                <Icon icon="solar:routing-2-bold" width={12} />
                                                                Distribuir
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                                {multiSede && distribuyendoIdx === idx && (
                                                    <div className="mt-2 p-2.5 rounded-lg border border-blue-200 dark:border-blue-800/40 bg-blue-50/50 dark:bg-blue-900/10">
                                                        <div className="flex items-center justify-between mb-1.5">
                                                            <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1">
                                                                <Icon icon="solar:routing-2-bold" width={12} />
                                                                Distribuir {item.cantidad} und. entre sedes
                                                            </span>
                                                            <span className={`text-[10px] font-semibold ${Math.abs(totalDistribuido - (Number(item.cantidad) || 0)) < 0.0001 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}`}>
                                                                {totalDistribuido} / {item.cantidad}
                                                            </span>
                                                        </div>
                                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                                                            {sedesActivas.map((s: any) => (
                                                                <label key={s.id} className="flex items-center gap-2 text-[11px] text-gray-700 dark:text-gray-200">
                                                                    <span className="flex-1 truncate">{s.nombre}</span>
                                                                    <input
                                                                        type="number"
                                                                        min={0}
                                                                        step="any"
                                                                        value={distribucion[s.id] ?? ''}
                                                                        onChange={e => setDistribucion(prev => ({ ...prev, [s.id]: e.target.value === '' ? '' : Number(e.target.value) }))}
                                                                        className="w-16 rounded-md border border-gray-200 bg-white px-1.5 py-1 text-center text-xs text-gray-700 focus:border-blue-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200"
                                                                    />
                                                                </label>
                                                            ))}
                                                        </div>
                                                        <div className="mt-2 flex justify-end gap-2">
                                                            <button type="button" onClick={() => setDistribuyendoIdx(null)} className="text-[11px] font-semibold text-gray-500 hover:text-gray-700 dark:text-gray-400">Cancelar</button>
                                                            <button type="button" onClick={aplicarDistribucion} className="text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md px-2.5 py-1">Aplicar</button>
                                                        </div>
                                                    </div>
                                                )}
                                                {itemRequiereSeries(item) && (() => {
                                                    const series: string[] = (item.numerosSerie || []).filter((s: string) => String(s).trim());
                                                    const completo = series.length === Number(item.cantidad);
                                                    return (
                                                        <div className="mt-2 p-2 rounded-lg border border-violet-200 dark:border-violet-800/40 bg-violet-50/50 dark:bg-violet-900/10">
                                                            <div className="flex items-center justify-between mb-1">
                                                                <label className="text-[11px] font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1">
                                                                    <Icon icon="solar:shield-check-bold" width={12} />
                                                                    Series / IMEI (opcional)
                                                                </label>
                                                                <span className={`text-[10px] font-semibold ${completo ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400 dark:text-gray-500'}`}>
                                                                    {series.length}/{item.cantidad}
                                                                </span>
                                                            </div>
                                                            <div className="flex flex-col md:flex-row gap-2">
                                                                <textarea
                                                                    className="flex-1 min-w-[180px] text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-gray-800 dark:text-gray-100 resize-y focus:outline-none focus:ring-1 focus:ring-violet-400"
                                                                    rows={Math.min(Math.max(Number(item.cantidad) || 1, 1), 4)}
                                                                    placeholder="Una serie/IMEI por línea"
                                                                    value={(item.numerosSerie || []).join('\n')}
                                                                    onChange={e => updateItem(idx, 'numerosSerie', e.target.value.split(/[\n,]+/).map((s: string) => s.trim()).filter(Boolean))}
                                                                />
                                                                <div className="w-full md:w-28">
                                                                    <InputPro
                                                                        type="number"
                                                                        placeholder="Garantía (meses)"
                                                                        name={`garantia_${idx}`}
                                                                        value={item.garantiaMeses ?? ''}
                                                                        onChange={e => updateItem(idx, 'garantiaMeses', e.target.value === '' ? undefined : Number(e.target.value))}
                                                                        autocomplete="off"
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })()}
                                            </td>
                                            <td className="px-3 py-3 text-center">
                                                <input
                                                    type="number"
                                                    min={1}
                                                    step="any"
                                                    value={item.cantidad}
                                                    onChange={e => updateItem(idx, 'cantidad', e.target.value === '' ? '' : Number(e.target.value))}
                                                    className="w-20 rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-center text-sm text-gray-700 focus:border-violet-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200"
                                                />
                                            </td>
                                            <td className="px-3 py-3 text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <span className="text-xs text-gray-400">{simbolo}</span>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        step="any"
                                                        value={item.precioUnitario}
                                                        onChange={e => updateItem(idx, 'precioUnitario', e.target.value === '' ? '' : Number(e.target.value))}
                                                        className="w-24 rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-right text-sm text-gray-700 focus:border-violet-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200"
                                                    />
                                                </div>
                                                {puedeMarcarSinIgv(item, products) && (
                                                    <label
                                                        title="El comprobante de esta línea viene con IGV 0 (taxi, combustible, persona natural que no cobra IGV). Su monto entra tal cual y va al SIRE como adquisición no gravada."
                                                        className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-gray-500 dark:text-gray-400"
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            name={`sinIgv_${idx}`}
                                                            checked={!esGravadoItem(item)}
                                                            onChange={e => updateItem(idx, '_gravado', !e.target.checked)}
                                                            className="h-3.5 w-3.5 rounded border-gray-300 text-teal-600 focus:ring-teal-500 dark:border-slate-600 dark:bg-slate-800"
                                                        />
                                                        Sin IGV
                                                    </label>
                                                )}
                                            </td>
                                            <td className="px-3 py-3 text-right font-semibold text-gray-800 dark:text-white">{simbolo} {Number((Number(item.cantidad) || 0) * (Number(item.precioUnitario) || 0)).toFixed(2)}</td>
                                            <td className="px-3 py-3 text-center">
                                                <button type="button" onClick={() => removeItem(idx)} className="text-red-400 hover:text-red-600 dark:text-red-500 dark:hover:text-red-400 p-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                                                    <Icon icon="solar:trash-bin-trash-bold" width={16} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Resumen y Condiciones */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Resumen */}
                        <div className="p-4 rounded-xl border border-gray-200 dark:border-transparent space-y-3">
                            <h3 className="text-sm font-bold text-gray-800 dark:text-white uppercase tracking-wide">Resumen</h3>

                            {/* Toggle incluyeIgv */}
                            <button
                                type="button"
                                onClick={() => setIncluyeIgv(v => !v)}
                                className={`w-full flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-all ${incluyeIgv ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20' : 'border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800/50 hover:border-gray-300'}`}
                            >
                                <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${incluyeIgv ? 'bg-amber-500 border-amber-500' : 'border-gray-300 dark:border-slate-500'}`}>
                                    {incluyeIgv && <Icon icon="mdi:check" width={11} className="text-white" />}
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-gray-700 dark:text-gray-200 leading-none">Precios incluyen IGV</p>
                                    <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
                                        {incluyeIgv ? 'El costo neto se calculará extrayendo el IGV (÷1.18)' : 'Los precios son netos — se agrega IGV encima (×1.18)'}
                                    </p>
                                </div>
                            </button>

                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between text-gray-600 dark:text-gray-400">
                                    <span>Op. Gravada</span>
                                    <span>{simbolo} {subtotal.toFixed(2)}</span>
                                </div>
                                {opNoGravada > 0 && (
                                    <div className="flex justify-between text-gray-600 dark:text-gray-400">
                                        <span>Op. Exonerada / Inafecta</span>
                                        <span>{simbolo} {opNoGravada.toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between text-gray-600 dark:text-gray-400">
                                    <span>IGV (18%)</span>
                                    <span>{simbolo} {igv.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-lg font-bold text-gray-900 dark:text-white border-t border-gray-200 dark:border-slate-700 pt-2">
                                    <span>Total a Pagar</span>
                                    <span>{simbolo} {total.toFixed(2)}</span>
                                </div>
                                {esUSD && Number(header.tipoCambio) > 0 && (
                                    <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
                                        <span>Equivale a (TC {Number(header.tipoCambio).toFixed(3)})</span>
                                        <span>S/ {(total * Number(header.tipoCambio)).toFixed(2)}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Condiciones de Pago */}
                        <div className="p-4 rounded-xl border border-gray-200 dark:border-transparent">
                            <h3 className="text-sm font-bold text-gray-800 dark:text-white mb-3 uppercase tracking-wide">Condiciones de Pago</h3>
                            <div className="space-y-3">
                                <Select
                                    label="Condición"
                                    name="condicionPago"
                                    options={[
                                        { id: 'CONTADO', value: 'Contado' },
                                        { id: 'CREDITO', value: 'Crédito' }
                                    ]}
                                    onChange={(id, val) => {
                                        setPayment({ ...payment, condicionPago: String(id) });
                                        if (id === 'CONTADO') {
                                            setPayment(prev => ({ ...prev, condicionPago: 'CONTADO', montoPagadoInicial: total }));
                                            setCuotas([]);
                                        } else {
                                            setPayment(prev => ({ ...prev, condicionPago: 'CREDITO', montoPagadoInicial: 0 }));
                                            setCuotas([{ monto: total, fechaVencimiento: moment().add(30, 'days').format('YYYY-MM-DD') }]);
                                        }
                                    }}
                                    value={payment.condicionPago}
                                    withLabel
                                    error={null}
                                />

                                {/* Compra ya pagada con varios métodos: se muestra el desglose. */}
                                {isEdit && pagosExistentes.length > 1 && (
                                    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800/40" data-testid="pagos-existentes">
                                        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Pagada con</p>
                                        {pagosExistentes.map((pg: any) => (
                                            <div key={pg.id} className="flex justify-between text-gray-700 dark:text-gray-200">
                                                <span>{nombreMetodo(pg.metodoPago)}{pg.referencia ? ` · Op. ${pg.referencia}` : ''}</span>
                                                <span className="tabular-nums">{Number(pg.monto || 0).toFixed(2)}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {payment.condicionPago === 'CONTADO' && !pagoMixto && !(isEdit && pagosExistentes.length > 1) && (
                                    <Select
                                        label="Método de Pago"
                                        name="metodoPago"
                                        options={METODOS_PAGO_COMPRA}
                                        onChange={(id, val) => setPayment({ ...payment, metodoPagoInicial: String(id) })}
                                        value={payment.metodoPagoInicial}
                                        withLabel
                                        error={null}
                                    />
                                )}

                                {payment.condicionPago === 'CONTADO' && !isEdit && !pagoMixto && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPartes([parteVacia(payment.metodoPagoInicial || 'EFECTIVO'), parteVacia(payment.metodoPagoInicial === 'YAPE' ? 'EFECTIVO' : 'YAPE')]);
                                            setPagoMixto(true);
                                        }}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                                    >
                                        <Icon icon="solar:wallet-money-linear" width={14} />
                                        Dividir el pago en varios métodos
                                    </button>
                                )}

                                {payment.condicionPago === 'CONTADO' && !isEdit && pagoMixto && (
                                    <div className="space-y-2.5 rounded-lg border border-blue-100 bg-blue-50/40 p-3 dark:border-blue-900/30 dark:bg-blue-900/10" data-testid="pago-mixto">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300">Pago mixto</span>
                                            <button
                                                type="button"
                                                onClick={() => { setPagoMixto(false); setPayment((p) => ({ ...p, metodoPagoInicial: partes[0]?.metodo || p.metodoPagoInicial })); }}
                                                className="text-xs font-medium text-gray-500 hover:text-gray-800 hover:underline dark:text-gray-400"
                                            >
                                                Un solo método
                                            </button>
                                        </div>
                                        {partes.map((parte, idx) => {
                                            const cambiar = (c: Partial<ParteDePago>) => setPartes((ps) => ps.map((x, j) => (j === idx ? { ...x, ...c } : x)));
                                            const activas = (cuentas || []).filter((c) => c.activo);
                                            const resto = montoDelResto(total, partes);
                                            return (
                                                <div key={idx} className="space-y-2 rounded-md bg-white p-2.5 dark:bg-slate-900/60">
                                                    <div className="grid grid-cols-12 items-end gap-2">
                                                        <div className="col-span-6">
                                                            <Select
                                                                label={idx === 0 ? 'Método (el resto)' : `Método ${idx + 1}`}
                                                                name={`metodoMixto_${idx}`}
                                                                options={METODOS_PAGO_COMPRA}
                                                                onChange={(id) => cambiar({
                                                                    metodo: String(id),
                                                                    cuentaBancariaId: String(id) === 'TRANSFERENCIA' && !parte.cuentaBancariaId ? (activas[0]?.id || 0) : parte.cuentaBancariaId,
                                                                })}
                                                                value={parte.metodo}
                                                                withLabel
                                                                error={null}
                                                            />
                                                        </div>
                                                        <div className={idx === 0 ? 'col-span-6' : 'col-span-5'}>
                                                            {idx === 0 ? (
                                                                <div>
                                                                    <span className="mb-1.5 block text-[13px] font-semibold uppercase text-gray-700 dark:text-gray-300">Monto</span>
                                                                    <div className={`flex h-[42px] items-center rounded-lg border px-3 text-sm font-semibold tabular-nums ${resto < 0 ? 'border-rose-300 bg-rose-50 text-rose-600' : 'border-gray-200 bg-gray-50 text-gray-800 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-100'}`} data-testid="monto-resto">
                                                                        {resto.toFixed(2)}
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <InputPro
                                                                    type="number"
                                                                    label="Monto"
                                                                    name={`montoMixto_${idx}`}
                                                                    value={parte.monto}
                                                                    onChange={(e) => cambiar({ monto: e.target.value })}
                                                                    isLabel
                                                                    placeholder="0.00"
                                                                />
                                                            )}
                                                        </div>
                                                        {idx > 0 && (
                                                            <div className="col-span-1 pb-2">
                                                                <button
                                                                    type="button"
                                                                    aria-label="Quitar este método"
                                                                    onClick={() => {
                                                                        const quedan = partes.filter((_, j) => j !== idx);
                                                                        if (quedan.length < 2) { setPagoMixto(false); setPayment((p) => ({ ...p, metodoPagoInicial: quedan[0]?.metodo || p.metodoPagoInicial })); }
                                                                        setPartes(quedan);
                                                                    }}
                                                                    className="text-gray-400 hover:text-rose-600"
                                                                >
                                                                    <Icon icon="solar:trash-bin-minimalistic-linear" width={16} />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                    {parte.metodo === 'TRANSFERENCIA' && (
                                                        <div className="grid grid-cols-2 gap-2">
                                                            {activas.length === 0 ? (
                                                                <p className="col-span-2 text-[11px] text-amber-600 dark:text-amber-400">
                                                                    No hay cuentas bancarias registradas. Agrégalas en <strong>Mi Negocio → Cuentas Bancarias</strong>.
                                                                </p>
                                                            ) : (
                                                                <Select
                                                                    label="Banco / Cuenta"
                                                                    name={`cuentaMixto_${idx}`}
                                                                    options={activas.map((c) => ({ id: c.id, value: `${c.alias || c.banco} — ${c.numeroCuenta} (${c.moneda})` }))}
                                                                    onChange={(id) => cambiar({ cuentaBancariaId: Number(id) })}
                                                                    value={(() => { const c = activas.find((x) => x.id === parte.cuentaBancariaId); return c ? `${c.alias || c.banco} — ${c.numeroCuenta} (${c.moneda})` : ''; })()}
                                                                    withLabel
                                                                    error={null}
                                                                />
                                                            )}
                                                            <InputPro
                                                                autocomplete="off"
                                                                label="N° de Operación"
                                                                name={`operacionMixto_${idx}`}
                                                                value={parte.numeroOperacion}
                                                                onChange={(e) => cambiar({ numeroOperacion: e.target.value })}
                                                                isLabel
                                                                placeholder="Ej: 00123456"
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                        <div className="flex items-center justify-between pt-0.5">
                                            <button
                                                type="button"
                                                onClick={() => setPartes((ps) => [...ps, parteVacia('TARJETA')])}
                                                className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                                            >
                                                + Agregar método
                                            </button>
                                            <span className="text-xs text-gray-500 dark:text-gray-400">
                                                Solo lo de <strong>Efectivo</strong> sale de la caja.
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Pago por banco: cuenta + N° de operación.
                                    Al editar una compra ya inscrita también se muestra
                                    (aunque sea a crédito) para poder corregir el N° de
                                    operación del pago inicial con el del estado de cuenta. */}
                                {(payment.condicionPago === 'CONTADO' || isEdit) && !pagoMixto && !(isEdit && pagosExistentes.length > 1) && payment.metodoPagoInicial === 'TRANSFERENCIA' && (
                                    <div className="space-y-3 rounded-lg bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 p-3">
                                        {(cuentas || []).filter((c) => c.activo).length === 0 ? (
                                            <p className="text-[11px] text-amber-600 dark:text-amber-400">
                                                No hay cuentas bancarias registradas. Agrégalas en <strong>Mi Negocio → Cuentas Bancarias</strong> para elegir el banco.
                                            </p>
                                        ) : (
                                            <Select
                                                label="Banco / Cuenta"
                                                name="cuentaBancaria"
                                                options={(cuentas || []).filter((c) => c.activo).map((c) => ({ id: c.id, value: `${c.alias || c.banco} — ${c.numeroCuenta} (${c.moneda})` }))}
                                                onChange={(id) => setPayment((p) => ({ ...p, cuentaBancariaId: Number(id) }))}
                                                value={(() => { const c = (cuentas || []).find((x) => x.id === payment.cuentaBancariaId); return c ? `${c.alias || c.banco} — ${c.numeroCuenta} (${c.moneda})` : ''; })()}
                                                withLabel
                                                error={null}
                                            />
                                        )}
                                        <InputPro
                                            autocomplete="off"
                                            label="N° de Operación"
                                            name="numeroOperacion"
                                            value={payment.numeroOperacion}
                                            onChange={(e) => setPayment({ ...payment, numeroOperacion: e.target.value })}
                                            isLabel
                                            placeholder="Ej: 00123456"
                                        />
                                    </div>
                                )}

                                {payment.condicionPago === 'CREDITO' && (
                                    <div className="space-y-3">
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Cuotas</span>
                                            <button
                                                onClick={() => setCuotas([...cuotas, { monto: 0, fechaVencimiento: moment().add(30 * (cuotas.length + 1), 'days').format('YYYY-MM-DD') }])}
                                                className="text-blue-600 dark:text-blue-400 text-xs hover:underline font-medium"
                                                type="button"
                                            >
                                                + Agregar
                                            </button>
                                        </div>
                                        {cuotas.map((cuota, idx) => (
                                            <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                                                <div className="col-span-5">
                                                    <Calendar
                                                        text={`Vencimiento ${idx + 1}`}
                                                        portal
                                                        name={`fechaVencimiento_${idx}`}
                                                        onChange={(date: string) => {
                                                            if (moment(date, 'DD/MM/YYYY', true).isValid()) {
                                                                const newCuotas = [...cuotas];
                                                                newCuotas[idx].fechaVencimiento = moment(date, 'DD/MM/YYYY').format('YYYY-MM-DD');
                                                                setCuotas(newCuotas);
                                                            }
                                                        }}
                                                    />
                                                </div>
                                                <div className="col-span-6">
                                                    <InputPro
                                                        type="number"
                                                        label={`Monto ${idx + 1}`}
                                                        name={`monto_${idx}`}
                                                        value={cuota.monto}
                                                        onChange={(e) => {
                                                            const newCuotas = [...cuotas];
                                                            newCuotas[idx].monto = Number(e.target.value);
                                                            setCuotas(newCuotas);
                                                        }}
                                                        isLabel
                                                        autocomplete="off"
                                                    />
                                                </div>
                                                <div className="col-span-1 flex items-end pb-2">
                                                    <button onClick={() => {
                                                        const newCuotas = [...cuotas];
                                                        newCuotas.splice(idx, 1);
                                                        setCuotas(newCuotas);
                                                    }} className="text-red-500 hover:text-red-700 p-1">
                                                        <Icon icon="solar:trash-bin-trash-bold" width={16} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                        <div className="text-xs text-right text-gray-500 dark:text-gray-400 font-medium">
                                            Total Cuotas: {simbolo} {cuotas.reduce((acc, c) => acc + (Number(c.monto) || 0), 0).toFixed(2)}
                                        </div>
                                        {Math.abs(total - cuotas.reduce((acc, c) => acc + (Number(c.monto) || 0), 0)) > 0.01 && (
                                            <div className="text-xs text-red-500 dark:text-red-400 font-bold text-center p-2 bg-red-50 dark:bg-red-900/20 rounded-lg border dark:border-red-900/30">
                                                ⚠️ Las cuotas no suman el total
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3 justify-end pt-4 border-t border-gray-200 dark:border-slate-800">
                        <Button color="gray" onClick={onClose} type="button">Cancelar</Button>
                        <Button outline color="black" onClick={handleSubmit} className="!bg-emerald-500 !text-white !border-none shadow-md shadow-emerald-200 dark:shadow-emerald-900/20 hover:opacity-90">{isEdit ? 'Guardar Cambios' : 'Guardar Compra'}</Button>
                    </div>
                </div>
            </form>
            <ModalConfirm
                isOpenModal={showConfirmUnlinked}
                setIsOpenModal={setShowConfirmUnlinked}
                title="Hay líneas sin producto"
                information={`Estas líneas no están vinculadas a un producto y NO sumarán stock: ${items.filter(i => i._sinVincular).map((i: any) => `"${String(i.descripcion || '').slice(0, 60)}"`).join(', ')}. Vincúlalas con su producto (botón de vincular en la línea), o si es un gasto marca "Compra de consumo propio". ¿Guardar igual?`}
                confirmText="Sí, guardar compra"
                confirmSubmit={confirmGuardarConSinVincular}
            />
        </Modal>
    );
};

export default ModalNuevaCompra;
