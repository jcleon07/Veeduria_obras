import { useState } from 'react';
import FormDialog from './FormDialog';
import InputBox from './InputBox';
import type { Milestone } from '../types/api.types';
import { addMilestone } from '../services/sitesServices';
import { apiErrorMessage } from '../utils/apiErrors';
import { todayIso } from '../utils/dates';

type MilestoneDialogProps = {
    open: boolean;
    siteId: number;
    onClose: () => void;
    onAdded: (milestone: Milestone) => void;
};

// Agregar un hito. La fecha de cumplimiento es opcional y no puede ser futura (BR-23).
export default function MilestoneDialog({ open, siteId, onClose, onAdded }: MilestoneDialogProps) {
    const [name, setName] = useState('');
    const [plannedDate, setPlannedDate] = useState('');
    const [actualDate, setActualDate] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [touched, setTouched] = useState(false);

    const nameError = name.trim() === '' ? 'Campo obligatorio' : null;
    const plannedError = plannedDate === '' ? 'Campo obligatorio' : null;
    const actualError = actualDate !== '' && actualDate > todayIso() ? 'No puede ser una fecha futura' : null;

    const closeAndReset = () => {
        setName('');
        setPlannedDate('');
        setActualDate('');
        setError(null);
        setTouched(false);
        onClose();
    };

    const handleSubmit = async () => {
        setTouched(true);
        if (submitting || nameError || plannedError || actualError) return;
        setSubmitting(true);
        setError(null);
        try {
            const created = await addMilestone(siteId, {
                name: name.trim(),
                planned_date: plannedDate,
                actual_date: actualDate || null,
            });
            onAdded(created);
            closeAndReset();
        } catch (err) {
            setError(apiErrorMessage(err, 'No se pudo agregar el hito. Intenta de nuevo.'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <FormDialog open={open} title="Agregar hito" submitLabel="Agregar" busy={submitting} error={error}
            onSubmit={handleSubmit} onClose={closeAndReset}>
            <InputBox name="Nombre del hito" label="milestone-name" placeholder="Ej: Entrega del puente vehicular" type="text" maxLength={200}
                value={name} onChange={setName}
                validate={!touched || nameError === null} message={nameError ?? ''} />
            <InputBox name="Fecha planeada" label="milestone-planned-date" type="date"
                value={plannedDate} onChange={setPlannedDate}
                validate={!touched || plannedError === null} message={plannedError ?? ''} />
            <InputBox name="Fecha de cumplimiento (opcional)" label="milestone-actual-date" type="date"
                value={actualDate} onChange={setActualDate}
                validate={actualError === null} message={actualError ?? ''} />
        </FormDialog>
    );
}
