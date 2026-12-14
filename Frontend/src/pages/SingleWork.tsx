import { useState, useEffect, type MouseEvent } from "react";
import { useNavigate, useParams} from "react-router-dom";
import { isAxiosError } from "axios";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import { LineChart } from "@mui/x-charts/LineChart";

import CommentDialog from "../components/CommentDialog";
import DeleteSiteDialog from "../components/DeleteSiteDialog";
import RatingDialog from "../components/RatingDialog";
import SmallLists from "../components/SmallLists";
import WorkOptionsMenu from "../components/WorkOptionsMenu";

import { StarIcon, CommentIcon, ArrowBackIosIcon, MoreVertIcon } from "../utils/Icons";
import obraImage from "../assets/obras.jpg";

import type { SingleSite, ProgressRecord, SiteRating, SiteAverage } from "../types/api.types";
import { getSingleSite, geSiteProgress, deleteSites } from "../services/sitesServices";
import { STATUS_LABELS } from "../utils/labels";
import { getSiteRatings, getSitesAverage } from "../services/participationServices";

export default function SingleWork() {
    const { id } = useParams();
    const siteId = Number(id);
    const navigate = useNavigate();
    const [openRatingDialog, setOpenRatingDialog] = useState(false);
    const [openCommentDialog, setOpenCommentDialog] = useState(false);
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
        setAnchorEl(event.currentTarget);
    };
    const [obraDetails, setObraDetails] = useState<SingleSite | null>(null);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [progress, setProgress] = useState<ProgressRecord[]>([]);
    const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [ratings, setRatings] = useState<SiteRating[]>([]);
    // Promedio y total del backend (GET rating/). null mientras carga o si falló.
    const [ratingSummary, setRatingSummary] = useState<SiteAverage | null>(null);
    // Cambia después de calificar para volver a pedir el promedio
    const [ratingSummaryVersion, setRatingSummaryVersion] = useState(0);

    const handleDelete = async () => {
        setDeleting(true);
        setDeleteError(null);
        try {
            await deleteSites(siteId);
            navigate("/works", { replace: true }); // replace: "Atrás" no vuelve a la obra borrada
        } catch (error) {
            const status = isAxiosError(error) ? error.response?.status : undefined;
            setDeleteError(
                status === 403 ? "Solo los administradores pueden eliminar obras."
                : status === 404 ? "La obra ya no existe."
                : "No se pudo eliminar la obra. Intenta de nuevo."
            );
            setDeleting(false);
        }
    };

    useEffect(() => {
        let ignore = false;
        getSingleSite(siteId)
            .then((data) => {
                if (!ignore) {
                    setObraDetails(data);
                    setNotFound(false);
                }})
            .catch((error) => {
                if (!ignore) {
                    console.error("Error fetching obra details:", error);
                    setObraDetails(null);
                    setNotFound(true);
                }})
            .finally(() => { if (!ignore) setLoading(false); });
        return () => { ignore = true; };
    }, [siteId]);

    useEffect(() => {
        let ignore = false;
        geSiteProgress(siteId)
            .then((data) => { if (!ignore) setProgress(data); })
            .catch((error) => console.error("Error fetching progress data:", error));
        return () => { ignore = true; };
    }, [siteId]);

    useEffect(() => {
        let ignore = false;
        getSiteRatings(siteId)
            .then((data) => { if (!ignore) setRatings(data); })
            .catch((error) => {
                if (!ignore) {
                    console.error("Error fetching ratings data:", error);
                    setRatings([]); // no dejar las calificaciones de otra obra
                }
            });
        return () => { ignore = true; };
    }, [siteId]);

    useEffect(() => {
        let ignore = false;
        getSitesAverage(siteId)
            .then((data) => { if (!ignore) setRatingSummary(data); })
            .catch((error) => {
                if (!ignore) {
                    console.error("Error fetching average rating:", error);
                    setRatingSummary(null); // no dejar el promedio de otra obra
                }
            });
        return () => { ignore = true; };
    }, [siteId, ratingSummaryVersion]);

    const progressDates = progress.map((record) => new Date(record.recorded_at));
    const progressValues = progress.map((record) => record.physical_progress);
    const latestProgress = progressValues[progressValues.length - 1] || 0;
    const ratingSummaryText =
        ratingSummary === null ? "Promedio: —"
        : ratingSummary.average === null ? "Sin calificaciones"
        : `Promedio: ${ratingSummary.average.toFixed(1)} (${ratingSummary.count})`;
    const ratingItems = ratings.map((rating) => ({
        id: rating.id,
        name: `${rating.score} / 5`,
        description: new Date(rating.created_at).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" }),
    }));
    if (loading) return <p className="m-auto font-space-mono">Cargando obra...</p>;
    if (notFound || !obraDetails) return <p className="m-auto font-space-mono">No se encontró la obra.</p>;

    return (
        <main className="flex h-screen min-h-0 w-full flex-col gap-4 overflow-hidden p-6">
            <div className="flex min-h-0 flex-[2]">
                <div className="flex min-h-0 flex-[6] box-border border-[1.5px] border-[var(--app-border-color)] rounded-2xl p-4 items-center">
                    <Avatar
                    alt="Foto de perfil"
                    src={obraImage}
                    sx={{ width: 110, height: 110, border: '1.5px solid var(--app-border-color)' }}
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-2 pl-4">
                        <h2 className="font-space-mono text-[length:var(--app-font-size-second)] text-[var(--app-font-color-primary)] font-bold">{obraDetails.name}</h2>
                        <p className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)]">{obraDetails.description}</p>
                        <p className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)]">{STATUS_LABELS[obraDetails.status]}</p>
                    </div>
                </div>
                <div className="flex flex-[2] flex-row gap-4 items-start justify-end p-2">
                <Button
                onClick={() => navigate(-1)}
                sx={{
                    minWidth: 0,
                    gap: 1,
                    padding: 1,
                    borderRadius: 3,
                    color: "var(--app-font-color-primary)",
                    fontFamily: '"Space Mono", monospace',
                    border: '1px solid var(--app-border-color)',
                    fontSize: "var(--app-font-size-fourth)",
                    fontWeight: 400,
                    textTransform: "none",
                    "&:hover": { backgroundColor: "var(--app-icon-hover-color)" },
                }}
                >
                    <ArrowBackIosIcon sx={{ color: "var(--app-icon-color)", fontSize: "24px" }} />
                    Atras
                </Button>
                <Button
                onClick={handleClick}
                sx={{
                    minWidth: 0,
                    padding: 1,
                    gap: 1,
                    borderRadius: 3,
                    color: "var(--app-font-color-primary)",
                    fontFamily: '"Space Mono", monospace',
                    border: '1px solid var(--app-border-color)',
                    fontSize: "var(--app-font-size-fourth)",
                    fontWeight: 400,
                    textTransform: "none",
                    "&:hover": { backgroundColor: "var(--app-icon-hover-color)" },
                }}
                >
                    <MoreVertIcon sx={{ color: "var(--app-icon-color)", fontSize: "24px" }} />
                    Opciones
                </Button>
                <WorkOptionsMenu anchorEl={anchorEl} setAnchorEl={setAnchorEl} setOpenRatingDialog={setOpenRatingDialog} setOpenCommentDialog={setOpenCommentDialog}
                onDelete={() => { setDeleteError(null); setOpenDeleteDialog(true); }} />
                <DeleteSiteDialog
                open={openDeleteDialog}
                siteName={obraDetails.name}
                deleting={deleting}
                error={deleteError}
                onConfirm={handleDelete}
                onClose={() => setOpenDeleteDialog(false)}
                />
                <RatingDialog
                open={openRatingDialog}
                siteId={siteId}
                onClose={() => setOpenRatingDialog(false)}
                onRated={(created) => {
                    setRatings((prev) => [created, ...prev]); // la más reciente primero, como el backend
                    setRatingSummaryVersion((version) => version + 1); // volver a pedir el promedio
                }}
                />
                <CommentDialog open={openCommentDialog} onClose={() => setOpenCommentDialog(false)} />
                </div>
            </div>
            <div className="flex min-h-0 min-w-0 flex-[7] gap-4">
                <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
                    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto rounded-2xl border-[1.5px] border-[var(--app-border-color)] p-4">
                        <section className="flex flex-col gap-3">
                            <h2 className="font-space-mono text-[length:var(--app-font-size-third)] text-[varvar(--app-font-color-primary)] font-bold">Ubicación y cronograma</h2>
                            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Localidad</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{obraDetails.locality.name}</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Última actualización</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{obraDetails.last_data_update}</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Fecha de inicio</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{obraDetails.start_date}</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Fecha de entrega</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{obraDetails.estimated_end_date}</dd>
                                </div>
                            </dl>
                        </section>
                        <section className="flex flex-col gap-3 border-t border-gray-200 pt-3">
                            <h2 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold">Información contractual</h2>
                            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Entidad encargada</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{obraDetails.responsible_entity.name}</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Presupuesto</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{"$"+obraDetails.budget}</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Constructora</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{obraDetails.contractor.name}</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Vigencia del contrato</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{obraDetails.contractual_end_date}</dd>
                                </div>
                            </dl>
                        </section>
                    </div>
                    <section className="flex min-h-0 flex-1 flex-col gap-2 rounded-2xl border-[1.5px] border-[var(--app-border-color)] bg-[var(--app-background-color)] p-4 shadow-sm">
                        <div className="flex items-center justify-between gap-1">
                            <div>
                                <h2 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold">Avance de la obra</h2>
                                <p className="font-space-mono text-[length:var(--app-font-size-fourth)] text-gray-500">Progreso reportado por mes</p>
                            </div>
                            <div className="shrink-0 rounded-xl bg-[rgba(0,71,171,0.1)] px-3 py-2 text-right">
                                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[rgba(0,71,171,1)]">Último registro: {latestProgress}%</p>
                                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[rgba(0,71,171,1)]">12/11/2026</p>
                            </div>
                        </div>
                        <LineChart
                            height={150}
                            slotProps={{
                                legend: {
                                    sx: {
                                        '& .MuiChartsLegend-label': {
                                            fontFamily: '"Space Mono", monospace',
                                            fontSize: 'var(--app-font-size-fourth)',
                                        },
                                    },
                                },
                            }}
                            xAxis={[{ data: progressDates, scaleType: 'time', label: 'Fecha de registro', valueFormatter: (date: Date) => date.toLocaleDateString('es-CO', { month: 'short', year: '2-digit' }), labelStyle: { fontFamily: 'Space Mono, monospace', fontSize: 'var(--app-font-size-fourth)' } }]}
                            series={[
                                {
                                    data: progressValues,
                                    curve: 'natural',
                                    showMark: true,
                                    shape: 'circle',
                                    label: 'Avance reportado',
                                    color: 'rgba(0,71,171,1)',
        
                                },
                            ]}
                            grid={{ horizontal: true }}
                            yAxis={[{ label: 'Avance (%)', min: 0, max: 100, labelStyle: { fontFamily: 'Space Mono, monospace', fontSize: 'var(--app-font-size-fourth)' } }]}
                        />
                    </section>
                </div>
                <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
                    <div className="flex relative min-h-0 w-full flex-1 box-border border-[1.5px] border-[var(--app-border-color)] rounded-2xl overflow-hidden">
                        <SmallLists
                            name="Calificaciones"
                            description="Percepción de los ciudadanos."
                            values={ratingItems}
                            onClick={() => {}}
                            icon={<StarIcon sx={{ color: "#ffffff", fontSize: "26px" }} />}
                        />
                        <div className="flex flex-col absolute shrink-0 right-4 top-4 rounded-xl bg-[rgba(46,111,64,0.1)] p-4  text-right">
                            <p className="font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[rgba(46,111,64,1)]">
                                {ratingSummaryText}
                            </p>
                        </div>
                    </div>
                    <div className="flex relative min-h-0 min-w-0 w-full flex-1 box-border border-[1.5px] border-[var(--app-border-color)] rounded-2xl overflow-hidden">
                        <SmallLists
                            name="Comentarios"
                            description="Opinión de los ciudadanos."
                            values={[]}
                            onClick={() => {}}
                            icon={<CommentIcon sx={{ color: "#ffffff", fontSize: "26px" }} />}
                        />
                        <div className="flex flex-col right-4 absolute shrink-0 top-4 rounded-xl bg-[rgba(111,78,55,0.1)] p-4  text-right">
                            <p className="font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[rgba(111,78,55,1)]">Total: 50</p>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}
