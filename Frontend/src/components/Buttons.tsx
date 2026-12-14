type ButtonSize = "45" | "55" | "full" | "auto";

type ButtonProps = {
    text: string;
    onClick: () => void;
    size?: ButtonSize;      // ancho: 45 (11.25rem), 55 (13.75rem), full (todo el disponible) o auto (el del texto, por defecto)
    disabled?: boolean;
};

// Tailwind solo genera las clases que encuentra escritas completas en el código: `w-${size}` no funcionaba.
// Por eso cada tamaño tiene su clase literal aquí. En pantallas angostas el botón nunca pasa del ancho disponible.
const WIDTH_CLASS: Record<ButtonSize, string> = {
    "45": "w-45",
    "55": "w-55",
    full: "w-full",
    auto: "w-auto",
};

export default function Buttons({ text, onClick, size = "auto", disabled }: ButtonProps) {
    return (
        <div className={size === "full" ? "w-full" : "max-w-full"}>
            <button
            type="button" // sin esto, dentro de un <form> enviaría el formulario
            className={`
            ${WIDTH_CLASS[size]}
            max-w-full
            cursor-pointer
            bg-[var(--app-button-color)]
            text-[var(--app-button-text-color)]
            font-space-mono
            text-[length:var(--app-font-size-third)]
            py-2
            px-4
            rounded-xl
            hover:bg-[color:var(--app-button-hover-color)]
            focus-visible:outline-2
            focus-visible:outline-offset-2
            focus-visible:outline-[var(--app-link-color)]
            disabled:opacity-60
            disabled:cursor-not-allowed`}
            onClick={onClick}
            disabled={disabled}>
                {text}
            </button>
        </div>
    );
}
