import { apiBackend } from "../adapters/api";
import { filenameFromDisposition } from "../utils/download";

export type DownloadedFile = { blob: Blob; filename: string };

// Solo ciudadanos: carta de derecho de petición en PDF con los datos de la obra y del ciudadano.
// Responde 400 si la entidad responsable no tiene correo de peticiones.
export const downloadSitePetition = async (siteId: number): Promise<DownloadedFile> => {
    const response = await apiBackend.download(`documents/sites/${siteId}/petition/`);
    return {
        blob: response.data,
        filename: filenameFromDisposition(response.headers["content-disposition"], `peticion_obra_${siteId}.pdf`),
    };
};

// Solo ciudadanos: ficha de la obra en PDF (botón "Exportar obra")
export const downloadSiteSheet = async (siteId: number): Promise<DownloadedFile> => {
    const response = await apiBackend.download(`documents/sites/${siteId}/sheet/`);
    return {
        blob: response.data,
        filename: filenameFromDisposition(response.headers["content-disposition"], `ficha_obra_${siteId}.pdf`),
    };
};
