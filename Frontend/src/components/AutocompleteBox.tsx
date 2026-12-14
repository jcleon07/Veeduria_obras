import { TextField } from "@mui/material";
import Autocomplete from "@mui/material/Autocomplete";
import { useId } from "react";
import { fieldErrorClass, fieldLabelClass, fieldSx, optionSx } from "./inputStyles";

type AutocompleteBoxProps<T extends { id: number }> = {
    name?: string;
    label: string;
    options: T[];
    value: T | null;            // null = nada seleccionado
    onChange: (value: T | null) => void;
    getOptionLabel: (option: T) => string;
    placeholder?: string;
    isDisabled?: boolean;
    validate?: boolean;
    message?: string;
};

// Lista con búsqueda y el mismo aspecto que InputBox. Las opciones se identifican por su id.
export default function AutocompleteBox<T extends { id: number }>({
    name,
    label,
    options,
    value,
    onChange,
    getOptionLabel,
    placeholder = "Escriba para buscar",
    isDisabled,
    validate,
    message,
}: AutocompleteBoxProps<T>) {
    const inputId = `${label}-${useId()}`;
    const errorId = `${inputId}-error`;
    const invalid = validate === false;

    return (
        <div className="flex flex-col w-full">
            <label htmlFor={inputId} className={fieldLabelClass}>
                {name}
            </label>
            <Autocomplete
                id={inputId}
                options={options}
                value={value}
                onChange={(_, selected) => onChange(selected)}
                getOptionLabel={getOptionLabel}
                getOptionKey={(option) => option.id}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                disabled={isDisabled}
                noOptionsText="Sin resultados"
                size="small"
                fullWidth
                slotProps={{ paper: { sx: optionSx } }}
                renderInput={(params) => (
                    <TextField
                    {...params}
                    placeholder={placeholder}
                    sx={fieldSx(invalid)}
                    slotProps={{
                        ...params.slotProps, // conserva input e inputLabel del Autocomplete
                        htmlInput: {
                            ...params.slotProps.htmlInput,
                            "aria-invalid": invalid || undefined,
                            "aria-describedby": invalid && message ? errorId : undefined,
                        },
                    }}
                    />
                )}
            />
            {invalid && message && (
                <span id={errorId} className={fieldErrorClass}>{message}</span>
            )}
        </div>
    );
}
