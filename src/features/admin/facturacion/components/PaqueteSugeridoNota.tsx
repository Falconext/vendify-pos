import { avisoExcedeShalom, avisoSinDatos, resumenPaquete, type PaqueteSugerido } from '../paqueteSugerido';

/**
 * Línea discreta bajo los datos del courier: de dónde salieron el peso, las
 * medidas y el tamaño, y qué productos no tienen "Datos para envío". Con
 * Shalom avisa si el tamaño se eligió solo por peso o si no entra en ninguno.
 */
/** Id de "OTRA MEDIDA" en el selector de tamaños (backend TAMANOS_SHALOM). */
export const ID_OTRA_MEDIDA = 900007;

export function PaqueteSugeridoNota({ paquete, esShalom = false, tamanoElegido }: { paquete: PaqueteSugerido | null; esShalom?: boolean; tamanoElegido?: number | string | null }) {
    const otraElegida = Number(tamanoElegido) === ID_OTRA_MEDIDA;
    const resumen = resumenPaquete(paquete);
    const faltan = avisoSinDatos(paquete);
    const excede = esShalom ? avisoExcedeShalom(paquete) : '';
    const porPeso = esShalom && !excede && paquete?.tamanoSegun === 'PESO' && paquete?.shalomTamano;
    if (!resumen && !faltan && !excede) return null;
    return (
        <div className="text-[11px] leading-4 text-slate-500 dark:text-slate-400 space-y-1" data-testid="paquete-sugerido">
            {resumen && <p>Paquete calculado de los productos: <b className="font-semibold text-slate-600 dark:text-slate-300">{resumen}</b></p>}
            {porPeso && <p data-testid="paquete-tamano-por-peso">Tamaño elegido por el peso: <b className="font-semibold text-slate-600 dark:text-slate-300">Paquete {paquete!.shalomTamano}</b>. Con las medidas en la ficha también se revisa que entre en la caja.</p>}
            {excede && !otraElegida && <p className="rounded-lg border border-rose-200 dark:border-rose-800/40 bg-rose-50 dark:bg-rose-950/30 px-2 py-1.5 font-semibold text-rose-700 dark:text-rose-300" data-testid="paquete-excede-shalom">{excede}</p>}
            {excede && otraElegida && <p className="text-indigo-700 dark:text-indigo-300" data-testid="paquete-otra-medida-ok">Va como "Otra medida": la guía sale con su peso y medidas.</p>}
            {faltan && <p className="text-amber-600 dark:text-amber-400" data-testid="paquete-sin-datos">{faltan}. Complétalos en la ficha del producto.</p>}
        </div>
    );
}
