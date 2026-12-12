import { TextField } from "@mui/material";
import { useId, type HTMLInputTypeAttribute } from "react";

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
    message,}: TextBoxProps) {
    const inputId = `${label}-${useId()}`;
    const inputBorderColor = validate === false
        ? "var(--app-input-rejected-color)"
        : "var(--app-input-color)";

    return (
        <div className="flex flex-col w-full">
            <label
                htmlFor={inputId}
                className="ml-4 text-[var(--app-font-color-primary)] font-space-mono text-[15px]"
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
                slotProps={{htmlInput: {maxLength: maxLength}}}
                fullWidth
                sx={{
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
                        borderColor: inputBorderColor,
                        
                    },
                    "& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": {
                        borderColor: inputBorderColor,
                    },
                    "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": {
                        borderColor: inputBorderColor,
                    },
                }}
            />
            {validate === false && message && (
                <span className="ml-4 text-[var(--app-input-rejected-color)] font-space-mono text-[13px]">
                    {message}
                </span>
            )}
        </div>
    );
}