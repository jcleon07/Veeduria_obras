import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';

export type CardProps = {
    id: number;
    title: string;
    numberDashboard: number | string; // texto como "—" mientras carga
    subtitle?: string;
    subtitle2?: string;
    selected: boolean;
    onSelect: (id: number) => void;
};


export default function CardsDashboard({ id, title, subtitle, subtitle2, numberDashboard, selected, onSelect }: CardProps) {
    return (
        <Card sx={{ width: '100%', minWidth: 0, borderRadius: 3, boxShadow: 'none', overflow: 'hidden', backgroundColor: 'var(--app-background-color)', color: 'var(--app-font-color-primary)' }}>
            <CardActionArea
                onClick={() => onSelect(id)}
                aria-pressed={selected}
                sx={{
                    height: '100%',
                    display: 'block',
                    border: '1.5px solid',
                    borderColor: selected ? 'var(--app-link-color)' : 'var(--app-border-color)',
                    backgroundColor: selected ? 'var(--app-icon-hover-color)' : 'transparent',
                    borderRadius: 3,
                    textAlign: 'left',
                    transition: 'border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease',
                    boxShadow: selected ? 1 : 'none',
                    '&:hover': {
                        borderColor: 'var(--app-link-color)',
                        backgroundColor: 'var(--app-icon-hover-color)',
                        boxShadow: 1,
                    },
                    '&.Mui-focusVisible': {
                        outline: '2px solid',
                        outlineColor: 'var(--app-link-color)',
                        outlineOffset: 2,
                    },
                }}
            >
                <CardContent sx={{ width: '100%', p: 2.5, '&:last-child': { pb: 2.5 } }}>
                    <div className="flex min-w-0 items-center justify-between gap-4">
                        <Typography
                            component="h3"
                            className="min-w-0 flex-1"
                            sx={{
                                color: 'var(--app-font-color-primary)',
                                fontFamily: 'Space Mono, monospace',
                                fontSize: 'var(--app-font-size-fourth)',
                                fontWeight: 700,
                                lineHeight: 1.4,
                                textAlign: 'left',
                                overflowWrap: 'anywhere',
                            }}
                        >
                            {title}
                        </Typography>
                        <div
                            aria-label={`${numberDashboard} en total`}
                            className="flex shrink-0 flex-col items-center rounded-xl border border-[var(--app-accent-blue-soft)] bg-[var(--app-accent-blue-soft)] px-4 py-2 text-[var(--app-accent-blue)]"
                        >
                            <span className="font-space-mono text-[length:var(--app-font-size-first)] font-bold leading-tight">
                                {numberDashboard}
                            </span>
                            <span className="font-space-mono text-[length:var(--app-font-size-fifth)] font-medium">
                                {subtitle || 'Total'}
                            </span>
                            <span className="font-space-mono text-[length:var(--app-font-size-fifth)] font-medium">
                                {subtitle2 || ''}
                            </span>
                        </div>
                    </div>
                </CardContent>
            </CardActionArea>
        </Card>
    );
}