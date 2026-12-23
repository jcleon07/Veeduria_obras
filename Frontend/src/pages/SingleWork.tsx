import { useState, useEffect, type MouseEvent } from "react";
import { useNavigate, useParams} from "react-router-dom";
import { isAxiosError } from "axios";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import Snackbar from "@mui/material/Snackbar";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { LineChart } from "@mui/x-charts/LineChart";

import CommentDialog from "../components/CommentDialog";
import DeleteSiteDialog from "../components/DeleteSiteDialog";
import ConfirmDialog from "../components/ConfirmDialog";
import ReportDialog from "../components/ReportDialog";
import RatingDialog from "../components/RatingDialog";
import SmallLists from "../components/SmallLists";
import WorkOptionsMenu from "../components/WorkOptionsMenu";
import ProgressDialog from "../components/ProgressDialog";
import SiteRecordsSections from "../components/SiteRecordsSections";

import { StarIcon, CommentIcon, ArrowBackIosIcon, MoreVertIcon, DeleteIcon, FlagIcon, AddIcon } from "../utils/Icons";
import obraImage from "../assets/obras.jpg";

import type { SingleSite, ProgressRecord, SiteRating, SiteAverage, SiteComment } from "../types/api.types";
import { getSingleSite, geSiteProgress, deleteSites } from "../services/sitesServices";
import { STATUS_LABELS } from "../utils/labels";
import { getSiteRatings, getSitesAverage, getSiteComments, getSubscriptionStatus, subscribeToSite, unsubscribeFromSite, deleteComment } from "../services/participationServices";
import { useAuth } from "../hooks/useAuth";
import { downloadSitePetition, downloadSiteSheet, type DownloadedFile } from "../services/documentsServices";
import { blobErrorMessage, saveBlob } from "../utils/download";
import { useCssVariables } from "../hooks/useCssVariables";
import { formatDate } from "../utils/dates";
import { formatCurrency } from "../utils/currency";
import { usePageTitle } from "../hooks/usePageTitle";

const PROGRESS_COLOR_VARS = ["--app-accent-blue"];

export default function SingleWork() {
    const { id } = useParams();
    const siteId = Number(id);
    const navigate = useNavigate();
    const { user } = useAuth();
    // Favoritos = suscripción a la obra (solo ciudadanos). null mientras no se sabe.
    const isCitizen = user?.role === "citizen";
    const isAdmin = user?.role === "administrator";
    const [progressColor] = useCssVariables(PROGRESS_COLOR_VARS); // el color cambia con el tema
    const [isSubscribed, setIsSubscribed] = useState<boolean | null>(null);
    const [savingFavorite, setSavingFavorite] = useState(false);
    // Mensaje corto abajo de la pantalla (favoritos, descargas)
    const [notice, setNotice] = useState<string | null>(null);
    const [downloading, setDownloading] = useState(false);
    // Acciones sobre un comentario: reportar (ciudadano, ajeno) y eliminar (autor o administrador)
    const [reportingCommentId, setReportingCommentId] = useState<number | null>(null);
    const [commentToDelete, setCommentToDelete] = useState<number | null>(null);
    const [deletingComment, setDeletingComment] = useState(false);
    const [deleteCommentError, setDeleteCommentError] = useState<string | null>(null);
    const [openRatingDialog, setOpenRatingDialog] = useState(false);
    const [openCommentDialog, setOpenCommentDialog] = useState(false);
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
        setAnchorEl(event.currentTarget);
    };
    const [obraDetails, setObraDetails] = useState<SingleSite | null>(null);
    usePageTitle(obraDetails?.name ?? "Obra"); // antes de los return tempranos (reglas de los hooks)
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [progress, setProgress] = useState<ProgressRecord[]>([]);
    const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
    // Administrador: registrar avance y recargar la obra después de cualquier cambio (avance, hitos, cierres, imágenes)
    const [openProgressDialog, setOpenProgressDialog] = useState(false);
    const [siteVersion, setSiteVersion] = useState(0);
    const reloadSite = () => setSiteVersion((version) => version + 1);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [ratings, setRatings] = useState<SiteRating[]>([]);
    // Promedio y total del backend (GET rating/). null mientras carga o si falló.
    const [ratingSummary, setRatingSummary] = useState<SiteAverage | null>(null);
    // Cambia después de calificar para volver a pedir el promedio
    const [ratingSummaryVersion, setRatingSummaryVersion] = useState(0);
    // Comentarios paginados (20 por página). commentsCount es el total del backend; null si falló la carga.
    const [comments, setComments] = useState<SiteComment[]>([]);
    const [commentsCount, setCommentsCount] = useState<number | null>(null);
    const [commentsNextPage, setCommentsNextPage] = useState<number | null>(null);
    const [loadingMoreComments, setLoadingMoreComments] = useState(false);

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
    }, [siteId, siteVersion]);

    useEffect(() => {
        let ignore = false;
        geSiteProgress(siteId)
            .then((data) => { if (!ignore) setProgress(data); })
            .catch((error) => console.error("Error fetching progress data:", error));
        return () => { ignore = true; };
    }, [siteId, siteVersion]);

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

    // Primera página de comentarios
    useEffect(() => {
        let ignore = false;
        getSiteComments(siteId, 1)
            .then((data) => {
                if (!ignore) {
                    setComments(data.results);
                    setCommentsCount(data.count);
                    setCommentsNextPage(data.next ? 2 : null);
                }
            })
            .catch((error) => {
                if (!ignore) {
                    console.error("Error fetching comments:", error);
                    setComments([]); // no dejar los comentarios de otra obra
                    setCommentsCount(null);
                    setCommentsNextPage(null);
                }
            });
        return () => { ignore = true; };
    }, [siteId]);

    const loadMoreComments = async () => {
        if (commentsNextPage === null || loadingMoreComments) return;
        setLoadingMoreComments(true);
        try {
            const data = await getSiteComments(siteId, commentsNextPage);
            // Si se publicó un comentario, las páginas se corren uno: se evita repetirlos por id
            setComments((prev) => {
                const shown = new Set(prev.map((comment) => comment.id));
                return [...prev, ...data.results.filter((comment) => !shown.has(comment.id))];
            });
            setCommentsCount(data.count);
            setCommentsNextPage(data.next ? commentsNextPage + 1 : null);
        } catch (error) {
            console.error("Error fetching more comments:", error);
        } finally {
            setLoadingMoreComments(false);
        }
    };

    useEffect(() => {
        if (!isCitizen) return; // a visitantes y administradores el backend responde 403
        let ignore = false;
        getSubscriptionStatus(siteId)
            .then((subscribed) => { if (!ignore) setIsSubscribed(subscribed); })
            .catch((error) => {
                if (!ignore) {
                    console.error("Error fetching subscription status:", error);
                    setIsSubscribed(null);
                }
            });
        return () => { ignore = true; };
    }, [siteId, isCitizen]);

    const toggleFavorite = async () => {
        if (savingFavorite) return;
        setSavingFavorite(true);
        try {
            if (isSubscribed) {
                await unsubscribeFromSite(siteId);
                setIsSubscribed(false);
                setNotice("Quitaste la obra de favoritos.");
            } else {
                await subscribeToSite(siteId);
                setIsSubscribed(true);
                setNotice("Agregaste la obra a favoritos. Te avisaremos por correo cuando cambie su avance o su fecha estimada de entrega.");
            }
        } catch (error) {
            const status = isAxiosError(error) ? error.response?.status : undefined;
            setNotice(
                status === 401 || status === 403 ? "Solo los ciudadanos con sesión iniciada pueden seguir obras."
                : status === 404 ? "La obra ya no existe."
                : "No se pudo actualizar favoritos. Intenta de nuevo."
            );
        } finally {
            setSavingFavorite(false);
        }
    };

    // Descarga un PDF del backend (ficha o derecho de petición) y avisa si falla
    const downloadPdf = async (fetchFile: (id: number) => Promise<DownloadedFile>, failMessage: string) => {
        if (downloading) return;
        setDownloading(true);
        setNotice("Generando el PDF...");
        try {
            const { blob, filename } = await fetchFile(siteId);
            saveBlob(blob, filename);
            setNotice(null);
        } catch (error) {
            const status = isAxiosError(error) ? error.response?.status : undefined;
            setNotice(
                status === 401 || status === 403 ? "Solo los ciudadanos con sesión iniciada pueden descargar documentos."
                : status === 404 ? "La obra ya no existe."
                : (await blobErrorMessage(error)) ?? failMessage // 400: p. ej. la entidad no tiene correo de peticiones
            );
        } finally {
            setDownloading(false);
        }
    };

    const handleDeleteComment = async () => {
        if (commentToDelete === null || deletingComment) return;
        setDeletingComment(true);
        setDeleteCommentError(null);
        try {
            await deleteComment(commentToDelete);
            setComments((prev) => prev.filter((comment) => comment.id !== commentToDelete));
            setCommentsCount((count) => (count === null ? count : Math.max(0, count - 1)));
            setCommentToDelete(null);
            setNotice("Comentario eliminado.");
        } catch (error) {
            const status = isAxiosError(error) ? error.response?.status : undefined;
            if (status === 404) {
                // Ya no existe (p. ej. lo borró un administrador): se quita de la lista igual
                setComments((prev) => prev.filter((comment) => comment.id !== commentToDelete));
                setCommentToDelete(null);
                setNotice("El comentario ya había sido eliminado.");
            } else {
                setDeleteCommentError(
                    status === 401 || status === 403 ? "Solo puedes eliminar tus propios comentarios."
                    : "No se pudo eliminar el comentario. Intenta de nuevo."
                );
            }
        } finally {
            setDeletingComment(false);
        }
    };

    // Botones de cada comentario: is_mine (o administrador) → Eliminar; ciudadano y ajeno → Reportar
    const renderCommentActions = (commentId: number) => {
        const comment = comments.find((item) => item.id === commentId);
        if (!comment) return null;
        const canDelete = comment.is_mine || isAdmin;
        const canReport = isCitizen && !comment.is_mine;
        return (
            <>
                {canReport && (
                    <Tooltip title="Reportar comentario">
                        <IconButton aria-label="Reportar comentario" onClick={() => setReportingCommentId(commentId)}>
                            <FlagIcon sx={{ color: "var(--app-icon-color)", fontSize: "20px" }} />
                        </IconButton>
                    </Tooltip>
                )}
                {canDelete && (
                    <Tooltip title="Eliminar comentario">
                        <IconButton aria-label="Eliminar comentario" onClick={() => { setDeleteCommentError(null); setCommentToDelete(commentId); }}>
                            <DeleteIcon sx={{ color: "var(--app-input-rejected-color)", fontSize: "20px" }} />
                        </IconButton>
                    </Tooltip>
                )}
            </>
        );
    };

    const progressDates = progress.map((record) => new Date(record.recorded_at));
    const progressValues = progress.map((record) => record.physical_progress);
    // El historial viene del más antiguo al más reciente: el último es el registro vigente
    const latestRecord = progress.length > 0 ? progress[progress.length - 1] : null;
    const ratingSummaryText =
        ratingSummary === null ? "Promedio: —"
        : ratingSummary.average === null ? "Sin calificaciones"
        : `Promedio: ${ratingSummary.average.toFixed(1)} (${ratingSummary.count})`;
    const commentItems = comments.map((comment) => ({
        id: comment.id,
        name: `${comment.author_name} · ${formatDate(comment.published_at)}`,
        description: comment.text,
    }));
    const ratingItems = ratings.map((rating) => ({
        id: rating.id,
        name: `${rating.score} / 5`,
        description: formatDate(rating.created_at),
    }));
    if (loading) return <p role="status" className="m-auto font-space-mono">Cargando obra...</p>;
    if (notFound || !obraDetails) return <p className="m-auto font-space-mono">No se encontró la obra.</p>;

    return (
        // Móvil y tablet: Atrás/Opciones, encabezado, detalles, avance, calificaciones y comentarios, uno debajo de otro,
        // y la página hace scroll. Escritorio (lg): el diseño de dos columnas que ocupa toda la pantalla.
        <div className="flex h-full min-h-0 w-full flex-col gap-4 overflow-y-auto p-3 sm:p-6 lg:overflow-hidden">
            <div className="flex shrink-0 flex-col-reverse gap-3 sm:flex-row lg:min-h-0 lg:flex-[2] lg:shrink">
                <div className="flex min-h-0 min-w-0 flex-[6] box-border border-[1.5px] border-[var(--app-border-color)] rounded-2xl p-3 sm:p-4 items-center">
                    <Avatar
                    alt="" // ilustración genérica, igual para todas las obras: decorativa
                    src={obraImage}
                    sx={{ width: { xs: 72, sm: 110 }, height: { xs: 72, sm: 110 }, flexShrink: 0, border: '1.5px solid var(--app-border-color)' }}
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-2 pl-3 sm:pl-4">
                        <h1 className="break-words font-space-mono text-[length:var(--app-font-size-second)] text-[var(--app-font-color-primary)] font-bold">{obraDetails.name}</h1>
                        <p className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)]">{obraDetails.description}</p>
                        <p className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)]">{STATUS_LABELS[obraDetails.status]}</p>
                    </div>
                </div>
                <div className="flex flex-row items-start justify-between gap-4 sm:flex-[2] sm:justify-end sm:p-2">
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
                onEdit={() => navigate(`/works/${siteId}/edit`)}
                onDelete={() => { setDeleteError(null); setOpenDeleteDialog(true); }}
                onFavorite={toggleFavorite}
                onExport={() => downloadPdf(downloadSiteSheet, "No se pudo descargar la ficha de la obra. Intenta de nuevo.")}
                onPetition={() => downloadPdf(downloadSitePetition, "No se pudo generar el derecho de petición. Intenta de nuevo.")}
                isFavorite={isSubscribed === true} />
                <Snackbar
                open={notice !== null}
                autoHideDuration={4000}
                onClose={() => setNotice(null)}
                message={notice}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
                />
                <DeleteSiteDialog
                open={openDeleteDialog}
                siteName={obraDetails.name}
                deleting={deleting}
                error={deleteError}
                onConfirm={handleDelete}
                onClose={() => setOpenDeleteDialog(false)}
                />
                {isAdmin && (
                    <ProgressDialog
                    open={openProgressDialog}
                    siteId={siteId}
                    currentProgress={obraDetails.physical_progress ?? null}
                    currentEstimatedEndDate={obraDetails.estimated_end_date}
                    startDate={obraDetails.start_date}
                    onClose={() => setOpenProgressDialog(false)}
                    onRegistered={(record) => {
                        setNotice(record.physical_progress >= 100
                            ? "Avance registrado. La obra llegó al 100 % y quedó finalizada."
                            : "Avance registrado.");
                        reloadSite(); // el estado, la fecha de entrega y la última actualización también cambian
                    }}
                    />
                )}
                <RatingDialog
                open={openRatingDialog}
                siteId={siteId}
                onClose={() => setOpenRatingDialog(false)}
                onRated={(created) => {
                    setRatings((prev) => [created, ...prev]); // la más reciente primero, como el backend
                    setRatingSummaryVersion((version) => version + 1); // volver a pedir el promedio
                }}
                />
                <ReportDialog
                commentId={reportingCommentId}
                onClose={() => setReportingCommentId(null)}
                onReported={() => setNotice("Reporte enviado. Un administrador lo revisará.")}
                />
                <ConfirmDialog
                open={commentToDelete !== null}
                title="¿Eliminar comentario?"
                message="El comentario y sus reportes se borrarán. Esta acción no se puede deshacer."
                confirmLabel="Eliminar"
                busy={deletingComment}
                error={deleteCommentError}
                onConfirm={handleDeleteComment}
                onClose={() => setCommentToDelete(null)}
                />
                <CommentDialog
                open={openCommentDialog}
                siteId={siteId}
                onClose={() => setOpenCommentDialog(false)}
                onCommented={(created) => {
                    setComments((prev) => [created, ...prev]); // el más reciente primero, como el backend
                    setCommentsCount((count) => (count ?? 0) + 1);
                }}
                />
                </div>
            </div>
            <div className="flex min-w-0 shrink-0 flex-col gap-4 lg:min-h-0 lg:flex-[7] lg:shrink lg:flex-row">
                <div className="flex min-w-0 flex-col gap-4 lg:min-h-0 lg:flex-1">
                    <div className="flex flex-col gap-4 rounded-2xl border-[1.5px] border-[var(--app-border-color)] p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                        <section className="flex flex-col gap-3">
                            <h2 className="font-space-mono text-[length:var(--app-font-size-third)] text-[var(--app-font-color-primary)] font-bold">Ubicación y cronograma</h2>
                            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Localidad</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{obraDetails.locality.name}</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Última actualización</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{formatDate(obraDetails.last_data_update)}</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Fecha de inicio</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{formatDate(obraDetails.start_date, "Sin definir")}</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Fecha de entrega</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{formatDate(obraDetails.estimated_end_date, "Sin definir")}</dd>
                                </div>
                            </dl>
                        </section>
                        <section className="flex flex-col gap-3 border-t border-[var(--app-divider-color)] pt-3">
                            <h2 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold">Información contractual</h2>
                            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Entidad encargada</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{obraDetails.responsible_entity.name}</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Presupuesto</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{formatCurrency(obraDetails.budget, "Sin definir")}</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Constructora</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{obraDetails.contractor?.name ?? "Sin definir"}</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Vigencia del contrato</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">{formatDate(obraDetails.contractual_end_date, "Sin definir")}</dd>
                                </div>
                            </dl>
                        </section>
                        <SiteRecordsSections site={obraDetails} isAdmin={isAdmin} onChanged={reloadSite} onNotice={setNotice} />
                    </div>
                    <section className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-[var(--app-border-color)] bg-[var(--app-background-color)] p-4 shadow-sm lg:min-h-0 lg:flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold">Avance de la obra</h2>
                                <p className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-tertiary)]">Progreso reportado por mes</p>
                            </div>
                            {/* Solo administrador, y solo si la obra admite avance (planeada o en progreso) */}
                            {isAdmin && (obraDetails.status === "PLANNED" || obraDetails.status === "IN_PROGRESS") && (
                                <Button
                                onClick={() => setOpenProgressDialog(true)}
                                startIcon={<AddIcon sx={{ fontSize: "18px" }} />}
                                sx={{ color: "var(--app-link-color)", fontFamily: '"Space Mono", monospace', textTransform: "none" }}
                                >
                                    Registrar avance
                                </Button>
                            )}
                            <div className="shrink-0 rounded-xl border border-[var(--app-accent-blue-soft)] bg-[var(--app-accent-blue-soft)] px-3 py-2 text-right">
                                {latestRecord ? (
                                    <>
                                        <p className="font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[var(--app-accent-blue)]">Último registro: {latestRecord.physical_progress}%</p>
                                        <p className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-accent-blue)]">{formatDate(latestRecord.recorded_at)}</p>
                                    </>
                                ) : (
                                    <p className="font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[var(--app-accent-blue)]">Sin registros de avance</p>
                                )}
                            </div>
                        </div>
                        {/* La gráfica es solo visual; la tabla oculta da los mismos datos al lector de pantalla (WCAG 1.1.1) */}
                        <div aria-hidden="true">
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
                                    color: progressColor,
        
                                },
                            ]}
                            grid={{ horizontal: true }}
                            yAxis={[{ label: 'Avance (%)', min: 0, max: 100, labelStyle: { fontFamily: 'Space Mono, monospace', fontSize: 'var(--app-font-size-fourth)' } }]}
                        />
                        </div>
                        {/* sr-only va en un div: en Firefox el <caption> de una tabla sr-only no se recorta y se ve encima del título */}
                        <div className="sr-only">
                            <table>
                                <caption>Avance de la obra por fecha de registro</caption>
                                <thead><tr><th scope="col">Fecha</th><th scope="col">Avance</th></tr></thead>
                                <tbody>
                                    {progress.length === 0 ? (
                                        <tr><td colSpan={2}>Sin registros de avance</td></tr>
                                    ) : progress.map((record) => (
                                        <tr key={record.id}><td>{formatDate(record.recorded_at)}</td><td>{record.physical_progress}%</td></tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
                <div className="flex min-w-0 flex-col gap-4 lg:min-h-0 lg:flex-1">
                    <div className="flex relative h-[24rem] w-full box-border lg:h-auto lg:min-h-0 lg:flex-1 border-[1.5px] border-[var(--app-border-color)] rounded-2xl overflow-hidden">
                        <SmallLists
                            name="Calificaciones"
                            description="Percepción de los ciudadanos."
                            values={ratingItems}
                            emptyMessage="Aún no hay calificaciones."
                            icon={<StarIcon sx={{ color: "var(--app-background-color)", fontSize: "26px" }} />}
                        />
                        <div className="flex flex-col absolute shrink-0 right-3 top-3 sm:right-4 sm:top-4 rounded-xl border border-[var(--app-accent-green-soft)] bg-[var(--app-accent-green-soft)] p-2 sm:p-4 text-right">
                            <p className="font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[var(--app-accent-green)]">
                                {ratingSummaryText}
                            </p>
                        </div>
                    </div>
                    <div className="flex relative h-[24rem] min-w-0 w-full box-border lg:h-auto lg:min-h-0 lg:flex-1 border-[1.5px] border-[var(--app-border-color)] rounded-2xl overflow-hidden">
                        <SmallLists
                            name="Comentarios"
                            description="Opinión de los ciudadanos."
                            values={commentItems}
                            emptyMessage="Aún no hay comentarios."
                            renderActions={renderCommentActions}
                            footer={commentsNextPage !== null && (
                                <div className="flex justify-center pb-3">
                                    <Button
                                    onClick={loadMoreComments}
                                    disabled={loadingMoreComments}
                                    sx={{ color: "var(--app-link-color)", fontFamily: '"Space Mono", monospace', textTransform: "none" }}
                                    >
                                        {loadingMoreComments ? "Cargando..." : "Ver más comentarios"}
                                    </Button>
                                </div>
                            )}
                            icon={<CommentIcon sx={{ color: "var(--app-background-color)", fontSize: "26px" }} />}
                        />
                        <div className="flex flex-col absolute shrink-0 right-3 top-3 sm:right-4 sm:top-4 rounded-xl border border-[var(--app-accent-brown-soft)] bg-[var(--app-accent-brown-soft)] p-2 sm:p-4 text-right">
                            <p className="font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[var(--app-accent-brown)]">
                                Total: {commentsCount ?? "—"}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
