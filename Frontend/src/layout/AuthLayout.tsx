import { Outlet } from "react-router-dom";
import IconButton from '@mui/material/IconButton';
import { HelpIcon, SettingsIcon } from "../utils/Icons";
import { useState } from "react";
import type { MouseEvent } from "react";
import SettingsMenu from "../components/SettingsMenu";
import HelpDialog from "../components/HelpDialog";

export default function MainLayout(){
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const [openHelp, setOpenHelp] = useState(false);
    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
        setAnchorEl(event.currentTarget);
    };
    return (
        // Móvil: Ayuda y Configuración en una fila arriba y el formulario debajo, con scroll.
        // Desde sm: los botones flotan abajo a la izquierda, como antes.
        <div className="flex h-dvh flex-col bg-[var(--app-background-color)] sm:flex-row">
            <div className="flex shrink-0 flex-row justify-end gap-1 p-2 sm:absolute sm:bottom-0 sm:left-0 sm:z-10 sm:flex-col sm:justify-start sm:gap-2 sm:p-4">
                <IconButton aria-label="Ayuda" onClick={() => setOpenHelp(true)} sx={{"&:hover": { backgroundColor: "var(--app-icon-hover-color)",},}}>
                    <HelpIcon sx={{ color:"var(--app-icon-color)", fontSize: "26px" }} />
                </IconButton>
                <div>
                <IconButton aria-label="Configuración" aria-haspopup="dialog" onClick={handleClick} sx={{"&:hover": { backgroundColor: "var(--app-icon-hover-color)",},}}>
                    <SettingsIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }} />
                </IconButton>
                <SettingsMenu anchorEl={anchorEl} setAnchorEl={setAnchorEl} />
                </div>
            </div>
            <HelpDialog open={openHelp} onClose={() => setOpenHelp(false)} />
            <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
                <Outlet />
            </main>
        </div>
    );
}