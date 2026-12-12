import Menu from '@mui/material/Menu';
import Divider from '@mui/material/Divider';
import { BrushIcon, AddIcon, RemoveIcon, AccessibilityNewIcon } from "../utils/Icons";
import { Button, ButtonGroup, Switch } from '@mui/material';
import {setTemaOscuro, setTemaClaro } from '../styles/themeSelector';

type SettingsMenuProps = {
  anchorEl: null | HTMLElement;
  setAnchorEl: (value: null | HTMLElement) => void;
};

export default function SettingsMenu({ anchorEl, setAnchorEl }: SettingsMenuProps) {
  const open = Boolean(anchorEl);
  const handleClose = () => {
    setAnchorEl(null);
  };

  return (
    <div className="settings-menu">
      <Menu
        id='settings-menu'
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        anchorOrigin={{ vertical: "center", horizontal: "right" }}
        transformOrigin={{ vertical: "center", horizontal: "left" }}
        slotProps={{
        list: {
            'aria-labelledby': 'settings-options',
        },
        }}
        sx={{
        '& .MuiPaper-root': {
            backgroundColor: 'var(--app-background-color)',
            color: 'var(--app-text-color)',
            borderRadius: '8px',
        }}}
        >
        <div>
          <h2 className="text-[var(--app-text-color)] text-[15px] font-space-mono font-bold px-4 py-2">Configuración</h2>
        </div>
        <Divider sx={{ borderColor: 'var(--app-divider-color)', width: "80%", mx: "auto" }} />
        <div className="flex items-center py-1 px-2">
          <BrushIcon sx={{ color: "var(--app-icon-color)", fontSize: "20px" }} />
          <h2 className="text-[var(--app-text-color)] text-[13px] font-space-mono font-bold px-4 py-2">Tema y aparencia</h2>
        </div>
        <div className="flex justify-between px-2 py-1">
          <h2 className="text-[var(--app-text-color)] text-[length:var(--app-font-size-fourth)] font-space-mono font-bold px-4 py-1">Modo</h2>
          <ButtonGroup variant="outlined" aria-label="outlined button group" sx={{ borderColor: "var(--app-button-color)", borderRadius: "8px" }}>
            <Button onClick={setTemaClaro} sx={{ color: "var(--app-icon-color)", borderColor: "var(--app-button-color)", fontFamily: 'Space Mono, monospace', fontSize: "var(--app-font-size-fifth)" }}>Claro</Button>
            <Button onClick={setTemaOscuro} sx={{ color: "var(--app-icon-color)", borderColor: "var(--app-button-color)", fontFamily: 'Space Mono, monospace', fontSize: "var(--app-font-size-fifth)" }}>Oscuro</Button>
            <Button sx={{ color: "var(--app-icon-color)", borderColor: "var(--app-button-color)", fontFamily: 'Space Mono, monospace', fontSize: "var(--app-font-size-fifth)" }}>Sepia</Button>
          </ButtonGroup>
        </div>
        <div className="flex items-center py-1 px-2">
          <AccessibilityNewIcon sx={{ color: "var(--app-icon-color)", fontSize: "20px" }} />
          <h2 className="text-[var(--app-text-color)] text-[13px] font-space-mono font-bold px-4 py-2">Accesibilidad</h2>
        </div>
        <div className="flex justify-between px-2 py-1">
          <h2 className="text-[var(--app-text-color)] text-[length:var(--app-font-size-fourth)] font-space-mono font-bold px-4 py-1">Tamaño de letra</h2>
          <ButtonGroup variant="outlined" aria-label="outlined button group" sx={{ borderColor: "var(--app-button-color)", borderRadius: "8px" }}>
            <Button sx={{ color: "var(--app-icon-color)", borderColor: "var(--app-button-color)", fontFamily: 'Space Mono, monospace', fontSize: "var(--app-font-size-fifth)" }}>
              <AddIcon sx={{ fontSize: "16px", marginRight: "4px" }} />
            </Button>
            <Button sx={{ color: "var(--app-icon-color)", borderColor: "var(--app-button-color)", fontFamily: 'Space Mono, monospace', fontSize: "var(--app-font-size-fifth)" }}>
              <RemoveIcon sx={{ fontSize: "16px", marginRight: "4px" }} />
            </Button>
          </ButtonGroup>
        </div>
        <div className="flex justify-between px-2 py-1">
          <h2 className="text-[var(--app-text-color)] text-[length:var(--app-font-size-fourth)] font-space-mono font-bold px-4 py-1">Alto contraste</h2>
          <Switch {...{ color: "default" }} />
        </div>
    </Menu>
    </div>
  );
}