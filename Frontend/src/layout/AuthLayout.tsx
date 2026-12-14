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
        <div className="flex h-screen bg-[var(--app-background-color)]">
            <div className="flex flex-col absolute bottom-0 left-1 left-0 p-4 gap-2">
                <IconButton onClick={() => setOpenHelp(true)} sx={{"&:hover": { backgroundColor: "var(--app-icon-hover-color)",},}}>
                    <HelpIcon sx={{ color:"var(--app-icon-color)", fontSize: "26px" }} />
                </IconButton>
                <div>
                <IconButton onClick={handleClick} sx={{"&:hover": { backgroundColor: "var(--app-icon-hover-color)",},}}>
                    <SettingsIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }} />
                </IconButton>
                <SettingsMenu anchorEl={anchorEl} setAnchorEl={setAnchorEl} />
                </div>
            </div>
            <HelpDialog open={openHelp} onClose={() => setOpenHelp(false)} />
            <main className="min-w-0 flex-1">
                <Outlet />
            </main>
        </div>
    );
}