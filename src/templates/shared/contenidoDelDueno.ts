/**
 * Contenido que solo puede escribir el dueño: testimonios y marcas.
 *
 * Algunas plantillas traían testimonios inventados ("Amado por miles") y
 * marcas famosas (CHANEL, Rolex, Apple) que el negocio no vende. Mostrarlos
 * como reales engaña al comprador; ahora la sección solo aparece si el dueño
 * escribió el contenido en el editor.
 */

export interface TestimonioDueno {
  name: string;
  text: string;
  initial: string;
}

/** "CHANEL, DIOR" o una por línea → ['CHANEL', 'DIOR']. */
export function listaDelDueno(valor: unknown, max = 20): string[] {
  return String(valor ?? '')
    .split(/[\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, max);
}

/**
 * Opiniones separadas por " | " (o una por línea): "Valeria M.: Llegó impecable | Sebastián: Rápido".
 * El nombre va antes de ":" (o " - "); sin él, el nombre queda "Cliente".
 */
export function testimoniosDelDueno(valor: unknown, max = 6): TestimonioDueno[] {
  return String(valor ?? '')
    .split(/\n|\s\|\s/)
    .map((linea) => linea.trim())
    .filter(Boolean)
    .map((linea) => {
      const m = linea.match(/^(.{1,40}?)\s*(?::|\s-\s)\s*(.+)$/);
      const name = (m ? m[1] : 'Cliente').trim();
      const text = (m ? m[2] : linea).trim();
      return { name, text, initial: name.charAt(0).toUpperCase() || 'C' };
    })
    .filter((t) => t.text.length > 0)
    .slice(0, max);
}

export const AYUDA_TESTIMONIOS = 'Opiniones reales separadas por | : "Ana: Me encantó | Luis: Llegó rápido". Vacío = no se muestra la sección.';
export const AYUDA_MARCAS = 'Solo las marcas que vendes, separadas por coma. Vacío = no se muestra la sección.';
