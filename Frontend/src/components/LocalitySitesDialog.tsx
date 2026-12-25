import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import SelectBox from './SelectBox';
import type { SiteListItem, SiteStatus } from '../types/api.types';
import { getSiteListView } from '../services/sitesServices';
import { STATUS_LABELS } from '../utils/labels';

type LocalitySitesDialogProps = {
    locality: { id: number; name: string } | null;      // null = cerrado
    initialStatus?: SiteStatus | '';                     // el estado de la pestaña desde la que se abrió
    onClose: () => void;
};

const STATUS_OPTIONS = [{ value: '', label: 'Todos los estados' }].concat(
    (Object.keys(STATUS_LABELS) as SiteStatus[]).map((status) => ({ value: status, label: STATUS_LABELS[status] })),
);

const textClass = 'font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]';
const buttonSx = {
    color: 'var(--app-font-color-primary)', borderColor: 'var(--app-border-color)', borderRadius: '10px',
    fontFamily: 'Space Mono', textTransform: 'none',
};

// Se monta de nuevo con cada localidad (key en WorksDashboard): empieza con el estado de la pestaña.
// Todas las obras de una localidad (también finalizadas y planeadas sin fecha de inicio: include_inactive,
// que el backend solo acepta de administradores). Cada obra abre su página.
export default function LocalitySitesDialog({ locality, initialStatus = '', onClose }: LocalitySitesDialogProps) {
    const navigate = useNavigate();
    const theme = useTheme();
    const fullScreen = useMediaQuery(theme.breakpoints.down('md'));
    const [status, setStatus] = useState<SiteStatus | ''>(initialStatus);
    const [sites, setSites] = useState<SiteListItem[]>([]);
    const [count, setCount] = useState<number | null>(null);
    const [nextPage, setNextPage] = useState<number | null>(null);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState(false);

    const changeStatus = (value: SiteStatus | '') => {
        setStatus(value);
        setCount(null);     // "Cargando..." mientras llega la nueva lista
        setError(false);
    };

    useEffect(() => {
        if (!locality) return;
        let ignore = false;
        getSiteListView({ locality: locality.id, include_inactive: true, ...(status && { status }), page: 1 })
            .then((data) => {
                if (ignore) return;
                setSites(data.results);
                setCount(data.count);
                setNextPage(data.next ? 2 : null);
            })
            .catch(() => { if (!ignore) setError(true); });
        return () => { ignore = true; };
    }, [locality, status]);

    const loadMore = async () => {
        if (!locality || nextPage === null || loadingMore) return;
        setLoadingMore(true);
        try {
            const data = await getSiteListView({ locality: locality.id, include_inactive: true, ...(status && { status }), page: nextPage });
            setSites((prev) => [...prev, ...data.results.filter((site) => !prev.some((p) => p.id === site.id))]);
            setNextPage(data.next ? nextPage + 1 : null);
        } catch {
            setError(true);
        } finally {
            setLoadingMore(false);
        }
    };

    return (
        <Dialog open={locality !== null} onClose={onClose} fullScreen={fullScreen} maxWidth="sm" fullWidth
            aria-labelledby="locality-sites-title"
            sx={{ '& .MuiDialog-paper': { backgroundColor: 'var(--app-background-color)', borderRadius: '20px' } }}>
            <DialogTitle id="locality-sites-title" sx={{ color: 'var(--app-font-color-primary)', fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-second)' }}>
                Obras en {locality?.name}
            </DialogTitle>
            <DialogContent>
                <div className="flex flex-col gap-3 pt-1">
                    <SelectBox name="Estado" label="locality-sites-status" value={status} options={STATUS_OPTIONS}
                        onChange={(value) => changeStatus(value as SiteStatus | '')} />
                    <p role="status" className={textClass}>
                        {error ? 'No se pudieron cargar las obras.' : count === null ? 'Cargando obras...' : `${count} obra(s)`}
                    </p>
                    <ul className="flex flex-col gap-2">
                        {sites.map((site) => (
                            <li key={site.id}>
                                <button type="button" onClick={() => navigate(`/works/${site.id}`)}
                                    className="flex w-full cursor-pointer flex-col gap-1 rounded-xl border border-[var(--app-border-color)] px-3 py-2 text-left hover:bg-[var(--app-icon-hover-color)]">
                                    <span className="font-space-mono text-[length:var(--app-font-size-fourth)] font-medium text-[var(--app-font-color-primary)]">{site.name}</span>
                                    <span className={textClass}>
                                        {STATUS_LABELS[site.status]} · Avance: {site.physical_progress === null ? 'Sin dato' : `${site.physical_progress} %`}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    {nextPage !== null && (
                        <Button onClick={loadMore} disabled={loadingMore} sx={{ color: 'var(--app-link-color)', textTransform: 'none', fontFamily: 'Space Mono' }}>
                            {loadingMore ? 'Cargando...' : 'Ver más'}
                        </Button>
                    )}
                </div>
            </DialogContent>
            <DialogActions sx={{ padding: '16px' }}>
                <Button variant="outlined" onClick={onClose} sx={buttonSx}>Cerrar</Button>
            </DialogActions>
        </Dialog>
    );
}
