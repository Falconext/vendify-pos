import { useEffect, useState } from 'react';
import InputPro from '@/components/InputPro';
import { gramosAKilos, kilosAGramos } from '../medidasEnvio';

/**
 * "Peso (kg)" de la ficha: se escribe en kilos y llega al formulario en gramos
 * (`pesoGramos`). Guarda el texto tal como se escribe para no cortar al usuario a
 * mitad de número (ej. "0.0" camino a "0.05").
 */
export default function PesoKgInput({ pesoGramos, onGramos }: { pesoGramos: unknown; onGramos: (g: number | '') => void }) {
    const [texto, setTexto] = useState(() => gramosAKilos(pesoGramos));
    // Si el formulario carga otro producto, se muestra su peso.
    useEffect(() => {
        if (kilosAGramos(texto) !== (Number(pesoGramos) > 0 ? Number(pesoGramos) : '')) setTexto(gramosAKilos(pesoGramos));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pesoGramos]);
    return (
        <InputPro
            autocomplete="off"
            type="number"
            step="0.001"
            min="0"
            value={texto}
            name="pesoKg"
            onChange={(e: any) => {
                const v = String(e.target.value);
                setTexto(v);
                onGramos(kilosAGramos(v));
            }}
            isLabel
            label="Peso (kg)"
            placeholder="0"
        />
    );
}
