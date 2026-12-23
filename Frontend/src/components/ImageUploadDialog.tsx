import { useState, type ChangeEvent } from 'react';
import FormDialog from './FormDialog';
import InputBox from './InputBox';
import type { SiteImage } from '../types/api.types';
import { uploadSiteImage } from '../services/sitesServices';
import { apiErrorMessage } from '../utils/apiErrors';

type ImageUploadDialogProps = {
    open: boolean;
    siteId: number;
    onClose: () => void;
    onUploaded: (image: SiteImage) => void;
};

// Mismo límite que el backend (services.MAX_IMAGE_SIZE). El backend además revisa que sea una imagen real.
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

// Subir una imagen de la obra con una leyenda opcional.
export default function ImageUploadDialog({ open, siteId, onClose, onUploaded }: ImageUploadDialogProps) {
    const [file, setFile] = useState<File | null>(null);
    const [caption, setCaption] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const closeAndReset = () => {
        setFile(null);
        setCaption('');
        setError(null);
        onClose();
    };

    const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        const chosen = event.target.files?.[0] ?? null;
        setError(chosen && chosen.size > MAX_IMAGE_SIZE ? 'La imagen no puede pesar más de 5 MB.' : null);
        setFile(chosen);
    };

    const handleSubmit = async () => {
        if (submitting) return;
        if (!file) { setError('Elige una imagen.'); return; }
        if (file.size > MAX_IMAGE_SIZE) { setError('La imagen no puede pesar más de 5 MB.'); return; }
        setSubmitting(true);
        setError(null);
        try {
            const created = await uploadSiteImage(siteId, file, caption);
            onUploaded(created);
            closeAndReset();
        } catch (err) {
            setError(apiErrorMessage(err, 'No se pudo subir la imagen. Intenta de nuevo.'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <FormDialog open={open} title="Subir imagen" submitLabel="Subir" busy={submitting} error={error}
            onSubmit={handleSubmit} onClose={closeAndReset}>
            <div className="flex flex-col gap-2">
                <label htmlFor="site-image-file" className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-primary)]">
                    Imagen (JPG, PNG o WebP, máx. 5 MB)
                </label>
                <input id="site-image-file" type="file" accept="image/*" onChange={handleFileChange} disabled={submitting}
                    className="font-space-mono text-[13px] text-[var(--app-font-color-primary)] file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-[var(--app-border-color)] file:bg-transparent file:px-3 file:py-1 file:text-[var(--app-font-color-primary)]" />
                {file && (
                    <p className="font-space-mono text-[12px] text-[var(--app-font-color-secondary)]">
                        {file.name} · {(file.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                )}
            </div>
            <InputBox name="Leyenda (opcional)" label="site-image-caption" placeholder="Ej: Avance de la cimentación, noviembre" type="text"
                maxLength={255} value={caption} onChange={setCaption} />
        </FormDialog>
    );
}
