import { TextField } from "@mui/material";
import MenuItem from "@mui/material/MenuItem";
import { useId } from "react";
import { fieldErrorClass, fieldLabelClass, fieldSx, optionSx } from "./inputStyles";

export type SelectOption = { value: string; label: string };

type SelectBoxProps = {
    name?: string;
    label: string;
    value: string;              // "" = nada seleccionado (se muestra el placeholder)
    options: SelectOption[];
    onChange: (value: string) => void;
    placeholder?: string;
    isDisabled?: boolean;
    validate?: boolean;
    message?: string;
};

// Selector con el mismo aspecto que InputBox: etiqueta arriba, borde redondeado y mensaje de error abajo.
export default function SelectBox({
    name,
    label,
    value,
    options,
    onChange,
    placeholder = "Seleccione una opción",
    isDisabled,
    validate,
    message,
}: SelectBoxProps) {
    const inputId = `${label}-${useId()}`;
    const labelId = `${inputId}-label`;
    const errorId = `${inputId}-error`;
    const invalid = validate === false;

    return (
        <div className="flex flex-col w-full">
            <label id={labelId} htmlFor={inputId} className={fieldLabelClass}>
                {name}
            </label>
            <TextField
                select
                id={inputId}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                disabled={isDisabled}
                variant="outlined"
                size="small"
                fullWidth
                sx={fieldSx(invalid)}
                slotProps={{
                    select: {
                        labelId,
                        "aria-invalid": invalid || undefined,
                        "aria-describedby": invalid && message ? errorId : undefined,
                        displayEmpty: true,
                        renderValue: (selected) =>
                            selected === ""
                                ? placeholder
                                : options.find((o) => o.value === selected)?.label,
                    },
                }}
            >
                {options.map((o) => (
                    <MenuItem key={o.value} value={o.value} sx={optionSx}>{o.label}</MenuItem>
                ))}
            </TextField>
            {invalid && message && (
                <span id={errorId} className={fieldErrorClass}>{message}</span>
            )}
        </div>
    );
}
