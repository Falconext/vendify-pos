import RotuloEnvio100x150 from './RotuloEnvio100x150';
import type { DatosRotulo } from './RotuloTicket';

/** Cuatro por hoja: A4 partida en 2×2 da 105×148 mm, casi el 100×150 del rótulo. */
export const ROTULOS_POR_HOJA_A4 = 4;
/**
 * El rótulo va al 92 % (92×138 mm) para dejar ~5 mm libres al borde: una
 * impresora de oficina no imprime pegado al filo y cortaría la primera línea.
 */
export const ESCALA_ROTULO_A4 = 0.92;
const CUT = '0.3mm dashed #9ca3af';

export const enHojasDe4 = <T,>(items: T[]): T[][] => {
    const hojas: T[][] = [];
    for (let i = 0; i < items.length; i += ROTULOS_POR_HOJA_A4) hojas.push(items.slice(i, i + ROTULOS_POR_HOJA_A4));
    return hojas;
};

export interface Rotulo4A4 {
    d: DatosRotulo;
    courier?: string;
}

/**
 * Hojas A4 con cuatro rótulos de 100×150 cada una y líneas de corte entre
 * ellos, para quien imprime en impresora normal (Gerni 10-12: con la etiqueta
 * suelta salía uno solo al medio de la hoja y había que recortarlo).
 */
export default function HojasRotulo4A4({ rotulos, logo }: { rotulos: Rotulo4A4[]; logo?: string | null }) {
    return (
        <>
            {enHojasDe4(rotulos).map((hoja, i, todas) => (
                <div
                    key={i}
                    data-testid="rotulo-a4x4-hoja"
                    // 296 mm y sin salto tras la última: si no, la impresora bota una hoja en blanco.
                    style={{
                        width: '210mm',
                        height: '296mm',
                        overflow: 'hidden',
                        display: 'grid',
                        gridTemplateColumns: '105mm 105mm',
                        gridTemplateRows: '148mm 148mm',
                        background: '#fff',
                        ...(i < todas.length - 1 ? { breakAfter: 'page', pageBreakAfter: 'always' } : {}),
                    }}
                >
                    {hoja.map((r, j) => (
                        <div
                            key={j}
                            data-testid="rotulo-a4x4-celda"
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                overflow: 'hidden',
                                boxSizing: 'border-box',
                                borderRight: j % 2 === 0 ? CUT : 'none',
                                borderBottom: j < 2 ? CUT : 'none',
                            }}
                        >
                            <div style={{ width: `${100 * ESCALA_ROTULO_A4}mm`, height: `${150 * ESCALA_ROTULO_A4}mm`, overflow: 'hidden' }}>
                                <div style={{ transform: `scale(${ESCALA_ROTULO_A4})`, transformOrigin: 'top left' }}>
                                    <RotuloEnvio100x150 d={r.d} courier={r.courier} logo={logo} />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ))}
        </>
    );
}
