import { useState } from 'react';
import IconButton from '@mui/material/IconButton';
import Button from '@mui/material/Button';
import { MenuIcon,
    AccountCircleIcon,
    DashboardIcon,
    NotificationsIcon,
    SettingsIcon,
    HelpIcon,
    LoginIcon,  
    HomeIcon,
    LogoutIcon} from '../utils/Icons';
import { useNavigate, NavLink } from 'react-router-dom';
import type { ReactNode, MouseEvent } from 'react';
import logo from '../assets/logo.svg';
import WorkIcon from '../assets/engineer.svg';
import SettingsMenu from './SettingsMenu';
import HelpDialog from './HelpDialog';
import { useAuth } from '../hooks/useAuth';

type Role = "administrator" | "citizen" | "GUEST";

type LogStatus = "LOGGED_IN" | "LOGGED_OUT";

type SideBarProps = {
    hasRoute: boolean;
    route?: string;
    onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
    icon: ReactNode;
    name: string;
    role?: Role[];
    logStatus?: LogStatus;
};

type SideBarComponentProps = {
    expanded: boolean;
    setExpanded: (value: boolean) => void;
};

function SideBar({expanded, setExpanded}:SideBarComponentProps){
    const navigate = useNavigate();

    const { user, logout } = useAuth();

    const role = user?.role || "GUEST";

    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const [openHelp, setOpenHelp] = useState(false);

    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
        setAnchorEl(event.currentTarget);
    };

    const handleLogout = async () => {
        console.log("loggin out");
        try{
            await logout();
        }
        catch(error){
            console.error("Error al cerrar sesión:", error);
        } finally {
            navigate('/login');
        }
    };

    const SideBarItems: SideBarProps[] = [
        {
            hasRoute: true,
            route: '/',
            icon: <HomeIcon sx={{ color:"var(--app-icon-color)", fontSize: "26px" }} />,
            name: 'Inicio',
            role: ["citizen", "GUEST"]
        },
        {
            hasRoute: true,
            route: '/dashboard',
            icon: <DashboardIcon sx={{ color:"var(--app-icon-color)", fontSize: "26px" }} />,
            name: 'Dashboard',
            role: ["administrator"]
        },
        {
            hasRoute: true,
            route: '/profile',
            icon: <AccountCircleIcon sx={{ color:"var(--app-icon-color)", fontSize: "26px" }} />,
            name: 'Mi cuenta',
            role: ["citizen", "administrator"],
        },
        {
            hasRoute: true,
            route: '/works',
            icon: <img src={WorkIcon} alt="Obras" style={{ width: '26px', height: '26px', filter: "var(--app-logo-filter)" }} />,
            name: 'Obras',
            role: ["citizen", "GUEST", "administrator"]
        },
        {
            hasRoute: false,
            onClick: handleClick,
            icon: <NotificationsIcon sx={{ color:"var(--app-icon-color)", fontSize: "26px" }} />,
            name: 'Notificaciones',
            role: ["citizen", "administrator"],
        }
    ]

    const itemsView = SideBarItems.filter(item => 
        item.role?.includes(role)
    );

    const isLogged = role !== "GUEST";

    return (
        <aside className={`relative box border-gray-300 h-screen flex flex-col transition-all ${expanded ? 'w-50 sm:w-50' : 'w-0 sm:w-20'}`}>
            <div role="banner" className="flex items-center justify-between p-2 pb-2 cursor-pointer"
            onClick={() => navigate('/')}>
                <img className="h-16 w-16 md:h-16 md:w-16" 
                src={logo} 
                alt="Logo"
                style={{ filter: "var(--app-logo-filter)" }}
                />
                <p className={`p-2 text-black font-space-mono font-bold text-[15px] ${expanded ? 'block' : 'hidden'}`}>
                    DistriMaps
                </p>
            </div>
                <ul className={`flex flex-col ${expanded ? 'items-start' : 'items-center'} justify-start gap-2 p-2`}>
                <div className={`flex flex-col ${expanded ? 'items-start' : 'items-center'} justify-start gap-2 p-2`}>
                <li role="complementary" className={`${expanded ? 'p-1' : 'p-0'}`}>
                    <IconButton onClick={()=>setExpanded(!expanded)} sx={{"&:hover": { backgroundColor: "var(--app-icon-hover-color)",},}}>
                        <MenuIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }} />
                    </IconButton>
                </li>
                {itemsView.map((item) => (
                <li role='complementary' key={item.route}>
                    {expanded ?
                    <Button
                        component={item.hasRoute ? NavLink : 'button'}
                        to={item.route || ''}
                        onClick={item.onClick}
                        aria-label={item.name}
                        sx={{
                            height: "40px",
                            width: "180px",
                            px: 1.5,
                            gap: 1.5,
                            borderRadius: "16px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "flex-start",
                            transition: "all 200ms",
                            textTransform: "none",
                            color: "var(--app-icon-color)",
                            "&:hover": {
                                backgroundColor: "var(--app-icon-hover-color)",
                            },
                            "&.active": {
                                backgroundColor: "var(--app-icon-selected-color)",
                            },
                        }}
                    >
                        {item.icon}
                        <span className="whitespace-nowrap font-space-mono text-[13px]">{item.name}</span>
                    </Button>
                    :
                    <IconButton
                        component={item.hasRoute ? NavLink : 'button'}
                        to={item.route || ''}
                        onClick={item.onClick}
                        aria-label={item.name}
                        sx={{
                            "&.active": {
                            backgroundColor: "var(--app-icon-selected-color)",
                            },
                            "&:hover": {
                            backgroundColor: "var(--app-icon-hover-color)",
                            },
                        }}>
                        {item.icon}
                    </IconButton>
                    }
                </li>
                ))}
            </div>
            </ul>
            <div className="flex-grow"/>
            <ul className={`flex flex-col ${expanded ? 'items-start' : 'items-center'} justify-end gap-2 p-2`}>
                <div className="flex flex-col p-2 gap-2">
                <li role="complementary">
                    {expanded ?
                    <button
                        type="button"
                        onClick={isLogged ? handleLogout : () => navigate('/login')}
                        className={`
                        h-10 flex items-center gap-3 rounded-2xl
                        transition-all duration-200
                        hover:bg-[var(--app-icon-hover-color)]
                        w-45 
                        justify-start 
                        px-3
                        cursor-pointer
                        `}
                    >
                        { isLogged ?
                            <LogoutIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }} />
                            : <LoginIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }} />
                        }
                        {expanded && (
                        <span className="whitespace-nowrap font-space-mono text-[13px]">
                            { isLogged ? "Cerrar sesión" : "Iniciar sesión" }
                        </span>
                        )}
                    </button>
                    :
                    <IconButton onClick={isLogged ? handleLogout : () => navigate('/login')} sx={{"&:hover": { backgroundColor: "var(--app-icon-hover-color)",},}}>
                        { isLogged ?
                            <LogoutIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }} />
                            : <LoginIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }} />
                        }
                    </IconButton>
                    }
                </li>
                <li role="complementary">
                    {expanded ?
                    <button
                        type="button"
                        onClick={() => setOpenHelp(true)}
                        className={`
                        h-10 flex items-center gap-3 rounded-2xl
                        transition-all duration-200
                        hover:bg-[var(--app-icon-hover-color)]
                        w-45 
                        justify-start 
                        px-3
                        cursor-pointer
                        `}
                    >
                        <HelpIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }} />

                        {expanded && (
                        <span className="whitespace-nowrap font-space-mono text-[13px]">
                            Ayuda
                        </span>
                        )}
                    </button>
                    :
                    <IconButton onClick={() => setOpenHelp(true)} sx={{"&:hover": { backgroundColor: "var(--app-icon-hover-color)",},}}>
                        <HelpIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }} />
                    </IconButton>
                    }
                </li>
                <li role="complementary">
                    {expanded ?
                    <div>
                    <button
                        type="button"
                        onClick={handleClick}
                        className={`
                        h-10 flex items-center gap-3 rounded-2xl
                        transition-all duration-200
                        hover:bg-[var(--app-icon-hover-color)]
                        w-45 
                        justify-start 
                        px-3
                        cursor-pointer
                        `}
                    >
                        <SettingsIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }} />
                        
                        {expanded && (
                        <span className="whitespace-nowrap font-space-mono text-[13px]">
                            Configuración
                        </span>
                        )}
                    </button>
                    <SettingsMenu anchorEl={anchorEl} setAnchorEl={setAnchorEl} />
                    </div>
                    :
                    <div>
                    <IconButton onClick={handleClick} sx={{"&:hover": { backgroundColor: "var(--app-icon-hover-color)",},}} >
                        <SettingsIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }} />
                    </IconButton>
                    <SettingsMenu anchorEl={anchorEl} setAnchorEl={setAnchorEl} />
                    </div>
                    }
                </li>
                </div>
            </ul>
            <HelpDialog open={openHelp} onClose={() => setOpenHelp(false)} />
        </aside>
    )
}    

export default function SideBarNav() {
    const [expandedState, setExpandedState] = useState(false);
    return (
        <SideBar expanded={expandedState} setExpanded={setExpandedState}>

        </SideBar>
    );
}