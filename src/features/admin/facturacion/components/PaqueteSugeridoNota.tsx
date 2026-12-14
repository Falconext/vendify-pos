import { avisoSinDatos, resumenPaquete, type PaqueteSugerido } from '../paqueteSugerido';

/**
 * Línea discreta bajo los datos del courier: de dónde salieron el peso, las
 * medidas y el tamaño, y qué productos no tienen "Datos para envío".
 */
export function PaqueteSugeridoNota({ paquete }: { paquete: PaqueteSugerido | null }) {
    const resumen = resumenPaquete(paquete);
    const faltan = avisoSinDatos(paquete);
    if (!resumen && !faltan) return null;
    return (
        <div className="text-[11px] leading-4 text-slate-500 dark:text-slate-400" data-testid="paquete-sugerido">
            {resumen && <p>Paquete calculado de los productos: <b className="font-semibold text-slate-600 dark:text-slate-300">{resumen}</b></p>}
            {faltan && <p className="text-amber-600 dark:text-amber-400" data-testid="paquete-sin-datos">{faltan}. Complétalos en la ficha del producto.</p>}
        </div>
    );
}
