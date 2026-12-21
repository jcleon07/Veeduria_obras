import type { ReactNode } from "react";
import Menu from "@mui/material/Menu";
import Button from "@mui/material/Button";
import { StarIcon, CommentIcon, FolderOpenIcon, EditSquareIcon, DeleteIcon, FileDownloadIcon, DonutLargeIcon, BookmarkBorderIcon, BookmarkIcon, GavelIcon } from "../utils/Icons";
import { useAuth } from '../hooks/useAuth';

type Role = "administrator" | "citizen" | "GUEST";

type WorkOptionsMenuProps = {
  anchorEl: null | HTMLElement;
  setAnchorEl: (value: null | HTMLElement) => void;
  setOpenRatingDialog: (value: boolean) => void;
  setOpenCommentDialog: (value: boolean) => void;
  // Opcionales mientras esas funciones no estén implementadas
  onEdit?: () => void;
  onDelete?: () => void;
  onExport?: () => void;
  onPetition?: () => void;
  onFavorite?: () => void;
  isFavorite?: boolean;   // true: la opción dice "Quitar de favoritos"
};

type MenuOption = {
  label: string;
  icon: ReactNode;
  roles: Role[];          // roles que ven esta opción
  onClick?: () => void;
};

type MenuSection = {
  title: string;
  icon: ReactNode;
  options: MenuOption[];
};

const iconSx = { color: "var(--app-icon-color)", fontSize: "24px" };
const sectionIconSx = { color: "var(--app-icon-color)", fontSize: "20px" };

const buttonSx = {
  color: "var(--app-icon-color)",
  fontFamily: 'Space Mono, monospace',
  fontSize: "var(--app-font-size-fifth)",
  textTransform: "none",
  gap: 1,
  width: "100%",
  justifyContent: "flex-start",
  '&:hover': {
    backgroundColor: 'var(--app-list-hover-color)',
    transform: 'scale(1.02)',
  },
};

export default function WorkOptionsMenu({
  anchorEl, setAnchorEl, setOpenCommentDialog, setOpenRatingDialog,
  onEdit, onDelete, onExport, onPetition, onFavorite, isFavorite = false,
}: WorkOptionsMenuProps) {
  const { user } = useAuth();
  const role: Role = user?.role ?? "GUEST";

  const handleClose = () => setAnchorEl(null);

  // Permisos por rol (el backend también los valida: ocultar un botón no reemplaza esa validación)
  // - Administrador: editar y eliminar (exclusivo)
  // - Ciudadano: exportar la ficha, descargar el derecho de petición, calificar, comentar y favoritos
  //   (los PDF de documents/ y la participación son solo para ciudadanos en el backend)
  // - Invitado: nada (debe iniciar sesión)
  const sections: MenuSection[] = [
    {
      title: "Archivo",
      icon: <FolderOpenIcon sx={sectionIconSx} />,
      options: [
        { label: "Editar obra", icon: <EditSquareIcon sx={iconSx} />, roles: ["administrator"], onClick: onEdit },
        { label: "Eliminar obra", icon: <DeleteIcon sx={iconSx} />, roles: ["administrator"], onClick: onDelete },
        { label: "Exportar obra", icon: <FileDownloadIcon sx={iconSx} />, roles: ["citizen"], onClick: onExport },
        { label: "Descargar derecho de petición", icon: <GavelIcon sx={iconSx} />, roles: ["citizen"], onClick: onPetition },
      ],
    },
    {
      title: "Acciones",
      icon: <DonutLargeIcon sx={sectionIconSx} />,
      options: [
        { label: "Agregar calificación", icon: <StarIcon sx={iconSx} />, roles: ["citizen"], onClick: () => setOpenRatingDialog(true) },
        { label: "Agregar comentario", icon: <CommentIcon sx={iconSx} />, roles: ["citizen"], onClick: () => setOpenCommentDialog(true) },
        isFavorite
          ? { label: "Quitar de favoritos", icon: <BookmarkIcon sx={iconSx} />, roles: ["citizen"], onClick: onFavorite }
          : { label: "Agregar a favoritos", icon: <BookmarkBorderIcon sx={iconSx} />, roles: ["citizen"], onClick: onFavorite },
      ],
    },
  ];

  // Solo las opciones del rol actual; las secciones que quedan vacías no se muestran
  const visibleSections = sections
    .map((section) => ({ ...section, options: section.options.filter((option) => option.roles.includes(role)) }))
    .filter((section) => section.options.length > 0);

  return (
    <Menu
      id="work-options-menu"
      anchorEl={anchorEl}
      open={Boolean(anchorEl)}
      onClose={handleClose}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      transformOrigin={{ vertical: "top", horizontal: "right" }}
      sx={{
        '& .MuiPaper-root': {
          backgroundColor: 'var(--app-background-color)',
          color: 'var(--app-font-color-primary)',
          borderRadius: '8px',
        },
      }}
    >
      {visibleSections.map((section) => (
        <div key={section.title}>
          <div className="flex items-center py-1 px-2">
            {section.icon}
            <h2 className="text-[var(--app-font-color-primary)] text-[13px] font-space-mono font-bold px-4 py-2">
              {section.title}
            </h2>
          </div>
          <div className="flex flex-col gap-2 px-2 py-1">
            {section.options.map((option) => (
              <Button
                key={option.label}
                onClick={() => { handleClose(); option.onClick?.(); }}
                sx={buttonSx}
              >
                {option.icon}
                {option.label}
              </Button>
            ))}
          </div>
        </div>
      ))}
    </Menu>
  );
}
