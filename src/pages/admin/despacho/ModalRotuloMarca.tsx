import { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { useAuthStore } from '@/zustand/auth';
import useAlertStore from '@/zustand/alert';
import { imagenADataUrl } from '@/features/admin/etiquetas/etiquetasPedido';
import { RotuloMarca } from './RotuloMarca';
import { ROTULO_EJEMPLO, ROTULO_MARCA_DEFAULT, type RotuloMarcaConfig } from './rotuloMarcaConfig';
import { useRotuloMarca } from './useRotuloMarca';

const inputCls =
    'w-full rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40';

/** 210 mm a 96 dpi; la vista previa se escala al ancho del panel. */
const ANCHO_ROTULO_PX = 794;

/**
 * Diseño del rótulo "Mi diseño · 2 por hoja A4": se guarda en la empresa y
 * sale igual en todos sus equipos. Vista previa con datos de ejemplo.
 */
export default function ModalRotuloMarca({ onClose }: { onClose: () => void }) {
    const empresa = (useAuthStore((s) => s.auth) as any)?.empresa || {};
    const { cfg: guardada, guardar } = useRotuloMarca(true);
    const [cfg, setCfg] = useState<RotuloMarcaConfig>(guardada ?? ROTULO_MARCA_DEFAULT);
    const [guardando, setGuardando] = useState(false);
    const archivoRef = useRef<HTMLInputElement>(null);
    const previaRef = useRef<HTMLDivElement>(null);
    const [escala, setEscala] = useState(0.5);

    useEffect(() => { if (guardada) setCfg(guardada); }, [guardada]);
    useEffect(() => {
        const medir = () => setEscala(Math.min(1, (previaRef.current?.clientWidth ?? 400) / ANCHO_ROTULO_PX));
        medir();
        window.addEventListener('resize', medir);
        return () => window.removeEventListener('resize', medir);
    }, []);

    const cambiar = (p: Partial<RotuloMarcaConfig>) => setCfg((c) => ({ ...c, ...p }));

    const subir = async (archivo?: File) => {
        if (!archivo) return;
        try {
            cambiar({ fondo: await imagenADataUrl(archivo, 1600), modo: 'fondo' });
        } catch (e: any) {
            useAlertStore.getState().alert(e?.message || 'No se pudo leer la imagen', 'error');
        }
    };

    const onGuardar = async () => {
        setGuardando(true);
        try {
            await guardar(cfg);
            useAlertStore.getState().alert('Diseño del rótulo guardado', 'success');
            onClose();
        } catch (e: any) {
            useAlertStore.getState().alert(e?.response?.data?.message || e?.message || 'No se pudo guardar', 'error');
        } finally {
            setGuardando(false);
        }
    };

    const casilla = (clave: 'mostrarDni' | 'mostrarDestino' | 'mostrarCourier' | 'mostrarAgencia' | 'mostrarCelular', texto: string) => (
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" checked={cfg[clave]} onChange={(e) => cambiar({ [clave]: e.target.checked } as Partial<RotuloMarcaConfig>)} className="h-4 w-4 rounded" />
            {texto}
        </label>
    );

    const logo = empresa.logo as string | undefined;
    const marca = String(empresa.nombreComercial || empresa.razonSocial || '');

    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Diseño del rótulo">
            <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-slate-800">
                    <div>
                        <h3 className="text-base font-bold text-gray-900 dark:text-white">Diseño del rótulo</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Media hoja A4, dos rótulos por hoja. Se guarda para todos tus equipos.</p>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800" aria-label="Cerrar">
                        <Icon icon="mdi:close" width={20} />
                    </button>
                </div>

                <div className="grid flex-1 gap-5 overflow-y-auto p-5 lg:grid-cols-[320px_1fr]">
                    <div className="space-y-4">
                        <div>
                            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-gray-400">Diseño</p>
                            <div className="grid grid-cols-2 gap-2">
                                {(['marca', 'fondo'] as const).map((m) => (
                                    <button
                                        key={m}
                                        type="button"
                                        onClick={() => cambiar({ modo: m })}
                                        className={`rounded-xl border p-2.5 text-left text-xs ${cfg.modo === m ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-slate-700'}`}
                                    >
                                        <span className="block text-sm font-semibold text-gray-900 dark:text-white">{m === 'marca' ? 'Logo y franja' : 'Mi imagen'}</span>
                                        <span className="text-gray-500 dark:text-gray-400">{m === 'marca' ? 'Tu logo arriba y tus datos en una franja.' : 'Tu diseño completo de fondo.'}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {cfg.modo === 'fondo' ? (
                            <div className="space-y-2">
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    Imagen horizontal (proporción de media hoja A4, p. ej. 2480×1748 px) con el centro libre: ahí van los datos.
                                </p>
                                <input ref={archivoRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void subir(e.target.files?.[0])} />
                                <div className="flex gap-2">
                                    <button type="button" onClick={() => archivoRef.current?.click()} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700">
                                        {cfg.fondo ? 'Cambiar imagen' : 'Subir imagen'}
                                    </button>
                                    {cfg.fondo && (
                                        <button type="button" onClick={() => cambiar({ fondo: '' })} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20">
                                            Quitar
                                        </button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {!logo && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">Sube tu logo en Perfil de la empresa para que salga arriba.</p>}
                                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
                                    Color de la franja
                                    <input type="color" value={cfg.colorBarra} onChange={(e) => cambiar({ colorBarra: e.target.value })} className="mt-1 block h-9 w-full cursor-pointer rounded-lg border border-gray-200 dark:border-slate-700" />
                                </label>
                                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
                                    Franja · línea 1
                                    <input className={`${inputCls} mt-1`} value={cfg.pie} maxLength={90} placeholder="Cosmética · Cuidado del hogar · Industrial" onChange={(e) => cambiar({ pie: e.target.value })} />
                                </label>
                                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
                                    Franja · línea 2
                                    <input className={`${inputCls} mt-1`} value={cfg.contacto} maxLength={90} placeholder="WhatsApp 902 848 858 · 902 647 001 · @tumarca" onChange={(e) => cambiar({ contacto: e.target.value })} />
                                </label>
                            </div>
                        )}

                        <div>
                            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-gray-400">Qué va en el rótulo</p>
                            <div className="space-y-1.5">
                                <p className="text-sm text-gray-500 dark:text-gray-400">✓ Nombre y apellido (siempre)</p>
                                {casilla('mostrarDni', 'DNI')}
                                {casilla('mostrarDestino', 'Destino')}
                                {casilla('mostrarCourier', 'Con quién va (Shalom, Olva, inDrive, repartidor)')}
                                {casilla('mostrarAgencia', 'Agencia de destino')}
                                {casilla('mostrarCelular', 'Celular')}
                            </div>
                        </div>

                        <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
                            Texto destacado
                            <input className={`${inputCls} mt-1`} value={cfg.destacado} maxLength={24} placeholder="FRÁGIL (vacío = no va)" onChange={(e) => cambiar({ destacado: e.target.value })} />
                        </label>
                    </div>

                    <div>
                        <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-gray-400">Vista previa (datos de ejemplo)</p>
                        <div ref={previaRef} className="w-full overflow-hidden rounded-xl border border-gray-200 bg-gray-50 dark:border-slate-700" style={{ height: `${148 * 3.7795 * escala}px` }}>
                            <div style={{ transform: `scale(${escala})`, transformOrigin: 'top left', width: `${ANCHO_ROTULO_PX}px` }} data-testid="rotulo-marca-previa">
                                <RotuloMarca d={ROTULO_EJEMPLO} cfg={cfg} logo={logo} marca={marca} />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-gray-100 px-5 py-3 dark:border-slate-800">
                    <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-slate-800">Cancelar</button>
                    <button type="button" onClick={() => void onGuardar()} disabled={guardando} className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60" data-testid="rotulo-marca-guardar">
                        {guardando ? 'Guardando…' : 'Guardar diseño'}
                    </button>
                </div>
            </div>
        </div>
    );
}
