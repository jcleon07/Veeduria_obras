import { isAxiosError } from "axios";

// Nombre del archivo que manda el backend en Content-Disposition: attachment; filename="ficha_obra.pdf"
export function filenameFromDisposition(disposition: string | undefined, fallback: string): string {
    const match = disposition?.match(/filename="?([^";]+)"?/i);
    return match?.[1] ?? fallback;
}

// Hace que el navegador descargue el archivo con ese nombre
export function saveBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

// Con responseType "blob" los errores también llegan como Blob: se leen como JSON para mostrar el mensaje.
// Devuelve null si no hay un mensaje que mostrar.
export async function blobErrorMessage(error: unknown): Promise<string | null> {
    if (!isAxiosError(error) || !(error.response?.data instanceof Blob)) return null;
    try {
        const data = JSON.parse(await error.response.data.text());
        if (Array.isArray(data)) return data.join(" ");                 // ["La entidad ... no tiene un correo ..."]
        if (typeof data?.detail === "string") return data.detail;       // {"detail": "..."}
        return Object.values(data).flat().join(" ") || null;
    } catch {
        return null;
    }
}
