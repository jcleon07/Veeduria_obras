import SmallLists from "../components/SmallLists";
import { StarIcon, CommentIcon, ArrowBackIosIcon, MoreVertIcon } from "../utils/Icons";
import { LineChart } from "@mui/x-charts/LineChart";
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import obraImage from '../assets/obras.jpg';
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import RatingDialog from "../components/RatingDialog";
import CommentDialog from "../components/CommentDialog";
import type { MouseEvent } from "react";
import WorkOptionsMenu from "../components/WorkOptionsMenu";

export default function SingleWork() {
    const navigate = useNavigate();
    const progressByMonth = [2, 5.5, 12.5, 28.5, 31.5, 55];
    const latestProgress = progressByMonth[progressByMonth.length - 1];
    const [openRatingDialog, setOpenRatingDialog] = useState(false);
    const [openCommentDialog, setOpenCommentDialog] = useState(false);
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
        setAnchorEl(event.currentTarget);
    };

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
                        <h2 className="font-space-mono text-[length:var(--app-font-size-second)] text-[var(--app-font-color-primary)] font-bold">Adecuación Avenida Cra 68 para Transmilenio Grupo 4</h2>
                        <p className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)]">Descripción primaria de la obra</p>
                        <p className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)]">Descripción secundaria de la obra</p>
                    </div>
                </div>
                <div className="flex flex-[2] flex-col items-end gap-4 px-2">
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
                <WorkOptionsMenu anchorEl={anchorEl} setAnchorEl={setAnchorEl} setOpenRatingDialog={setOpenRatingDialog} setOpenCommentDialog={setOpenCommentDialog} />
                <RatingDialog open={openRatingDialog} onClose={() => setOpenRatingDialog(false)} />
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
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">Localidad de la obra</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Última actualización</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">26/11/2026</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Fecha de inicio</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">26/11/2026</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Fecha de entrega</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">26/11/2026</dd>
                                </div>
                            </dl>
                        </section>
                        <section className="flex flex-col gap-3 border-t border-gray-200 pt-3">
                            <h2 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold">Información contractual</h2>
                            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Entidad encargada</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">IDU</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Presupuesto</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">$1.000.000.000</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Constructora</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">DMG</dd>
                                </div>
                                <div>
                                    <dt className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-tertiary)]">Vigencia del contrato</dt>
                                    <dd className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] font-medium">Hasta el 30/01/2027</dd>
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
                            xAxis={[{ data: [1, 2, 3, 5, 8, 10], scaleType: 'linear', label: 'Mes del proyecto', labelStyle: { fontFamily: 'Space Mono, monospace', fontSize: 'var(--app-font-size-fourth)' } }]}
                            series={[
                                {
                                    data: progressByMonth,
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
                            description="La satisfacción de los ciudadanos sobre esta obra."
                            values={[0, 1, 2, 3, 4, 5, 6]}
                            onClick={() => {}}
                            icon={<StarIcon sx={{ color: "#ffffff", fontSize: "26px" }} />}
                        />
                        <div className="flex flex-col absolute shrink-0 right-4 top-4 rounded-xl bg-[rgba(46,111,64,0.1)] p-4  text-right">
                            <p className="font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[rgba(46,111,64,1)]">Promedio: 3.5</p>
                        </div>
                    </div>
                    <div className="flex relative min-h-0 min-w-0 w-full flex-1 box-border border-[1.5px] border-[var(--app-border-color)] rounded-2xl overflow-hidden">
                        <SmallLists
                            name="Comentarios"
                            description="La opinión de los ciudadanos sobre esta obra."
                            values={[0, 1, 2, 3, 4, 5, 6]}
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
