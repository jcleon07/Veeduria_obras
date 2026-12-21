import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { NavLink } from 'react-router-dom';
import type { MouseEvent, ReactNode } from 'react';

type SideBarItemProps = {
    icon: ReactNode;
    label: string;
    expanded: boolean;                                       // con texto (true) o solo icono con tooltip (false)
    to?: string;                                             // con `to` es un enlace (NavLink marca la ruta activa)
    onClick?: (event: MouseEvent<HTMLElement>) => void;      // sin `to` es un botón (Ayuda, Configuración, sesión)
    ariaProps?: Record<`aria-${string}`, string | boolean>;  // p. ej. aria-haspopup del botón de Configuración
};

const baseSx = {
    color: "var(--app-icon-color)",
    transition: "background-color 200ms",
    "&:hover": { backgroundColor: "var(--app-icon-hover-color)" },
    "&.active": { backgroundColor: "var(--app-icon-selected-color)" },
    "&.Mui-focusVisible": { outline: "2px solid var(--app-link-color)", outlineOffset: 2 },
};

const expandedSx = {
    ...baseSx,
    height: 40,
    width: "100%",
    minWidth: 0,
    px: 1.5,
    gap: 1.5,
    borderRadius: "16px",
    justifyContent: "flex-start",
    textTransform: "none",
};

// Una opción de la barra lateral. Reemplaza las dos versiones (expandida y colapsada) que había por cada opción.
export default function SideBarItem({ icon, label, expanded, to, onClick, ariaProps }: SideBarItemProps) {
    const linkProps = to ? { component: NavLink, to } : { component: "button" as const, type: "button" as const };

    if (expanded) {
        return (
            <Button {...linkProps} onClick={onClick} sx={expandedSx} {...ariaProps}>
                {icon}
                <span className="truncate font-space-mono text-[length:var(--app-font-size-fourth)]">{label}</span>
            </Button>
        );
    }
    // Colapsada solo se ve el icono: el tooltip y el aria-label dicen qué es
    return (
        <Tooltip title={label} placement="right">
            <IconButton {...linkProps} onClick={onClick} aria-label={label} sx={baseSx} {...ariaProps}>
                {icon}
            </IconButton>
        </Tooltip>
    );
}
