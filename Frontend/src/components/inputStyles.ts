import type { SxProps, Theme } from "@mui/material/styles";

// Estilos compartidos por InputBox, SelectBox y AutocompleteBox para que todos los campos se vean igual.

export const fieldLabelClass = "ml-4 text-[var(--app-font-color-primary)] font-space-mono text-[15px]";
export const fieldErrorClass = "ml-4 text-[var(--app-input-rejected-color)] font-space-mono text-[13px]";

// Opciones de los menús desplegables (MenuItem y lista del Autocomplete)
export const optionSx: SxProps<Theme> = {
    fontFamily: "var(--app-font-family)",
    fontSize: "15px",
};

export function fieldSx(invalid: boolean): SxProps<Theme> {
    const borderColor = invalid ? "var(--app-input-rejected-color)" : "var(--app-input-color)";
    return {
        "& .MuiOutlinedInput-root": {
            borderRadius: "12px",
            color: "var(--app-font-color-primary)",
            fontFamily: "var(--app-font-family)",
            fontSize: "15px",
        },
        "& .MuiOutlinedInput-input::placeholder": {
            color: "var(--app-font-color-primary)",
            opacity: 1,
        },
        "& .MuiOutlinedInput-notchedOutline": {
            borderRadius: "12px",
            borderColor,
        },
        "& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": {
            borderColor,
        },
        "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor,
        },
        // Deshabilitados (p. ej. los datos de Perfil): legibles en todos los temas.
        // MUI fija el gris con -webkit-text-fill-color, por eso se reemplaza ese y no solo color.
        "& .MuiInputBase-input.Mui-disabled": {
            color: "var(--app-font-color-secondary)",
            WebkitTextFillColor: "var(--app-font-color-secondary)",
        },
        "& .MuiOutlinedInput-root.Mui-disabled .MuiOutlinedInput-notchedOutline": {
            borderColor: "var(--app-divider-color)",
        },
        // Flecha del selector y botones del Autocomplete con el color del texto (visibles en modo oscuro)
        "& .MuiSelect-icon, & .MuiAutocomplete-popupIndicator, & .MuiAutocomplete-clearIndicator": {
            color: "var(--app-font-color-primary)",
        },
    };
}
