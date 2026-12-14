import type { CSSProperties } from 'react';
import type { DatosRotulo } from './RotuloTicket';
import { conFondo, lineas, logoSrc } from './RotuloEnvio100x150';
import { enHojas, lineasRotuloMarca, type RotuloMarcaConfig } from './rotuloMarcaConfig';

/**
 * Rótulo con el diseño de la empresa: media hoja A4 (210×148 mm). Con modo
 * 'fondo' la imagen de la empresa ocupa todo y los datos van al centro; con
 * 'marca' el sistema arma logo arriba y franja de contacto abajo.
 */

const tamanoNombre = (n: string) => (n.length > 60 ? '7mm' : n.length > 40 ? '8.5mm' : n.length > 24 ? '10mm' : '12mm');
const tamanoDestino = (t: string) => (t.length > 30 ? '8mm' : t.length > 18 ? '10mm' : '12mm');

export function RotuloMarca({
    d,
    cfg,
    logo,
    marca,
}: {
    d: DatosRotulo;
    cfg: RotuloMarcaConfig;
    logo?: string;
    /** Nombre comercial: va junto al logo cuando el sistema arma el diseño. */
    marca?: string;
}) {
    const l = lineasRotuloMarca(d, cfg);
    const srcLogo = logoSrc(logo);
    const conImagen = cfg.modo === 'fondo' && Boolean(cfg.fondo);
    const caja: CSSProperties = {
        ...conFondo,
        position: 'relative',
        width: '210mm',
        height: '148mm',
        boxSizing: 'border-box',
        overflow: 'hidden',
        backgroundColor: '#fff',
        ...(conImagen
            ? { backgroundImage: `url("${cfg.fondo}")`, backgroundSize: '100% 100%', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' }
            : {}),
        fontFamily: 'Arial, Helvetica, sans-serif',
        color: '#111',
    };
    return (
        <div style={caja} data-testid="rotulo-marca">
            {!conImagen && (
                <div style={{ position: 'absolute', top: '7mm', left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4mm' }}>
                    {srcLogo && <img src={srcLogo} alt="" style={{ height: '18mm', maxWidth: '60mm', objectFit: 'contain' }} />}
                    {marca && <span style={{ fontSize: '11mm', fontWeight: 800, letterSpacing: '0.5mm' }}>{marca.toUpperCase()}</span>}
                </div>
            )}

            <div
                style={{
                    position: 'absolute',
                    left: '12mm',
                    right: '12mm',
                    top: '30mm',
                    bottom: '26mm',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    gap: '1.6mm',
                }}
            >
                <div style={{ ...lineas(2), fontSize: tamanoNombre(l.nombre), fontWeight: 800, lineHeight: 1.1 }} data-testid="rotulo-marca-nombre">{l.nombre}</div>
                {l.dni && <div style={{ fontSize: '6mm', fontWeight: 700 }}>DNI {l.dni}</div>}
                {l.destino && <div style={{ ...lineas(1), fontSize: tamanoDestino(l.destino), fontWeight: 800, lineHeight: 1.1 }} data-testid="rotulo-marca-destino">{l.destino}</div>}
                {l.destinoDetalle && <div style={{ ...lineas(2), fontSize: '4.2mm', fontWeight: 600 }}>{l.destinoDetalle}</div>}
                {l.agencia && <div style={{ ...lineas(1), fontSize: '5.2mm', fontWeight: 700 }} data-testid="rotulo-marca-agencia">{l.agencia}</div>}
                {l.celular && <div style={{ fontSize: '4.6mm', fontWeight: 600 }}>Cel. {l.celular}</div>}
                {l.destacado && <div style={{ fontSize: '10mm', fontWeight: 900, letterSpacing: '1mm', marginTop: '1mm' }} data-testid="rotulo-marca-destacado">{l.destacado}</div>}
            </div>

            {!conImagen && (cfg.pie || cfg.contacto) && (
                <div style={{ ...conFondo, position: 'absolute', left: 0, right: 0, bottom: 0, height: '20mm', background: cfg.colorBarra, color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1mm', padding: '0 8mm', textAlign: 'center' }}>
                    {cfg.pie && <div style={{ ...lineas(1), fontSize: '4.2mm', fontWeight: 800, letterSpacing: '0.4mm' }}>{cfg.pie.toUpperCase()}</div>}
                    {cfg.contacto && <div style={{ ...lineas(1), fontSize: '4.6mm', fontWeight: 700 }}>{cfg.contacto}</div>}
                </div>
            )}
        </div>
    );
}

/** Hojas A4 con dos rótulos cada una y una línea de corte entre ambos. */
export default function HojasRotuloMarca({
    rotulos,
    cfg,
    logo,
    marca,
}: {
    rotulos: DatosRotulo[];
    cfg: RotuloMarcaConfig;
    logo?: string;
    marca?: string;
}) {
    return (
        <>
            {enHojas(rotulos).map((hoja, i, todas) => (
                <div
                    key={i}
                    // Sin salto tras la última: si no, la impresora bota una hoja en blanco.
                    style={{ width: '210mm', height: '296mm', overflow: 'hidden', ...(i < todas.length - 1 ? { breakAfter: 'page', pageBreakAfter: 'always' } : {}) }}
                    data-testid="rotulo-marca-hoja"
                >
                    {hoja.map((d, j) => (
                        <div key={j} style={{ borderBottom: j === 0 ? '0.3mm dashed #9ca3af' : 'none' }}>
                            <RotuloMarca d={d} cfg={cfg} logo={logo} marca={marca} />
                        </div>
                    ))}
                </div>
            ))}
        </>
    );
}
