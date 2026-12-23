import { useState } from 'react';
import { Button } from '@mui/material';
import FormDialog from './FormDialog';
import InputBox from './InputBox';
import SelectBox from './SelectBox';
import type { GeometryKind, RoadClosure } from '../types/api.types';
import { createRoadClosure } from '../services/sitesServices';
import { apiErrorMessage } from '../utils/apiErrors';
import { EMPTY_ROW, rowsToPoints, toGeoJSON, validateLat, validateLng, type CoordRow } from '../utils/geometry';

type RoadClosureDialogProps = {
    open: boolean;
    siteId: number;
    onClose: () => void;
    onCreated: (closure: RoadClosure) => void;
};

const KIND_OPTIONS = [
    { value: 'POINT', label: 'Punto (una intersección)' },
    { value: 'LINE', label: 'Línea (un tramo de vía)' },
];

// Crear un cierre vial. Sin fecha de fin queda indefinido hasta que se finalice (BR-24).
export default function RoadClosureDialog({ open, siteId, onClose, onCreated }: RoadClosureDialogProps) {
    const [kind, setKind] = useState<GeometryKind | ''>('');
    const [coords, setCoords] = useState<CoordRow[]>([]);
    const [description, setDescription] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [touched, setTouched] = useState(false);

    const handleKindChange = (value: string) => {
        const next = value as GeometryKind | '';
        setKind(next);
        setCoords(next === 'POINT' ? [EMPTY_ROW] : next === 'LINE' ? [EMPTY_ROW, EMPTY_ROW] : []);
    };
    const updateCoord = (index: number, field: keyof CoordRow, value: string) =>
        setCoords((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));

    const points = rowsToPoints(coords);    // null si falta una coordenada o está fuera de Bogotá
    const descriptionError = description.trim() === '' ? 'Campo obligatorio' : null;
    const startError = startDate === '' ? 'Campo obligatorio' : null;
    const endError = endDate !== '' && startDate !== '' && endDate < startDate ? 'No puede ser anterior a la fecha de inicio' : null;

    const closeAndReset = () => {
        setKind('');
        setCoords([]);
        setDescription('');
        setStartDate('');
        setEndDate('');
        setError(null);
        setTouched(false);
        onClose();
    };

    const handleSubmit = async () => {
        setTouched(true);
        if (submitting || kind === '' || !points || descriptionError || startError || endError) {
            if (kind === '' || !points) setError('Elige el tipo de tramo y escribe coordenadas válidas dentro de Bogotá.');
            return;
        }
        setSubmitting(true);
        setError(null);
        try {
            const created = await createRoadClosure(siteId, {
                road_section_kind: kind,
                road_section: toGeoJSON(kind, points),
                description: description.trim(),
                start_date: startDate,
                end_date: endDate || null,
            });
            onCreated(created);
            closeAndReset();
        } catch (err) {
            setError(apiErrorMessage(err, 'No se pudo crear el cierre vial. Intenta de nuevo.'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <FormDialog open={open} title="Agregar cierre vial" submitLabel="Crear cierre" busy={submitting} error={error}
            onSubmit={handleSubmit} onClose={closeAndReset}>
            <SelectBox name="Tramo cerrado" label="closure-kind" placeholder="Seleccione punto o línea"
                value={kind} options={KIND_OPTIONS} onChange={handleKindChange}
                validate={!touched || kind !== ''} message="Campo obligatorio" />
            {coords.map((row, i) => (
                <div key={i} className="flex flex-col gap-4 sm:flex-row sm:items-end">
                    <InputBox name={kind === 'LINE' ? `Punto ${i + 1} - Latitud` : 'Latitud'} label={`closure-lat-${i}`}
                        placeholder="4.6356" type="text" maxLength={20} value={row.lat}
                        onChange={(value) => updateCoord(i, 'lat', value)}
                        validate={row.lat === '' ? !touched : validateLat(row.lat)} message="Latitud fuera de Bogotá" />
                    <InputBox name="Longitud" label={`closure-lng-${i}`}
                        placeholder="-74.0828" type="text" maxLength={20} value={row.lng}
                        onChange={(value) => updateCoord(i, 'lng', value)}
                        validate={row.lng === '' ? !touched : validateLng(row.lng)} message="Longitud fuera de Bogotá" />
                    {kind === 'LINE' && coords.length > 2 && (
                        <Button onClick={() => setCoords((prev) => prev.filter((_, j) => j !== i))}
                            sx={{ color: 'var(--app-link-color)', textTransform: 'none' }}>
                            Quitar
                        </Button>
                    )}
                </div>
            ))}
            {kind === 'LINE' && (
                <Button onClick={() => setCoords((prev) => [...prev, EMPTY_ROW])}
                    sx={{ color: 'var(--app-link-color)', textTransform: 'none', alignSelf: 'center' }}>
                    Agregar punto
                </Button>
            )}
            <InputBox name="Descripción" label="closure-description" placeholder="Ej: Cierre total de la calzada norte" type="text" multiLine
                maxLength={400} value={description} onChange={setDescription}
                validate={!touched || descriptionError === null} message={descriptionError ?? ''} />
            <InputBox name="Fecha de inicio" label="closure-start-date" type="date" value={startDate} onChange={setStartDate}
                validate={!touched || startError === null} message={startError ?? ''} />
            <InputBox name="Fecha de fin (opcional: vacío = indefinido)" label="closure-end-date" type="date" value={endDate} onChange={setEndDate}
                validate={endError === null} message={endError ?? ''} />
        </FormDialog>
    );
}
