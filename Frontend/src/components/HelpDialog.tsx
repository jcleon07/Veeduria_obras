import { useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MobileStepper from '@mui/material/MobileStepper';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import obras from '../assets/help/obras.png';
import filtros from '../assets/help/filtros.png';
import cuenta from '../assets/help/cuenta.png';
import participar from '../assets/help/participar.png';

type HelpDialogProps = {
    open: boolean;
    onClose: () => void;
};

const steps = [
    {
        title: 'Entra a Obras',
        text: 'En el menú lateral encuentras la lista de obras de Bogotá.',
        image: obras,
        box: { left: '1.4%', top: '51.8%', width: '25%', height: '13.2%' },
    },
    {
        title: 'Busca y filtra',
        text: 'Escribe el nombre de la obra o filtra por localidad, estado y tipo.',
        image: filtros,
        box: { left: '0.4%', top: '27.6%', width: '96.6%', height: '19.7%' },
    },
    {
        title: 'Crea tu cuenta',
        text: 'Para ver las obras no la necesitas. Para opinar, sí.',
        image: cuenta,
        box: { left: '52.1%', top: '64.5%', width: '25%', height: '12.8%' },
    },
    {
        title: 'Participa',
        text: 'Abre una obra y entra a Opciones para calificarla o comentarla.',
        image: participar,
        box: { left: '67.5%', top: '55.8%', width: '27.9%', height: '23.7%' },
    },
];

const buttonSx = {
    color: 'var(--app-font-color-primary)',
    fontFamily: 'Space Mono',
    fontSize: 'var(--app-font-size-fourth)',
    textTransform: 'none',
    borderRadius: '10px',
    '&:hover': { backgroundColor: 'var(--app-icon-hover-color)' },
    '&.Mui-disabled': { color: 'var(--app-font-color-placeholder)' },
};

export default function HelpDialog({ open, onClose }: HelpDialogProps) {
    /** Muestra la guía de uso de la aplicación, un paso a la vez. */
    const [step, setStep] = useState(0);
    const theme = useTheme();
    const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
    const { title, text, image, box } = steps[step];
    const isLast = step === steps.length - 1;

    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullScreen={fullScreen}
            maxWidth="sm"
            fullWidth
            aria-labelledby="help-dialog-title"
            slotProps={{ transition: { onExited: () => setStep(0) } }}
            sx={{ '& .MuiDialog-paper': { backgroundColor: 'var(--app-background-color)', backgroundImage: 'none', borderRadius: fullScreen ? 0 : '20px' } }}
        >
            <DialogTitle id="help-dialog-title" sx={{ fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-second)', fontWeight: 700, color: 'var(--app-font-color-primary)', pb: 1 }}>
                {title}
            </DialogTitle>
            <DialogContent sx={{ pb: 1 }}>
                <p className="mb-4 min-h-10 sm:min-h-0 font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-primary)]">
                    {text}
                </p>
                <div className="relative overflow-hidden rounded-xl border border-[var(--app-border-color)]">
                    <img src={image} alt="" className="block aspect-[2/1] w-full" />
                    <span className="absolute rounded-lg border-2 border-[var(--app-input-rejected-color)]" style={box} />
                </div>
            </DialogContent>
            <MobileStepper
                variant="dots"
                position="static"
                steps={steps.length}
                activeStep={step}
                sx={{
                    backgroundColor: 'transparent',
                    padding: 2,
                    '& .MuiMobileStepper-dot': { backgroundColor: 'var(--app-font-color-placeholder)', opacity: 0.5 },
                    '& .MuiMobileStepper-dotActive': { backgroundColor: 'var(--app-icon-color)', opacity: 1 },
                }}
                backButton={
                    <Button onClick={() => setStep(step - 1)} disabled={step === 0} sx={buttonSx}>
                        Atrás
                    </Button>
                }
                nextButton={
                    <Button onClick={isLast ? onClose : () => setStep(step + 1)} sx={buttonSx}>
                        {isLast ? 'Listo' : 'Siguiente'}
                    </Button>
                }
            />
        </Dialog>
    );
}