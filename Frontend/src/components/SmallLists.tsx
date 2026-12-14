import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Divider from '@mui/material/Divider';
import Avatar from '@mui/material/Avatar';
import { useId, type ReactNode } from "react";

// Una fila de la lista. Cada pantalla arma sus filas con sus datos:
// calificaciones (name: "4 / 5", description: fecha), comentarios (name: autor, description: texto), etc.
export type SmallListItem = {
    id: number;
    name: string;           // texto principal
    description: string;    // texto secundario
};

type SmallListsProps = {
    name: string;
    description: string;
    values: SmallListItem[];
    onClick?: (id: number) => void;     // sin onClick las filas solo se muestran (no son botones)
    icon: ReactNode;
    emptyMessage?: string;              // texto cuando values está vacío
    footer?: ReactNode;                 // contenido al final de la lista, p. ej. un botón "Ver más"
    // Botones a la derecha de cada fila (p. ej. Eliminar / Reportar). Solo en filas sin onClick:
    // un botón dentro de una fila que ya es botón no es HTML válido.
    renderActions?: (id: number) => ReactNode;
};

const itemTextSx = {
    '& .MuiListItemText-primary': {
        color: 'var(--app-font-color-primary)',
        fontFamily: 'Space Mono, monospace',
        fontSize: 'var(--app-font-size-fourth)',
    },
    // MUI usa un gris fijo (text.secondary) que en oscuro casi no se ve
    '& .MuiListItemText-secondary': {
        color: 'var(--app-font-color-secondary)',
        fontFamily: 'Space Mono, monospace',
        fontSize: 'var(--app-font-size-fifth)',
        whiteSpace: 'pre-line',     // respeta los saltos de línea de los comentarios
        overflowWrap: 'anywhere',   // palabras o enlaces largos no desbordan la tarjeta
    },
};

export default function SmallLists({ name, description, values, onClick, icon, emptyMessage = "Aún no hay registros.", footer, renderActions }: SmallListsProps) {
    const renderContent = (value: SmallListItem) => (
        <>
            <ListItemIcon>
                <Avatar sx={{ bgcolor: 'var(--app-icon-color)' }}>
                    {icon}
                </Avatar>
            </ListItemIcon>
            <ListItemText primary={value.name} secondary={value.description} sx={itemTextSx} />
        </>
    );

    const headingId = useId();

    return (
        <section aria-labelledby={headingId} className="flex h-full min-w-0 w-full flex-col overflow-hidden">
            <div className="flex  flex-col shrink-0 p-4 gap-1">
                <h2 id={headingId} className="font-space-mono text-[length:var(--app-font-size-third)] font-bold text-[var(--app-font-color-primary)]">
                    {name}
                </h2>
                <p className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)] w-full max-w-100 pr-28 text-start sm:pr-0">
                    {description}
                </p>
            </div>
            <Divider sx={{ borderTop: '1.5px solid var(--app-border-color)' }} />
            <div className="min-h-0 w-full flex-1 overflow-y-auto [scrollbar-gutter:stable]">
                {values.length === 0 ? (
                    <p className="p-4 font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]">
                        {emptyMessage}
                    </p>
                ) : (
                <List aria-label={name} sx={{ width: '100%' }}>
                {values.map((value) => onClick ? (
                    <ListItemButton
                    key={value.id}
                    onClick={() => onClick(value.id)}
                    sx={{
                        my:0.5,
                        mx: 2,
                        borderRadius: 2,
                        gap: 2,
                        transition: '0.3s',
                        '&:hover': {
                            backgroundColor: 'var(--app-list-hover-color)',
                            transform: 'scale(1.02)',
                        }
                    }}
                    >
                        {renderContent(value)}
                    </ListItemButton>
                ) : (
                    <ListItem
                    key={value.id}
                    secondaryAction={renderActions?.(value.id)}
                    sx={{ my: 0.5, mx: 2, width: 'auto', borderRadius: 2, gap: 2 }}
                    >
                        {renderContent(value)}
                    </ListItem>
                ))}
                </List>
                )}
                {footer}
            </div>
        </section>
    );
}