import type { ReactNode } from 'react';
import Dialog from '@mui/material/Dialog';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { DialogTitle, DialogContent, DialogActions, Button } from '@mui/material';

type FormDialogProps = {
    open: boolean;
    title: string;
    submitLabel: string;        // p. ej. "Registrar"
    busy?: boolean;             // mientras es true no se puede cerrar ni volver a enviar
    error?: string | null;
    onSubmit: () => void;
    onClose: () => void;
    children: ReactNode;        // los campos del formulario
};

const buttonSx = {
    color: 'var(--app-font-color-primary)',
    '&:hover': { backgroundColor: 'var(--app-icon-hover-color)' },
    borderRadius: '10px',
    borderColor: 'var(--app-border-color)',
    fontFamily: 'Space Mono',
    fontSize: 'var(--app-font-size-third)',
    textTransform: 'none',
};

// Diálogo con formulario, con el mismo aspecto que CommentDialog. Lo usan las acciones del administrador
// en la página de una obra (avance, hitos, cierres viales e imágenes).
export default function FormDialog({ open, title, submitLabel, busy = false, error, onSubmit, onClose, children }: FormDialogProps) {
    const theme = useTheme();
    const fullScreen = useMediaQuery(theme.breakpoints.down('md'));
    const titleId = `form-dialog-${title.replace(/\s+/g, '-').toLowerCase()}`;

    return (
        <Dialog
            open={open}
            onClose={busy ? undefined : onClose}
            fullScreen={fullScreen}
            maxWidth="sm"
            fullWidth
            aria-labelledby={titleId}
            sx={{ '& .MuiDialog-paper': { backgroundColor: 'var(--app-background-color)', borderRadius: '20px' } }}
        >
            <DialogTitle id={titleId} sx={{ color: 'var(--app-font-color-primary)', fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-second)' }}>
                {title}
            </DialogTitle>
            <DialogContent>
                <div className="flex flex-col gap-4 pt-1">
                    {children}
                </div>
                {error && (
                    <p role="alert" className="mt-3 font-space-mono text-[13px] text-[var(--app-input-rejected-color)]">{error}</p>
                )}
            </DialogContent>
            <DialogActions sx={{ display: 'flex', justifyContent: 'space-between', padding: '16px' }}>
                <Button variant="outlined" onClick={onClose} disabled={busy} sx={buttonSx}>
                    Cancelar
                </Button>
                <Button variant="outlined" onClick={onSubmit} disabled={busy} sx={buttonSx}>
                    {busy ? "Guardando..." : submitLabel}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
