import { useState } from "react";
import { LineChart } from "@mui/x-charts/LineChart";
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import CustomTabPanel from "./CustomTabPanel";
import type { SyntheticEvent } from "react";

type Report = {
    id: number;
    reason: "OFFENSIVE" | "FALSE_INFORMATION" | "SPAM" | "OTHER";
    details: string;
    status: "pending" | "resolved";
    createdAt: string;
};

const reports: Report[] = [
    {
        id: 1,
        reason: "OFFENSIVE",
        details: "El contenido es ofensivo y viola las normas de la comunidad.",
        status: "pending",
        createdAt: "2023-07-01T10:30:00Z",
    },
    {
        id: 2,
        reason: "FALSE_INFORMATION",
        details: "El contenido contiene información falsa o engañosa.",
        status: "resolved",
        createdAt: "2023-07-02T14:15:00Z",
    },
    {
        id: 3,
        reason: "SPAM",
        details: "El contenido es spam y no aporta valor a la comunidad.",
        status: "pending",
        createdAt: "2023-07-03T09:45:00Z",
    },
    {
        id: 4,
        reason: "OTHER",
        details: "El contenido infringe las normas de la comunidad de alguna otra manera.",
        status: "resolved",
        createdAt: "2023-07-04T16:20:00Z",
    },
    {
        id: 5,
        reason: "OFFENSIVE",
        details: "El contenido es ofensivo y viola las normas de la comunidad.",
        status: "pending",
        createdAt: "2023-07-05T11:10:00Z",
    },
];

function a11yProps(index: number) {
  return {
    id: `simple-tab-${index}`,
    'aria-controls': `simple-tabpanel-${index}`,
  };
}

export default function ModerationDashboard() { 

    const [value, setValue] = useState(0);
    const handleChange = (event: SyntheticEvent, newValue: number) => {
        void event; setValue(newValue);
    };

    const progressByMonth = [2, 15, 5, 2, 3, 5];
    const latestProgress = progressByMonth[progressByMonth.length - 1];

    // overflow-y-auto p-4 [scrollbar-gutter:stable]
    return (
        <section className="flex h-full min-h-0 w-full min-w-0 flex-col gap-4 p-4">
            <header className="ml-4 flex flex-col gap-1">
                <h2 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold text-[var(--app-font-color-primary)]">
                    Moderación de contenido
                </h2>
                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]">
                    Administra los reportes de obras y usuarios en la plataforma, realiza acciones de moderación según sea necesario.
                </p>
            </header>
            <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3">
                <Box sx={{ width: '100%', minHeight: 0, flex: 1, display: 'flex', flexDirection: 'column' }}>
                <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
                    <Tabs value={value} onChange={handleChange} aria-label="basic tabs example">
                    <Tab label="Estadísticas" {...a11yProps(0)} sx={{
                        color: 'var(--app-font-color-primary)',
                        fontFamily: 'Space Mono, monospace',
                        fontSize: 'var(--app-font-size-fourth)',
                    }} />
                    <Tab label="Reportes activos" {...a11yProps(1)} sx={{
                        color: 'var(--app-font-color-primary)',
                        fontFamily: 'Space Mono, monospace',
                        fontSize: 'var(--app-font-size-fourth)',
                    }}/>
                    </Tabs>
                </Box>
                <CustomTabPanel value={value} index={0}>
                <div className="flex flex-row min-w-0 gap-3 sm:flex-col lg:flex-row">
                    <section className="flex min-h-0 flex-[3] flex-col gap-2 rounded-2xl border-[1.5px] border-[var(--app-border-color)] bg-white p-4 shadow-sm">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <h2 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold">Comentarios reportados</h2>
                                <p className="font-space-mono text-[length:var(--app-font-size-fourth)] text-gray-500">Progreso reportado por mes</p>
                            </div>
                            <div className="shrink-0 rounded-xl bg-blue-50 px-3 py-2 text-right">
                                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-blue-700">Último mes: {latestProgress}</p>
                            </div>
                        </div>
                        <LineChart
                            height={330}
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
                            xAxis={[{ data: [1, 2, 3, 5, 8, 10], scaleType: 'linear', label: 'Mes', labelStyle: { fontFamily: 'Space Mono, monospace', fontSize: 'var(--app-font-size-fourth)' } }]}
                            series={[
                                {
                                    data: progressByMonth,
                                    curve: 'natural',
                                    showMark: true,
                                    shape: 'circle',
                                    label: 'Avance reportado',
                                    color: '#2563eb',
        
                                },
                            ]}
                            grid={{ horizontal: true }}
                            yAxis={[{ label: 'N de reportes', min: 0, labelStyle: { fontFamily: 'Space Mono, monospace', fontSize: 'var(--app-font-size-fourth)' } }]}
                        />
                    </section>
                    <div className="flex flex-[1] justify-center flex-col gap-3">
                        {[
                            { label: "Reportes pendientes", value: 0, color: "text-amber-700", background: "bg-amber-50" },
                            { label: "Total de reportes", value: 0, color: "text-green-700", background: "bg-green-50" },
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
                    </div>
                </div>
                </CustomTabPanel>
                <CustomTabPanel value={value} index={1}> 
                <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto [scrollbar-gutter:stable]">
                    {
                        reports.map((report) => (
                            <div key={report.id} className="flex flex-[1] flex-col gap-2 rounded-2xl border-[1.5px] border-[var(--app-border-color)] bg-white p-4 shadow-sm">
                                <h3 className="font-space-mono text-[length:var(--app-font-size-fourth)] font-bold">{report.reason}</h3>
                                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] text-gray-500">{report.details}</p>
                                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] text-gray-500">Estado: {report.status}</p>
                                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] text-gray-500">Fecha de creación: {new Date(report.createdAt).toLocaleDateString()}</p>
                            </div>
                        ))
                    }
                </div>
                </CustomTabPanel>
                </Box>
            </div>
        </section>
    );
}
