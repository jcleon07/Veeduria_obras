import { type ChangeEvent, type SubmitEvent, type MouseEvent, useState } from "react";
import "./SearchBar.css"
import IconButton from '@mui/material/IconButton';
import Badge from '@mui/material/Badge';
import { SearchIcon, TuneIcon } from "../utils/Icons";
import FilterMenu from "./FilterMenu";
import type { SiteFilters } from "../types/api.types";

type SearchBarProps = {
  // Opcionales: sin ellos la barra se muestra igual, pero no busca ni muestra el botón de filtros
  filters?: SiteFilters;
  onFiltersChange?: (filters: SiteFilters) => void;
  showOrdering?: boolean; // false en el mapa: ahí el orden no tiene efecto
};

export default function SearchBar({ filters = {}, onFiltersChange, showOrdering = true }: SearchBarProps) {
  const [searchText, setSearchText] = useState(filters.search ?? "");
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const applySearch = (text: string) => {
    onFiltersChange?.({ ...filters, search: text.trim() || undefined });
  };

  // La búsqueda se envía al presionar Enter, no en cada tecla
  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    applySearch(searchText);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSearchText(event.target.value);
    // Si el usuario borra el texto (o usa la "x" del input), se quita la búsqueda de inmediato
    if (event.target.value === "" && filters.search) applySearch("");
  };

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
  };

  // El orden no cuenta como filtro: no reduce los resultados
  const activeFilters = [filters.status, filters.type, filters.locality].filter((value) => value !== undefined).length;

  return (
      <form className="search-bar" role="search" aria-label="Buscar obras" onSubmit={handleSubmit}>
        <SearchIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }}/>
        <label className="sr-only" htmlFor="artwork-search">
          Buscar obras
        </label>
        <input
          id="artwork-search"
          className="min-w-0 flex-1 bg-transparent font-space-mono text-[length:var(--app-font-size-third)] leading-8 text-[var(--app-font-color-primary)] outline-none placeholder:text-[var(--app-font-color-placeholder)]"
          type="search"
          placeholder="Buscar obras"
          maxLength={150}
          value={searchText}
          onChange={handleChange}
        />
        {onFiltersChange && (
          <>
            <IconButton
              aria-label={activeFilters ? `Filtros (${activeFilters} activos)` : "Filtros"}
              aria-controls="filter-menu"
              aria-haspopup="true"
              size="small"
              onClick={handleClick}
            >
              <Badge badgeContent={activeFilters} color="primary">
                <TuneIcon sx={{ color: "var(--app-icon-color)", fontSize: "26px" }}/>
              </Badge>
            </IconButton>
            <FilterMenu
              anchorEl={anchorEl}
              setAnchorEl={setAnchorEl}
              filters={filters}
              onChange={onFiltersChange}
              showOrdering={showOrdering}
            />
          </>
        )}
      </form>
  );
}
