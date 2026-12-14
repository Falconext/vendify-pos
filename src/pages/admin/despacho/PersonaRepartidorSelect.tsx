/**
 * Quién de las personas del repartidor lleva el paquete (Gerni, 04-12: en
 * INDRIVER reparten Pepe y Juan). Solo aparece si el repartidor elegido tiene
 * personas cargadas en Repartidores.
 */
interface Props {
    personas?: string[] | null;
    value: string;
    onChange: (persona: string) => void;
    className: string;
    label?: React.ReactNode;
}

export default function PersonaRepartidorSelect({ personas, value, onChange, className, label }: Props) {
    const lista = personas ?? [];
    // Una persona que ya no está en la lista (la sacaron después) se sigue viendo.
    const opciones = value && !lista.includes(value) ? [value, ...lista] : lista;
    if (!opciones.length) return null;
    return (
        <div data-testid="persona-repartidor">
            {label}
            <select value={value} onChange={(e) => onChange(e.target.value)} className={className} aria-label="Quién lo lleva">
                <option value="">¿Quién lo lleva?</option>
                {opciones.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
        </div>
    );
}
