/**
 * Paquete calculado de los productos de la venta (PUNTO FERRETERO 28-11): el
 * peso, las medidas y el tamaño de Shalom salen de "Datos para envío" de cada
 * producto y se cargan solos al coordinar el envío. El asesor los puede
 * cambiar; lo que ya escribió o está guardado nunca se pisa.
 *
 * El cálculo vive en el backend (envio-despacho/paquete-sugerido.ts); aquí
 * solo se pide y se decide qué campos vacíos llenar.
 */
import { useEffect, useRef, useState } from 'react';
import api from '@/utils/apiClient';

export interface PaqueteSugerido {
    pesoKg: number | null;
    altoCm: number | null;
    anchoCm: number | null;
    largoCm: number | null;
    volumenCm3: number | null;
    /** Todos los productos tienen peso y medidas. */
    completos: boolean;
    /** Productos a los que les falta el peso o alguna medida. */
    sinDatos: string[];
    /** Productos sin peso: sin él no se sugiere tamaño. */
    sinPeso?: string[];
    /** Con qué se eligió el tamaño de Shalom: peso y caja, o solo peso. */
    tamanoSegun?: 'PESO_Y_MEDIDAS' | 'PESO' | null;
    /** Pesa o mide más que el Paquete L: en Shalom va como "Otra medida". */
    excedeShalom?: boolean;
    shalomTamano: string | null;
    /** Id del selector de tamaños de Shalom; null si no se pudo sugerir. */
    shalomTipoProducto: number | null;
    /** N° de paquetes; null si ningún producto dice en cuántos viaja. */
    nroPaquetes?: number | null;
}

export interface ItemPaquete {
    productoId?: number;
    comboId?: number;
    cantidad: number;
    kitQuitados?: number[];
    kitAgregados?: { productoId: number; cantidad: number }[];
}

export type CamposPaquete = Partial<Record<'pesoKg' | 'altoCm' | 'anchoCm' | 'largoCm' | 'shalomTipoProducto' | 'nroPaquetes', number>>;

const unwrap = (response: any) => response?.data?.data ?? response?.data;
const num = (v: unknown) => (Number(v) > 0 ? Number(v) : 0);

/** Las líneas del carrito del POS que viajan: productos y kits con cantidad. */
export function itemsDePaquete(carrito: any[]): ItemPaquete[] {
    const items: ItemPaquete[] = [];
    for (const l of carrito || []) {
        // Paquete vendido como una línea (six-pack): viajan las unidades reales.
        const cantidad = num(l?.cantidad) * Math.max(1, Number(l?.unidadesPorPaquete) || 1);
        if (!cantidad) continue;
        const comboId = num(l?.comboId);
        const productoId = num(l?.productoId ?? l?.id);
        if (comboId) {
            items.push({
                comboId,
                cantidad: num(l?.cantidad),
                ...(Array.isArray(l?.kitQuitados) && l.kitQuitados.length ? { kitQuitados: l.kitQuitados.map(Number) } : {}),
                ...(Array.isArray(l?.kitAgregados) && l.kitAgregados.length
                    ? { kitAgregados: l.kitAgregados.map((a: any) => ({ productoId: Number(a?.productoId), cantidad: Number(a?.cantidad) || 1 })) }
                    : {}),
            });
        } else if (productoId) {
            items.push({ productoId, cantidad });
        }
    }
    return items;
}

export const paqueteSugeridoService = {
    deItems: async (items: ItemPaquete[]): Promise<PaqueteSugerido> =>
        unwrap(await api.post('/envio-despacho/paquete-sugerido', { items })),
    deComprobante: async (comprobanteId: number): Promise<PaqueteSugerido> =>
        unwrap(await api.get(`/envio-despacho/comprobante/${comprobanteId}/paquete-sugerido`)),
};

/**
 * Qué campos del envío se llenan con el paquete calculado: solo los vacíos, o
 * los que siguen teniendo el valor que este mismo cálculo puso antes
 * (`anterior`: el carrito cambió y nadie los tocó). Un valor escrito por el
 * usuario o ya guardado no se cambia.
 *
 * `tamanoBloqueado`: el tamaño ya está guardado y este usuario no lo cambia
 * ("Datos de Shalom protegidos").
 */
export function camposDesdePaquete(
    envio: Record<string, any>,
    paquete: PaqueteSugerido | null | undefined,
    anterior: CamposPaquete = {},
    opciones: { esShalom: boolean; tamanoBloqueado?: boolean } = { esShalom: false },
): CamposPaquete {
    if (!paquete) return {};
    const libre = (campo: keyof CamposPaquete) => !num(envio?.[campo]) || num(envio?.[campo]) === num(anterior[campo]);
    const campos: CamposPaquete = {};
    // El backend exige al menos 0.1 kg.
    if (num(paquete.pesoKg) && libre('pesoKg')) campos.pesoKg = Math.max(0.1, num(paquete.pesoKg));
    // Las medidas van juntas: no se mezclan las calculadas con las escritas.
    if (num(paquete.altoCm) && num(paquete.anchoCm) && num(paquete.largoCm) && libre('altoCm') && libre('anchoCm') && libre('largoCm')) {
        campos.altoCm = num(paquete.altoCm);
        campos.anchoCm = num(paquete.anchoCm);
        campos.largoCm = num(paquete.largoCm);
    }
    // El N° de paquetes nace en 1: ese 1 cuenta como "sin escribir".
    const paquetesLibres = num(envio?.nroPaquetes) <= 1 || num(envio?.nroPaquetes) === num(anterior.nroPaquetes);
    if (num(paquete.nroPaquetes) > 1 && paquetesLibres && num(paquete.nroPaquetes) !== num(envio?.nroPaquetes)) {
        campos.nroPaquetes = num(paquete.nroPaquetes);
    }
    if (opciones.esShalom && !opciones.tamanoBloqueado && num(paquete.shalomTipoProducto) && libre('shalomTipoProducto')) {
        campos.shalomTipoProducto = num(paquete.shalomTipoProducto);
    }
    return campos;
}

const sinCeros = (n: number) => String(Math.round(n * 100) / 100);

/** "2.4 kg · 30×20×15 cm · 3 paquetes" (largo × ancho × alto); '' si no se calculó nada. */
export function resumenPaquete(paquete: PaqueteSugerido | null | undefined): string {
    if (!paquete) return '';
    const partes: string[] = [];
    if (num(paquete.pesoKg)) partes.push(`${sinCeros(num(paquete.pesoKg))} kg`);
    if (num(paquete.largoCm) && num(paquete.anchoCm) && num(paquete.altoCm)) {
        partes.push(`${sinCeros(num(paquete.largoCm))}×${sinCeros(num(paquete.anchoCm))}×${sinCeros(num(paquete.altoCm))} cm`);
    }
    if (num(paquete.nroPaquetes) > 1) partes.push(`${num(paquete.nroPaquetes)} paquetes`);
    return partes.join(' · ');
}

const listaCorta = (nombres: string[]) => `${nombres.slice(0, 4).join(', ')}${nombres.length > 4 ? ` y ${nombres.length - 4} más` : ''}`;

/**
 * Qué falta en la ficha de los productos (hasta 4 nombres); '' si no falta
 * nada. Si todos tienen peso, lo que falta son solo medidas.
 */
export function avisoSinDatos(paquete: PaqueteSugerido | null | undefined): string {
    const nombres = (paquete?.sinDatos || []).filter(Boolean);
    if (!nombres.length) return '';
    const sinPeso = paquete?.sinPeso;
    if (!sinPeso) return `Faltan peso o medidas en: ${listaCorta(nombres)}`;
    if (sinPeso.length) return `Falta el peso en: ${listaCorta(sinPeso.filter(Boolean))}`;
    return `Faltan medidas en: ${listaCorta(nombres)}`;
}

/** Topes del Paquete L de Shalom Pro (registro individual, 03-12-2026). */
export const PAQUETE_L_SHALOM = { pesoMaxKg: 10, medidas: '42×30×23 cm' };

/** Aviso cuando el paquete no entra en ningún tamaño de Shalom; '' si entra. */
export function avisoExcedeShalom(paquete: PaqueteSugerido | null | undefined): string {
    if (!paquete?.excedeShalom) return '';
    const peso = num(paquete.pesoKg) ? `Pesa ${sinCeros(num(paquete.pesoKg))} kg y ` : '';
    return `${peso}no entra en ningún paquete de Shalom (el más grande, L, es hasta ${PAQUETE_L_SHALOM.pesoMaxKg} kg y ${PAQUETE_L_SHALOM.medidas}). `
        + 'En Shalom va como "Otra medida" con su peso y medidas: Krezka no la puede registrar sola, regístrala en Shalom Pro o divide el envío en varios paquetes.';
}

/**
 * Pide el paquete calculado y llena los campos vacíos del envío.
 *
 * - `memoria`: con el envío guardado fuera del modal (POS), lo que el cálculo
 *   puso se recuerda ahí; al reabrir con otro carrito se recalcula en vez de
 *   quedar el valor viejo.
 * - `origen`: el carrito del POS (`items`) o una venta guardada (`comprobanteId`).
 * - `listo`: false mientras el envío guardado todavía se está cargando, para
 *   no llenar algo que la carga va a traer.
 * Si el cálculo falla no pasa nada: el envío se guarda igual.
 */
export function usePaqueteSugerido(params: {
    activo: boolean;
    listo?: boolean;
    items?: ItemPaquete[];
    comprobanteId?: number | null;
    envio: Record<string, any>;
    esShalom: boolean;
    tamanoBloqueado?: boolean;
    aplicar: (campos: CamposPaquete) => void;
    /** Dónde recordar lo que puso el cálculo si el envío sobrevive al modal (POS). */
    memoria?: { current: CamposPaquete };
}): PaqueteSugerido | null {
    const { activo, listo = true, items, comprobanteId, envio, esShalom, tamanoBloqueado, aplicar, memoria } = params;
    const [paquete, setPaquete] = useState<PaqueteSugerido | null>(null);
    const propios = useRef<CamposPaquete>({});
    const puestos = memoria ?? propios;
    const clave = comprobanteId ? `c:${comprobanteId}` : `i:${JSON.stringify(items || [])}`;

    useEffect(() => {
        if (!activo) return;
        if (!comprobanteId && !(items || []).length) { setPaquete(null); return; }
        let vivo = true;
        (comprobanteId ? paqueteSugeridoService.deComprobante(comprobanteId) : paqueteSugeridoService.deItems(items || []))
            .then(p => { if (vivo) setPaquete(p && typeof p === 'object' ? p : null); })
            .catch(() => { if (vivo) setPaquete(null); });
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activo, clave]);

    // Se llena al llegar el cálculo (o al pasar a Shalom, por el tamaño); no en
    // cada tecla: si el usuario borra un campo, no se le vuelve a escribir.
    useEffect(() => {
        if (!activo || !listo || !paquete) return;
        const campos = camposDesdePaquete(envio, paquete, puestos.current, { esShalom, tamanoBloqueado });
        if (!Object.keys(campos).length) return;
        puestos.current = { ...puestos.current, ...campos };
        aplicar(campos);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activo, listo, paquete, esShalom]);

    return activo ? paquete : null;
}
