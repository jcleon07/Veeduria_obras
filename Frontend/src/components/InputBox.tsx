import { TextField } from "@mui/material";
import { useId, type HTMLInputTypeAttribute } from "react";
import { fieldErrorClass, fieldLabelClass, fieldSx } from "./inputStyles";

type TextBoxProps = {
    name?: string;
    label: string;
    placeholder?: string;
    type: HTMLInputTypeAttribute;
    isDisabled?: boolean;
    maxLength?: number;
    value: string;
    onChange: (value: string) => void;
    validate?: boolean;
    onBlur?: (value: string) => void;
    message?: string;
    multiLine?: boolean;
    autoComplete?: string;  // WCAG 1.3.5: "email", "current-password", "new-password", "given-name"...
};

export default function InputBox({ 
    name, 
    placeholder, 
    type, 
    isDisabled, 
    maxLength,
    label,
    value,
    onChange,
    validate,
    onBlur,
    message,
    multiLine,
    autoComplete,}: TextBoxProps) {
    const inputId = `${label}-${useId()}`;
    const errorId = `${inputId}-error`;
    const invalid = validate === false;

    return (
        <div className="flex flex-col w-full">
            <label
                htmlFor={inputId}
                className={fieldLabelClass}
            >
                {name}
            </label>
            <TextField
                id={inputId}
                type={type}
                placeholder={placeholder}
                disabled={isDisabled}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onBlur={(e) => onBlur && onBlur(e.target.value)}
                variant="outlined"
                size="small"
                multiline={multiLine}
                rows={multiLine ? 4 : undefined}
                autoComplete={autoComplete}
                slotProps={{htmlInput: {
                    maxLength: maxLength,
                    // El lector anuncia que el campo es inválido y lee el mensaje de error (WCAG 3.3.1)
                    "aria-invalid": invalid || undefined,
                    "aria-describedby": invalid && message ? errorId : undefined,
                }}}
                fullWidth
                sx={fieldSx(invalid)}
            />
            {invalid && message && (
                <span id={errorId} className={fieldErrorClass}>
                    {message}
                </span>
            )}
        </div>
    );
}