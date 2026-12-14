import { useCallback, useEffect, useState } from 'react';
import { get, patch } from '@/utils/fetch';
import type { SinRecogerResponse } from './sinRecoger';

/** Paquetes en la agencia sin recoger. Se carga al abrir Couriers para el contador de la pestaña. */
export function useSinRecoger() {
    const [data, setData] = useState<SinRecogerResponse | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const recargar = useCallback(async () => {
        setCargando(true);
        const r = await get<SinRecogerResponse>('envio-despacho/sin-recoger');
        if (r.success && r.data) {
            setData(r.data);
            setError(null);
        } else setError(r.error || 'No se pudo cargar los paquetes sin recoger.');
        setCargando(false);
    }, []);

    useEffect(() => { void recargar(); }, [recargar]);

    /** Marca como devueltos; devuelve cuántos quedaron marcados. */
    const devolver = useCallback(async (ids: number[], nota: string) => {
        let ok = 0;
        for (const id of ids) {
            const r = await patch(`envio-despacho/comprobante/${id}/devuelto`, { nota });
            if (r.success) ok++;
        }
        await recargar();
        return ok;
    }, [recargar]);

    return { data, cargando, error, recargar, devolver };
}
