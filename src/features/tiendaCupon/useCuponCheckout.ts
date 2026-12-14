import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    celularParaCupon,
    esErrorDeCupon,
    firmaCarritoCupon,
    interpretarRespuestaCupon,
    itemsParaCupon,
    mensajeErrorCupon,
    normalizarCodigoCupon,
    type CuponAplicadoTienda,
    type ItemCarritoCupon,
    type ItemValidarCupon,
} from './cuponTienda';

export interface MensajeCupon {
    tipo: 'error' | 'ok';
    texto: string;
}

/** Consulta al servidor; se inyecta para poder probar el hook sin red. */
export type ValidarCuponFn = (body: {
    codigo: string;
    items: ItemValidarCupon[];
    celular?: string;
    tipoEntrega?: 'RECOJO' | 'ENVIO';
    sedeId?: number;
}) => Promise<unknown>;

export interface EstadoCuponCheckout {
    codigo: string;
    setCodigo: (codigo: string) => void;
    cupon: CuponAplicadoTienda | null;
    aplicando: boolean;
    mensaje: MensajeCupon | null;
    aplicar: (codigo?: string) => Promise<void>;
    quitar: () => void;
    /** Al fallar el pedido: si fue por el cupón, lo quita y avisa. Devuelve true si lo manejó. */
    manejarErrorPedido: (error: unknown) => boolean;
}

interface Opciones {
    carrito: ItemCarritoCupon[];
    tipoEntrega: 'RECOJO' | 'ENVIO';
    celular?: string;
    sedeId?: number | null;
    validar: ValidarCuponFn;
    /** Espera antes de revalidar al cambiar el carrito (ms). */
    esperaRevalidar?: number;
}

/**
 * Estado del cupón en el checkout. Un cupón aplicado se revalida en el
 * servidor si cambia el carrito o la forma de entrega (el envío gratis no
 * aplica al recojo): si deja de servir se quita con el motivo.
 */
export function useCuponCheckout({
    carrito,
    tipoEntrega,
    celular,
    sedeId,
    validar,
    esperaRevalidar = 450,
}: Opciones): EstadoCuponCheckout {
    const [codigo, setCodigo] = useState('');
    const [cupon, setCupon] = useState<CuponAplicadoTienda | null>(null);
    const [aplicando, setAplicando] = useState(false);
    const [mensaje, setMensaje] = useState<MensajeCupon | null>(null);

    const items = useMemo(() => itemsParaCupon(carrito), [carrito]);
    const firma = useMemo(() => firmaCarritoCupon(items), [items]);
    // La última consulta gana: una respuesta vieja no pisa a una nueva.
    const consultaRef = useRef(0);
    const ultimoRef = useRef({ items, tipoEntrega, celular, sedeId, validar });
    ultimoRef.current = { items, tipoEntrega, celular, sedeId, validar };

    const consultar = useCallback(async (codigoNormalizado: string) => {
        const actual = ultimoRef.current;
        const id = ++consultaRef.current;
        const respuesta = await actual.validar({
            codigo: codigoNormalizado,
            items: actual.items,
            ...(celularParaCupon(actual.celular) ? { celular: celularParaCupon(actual.celular) } : {}),
            tipoEntrega: actual.tipoEntrega,
            ...(actual.sedeId ? { sedeId: actual.sedeId } : {}),
        });
        return { id, resultado: interpretarRespuestaCupon(respuesta) };
    }, []);

    const aplicar = useCallback(async (codigoEscrito?: string) => {
        const normalizado = normalizarCodigoCupon(codigoEscrito ?? codigo);
        if (!normalizado) {
            setMensaje({ tipo: 'error', texto: 'Escribe tu código de cupón' });
            return;
        }
        if (!ultimoRef.current.items.length) return;
        setAplicando(true);
        setMensaje(null);
        try {
            const { id, resultado } = await consultar(normalizado);
            if (id !== consultaRef.current) return;
            if (resultado.ok) {
                setCupon(resultado.cupon);
                setCodigo(resultado.cupon.codigo);
                setMensaje({ tipo: 'ok', texto: 'Cupón aplicado' });
            } else {
                setCupon(null);
                setMensaje({ tipo: 'error', texto: resultado.mensaje });
            }
        } catch (error) {
            setCupon(null);
            setMensaje({ tipo: 'error', texto: mensajeErrorCupon(error) });
        } finally {
            setAplicando(false);
        }
    }, [codigo, consultar]);

    const quitar = useCallback(() => {
        consultaRef.current += 1;
        setCupon(null);
        setCodigo('');
        setMensaje(null);
        setAplicando(false);
    }, []);

    // Revalidar si cambia el carrito o la entrega con un cupón puesto.
    const codigoAplicado = cupon?.codigo ?? null;
    const primeraVez = useRef(true);
    useEffect(() => {
        if (primeraVez.current) { primeraVez.current = false; return; }
        if (!codigoAplicado || !items.length) return;
        const t = setTimeout(async () => {
            try {
                const { id, resultado } = await consultar(codigoAplicado);
                if (id !== consultaRef.current) return;
                if (resultado.ok) setCupon(resultado.cupon);
                else {
                    setCupon(null);
                    setMensaje({ tipo: 'error', texto: resultado.mensaje });
                }
            } catch {
                // Sin red se deja el cupón: el pedido lo revalida igual.
            }
        }, esperaRevalidar);
        return () => clearTimeout(t);
        // Solo cuando cambia lo que afecta al descuento, no en cada render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [firma, tipoEntrega]);

    const manejarErrorPedido = useCallback((error: unknown) => {
        if (!esErrorDeCupon(error)) return false;
        consultaRef.current += 1;
        setCupon(null);
        setMensaje({ tipo: 'error', texto: mensajeErrorCupon(error) });
        return true;
    }, []);

    return useMemo(
        () => ({ codigo, setCodigo, cupon, aplicando, mensaje, aplicar, quitar, manejarErrorPedido }),
        [codigo, cupon, aplicando, mensaje, aplicar, quitar, manejarErrorPedido],
    );
}
