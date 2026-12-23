import { useState } from 'react';
import FormDialog from './FormDialog';
import InputBox from './InputBox';
import type { ProgressRecord } from '../types/api.types';
import { registerProgress } from '../services/sitesServices';
import { apiErrorMessage } from '../utils/apiErrors';

type ProgressDialogProps = {
    open: boolean;
    siteId: number;
    currentProgress: number | null;     // null = avance desconocido
    currentEstimatedEndDate: string | null;
    startDate: string | null;
    onClose: () => void;
    onRegistered: (record: ProgressRecord) => void;
};

// Hasta 3 enteros y 2 decimales (DecimalField(max_digits=5, decimal_places=2)); acepta "," como decimal
const PROGRESS_REGEX = /^\d{1,3}([.,]\d{1,2})?$/;

// Registrar avance (BR-22): el avance solo cambia así, nunca editando la obra.
// El backend no deja bajar el avance y, al llegar a 100 %, marca la obra como finalizada.
export default function ProgressDialog({ open, siteId, currentProgress, currentEstimatedEndDate, startDate, onClose, onRegistered }: ProgressDialogProps) {
    const [progress, setProgress] = useState('');
    const [estimatedEndDate, setEstimatedEndDate] = useState(currentEstimatedEndDate ?? '');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [touched, setTouched] = useState(false);

    const value = PROGRESS_REGEX.test(progress.trim()) ? Number(progress.trim().replace(',', '.')) : null;
    const progressError =
        value === null || value > 100 ? 'Escribe un número entre 0 y 100 (máx. 2 decimales)'
        : currentProgress !== null && value < currentProgress ? `No puede ser menor que el avance actual (${currentProgress} %)`
        : null;
    const dateError =
        estimatedEndDate === '' ? 'Campo obligatorio'
        : startDate && estimatedEndDate < startDate ? 'No puede ser anterior a la fecha de inicio'
        : null;

    const closeAndReset = () => {
        setProgress('');
        setEstimatedEndDate(currentEstimatedEndDate ?? '');
        setError(null);
        setTouched(false);
        onClose();
    };

    const handleSubmit = async () => {
        setTouched(true);
        if (submitting || progressError || dateError || value === null) return;
        setSubmitting(true);
        setError(null);
        try {
            const record = await registerProgress(siteId, { physical_progress: value, estimated_end_date: estimatedEndDate });
            onRegistered(record);
            closeAndReset();
        } catch (err) {
            setError(apiErrorMessage(err, 'No se pudo registrar el avance. Intenta de nuevo.'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <FormDialog open={open} title="Registrar avance" submitLabel="Registrar" busy={submitting} error={error}
            onSubmit={handleSubmit} onClose={closeAndReset}>
            <p className="font-space-mono text-[13px] text-[var(--app-font-color-secondary)]">
                Avance actual: {currentProgress === null ? 'sin dato' : `${currentProgress} %`}. Al llegar a 100 % la obra queda finalizada y no admite más avances.
            </p>
            <InputBox name="Avance físico (%)" label="progress-value" placeholder="Ej: 45.5" type="text" maxLength={6}
                value={progress} onChange={setProgress}
                validate={!touched || progressError === null} message={progressError ?? ''} />
            <InputBox name="Fecha estimada de entrega" label="progress-estimated-end-date" type="date"
                value={estimatedEndDate} onChange={setEstimatedEndDate}
                validate={!touched || dateError === null} message={dateError ?? ''} />
        </FormDialog>
    );
}
