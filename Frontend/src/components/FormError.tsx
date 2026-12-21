// Mensaje de error de un formulario completo (p. ej. "Correo o contraseña incorrectos").
// role="alert" hace que el lector de pantalla lo anuncie apenas aparece (WCAG 3.3.1 y 4.1.3).
export default function FormError({ message }: { message: string | null }) {
    if (!message) return null;
    return (
        <p role="alert" className="px-2 text-center font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-input-rejected-color)]">
            {message}
        </p>
    );
}
