import { useEffect, useState } from 'react';
import IconButton from '@mui/material/IconButton';
import Drawer from '@mui/material/Drawer';
import Tooltip from '@mui/material/Tooltip';
import useMediaQuery from '@mui/material/useMediaQuery';
import {
    MenuIcon,
    CloseIcon,
    AccountCircleIcon,
    DashboardIcon,
    SettingsIcon,
    HelpIcon,
    LoginIcon,
    HomeIcon,
    LogoutIcon,
} from '../utils/Icons';
import { Link, useNavigate } from 'react-router-dom';
import type { ReactNode, MouseEvent } from 'react';
import logo from '../assets/logo.svg';
import WorkIcon from '../assets/engineer.svg';
import SettingsMenu from './SettingsMenu';
import HelpDialog from './HelpDialog';
import SideBarItem from './SideBarItem';
import { useAuth } from '../hooks/useAuth';
import { roleOf, type AppRole } from '../utils/roles';

// Mismos cortes que Tailwind (sm = 640px, lg = 1024px) para que el JS y las clases coincidan
const MOBILE_QUERY = '(max-width: 639.98px)';
const DESKTOP_QUERY = '(min-width: 1024px)';
const EXPANDED_STORAGE_KEY = 'sidebar-expanded';
const NAV_ID = 'main-navigation';

const iconSx = { color: "var(--app-icon-color)", fontSize: "26px" };

type NavItem = {
    route: string;
    icon: ReactNode;
    name: string;
    roles: AppRole[];
};

const NAV_ITEMS: NavItem[] = [
    { route: '/', icon: <HomeIcon sx={iconSx} />, name: 'Inicio', roles: ["citizen", "guest"] },
    { route: '/', icon: <DashboardIcon sx={iconSx} />, name: 'Dashboard', roles: ["administrator"] }, // su inicio es el panel
    { route: '/profile', icon: <AccountCircleIcon sx={iconSx} />, name: 'Mi cuenta', roles: ["citizen", "administrator"] },
    {
        route: '/works',
        icon: <img src={WorkIcon} alt="" style={{ width: '26px', height: '26px', filter: "var(--app-logo-filter)" }} />,
        name: 'Obras',
        roles: ["citizen", "guest", "administrator"],
    },
];

const readStoredExpanded = () => {
    try {
        return localStorage.getItem(EXPANDED_STORAGE_KEY) === 'true';
    } catch {
        return false;
    }
};

type NavContentProps = {
    expanded: boolean;
    onToggle: () => void;
    toggleLabel: string;
    toggleIcon: ReactNode;
    onNavigate: () => void;                                  // al elegir una ruta (cierra el Drawer o la barra superpuesta)
    onOpenHelp: () => void;
    onOpenSettings: (event: MouseEvent<HTMLElement>) => void;
    settingsOpen: boolean;
};

// Contenido de la barra: el mismo en móvil (dentro del Drawer), tablet y escritorio
function NavContent({ expanded, onToggle, toggleLabel, toggleIcon, onNavigate, onOpenHelp, onOpenSettings, settingsOpen }: NavContentProps) {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const role = roleOf(user);
    const isLogged = role !== "guest";

    const handleLogout = async () => {
        try {
            await logout();
        } catch (error) {
            console.error("Error al cerrar sesión:", error);
        } finally {
            onNavigate();
            navigate('/login');
        }
    };

    const align = expanded ? 'items-stretch' : 'items-center';

    return (
        <div className="flex h-full flex-col">
            <Link
            to="/"
            onClick={onNavigate}
            aria-label="DistriMaps, ir al inicio"
            className="flex items-center gap-2 rounded-xl p-2 focus-visible:outline-2 focus-visible:outline-[var(--app-link-color)]"
            >
                <img className="h-16 w-16 shrink-0" src={logo} alt="" style={{ filter: "var(--app-logo-filter)" }} />
                {expanded && (
                    <span className="truncate font-space-mono text-[length:var(--app-font-size-third)] font-bold text-[var(--app-font-color-primary)]">
                        DistriMaps
                    </span>
                )}
            </Link>
            <ul className={`flex flex-col ${align} gap-2 p-2`}>
                <li className={expanded ? 'pl-1' : ''}>
                    <Tooltip title={toggleLabel} placement="right">
                        <IconButton
                        onClick={onToggle}
                        aria-label={toggleLabel}
                        aria-expanded={expanded}
                        aria-controls={NAV_ID}
                        sx={{ "&:hover": { backgroundColor: "var(--app-icon-hover-color)" } }}
                        >
                            {toggleIcon}
                        </IconButton>
                    </Tooltip>
                </li>
                {NAV_ITEMS.filter((item) => item.roles.includes(role)).map((item) => (
                    <li key={item.name}>
                        <SideBarItem icon={item.icon} label={item.name} expanded={expanded} to={item.route} onClick={onNavigate} />
                    </li>
                ))}
            </ul>
            <div className="flex-grow" />
            <ul className={`flex flex-col ${align} gap-2 p-2`}>
                <li>
                    <SideBarItem
                    icon={isLogged ? <LogoutIcon sx={iconSx} /> : <LoginIcon sx={iconSx} />}
                    label={isLogged ? "Cerrar sesión" : "Iniciar sesión"}
                    expanded={expanded}
                    onClick={isLogged ? handleLogout : () => { onNavigate(); navigate('/login'); }}
                    />
                </li>
                <li>
                    <SideBarItem icon={<HelpIcon sx={iconSx} />} label="Ayuda" expanded={expanded} onClick={onOpenHelp} />
                </li>
                <li>
                    <SideBarItem
                    icon={<SettingsIcon sx={iconSx} />}
                    label="Configuración"
                    expanded={expanded}
                    onClick={onOpenSettings}
                    ariaProps={{ 'aria-haspopup': 'dialog', 'aria-expanded': settingsOpen }}
                    />
                </li>
            </ul>
        </div>
    );
}

// Barra lateral responsive:
// - Móvil (< 640px): barra superior con ☰ que abre un Drawer encima del contenido.
// - Tablet (640–1023px): solo iconos; al expandirla se superpone al contenido sin empujarlo.
// - Escritorio (≥ 1024px): expandible empujando el contenido; recuerda si quedó abierta.
export default function SideBarNav() {
    const isMobile = useMediaQuery(MOBILE_QUERY);
    const isDesktop = useMediaQuery(DESKTOP_QUERY);
    const isTablet = !isMobile && !isDesktop;

    const [drawerOpen, setDrawerOpen] = useState(false);
    const [desktopExpanded, setDesktopExpanded] = useState(readStoredExpanded);
    const [tabletExpanded, setTabletExpanded] = useState(false);
    const [settingsAnchor, setSettingsAnchor] = useState<null | HTMLElement>(null);
    const [openHelp, setOpenHelp] = useState(false);

    useEffect(() => {
        try {
            localStorage.setItem(EXPANDED_STORAGE_KEY, String(desktopExpanded));
        } catch {
            // sin localStorage: solo no se recuerda
        }
    }, [desktopExpanded]);

    // En tablet la barra superpuesta se cierra con Escape (al hacer clic fuera la cierra el fondo de abajo)
    useEffect(() => {
        if (!isTablet || !tabletExpanded) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setTabletExpanded(false);
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isTablet, tabletExpanded]);

    const shared = {
        onOpenHelp: () => setOpenHelp(true),
        onOpenSettings: (event: MouseEvent<HTMLElement>) => setSettingsAnchor(event.currentTarget),
        settingsOpen: settingsAnchor !== null,
    };

    // Fuera del Drawer para que cerrarlo no desmonte la ayuda ni el menú
    const dialogs = (
        <>
            <SettingsMenu anchorEl={settingsAnchor} setAnchorEl={setSettingsAnchor} />
            <HelpDialog open={openHelp} onClose={() => setOpenHelp(false)} />
        </>
    );

    if (isMobile) {
        return (
            <>
                <header className="flex h-14 shrink-0 items-center gap-2 border-b border-[var(--app-divider-color)] bg-[var(--app-background-color)] px-2">
                    <IconButton
                    onClick={() => setDrawerOpen(true)}
                    aria-label="Abrir menú"
                    aria-expanded={drawerOpen}
                    aria-controls={NAV_ID}
                    sx={{ "&:hover": { backgroundColor: "var(--app-icon-hover-color)" } }}
                    >
                        <MenuIcon sx={iconSx} />
                    </IconButton>
                    <Link to="/" aria-label="DistriMaps, ir al inicio" className="flex items-center gap-2">
                        <img className="h-10 w-10" src={logo} alt="" style={{ filter: "var(--app-logo-filter)" }} />
                        <span className="font-space-mono text-[length:var(--app-font-size-third)] font-bold text-[var(--app-font-color-primary)]">
                            DistriMaps
                        </span>
                    </Link>
                </header>
                <Drawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                slotProps={{ paper: { sx: { width: 240, backgroundColor: 'var(--app-background-color)', color: 'var(--app-font-color-primary)' } } }}
                >
                    <nav id={NAV_ID} aria-label="Navegación principal" className="h-dvh">
                        <NavContent
                        expanded
                        onToggle={() => setDrawerOpen(false)}
                        toggleLabel="Cerrar menú"
                        toggleIcon={<CloseIcon sx={iconSx} />}
                        onNavigate={() => setDrawerOpen(false)}
                        {...shared}
                        />
                    </nav>
                </Drawer>
                {dialogs}
            </>
        );
    }

    const expanded = isDesktop ? desktopExpanded : tabletExpanded;
    const toggle = () => (isDesktop ? setDesktopExpanded((value) => !value) : setTabletExpanded((value) => !value));
    const overlay = isTablet && tabletExpanded; // en tablet, expandida va encima del contenido

    return (
        // El contenedor reserva el ancho de la barra de iconos; en tablet la barra expandida sale de él sin empujar nada
        <div className={`relative h-dvh shrink-0 transition-[width] duration-200 ${isDesktop && expanded ? 'w-50' : 'w-20'}`}>
            {overlay && (
                <div aria-hidden="true" className="fixed inset-0 z-30" onClick={() => setTabletExpanded(false)} />
            )}
            <nav
            id={NAV_ID}
            aria-label="Navegación principal"
            className={`absolute inset-y-0 left-0 z-40 overflow-x-hidden overflow-y-auto bg-[var(--app-background-color)] transition-[width] duration-200
                ${expanded ? 'w-50' : 'w-20'}
                ${overlay ? 'shadow-xl border-r border-[var(--app-divider-color)]' : ''}`}
            >
                <NavContent
                expanded={expanded}
                onToggle={toggle}
                toggleLabel={expanded ? "Contraer menú" : "Expandir menú"}
                toggleIcon={<MenuIcon sx={iconSx} />}
                onNavigate={() => setTabletExpanded(false)}
                {...shared}
                />
            </nav>
            {dialogs}
        </div>
    );
}
