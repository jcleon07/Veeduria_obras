import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { Divider } from '@mui/material';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;       // p. ej. "Eliminar"
  busy?: boolean;             // mientras es true no se puede cerrar ni volver a confirmar
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
};

const actionButtonSx = {
  color: 'var(--app-font-color-primary)',
  '&:hover': { backgroundColor: 'var(--app-icon-hover-color)' },
  borderRadius: '10px',
  borderColor: 'var(--app-border-color)',
  fontFamily: 'Space Mono',
  fontSize: 'var(--app-font-size-third)',
  textTransform: 'none',
};

// Confirmación para acciones que no se pueden deshacer (borrar un comentario...)
export default function ConfirmDialog({ open, title, message, confirmLabel, busy = false, error, onConfirm, onClose }: ConfirmDialogProps) {
  return (
      <Dialog
        open={open}
        onClose={busy ? undefined : onClose}
        aria-labelledby="confirm-dialog-title"
        sx={{ '& .MuiDialog-paper': { backgroundColor: 'var(--app-background-color)', borderRadius: '20px' } }}
      >
        <DialogTitle id="confirm-dialog-title" sx={{ fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-second)', color: 'var(--app-font-color-primary)' }}>
          {title}
        </DialogTitle>
        <Divider sx={{ borderColor: 'var(--app-border-color)' }} />
        <DialogContent>
          <DialogContentText sx={{ fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-third)', color: 'var(--app-font-color-primary)' }}>
            {message}
          </DialogContentText>
          {error && (
            <p className="mt-3 font-space-mono text-[13px] text-[var(--app-input-rejected-color)]">{error}</p>
          )}
        </DialogContent>
        <Divider sx={{ borderColor: 'var(--app-border-color)' }} />
        <DialogActions sx={{ display: 'flex', justifyContent: 'space-between', padding: '16px' }}>
          <Button variant="outlined" autoFocus onClick={onClose} disabled={busy} sx={actionButtonSx}>
            Cancelar
          </Button>
          <Button
            variant="outlined"
            onClick={onConfirm}
            disabled={busy}
            sx={{ ...actionButtonSx, color: 'var(--app-input-rejected-color)', borderColor: 'var(--app-input-rejected-color)' }}
          >
            {busy ? "Procesando..." : confirmLabel}
          </Button>
        </DialogActions>
      </Dialog>
  );
}
