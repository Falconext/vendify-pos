/**
 * Precarga la dirección de una entrega a domicilio con la del último envío del
 * cliente (o la de su ficha). Lo usan el modal de envío del POS y el de
 * "Coordinar envío"; las reglas están en `direccionDomicilio.ts`.
 *
 * Si la consulta falla no pasa nada: el vendedor escribe la dirección como
 * siempre.
 */
import { useEffect, useState } from 'react';
import apiClient from '@/utils/apiClient';
import {
    avisoOrigenDireccion,
    mismaDireccion,
    precargaDomicilio,
    type FormularioDomicilio,
    type UltimaDireccion,
} from './direccionDomicilio';

interface Opciones {
    /** Cliente de la venta; sin id (o genérico) no se consulta. */
    clienteId?: number | null;
    /** Solo se precarga cuando el envío es a domicilio. */
    tipoEnvio?: string | null;
    /** false mientras el formulario todavía carga sus propios datos. */
    listo?: boolean;
    /** Lo que ya se trajo de la ficha al abrir (no lo escribió el usuario). */
    deLaFicha?: { agenciaDestino?: string | null; distrito?: string | null };
    setForm: (actualizar: (prev: any) => any) => void;
}

export function useDireccionDeCliente({ clienteId, tipoEnvio, listo = true, deLaFicha, setForm }: Opciones) {
    const [ultima, setUltima] = useState<(UltimaDireccion & { clienteId: number }) | null>(null);
    const aDomicilio = tipoEnvio === 'DOMICILIO';
    const id = Number(clienteId) > 0 ? Number(clienteId) : null;

    // Una consulta por cliente, y recién cuando eligen "a domicilio".
    useEffect(() => {
        if (!id || !aDomicilio || !listo || ultima?.clienteId === id) return;
        let vivo = true;
        (async () => {
            try {
                const resp: any = await apiClient.get(`/envio-despacho/cliente/${id}/ultima-direccion`);
                const data = resp?.data && typeof resp.data === 'object' && 'data' in resp.data ? resp.data.data : resp?.data;
                if (vivo && data && (data.origen === 'ENVIO_ANTERIOR' || data.origen === 'CLIENTE')) {
                    setUltima({ ...data, clienteId: id });
                }
            } catch {
                // Sin precarga: el formulario sigue igual.
            }
        })();
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, aDomicilio, listo]);

    const vigente = ultima && ultima.clienteId === id ? ultima : null;

    // Llena solo lo vacío. Corre al llegar la respuesta y al volver a
    // "a domicilio"; no al teclear, para no repisar lo que el usuario borra.
    useEffect(() => {
        if (!vigente || !listo) return;
        if (aDomicilio) {
            setForm((prev: any) => {
                const precarga = precargaDomicilio(vigente, prev, deLaFicha);
                return Object.keys(precarga).length ? { ...prev, ...precarga } : prev;
            });
            return;
        }
        // Pasó a "recojo en agencia": la dirección de la casa que se trajo sola
        // no es una agencia, se quita para que elijan la agencia.
        setForm((prev: any) =>
            mismaDireccion(prev?.agenciaDestino, vigente.direccion)
                ? { ...prev, agenciaDestino: '' }
                : prev,
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [vigente, aDomicilio, listo]);

    return {
        /** "Dirección del último envío de este cliente" / "…de la ficha del cliente", o ''. */
        aviso: (form: FormularioDomicilio | null | undefined) =>
            aDomicilio ? avisoOrigenDireccion(vigente, form?.agenciaDestino) : '',
    };
}
