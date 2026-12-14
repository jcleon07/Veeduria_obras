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
    multiLine,}: TextBoxProps) {
    const inputId = `${label}-${useId()}`;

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
                slotProps={{htmlInput: {maxLength: maxLength}}}
                fullWidth
                sx={fieldSx(validate === false)}
            />
            {validate === false && message && (
                <span className={fieldErrorClass}>
                    {message}
                </span>
            )}
        </div>
    );
}