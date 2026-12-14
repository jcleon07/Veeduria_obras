import Popover from '@mui/material/Popover';
import Divider from '@mui/material/Divider';
import { BrushIcon, AddIcon, RemoveIcon, AccessibilityNewIcon } from "../utils/Icons";
import { Button, ButtonGroup, Switch } from '@mui/material';
import { useState } from 'react';
import {
  canDecreaseFontSize,
  canIncreaseFontSize,
  decreaseFontSize,
  getPreferences,
  increaseFontSize,
  setHighContrast,
  setTheme,
  type Theme,
} from '../styles/themeSelector';

const THEME_OPTIONS: { value: Theme; label: string }[] = [
  { value: "claro", label: "Claro" },
  { value: "oscuro", label: "Oscuro" },
  { value: "sepia", label: "Sepia" },
];

const groupButtonSx = {
  color: "var(--app-icon-color)",
  borderColor: "var(--app-button-color)",
  fontFamily: 'Space Mono, monospace',
  fontSize: "var(--app-font-size-fifth)",
  '&:hover': { borderColor: "var(--app-button-color)", backgroundColor: "var(--app-icon-hover-color)" },
  '&.Mui-disabled': { color: "var(--app-font-color-placeholder)", borderColor: "var(--app-button-color)" },
};

// El botón del tema activo queda relleno
const selectedSx = {
  backgroundColor: "var(--app-button-color)",
  color: "var(--app-button-text-color)",
  '&:hover': { backgroundColor: "var(--app-button-hover-color)", borderColor: "var(--app-button-color)" },
};

type SettingsMenuProps = {
  anchorEl: null | HTMLElement;
  setAnchorEl: (value: null | HTMLElement) => void;
};

export default function SettingsMenu({ anchorEl, setAnchorEl }: SettingsMenuProps) {
  const open = Boolean(anchorEl);
  // Las funciones de themeSelector aplican el cambio y devuelven las preferencias nuevas
  const [preferences, setPreferences] = useState(getPreferences);
  const handleClose = () => {
    setAnchorEl(null);
  };

  return (
    <div className="settings-menu">
      {/* Es un panel de ajustes (botones, interruptor), no una lista de opciones: Popover con rol de diálogo
          en lugar de Menu (role="menu" solo admite menuitems). Escape y clic fuera lo cierran; el foco vuelve al botón. */}
      <Popover
        id='settings-menu'
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        anchorOrigin={{ vertical: "center", horizontal: "right" }}
        transformOrigin={{ vertical: "center", horizontal: "left" }}
        slotProps={{
          paper: { role: "dialog", "aria-labelledby": "settings-title" },
        }}
        sx={{
        '& .MuiPaper-root': {
            backgroundColor: 'var(--app-background-color)',
            color: 'var(--app-text-color)',
            borderRadius: '8px',
        }}}
        >
        <div>
          <h2 id="settings-title" className="text-[var(--app-text-color)] text-[length:var(--app-font-size-third)] font-space-mono font-bold px-4 py-2">Configuración</h2>
        </div>
        <Divider sx={{ borderColor: 'var(--app-divider-color)', width: "80%", mx: "auto" }} />
        <div className="flex items-center py-1 px-2">
          <BrushIcon sx={{ color: "var(--app-icon-color)", fontSize: "20px" }} />
          <h3 className="text-[var(--app-text-color)] text-[length:var(--app-font-size-fourth)] font-space-mono font-bold px-4 py-2">Tema y apariencia</h3>
        </div>
        <div className="flex justify-between px-2 py-1">
          <span id="settings-theme-label" className="text-[var(--app-text-color)] text-[length:var(--app-font-size-fourth)] font-space-mono font-bold px-4 py-1">Modo</span>
          <ButtonGroup variant="outlined" role="group" aria-labelledby="settings-theme-label" sx={{ borderColor: "var(--app-button-color)", borderRadius: "8px" }}>
            {THEME_OPTIONS.map((option) => {
              const selected = preferences.theme === option.value;
              return (
                <Button
                key={option.value}
                aria-pressed={selected}
                onClick={() => setPreferences(setTheme(option.value))}
                sx={selected ? { ...groupButtonSx, ...selectedSx } : groupButtonSx}
                >
                  {option.label}
                </Button>
              );
            })}
          </ButtonGroup>
        </div>
        <div className="flex items-center py-1 px-2">
          <AccessibilityNewIcon sx={{ color: "var(--app-icon-color)", fontSize: "20px" }} />
          <h3 className="text-[var(--app-text-color)] text-[length:var(--app-font-size-fourth)] font-space-mono font-bold px-4 py-2">Accesibilidad</h3>
        </div>
        <div className="flex justify-between px-2 py-1">
          <span id="settings-font-label" className="text-[var(--app-text-color)] text-[length:var(--app-font-size-fourth)] font-space-mono font-bold px-4 py-1">Tamaño de letra</span>
          <ButtonGroup variant="outlined" role="group" aria-labelledby="settings-font-label" sx={{ borderColor: "var(--app-button-color)", borderRadius: "8px" }}>
            <Button
            aria-label="Reducir tamaño de letra"
            onClick={() => setPreferences(decreaseFontSize())}
            disabled={!canDecreaseFontSize(preferences.fontScale)}
            sx={groupButtonSx}
            >
              <RemoveIcon sx={{ fontSize: "16px" }} />
            </Button>
            <Button disabled aria-live="polite" sx={{ ...groupButtonSx, '&.Mui-disabled': { color: "var(--app-icon-color)", borderColor: "var(--app-button-color)" } }}>
              {Math.round(preferences.fontScale * 100)}%
            </Button>
            <Button
            aria-label="Aumentar tamaño de letra"
            onClick={() => setPreferences(increaseFontSize())}
            disabled={!canIncreaseFontSize(preferences.fontScale)}
            sx={groupButtonSx}
            >
              <AddIcon sx={{ fontSize: "16px" }} />
            </Button>
          </ButtonGroup>
        </div>
        <div className="flex justify-between px-2 py-1">
          <span aria-hidden="true" className="text-[var(--app-text-color)] text-[length:var(--app-font-size-fourth)] font-space-mono font-bold px-4 py-1">Alto contraste</span>
          <Switch
          color="default"
          checked={preferences.highContrast}
          onChange={(event) => setPreferences(setHighContrast(event.target.checked))}
          slotProps={{ input: { 'aria-label': 'Alto contraste' } }}
          />
        </div>
    </Popover>
    </div>
  );
}