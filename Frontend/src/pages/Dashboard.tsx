import CardsDashboard from "../components/CardsDashboard";
import {useState} from "react";
import WorksDashboard from "../components/WorksDashboard";
import UsersDashboard from "../components/UsersDashboard";
import { Avatar } from "@mui/material";
import imgDashboard from "../assets/dashboard.png";

const cardObras =
    {
        id: 1,
        title: "Obras",
        numberDashboard: 5,
        description: "Obras pendientes por aprobación.",
    }
const cardUsuarios =
    {
        id: 2,
        title: "Usuarios",
        numberDashboard: 10,
        description: "Reportes activos de usuarios en el sistema.",
    }


export default function Dashboard() {
    const [selectedCard, setSelectedCard] = useState<number | null>(null);

    return (
        <main className="flex flex-row h-full w-full p-6 box-border">
            <div className="flex flex-[1]">
                <div className="flex min-w-0  flex-col gap-4 overflow-hidden p-4">
                    <div className="flex flex-col gap-2 p-4">
                        <h1 className="font-space-mono text-[length:var(--app-font-size-second)] font-bold text-[var(--app-font-color-primary)]">
                            Panel de control
                        </h1>
                    </div>
                    <CardsDashboard id={cardObras.id} title={cardObras.title} numberDashboard={cardObras.numberDashboard} description={cardObras.description} onSelect={()=>setSelectedCard(1)} />
                    <CardsDashboard id={cardUsuarios.id} title={cardUsuarios.title} numberDashboard={cardUsuarios.numberDashboard} description={cardUsuarios.description} onSelect={()=>setSelectedCard(2)} />
                </div>
            </div>
            <div className="flex flex-[3] flex-col gap-4 overflow-hidden">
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
                {selectedCard === 2 && <UsersDashboard />}
                </div>
            </div>
        </main>
    );
}