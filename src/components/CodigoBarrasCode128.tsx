import { useMemo } from 'react';
import { esCode128Imprimible, modulosCode128 } from '../utils/code128';

interface Props {
  codigo: string;
  moduloPx?: number;
  altoBarras?: number;
  /** 0 = sin el código escrito debajo. */
  altoTexto?: number;
  /** Zona muda a cada lado; el estándar pide 10 módulos. */
  margenModulos?: number;
  className?: string;
}

/**
 * Dibuja un Code 128 como SVG, sin librerías: el código propio del negocio
 * (corto, con letras o de un largo que no es EAN-13) tal como está guardado.
 * Si no se puede imprimir no dibuja nada.
 */
export default function CodigoBarrasCode128({
  codigo,
  moduloPx = 2,
  altoBarras = 60,
  altoTexto = 12,
  margenModulos: margenBase = 10,
  className = '',
}: Props) {
  const margenModulos = Math.max(10, margenBase);
  const texto = String(codigo ?? '').trim();

  const datos = useMemo(() => {
    if (!esCode128Imprimible(texto)) return null;
    const modulos = modulosCode128(texto);
    const barras: { x: number; ancho: number }[] = [];
    let i = 0;
    while (i < modulos.length) {
      if (modulos[i] === '0') {
        i++;
        continue;
      }
      let ancho = 1;
      while (i + ancho < modulos.length && modulos[i + ancho] === '1') ancho++;
      barras.push({ x: (margenModulos + i) * moduloPx, ancho: ancho * moduloPx });
      i += ancho;
    }
    return {
      barras,
      ancho: (modulos.length + margenModulos * 2) * moduloPx,
      alto: altoBarras + (altoTexto > 0 ? altoTexto + 2 : 0),
    };
  }, [texto, moduloPx, altoBarras, altoTexto, margenModulos]);

  if (!datos) return null;

  return (
    <svg
      viewBox={`0 0 ${datos.ancho} ${datos.alto}`}
      width={datos.ancho}
      height={datos.alto}
      shapeRendering="crispEdges"
      style={{ maxWidth: '100%', height: 'auto' }}
      className={className}
      role="img"
      aria-label={`Código de barras ${texto}`}
    >
      <rect x={0} y={0} width={datos.ancho} height={datos.alto} fill="#ffffff" />
      <g fill="#000000">
        {datos.barras.map((b, i) => (
          <rect key={i} x={b.x} y={0} width={b.ancho} height={altoBarras} />
        ))}
      </g>
      {altoTexto > 0 && (
        <text
          x={datos.ancho / 2}
          y={datos.alto - 1}
          textAnchor="middle"
          fontFamily="monospace"
          fontSize={altoTexto}
          fill="#000000"
        >
          {texto}
        </text>
      )}
    </svg>
  );
}
