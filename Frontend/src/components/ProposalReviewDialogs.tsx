import { useEffect, useState } from 'react';
import FormDialog from './FormDialog';
import InputBox from './InputBox';
import SelectBox from './SelectBox';
import AutocompleteBox from './AutocompleteBox';
import type { ContractPayload, Locality, ResponsibleEntity, SiteType, UpdateProposal } from '../types/api.types';
import { approveProposal, rejectProposal } from '../services/datasyncServices';
import { getEntities, getLocalities } from '../services/sitesServices';
import { apiErrorMessage } from '../utils/apiErrors';
import { validateLat, validateLng, parseCoord } from '../utils/geometry';

const TYPE_OPTIONS = [
    { value: 'ROAD', label: 'Vial' },
    { value: 'BUILDING', label: 'Edificación' },
];

type ReviewDialogProps = {
    proposal: UpdateProposal | null;            // null = cerrado
    onClose: () => void;
    onDone: (updated: UpdateProposal) => void;
};

// Los diálogos se montan de nuevo con cada propuesta (key en DataSyncDashboard), así sus campos
// empiezan con los valores de esa propuesta.

// Aprobar un cambio. Avance: confirma o corrige la fecha estimada de entrega.
// Obra nueva: SECOP II no dice dónde queda, así que se piden localidad, entidad, tipo y coordenadas.
export function ApproveProposalDialog({ proposal, onClose, onDone }: ReviewDialogProps) {
    const isNewSite = proposal?.kind === 'NEW_SITE';
    const isProgress = proposal?.kind === 'PROGRESS';
    const contract = (proposal?.payload ?? {}) as ContractPayload;

    const [note, setNote] = useState('');
    const [estimatedEndDate, setEstimatedEndDate] = useState(String(proposal?.payload.estimated_end_date ?? ''));
    const [name, setName] = useState((contract.object ?? '').slice(0, 200));
    const [type, setType] = useState<SiteType | ''>('');
    const [localityId, setLocalityId] = useState('');
    const [entity, setEntity] = useState<ResponsibleEntity | null>(null);
    const [lat, setLat] = useState('');
    const [lng, setLng] = useState('');
    const [localities, setLocalities] = useState<Locality[]>([]);
    const [entities, setEntities] = useState<ResponsibleEntity[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [touched, setTouched] = useState(false);

    // Obra nueva: catálogos, y la entidad de SECOP II si ya existe con ese nombre
    useEffect(() => {
        if (!proposal || proposal.kind !== 'NEW_SITE') return;
        const data = proposal.payload as ContractPayload;
        let ignore = false;
        Promise.all([getLocalities(), getEntities()])
            .then(([locs, ents]) => {
                if (ignore) return;
                setLocalities(locs);
                setEntities(ents);
                const entityName = (data.entity_name ?? '').toLowerCase();
                setEntity(ents.find((e) => e.name.toLowerCase() === entityName) ?? null);
            })
            .catch(() => { if (!ignore) setError('No se pudieron cargar las localidades y entidades.'); });
        return () => { ignore = true; };
    }, [proposal]);

    const newSiteErrors = isNewSite && (
        name.trim() === '' || type === '' || localityId === '' || entity === null || !validateLat(lat) || !validateLng(lng)
    );

    const handleSubmit = async () => {
        if (!proposal || submitting) return;
        setTouched(true);
        if (isProgress && estimatedEndDate === '') {
            setError('Indica la fecha estimada de entrega.');
            return;
        }
        if (newSiteErrors) {
            setError('Completa los datos de la obra: nombre, tipo, localidad, entidad y coordenadas dentro de Bogotá.');
            return;
        }
        setSubmitting(true);
        setError(null);
        try {
            const updated = await approveProposal(proposal.id, {
                note: note.trim(),
                ...(isProgress && { estimated_end_date: estimatedEndDate }),
                ...(isNewSite && {
                    name: name.trim(),
                    type: type as SiteType,
                    locality: Number(localityId),
                    responsible_entity: entity!.id,
                    latitude: parseCoord(lat)!,
                    longitude: parseCoord(lng)!,
                }),
            });
            onDone(updated);
        } catch (err) {
            setError(apiErrorMessage(err, 'No se pudo aplicar el cambio. Intenta de nuevo.'));
        } finally {
            setSubmitting(false);
        }
    };

    const title = isNewSite ? 'Crear obra desde SECOP II' : isProgress ? 'Aprobar avance' : 'Aprobar datos del contrato';
    return (
        <FormDialog open={proposal !== null} title={title} submitLabel={isNewSite ? 'Crear obra' : 'Aprobar y aplicar'}
            busy={submitting} error={error} onSubmit={handleSubmit} onClose={onClose}>
            {isProgress && (
                <>
                    <p className="font-space-mono text-[13px] text-[var(--app-font-color-secondary)]">
                        Se registrará un avance de {String(proposal?.payload.physical_progress)} % en «{proposal?.construction_site?.name}».
                        Si llega a 100 %, la obra queda finalizada.
                    </p>
                    <InputBox name="Fecha estimada de entrega" label="proposal-estimated-end-date" type="date"
                        value={estimatedEndDate} onChange={setEstimatedEndDate}
                        validate={!touched || estimatedEndDate !== ''} message="Campo obligatorio" />
                </>
            )}
            {proposal?.kind === 'CONTRACT' && (
                <p className="font-space-mono text-[13px] text-[var(--app-font-color-secondary)]">
                    Los datos de SECOP II reemplazarán los de «{proposal.construction_site?.name}». Revisa el contrato antes de aprobar.
                </p>
            )}
            {isNewSite && (
                <>
                    <p className="font-space-mono text-[13px] text-[var(--app-font-color-secondary)]">
                        Contrato {contract.reference} de {contract.entity_name}. El valor, las fechas y el contratista se toman de SECOP II.
                    </p>
                    <InputBox name="Nombre de la obra" label="new-site-name" type="text" maxLength={200} value={name} onChange={setName}
                        validate={!touched || name.trim() !== ''} message="Campo obligatorio" />
                    <SelectBox name="Tipo" label="new-site-type" placeholder="Seleccione el tipo" value={type} options={TYPE_OPTIONS}
                        onChange={(value) => setType(value as SiteType | '')} validate={!touched || type !== ''} message="Campo obligatorio" />
                    <SelectBox name="Localidad" label="new-site-locality" placeholder="Seleccione la localidad" value={localityId}
                        options={localities.map((l) => ({ value: String(l.id), label: l.name }))} onChange={setLocalityId}
                        validate={!touched || localityId !== ''} message="Campo obligatorio" />
                    <AutocompleteBox name="Entidad responsable" label="new-site-entity" placeholder="Busque por sigla o nombre"
                        options={entities} value={entity} onChange={setEntity} getOptionLabel={(e) => `${e.acronym} - ${e.name}`} />
                    <div className="flex flex-col gap-4 sm:flex-row">
                        <InputBox name="Latitud" label="new-site-lat" placeholder="4.6356" type="text" maxLength={20} value={lat} onChange={setLat}
                            validate={lat === '' ? !touched : validateLat(lat)} message="Latitud dentro de Bogotá" />
                        <InputBox name="Longitud" label="new-site-lng" placeholder="-74.0828" type="text" maxLength={20} value={lng} onChange={setLng}
                            validate={lng === '' ? !touched : validateLng(lng)} message="Longitud dentro de Bogotá" />
                    </div>
                </>
            )}
            <InputBox name="Nota (opcional)" label="proposal-approve-note" type="text" maxLength={300} value={note} onChange={setNote} />
        </FormDialog>
    );
}

// Descartar un cambio, con una nota opcional. La misma cifra no se vuelve a proponer.
export function RejectProposalDialog({ proposal, onClose, onDone }: ReviewDialogProps) {
    const [note, setNote] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async () => {
        if (!proposal || submitting) return;
        setSubmitting(true);
        setError(null);
        try {
            onDone(await rejectProposal(proposal.id, note.trim()));
        } catch (err) {
            setError(apiErrorMessage(err, 'No se pudo descartar el cambio. Intenta de nuevo.'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <FormDialog open={proposal !== null} title="Descartar cambio" submitLabel="Descartar" busy={submitting} error={error}
            onSubmit={handleSubmit} onClose={onClose}>
            <p className="font-space-mono text-[13px] text-[var(--app-font-color-secondary)]">
                El cambio no se aplicará y no se volverá a proponer el mismo dato.
            </p>
            <InputBox name="Motivo (opcional)" label="proposal-reject-note" placeholder="Ej: la cifra es de otro tramo" type="text"
                maxLength={300} value={note} onChange={setNote} />
        </FormDialog>
    );
}
