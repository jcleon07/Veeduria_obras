import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';

export type CardProps = {
    id: number;
    title: string;
    description: string;
    numberDashboard: number;
    onSelect: (id: number) => void;
};


export default function CardsDashboard({ id, title, description, numberDashboard, onSelect }: CardProps) {
    return (
        <Card sx={{ width: '100%', minWidth: 0, borderRadius: 3, boxShadow: 'none', overflow: 'hidden' }}>
            <CardActionArea
                onClick={() => onSelect(id)}
                sx={{
                    height: '100%',
                    display: 'block',
                    border: '1.5px solid',
                    borderColor: 'var(--app-border-color)',
                    borderRadius: 3,
                    textAlign: 'left',
                    transition: 'border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease',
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
                    <div className="flex flex-row min-w-0 items-center justify-center gap-4">
                        <div className="flex flex-col min-w-0">
                            <Typography
                                component="h3"
                                sx={{
                                    color: 'var(--app-font-color-primary)',
                                    fontFamily: 'Space Mono, monospace',
                                    fontSize: 'var(--app-font-size-third)',
                                    fontWeight: 700,
                                    lineHeight: 1.4,
                                    overflowWrap: 'anywhere',
                                }}
                            >
                                {title}
                            </Typography>
                            <Typography
                                component="p"
                                sx={{
                                    mt: 1.5,
                                    color: 'var(--app-font-color-secondary)',
                                    fontFamily: 'Space Mono, monospace',
                                    fontSize: 'var(--app-font-size-fourth)',
                                    lineHeight: 1.5,
                                    overflowWrap: 'anywhere',
                                }}
                            >
                                {description}
                            </Typography>
                        </div>
                        <div
                            aria-label={`${numberDashboard} en total`}
                            className="flex shrink-0 flex-col items-center rounded-xl bg-blue-50 px-4 py-2 text-blue-700"
                        >
                            <span className="font-space-mono text-[length:var(--app-font-size-first)] font-bold leading-tight">
                                {numberDashboard}
                            </span>
                            <span className="font-space-mono text-[length:var(--app-font-size-fifth)] font-medium">
                                Total
                            </span>
                        </div>
                    </div>
                </CardContent>
            </CardActionArea>
        </Card>
    );
}