import Popover from "@mui/material/Popover";
import RadioGroup from "@mui/material/RadioGroup";
import Radio from "@mui/material/Radio";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormControl from "@mui/material/FormControl";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import { useEffect, useState } from "react";
import { FilterListAltIcon } from "../utils/Icons";
import { getLocalities } from "../services/sitesServices";
import type { Locality, SiteFilters, SiteOrdering, SiteStatus, SiteType } from "../types/api.types";

type FilterMenuProps = {
    anchorEl: null | HTMLElement;
    setAnchorEl: (value: null | HTMLElement) => void;
    filters: SiteFilters;
    onChange: (filters: SiteFilters) => void;
    // El mapa no ordena sus resultados (el endpoint sites/map/ ignora "ordering"): ahí se oculta
    showOrdering?: boolean;
};

// "" = sin filtro. Las obras finalizadas no se listan (el backend solo devuelve obras activas).
const STATUS_OPTIONS: { value: SiteStatus | ""; label: string }[] = [
    { value: "", label: "Todos" },
    { value: "PLANNED", label: "Planeada" },
    { value: "IN_PROGRESS", label: "En progreso" },
    { value: "SUSPENDED", label: "Suspendida" },
];

const TYPE_OPTIONS: { value: SiteType | ""; label: string }[] = [
    { value: "", label: "Todos" },
    { value: "ROAD", label: "Vial" },
    { value: "BUILDING", label: "Edificación" },
];

// "" = orden por defecto del backend (nombre, A-Z)
const ORDERING_OPTIONS: { value: SiteOrdering | ""; label: string }[] = [
    { value: "", label: "Nombre (A-Z)" },
    { value: "-name", label: "Nombre (Z-A)" },
    { value: "-physical_progress", label: "Mayor avance" },
    { value: "physical_progress", label: "Menor avance" },
    { value: "-start_date", label: "Inicio más reciente" },
    { value: "start_date", label: "Inicio más antiguo" },
    { value: "estimated_end_date", label: "Fin estimado más próximo" },
    { value: "-budget", label: "Mayor presupuesto" },
    { value: "budget", label: "Menor presupuesto" },
];

const radioSx = {
    color: "var(--app-icon-color)",
    "&.Mui-checked": { color: "var(--app-link-color)" },
};

const labelSx = {
    color: "var(--app-font-color-primary)",
    "& .MuiFormControlLabel-label": {
        fontFamily: "Space Mono, monospace",
        fontSize: "var(--app-font-size-fourth)",
    },
};

const selectSx = {
    minWidth: 220,
    fontFamily: "Space Mono, monospace",
    fontSize: "var(--app-font-size-fourth)",
    color: "var(--app-font-color-primary)",
    borderRadius: "8px",
    "& .MuiOutlinedInput-notchedOutline": { borderColor: "var(--app-input-color)" },
    "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "var(--app-link-color)" },
    "& .MuiSvgIcon-root": { color: "var(--app-icon-color)" },
};

const menuItemSx = {
    fontFamily: "Space Mono, monospace",
    fontSize: "var(--app-font-size-fourth)",
};

const headingClass =
    "font-space-mono text-[length:var(--app-font-size-fourth)] font-bold text-[var(--app-font-color-primary)]";

export default function FilterMenu({ anchorEl, setAnchorEl, filters, onChange, showOrdering = true }: FilterMenuProps) {
    const [localities, setLocalities] = useState<Locality[]>([]);

    // Las localidades se piden una sola vez, cuando se monta la barra de búsqueda
    useEffect(() => {
        let ignore = false;
        getLocalities()
            .then((data) => { if (!ignore) setLocalities(data); })
            .catch((error) => console.error("Error fetching localities:", error));
        return () => { ignore = true; };
    }, []);

    // Quita filtros y orden, pero conserva lo escrito en la barra de búsqueda
    const hasFilters = [filters.status, filters.type, filters.locality, filters.ordering].some((value) => value !== undefined);
    const clearFilters = () => onChange({ search: filters.search });

    return (
        <Popover
            id="filter-menu"
            open={Boolean(anchorEl)}
            anchorEl={anchorEl}
            onClose={() => setAnchorEl(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{
                paper: {
                    sx: {
                        p: 2,
                        borderRadius: "8px",
                        border: "1.5px solid var(--app-border-color)",
                        backgroundColor: "var(--app-background-color)",
                    },
                },
            }}
        >
            <div className="flex items-center justify-between gap-4 pb-2">
                <div className="flex items-center gap-2">
                    <FilterListAltIcon sx={{ color: "var(--app-icon-color)", fontSize: "20px" }} />
                    <span className={headingClass}>Opciones de filtro</span>
                </div>
                <button
                    type="button" // está dentro del <form> de la barra: sin esto enviaría la búsqueda
                    className="cursor-pointer rounded font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-link-color)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-link-color)] disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
                    onClick={clearFilters}
                    disabled={!hasFilters}
                >
                    Limpiar filtros
                </button>
            </div>

            {/* En móvil los campos se apilan para que el menú no se salga de la pantalla */}
            <div className="flex flex-col gap-4 pb-3 sm:flex-row">
                <div className="flex flex-col gap-1">
                    <h2 id="filter-locality" className={headingClass}>Localidad</h2>
                    <FormControl size="small">
                        <Select<number | "">
                            labelId="filter-locality"
                            displayEmpty
                            value={filters.locality ?? ""}
                            onChange={(event) => {
                                const value = event.target.value;
                                onChange({ ...filters, locality: value === "" ? undefined : Number(value) });
                            }}
                            sx={selectSx}
                        >
                            <MenuItem value="" sx={menuItemSx}>Todas</MenuItem>
                            {localities.map((locality) => (
                                <MenuItem key={locality.id} value={locality.id} sx={menuItemSx}>
                                    {locality.name}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </div>

                {showOrdering && <div className="flex flex-col gap-1">
                    <h2 id="filter-ordering" className={headingClass}>Ordenar por</h2>
                    <FormControl size="small">
                        <Select
                            labelId="filter-ordering"
                            displayEmpty
                            value={filters.ordering ?? ""}
                            onChange={(event) =>
                                onChange({ ...filters, ordering: (event.target.value || undefined) as SiteOrdering | undefined })
                            }
                            sx={selectSx}
                        >
                            {ORDERING_OPTIONS.map((option) => (
                                <MenuItem key={option.value} value={option.value} sx={menuItemSx}>
                                    {option.label}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </div>}
            </div>

            <div className="flex flex-row flex-wrap gap-x-8 gap-y-2">
                <div>
                    <h2 id="filter-status" className={headingClass}>Estado</h2>
                    <RadioGroup
                        aria-labelledby="filter-status"
                        value={filters.status ?? ""}
                        onChange={(event) =>
                            onChange({ ...filters, status: (event.target.value || undefined) as SiteStatus | undefined })
                        }
                    >
                        {STATUS_OPTIONS.map((option) => (
                            <FormControlLabel
                                key={option.value}
                                value={option.value}
                                control={<Radio size="small" sx={radioSx} />}
                                label={option.label}
                                sx={labelSx}
                            />
                        ))}
                    </RadioGroup>
                </div>

                <div>
                    <h2 id="filter-type" className={headingClass}>Tipo de obra</h2>
                    <RadioGroup
                        aria-labelledby="filter-type"
                        value={filters.type ?? ""}
                        onChange={(event) =>
                            onChange({ ...filters, type: (event.target.value || undefined) as SiteType | undefined })
                        }
                    >
                        {TYPE_OPTIONS.map((option) => (
                            <FormControlLabel
                                key={option.value}
                                value={option.value}
                                control={<Radio size="small" sx={radioSx} />}
                                label={option.label}
                                sx={labelSx}
                            />
                        ))}
                    </RadioGroup>
                </div>
            </div>
        </Popover>
    );
}
