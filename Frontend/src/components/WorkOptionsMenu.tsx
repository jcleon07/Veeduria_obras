import { Menu} from "@mui/material";
import Button from "@mui/material/Button";
import { StarIcon, CommentIcon, FolderOpenIcon, EditSquareIcon, DeleteIcon, FileDownloadIcon, DonutLargeIcon, BookmarkBorderIcon } from "../utils/Icons";

type SettingsMenuProps = {
  anchorEl: null | HTMLElement;
  setAnchorEl: (value: null | HTMLElement) => void;
  setOpenRatingDialog: (value: boolean) => void;
  setOpenCommentDialog: (value: boolean) => void;
};

export default function WorkOptionsMenu({ anchorEl, setAnchorEl, setOpenCommentDialog, setOpenRatingDialog }: SettingsMenuProps) {
    const open = Boolean(anchorEl);
    const handleClose = () => {
        setAnchorEl(null);
    };
    return (
        <div className="flex flex-col">
        <Menu
        id='settings-menu'
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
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
        }
        }}
        >
        <div className="flex items-center py-1 px-2">
            <FolderOpenIcon sx={{ color: "var(--app-icon-color)", fontSize: "20px" }} />
            <h2 className="text-[var(--app-text-color)] text-[13px] font-space-mono font-bold px-4 py-2">Archivo</h2>
        </div>
        <div className="flex flex-col gap-2 px-2 py-1">
            <Button onClick={() => {handleClose();}} 
            sx={{ color: "var(--app-icon-color)", 
                borderColor: "var(--app-button-color)", 
                fontFamily: 'Space Mono, monospace', 
                fontSize: "var(--app-font-size-fifth)",
                gap: 1,
                width: "100%",
                justifyContent: "flex-start",
                '&:hover': {
                    backgroundColor: 'var(--app-list-hover-color)',
                    transform: 'scale(1.02)',
                }   
            }}
            >
                <EditSquareIcon sx={{ color: "#000000", fontSize: "24px" }} />
                Editar obra
            </Button>
            <Button onClick={() => {handleClose();}} 
            sx={{ color: "var(--app-icon-color)", 
                borderColor: "var(--app-button-color)", 
                fontFamily: 'Space Mono, monospace', 
                fontSize: "var(--app-font-size-fifth)",
                gap: 1,
                width: "100%",
                justifyContent: "flex-start",
                '&:hover': {
                    backgroundColor: 'var(--app-list-hover-color)',
                    transform: 'scale(1.02)',
                }}}
            >
                <DeleteIcon sx={{ color: "#000000", fontSize: "24px" }} />
                Eliminar obra
            </Button>
            <Button onClick={() => {handleClose();}} 
            sx={{ color: "var(--app-icon-color)", 
                borderColor: "var(--app-button-color)", 
                fontFamily: 'Space Mono, monospace', 
                fontSize: "var(--app-font-size-fifth)",
                gap: 1,
                width: "100%",
                justifyContent: "flex-start",
                '&:hover': {
                    backgroundColor: 'var(--app-list-hover-color)',
                    transform: 'scale(1.02)',
                }}}
            >
                <FileDownloadIcon sx={{ color: "#000000", fontSize: "24px" }} />
                Exportar obra
            </Button>
        </div>
        <div className="flex items-center py-1 px-2">
            <DonutLargeIcon sx={{ color: "var(--app-icon-color)", fontSize: "20px" }} />
            <h2 className="text-[var(--app-text-color)] text-[13px] font-space-mono font-bold px-4 py-2">Acciones</h2>
        </div>
        <div className="flex flex-col gap-2 px-2 py-1">
            <Button onClick={() =>  {handleClose(); setOpenRatingDialog(true);}} 
            sx={{ color: "var(--app-icon-color)", 
                borderColor: "var(--app-button-color)", 
                fontFamily: 'Space Mono, monospace', 
                fontSize: "var(--app-font-size-fifth)",
                gap: 1,
                width: "100%",
                justifyContent: "flex-start",
                '&:hover': {
                    backgroundColor: 'var(--app-list-hover-color)',
                    transform: 'scale(1.02)',
                }}}
            >
                <StarIcon sx={{ color: "#000000", fontSize: "24px" }} />
                Agregar calificación
            </Button>
            <Button onClick={() => {handleClose(); setOpenCommentDialog(true);}}
                sx={{ color: "var(--app-icon-color)", 
                borderColor: "var(--app-button-color)", 
                fontFamily: 'Space Mono, monospace', 
                fontSize: "var(--app-font-size-fifth)",
                gap:1,
                width: "100%",
                justifyContent: "flex-start",
                '&:hover': {
                backgroundColor: 'var(--app-list-hover-color)',
                transform: 'scale(1.02)',
                }}}>
                <CommentIcon sx={{ color: "#000000", fontSize: "24px" }} />
                Agregar comentario
            </Button>
            <Button onClick={() => {handleClose();}} 
                sx={{ color: "var(--app-icon-color)", 
                borderColor: "var(--app-button-color)", 
                fontFamily: 'Space Mono, monospace', 
                fontSize: "var(--app-font-size-fifth)",
                gap:1,
                width: "100%",
                justifyContent: "flex-start",
                '&:hover': {
                backgroundColor: 'var(--app-list-hover-color)',
                transform: 'scale(1.02)',
                }}}>
                <BookmarkBorderIcon sx={{ color: "#000000", fontSize: "24px" }} />
                Agregar a favoritos
            </Button>
        </div>
        </Menu>
        </div>
    );
}