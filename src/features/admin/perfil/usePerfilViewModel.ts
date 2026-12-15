import { useState, useEffect, useMemo, useRef } from 'react';
import { get, patch, post } from '@/utils/fetch';
import useAlertStore from '@/zustand/alert';
import useEmpresasStore from '@/zustand/empresas';
import { useAuthStore } from '@/zustand/auth';
import { guardarTokensRenovados } from '@/utils/sesionTokens';
import { payloadSire, payloadSunatValidez } from './credencialesSunat';
import React from 'react';

type WhatsAppProvider = 'PLATFORM' | 'EMPRESA' | 'DISABLED';

interface WhatsAppSettingsForm {
    provider: WhatsAppProvider;
    phoneNumberId: string;
    businessId: string;
    apiToken: string;
    activo: boolean;
}

interface PerfilData {
    id: number; nombre: string; email: string; rol: string; celular?: string; telefono?: string;
    empresaId: number; estado: string; fechaCreacion: string; fechaActualizacion: string;
    empresa: { id: number; razonSocial: string; nombreComercial: string; paginaWeb?: string | null; direccion: string; logo?: string; ruc: string; tipoEmpresa: string; fechaCreacion: string; fechaActivacion?: string; fechaExpiracion?: string; usaCodigoBarrasManual?: boolean | null; usarPrecioLoteFefo?: boolean | null; permitirVentaSinStock?: boolean | null; leyAmazonia?: boolean | null; cobranzaCampo?: boolean | null; mostrarQrSunat?: boolean | null; formatoImpresionDefault?: string | null; imprimirAutomatico?: boolean | null; permitirFechaAnteriorEnSerie?: boolean | null; mostrarMarcaSistema?: boolean | null; preciosSinIgv?: boolean | null; mostrarUsuarioPdf?: boolean | null; cotizMostrarEmail?: boolean | null; cotizMostrarCuentas?: boolean | null; cotizMostrarRazonSocial?: boolean | null; cotizMostrarDetraccion?: boolean | null; ticketLogoSize?: number | null; directorTecnico?: string | null; sunatClientId?: string | null; /** Nunca el valor real: el backend manda un marcador si hay uno guardado. */ sunatClientSecret?: string | null; tieneSunatClientSecret?: boolean; tieneSireClientSecret?: boolean; sireClientId?: string | null; sireUsuarioSol?: string | null; tieneSireClaveSol?: boolean; regimenTributario?: string | null; whatsappProvider?: WhatsAppProvider | null; whatsappPhoneNumberId?: string | null; whatsappBusinessId?: string | null; whatsappActivo?: boolean | null; whatsappApiTokenConfigured?: boolean; shalomEmail?: string | null; shalomConfigured?: boolean; rubro: { id: number; nombre: string; descripcion: string }; plan: { id: number; nombre: string; descripcion: string; costo: number; duracionDias: number; tipoFacturacion: string; esPrueba: boolean; activo: boolean; tieneGestionLotes: boolean }; departamento?: string; provincia?: string; distrito?: string; ubicacion?: { codigo: string; departamento: string; provincia: string; distrito: string } };
}

const whatsappFormFromPerfil = (perfil: PerfilData): WhatsAppSettingsForm => ({
    provider: perfil.empresa?.whatsappProvider || 'PLATFORM',
    phoneNumberId: perfil.empresa?.whatsappPhoneNumberId || '',
    businessId: perfil.empresa?.whatsappBusinessId || '',
    apiToken: '',
    activo: perfil.empresa?.whatsappActivo ?? true,
});

export const usePerfilViewModel = () => {
    const [perfil, setPerfil] = useState<PerfilData | null>(null);
    const [loading, setLoading] = useState(true);
    const [passwordForm, setPasswordForm] = useState({ actual: '', nueva: '', confirmar: '' });
    const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
    const [savingPassword, setSavingPassword] = useState(false);
    const [savingBarcodeConfig, setSavingBarcodeConfig] = useState(false);
    const [savingFefoPriceConfig, setSavingFefoPriceConfig] = useState(false);
    const [savingVentaSinStockConfig, setSavingVentaSinStockConfig] = useState(false);
    const [savingCotizConfig, setSavingCotizConfig] = useState(false);
    const [savingImpresionConfig, setSavingImpresionConfig] = useState(false);
    const [savingDirectorTecnico, setSavingDirectorTecnico] = useState(false);
    const [savingSunatValidez, setSavingSunatValidez] = useState(false);
    const [savingWhatsAppConfig, setSavingWhatsAppConfig] = useState(false);
    const [whatsAppForm, setWhatsAppForm] = useState<WhatsAppSettingsForm>({
        provider: 'PLATFORM',
        phoneNumberId: '',
        businessId: '',
        apiToken: '',
        activo: true,
    });
    // Información personal editable (usuario) + página web (empresa)
    const [personalForm, setPersonalForm] = useState({ nombre: '', celular: '', telefono: '', paginaWeb: '' });
    const [savingPersonal, setSavingPersonal] = useState(false);
    const [usageStats, setUsageStats] = useState<any>(null);
    const fefoToggleInFlight = useRef(false);
    const barcodeToggleInFlight = useRef(false);
    const ventaSinStockToggleInFlight = useRef(false);
    const cobranzaCampoToggleInFlight = useRef(false);
    const [savingCobranzaCampoConfig, setSavingCobranzaCampoConfig] = useState(false);
    const { alert } = useAlertStore();

    useEffect(() => { cargarPerfil(); cargarUsageStats(); }, []);

    const cargarPerfil = async () => {
        try {
            setLoading(true);
            const response: any = await get('auth/perfil');
            if (response.code === 1) {
                setPerfil(response.data);
                setWhatsAppForm(whatsappFormFromPerfil(response.data));
                setPersonalForm({
                    nombre: response.data?.nombre ?? '',
                    celular: response.data?.celular ?? '',
                    telefono: response.data?.telefono ?? '',
                    paginaWeb: response.data?.empresa?.paginaWeb ?? '',
                });
            }
            else alert('Error al cargar el perfil', 'error');
        } catch { alert('Error al cargar el perfil', 'error'); }
        finally { setLoading(false); }
    };

    const handleBarcodeToggle = async (enabled: boolean) => {
        if (savingBarcodeConfig || barcodeToggleInFlight.current) return;
        if (Boolean(perfil?.empresa?.usaCodigoBarrasManual) === enabled) return;
        try {
            barcodeToggleInFlight.current = true;
            setSavingBarcodeConfig(true);
            await useEmpresasStore.getState().actualizarMiEmpresa({ usaCodigoBarrasManual: enabled });
            setPerfil(prev => {
                if (!prev) return prev;
                return { ...prev, empresa: { ...prev.empresa, usaCodigoBarrasManual: enabled } };
            });
            useAuthStore.setState(state => ({
                auth: state.auth ? { ...state.auth, empresa: { ...(state.auth as any).empresa, usaCodigoBarrasManual: enabled } } : state.auth,
            }));
            useAlertStore.getState().alert('Configuración de código de barras actualizada', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo actualizar la configuración', 'error');
        } finally {
            barcodeToggleInFlight.current = false;
            setSavingBarcodeConfig(false);
        }
    };

    const handleCotizToggle = async (
        campo: 'cotizMostrarEmail' | 'cotizMostrarCuentas' | 'cotizMostrarRazonSocial' | 'cotizMostrarDetraccion',
        enabled: boolean,
    ) => {
        if (savingCotizConfig) return;
        if (Boolean((perfil?.empresa as any)?.[campo] ?? true) === enabled) return;
        try {
            setSavingCotizConfig(true);
            await useEmpresasStore.getState().actualizarMiEmpresa({ [campo]: enabled } as any);
            setPerfil(prev => (prev ? { ...prev, empresa: { ...prev.empresa, [campo]: enabled } } : prev));
            // Reflejar también en el store de auth (de ahí lee la cotización el formato)
            useAuthStore.setState(state => ({
                auth: state.auth ? { ...state.auth, empresa: { ...(state.auth as any).empresa, [campo]: enabled } } : state.auth,
            }));
            useAlertStore.getState().alert('Configuración de cotización actualizada', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo actualizar la configuración', 'error');
        } finally {
            setSavingCotizConfig(false);
        }
    };

    /**
     * Preferencias de impresión de comprobantes: QR de SUNAT al pie, formato
     * preseleccionado (TICKET/A4/A5), impresión automática al emitir y marca del
     * sistema al pie. Todas viven en la empresa, así que se guardan igual y se
     * reflejan en el store de auth — de ahí las leen la impresión web y el POS.
     * No pasa por `handleControlFlagToggle` porque `mostrarMarcaSistema` es
     * true por defecto (null/undefined) y el formato es un string.
     */
    const handleImpresionConfig = async (
        campo: 'mostrarQrSunat' | 'formatoImpresionDefault' | 'imprimirAutomatico' | 'mostrarMarcaSistema' | 'mostrarUsuarioPdf' | 'permitirFechaAnteriorEnSerie',
        valor: boolean | string,
    ) => {
        if (savingImpresionConfig) return;
        if ((perfil?.empresa as any)?.[campo] === valor) return;
        try {
            setSavingImpresionConfig(true);
            await useEmpresasStore.getState().actualizarMiEmpresa({ [campo]: valor } as any);
            setPerfil(prev => (prev ? { ...prev, empresa: { ...prev.empresa, [campo]: valor } } : prev));
            useAuthStore.setState(state => ({
                auth: state.auth ? { ...state.auth, empresa: { ...(state.auth as any).empresa, [campo]: valor } } : state.auth,
            }));
            const mensajes: Record<string, string> = {
                mostrarQrSunat: valor
                    ? 'El QR de SUNAT se imprimirá en tus comprobantes'
                    : 'El QR de SUNAT ya no se imprimirá',
                mostrarMarcaSistema: valor
                    ? 'La marca del sistema volverá a salir al pie de tus comprobantes'
                    : 'La marca del sistema ya no saldrá en tus comprobantes',
                mostrarUsuarioPdf: valor
                    ? 'El usuario volverá a salir al pie de tus documentos'
                    : 'El usuario ya no saldrá al pie de tus documentos',
                imprimirAutomatico: valor
                    ? 'Al emitir se abrirá la impresión automáticamente'
                    : 'Al emitir podrás elegir el formato antes de imprimir',
                permitirFechaAnteriorEnSerie: valor
                    ? 'Ahora podrás emitir con fecha anterior dentro de una serie'
                    : 'La serie volverá a exigir fechas en orden',
                formatoImpresionDefault: `Formato de impresión por defecto: ${String(valor)}`,
            };
            useAlertStore.getState().alert(mensajes[campo], 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo actualizar la configuración', 'error');
        } finally {
            setSavingImpresionConfig(false);
        }
    };

    // Flags de control interno (aprobación de gastos/compras, caja obligatoria):
    // un solo handler genérico, mismo patrón optimista que los toggles de arriba.
    const [savingControlFlag, setSavingControlFlag] = useState<string | null>(null);
    const controlFlagInFlight = useRef(false);
    const handleControlFlagToggle = async (
        flag: 'requiereAprobacionGastos' | 'requiereAprobacionCompras' | 'requiereCajaParaEmitir' | 'catalogoPorSede' | 'posMantenerBusqueda' | 'posExigirCpeMedioPago' | 'cajaPrellenarMontosCierre' | 'preciosSinIgv' | 'creditoNotasSinVencimiento' | 'nroOperacionUnico' | 'preventaEnPedidos' | 'envioPesoMedidas'
            // Ventas y cobranza (Perfil): opciones por empresa, apagadas por defecto.
            | 'notaCobranzaDetalle' | 'adelantoConVoucher' | 'agenciasPropiasActivo' | 'productoDatosLogisticosPos' | 'whatsappBotonesNota' | 'filtrosFechaRapidos' | 'fotosDespachoObligatorias',
        enabled: boolean,
    ) => {
        if (savingControlFlag || controlFlagInFlight.current) return;
        if (Boolean((perfil?.empresa as any)?.[flag]) === enabled) return;
        try {
            controlFlagInFlight.current = true;
            setSavingControlFlag(flag);
            await useEmpresasStore.getState().actualizarMiEmpresa({ [flag]: enabled } as any);
            setPerfil(prev => (prev ? { ...prev, empresa: { ...prev.empresa, [flag]: enabled } } : prev));
            useAuthStore.setState(state => ({
                auth: state.auth ? { ...state.auth, empresa: { ...(state.auth as any).empresa, [flag]: enabled } } : state.auth,
            }));
            useAlertStore.getState().alert('Configuración actualizada', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo actualizar la configuración', 'error');
        } finally {
            controlFlagInFlight.current = false;
            setSavingControlFlag(null);
        }
    };

    // POS: comprobante con el que arranca cada venta (por empresa). Mismo patrón
    // optimista que los flags de control.
    const [savingPosComprobanteDefault, setSavingPosComprobanteDefault] = useState(false);
    const handlePosComprobanteDefaultChange = async (valor: 'MANTENER_ULTIMO' | 'NOTA_DE_VENTA' | 'BOLETA' | 'FACTURA') => {
        if (savingPosComprobanteDefault) return;
        if (String((perfil?.empresa as any)?.posComprobanteDefault || 'MANTENER_ULTIMO') === valor) return;
        try {
            setSavingPosComprobanteDefault(true);
            await useEmpresasStore.getState().actualizarMiEmpresa({ posComprobanteDefault: valor } as any);
            setPerfil(prev => (prev ? { ...prev, empresa: { ...prev.empresa, posComprobanteDefault: valor } } : prev));
            useAuthStore.setState(state => ({
                auth: state.auth ? { ...state.auth, empresa: { ...(state.auth as any).empresa, posComprobanteDefault: valor } } : state.auth,
            }));
            useAlertStore.getState().alert('Configuración actualizada', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo actualizar la configuración', 'error');
        } finally {
            setSavingPosComprobanteDefault(false);
        }
    };

    // Criterio del IGV en el Análisis Financiero (por empresa): mismo patrón
    // optimista que los flags de control.
    const [savingCriterioIgv, setSavingCriterioIgv] = useState(false);
    const handleCriterioIgvChange = async (valor: 'ELECTRONICOS' | 'TODOS' | 'NINGUNO') => {
        if (savingCriterioIgv) return;
        if (String((perfil?.empresa as any)?.criterioIgvVentas || 'ELECTRONICOS') === valor) return;
        try {
            setSavingCriterioIgv(true);
            await useEmpresasStore.getState().actualizarMiEmpresa({ criterioIgvVentas: valor } as any);
            setPerfil(prev => (prev ? { ...prev, empresa: { ...prev.empresa, criterioIgvVentas: valor } } : prev));
            useAuthStore.setState(state => ({
                auth: state.auth ? { ...state.auth, empresa: { ...(state.auth as any).empresa, criterioIgvVentas: valor } } : state.auth,
            }));
            useAlertStore.getState().alert('Criterio del IGV actualizado: el Análisis Financiero ya se calcula con esta regla', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo actualizar la configuración', 'error');
        } finally {
            setSavingCriterioIgv(false);
        }
    };

    const handleFefoPriceToggle = async (enabled: boolean) => {
        if (savingFefoPriceConfig || fefoToggleInFlight.current) return;
        if (Boolean(perfil?.empresa?.usarPrecioLoteFefo) === enabled) return;
        try {
            fefoToggleInFlight.current = true;
            setSavingFefoPriceConfig(true);
            await useEmpresasStore.getState().actualizarMiEmpresa({ usarPrecioLoteFefo: enabled });
            setPerfil(prev => {
                if (!prev) return prev;
                return { ...prev, empresa: { ...prev.empresa, usarPrecioLoteFefo: enabled } };
            });
            useAuthStore.setState(state => ({
                auth: state.auth ? { ...state.auth, empresa: { ...(state.auth as any).empresa, usarPrecioLoteFefo: enabled } } : state.auth,
            }));
            useAlertStore.getState().alert('Configuración de precio FEFO actualizada', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo actualizar la configuración FEFO', 'error');
        } finally {
            fefoToggleInFlight.current = false;
            setSavingFefoPriceConfig(false);
        }
    };

    const handleVentaSinStockToggle = async (enabled: boolean) => {
        if (savingVentaSinStockConfig || ventaSinStockToggleInFlight.current) return;
        if (Boolean(perfil?.empresa?.permitirVentaSinStock) === enabled) return;
        try {
            ventaSinStockToggleInFlight.current = true;
            setSavingVentaSinStockConfig(true);
            await useEmpresasStore.getState().actualizarMiEmpresa({ permitirVentaSinStock: enabled });
            setPerfil(prev => (prev ? { ...prev, empresa: { ...prev.empresa, permitirVentaSinStock: enabled } } : prev));
            useAuthStore.setState(state => ({
                auth: state.auth ? { ...state.auth, empresa: { ...(state.auth as any).empresa, permitirVentaSinStock: enabled } } : state.auth,
            }));
            useAlertStore.getState().alert('Configuración de venta sin stock actualizada', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo actualizar la configuración de venta sin stock', 'error');
        } finally {
            ventaSinStockToggleInFlight.current = false;
            setSavingVentaSinStockConfig(false);
        }
    };

    // Ley de Amazonía (Ley 27037): añade a los comprobantes la leyenda 2000 del
    // Catálogo 52 que SUNAT espera para sustentar la exoneración del IGV.
    const [savingLeyAmazonia, setSavingLeyAmazonia] = useState(false);
    const leyAmazoniaInFlight = useRef(false);
    const handleLeyAmazoniaToggle = async (enabled: boolean) => {
        if (savingLeyAmazonia || leyAmazoniaInFlight.current) return;
        if (Boolean((perfil?.empresa as any)?.leyAmazonia) === enabled) return;
        try {
            leyAmazoniaInFlight.current = true;
            setSavingLeyAmazonia(true);
            await useEmpresasStore.getState().actualizarMiEmpresa({ leyAmazonia: enabled } as any);
            setPerfil(prev => (prev ? { ...prev, empresa: { ...prev.empresa, leyAmazonia: enabled } } : prev));
            useAuthStore.setState(state => ({
                auth: state.auth ? { ...state.auth, empresa: { ...(state.auth as any).empresa, leyAmazonia: enabled } } : state.auth,
            }));
            useAlertStore.getState().alert(
                enabled
                    ? 'Ley de Amazonía activada: tus comprobantes llevarán la leyenda de SUNAT'
                    : 'Ley de Amazonía desactivada',
                'success',
            );
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo actualizar la configuración', 'error');
        } finally {
            leyAmazoniaInFlight.current = false;
            setSavingLeyAmazonia(false);
        }
    };

    const handleCobranzaCampoToggle = async (enabled: boolean) => {
        if (savingCobranzaCampoConfig || cobranzaCampoToggleInFlight.current) return;
        if (Boolean(perfil?.empresa?.cobranzaCampo) === enabled) return;
        try {
            cobranzaCampoToggleInFlight.current = true;
            setSavingCobranzaCampoConfig(true);
            await useEmpresasStore.getState().actualizarMiEmpresa({ cobranzaCampo: enabled });
            setPerfil(prev => (prev ? { ...prev, empresa: { ...prev.empresa, cobranzaCampo: enabled } } : prev));
            useAuthStore.setState(state => ({
                auth: state.auth ? { ...state.auth, empresa: { ...(state.auth as any).empresa, cobranzaCampo: enabled } } : state.auth,
            }));
            useAlertStore.getState().alert('Configuración de cobranza en campo actualizada', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo actualizar la configuración', 'error');
        } finally {
            cobranzaCampoToggleInFlight.current = false;
            setSavingCobranzaCampoConfig(false);
        }
    };

    // Observaciones por defecto de la venta (texto fijo del ticket para todas las cajas).
    const [ventaObsDefault, setVentaObsDefault] = useState('');
    const [savingVentaObs, setSavingVentaObs] = useState(false);
    useEffect(() => {
        setVentaObsDefault(String((perfil?.empresa as any)?.ventaObservacionesDefault || ''));
    }, [(perfil?.empresa as any)?.ventaObservacionesDefault]); // eslint-disable-line react-hooks/exhaustive-deps
    const ventaObsDirty = ventaObsDefault.trim() !== String((perfil?.empresa as any)?.ventaObservacionesDefault || '').trim();
    const handleVentaObsSave = async () => {
        if (savingVentaObs || !ventaObsDirty) return;
        const valor = ventaObsDefault.trim();
        try {
            setSavingVentaObs(true);
            await useEmpresasStore.getState().actualizarMiEmpresa({ ventaObservacionesDefault: valor } as any);
            setPerfil((prev: any) => (prev ? { ...prev, empresa: { ...prev.empresa, ventaObservacionesDefault: valor || null } } : prev));
            useAuthStore.setState(state => ({
                auth: state.auth ? { ...state.auth, empresa: { ...(state.auth as any).empresa, ventaObservacionesDefault: valor || null } } : state.auth,
            }));
            useAlertStore.getState().alert(valor ? 'Las observaciones saldrán en todas las ventas nuevas' : 'Observaciones por defecto eliminadas', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo guardar', 'error');
        } finally {
            setSavingVentaObs(false);
        }
    };

    const [savingTicketLogoSize, setSavingTicketLogoSize] = useState(false);
    const logoSizeRef = useRef(false);

    const handleTicketLogoSizeChange = async (size: number) => {
        if (logoSizeRef.current) return;
        try {
            logoSizeRef.current = true;
            setSavingTicketLogoSize(true);
            await useEmpresasStore.getState().actualizarMiEmpresa({ ticketLogoSize: size });
            setPerfil((prev: any) => {
                if (!prev) return prev;
                return { ...prev, empresa: { ...prev.empresa, ticketLogoSize: size } };
            });
            useAlertStore.getState().alert('Tamaño de logo actualizado', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || 'Error al actualizar tamaño', 'error');
        } finally {
            logoSizeRef.current = false;
            setSavingTicketLogoSize(false);
        }
    };

    const cargarUsageStats = async () => {
        try {
            const response: any = await get('comprobante/usage');
            if (response?.data) setUsageStats(response.data);
            else if (response && !response.error) setUsageStats(response);
        } catch { }
    };

    const formatearFecha = (fecha: string) => new Date(fecha).toLocaleDateString('es-PE', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const formatearFechaSolo = (fecha: string) => new Date(fecha).toLocaleDateString('es-PE', { year: 'numeric', month: 'long', day: 'numeric' });

    const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.[0]) {
            try {
                await useEmpresasStore.getState().actualizarMiEmpresa({ logo: e.target.files[0] });
                useAlertStore.getState().alert('Logo actualizado correctamente', 'success');
                cargarPerfil();
            } catch { useAlertStore.getState().alert('Error al actualizar logo', 'error'); }
        }
    };

    const obtenerEstadoSuscripcion = () => {
        if (!perfil?.empresa.fechaExpiracion) return 'Sin información';
        const fechaExp = new Date(perfil.empresa.fechaExpiracion);
        const hoy = new Date();
        if (fechaExp < hoy) return 'Expirada';
        const dias = Math.ceil((fechaExp.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
        return dias <= 7 ? `Expira en ${dias} días` : 'Activa';
    };

    const obtenerColorEstado = () => {
        const estado = obtenerEstadoSuscripcion();
        if (estado === 'Expirada') return 'text-red-600 bg-red-100';
        if (estado.includes('Expira en')) return 'text-orange-600 bg-orange-100';
        return 'text-green-600 bg-green-100';
    };

    const handleDirectorTecnicoSave = async (valor: string, onDone?: () => void) => {
        if (savingDirectorTecnico) return;
        try {
            setSavingDirectorTecnico(true);
            await useEmpresasStore.getState().actualizarMiEmpresa({ directorTecnico: valor });
            setPerfil(prev => {
                if (!prev) return prev;
                return { ...prev, empresa: { ...prev.empresa, directorTecnico: valor } };
            });
            onDone?.();
            useAlertStore.getState().alert('Director Técnico actualizado', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo actualizar el Director Técnico', 'error');
        } finally {
            setSavingDirectorTecnico(false);
        }
    };

    const handleSunatValidezSave = async (
        clientId: string,
        clientSecret: string,
        onDone?: () => void,
    ) => {
        if (savingSunatValidez) return;
        try {
            setSavingSunatValidez(true);
            // El secret solo viaja si se escribió uno: vacío conserva el guardado
            // (el backend nunca lo devuelve, así que no hay valor que reenviar).
            const secret = clientSecret.trim();
            await useEmpresasStore.getState().actualizarMiEmpresa(payloadSunatValidez(clientId, clientSecret) as any);
            setPerfil(prev => {
                if (!prev) return prev;
                return { ...prev, empresa: { ...prev.empresa, sunatClientId: clientId, tieneSunatClientSecret: Boolean(prev.empresa.tieneSunatClientSecret || secret) } };
            });
            onDone?.();
            useAlertStore.getState().alert('Credenciales de Consulta de Validez SUNAT guardadas', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudieron guardar las credenciales', 'error');
        } finally {
            setSavingSunatValidez(false);
        }
    };

    // ── SIRE (API de SUNAT) ──────────────────────────────────────────────────
    // Credenciales aparte de las de Consulta de Validez: el SIRE exige además
    // el usuario y la clave SOL (la clave se guarda cifrada y nunca vuelve).
    const [savingSire, setSavingSire] = useState(false);
    const [probandoSire, setProbandoSire] = useState(false);
    const [sireEstado, setSireEstado] = useState<{
        configurado: boolean;
        falta: string[];
        usuarioSol: string | null;
        clientId: string | null;
    } | null>(null);

    const cargarEstadoSire = async () => {
        const resp = await get<{
            configurado: boolean;
            falta: string[];
            usuarioSol: string | null;
            clientId: string | null;
        }>('contabilidad/sire/estado-conexion');
        if (resp.data) setSireEstado(resp.data);
    };

    const handleSireSave = async (datos: {
        clientId: string;
        clientSecret: string;
        usuarioSol: string;
        claveSol: string;
    }) => {
        if (savingSire) return;
        try {
            setSavingSire(true);
            // Secret y clave SOL solo viajan si se escribieron: vacío conserva lo
            // guardado (antes el secret vacío lo borraba).
            const secret = datos.clientSecret.trim();
            await useEmpresasStore.getState().actualizarMiEmpresa(payloadSire(datos) as any);
            setPerfil(prev => (prev ? {
                ...prev,
                empresa: {
                    ...prev.empresa,
                    sireClientId: datos.clientId.trim() || null,
                    sireUsuarioSol: datos.usuarioSol.trim() || null,
                    tieneSireClientSecret: Boolean(prev.empresa.tieneSireClientSecret || secret),
                    tieneSireClaveSol: Boolean(prev.empresa.tieneSireClaveSol || datos.claveSol),
                },
            } : prev));
            await cargarEstadoSire();
            useAlertStore.getState().alert('Credenciales del SIRE guardadas', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudieron guardar las credenciales del SIRE', 'error');
        } finally {
            setSavingSire(false);
        }
    };

    const handleSireProbar = async () => {
        if (probandoSire) return;
        try {
            setProbandoSire(true);
            const resp = await post<{ ok: boolean; mensaje: string; detalle?: string }>(
                'contabilidad/sire/probar-conexion',
                {},
            );
            const d = resp.data;
            if (resp.error || !d) {
                useAlertStore.getState().alert(resp.error ?? 'No se pudo probar la conexión', 'error');
                return;
            }
            useAlertStore
                .getState()
                .alert(d.ok ? d.mensaje : `${d.mensaje}${d.detalle ? ` ${d.detalle}` : ''}`, d.ok ? 'success' : 'warning');
        } finally {
            setProbandoSire(false);
        }
    };

    const whatsappConfigDirty = useMemo(() => {
        if (!perfil || !perfil.empresa) return false;
        const initial = whatsappFormFromPerfil(perfil);
        return (
            whatsAppForm.provider !== initial.provider ||
            whatsAppForm.phoneNumberId !== initial.phoneNumberId ||
            whatsAppForm.businessId !== initial.businessId ||
            whatsAppForm.activo !== initial.activo ||
            whatsAppForm.apiToken.trim().length > 0
        );
    }, [perfil, whatsAppForm]);

    const setWhatsAppProvider = (provider: WhatsAppProvider) => {
        setWhatsAppForm(prev => ({
            ...prev,
            provider,
            activo: provider !== 'DISABLED',
        }));
    };

    const updateWhatsAppField = (field: keyof Omit<WhatsAppSettingsForm, 'provider' | 'activo'>, value: string) => {
        setWhatsAppForm(prev => ({ ...prev, [field]: value }));
    };

    const handleWhatsAppConfigSave = async () => {
        if (!perfil || savingWhatsAppConfig) return;

        const token = whatsAppForm.apiToken.trim();
        const phoneNumberId = whatsAppForm.phoneNumberId.trim();
        const businessId = whatsAppForm.businessId.trim();

        if (whatsAppForm.provider === 'EMPRESA' && !phoneNumberId) {
            useAlertStore.getState().alert('Ingresa el Phone Number ID de Meta', 'error');
            return;
        }

        if (whatsAppForm.provider === 'EMPRESA' && !perfil.empresa.whatsappApiTokenConfigured && !token) {
            useAlertStore.getState().alert('Ingresa el token permanente de WhatsApp Cloud API', 'error');
            return;
        }

        try {
            setSavingWhatsAppConfig(true);
            const payload: {
                whatsappProvider: WhatsAppProvider;
                whatsappPhoneNumberId?: string | null;
                whatsappBusinessId?: string | null;
                whatsappApiToken?: string;
                whatsappActivo: boolean;
            } = {
                whatsappProvider: whatsAppForm.provider,
                whatsappPhoneNumberId: phoneNumberId || null,
                whatsappBusinessId: businessId || null,
                whatsappActivo: whatsAppForm.provider !== 'DISABLED',
            };

            if (token) payload.whatsappApiToken = token;

            await useEmpresasStore.getState().actualizarMiEmpresa(payload);

            setPerfil(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    empresa: {
                        ...prev.empresa,
                        whatsappProvider: whatsAppForm.provider,
                        whatsappPhoneNumberId: phoneNumberId || null,
                        whatsappBusinessId: businessId || null,
                        whatsappActivo: whatsAppForm.provider !== 'DISABLED',
                        whatsappApiTokenConfigured: prev.empresa.whatsappApiTokenConfigured || Boolean(token),
                    },
                };
            });

            setWhatsAppForm(prev => ({ ...prev, apiToken: '', activo: prev.provider !== 'DISABLED' }));
            useAlertStore.getState().alert('Configuración de WhatsApp actualizada', 'success');
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : 'No se pudo actualizar WhatsApp';
            useAlertStore.getState().alert(message, 'error');
        } finally {
            setSavingWhatsAppConfig(false);
        }
    };

    // ── Información personal (nombre/celular/teléfono) + página web de la empresa ──
    const updatePersonalField = (field: 'nombre' | 'celular' | 'telefono' | 'paginaWeb', value: string) => {
        setPersonalForm(prev => ({ ...prev, [field]: value }));
    };

    const personalDirty = useMemo(() => {
        if (!perfil) return false;
        return (
            personalForm.nombre.trim() !== (perfil.nombre ?? '').trim() ||
            personalForm.celular.trim() !== (perfil.celular ?? '').trim() ||
            personalForm.telefono.trim() !== (perfil.telefono ?? '').trim() ||
            personalForm.paginaWeb.trim() !== (perfil.empresa?.paginaWeb ?? '').trim()
        );
    }, [perfil, personalForm]);

    const handleSavePersonal = async () => {
        if (!perfil || savingPersonal) return;
        if (!personalForm.nombre.trim()) {
            useAlertStore.getState().alert('El nombre no puede estar vacío', 'error');
            return;
        }
        try {
            setSavingPersonal(true);
            const nombre = personalForm.nombre.trim();
            const celular = personalForm.celular.trim();
            const telefono = personalForm.telefono.trim();
            const paginaWeb = personalForm.paginaWeb.trim();

            // Datos del usuario (nunca el email, no editable)
            await patch('usuario/me', { nombre, celular, telefono });

            // Página web es un dato de la empresa
            if (paginaWeb !== (perfil.empresa?.paginaWeb ?? '').trim()) {
                await useEmpresasStore.getState().actualizarMiEmpresa({ paginaWeb });
            }

            setPerfil(prev => prev ? {
                ...prev,
                nombre,
                celular,
                telefono,
                empresa: { ...prev.empresa, paginaWeb },
            } : prev);

            // Reflejar en la sesión global para que salga en comprobantes/cotizaciones
            useAuthStore.setState(state => ({
                auth: state.auth ? {
                    ...state.auth,
                    nombre,
                    empresa: { ...(state.auth as any).empresa, paginaWeb },
                } : state.auth,
            }));

            useAlertStore.getState().alert('Información personal actualizada', 'success');
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo actualizar la información', 'error');
        } finally {
            setSavingPersonal(false);
        }
    };

    const handleChangePassword = async () => {
        const errs: Record<string, string> = {};
        if (!passwordForm.actual) errs.actual = 'Ingresa tu contraseña actual';
        if (!passwordForm.nueva) errs.nueva = 'Ingresa la nueva contraseña';
        else if (passwordForm.nueva.length < 8) errs.nueva = 'Mínimo 8 caracteres';
        if (passwordForm.nueva !== passwordForm.confirmar) errs.confirmar = 'Las contraseñas no coinciden';
        setPasswordErrors(errs);
        if (Object.keys(errs).length > 0) return;
        try {
            setSavingPassword(true);
            const result = await patch('usuario/password', { actual: passwordForm.actual, nueva: passwordForm.nueva });
            if (result.error) {
                const msg = result.error || 'Contraseña actual incorrecta';
                useAlertStore.getState().alert(Array.isArray(msg) ? msg[0] : msg, 'error');
                return;
            }
            // La sesión actual sigue: el servidor manda tokens nuevos.
            guardarTokensRenovados((result as any).data);
            useAlertStore.getState().alert('Contraseña actualizada correctamente', 'success');
            setPasswordForm({ actual: '', nueva: '', confirmar: '' });
            setPasswordErrors({});
        } catch (error: any) {
            const msg = error?.response?.data?.message || error?.message || 'Error al cambiar contraseña';
            useAlertStore.getState().alert(Array.isArray(msg) ? msg[0] : msg, 'error');
        } finally {
            setSavingPassword(false);
        }
    };

    return { perfil, loading, usageStats, savingBarcodeConfig, savingFefoPriceConfig, savingDirectorTecnico, savingWhatsAppConfig, whatsAppForm, whatsappConfigDirty, passwordForm, setPasswordForm, passwordErrors, savingPassword, handleChangePassword, formatearFecha, formatearFechaSolo, handleLogoChange, handleBarcodeToggle, handleFefoPriceToggle, savingVentaSinStockConfig, handleVentaSinStockToggle, savingLeyAmazonia, handleLeyAmazoniaToggle, savingImpresionConfig, handleImpresionConfig, savingCobranzaCampoConfig, handleCobranzaCampoToggle, savingControlFlag, handleControlFlagToggle,
        savingCriterioIgv,
        savingPosComprobanteDefault, handlePosComprobanteDefaultChange,
        handleCriterioIgvChange, savingSire, probandoSire, sireEstado, cargarEstadoSire, handleSireSave, handleSireProbar, savingCotizConfig, handleCotizToggle, handleDirectorTecnicoSave, savingSunatValidez, handleSunatValidezSave, setWhatsAppProvider, updateWhatsAppField, handleWhatsAppConfigSave, obtenerEstadoSuscripcion, obtenerColorEstado, handleTicketLogoSizeChange, savingTicketLogoSize, ventaObsDefault, setVentaObsDefault, ventaObsDirty, savingVentaObs, handleVentaObsSave, personalForm, savingPersonal, personalDirty, updatePersonalField, handleSavePersonal };
};
