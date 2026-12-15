import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import Modal from '@/components/Modal';
import Button from '@/components/Button';
import type { ClaveInicialDatos } from '@/utils/claveInicial';

type Props = {
    datos: ClaveInicialDatos | null;
    onClose: () => void;
    titulo?: string;
};

/** Aviso que se queda en pantalla con el usuario y la clave inicial. */
export default function ClaveInicialModal({ datos, onClose, titulo = 'Clave inicial' }: Props) {
    const [copiado, setCopiado] = useState<'si' | 'no' | null>(null);

    useEffect(() => {
        setCopiado(null);
    }, [datos]);

    const copiar = async () => {
        if (!datos) return;
        try {
            await navigator.clipboard.writeText(datos.clave);
            setCopiado('si');
        } catch {
            setCopiado('no');
        }
    };

    return (
        <Modal isOpenModal={!!datos} closeModal={onClose} title={titulo} width="460px" icon="solar:key-bold-duotone" iconClass="bg-amber-50 text-amber-600">
            {datos && (
                <div className="p-5 space-y-4" data-testid="clave-inicial">
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                        <Icon icon="solar:danger-triangle-bold" width={18} className="mt-0.5 shrink-0 text-amber-500" />
                        <p><strong>Guárdala ahora: no se volverá a mostrar.</strong> Entrégasela a la persona para que ingrese y la cambie.</p>
                    </div>

                    {datos.usuario && (
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Usuario</p>
                            <p className="mt-1 select-all break-all text-sm font-medium text-gray-900 dark:text-white" data-testid="clave-inicial-usuario">{datos.usuario}</p>
                        </div>
                    )}

                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Clave inicial</p>
                        <div className="mt-1 flex items-center gap-2">
                            <code className="flex-1 select-all break-all rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 font-mono text-base text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" data-testid="clave-inicial-valor">{datos.clave}</code>
                            <Button type="button" color="default" onClick={copiar} data-testid="clave-inicial-copiar">Copiar</Button>
                        </div>
                        {copiado === 'si' && <p className="mt-1.5 text-xs text-emerald-600" role="status">Clave copiada.</p>}
                        {copiado === 'no' && <p className="mt-1.5 text-xs text-red-600" role="status">No se pudo copiar. Selecciónala y cópiala a mano.</p>}
                    </div>

                    <Button type="button" color="primary" className="w-full" onClick={onClose} data-testid="clave-inicial-cerrar">Ya la guardé</Button>
                </div>
            )}
        </Modal>
    );
}
