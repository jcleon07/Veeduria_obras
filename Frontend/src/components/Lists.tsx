import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Avatar from '@mui/material/Avatar';
import type { WorkProps } from '../types/user.types';

type ListProps = {
    label?: string;     // nombre de la lista para lectores de pantalla
    values: WorkProps[];
    onClick:(value:number) => void;
    icon: React.ReactNode;
};

export default function Lists({ label = "Obras", values, onClick, icon}: ListProps) {
    return (
        <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
                <List aria-label={label}>
                {values.map((value) => (
                    <ListItemButton
                    key={value.id}
                    onClick={() => onClick(value.id)}
                    sx={{
                        width: '100%',
                        borderRadius: 2,
                        gap: { xs: 1.5, sm: 3 },
                        transition: '0.3s',
                        borderBottom: '1.5px solid var(--app-list-border-color)',
                        '&:hover': {
                            backgroundColor: 'var(--app-icon-hover-color)',
                            transform: 'scale(1.02)',
                        }
                    }}
                    >
                    <ListItemIcon>
                        <Avatar
                        sx={{
                            bgcolor: 'var(--app-icon-color)',}}
                        >
                            {icon}
                        </Avatar>
                    </ListItemIcon>
                    <div className="flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-2">
                        <div className="min-w-0 flex-1">
                        <ListItemText 
                        primary={value.title}
                        sx={{
                            '& .MuiListItemText-primary': {
                                color: 'var(--app-font-color-primary)',
                                fontFamily: 'Space Mono, monospace',
                                fontSize: 'var(--app-font-size-third)',
                                
                            },
                        }}
                        />
                        </div>
                        <div className="flex min-w-0 flex-col sm:flex-1">
                            <span className="font-space-mono sm:pl-4 text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)]">
                                {value.primaryDescription}
                            </span>
                            <span className="font-space-mono sm:pl-4 text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)]">
                                {value.secondaryDescription}
                            </span>
                        </div>
                    </div>
                    </ListItemButton>
                ))
                }
                </List>
            </div>
        </div>
    );
}