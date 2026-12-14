import Dialog from '@mui/material/Dialog';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { DialogTitle, DialogContent, DialogActions, Button, TextField } from '@mui/material';
import { useState } from 'react';
import { isAxiosError } from 'axios';
import type { SiteComment } from '../types/api.types';
import { postSiteComment } from '../services/participationServices';

const MAX_COMMENT_LENGTH = 400; // mismo límite que el backend

type CommentDialogProps = {
    open: boolean;
    siteId: number;
    onClose: () => void;
    onCommented: (comment: SiteComment) => void;   // el comentario creado, para agregarlo a la lista
};

// Un 400 llega como { text: [...] } (vacío o muy largo) o como ["..."] (uno por minuto)
function commentErrorMessage(error: unknown): string {
    if (isAxiosError(error) && error.response) {
        const { status, data } = error.response;
        if (status === 401 || status === 403) return "Solo los ciudadanos con sesión iniciada pueden comentar.";
        if (status === 404) return "La obra ya no existe.";
        if (status === 400 && data && typeof data === "object") return Object.values(data).flat().join(" ");
    }
    return "No se pudo publicar el comentario. Intenta de nuevo.";
}

const buttonSx = {
    color: 'var(--app-font-color-primary)',
    '&:hover': { backgroundColor: 'var(--app-icon-hover-color)' },
    borderRadius: '10px',
    borderColor: 'var(--app-border-color)',
    fontFamily: 'Space Mono',
    fontSize: 'var(--app-font-size-third)',
};

export default function CommentDialog({ open, siteId, onClose, onCommented }: CommentDialogProps) {
    const theme = useTheme();
    const fullScreen = useMediaQuery(theme.breakpoints.down('md'));
    const [text, setText] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Al cerrar se limpia, para que la próxima vez empiece de cero
    const closeAndReset = () => {
        setText('');
        setError(null);
        onClose();
    };

    const handleSave = async () => {
        if (text.trim() === '' || submitting) return;
        setSubmitting(true);
        setError(null);
        try {
            const created = await postSiteComment(siteId, text.trim());
            onCommented(created);
            closeAndReset();
        } catch (err) {
            setError(commentErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog
            open={open}
            onClose={submitting ? undefined : closeAndReset}
            fullScreen={fullScreen}
            maxWidth="sm"
            fullWidth
            aria-labelledby="comment-dialog-title"
            sx={{ '& .MuiDialog-paper': { backgroundColor: 'var(--app-background-color)', borderRadius: '20px' } }}
        >
            <DialogTitle id="comment-dialog-title" sx={{ color: 'var(--app-font-color-primary)', fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-second)' }}>
                Agregar comentario
            </DialogTitle>
            <DialogContent>
                <TextField
                id="comment-text"
                multiline
                rows={4}
                variant="outlined"
                fullWidth
                autoFocus
                disabled={submitting}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Escribe tu comentario aquí..."
                helperText={`${text.length}/${MAX_COMMENT_LENGTH}`}
                slotProps={{
                    htmlInput: { maxLength: MAX_COMMENT_LENGTH, 'aria-label': 'Comentario' },
                    formHelperText: { sx: { textAlign: 'right', fontFamily: 'Space Mono', color: 'var(--app-font-color-secondary)' } },
                }}
                sx={{
                    mt: 1,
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
                        borderColor: "var(--app-input-color)",
                    },
                }}
                />
                {error && (
                    <p className="mt-2 font-space-mono text-[13px] text-[var(--app-input-rejected-color)]">{error}</p>
                )}
            </DialogContent>
            <DialogActions sx={{ display: 'flex', justifyContent: 'space-between', padding: '16px' }}>
                <Button variant="outlined" onClick={closeAndReset} disabled={submitting} sx={buttonSx}>
                    Cancelar
                </Button>
                <Button variant="outlined" onClick={handleSave} disabled={text.trim() === '' || submitting} sx={buttonSx}>
                    {submitting ? "Publicando..." : "Publicar"}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
