import { isAxiosError } from "axios";

// Texto para mostrarle al usuario a partir de un error del backend.
// DRF responde { campo: ["mensaje"] }, ["mensaje"] o { detail: "mensaje" }; se juntan todos los mensajes.
export function apiErrorMessage(error: unknown, fallback: string): string {
    if (!isAxiosError(error)) return fallback;
    if (!error.response) return "No hay conexión con el servidor. Revisa tu conexión e intenta de nuevo.";
    const messages = collectMessages(error.response.data);
    return messages.length > 0 ? messages.join(" ") : fallback;
}

function collectMessages(data: unknown): string[] {
    if (typeof data === "string") return data.trim() && !data.trimStart().startsWith("<") ? [data] : []; // ignora páginas HTML de error
    if (Array.isArray(data)) return data.flatMap(collectMessages);
    if (data && typeof data === "object") return Object.values(data).flatMap(collectMessages);
    return [];
}
