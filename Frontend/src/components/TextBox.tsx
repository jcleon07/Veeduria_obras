import type { HTMLInputTypeAttribute } from "react";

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

export default function TextBox({ 
    name, 
    label,
    value,
    onChange,
    }: TextBoxProps) {
    return (
        <div className="flex flex-col w-full">
            <label
                htmlFor={label}
                className="ml-4 text-[var(--app-font-color-primary)] font-space-mono text-[15px]"
            >
                {name}
            </label>
            <textarea
            rows={4}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            style={{ resize: 'none' }}
            />
        </div>
    );
}