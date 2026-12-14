import Dialog from '@mui/material/Dialog';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { DialogTitle, DialogContent, DialogActions, Button } from '@mui/material';
import Rating from '@mui/material/Rating';
import Box from '@mui/material/Box';
import StarIcon from '@mui/icons-material/Star';
import { useState } from 'react';
import { isAxiosError } from 'axios';
import type { SiteRating } from '../types/api.types';
import { postSiteRating } from '../services/participationServices';

type RatingDialogProps = {
    open: boolean;
    siteId: number;
    onClose: () => void;
    onRated: (rating: SiteRating) => void;   // la calificación creada, para agregarla a la lista
};

// El backend solo acepta enteros de 0 a 5. Las estrellas permiten elegir de 1 a 5.
const labels: Record<number, string> = {
  1: 'Deficiente',
  2: 'Pobre',
  3: 'Regular',
  4: 'Bueno',
  5: 'Excelente',
};

function getLabelText(value: number) {
  return `${value} estrella${value !== 1 ? 's' : ''}, ${labels[value]}`;
}

function ratingErrorMessage(error: unknown): string {
    if (isAxiosError(error) && error.response) {
        const { status, data } = error.response;
        if (status === 401 || status === 403) return "Solo los ciudadanos con sesión iniciada pueden calificar obras.";
        if (status === 404) return "La obra ya no existe.";
        if (status === 400 && data && typeof data === "object") return Object.values(data).flat().join(" ");
    }
    return "No se pudo guardar la calificación. Intenta de nuevo.";
}

const buttonSx = {
    color: 'var(--app-font-color-primary)',
    '&:hover': { backgroundColor: 'var(--app-icon-hover-color)' },
    borderRadius: '10px',
    borderColor: 'var(--app-border-color)',
    fontFamily: 'Space Mono',
    fontSize: 'var(--app-font-size-third)',
};

export default function RatingDialog({ open, siteId, onClose, onRated }: RatingDialogProps) {
    // Empieza sin estrellas para que el ciudadano elija a propósito; null también si vuelve a hacer clic en la elegida
    const [value, setValue] = useState<number | null>(null);
    const [hover, setHover] = useState(-1);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const theme = useTheme();
    const fullScreen = useMediaQuery(theme.breakpoints.down('md'));

    // Al cerrar se limpia, para que la próxima vez empiece de cero
    const closeAndReset = () => {
        setValue(null);
        setHover(-1);
        setError(null);
        onClose();
    };

    const handleSave = async () => {
        if (value === null || submitting) return;
        setSubmitting(true);
        setError(null);
        try {
            const created = await postSiteRating(siteId, value);
            onRated(created);
            closeAndReset();
        } catch (err) {
            setError(ratingErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    const shownLabel = hover !== -1 ? hover : value;

    return (
        <Dialog
                fullScreen={fullScreen}
                open={open}
                onClose={submitting ? undefined : closeAndReset}
                aria-labelledby="rating-dialog-title"
                sx={{ '& .MuiDialog-paper': { backgroundColor: 'var(--app-background-color)', borderRadius: '20px' } }}
                >
            <DialogTitle id="rating-dialog-title" sx={{ fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-second)', color: 'var(--app-font-color-primary)' }}>
                {"Califica la obra"}
            </DialogTitle>
            <DialogContent>
            <Box sx={{ width: 350, display: 'flex', alignItems: 'center' }}>
            <Rating
                name="site-rating"
                value={value}
                precision={1}
                getLabelText={getLabelText}
                disabled={submitting}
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
            {shownLabel !== null && shownLabel > 0 && (
                <Box sx={{ ml: 2, fontFamily:"Space Mono", color: 'var(--app-font-color-primary)' }}>{labels[shownLabel]}</Box>
            )}
            </Box>
            {error && (
                <p className="mt-3 font-space-mono text-[13px] text-[var(--app-input-rejected-color)]">{error}</p>
            )}
            </DialogContent>
            <DialogActions sx={{ display: 'flex', justifyContent: 'space-between', padding: '16px' }}>
                <Button variant="outlined" onClick={closeAndReset} disabled={submitting} autoFocus sx={buttonSx}>
                Cancelar
                </Button>
                <Button variant="outlined" onClick={handleSave} disabled={value === null || submitting} sx={buttonSx}>
                {submitting ? "Guardando..." : "Guardar"}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
