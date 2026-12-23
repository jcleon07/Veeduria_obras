import { useState, type ReactNode } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import ConfirmDialog from './ConfirmDialog';
import MilestoneDialog from './MilestoneDialog';
import RoadClosureDialog from './RoadClosureDialog';
import ImageUploadDialog from './ImageUploadDialog';
import type { SingleSite } from '../types/api.types';
import { completeMilestone, deleteMilestone, endRoadClosure, deleteSiteImage } from '../services/sitesServices';
import { apiErrorMessage } from '../utils/apiErrors';
import { formatDate } from '../utils/dates';
import { AddIcon, DeleteIcon } from '../utils/Icons';

type SiteRecordsSectionsProps = {
    site: SingleSite;
    isAdmin: boolean;
    onChanged: () => void;              // vuelve a pedir la obra al backend después de un cambio
    onNotice: (message: string) => void;
};

// Acción pendiente de confirmar: completar o borrar un hito, finalizar un cierre o borrar una imagen
type PendingAction = {
    title: string;
    message: string;
    confirmLabel: string;
    run: () => Promise<unknown>;
    done: string;                       // aviso al terminar
    failure: string;                    // texto si el backend no da otro
};

const sectionClass = 'flex flex-col gap-3 border-t border-[var(--app-divider-color)] pt-3';
const titleClass = 'font-space-mono text-[length:var(--app-font-size-third)] font-bold';
const textClass = 'font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)]';
const smallClass = 'font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]';
const linkSx = { color: 'var(--app-link-color)', fontFamily: '"Space Mono", monospace', textTransform: 'none', minWidth: 0, padding: '2px 6px' };

function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={titleClass}>{title}</h2>
            {action}
        </div>
    );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
    return (
        <Button onClick={onClick} sx={linkSx} startIcon={<AddIcon sx={{ fontSize: '18px' }} />}>
            {label}
        </Button>
    );
}

// Hitos, cierres viales activos e imágenes de la obra. Todos los ven; solo el administrador ve los botones
// para agregar, completar, finalizar y borrar (el backend también lo valida).
export default function SiteRecordsSections({ site, isAdmin, onChanged, onNotice }: SiteRecordsSectionsProps) {
    const [openMilestone, setOpenMilestone] = useState(false);
    const [openClosure, setOpenClosure] = useState(false);
    const [openImage, setOpenImage] = useState(false);
    const [pending, setPending] = useState<PendingAction | null>(null);
    const [busy, setBusy] = useState(false);
    const [pendingError, setPendingError] = useState<string | null>(null);

    const ask = (action: PendingAction) => { setPendingError(null); setPending(action); };

    const confirmPending = async () => {
        if (!pending || busy) return;
        setBusy(true);
        setPendingError(null);
        try {
            await pending.run();
            onNotice(pending.done);
            setPending(null);
            onChanged();
        } catch (err) {
            setPendingError(apiErrorMessage(err, pending.failure));
        } finally {
            setBusy(false);
        }
    };

    const milestones = [...site.milestones].sort((a, b) => a.planned_date.localeCompare(b.planned_date));

    return (
        <>
            <section className={sectionClass}>
                <SectionHeader title="Hitos" action={isAdmin && <AddButton label="Agregar hito" onClick={() => setOpenMilestone(true)} />} />
                {milestones.length === 0 ? (
                    <p className={textClass}>Sin hitos registrados.</p>
                ) : (
                    <ul className="flex flex-col gap-2">
                        {milestones.map((milestone) => (
                            <li key={milestone.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-border-color)] px-3 py-2">
                                <div className="min-w-0">
                                    <p className={`${textClass} font-medium`}>{milestone.name}</p>
                                    <p className={smallClass}>
                                        Planeado: {formatDate(milestone.planned_date)}
                                        {' · '}
                                        {milestone.is_completed ? `Cumplido: ${formatDate(milestone.actual_date)}` : 'Pendiente'}
                                    </p>
                                </div>
                                {isAdmin && (
                                    <div className="flex items-center gap-1">
                                        {!milestone.is_completed && (
                                            <Button sx={linkSx} onClick={() => ask({
                                                title: '¿Marcar hito como cumplido?',
                                                message: `"${milestone.name}" quedará cumplido con la fecha de hoy.`,
                                                confirmLabel: 'Marcar cumplido',
                                                run: () => completeMilestone(milestone.id),
                                                done: 'Hito marcado como cumplido.',
                                                failure: 'No se pudo completar el hito. Intenta de nuevo.',
                                            })}>
                                                Marcar cumplido
                                            </Button>
                                        )}
                                        <Tooltip title="Eliminar hito">
                                            <IconButton aria-label={`Eliminar hito ${milestone.name}`} onClick={() => ask({
                                                title: '¿Eliminar hito?',
                                                message: `Se borrará el hito "${milestone.name}". Esta acción no se puede deshacer.`,
                                                confirmLabel: 'Eliminar',
                                                run: () => deleteMilestone(milestone.id),
                                                done: 'Hito eliminado.',
                                                failure: 'No se pudo eliminar el hito. Intenta de nuevo.',
                                            })}>
                                                <DeleteIcon sx={{ color: 'var(--app-input-rejected-color)', fontSize: '20px' }} />
                                            </IconButton>
                                        </Tooltip>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className={sectionClass}>
                <SectionHeader title="Cierres viales activos" action={isAdmin && <AddButton label="Agregar cierre" onClick={() => setOpenClosure(true)} />} />
                {site.active_road_closures.length === 0 ? (
                    <p className={textClass}>No hay cierres viales activos.</p>
                ) : (
                    <ul className="flex flex-col gap-2">
                        {site.active_road_closures.map((closure) => (
                            <li key={closure.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-border-color)] px-3 py-2">
                                <div className="min-w-0">
                                    <p className={`${textClass} font-medium`}>{closure.description}</p>
                                    <p className={smallClass}>
                                        {closure.road_section_kind === 'LINE' ? 'Tramo' : 'Punto'} · Desde {formatDate(closure.start_date)}
                                        {' · '}
                                        {closure.end_date ? `Hasta ${formatDate(closure.end_date)}` : 'Sin fecha de fin'}
                                    </p>
                                </div>
                                {isAdmin && (
                                    <Button sx={linkSx} onClick={() => ask({
                                        title: '¿Finalizar cierre vial?',
                                        message: 'El cierre quedará finalizado con la fecha de hoy y dejará de aparecer como activo.',
                                        confirmLabel: 'Finalizar',
                                        run: () => endRoadClosure(closure.id),
                                        done: 'Cierre vial finalizado.',
                                        failure: 'No se pudo finalizar el cierre. Intenta de nuevo.',
                                    })}>
                                        Finalizar
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className={sectionClass}>
                <SectionHeader title="Imágenes" action={isAdmin && <AddButton label="Subir imagen" onClick={() => setOpenImage(true)} />} />
                {site.images.length === 0 ? (
                    <p className={textClass}>Sin imágenes.</p>
                ) : (
                    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {site.images.map((image) => (
                            <li key={image.id} className="relative overflow-hidden rounded-xl border border-[var(--app-border-color)]">
                                <a href={image.image} target="_blank" rel="noreferrer">
                                    <img src={image.image} alt={image.caption ?? `Imagen de ${site.name}`} loading="lazy" className="h-36 w-full object-cover" />
                                </a>
                                <p className={`${smallClass} px-2 py-1`}>
                                    {image.caption ?? 'Sin leyenda'} · {formatDate(image.uploaded_at)}
                                </p>
                                {isAdmin && (
                                    <Tooltip title="Eliminar imagen">
                                        <IconButton aria-label="Eliminar imagen"
                                            sx={{ position: 'absolute', top: 4, right: 4, backgroundColor: 'var(--app-background-color)', '&:hover': { backgroundColor: 'var(--app-icon-hover-color)' } }}
                                            onClick={() => ask({
                                                title: '¿Eliminar imagen?',
                                                message: 'La imagen se borrará del servidor. Esta acción no se puede deshacer.',
                                                confirmLabel: 'Eliminar',
                                                run: () => deleteSiteImage(image.id),
                                                done: 'Imagen eliminada.',
                                                failure: 'No se pudo eliminar la imagen. Intenta de nuevo.',
                                            })}>
                                            <DeleteIcon sx={{ color: 'var(--app-input-rejected-color)', fontSize: '20px' }} />
                                        </IconButton>
                                    </Tooltip>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {isAdmin && (
                <>
                    <MilestoneDialog open={openMilestone} siteId={site.id} onClose={() => setOpenMilestone(false)}
                        onAdded={() => { onNotice('Hito agregado.'); onChanged(); }} />
                    <RoadClosureDialog open={openClosure} siteId={site.id} onClose={() => setOpenClosure(false)}
                        onCreated={() => { onNotice('Cierre vial creado.'); onChanged(); }} />
                    <ImageUploadDialog open={openImage} siteId={site.id} onClose={() => setOpenImage(false)}
                        onUploaded={() => { onNotice('Imagen subida.'); onChanged(); }} />
                    <ConfirmDialog
                        open={pending !== null}
                        title={pending?.title ?? ''}
                        message={pending?.message ?? ''}
                        confirmLabel={pending?.confirmLabel ?? ''}
                        busy={busy}
                        error={pendingError}
                        onConfirm={confirmPending}
                        onClose={() => setPending(null)}
                    />
                </>
            )}
        </>
    );
}
