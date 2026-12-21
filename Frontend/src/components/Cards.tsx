import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';

export type CardProps = {
    id: number;
    title: string;
    description: string;
    onSelect: (id: number) => void;
};


export default function Cards({ id, title, description, onSelect }: CardProps) {
    return (
        <Card sx={{ width: '100%', minWidth: 0, borderRadius: 3, boxShadow: 'none', backgroundColor: 'var(--app-background-color)', color: 'var(--app-font-color-primary)' }}>
            <CardActionArea
                onClick={() => onSelect(id)}
                sx={{
                    display: 'flex',
                    height: '100%',
                    alignItems: 'flex-start',
                    border: '1.5px solid',
                    borderColor: 'var(--app-border-color)',
                    backgroundColor: 'var(--app-background-color)',
                    borderRadius: 3,
                    textAlign: 'left',
                    transition: 'border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease',
                    '&:hover': {
                        borderColor: 'var(--app-button-border-secondary)',
                        borderWidth: 2,
                        backgroundColor: 'var(--app-list-hover-color)',
                        boxShadow: 1,
                    },
                    '&.Mui-focusVisible': {
                        outline: '2px solid',
                        outlineColor: 'var(--app-link-color)',
                        outlineOffset: 2,
                    },
                }}
            >
                <CardContent sx={{ width: '100%', p: 2, '&:last-child': { pb: 2 } }}>
                    <Typography
                        component="h3"
                        sx={{
                            mb: 0.75,
                            color: 'var(--app-font-color-primary)',
                            fontFamily: 'Space Mono, monospace',
                            fontSize: 'var(--app-font-size-fourth)',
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
                            color: 'var(--app-font-color-secondary)',
                            fontFamily: 'Space Mono, monospace',
                            fontSize: 'var(--app-font-size-fifth)',
                            lineHeight: 1.5,
                            overflowWrap: 'anywhere',
                        }}
                    >
                        {description}
                    </Typography>
                </CardContent>
            </CardActionArea>
        </Card>
    );
}