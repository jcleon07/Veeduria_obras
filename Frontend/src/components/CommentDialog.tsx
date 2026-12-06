import Dialog from '@mui/material/Dialog';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { DialogTitle, DialogActions, Button, TextField} from '@mui/material';

export default function CommentDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const theme = useTheme();
    const fullScreen = useMediaQuery(theme.breakpoints.down('md'));

    return (
        <Dialog open={open} onClose={onClose} fullScreen={fullScreen} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ color: 'var(--app-font-color-primary)', fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-second)' }}>
                Agregar comentario
            </DialogTitle>
            <DialogActions sx={{ display: 'flex', alignItems: 'center', padding: '8px', justifyContent: 'center' }}>
                <TextField
                id="filled-multiline-static"
                multiline
                slotProps={{htmlInput: {maxLength: 200}}}
                rows={4}
                variant="outlined"
                fullWidth
                placeholder="Escribe tu comentario aquí..."
                sx={{
                    fontFamily: 'Space Mono',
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
            </DialogActions>
            <DialogActions sx={{ display: 'flex', justifyContent: 'space-between', padding: '16px' }}>
                <Button variant="outlined" autoFocus onClick={onClose} sx={{ color: 'var(--app-font-color-primary)', '&:hover': { backgroundColor: 'var(--app-icon-hover-color)' }, borderRadius:'10px', borderColor:'var(--app-border-color)', fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-third)' }}>
                    Cancelar
                </Button>
                <Button variant="outlined" onClick={onClose} autoFocus sx={{ color: 'var(--app-font-color-primary)', '&:hover': { backgroundColor: 'var(--app-icon-hover-color)' }, borderRadius:'10px', borderColor:'var(--app-border-color)', fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-third)' }}>
                    Guardar
                </Button>
            </DialogActions>
        </Dialog>
    );
}