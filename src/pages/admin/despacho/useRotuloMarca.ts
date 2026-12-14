import { useCallback, useEffect, useState } from 'react';
import { get, put } from '@/utils/fetch';
import { ROTULO_MARCA_DEFAULT, rotuloMarcaDesdeEmpresa, type RotuloMarcaConfig } from './rotuloMarcaConfig';

/**
 * Diseño del rótulo de la empresa (GET /empresa/mia). Se lee una vez por
 * sesión de la página: no va en auth/me para no cargar la imagen en cada login.
 */
let cache: RotuloMarcaConfig | null = null;
let pedido: Promise<RotuloMarcaConfig> | null = null;
const oyentes = new Set<(c: RotuloMarcaConfig) => void>();

const cargar = (): Promise<RotuloMarcaConfig> => {
    if (cache) return Promise.resolve(cache);
    pedido ??= get('empresa/mia')
        .then((resp: any) => (cache = rotuloMarcaDesdeEmpresa(resp?.data?.rotuloConfig) ?? ROTULO_MARCA_DEFAULT))
        .catch(() => ROTULO_MARCA_DEFAULT)
        .finally(() => { pedido = null; });
    return pedido;
};

export function useRotuloMarca(activo = true) {
    const [cfg, setCfg] = useState<RotuloMarcaConfig | null>(cache);
    useEffect(() => {
        if (!activo) return;
        let vivo = true;
        void cargar().then((c) => vivo && setCfg(c));
        const oir = (c: RotuloMarcaConfig) => setCfg(c);
        oyentes.add(oir);
        return () => { vivo = false; oyentes.delete(oir); };
    }, [activo]);

    const guardar = useCallback(async (nuevo: RotuloMarcaConfig) => {
        await put('empresa/mia', { rotuloConfig: nuevo });
        cache = nuevo;
        oyentes.forEach((f) => f(nuevo));
    }, []);

    return { cfg, guardar, cargar };
}
