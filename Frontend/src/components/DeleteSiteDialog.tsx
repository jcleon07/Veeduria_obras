import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { Divider } from '@mui/material';

type DeleteSiteDialogProps = {
  open: boolean;
  siteName: string;
  deleting: boolean;          // mientras es true no se puede cerrar ni volver a confirmar
  error: string | null;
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

// Confirmación antes de DELETE sites/<id>/: el backend borra la obra y todo lo relacionado (BR-25)
export default function DeleteSiteDialog({ open, siteName, deleting, error, onConfirm, onClose }: DeleteSiteDialogProps) {
  return (
      <Dialog
        open={open}
        onClose={deleting ? undefined : onClose}
        aria-labelledby="delete-site-dialog-title"
        sx={{ '& .MuiDialog-paper': { backgroundColor: 'var(--app-background-color)', borderRadius: '20px' } }}
      >
        <DialogTitle id="delete-site-dialog-title" sx={{ fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-second)', color: 'var(--app-font-color-primary)' }}>
          ¿Eliminar "{siteName}"?
        </DialogTitle>
        <Divider sx={{ borderColor: 'var(--app-border-color)' }} />
        <DialogContent>
          <DialogContentText sx={{ fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-third)', color: 'var(--app-font-color-primary)', textAlign: 'justify' }}>
            Se borrarán también sus avances, hitos, cierres viales, imágenes, calificaciones, comentarios y suscripciones.
            Esta acción no se puede deshacer.
          </DialogContentText>
          {error && (
            <p className="mt-3 font-space-mono text-[13px] text-[var(--app-input-rejected-color)]">{error}</p>
          )}
        </DialogContent>
        <Divider sx={{ borderColor: 'var(--app-border-color)' }} />
        <DialogActions sx={{ display: 'flex', justifyContent: 'space-between', padding: '16px' }}>
          <Button variant="outlined" autoFocus onClick={onClose} disabled={deleting} sx={actionButtonSx}>
            Cancelar
          </Button>
          <Button
            variant="outlined"
            onClick={onConfirm}
            disabled={deleting}
            sx={{ ...actionButtonSx, color: 'var(--app-input-rejected-color)', borderColor: 'var(--app-input-rejected-color)' }}
          >
            {deleting ? "Eliminando..." : "Eliminar"}
          </Button>
        </DialogActions>
      </Dialog>
  );
}
