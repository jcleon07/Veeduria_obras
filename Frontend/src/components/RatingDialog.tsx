import Dialog from '@mui/material/Dialog';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { DialogTitle, DialogContent, DialogActions, Button } from '@mui/material';
import Rating from '@mui/material/Rating';
import Box from '@mui/material/Box';
import StarIcon from '@mui/icons-material/Star';
import { useState } from 'react';

type RatingDialogProps = {
    open: boolean;
    onClose: () => void;
};

const labels: { [index: string]: string } = {
  0.5: 'Terrible',
  1: 'Deficiente',
  1.5: 'Muy pobre',
  2: 'Pobre',
  2.5: 'Regular',
  3: 'Bueno',
  3.5: 'Bueno+',
  4: 'Muy bueno',
  4.5: 'Excelente',
  5: 'Excepcional',
};

function getLabelText(value: number) {
  return `${value} Star${value !== 1 ? 's' : ''}, ${labels[value]}`;
}

export default function RatingDialog({ open, onClose }: RatingDialogProps) {
    const [value, setValue] = useState<number | null>(2);
    const [hover, setHover] = useState(-1);
    const theme = useTheme();
    const fullScreen = useMediaQuery(theme.breakpoints.down('md'));
    return (
        <div className="flex h-screen bg-[var(--app-background-color)]">
            <Dialog
                    fullScreen={fullScreen}
                    open={open}
                    onClose={onClose}
                    aria-labelledby="responsive-dialog-title"
                    sx={{ '& .MuiDialog-paper': { backgroundColor: 'var(--app-background-color)', borderRadius: '20px' } }}
                  >
            <DialogTitle id="responsive-dialog-title" sx={{ fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-second)', color: 'var(--app-font-color-primary)' }}>
                {"Califica la obra"}
            </DialogTitle>
            <DialogContent>
            <Box sx={{ width: 350, display: 'flex', alignItems: 'center' }}>
            <Rating
                name="hover-feedback"
                value={value}
                precision={0.5}
                getLabelText={getLabelText}
                onChange={(event, newValue) => {
                void event; setValue(newValue);
                }}
                onChangeActive={(event, newHover) => {
                void event; setHover(newHover);
                }}
                sx={{
                    '& .MuiRating-iconFilled': {
                        color: 'var(--app-icon-color)',
                    },
                    fontSize: "40px"
                }}
                emptyIcon={<StarIcon style={{ opacity: 0.55 }} fontSize="inherit" />}
            />
            {value !== null && (
                <Box sx={{ ml: 2, fontFamily:"Space Mono" }}>{labels[hover !== -1 ? hover : value]}</Box>
            )}
            </Box>
            </DialogContent>
            <DialogActions sx={{ display: 'flex', justifyContent: 'space-between', padding: '16px' }}>
                <Button variant="outlined"  onClick={()=>{onClose();}} autoFocus sx={{ color: 'var(--app-font-color-primary)', '&:hover': { backgroundColor: 'var(--app-icon-hover-color)' }, borderRadius:'10px', borderColor:'var(--app-border-color)', fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-third)' }}>
                Cancelar
                </Button>
                <Button variant="outlined" autoFocus onClick={()=>{onClose();}} sx={{ color: 'var(--app-font-color-primary)', '&:hover': { backgroundColor: 'var(--app-icon-hover-color)' }, borderRadius:'10px', borderColor:'var(--app-border-color)', fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-third)' }}>
                Guardar
                </Button>
            </DialogActions>
            </Dialog>
        </div>
    );
}