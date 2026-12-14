import { usePerfilViewModel } from '@/features/admin/perfil/usePerfilViewModel';
import AlertasStockConfig from '@/features/admin/perfil/AlertasStockConfig';
import MayoristaMezclaConfig from '@/features/admin/perfil/MayoristaMezclaConfig';
import { BRAND } from '@/lib/branding';
import { Icon } from '@iconify/react';
import Loading from '@/components/Loading';
import { usaLotesFarmaciaRubro } from '@/utils/rubro-features';
import { hasPlanFeature } from '@/utils/permissions';
import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import CuentasBancariasConfig from '@/pages/admin/empresa/CuentasBancariasConfig';
import MediosDePagoConfig from '@/pages/admin/empresa/MediosDePagoConfig';
import ShalomProConexion from '@/components/ShalomProConexion';
import ShalomDatosExcel from '@/components/ShalomDatosExcel';
import OlvaConfiguracion from '@/components/OlvaConfiguracion';
import VentasCobranzaConfig from '@/features/admin/perfil/VentasCobranzaConfig';
import { FechaAnteriorSerieToggle } from './FechaAnteriorSerieToggle';
import { comprobanteDefaultEfectivo, esRegimenRus } from '@/features/admin/perfil/credencialesSunat';

const ACCENT = 'var(--accent, #7551FF)';

/**
 * `Field` vive FUERA de `PerfilIndex` a propósito.
 *
 * Definir un componente dentro de otro crea un tipo nuevo en cada render:
 * React no lo reconoce como el mismo y desmonta y vuelve a montar todo el
 * subárbol, lo que se ve como un parpadeo. Si necesita datos de la página,
 * va por props. Nunca de vuelta adentro.
 */
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="pb-3 border-b border-slate-50 dark:border-slate-800 last:border-0 last:pb-0">
        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide block mb-1">{label}</label>
        {children}
    </div>
);

export default function PerfilIndex() {
    const vm = usePerfilViewModel();
    const { perfil, loading, usageStats, savingBarcodeConfig, savingFefoPriceConfig, savingVentaSinStockConfig, savingDirectorTecnico, savingWhatsAppConfig, whatsAppForm, whatsappConfigDirty, passwordForm, setPasswordForm, passwordErrors, savingPassword, handleChangePassword } = vm;
    const [showActual, setShowActual] = useState(false);
    const [showNueva, setShowNueva] = useState(false);
    const [directorInput, setDirectorInput] = useState<string | null>(null);
    const [sunatClientIdInput, setSunatClientIdInput] = useState<string | null>(null);
    // Credenciales del SIRE. Las secretas nunca vuelven del backend, así que
    // esos campos arrancan vacíos y solo se mandan si el usuario escribe algo.
    const [sireClientIdInput, setSireClientIdInput] = useState<string | null>(null);
    const [sireSecretInput, setSireSecretInput] = useState('');
    const [sireUsuarioInput, setSireUsuarioInput] = useState<string | null>(null);
    const [sireClaveInput, setSireClaveInput] = useState('');
    // El estado de la conexión del SIRE lo decide el backend (qué credencial
    // falta); se consulta al entrar y después de cada guardado.
    useEffect(() => { void vm.cargarEstadoSire(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    const [sunatClientSecretInput, setSunatClientSecretInput] = useState<string | null>(null);
    // Pestañas Perfil / Configuración (sincronizadas con la URL para deep-link desde el menú)
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab: 'perfil' | 'configuracion' = searchParams.get('tab') === 'configuracion' ? 'configuracion' : 'perfil';
    const goTab = (t: 'perfil' | 'configuracion') => setSearchParams(t === 'configuracion' ? { tab: 'configuracion' } : {}, { replace: true });

    if (loading) return <div className="flex justify-center items-center h-96"><Loading /></div>;
    if (!perfil) return <div className="text-center text-slate-400 py-8">No se pudo cargar la información del perfil</div>;

    const isSystemAdmin = perfil?.rol === 'ADMIN_SISTEMA';
    const theme = {
        bg: isSystemAdmin ? 'bg-indigo-50 dark:bg-indigo-900/20' : 'bg-violet-50 dark:bg-violet-900/20',
        text: isSystemAdmin ? 'text-indigo-600 dark:text-indigo-300' : 'text-violet-600 dark:text-violet-300',
        textDark: isSystemAdmin ? 'text-indigo-700 dark:text-indigo-300' : 'text-violet-700 dark:text-violet-300',
        border: isSystemAdmin ? 'border-indigo-100 dark:border-indigo-900/40' : 'border-violet-100 dark:border-violet-900/40',
        icon: isSystemAdmin ? 'text-indigo-300' : 'text-violet-300',
    };
    const limiteRaw = Number(usageStats?.limiteMaximo ?? 0);
    const comprobantesIlimitados = !!usageStats && (!Number.isFinite(limiteRaw) || limiteRaw <= 0);
    const fefoPermitidoPorPlan = hasPlanFeature(perfil as any, 'tieneGestionLotes');
    // Crear guías en Shalom Pro es una característica del plan, no su nombre:
    // el regex sobre el nombre se rompía al renombrar un plan o al armar uno
    // a medida.
    const puedeShalom = hasPlanFeature(perfil as any, 'tieneShalomGuias');
    // Envío automático por WhatsApp: desactivado temporalmente (a pedido).
    const SHOW_WHATSAPP: boolean = false;

    // Estilos base reutilizables — CRM claro
    const cardCls = 'bg-white dark:bg-[#111827] rounded-3xl shadow-[0_2px_20px_rgba(15,23,42,0.05)] dark:shadow-none border border-slate-100 dark:border-slate-800';
    // Visibilidad por pestaña
    const perfilTab = activeTab === 'perfil' ? '' : 'hidden';
    const configTab = activeTab === 'configuracion' ? '' : 'hidden';
    const inputCls = 'w-full rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 outline-none transition-colors focus:border-[var(--accent)]';
    const primaryBtn = 'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-bold text-white shadow-lg shadow-violet-500/30 transition hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none';

    const SectionHeader = ({ icon, title, chip }: { icon: string; title: string; chip?: string }) => (
        <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-5 flex items-center gap-2.5">
            <span className={`p-2 rounded-xl ${chip ?? `${theme.bg} ${theme.text}`}`}><Icon icon={icon} width="20" /></span>
            {title}
        </h2>
    );

    if (perfil?.rol === 'ADMIN_SISTEMA') {
        return (
            <div className="min-h-screen -m-5 p-5 bg-[#F7F8FB] dark:bg-[#0A0D14] font-jakarta">
                <div className="flex items-center gap-2 text-sm text-slate-400 mb-5">
                    <Icon icon="solar:home-smile-linear" className="text-base" />
                    <span>Panel</span>
                    <Icon icon="solar:alt-arrow-right-linear" className="text-xs" />
                    <span>Cuenta</span>
                    <Icon icon="solar:alt-arrow-right-linear" className="text-xs" />
                    <span className="font-semibold" style={{ color: ACCENT }}>Mi Perfil</span>
                </div>
                <div className="mb-5">
                    <h1 className="text-[22px] font-extrabold text-slate-800 dark:text-white tracking-tight">Perfil de Administrador del Sistema</h1>
                    <p className="text-sm text-slate-400 mt-0.5">Información de tu cuenta de plataforma.</p>
                </div>
                <div className={`${cardCls} p-6 max-w-4xl`}>
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-300 font-extrabold text-2xl">
                            {perfil.nombre.charAt(0).toUpperCase()}
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-800 dark:text-white">{perfil.nombre}</h2>
                            <p className="text-slate-400">{perfil.email}</p>
                            <span className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-violet-50 text-violet-600 dark:bg-violet-900/20 dark:text-violet-300"><span className="w-1.5 h-1.5 rounded-full bg-violet-500" />SUPER ADMIN</span>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div><h3 className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-1">Rol</h3><p className="font-semibold text-slate-800 dark:text-slate-100">{perfil.rol}</p></div>
                        <div><h3 className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-1">Estado</h3><p className="font-semibold text-emerald-600">{perfil.estado}</p></div>
                        <div><h3 className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-1">Fecha Creación</h3><p className="font-semibold text-slate-800 dark:text-slate-100">{vm.formatearFecha(perfil.fechaCreacion)}</p></div>
                    </div>
                </div>
            </div>
        );
    }


    return (
        <div className="min-h-screen -m-5 p-5 bg-[#F7F8FB] dark:bg-[#0A0D14] font-jakarta">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm text-slate-400 mb-5">
                <Icon icon="solar:home-smile-linear" className="text-base" />
                <span>Panel</span>
                <Icon icon="solar:alt-arrow-right-linear" className="text-xs" />
                <span>Cuenta</span>
                <Icon icon="solar:alt-arrow-right-linear" className="text-xs" />
                <span className="font-semibold" style={{ color: ACCENT }}>Mi Perfil</span>
            </div>

            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5">
                <div>
                    <h1 className="text-[22px] font-extrabold text-slate-800 dark:text-white tracking-tight">Mi Perfil</h1>
                    <p className="text-sm text-slate-400 mt-0.5">Información de tu cuenta y empresa</p>
                </div>
            </div>

            {/* Pestañas Perfil / Configuración */}
            <div className="flex items-center gap-1 mb-4 p-1 rounded-2xl bg-white dark:bg-[#111827] border border-slate-100 dark:border-slate-800 w-fit shadow-[0_2px_20px_rgba(15,23,42,0.05)] dark:shadow-none">
                {([
                    { key: 'perfil', label: 'Perfil', icon: 'solar:user-circle-bold-duotone' },
                    { key: 'configuracion', label: 'Configuración', icon: 'solar:settings-bold-duotone' },
                ] as const).map(t => (
                    <button
                        key={t.key}
                        type="button"
                        onClick={() => goTab(t.key)}
                        className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-colors ${activeTab === t.key ? 'text-white' : 'text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-white/5'}`}
                        style={activeTab === t.key ? { background: ACCENT } : undefined}
                    >
                        <Icon icon={t.icon} width={16} /> {t.label}
                    </button>
                ))}
            </div>

            <div className="space-y-4">
                {/* Cabecera de perfil */}
                <div className={`${cardCls} p-5 ${perfilTab}`}>
                    <div className="flex items-center gap-5">
                        <div className={`w-24 h-24 rounded-2xl p-1 border-2 ${theme.border} bg-white dark:bg-slate-800`}>
                            <div className="w-full h-full bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center overflow-hidden relative group cursor-pointer">
                                {perfil.empresa.logo ? <img src={perfil.empresa.logo} alt="Logo empresa" className="w-full h-full object-cover" /> : <Icon icon="solar:user-circle-bold-duotone" className={`w-14 h-14 ${theme.icon}`} />}
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => document.getElementById('logoInput')?.click()}><Icon icon="solar:camera-add-bold" className="text-white w-8 h-8" /></div>
                                <input type="file" id="logoInput" className="hidden" accept="image/*" onChange={vm.handleLogoChange} />
                            </div>
                        </div>
                        <div className="flex-1 min-w-0">
                            <h2 className="text-2xl font-extrabold text-slate-800 dark:text-white tracking-tight truncate">{perfil.nombre}</h2>
                            <p className="text-slate-400 font-medium">{perfil.email}</p>
                            <div className="flex flex-wrap items-center gap-2 mt-3">
                                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${theme.bg} ${theme.textDark} uppercase tracking-wide`}>{perfil.rol.replace('ADMIN_', '').replace('USUARIO_', '').replace('_', ' ')}</span>
                                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide ${vm.obtenerColorEstado()}`}>{vm.obtenerEstadoSuscripcion()}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Cambiar contraseña — visible para todos los roles */}
                <div className={`${cardCls} p-5 ${perfilTab}`}>
                    <SectionHeader icon="solar:lock-password-bold-duotone" title="Cambiar Contraseña" chip="bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-300" />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-wide block">Contraseña actual</label>
                            <div className="relative">
                                <input
                                    type={showActual ? 'text' : 'password'}
                                    value={passwordForm.actual}
                                    onChange={e => setPasswordForm(p => ({ ...p, actual: e.target.value }))}
                                    placeholder="••••••••"
                                    className={`w-full rounded-xl border-2 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 pr-10 outline-none transition-colors ${passwordErrors.actual ? 'border-rose-300 focus:border-rose-400' : 'border-slate-200 dark:border-slate-700 focus:border-[var(--accent)]'}`}
                                />
                                <button type="button" onClick={() => setShowActual(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                    <Icon icon={showActual ? 'solar:eye-closed-bold' : 'solar:eye-bold'} width={18} />
                                </button>
                            </div>
                            {passwordErrors.actual && <p className="text-xs text-rose-500">{passwordErrors.actual}</p>}
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-wide block">Nueva contraseña</label>
                            <div className="relative">
                                <input
                                    type={showNueva ? 'text' : 'password'}
                                    value={passwordForm.nueva}
                                    onChange={e => setPasswordForm(p => ({ ...p, nueva: e.target.value }))}
                                    placeholder="Mínimo 6 caracteres"
                                    className={`w-full rounded-xl border-2 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 pr-10 outline-none transition-colors ${passwordErrors.nueva ? 'border-rose-300 focus:border-rose-400' : 'border-slate-200 dark:border-slate-700 focus:border-[var(--accent)]'}`}
                                />
                                <button type="button" onClick={() => setShowNueva(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                    <Icon icon={showNueva ? 'solar:eye-closed-bold' : 'solar:eye-bold'} width={18} />
                                </button>
                            </div>
                            {passwordErrors.nueva && <p className="text-xs text-rose-500">{passwordErrors.nueva}</p>}
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-wide block">Confirmar contraseña</label>
                            <input
                                type="password"
                                value={passwordForm.confirmar}
                                onChange={e => setPasswordForm(p => ({ ...p, confirmar: e.target.value }))}
                                placeholder="Repite la nueva contraseña"
                                className={`w-full rounded-xl border-2 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 outline-none transition-colors ${passwordErrors.confirmar ? 'border-rose-300 focus:border-rose-400' : 'border-slate-200 dark:border-slate-700 focus:border-[var(--accent)]'}`}
                            />
                            {passwordErrors.confirmar && <p className="text-xs text-rose-500">{passwordErrors.confirmar}</p>}
                        </div>
                    </div>
                    <div className="mt-4 flex justify-end">
                        <button
                            type="button"
                            onClick={handleChangePassword}
                            disabled={savingPassword}
                            className={primaryBtn}
                            style={{ background: ACCENT }}
                        >
                            {savingPassword ? <><Icon icon="solar:refresh-bold" className="animate-spin" width={16} />Guardando...</> : <><Icon icon="solar:lock-bold" width={16} />Actualizar contraseña</>}
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className={`${cardCls} p-5 lg:order-1 ${perfilTab}`}>
                        <SectionHeader icon="solar:user-id-bold-duotone" title="Información Personal" />
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-wide block mb-1">Nombre completo</label>
                                <input
                                    type="text"
                                    value={vm.personalForm.nombre}
                                    onChange={e => vm.updatePersonalField('nombre', e.target.value)}
                                    placeholder="Tu nombre y apellidos"
                                    className={inputCls}
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1.5 mb-1">
                                    Email
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400 normal-case"><Icon icon="solar:lock-keyhole-minimalistic-bold" width={12} /> No editable</span>
                                </label>
                                <input
                                    type="email"
                                    value={perfil.email}
                                    disabled
                                    className="w-full rounded-xl border-2 px-3 py-2.5 text-sm outline-none border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wide block mb-1">Celular</label>
                                    <input
                                        type="tel"
                                        value={vm.personalForm.celular}
                                        onChange={e => vm.updatePersonalField('celular', e.target.value)}
                                        placeholder="Ej: 987654321"
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wide block mb-1">Teléfono</label>
                                    <input
                                        type="tel"
                                        value={vm.personalForm.telefono}
                                        onChange={e => vm.updatePersonalField('telefono', e.target.value)}
                                        placeholder="Ej: 044-123456"
                                        className={inputCls}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1.5 mb-1">
                                    <Icon icon="solar:global-bold" width={13} /> Página web
                                </label>
                                <input
                                    type="text"
                                    value={vm.personalForm.paginaWeb}
                                    onChange={e => vm.updatePersonalField('paginaWeb', e.target.value)}
                                    placeholder="Ej: www.miempresa.com"
                                    className={inputCls}
                                />
                                <p className="text-[11px] text-slate-400 mt-1">Aparecerá en tus comprobantes y cotizaciones de todos los formatos.</p>
                            </div>
                            <div className="flex items-center justify-between pt-1">
                                <Field label="Estado"><span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${perfil.estado === 'ACTIVO' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-300' : 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-300'}`}><span className={`w-1.5 h-1.5 rounded-full ${perfil.estado === 'ACTIVO' ? 'bg-emerald-500' : 'bg-rose-500'}`} />{perfil.estado}</span></Field>
                                <button
                                    type="button"
                                    onClick={vm.handleSavePersonal}
                                    disabled={!vm.personalDirty || vm.savingPersonal}
                                    className={primaryBtn}
                                    style={{ background: ACCENT }}
                                >
                                    <Icon icon={vm.savingPersonal ? 'solar:refresh-bold' : 'solar:diskette-bold'} className={vm.savingPersonal ? 'animate-spin' : ''} width={16} />
                                    {vm.savingPersonal ? 'Guardando...' : 'Guardar cambios'}
                                </button>
                            </div>
                        </div>
                        {/* ── Medios de Pago (Yape / Plin) — dentro de Información Personal ── */}
                        <MediosDePagoConfig />
                    </div>

                    {/* ── Envío automático por WhatsApp — DESACTIVADO temporalmente (a pedido) ── */}
                    {SHOW_WHATSAPP && (
                    <div className={`lg:col-span-2 lg:order-3 overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-[0_2px_20px_rgba(15,23,42,0.05)] ${configTab}`}>
                        <div className="relative border-b border-emerald-100/70 bg-gradient-to-br from-emerald-50 via-white to-sky-50 p-5">
                            <div className="absolute right-5 top-5 hidden rounded-full border border-emerald-200 bg-white/80 px-3 py-1 text-xs font-bold text-emerald-700 shadow-sm sm:inline-flex">
                                WhatsApp Cloud API
                            </div>
                            <div className="flex items-start gap-3 pr-0 sm:pr-40">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/20">
                                    <Icon icon="mdi:whatsapp" width={24} />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-slate-800 dark:text-white">Envío automático por WhatsApp</h2>
                                    <p className="mt-1 text-sm leading-6 text-slate-500">
                                        Define si los comprobantes se envían con el número oficial de la plataforma o con el número propio de esta empresa.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="grid gap-4 p-5 lg:grid-cols-[1.1fr_0.9fr]">
                            <div className="space-y-4">
                                <div className="grid gap-3 md:grid-cols-3">
                                    {[
                                        { value: 'PLATFORM', title: 'Plataforma', icon: 'solar:cloud-bold-duotone', description: `${BRAND.name} envía por ti.` },
                                        { value: 'EMPRESA', title: 'Propio', icon: 'solar:smartphone-bold-duotone', description: 'Usa el número de Meta de la empresa.' },
                                        { value: 'DISABLED', title: 'Desactivado', icon: 'solar:close-circle-bold-duotone', description: 'Bloquea envíos automáticos.' },
                                    ].map(option => {
                                        const selected = whatsAppForm.provider === option.value;
                                        return (
                                            <button
                                                key={option.value}
                                                type="button"
                                                onClick={() => vm.setWhatsAppProvider(option.value as 'PLATFORM' | 'EMPRESA' | 'DISABLED')}
                                                className={`rounded-2xl border p-4 text-left transition-all ${
                                                    selected
                                                        ? 'border-emerald-400 bg-emerald-50 shadow-sm shadow-emerald-500/10'
                                                        : 'border-slate-200 bg-white hover:border-emerald-200 hover:bg-emerald-50/40'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-3">
                                                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${selected ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
                                                        <Icon icon={option.icon} width={19} />
                                                    </span>
                                                    {selected && <Icon icon="solar:check-circle-bold" className="text-emerald-500" width={20} />}
                                                </div>
                                                <p className="mt-3 text-sm font-bold text-slate-800 dark:text-white">{option.title}</p>
                                                <p className="mt-1 text-xs leading-5 text-slate-500">{option.description}</p>
                                            </button>
                                        );
                                    })}
                                </div>

                                {whatsAppForm.provider === 'EMPRESA' && (
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                                        <div className="mb-4 flex items-center justify-between gap-3">
                                            <div>
                                                <p className="text-sm font-bold text-slate-800 dark:text-white">Credenciales propias de Meta</p>
                                                <p className="text-xs text-slate-500">El token no se muestra por seguridad. Si escribes uno nuevo, se reemplaza.</p>
                                            </div>
                                            <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${perfil.empresa.whatsappApiTokenConfigured ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'}`}>
                                                {perfil.empresa.whatsappApiTokenConfigured ? 'Token configurado' : 'Sin token'}
                                            </span>
                                        </div>
                                        <div className="grid gap-3 md:grid-cols-2">
                                            <label className="space-y-1.5">
                                                <span className="text-xs font-bold uppercase tracking-wide text-slate-400">Phone Number ID *</span>
                                                <input
                                                    value={whatsAppForm.phoneNumberId}
                                                    onChange={e => vm.updateWhatsAppField('phoneNumberId', e.target.value)}
                                                    placeholder="Ej. 123456789012345"
                                                    className="w-full rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 outline-none transition focus:border-emerald-400"
                                                />
                                            </label>
                                            <label className="space-y-1.5">
                                                <span className="text-xs font-bold uppercase tracking-wide text-slate-400">WhatsApp Business Account ID</span>
                                                <input
                                                    value={whatsAppForm.businessId}
                                                    onChange={e => vm.updateWhatsAppField('businessId', e.target.value)}
                                                    placeholder="Opcional, pero recomendado"
                                                    className="w-full rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 outline-none transition focus:border-emerald-400"
                                                />
                                            </label>
                                            <label className="space-y-1.5 md:col-span-2">
                                                <span className="text-xs font-bold uppercase tracking-wide text-slate-400">Permanent Access Token</span>
                                                <input
                                                    value={whatsAppForm.apiToken}
                                                    onChange={e => vm.updateWhatsAppField('apiToken', e.target.value)}
                                                    type="password"
                                                    autoComplete="new-password"
                                                    placeholder={perfil.empresa.whatsappApiTokenConfigured ? 'Dejar vacío para conservar el token actual' : 'Pega aquí el token permanente de Meta'}
                                                    className="w-full rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 outline-none transition focus:border-emerald-400"
                                                />
                                            </label>
                                        </div>
                                    </div>
                                )}

                                <div className="flex flex-col gap-3 border-t border-slate-100 dark:border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="text-xs leading-5 text-slate-500">
                                        Estado actual: <span className="font-bold text-slate-800 dark:text-white">{whatsAppForm.provider === 'DISABLED' ? 'Desactivado' : whatsAppForm.provider === 'EMPRESA' ? 'Número propio' : 'Número de plataforma'}</span>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={!whatsappConfigDirty || savingWhatsAppConfig}
                                        onClick={vm.handleWhatsAppConfigSave}
                                        className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/15 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
                                    >
                                        <Icon icon={savingWhatsAppConfig ? 'svg-spinners:180-ring' : 'solar:diskette-bold'} width={18} />
                                        {savingWhatsAppConfig ? 'Guardando...' : 'Guardar WhatsApp'}
                                    </button>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-sky-100 bg-sky-50/70 p-4">
                                <p className="flex items-center gap-2 text-sm font-bold text-sky-900">
                                    <Icon icon="solar:info-circle-bold-duotone" width={19} />
                                    Qué necesitas de Meta
                                </p>
                                <div className="mt-4 space-y-3 text-sm leading-6 text-sky-900/80">
                                    <p><span className="font-black">1.</span> Crear o entrar a una app en Meta for Developers.</p>
                                    <p><span className="font-black">2.</span> Agregar el producto WhatsApp y vincular un número.</p>
                                    <p><span className="font-black">3.</span> Copiar el <span className="font-bold">Phone Number ID</span>.</p>
                                    <p><span className="font-black">4.</span> Crear un <span className="font-bold">System User</span> y generar un token permanente con permisos de WhatsApp.</p>
                                </div>
                                <div className="mt-4 rounded-xl border border-sky-200 bg-white/70 p-3 text-xs leading-5 text-sky-900">
                                    Para empresas normales puedes dejar “Plataforma”. Para reseller white-label o corporativo con su propio número, usa “Propio”.
                                </div>
                            </div>
                        </div>
                    </div>
                    )}

                    {/* ── Conexión Shalom Pro (courier) — solo planes Negocio / Corporativo ── */}
                    {puedeShalom && (
                    <div className={`lg:col-span-2 lg:order-3 overflow-hidden rounded-3xl border border-rose-100 dark:border-rose-900/40 bg-white dark:bg-[#111827] shadow-[0_2px_20px_rgba(15,23,42,0.05)] dark:shadow-none ${configTab}`}>
                        <div className="relative border-b border-rose-100/70 dark:border-rose-900/40 bg-gradient-to-br from-rose-50 via-white to-orange-50 dark:from-rose-900/20 dark:via-[#111827] dark:to-orange-900/10 p-5">
                            <div className="flex items-start gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-500 text-white shadow-lg shadow-rose-500/20">
                                    <Icon icon="solar:delivery-bold-duotone" width={24} />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-slate-800 dark:text-white">Conexión con Shalom (Courier)</h2>
                                    <p className="mt-1 text-sm leading-6 text-slate-500">
                                        Conecta tu cuenta de <strong>Shalom Pro</strong> (pro.shalom.pe) para consultar el tracking y generar guías de tus envíos. Es la misma cuenta con la que gestionas tus envíos en Shalom.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-4 p-5">
                            <ShalomProConexion
                                sinTitulo
                                nombreSugerido={perfil.empresa.nombreComercial || perfil.empresa.razonSocial}
                            />
                            <ShalomDatosExcel />
                        </div>
                    </div>
                    )}

                    {/* ── Envíos Olva — rastreo para todos, guías en plan Corporativo ── */}
                    <div className={`lg:col-span-2 lg:order-3 overflow-hidden rounded-3xl border border-amber-100 dark:border-amber-900/40 bg-white dark:bg-[#111827] shadow-[0_2px_20px_rgba(15,23,42,0.05)] dark:shadow-none ${configTab}`}>
                        <div className="relative border-b border-amber-100/70 dark:border-amber-900/40 bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-amber-900/20 dark:via-[#111827] dark:to-orange-900/10 p-5">
                            <div className="flex items-start gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-lg shadow-amber-500/20">
                                    <Icon icon="solar:box-minimalistic-bold-duotone" width={24} />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-slate-800 dark:text-white">Envíos Olva</h2>
                                    <p className="mt-1 text-sm leading-6 text-slate-500">
                                        A diferencia de Shalom Pro no hay cuenta que conectar: acá solo eliges desde qué agencia despachas y si quieres el rastreo automático.
                                    </p>
                                </div>
                            </div>
                        </div>
                        <div className="p-5">
                            <OlvaConfiguracion sinTitulo />
                        </div>
                    </div>
                    {/* ── Ventas y cobranza — opciones por empresa, apagadas por defecto ── */}
                    {(perfil?.rol === 'ADMIN_EMPRESA' || perfil?.rol === 'ADMIN_SISTEMA') && (
                        <div className={`${cardCls} p-5 lg:col-span-2 lg:order-3 ${configTab}`}>
                            <SectionHeader icon="solar:wallet-money-bold-duotone" title="Ventas y cobranza" chip="bg-violet-50 text-violet-600 dark:bg-violet-900/20 dark:text-violet-300" />
                            <VentasCobranzaConfig empresa={perfil.empresa} savingFlag={vm.savingControlFlag} onToggle={(flag, valor) => vm.handleControlFlagToggle(flag as any, valor)} />
                        </div>
                    )}
                    <div className={`${cardCls} p-5 lg:order-2 ${perfilTab}`}>
                        <SectionHeader icon="solar:buildings-bold-duotone" title="Información de la Empresa" chip="bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-300" />
                        <div className="space-y-4">
                            <Field label="Razón Social"><p className="text-slate-700 dark:text-slate-200 font-semibold text-sm">{perfil.empresa.razonSocial}</p></Field>
                            <Field label="Nombre Comercial"><p className="text-slate-700 dark:text-slate-200 font-semibold text-sm">{perfil.empresa.nombreComercial}</p></Field>
                            <Field label="RUC"><p className="text-slate-700 dark:text-slate-200 font-semibold text-sm">{perfil.empresa.ruc}</p></Field>
                            <Field label="Dirección"><p className="text-slate-700 dark:text-slate-200 font-semibold text-sm">{perfil.empresa.direccion}</p></Field>
                            <Field label="Tipo de Empresa"><span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${perfil.empresa.tipoEmpresa === 'FORMAL' ? 'bg-sky-50 text-sky-600 dark:bg-sky-900/20 dark:text-sky-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{perfil.empresa.tipoEmpresa === 'FORMAL' ? 'Formal' : 'Informal'}</span></Field>
                            <Field label="Rubro"><p className="text-slate-700 dark:text-slate-200 font-semibold text-sm">{perfil.empresa.rubro.nombre}</p></Field>
                            {perfil.empresa.ubicacion && <Field label="Ubicación"><p className="text-slate-700 dark:text-slate-200 font-semibold text-sm">{perfil.empresa.ubicacion.distrito}, {perfil.empresa.ubicacion.provincia}, {perfil.empresa.ubicacion.departamento}</p></Field>}
                        </div>
                    </div>
                    {/* Ajustes del negocio (antes dentro de "Información de la Empresa") */}
                    <div className={`${cardCls} p-5 lg:order-2 ${configTab}`}>
                        <SectionHeader icon="solar:settings-bold-duotone" title="Configuración del Negocio" chip="bg-violet-50 text-violet-600 dark:bg-violet-900/20 dark:text-violet-300" />
                        <div className="space-y-4">
                            <div>
                                <label className="flex items-start gap-3 p-3 rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/40 dark:bg-blue-900/10 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean(perfil.empresa.usaCodigoBarrasManual)}
                                        disabled={savingBarcodeConfig}
                                        onChange={(e) => vm.handleBarcodeToggle(e.target.checked)}
                                        className="mt-1 w-4 h-4 accent-blue-600 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Habilitar código de barras en productos</p>
                                        <p className="text-xs text-slate-500 mt-1">Muestra el campo "Código de Barras" en el formulario de productos, incluso si el rubro no lo activa automáticamente.</p>
                                        {savingBarcodeConfig && <p className="text-xs text-blue-600 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <label className={`mt-3 flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                                    fefoPermitidoPorPlan
                                        ? 'border-violet-100 dark:border-violet-900/40 bg-violet-50/40 dark:bg-violet-900/10 cursor-pointer hover:bg-violet-50 dark:hover:bg-violet-900/20'
                                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 opacity-70 cursor-not-allowed'
                                }`}>
                                    <input
                                        type="checkbox"
                                        checked={Boolean(perfil.empresa.usarPrecioLoteFefo)}
                                        disabled={savingFefoPriceConfig || !fefoPermitidoPorPlan}
                                        onChange={(e) => vm.handleFefoPriceToggle(e.target.checked)}
                                        className="mt-1 w-4 h-4 accent-violet-600 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Usar precio por lote FEFO en facturación</p>
                                        <p className="text-xs text-slate-500 mt-1">Cuando esté activo, el precio sugerido al agregar productos en comprobantes se tomará del costo del lote FEFO activo.</p>
                                        {!fefoPermitidoPorPlan && (
                                            <p className="text-xs text-orange-600 mt-1">Disponible solo si la característica de lotes está activa en el plan.</p>
                                        )}
                                        {savingFefoPriceConfig && <p className="text-xs text-violet-600 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <label className="mt-3 flex items-start gap-3 p-3 rounded-xl border border-amber-100 dark:border-amber-900/40 bg-amber-50/40 dark:bg-amber-900/10 cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean(perfil.empresa.permitirVentaSinStock)}
                                        disabled={savingVentaSinStockConfig}
                                        onChange={(e) => vm.handleVentaSinStockToggle(e.target.checked)}
                                        className="mt-1 w-4 h-4 accent-amber-600 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Permitir vender sin stock (sobreventa)</p>
                                        <p className="text-xs text-slate-500 mt-1">Cuando esté activo, podrás emitir comprobantes aunque el producto tenga stock 0 o insuficiente. La salida se registra igual y el inventario puede quedar en 0. Úsalo con cuidado.</p>
                                        {savingVentaSinStockConfig && <p className="text-xs text-amber-600 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                {/* Precio por mayor sumando productos distintos (solo administradores) */}
                                {(perfil?.rol === 'ADMIN_EMPRESA' || perfil?.rol === 'ADMIN_SISTEMA') && (
                                    <div className="mt-3"><MayoristaMezclaConfig /></div>
                                )}
                                <label data-testid="config-ley-amazonia" className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-emerald-100 dark:border-emerald-900/30 bg-emerald-50/40 dark:bg-emerald-900/10 cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean((perfil.empresa as any).leyAmazonia)}
                                        disabled={vm.savingLeyAmazonia}
                                        onChange={(e) => vm.handleLeyAmazoniaToggle(e.target.checked)}
                                        className="mt-1 w-4 h-4 text-emerald-600 dark:text-emerald-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-emerald-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-white">Opero bajo la Ley de Amazonía (Ley 27037)</p>
                                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                                            Actívalo si tu negocio está en zona amazónica (Loreto, Ucayali, San Martín, Madre de Dios, Amazonas y provincias designadas de Junín, Cusco, Huánuco, Pasco, Puno, Ayacucho, Cajamarca, La Libertad, Piura y Huancavelica).
                                            Tus facturas y boletas llevarán además la leyenda que SUNAT pide para sustentar la exoneración del IGV:
                                            <span className="font-semibold"> "BIENES TRANSFERIDOS EN LA AMAZONIA REGION SELVA PARA SER CONSUMIDOS EN LA MISMA"</span>.
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">Ojo: la exoneración aplica a lo que se consume dentro de la zona. Si vendes fuera, esa operación va gravada con IGV.</p>
                                        {vm.savingLeyAmazonia && <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <label className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-emerald-100 dark:border-emerald-900/30 bg-emerald-50/40 dark:bg-emerald-900/10 cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean(perfil.empresa.cobranzaCampo)}
                                        disabled={vm.savingCobranzaCampoConfig}
                                        onChange={(e) => vm.handleCobranzaCampoToggle(e.target.checked)}
                                        className="mt-1 w-4 h-4 text-emerald-600 dark:text-emerald-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-emerald-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Cobranza con vendedores de campo</p>
                                        <p className="text-xs text-slate-500 mt-1">Actívalo solo si tu negocio cobra a través de vendedores en el campo. Al registrar un pago, la encargada deberá indicar qué vendedor de campo envió el comprobante, a quién se dirigió el pago (administrador/empresa/vendedor) y podrá adjuntar la imagen del comprobante.</p>
                                        {vm.savingCobranzaCampoConfig && <p className="text-xs text-emerald-600 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                {/* ── Impresión de comprobantes ── */}
                                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                        <Icon icon="solar:printer-bold-duotone" width={14} />
                                        Impresión de comprobantes
                                    </p>
                                </div>
                                <label className="flex items-start gap-3 p-3 rounded-lg border border-sky-100 dark:border-sky-900/30 bg-sky-50/40 dark:bg-sky-900/10 cursor-pointer hover:bg-sky-50 dark:hover:bg-sky-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean((perfil.empresa as any).mostrarQrSunat)}
                                        disabled={vm.savingImpresionConfig}
                                        onChange={(e) => vm.handleImpresionConfig('mostrarQrSunat', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-sky-600 dark:text-sky-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-sky-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Imprimir el QR de SUNAT en el comprobante</p>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Agrega el QR del comprobante electrónico al pie del ticket, A4 y A5. Tu cliente lo escanea y ve su
                                            boleta o factura en línea; si el documento aún no tiene su PDF, el QR lleva la cadena oficial de SUNAT.
                                            No tiene nada que ver con el QR de pago de Yape o Plin.
                                        </p>
                                        <p className="text-xs text-slate-400 mt-1">Solo aplica a boletas, facturas y notas de crédito/débito.</p>
                                        {vm.savingImpresionConfig && <p className="text-xs text-sky-600 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <label className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={(perfil.empresa as any).mostrarMarcaSistema !== false}
                                        disabled={vm.savingImpresionConfig}
                                        onChange={(e) => vm.handleImpresionConfig('mostrarMarcaSistema', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-slate-600 dark:text-slate-400 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-slate-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Mostrar la marca del sistema al pie del comprobante</p>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Es el pie "Sistema punto de venta – {BRAND.name} · Desarrollado por {BRAND.name} · {BRAND.website}" del ticket
                                            y la línea "{BRAND.name} ™ · Comprobante emitido a través de…" del A4, A5 y la cotización.
                                            Desmárcalo si prefieres que tus comprobantes salgan solo con los datos de tu negocio.
                                        </p>
                                        <p className="text-xs text-slate-400 mt-1">Aplica a la impresión web y al PDF (Ver PDF, WhatsApp, correo).</p>
                                        {vm.savingImpresionConfig && <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <div className="mt-3 p-3 rounded-lg border border-indigo-100 dark:border-indigo-900/30 bg-indigo-50/40 dark:bg-indigo-900/10">
                                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Formato de impresión por defecto</p>
                                    <p className="text-xs text-slate-500 mt-1 mb-3">
                                        El formato que se usará al imprimir un comprobante recién emitido y al reimprimir desde la lista.
                                    </p>
                                    <div className="grid grid-cols-3 gap-2">
                                        {[
                                            { value: 'TICKET', label: 'Ticket', sub: '80mm', icon: 'solar:receipt-bold-duotone' },
                                            { value: 'A4', label: 'A4', sub: '210×297mm', icon: 'solar:document-bold-duotone' },
                                            { value: 'A5', label: 'A5', sub: '148×210mm', icon: 'solar:file-bold-duotone' },
                                        ].map(({ value, label, sub, icon }) => {
                                            const activo = String((perfil.empresa as any).formatoImpresionDefault || 'TICKET') === value;
                                            return (
                                                <button
                                                    key={value}
                                                    type="button"
                                                    disabled={vm.savingImpresionConfig}
                                                    onClick={() => vm.handleImpresionConfig('formatoImpresionDefault', value)}
                                                    className={`flex flex-col items-center gap-1 py-3 px-2 rounded-xl border-2 transition-all disabled:opacity-60 ${activo
                                                        ? 'border-[var(--accent)] bg-white dark:bg-slate-800 text-[var(--accent)]'
                                                        : 'border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 hover:border-slate-300'}`}
                                                >
                                                    <Icon icon={icon} width={20} />
                                                    <span className="text-xs font-bold">{label}</span>
                                                    <span className="text-[10px] text-slate-400">{sub}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                    {vm.savingImpresionConfig && <p className="text-xs text-indigo-600 mt-2">Guardando configuración...</p>}
                                </div>
                                <label className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-violet-100 dark:border-violet-900/30 bg-violet-50/40 dark:bg-violet-900/10 cursor-pointer hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean((perfil.empresa as any).imprimirAutomatico)}
                                        disabled={vm.savingImpresionConfig}
                                        onChange={(e) => vm.handleImpresionConfig('imprimirAutomatico', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-violet-600 dark:text-violet-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-violet-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Imprimir automáticamente al emitir</p>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Apenas se genere el comprobante se abrirá la impresión en el formato de arriba, sin que la cajera tenga que elegirlo.
                                            Igual podrá reimprimir en otro formato desde el mismo modal.
                                        </p>
                                        <p className="text-xs text-slate-400 mt-1">Actívalo solo si imprimes todas tus ventas: el diálogo de impresión tapa la pantalla hasta que lo cierres.</p>
                                        {vm.savingImpresionConfig && <p className="text-xs text-violet-600 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <label className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={(perfil.empresa as any).mostrarUsuarioPdf !== false}
                                        disabled={vm.savingImpresionConfig}
                                        onChange={(e) => vm.handleImpresionConfig('mostrarUsuarioPdf', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-slate-600 dark:text-slate-400 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-slate-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-white">Mostrar el usuario al pie del documento</p>
                                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                                            Es la línea "USUARIO: nombre y fecha" al pie del A4, A5, la cotización y la guía de remisión.
                                            El vendedor del documento sigue saliendo donde corresponde.
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">Aplica a la impresión web y al PDF (Ver PDF, WhatsApp, correo).</p>
                                    </div>
                                </label>
                                <FechaAnteriorSerieToggle
                                    checked={Boolean((perfil.empresa as any).permitirFechaAnteriorEnSerie)}
                                    disabled={vm.savingImpresionConfig}
                                    saving={vm.savingImpresionConfig}
                                    onChange={(checked) => vm.handleImpresionConfig('permitirFechaAnteriorEnSerie', checked)}
                                />

                                {/* ── Observaciones por defecto de la venta ── */}
                                <div className="mt-3 p-3 rounded-lg border border-amber-100 dark:border-amber-900/30 bg-amber-50/40 dark:bg-amber-900/10">
                                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Observaciones por defecto de la venta</p>
                                    <p className="text-xs text-slate-500 mt-1 mb-2">
                                        Texto que sale en "OBSERVACIONES" del ticket, boleta y factura en todas tus cajas y sedes (políticas de cambio, garantía, etc.).
                                        Se precarga en "Configurar venta → Observaciones" y la cajera puede editarlo en una venta puntual.
                                    </p>
                                    <textarea
                                        value={vm.ventaObsDefault}
                                        onChange={(e) => vm.setVentaObsDefault(e.target.value)}
                                        rows={3}
                                        maxLength={600}
                                        placeholder="Ej. No realizamos devoluciones de dinero. Cambios dentro de las 24 horas con el ticket."
                                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[var(--accent)] transition-colors"
                                    />
                                    <div className="mt-2 flex items-center justify-between gap-2">
                                        <span className="text-[11px] text-slate-400">{vm.ventaObsDefault.length}/600</span>
                                        <button
                                            type="button"
                                            disabled={!vm.ventaObsDirty || vm.savingVentaObs}
                                            onClick={vm.handleVentaObsSave}
                                            className="px-3 py-2 btn-accent disabled:opacity-50 disabled:cursor-not-allowed text-sm font-bold rounded-xl transition-colors"
                                        >
                                            {vm.savingVentaObs ? 'Guardando...' : 'Guardar observaciones'}
                                        </button>
                                    </div>
                                </div>

                                {/* Búsqueda del POS al agregar: limpiar (Demenver) o mantener (OWENSOFT). Por empresa. */}
                                <div className="mt-3 p-3 rounded-lg border border-violet-100 dark:border-violet-900/30 bg-violet-50/40 dark:bg-violet-900/10" data-testid="pos-busqueda-config">
                                    <p className="text-sm font-semibold text-gray-900 dark:text-white">Al agregar un producto desde la búsqueda</p>
                                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 mb-2">
                                        Qué hace el buscador del punto de venta cuando la cajera agrega un producto al carrito. Aplica a todas tus cajas y sedes.
                                    </p>
                                    <div className="space-y-2">
                                        {[
                                            { value: false, titulo: 'Limpiar la búsqueda y mostrar todo el catálogo', detalle: 'Ideal si se teclea un producto por vez: el siguiente se escribe sin borrar el anterior.' },
                                            { value: true, titulo: 'Mantener la búsqueda para seguir agregando de la misma lista', detalle: 'Ideal si de una búsqueda (ej. "EPSON 544") se agregan varios productos; el texto queda seleccionado y teclear otra cosa lo reemplaza.' },
                                        ].map((opt) => {
                                            const activo = Boolean((perfil.empresa as any).posMantenerBusqueda) === opt.value;
                                            return (
                                                <label key={String(opt.value)} className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${activo ? 'border-violet-400 bg-white dark:bg-slate-900' : 'border-gray-200 dark:border-slate-700 hover:border-violet-300'}`}>
                                                    <input
                                                        type="radio"
                                                        name="posMantenerBusqueda"
                                                        className="mt-0.5 accent-violet-600"
                                                        checked={activo}
                                                        disabled={vm.savingControlFlag === 'posMantenerBusqueda'}
                                                        onChange={() => vm.handleControlFlagToggle('posMantenerBusqueda', opt.value)}
                                                    />
                                                    <span>
                                                        <span className="block text-sm font-semibold text-gray-900 dark:text-white">{opt.titulo}</span>
                                                        <span className="block text-xs text-gray-600 dark:text-gray-400 mt-0.5">{opt.detalle}</span>
                                                    </span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                    {vm.savingControlFlag === 'posMantenerBusqueda' && <p className="text-xs text-violet-600 dark:text-violet-400 mt-1">Guardando configuración...</p>}
                                </div>
                                <label className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-fuchsia-100 dark:border-fuchsia-900/30 bg-fuchsia-50/40 dark:bg-fuchsia-900/10 cursor-pointer hover:bg-fuchsia-50 dark:hover:bg-fuchsia-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        data-testid="flag-nro-operacion-unico"
                                        checked={Boolean((perfil.empresa as any).nroOperacionUnico)}
                                        disabled={vm.savingControlFlag === 'nroOperacionUnico'}
                                        onChange={(e) => vm.handleControlFlagToggle('nroOperacionUnico', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-fuchsia-600 dark:text-fuchsia-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-fuchsia-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-white">Un N° de operación no se repite en dos ventas</p>
                                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                                            Al registrar un pago con N° de operación (Yape, Plin, transferencia), el sistema revisa que ese número no se haya usado ya en otra venta
                                            y, si está repetido, avisa en cuál y de qué cliente. Evita que un mismo voucher se presente dos veces.
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">No cuenta como repetido el mismo pago dentro de su pedido, su nota de venta y su boleta, ni una transferencia que paga varias notas juntas.</p>
                                        {vm.savingControlFlag === 'nroOperacionUnico' && <p className="text-xs text-fuchsia-600 dark:text-fuchsia-400 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <label className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-fuchsia-100 dark:border-fuchsia-900/30 bg-fuchsia-50/40 dark:bg-fuchsia-900/10 cursor-pointer hover:bg-fuchsia-50 dark:hover:bg-fuchsia-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        data-testid="flag-preventa-en-pedidos"
                                        checked={Boolean((perfil.empresa as any).preventaEnPedidos)}
                                        disabled={vm.savingControlFlag === 'preventaEnPedidos'}
                                        onChange={(e) => vm.handleControlFlagToggle('preventaEnPedidos', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-fuchsia-600 dark:text-fuchsia-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-fuchsia-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-white">Preventas en notas de pedido</p>
                                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                                            La nota de pedido acepta productos sin stock: la línea queda marcada como PREVENTA y, cuando ingresa la mercadería,
                                            el sistema se la aparta a los pedidos por orden de llegada. Lo apartado no se le vende a otro cliente.
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">Se controla en Ventas › Preventas. No aplica a kits ni a otros comprobantes.</p>
                                        {vm.savingControlFlag === 'preventaEnPedidos' && <p className="text-xs text-fuchsia-600 dark:text-fuchsia-400 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <label className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-fuchsia-100 dark:border-fuchsia-900/30 bg-fuchsia-50/40 dark:bg-fuchsia-900/10 cursor-pointer hover:bg-fuchsia-50 dark:hover:bg-fuchsia-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        data-testid="flag-envio-peso-medidas"
                                        checked={Boolean((perfil.empresa as any).envioPesoMedidas)}
                                        disabled={vm.savingControlFlag === 'envioPesoMedidas'}
                                        onChange={(e) => vm.handleControlFlagToggle('envioPesoMedidas', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-fuchsia-600 dark:text-fuchsia-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-fuchsia-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-white">Peso y medidas en los envíos</p>
                                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">Los productos guardan peso y medidas, y al coordinar un envío se completan solos</p>
                                        {vm.savingControlFlag === 'envioPesoMedidas' && <p className="text-xs text-fuchsia-600 dark:text-fuchsia-400 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>

                                {/* Comprobante con el que arranca cada venta (Demenver: tras una boleta el POS
                                    se quedaba en boleta y salían boletas que no correspondían). Por empresa. */}
                                <div className="mt-3 p-3 rounded-lg border border-violet-100 dark:border-violet-900/30 bg-violet-50/40 dark:bg-violet-900/10" data-testid="pos-comprobante-default-config">
                                    <p className="text-sm font-semibold text-gray-900 dark:text-white">Comprobante con el que empieza cada venta</p>
                                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 mb-2">
                                        Tipo de comprobante con el que arranca el punto de venta y al que vuelve al terminar cada venta. Con una opción fija, el POS ya no pregunta el tipo al abrirse; la cajera puede cambiarlo para una venta puntual con "Cambiar".
                                    </p>
                                    <div className="space-y-2">
                                        {([
                                            { value: 'MANTENER_ULTIMO', titulo: 'Mantener el de la venta anterior', detalle: 'Si se emitió una boleta, la siguiente venta también empieza en boleta. Ideal si casi siempre emites el mismo comprobante.' },
                                            { value: 'NOTA_DE_VENTA', titulo: 'Siempre Nota de Venta', detalle: 'Cada venta empieza en Nota de Venta; si el cliente pide Boleta o Factura se cambia solo para esa venta y luego vuelve a Nota de Venta.' },
                                            { value: 'BOLETA', titulo: 'Siempre Boleta', detalle: 'Cada venta empieza en Boleta electrónica.' },
                                            ...(esRegimenRus(perfil.empresa.regimenTributario) ? [] : [{ value: 'FACTURA', titulo: 'Siempre Factura', detalle: 'Cada venta empieza en Factura electrónica.' }]),
                                        ] as { value: 'MANTENER_ULTIMO' | 'NOTA_DE_VENTA' | 'BOLETA' | 'FACTURA'; titulo: string; detalle: string }[]).map((opt) => {
                                            // RUS con "Siempre Factura" guardado de antes: el POS arranca en Boleta.
                                            const activo = comprobanteDefaultEfectivo((perfil.empresa as any).posComprobanteDefault, perfil.empresa.regimenTributario) === opt.value;
                                            return (
                                                <label key={opt.value} className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${activo ? 'border-violet-400 bg-white dark:bg-slate-900' : 'border-gray-200 dark:border-slate-700 hover:border-violet-300'}`}>
                                                    <input
                                                        type="radio"
                                                        name="posComprobanteDefault"
                                                        className="mt-0.5 accent-violet-600"
                                                        checked={activo}
                                                        disabled={vm.savingPosComprobanteDefault}
                                                        onChange={() => vm.handlePosComprobanteDefaultChange(opt.value)}
                                                    />
                                                    <span>
                                                        <span className="block text-sm font-semibold text-gray-900 dark:text-white">{opt.titulo}</span>
                                                        <span className="block text-xs text-gray-600 dark:text-gray-400 mt-0.5">{opt.detalle}</span>
                                                    </span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                    {vm.savingPosComprobanteDefault && <p className="text-xs text-violet-600 dark:text-violet-400 mt-1">Guardando configuración...</p>}
                                </div>

                                {/* Exigir Boleta/Factura cuando el cobro es bancarizado (Yape/Plin/Transferencia/Tarjeta). Opt-in por empresa. */}
                                <div className="mt-3 p-3 rounded-lg border border-violet-100 dark:border-violet-900/30 bg-violet-50/40 dark:bg-violet-900/10" data-testid="pos-exigir-cpe-config">
                                    <p className="text-sm font-semibold text-gray-900 dark:text-white">Pagos por Yape, Plin, transferencia o tarjeta</p>
                                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 mb-2">
                                        Estos pagos quedan registrados en el banco y SUNAT puede cruzarlos con tus comprobantes. Decide si esas ventas pueden salir como Nota de Venta o deben tener Boleta/Factura.
                                    </p>
                                    <div className="space-y-2">
                                        {[
                                            { value: false, titulo: 'Permitir Nota de Venta', detalle: 'La cajera elige el comprobante sin importar cómo paga el cliente (comportamiento normal).' },
                                            { value: true, titulo: 'Exigir Boleta o Factura', detalle: 'Si el cliente paga por Yape, Plin, transferencia o tarjeta, el POS no deja cerrar la venta como Nota de Venta: pide cambiar a Boleta o Factura. En efectivo la cajera sigue eligiendo.' },
                                        ].map((opt) => {
                                            const activo = Boolean((perfil.empresa as any).posExigirCpeMedioPago) === opt.value;
                                            return (
                                                <label key={String(opt.value)} className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${activo ? 'border-violet-400 bg-white dark:bg-slate-900' : 'border-gray-200 dark:border-slate-700 hover:border-violet-300'}`}>
                                                    <input
                                                        type="radio"
                                                        name="posExigirCpeMedioPago"
                                                        className="mt-0.5 accent-violet-600"
                                                        checked={activo}
                                                        disabled={vm.savingControlFlag === 'posExigirCpeMedioPago'}
                                                        onChange={() => vm.handleControlFlagToggle('posExigirCpeMedioPago', opt.value)}
                                                    />
                                                    <span>
                                                        <span className="block text-sm font-semibold text-gray-900 dark:text-white">{opt.titulo}</span>
                                                        <span className="block text-xs text-gray-600 dark:text-gray-400 mt-0.5">{opt.detalle}</span>
                                                    </span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                    {vm.savingControlFlag === 'posExigirCpeMedioPago' && <p className="text-xs text-violet-600 dark:text-violet-400 mt-1">Guardando configuración...</p>}
                                </div>

                                {/* ── Sedes y catálogo ── */}
                                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                        <Icon icon="solar:shop-2-bold-duotone" width={14} />
                                        Sedes y catálogo
                                    </p>
                                </div>
                                <label className="flex items-start gap-3 p-3 rounded-lg border border-violet-100 dark:border-violet-900/30 bg-violet-50/40 dark:bg-violet-900/10 cursor-pointer hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean((perfil.empresa as any).catalogoPorSede)}
                                        disabled={vm.savingControlFlag === 'catalogoPorSede'}
                                        onChange={(e) => vm.handleControlFlagToggle('catalogoPorSede', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-violet-600 dark:text-violet-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-violet-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Catálogo independiente por sede</p>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Desactivado: cada producto nuevo queda disponible en todas tus sedes (catálogo compartido).
                                            Activado: un producto creado o importado desde una sede existe <span className="font-semibold">solo en esa sede</span>; no aparece en el inventario ni en el POS de las otras hasta que lo asignes
                                            (en la ficha del producto, con "Asignar a sede" en Inventario, o automáticamente al trasladarle stock).
                                        </p>
                                        <p className="text-xs text-slate-400 mt-1">No cambia los productos que ya tienes: solo define cómo se crean los nuevos y qué sedes nuevas heredan el catálogo.</p>
                                        {vm.savingControlFlag === 'catalogoPorSede' && <p className="text-xs text-violet-600 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                        <Icon icon="solar:shield-check-bold-duotone" width={14} />
                                        Control interno
                                    </p>
                                </div>
                                <label className="flex items-start gap-3 p-3 rounded-lg border border-rose-100 dark:border-rose-900/30 bg-rose-50/40 dark:bg-rose-900/10 cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean((perfil.empresa as any).requiereAprobacionGastos)}
                                        disabled={vm.savingControlFlag === 'requiereAprobacionGastos'}
                                        onChange={(e) => vm.handleControlFlagToggle('requiereAprobacionGastos', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-rose-600 dark:text-rose-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-rose-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Aprobar gastos de vendedores</p>
                                        <p className="text-xs text-slate-500 mt-1">Los gastos de caja que registren tus vendedores quedarán pendientes y no afectarán el cierre hasta que tú los apruebes. Los tuyos se aprueban solos.</p>
                                        {vm.savingControlFlag === 'requiereAprobacionGastos' && <p className="text-xs text-rose-600 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <label className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-rose-100 dark:border-rose-900/30 bg-rose-50/40 dark:bg-rose-900/10 cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean((perfil.empresa as any).requiereAprobacionCompras)}
                                        disabled={vm.savingControlFlag === 'requiereAprobacionCompras'}
                                        onChange={(e) => vm.handleControlFlagToggle('requiereAprobacionCompras', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-rose-600 dark:text-rose-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-rose-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Aprobar compras de vendedores</p>
                                        <p className="text-xs text-slate-500 mt-1">Las compras que registren tus vendedores quedarán pendientes: el stock recién ingresa y se aceptan pagos cuando tú las apruebes.</p>
                                        {vm.savingControlFlag === 'requiereAprobacionCompras' && <p className="text-xs text-rose-600 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <label className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-sky-100 dark:border-sky-900/30 bg-sky-50/40 dark:bg-sky-900/10 cursor-pointer hover:bg-sky-50 dark:hover:bg-sky-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean((perfil.empresa as any).requiereCajaParaEmitir)}
                                        disabled={vm.savingControlFlag === 'requiereCajaParaEmitir'}
                                        onChange={(e) => vm.handleControlFlagToggle('requiereCajaParaEmitir', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-sky-600 dark:text-sky-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-sky-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Exigir caja abierta para emitir comprobantes</p>
                                        <p className="text-xs text-slate-500 mt-1">Nadie (incluido tú) podrá emitir facturas, boletas, notas de venta ni tickets sin tener su caja abierta en su sede. Las cotizaciones no lo requieren.</p>
                                        {vm.savingControlFlag === 'requiereCajaParaEmitir' && <p className="text-xs text-sky-600 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <label className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-sky-100 dark:border-sky-900/30 bg-sky-50/40 dark:bg-sky-900/10 cursor-pointer hover:bg-sky-50 dark:hover:bg-sky-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean((perfil.empresa as any).cajaPrellenarMontosCierre)}
                                        disabled={vm.savingControlFlag === 'cajaPrellenarMontosCierre'}
                                        onChange={(e) => vm.handleControlFlagToggle('cajaPrellenarMontosCierre', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-sky-600 dark:text-sky-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-sky-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Al cerrar caja, traer los montos del sistema</p>
                                        <p className="text-xs text-slate-500 mt-1">
                                            El formulario de cierre viene con el efectivo, Yape, Plin, tarjeta y transferencia ya calculados por el sistema: la cajera solo revisa y guarda. Para negocios que no arquean y se guían del sistema.
                                        </p>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Apágalo si quieres un arqueo real: los campos salen vacíos, la persona cuenta el cajón y escribe lo que encontró, y la diferencia contra lo esperado significa algo.
                                        </p>
                                        {vm.savingControlFlag === 'cajaPrellenarMontosCierre' && <p className="text-xs text-sky-600 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <label data-testid="config-precios-sin-igv" className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-amber-100 dark:border-amber-900/30 bg-amber-50/40 dark:bg-amber-900/10 cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean((perfil.empresa as any).preciosSinIgv)}
                                        disabled={vm.savingControlFlag === 'preciosSinIgv'}
                                        onChange={(e) => vm.handleControlFlagToggle('preciosSinIgv', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-amber-600 dark:text-amber-500 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-amber-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-white">Mis precios son sin IGV</p>
                                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                                            Tus productos gravados se guardan sin IGV y al facturar se suma el 18 % (ej.: 129.90 → 153.28).
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">Aplica al punto de venta web (boleta, factura, nota de venta y cotización). Lo exonerado, inafecto y de exportación no cambia, ni los documentos ya emitidos.</p>
                                        {vm.savingControlFlag === 'preciosSinIgv' && <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <label data-testid="config-credito-notas-sin-vencimiento" className="mt-3 flex items-start gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={Boolean((perfil.empresa as any).creditoNotasSinVencimiento)}
                                        disabled={vm.savingControlFlag === 'creditoNotasSinVencimiento'}
                                        onChange={(e) => vm.handleControlFlagToggle('creditoNotasSinVencimiento', e.target.checked)}
                                        className="mt-1 w-4 h-4 text-violet-600 rounded border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-violet-500"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-white">Notas al crédito sin fecha de vencimiento</p>
                                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                                            La nota de pedido y la nota de venta al crédito se pueden emitir sin fecha de vencimiento. La boleta y la factura la siguen pidiendo.
                                        </p>
                                        {vm.savingControlFlag === 'creditoNotasSinVencimiento' && <p className="text-xs text-violet-600 dark:text-violet-400 mt-1">Guardando configuración...</p>}
                                    </div>
                                </label>
                                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-1 flex items-center gap-1.5">
                                        <Icon icon="solar:chart-2-bold-duotone" width={14} />
                                        Análisis financiero · Tratamiento del IGV en las ventas
                                    </p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Define qué IGV se descuenta de tus ventas para calcular las ventas netas y la ganancia en Rentabilidad, Productos, Categorías y Evolución. Cada negocio lleva su criterio; se aplica a todos los meses.</p>
                                    <div className="space-y-2">
                                        {([
                                            ['ELECTRONICOS', 'Descontar el IGV solo de facturas, boletas y notas de crédito/débito', 'Recomendado. Las notas de venta y tickets cuentan íntegros, porque ese IGV no se declara ni se paga.'],
                                            ['TODOS', 'Descontar el IGV de todos los documentos, incluidas notas de venta', 'Para negocios que trabajan con valor de venta = total ÷ 1.18 en todo lo que venden.'],
                                            ['NINGUNO', 'No descontar IGV (ventas brutas)', 'La ganancia se calcula sobre lo cobrado, sin separar el IGV.'],
                                        ] as const).map(([valor, titulo, detalle]) => {
                                            const actual = String((perfil.empresa as any).criterioIgvVentas || 'ELECTRONICOS');
                                            return (
                                                <label key={valor} className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${actual === valor ? 'border-violet-300 bg-violet-50/60 dark:border-violet-700 dark:bg-violet-900/20' : 'border-gray-100 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800/40'}`}>
                                                    <input
                                                        type="radio"
                                                        name="criterioIgvVentas"
                                                        value={valor}
                                                        checked={actual === valor}
                                                        disabled={vm.savingCriterioIgv}
                                                        onChange={() => vm.handleCriterioIgvChange(valor)}
                                                        className="mt-1 w-4 h-4 text-violet-600 border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-violet-500"
                                                    />
                                                    <div>
                                                        <p className="text-sm font-semibold text-gray-900 dark:text-white">{titulo}</p>
                                                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{detalle}</p>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                        {vm.savingCriterioIgv && <p className="text-xs text-violet-600 dark:text-violet-400">Guardando configuración...</p>}
                                    </div>
                                </div>
                                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                        <Icon icon="solar:document-text-bold-duotone" width={14} />
                                        Formato de Cotización
                                    </p>
                                    <p className="text-xs text-slate-500">Ahora se configura desde <span className="font-semibold text-slate-700">Cotizaciones → Configurar formato</span>, con vista previa en vivo (mostrar/ocultar y tamaño de cada elemento).</p>
                                </div>
                                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                        <Icon icon="solar:printer-bold-duotone" width={14} />
                                        Tamaño del Logo en Comprobantes
                                    </p>
                                    <div className="flex items-center gap-2">
                                        <select
                                            disabled={vm.savingTicketLogoSize}
                                            value={perfil.empresa.ticketLogoSize ?? 96}
                                            onChange={(e) => vm.handleTicketLogoSizeChange(Number(e.target.value))}
                                            className="px-3 py-2 text-sm rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[var(--accent)]"
                                        >
                                            <option value={64}>Extra Pequeño (64px)</option>
                                            <option value={96}>Pequeño (96px)</option>
                                            <option value={128}>Normal (128px)</option>
                                            <option value={160}>Grande (160px)</option>
                                            <option value={192}>Extra Grande (192px)</option>
                                            <option value={256}>Enorme (256px)</option>
                                            <option value={320}>Gigante (320px)</option>
                                            <option value={384}>Máximo Ancho (384px)</option>
                                        </select>
                                        {vm.savingTicketLogoSize && <span className="text-xs text-blue-600">Guardando...</span>}
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1">Ajusta el tamaño con el que se imprime tu logo en todos los formatos: ticket 80mm, A4, A5, cotizaciones y guías de remisión.</p>
                                </div>
                                {usaLotesFarmaciaRubro(perfil.empresa.rubro?.nombre) && (
                                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                                        <p className="text-xs font-bold text-violet-600 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                            <Icon icon="solar:medical-kit-bold-duotone" width={14} />
                                            Director Técnico Q.F. (Libro Control DIGEMID)
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="text"
                                                className="flex-1 px-3 py-2 text-sm rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-violet-500"
                                                placeholder="Q.F. Nombre Apellido — CQP 12345"
                                                value={directorInput ?? (perfil.empresa.directorTecnico ?? '')}
                                                onChange={e => setDirectorInput(e.target.value)}
                                            />
                                            <button
                                                disabled={savingDirectorTecnico || directorInput === null}
                                                onClick={() => vm.handleDirectorTecnicoSave(directorInput ?? '', () => setDirectorInput(null))}
                                                className="px-3 py-2 btn-accent disabled:opacity-50 disabled:cursor-not-allowed text-sm font-bold rounded-xl transition-colors"
                                            >
                                                {savingDirectorTecnico ? '...' : 'Guardar'}
                                            </button>
                                        </div>
                                        <p className="text-xs text-slate-500 mt-1">Aparece en el Libro de Control de Psicotrópicos — DS 023-2001-SA</p>
                                    </div>
                                )}
                                {perfil.empresa.tipoEmpresa === 'FORMAL' && (
                                    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-slate-800">
                                        <p className="text-xs font-bold text-sky-700 dark:text-sky-400 uppercase tracking-wide mb-1 flex items-center gap-1.5">
                                            <Icon icon="solar:shield-check-bold-duotone" width={14} />
                                            Consulta de Validez SUNAT
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                                            <strong>Opcional:</strong> el botón <strong>“Verificar en SUNAT”</strong> ya funciona sin esto. Si cargas las credenciales de API que generas una vez en tu Clave SOL (Menú SOL → Empresas → Comprobantes de pago → Consulta de validez del CPE → Credenciales de API), el sistema consulta directo a SUNAT con ellas.
                                        </p>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <input
                                                type="text"
                                                className="px-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                                                placeholder="Client ID"
                                                autoComplete="off"
                                                value={sunatClientIdInput ?? (perfil.empresa.sunatClientId ?? '')}
                                                onChange={e => setSunatClientIdInput(e.target.value)}
                                            />
                                            <input
                                                type="password"
                                                className="px-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                                                autoComplete="new-password"
                                                placeholder={perfil.empresa.tieneSunatClientSecret ? 'Client Secret (guardado — escribe para cambiarlo)' : 'Client Secret'}
                                                value={sunatClientSecretInput ?? ''}
                                                onChange={e => setSunatClientSecretInput(e.target.value)}
                                            />
                                        </div>
                                        <button
                                            disabled={vm.savingSunatValidez || (sunatClientIdInput === null && sunatClientSecretInput === null)}
                                            onClick={() => vm.handleSunatValidezSave(
                                                sunatClientIdInput ?? (perfil.empresa.sunatClientId ?? ''),
                                                sunatClientSecretInput ?? '',
                                                () => { setSunatClientIdInput(null); setSunatClientSecretInput(null); },
                                            )}
                                            className="mt-2 px-3 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl transition-colors"
                                        >
                                            {vm.savingSunatValidez ? '...' : 'Guardar credenciales'}
                                        </button>
                                        {/* ── SIRE: credenciales aparte (ver sire.client.ts) ── */}
                                        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800" data-testid="config-sire">
                                            <p className="text-xs font-bold text-slate-700 dark:text-gray-400 uppercase tracking-wide mb-1 flex items-center gap-1.5">
                                                <Icon icon="solar:cloud-download-bold-duotone" width={14} />
                                                SIRE · traer mis compras de SUNAT
                                            </p>
                                            <p className="text-xs text-slate-500 dark:text-gray-400 mb-2">
                                                Permite descargar del SIRE las compras que SUNAT tiene a nombre de tu RUC (incluso las que nunca registraste).
                                                Son credenciales <strong>distintas</strong> a las de arriba: se generan en Menú SOL → <strong>Credenciales de API SUNAT → Gestión</strong>, marcando el servicio
                                                <strong> “MIGE RCE y RVIE - SIRE”</strong>. El SIRE además exige tu usuario y clave SOL; la clave se guarda cifrada y nunca se muestra.
                                            </p>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                <input
                                                    type="text"
                                                    className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                                                    placeholder="Client ID del SIRE"
                                                    autoComplete="off"
                                                    value={sireClientIdInput ?? (vm.sireEstado?.clientId ?? perfil.empresa.sireClientId ?? '')}
                                                    onChange={e => setSireClientIdInput(e.target.value)}
                                                />
                                                <input
                                                    type="password"
                                                    className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                                                    autoComplete="new-password"
                                                    placeholder={perfil.empresa.tieneSireClientSecret ? 'Client Secret del SIRE (guardado — escribe para cambiarlo)' : 'Client Secret del SIRE'}
                                                    value={sireSecretInput}
                                                    onChange={e => setSireSecretInput(e.target.value)}
                                                />
                                                <input
                                                    type="text"
                                                    className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                                                    placeholder="Usuario SOL"
                                                    autoComplete="off"
                                                    value={sireUsuarioInput ?? (vm.sireEstado?.usuarioSol ?? perfil.empresa.sireUsuarioSol ?? '')}
                                                    onChange={e => setSireUsuarioInput(e.target.value)}
                                                />
                                                <input
                                                    type="password"
                                                    className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                                                    autoComplete="new-password"
                                                    placeholder={vm.sireEstado?.configurado ? 'Clave SOL (guardada — escribe para cambiarla)' : 'Clave SOL'}
                                                    value={sireClaveInput}
                                                    onChange={e => setSireClaveInput(e.target.value)}
                                                />
                                            </div>
                                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                                <button
                                                    disabled={vm.savingSire}
                                                    onClick={() => vm.handleSireSave({
                                                        clientId: sireClientIdInput ?? (vm.sireEstado?.clientId ?? perfil.empresa.sireClientId ?? ''),
                                                        clientSecret: sireSecretInput,
                                                        usuarioSol: sireUsuarioInput ?? (vm.sireEstado?.usuarioSol ?? perfil.empresa.sireUsuarioSol ?? ''),
                                                        claveSol: sireClaveInput,
                                                    }).then(() => { setSireSecretInput(''); setSireClaveInput(''); })}
                                                    className="px-3 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition-colors"
                                                >
                                                    {vm.savingSire ? '...' : 'Guardar credenciales del SIRE'}
                                                </button>
                                                <button
                                                    disabled={vm.probandoSire || !vm.sireEstado?.configurado}
                                                    onClick={() => vm.handleSireProbar()}
                                                    title={vm.sireEstado?.configurado ? undefined : 'Primero guarda las credenciales'}
                                                    className="px-3 py-2 border border-sky-200 dark:border-sky-900 text-sky-700 dark:text-sky-300 text-sm font-bold rounded-xl hover:bg-sky-50 dark:hover:bg-sky-950/30 disabled:opacity-50 transition-colors"
                                                    data-testid="probar-sire"
                                                >
                                                    {vm.probandoSire ? 'Probando...' : 'Probar conexión'}
                                                </button>
                                                {vm.sireEstado && (
                                                    <span className={`text-xs font-semibold ${vm.sireEstado.configurado ? 'text-emerald-600' : 'text-slate-400'}`}>
                                                        {vm.sireEstado.configurado ? 'Configurado' : `Falta: ${vm.sireEstado.falta.join(', ')}`}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    {/* Uso de Comprobantes + Plan Actual en una sola caja, al lado de Configuración del Negocio */}
                    <div className={`${cardCls} p-5 lg:order-2 ${configTab}`}>
                        {perfil.empresa.tipoEmpresa === 'FORMAL' && usageStats && (
                        <div className="mb-5 pb-5 border-b border-slate-100 dark:border-slate-800">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2.5">
                                    <span className={`p-2 rounded-xl ${usageStats.limiteAlcanzado ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-300' : usageStats.alerta80 ? 'bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-300' : 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-300'}`}>
                                        <Icon icon="solar:document-bold-duotone" width="20" />
                                    </span>
                                    Uso de Comprobantes SUNAT
                                </h2>
                                <span className="text-sm text-slate-400">{usageStats.mesActual}</span>
                            </div>
                            <div className="mb-4">
                                <div className="flex justify-between mb-2">
                                    <span className="text-sm font-medium text-slate-700">
                                        {usageStats.comprobantesEmitidos} / {comprobantesIlimitados ? 'Ilimitado' : usageStats.limiteMaximo} comprobantes
                                    </span>
                                    {!comprobantesIlimitados && (
                                        <span className={`text-sm font-bold ${usageStats.limiteAlcanzado ? 'text-rose-600' : usageStats.alerta80 ? 'text-orange-600' : 'text-blue-600'}`}>{usageStats.porcentajeUso}%</span>
                                    )}
                                </div>
                                {!comprobantesIlimitados && (
                                    <div className="w-full bg-slate-100 rounded-full h-3">
                                        <div className={`h-3 rounded-full transition-all duration-500 ${usageStats.limiteAlcanzado ? 'bg-rose-500' : usageStats.alerta80 ? 'bg-orange-500' : 'bg-blue-500'}`} style={{ width: `${Math.min(usageStats.porcentajeUso, 100)}%` }}></div>
                                    </div>
                                )}
                                {(usageStats.facturasYBoletas !== undefined || usageStats.guiasRemision !== undefined) && (
                                    <div className="flex gap-4 mt-2">
                                        <span className="text-xs text-slate-500">Facturas/Boletas: <span className="font-semibold text-slate-700">{usageStats.facturasYBoletas ?? 0}</span></span>
                                        <span className="text-xs text-slate-500">Guías de Remisión: <span className="font-semibold text-slate-700">{usageStats.guiasRemision ?? 0}</span></span>
                                    </div>
                                )}
                            </div>
                            {!comprobantesIlimitados && usageStats.limiteAlcanzado && (
                                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-start gap-3">
                                    <Icon icon="solar:danger-triangle-bold" className="text-rose-500 text-xl flex-shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-sm font-bold text-rose-700">Límite de comprobantes alcanzado</p>
                                        <p className="text-sm text-rose-600 mt-1">Has alcanzado el máximo de {usageStats.limiteMaximo} comprobantes de tu plan "{usageStats.plan}". Para continuar emitiendo, contacta a soporte.</p>
                                    </div>
                                </div>
                            )}
                            {!comprobantesIlimitados && usageStats.alerta80 && !usageStats.limiteAlcanzado && (
                                <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 flex items-start gap-3">
                                    <Icon icon="solar:bell-bold" className="text-orange-500 text-xl flex-shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-sm font-bold text-orange-700">Atención: 80% del límite utilizado</p>
                                        <p className="text-sm text-orange-600 mt-1">Te quedan {usageStats.restantes} comprobantes disponibles este mes.</p>
                                    </div>
                                </div>
                            )}
                            {comprobantesIlimitados ? (
                                <p className="text-sm text-slate-500">Plan sin límite de comprobantes este mes.</p>
                            ) : (
                                !usageStats.alerta80 && !usageStats.limiteAlcanzado && (<p className="text-sm text-slate-500">Te quedan <span className="font-bold text-blue-600">{usageStats.restantes}</span> comprobantes disponibles este mes.</p>)
                            )}
                        </div>
                        )}
                        <SectionHeader icon="solar:card-bold-duotone" title="Plan Actual" chip="bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-300" />
                        <div className="space-y-4">
                            <Field label="Nombre del Plan"><p className={`${theme.text} font-bold text-sm`}>{perfil.empresa.plan.nombre}</p></Field>
                            <Field label="Descripción"><p className="text-slate-700 dark:text-slate-200 font-semibold text-sm">{perfil.empresa.plan.descripcion}</p></Field>
                            <Field label="Precio"><p className="text-slate-800 font-extrabold text-lg">S/ {(Number((perfil.empresa as any)?.precioClienteFinal) > 0 ? Number((perfil.empresa as any).precioClienteFinal) : Number(perfil.empresa?.plan?.costo)).toFixed(2)}</p></Field>
                            <Field label="Duración"><p className="text-slate-700 dark:text-slate-200 font-semibold text-sm">{perfil.empresa.plan.duracionDias} días</p></Field>
                            <Field label="Tipo de Plan"><span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${perfil.empresa.plan.esPrueba ? 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-300' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-300'}`}>{perfil.empresa.plan.esPrueba ? 'Versión de Prueba' : 'Plan Premium'}</span></Field>
                        </div>
                    </div>
                    <div className={`${cardCls} p-5 lg:order-6 ${configTab}`}>
                        <SectionHeader icon="solar:calendar-mark-bold-duotone" title="Suscripción Actual" chip="bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-300" />
                        <div className="space-y-4">
                            {perfil.empresa.fechaActivacion && <Field label="Fecha de Activación"><p className="text-slate-700 dark:text-slate-200 font-semibold text-sm">{vm.formatearFechaSolo(perfil.empresa.fechaActivacion)}</p></Field>}
                            {perfil.empresa.fechaExpiracion && <Field label="Fecha de Expiración"><p className="text-slate-700 dark:text-slate-200 font-semibold text-sm">{vm.formatearFechaSolo(perfil.empresa.fechaExpiracion)}</p></Field>}
                            <Field label="Estado actual"><span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${vm.obtenerColorEstado()}`}>{vm.obtenerEstadoSuscripcion()}</span></Field>
                        </div>
                    </div>
                    {/* Cuentas Bancarias — al lado de Suscripción Actual */}
                    <div className={`${cardCls} p-5 lg:order-7 ${configTab}`}>
                        <CuentasBancariasConfig />
                    </div>
                    {/* Resumen diario de stock bajo por correo/WhatsApp (solo administradores) */}
                    {(perfil?.rol === 'ADMIN_EMPRESA' || perfil?.rol === 'ADMIN_SISTEMA') && (
                        <div className={`${cardCls} p-5 lg:order-8 ${configTab}`}>
                            <AlertasStockConfig />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
