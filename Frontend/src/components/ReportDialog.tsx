import Dialog from '@mui/material/Dialog';
import { DialogTitle, DialogContent, DialogActions, Button } from '@mui/material';
import { useState } from 'react';
import { isAxiosError } from 'axios';
import SelectBox from './SelectBox';
import InputBox from './InputBox';
import type { CommentReport, ReportReason } from '../types/api.types';
import { reportComment } from '../services/participationServices';
import { REPORT_REASON_LABELS } from '../utils/labels';

const MAX_DETAILS_LENGTH = 400; // mismo límite que el backend

const REASON_OPTIONS = (Object.keys(REPORT_REASON_LABELS) as ReportReason[])
    .map((value) => ({ value, label: REPORT_REASON_LABELS[value] }));

type ReportDialogProps = {
    commentId: number | null;    // null = cerrado
    onClose: () => void;
    onReported: (report: CommentReport) => void;
};

// Un 400 llega como ["Ya reportaste este comentario."] / ["No puedes reportar tu propio comentario."]
// o como { details: "..." }
function reportErrorMessage(error: unknown): string {
    if (isAxiosError(error) && error.response) {
        const { status, data } = error.response;
        if (status === 401 || status === 403) return "Solo los ciudadanos con sesión iniciada pueden reportar comentarios.";
        if (status === 404) return "El comentario ya no existe.";
        if (status === 400 && data && typeof data === "object") return Object.values(data).flat().join(" ");
    }
    return "No se pudo enviar el reporte. Intenta de nuevo.";
}

const buttonSx = {
    color: 'var(--app-font-color-primary)',
    '&:hover': { backgroundColor: 'var(--app-icon-hover-color)' },
    borderRadius: '10px',
    borderColor: 'var(--app-border-color)',
    fontFamily: 'Space Mono',
    fontSize: 'var(--app-font-size-third)',
    textTransform: 'none',
};

export default function ReportDialog({ commentId, onClose, onReported }: ReportDialogProps) {
    const [reason, setReason] = useState<ReportReason | "">("");
    const [details, setDetails] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Al cerrar se limpia, para que el próximo reporte empiece de cero
    const closeAndReset = () => {
        setReason("");
        setDetails("");
        setError(null);
        onClose();
    };

    const handleSubmit = async () => {
        if (commentId === null || reason === "" || submitting) return;
        setSubmitting(true);
        setError(null);
        try {
            const report = await reportComment(commentId, reason, details.trim());
            onReported(report);
            closeAndReset();
        } catch (err) {
            setError(reportErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog
            open={commentId !== null}
            onClose={submitting ? undefined : closeAndReset}
            maxWidth="sm"
            fullWidth
            aria-labelledby="report-dialog-title"
            sx={{ '& .MuiDialog-paper': { backgroundColor: 'var(--app-background-color)', borderRadius: '20px' } }}
        >
            <DialogTitle id="report-dialog-title" sx={{ color: 'var(--app-font-color-primary)', fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-second)' }}>
                Reportar comentario
            </DialogTitle>
            <DialogContent>
                <div className="flex flex-col gap-4 pt-1">
                    <p className="font-space-mono text-[13px] text-[var(--app-font-color-secondary)]">
                        El comentario seguirá visible hasta que un administrador lo revise.
                    </p>
                    <SelectBox
                    name="Motivo"
                    label="report-reason"
                    placeholder="Seleccione el motivo"
                    value={reason}
                    options={REASON_OPTIONS}
                    onChange={(value) => setReason(value as ReportReason | "")}
                    isDisabled={submitting}
                    />
                    <InputBox
                    name={`Detalles (opcional, ${details.length}/${MAX_DETAILS_LENGTH})`}
                    label="report-details"
                    type="text"
                    multiLine
                    maxLength={MAX_DETAILS_LENGTH}
                    placeholder="Cuéntanos por qué lo reportas..."
                    value={details}
                    onChange={setDetails}
                    isDisabled={submitting}
                    />
                    {error && (
                        <p className="font-space-mono text-[13px] text-[var(--app-input-rejected-color)]">{error}</p>
                    )}
                </div>
            </DialogContent>
            <DialogActions sx={{ display: 'flex', justifyContent: 'space-between', padding: '16px' }}>
                <Button variant="outlined" onClick={closeAndReset} disabled={submitting} sx={buttonSx}>
                    Cancelar
                </Button>
                <Button variant="outlined" onClick={handleSubmit} disabled={reason === "" || submitting} sx={buttonSx}>
                    {submitting ? "Enviando..." : "Reportar"}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
