import CardsDashboard from "../components/CardsDashboard";
import {useState} from "react";
import WorksDashboard from "../components/WorksDashboard";
import ModerationDashboard from "../components/ModerationDashboard";
import { Avatar } from "@mui/material";
import imgDashboard from "../assets/dashboard.png";

const cardObras =
    {
        id: 1,
        title: "Seguimiento de Obras",
        numberDashboard: 5,
        subTitle: "Obras",
        subTitle2: "activas",
    }
const cardUsuarios =
    {
        id: 2,
        title: "Moderación de contenido",
        numberDashboard: 10,
        subTitle: "Reportes",
        subTitle2: "activos",
    }


export default function Dashboard() {
    const [selectedCard, setSelectedCard] = useState<number | null>(null);

    return (
        <main className="flex flex-row h-full w-full p-6 box-border">
            <div className="flex flex-[2]">
                <div className="flex min-w-0  flex-col gap-4 overflow-hidden p-4">
                    <div className="flex flex-col gap-2 p-4">
                        <h1 className="font-space-mono text-[length:var(--app-font-size-second)] font-bold text-[var(--app-font-color-primary)]">
                            Panel de control
                        </h1>
                    </div>
                    <CardsDashboard
                        id={cardObras.id}
                        title={cardObras.title}
                        numberDashboard={cardObras.numberDashboard}
                        subtitle={cardObras.subTitle}
                        subtitle2={cardObras.subTitle2}
                        selected={selectedCard === cardObras.id}
                        onSelect={setSelectedCard}
                    />
                    <CardsDashboard
                        id={cardUsuarios.id}
                        title={cardUsuarios.title}
                        numberDashboard={cardUsuarios.numberDashboard}
                        subtitle={cardUsuarios.subTitle}
                        subtitle2={cardUsuarios.subTitle2}
                        selected={selectedCard === cardUsuarios.id}
                        onSelect={setSelectedCard}
                    />
                </div>
            </div>
            <div className="flex flex-[7] flex-col gap-4 overflow-hidden">
                <div className="flex min-w-0 h-full border-[1.5px] border-box border-[var(--app-border-color)] rounded-xl gap-1">
                {selectedCard === null && (
                    <div className="flex flex-col items-center justify-center w-full h-full gap-4">
                        <h2 className="font-space-mono text-[length:var(--app-font-size-first)] font-bold text-[var(--app-font-color-primary)]">
                            Selecciona una opción
                        </h2>
                        <p className="font-space-mono text-[length:var(--app-font-size-fourth)] font-normal text-[var(--app-font-color-secondary)] text-justify">
                            Para ver más detalles, selecciona una de las opciones del panel de control.
                        </p>
                        <Avatar sx={{ width: 140, height: 140, border: '1.5px solid var(--app-border-color)'}}
                        src={imgDashboard} />
                    </div>
                )}
                {selectedCard === 1 && <WorksDashboard />}
                {selectedCard === 2 && <ModerationDashboard />}
                </div>
            </div>
        </main>
    );
}