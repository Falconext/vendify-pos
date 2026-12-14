/**
 * Datos para envío del producto (PUNTO FERRETERO 28-11): peso en gramos y
 * alto, ancho y largo en cm. Con ellos el paquete se arma solo al coordinar el
 * envío por Shalom, sin que el asesor los escriba. `paquetesEnvio`: en cuántos
 * paquetes viaja una unidad (vacío = va en la caja común); arma solo el N° de
 * paquetes del envío.
 */
export const CAMPOS_ENVIO = ['pesoGramos', 'altoCm', 'anchoCm', 'largoCm', 'paquetesEnvio'] as const;
export type CampoEnvio = (typeof CAMPOS_ENVIO)[number];

/**
 * Del producto que devuelve el backend al formulario. El backend los manda
 * como texto ("1500.00"); un campo que no viene (listados que no lo traen) se
 * deja fuera para no pisar lo que el formulario ya tiene.
 */
export function medidasEnvioDeProducto(producto: any): Partial<Record<CampoEnvio, number | ''>> {
    const medidas: Partial<Record<CampoEnvio, number | ''>> = {};
    for (const campo of CAMPOS_ENVIO) {
        const v = producto?.[campo];
        if (v === undefined) continue;
        const n = Number(v);
        medidas[campo] = v !== null && v !== '' && Number.isFinite(n) && n > 0 ? n : '';
    }
    return medidas;
}

/**
 * Del formulario al guardado: vacío o 0 → null (borra el dato), un número
 * positivo se manda, y lo que el formulario nunca cargó (undefined) no viaja.
 *
 * `activo` = Empresa.envioPesoMedidas. Apagado la sección no se muestra, así
 * que ningún campo viaja (quedan `undefined` para tapar los del formulario):
 * guardar el producto no toca lo que ya tenga.
 */
export function medidasEnvioParaGuardar(form: any, activo = true): Partial<Record<CampoEnvio, number | null | undefined>> {
    const medidas: Partial<Record<CampoEnvio, number | null | undefined>> = {};
    if (!activo) {
        for (const campo of CAMPOS_ENVIO) medidas[campo] = undefined;
        return medidas;
    }
    for (const campo of CAMPOS_ENVIO) {
        const v = form?.[campo];
        if (v === undefined) continue;
        const n = campo === 'paquetesEnvio' ? Math.round(Number(v)) : Number(v);
        medidas[campo] = v !== null && v !== '' && Number.isFinite(n) && n > 0 ? n : null;
    }
    return medidas;
}

/**
 * El peso se escribe en kilos en la ficha (PUNTO FERRETERO 03-12: cargaban
 * "20" pensando en kilos y quedaban 20 g) pero se guarda en gramos como
 * siempre: la guía, el paquete de Shalom y el Excel siguen igual.
 */
const r3 = (n: number) => Math.round(n * 1000) / 1000;
export const gramosAKilos = (g: unknown): string => {
    const n = Number(g);
    return g !== null && g !== '' && g !== undefined && Number.isFinite(n) && n > 0 ? String(r3(n / 1000)) : '';
};
export const kilosAGramos = (kg: string): number | '' => {
    const n = Number(String(kg).replace(',', '.'));
    return kg.trim() !== '' && Number.isFinite(n) && n > 0 ? Math.round(n * 1000 * 100) / 100 : '';
};
