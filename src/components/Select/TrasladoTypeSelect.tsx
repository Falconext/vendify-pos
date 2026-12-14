import { ChangeEvent } from "react";
import Select from "../Select";
import { TRASLADO_TYPES } from "./trasladoTypes";

interface ITrasladoTypeSelectProps {
    value: string;
    name: string;
    onChange: (idValue: any, value: any, name: any, id: any) => void;
    error?: string;
    label?: string;
}



const TrasladoTypeSelect = ({ value, name, onChange, error, label = "Motivo de Traslado" }: ITrasladoTypeSelectProps) => {
    return (
        <Select
            value={TRASLADO_TYPES.find(t => t.id === value)?.value || ""}
            defaultValue={value}
            options={TRASLADO_TYPES}
            name={name}
            id={name}
            onChange={onChange}
            label={label}
            error={error}
            isIcon
            icon="heroicons:truck"
        />
    );
};

export default TrasladoTypeSelect;
