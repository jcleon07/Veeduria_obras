import { useState } from "react";
import { PieChart } from "@mui/x-charts/PieChart";
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import CustomTabPanel from "./CustomTabPanel";
import Cards from "./Cards";
import { useNavigate } from "react-router-dom";
import type { SyntheticEvent } from "react";

type Work = {
    id: number;
    name: string;
    location: string;
    submittedBy: string;
    submittedAt: string;
    summary: string;
    status: "completed" | "pending";
};

const Works: Work[] = [
    {
        id: 101,
        name: "Mejoramiento vial del barrio La Esperanza",
        location: "Engativá, Bogotá",
        submittedBy: "Consorcio Vías del Norte",
        submittedAt: "30 nov 2026",
        summary: "Intervención de 1,2 km de vía local y adecuación de andenes.",
        status: "pending",
    },
    {
        id: 102,
        name: "Adecuación del parque Los Pinos",
        location: "Usme, Bogotá",
        submittedBy: "Unión Temporal Espacios 2026",
        submittedAt: "29 nov 2026",
        summary: "Renovación de zonas peatonales, luminarias y mobiliario público.",
        status: "completed",
    },
    {
        id: 103,
        name: "Reparación de la red de alcantarillado",
        location: "Kennedy, Bogotá",
        submittedBy: "Infraestructura Urbana S.A.S.",
        submittedAt: "28 nov 2026",
        summary: "Reposición de tubería y recuperación de la superficie intervenida.",
        status: "pending",
    },
    {
        id: 104,
        name: "Ampliación de la ciclorruta de la Avenida Sur",
        location: "Bosa, Bogotá",
        submittedBy: "Consorcio Movilidad Sostenible",
        submittedAt: "27 nov 2026",
        summary: "Construcción de un nuevo tramo de ciclorruta y señalización.",
        status: "completed",
    },
    {
        id: 105,
        name: "Mantenimiento del centro comunitario",
        location: "Rafael Uribe Uribe, Bogotá",
        submittedBy: "Obras Civiles del Centro S.A.S.",
        submittedAt: "26 nov 2026",
        summary: "Reparaciones locativas, adecuación de baños y mejora de accesibilidad.",
        status: "pending",
    },
    {
        id: 106,
        name: "Renovación de la plaza central",
        location: "Santa Fe, Bogotá",
        submittedBy: "Unión Temporal Plazas 2026",
        submittedAt: "25 nov 2026",
        summary: "Rediseño del espacio público, instalación de mobiliario y áreas verdes.",
        status: "completed",
    },
    {
        id: 107,
        name: "Construcción de la biblioteca pública",
        location: "Suba, Bogotá",
        submittedBy: "Consorcio Bibliotecas 2026",
        submittedAt: "24 nov 2026",
        summary: "Edificación de un nuevo espacio cultural con salas de lectura y talleres.",
        status: "pending",
    },
    {
        id: 108,
        name: "Rehabilitación del puente peatonal",
        location: "Fontibón, Bogotá",
        submittedBy: "Infraestructura Urbana S.A.S.",
        submittedAt: "23 nov 2026",
        summary: "Reparación estructural y mejora de la iluminación y seguridad del puente.",
        status: "completed",
    },
    {
        id: 112,
        name: "Rehabilitación del puente peatonal",
        location: "Fontibón, Bogotá",
        submittedBy: "Infraestructura Urbana S.A.S.",
        submittedAt: "23 nov 2026",
        summary: "Reparación estructural y mejora de la iluminación y seguridad del puente.",
        status: "pending",
    },
    {
        id: 109,
        name: "Ampliación del sistema de transporte público",
        location: "Chapinero, Bogotá",
        submittedBy: "Consorcio Movilidad Urbana",
        submittedAt: "22 nov 2026",
        summary: "Implementación de nuevas rutas y estaciones para mejorar la cobertura del transporte.",
        status: "completed",
    },
    {
        id: 110,
        name: "Rehabilitación del estadio municipal",
        location: "Ciudad Bolívar, Bogotá",
        submittedBy: "Obras Deportivas S.A.S.",
        submittedAt: "21 nov 2026",
        summary: "Renovación de gradas, cancha y áreas de entrenamiento para eventos deportivos.",
        status: "pending",
    }
];

function a11yProps(index: number) {
  return {
    id: `simple-tab-${index}`,
    'aria-controls': `simple-tabpanel-${index}`,
  };
}

export default function WorksDashboard() {
    const localityCounts = new Map<string, { locality: string; pending: number; completed: number}>();
    const totalCount = {pending: 0, total: 0 };
    const chartColors = ["#e36414", "#2563eb", "#16a34a", "#9333ea", "#0891b2", "#db2777", "#ca8a04", "#4f46e5"];

    Works.forEach((work) => {
        const locality = work.location.split(",")[0].trim();
        if (!localityCounts.has(locality)) {
            localityCounts.set(locality, { locality, pending: 0, completed: 0 });
        }
        const counts = localityCounts.get(locality)!;
        if(work.status === "pending") {
            counts.pending += 1;
            totalCount.pending += 1;
            totalCount.total+=1;
        }else{
            counts.completed += 1;
            totalCount.total += 1;
        }
    });

    const pendingData = Array.from(localityCounts.values())
        .sort((a, b) => a.locality.localeCompare(b.locality, "es"))
        .map((counts, index) => ({
            id: counts.locality,
            label: counts.locality,
            value: counts.pending,
            color: chartColors[index % chartColors.length],
        }));

    const completedData = Array.from(localityCounts.values())
        .sort((a, b) => a.locality.localeCompare(b.locality, "es"))
        .map((counts, index) => ({
            id: counts.locality,
            label: counts.locality,
            value: counts.completed,
            color: chartColors[index % chartColors.length],
        }));
    
    const [value, setValue] = useState(0);

    const handleChange = (event: SyntheticEvent, newValue: number) => {
        void event; setValue(newValue);
    };

    const navigate = useNavigate();

    // overflow-y-auto p-4 [scrollbar-gutter:stable]
    return (
        <section className="flex h-full min-h-0 w-full min-w-0 flex-col gap-4 overflow-x-hidden overflow-y-auto p-4 [scrollbar-gutter:stable]">
            <header className="ml-4 flex flex-col gap-1">
                <h2 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold text-[var(--app-font-color-primary)]">
                    Seguimiento de obras
                </h2>
                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]">
                    Revisa solicitudes y monitorea el avance de las obras aprobadas.
                </p>
            </header>
            <div className="grid w-full min-w-0 gap-3">
                <Box sx={{ width: '100%' }}>
                <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
                    <Tabs value={value} onChange={handleChange} aria-label="basic tabs example">
                    <Tab label="Pendientes" {...a11yProps(0)} sx={{
                        color: 'var(--app-font-color-primary)',
                        fontFamily: 'Space Mono, monospace',
                        fontSize: 'var(--app-font-size-fourth)',
                    }} />
                    <Tab label="Terminadas" {...a11yProps(1)} sx={{
                        color: 'var(--app-font-color-primary)',
                        fontFamily: 'Space Mono, monospace',
                        fontSize: 'var(--app-font-size-fourth)',
                    }}/>
                    </Tabs>
                </Box>
                <CustomTabPanel value={value} index={0}>
                <div className="flex flex-row min-w-0 gap-3 sm:flex-col lg:flex-row">
                <section className="flex flex-[3] min-w-0 rounded-xl border border-[var(--app-border-color)] p-3">
                    <div className="flex w-full flex-col items-center gap-4 pt-2">
                        <PieChart
                            series={[
                                {
                                    data: pendingData,
                                    innerRadius: 45,
                                    outerRadius: 125,
                                    paddingAngle: 2,
                                    cornerRadius: 3,
                                    arcLabelMinAngle: 15,
                                },
                            ]}
                            hideLegend
                            width={300}
                            height={330}
                        />
                        <ul className="grid w-full max-w-xl grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                            {pendingData.map((locality) => (
                                <li key={locality.id} className="flex min-w-0 items-center justify-between gap-2">
                                    <span className="flex min-w-0 items-center gap-2">
                                        <span
                                            aria-hidden="true"
                                            className="h-3 w-3 shrink-0 rounded-sm"
                                            style={{ backgroundColor: locality.color }}
                                        />
                                        <span className="truncate font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]">
                                            {locality.label}
                                        </span>
                                    </span>
                                    <span className="shrink-0 font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[var(--app-font-color-primary)]">
                                        {locality.value}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>
                    <div className="flex flex-[1] justify-center flex-col gap-3">
                        {[
                            { label: "Pendientes", value: totalCount.pending, color: "text-amber-700", background: "bg-amber-50" },
                            { label: "Total obras", value: totalCount.total, color: "text-green-700", background: "bg-green-50" },
                        ].map((metric) => (
                            <div
                                key={metric.label}
                                className={`flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--app-border-color)] p-4 ${metric.background}`}
                            >
                                <span className="font-space-mono font-bold text-[length:var(--app-font-size-third)] text-[var(--app-font-color-secondary)]">
                                    {metric.label}
                                </span>
                                <span className={`font-space-mono text-xl font-bold ${metric.color}`}>
                                    {metric.value}
                                </span>
                            </div>
                        ))}
                        <Cards id={200} title="Agregar obras" description="Agrega una nueva obra en la página" onSelect={()=>{}} />
                        <Cards id={201} title="Buscar obras" description="Busca, edita y elimina obras en la página" onSelect={()=>navigate("/works")} />
                    </div>
                </div>
                </CustomTabPanel>
                <CustomTabPanel value={value} index={1}> 
                <div className="flex flex-row min-w-0 gap-3 sm:flex-col lg:flex-row">
                <section className="flex flex-[3] min-w-0 rounded-xl border border-[var(--app-border-color)] p-3">
                    <div className="flex w-full flex-col items-center gap-4 pt-2">
                        <PieChart
                            series={[
                                {
                                    data: completedData,
                                    innerRadius: 45,
                                    outerRadius: 125,
                                    paddingAngle: 2,
                                    cornerRadius: 3,
                                    arcLabelMinAngle: 15,
                                },
                            ]}
                            hideLegend
                            width={300}
                            height={330}
                        />
                        <ul className="grid w-full max-w-xl grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                            {completedData.map((locality) => (
                                <li key={locality.id} className="flex min-w-0 items-center justify-between gap-2">
                                    <span className="flex min-w-0 items-center gap-2">
                                        <span
                                            aria-hidden="true"
                                            className="h-3 w-3 shrink-0 rounded-sm"
                                            style={{ backgroundColor: locality.color }}
                                        />
                                        <span className="truncate font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]">
                                            {locality.label}
                                        </span>
                                    </span>
                                    <span className="shrink-0 font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[var(--app-font-color-primary)]">
                                        {locality.value}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>
                    <div className="flex flex-[1] justify-center flex-col gap-3">
                        {[
                            { label: "Completadas", value: totalCount.pending, color: "text-blue-700", background: "bg-blue-50" },
                            { label: "Total obras", value: totalCount.total, color: "text-green-700", background: "bg-green-50" },
                        ].map((metric) => (
                            <div
                                key={metric.label}
                                className={`flex items-center justify-between gap-3 rounded-xl border border-[var(--app-border-color)] p-4 ${metric.background}`}
                            >
                                <span className="font-space-mono font-bold text-[length:var(--app-font-size-third)] text-[var(--app-font-color-secondary)]">
                                    {metric.label}
                                </span>
                                <span className={`font-space-mono text-xl font-bold ${metric.color}`}>
                                    {metric.value}
                                </span>
                            </div>
                        ))}
                        <Cards id={200} title="Agregar obras" description="Agrega una nueva obra en la página" onSelect={()=>{}} />
                        <Cards id={201} title="Buscar obras" description="Busca, edita y elimina obras de la página" onSelect={()=>navigate("/works")} />
                    </div>
                </div>
                </CustomTabPanel>
                </Box>
            </div>
        </section>
    );
}
