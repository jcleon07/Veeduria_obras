import Buttons from "../components/Buttons";
import InputBox from "../components/InputBox";
import { useNavigate } from "react-router-dom";
import SmallLists from "../components/SmallLists";
import { BookmarkBorderIcon,
    LibraryBooksIcon,
    FileUploadIcon } from "../utils/Icons";
import Avatar from '@mui/material/Avatar';
import { useState } from "react";
import { ButtonBase, TextField } from "@mui/material";

export default function Profile() {
    const navigate = useNavigate();
    const [editing, setEditing] = useState<boolean | null>(null);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    // const [date, setDate] = useState('');
    const [avatarSrc, setAvatarSrc] = useState<string | undefined>(undefined);
    const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
        if (file) {
        // Read the file as a data URL
        const reader = new FileReader();
        reader.onload = () => {
            setAvatarSrc(reader.result as string);
        };
        reader.readAsDataURL(file);
        }
    };

    return (
        <main className="h-full w-full p-6 box-border">
            <div className="flex h-full w-full gap-4 overflow-hidden">
                <div className="flex min-w-0 flex-[2] flex-col">
                    <div className="flex h-full flex-col border-[1.5px] border-box border-[var(--app-border-color)] p-4 rounded-xl gap-1">
                        <div className="flex flex-row items-center gap-8 p-2">
                            <ButtonBase
                            component="label"
                            role={undefined}
                            tabIndex={-1}
                            aria-label="Avatar image"
                            disabled={editing ? false : true}
                            sx={{
                                borderRadius: '100px',
                                '&:has(:focus-visible)': {
                                    outline: '1px solid',
                                    outlineOffset: '2px',
                                },
                                position: 'relative',
                                height: 120,
                                width: 120,

                            }}
                            >
                            <Avatar
                            alt="Foto de perfil"
                            src={avatarSrc}
                            sx={{ width: 120, height: 120, border: '1.5px solid var(--app-border-color)' }}
                            />
                            {editing && (
                            <div className="absolute">
                                <FileUploadIcon
                                sx={{
                                    
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    display: 'flex',
                                    color: 'var(--app-icon-color)',
                                    backgroundColor: 'var(--app-icon-selected-color)',
                                    borderRadius: '50%',
                                    height: 50,
                                    width: 50,
                                    p: 0.5,
                                    '&:hover': {
                                        backgroundColor: 'var(--app-icon-hover-color)',
                                        cursor: 'pointer',
                                    },
                                }}
                                />
                                <input
                                    type="file"
                                    accept="image/*"
                                    style={{
                                    border: 0,
                                    clipPath: 'inset(50%)',
                                    height: '1px',
                                    margin: '-1px',
                                    overflow: 'hidden',
                                    padding: 0,
                                    position: 'absolute',
                                    whiteSpace: 'nowrap',
                                    width: '1px',
                                    }}
                                    onChange={handleAvatarChange}
                                />  
                            </div>    
                            )}
                            </ButtonBase>
                            <InputBox name="Nombre de usuario" label="name" type="text" value={name} onChange={setName} isDisabled={!editing} maxLength={40}
                                validate={true}/>
                        </div>
                        <div className="flex flex-col items-center p-2 gap-4">
                            <InputBox name="Correo electrónico" label="email" type="email" value="ejemplo@correo.com" onChange={()=>null} isDisabled 
                            validate={true}/>
                            <InputBox name="Fecha de registro" label="date" type="date" value="01-01-2023" onChange={()=>null} isDisabled 
                            validate={true}/>
                            <div className="flex flex-col w-full">
                            <label
                                htmlFor={"description"}
                                className="ml-4 text-[var(--app-font-color-primary)] font-space-mono text-[15px]"
                            >
                                Descripción
                            </label>
                            <TextField
                            id="filled-multiline-static"
                            disabled={!editing}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            multiline
                            rows={4}
                            variant="outlined"
                            fullWidth
                            placeholder="Escribe tu comentario aquí..."
                            slotProps={{htmlInput: {maxLength: 200}}}
                            sx={{
                                fontFamily: 'Space Mono',
                                "& .MuiOutlinedInput-root": {
                                    borderRadius: "12px",
                                    color: "var(--app-font-color-primary)",
                                    fontFamily: "var(--app-font-family)",
                                    fontSize: "15px",
                                },
                                "& .MuiOutlinedInput-input::placeholder": {
                                    color: "var(--app-font-color-primary)",
                                    opacity: 1,
                                },
                                "& .MuiOutlinedInput-notchedOutline": {
                                    borderRadius: "12px",
                                    borderColor: "var(--app-input-color)",
                                    
                                },
                                
                            }}
                            />
                            </div>
                        </div>
                        <div className="flex flex-row items-center justify-center gap-4 p-2">
                            <Buttons text={editing ? "Guardar cambios" : "Editar perfil"} onClick={() => setEditing((current) => !current)} />
                            <Buttons text="Actualizar Contraseña" onClick={() => {navigate('/recover/identify')}} />
                        </div>
                    </div>
                </div>
                <div className="flex min-w-0 flex-[2] flex-col gap-4">
                    <div className="h-1/2 border-[1.5px] border-box border-[var(--app-border-color)] overflow-hidden rounded-xl">
                    <SmallLists
                        name="Obras"
                        description="Tus obras guardadas."
                        values={[0, 1, 2, 3, 4, 5, 6]}
                        onClick={(value) => navigate(`/works/${value}`)}
                        icon={<BookmarkBorderIcon sx={{ color: "#ffffff", fontSize: "26px" }} />}
                    />
                    </div>
                    <div className="h-1/2 border-[1.5px] border-box border-[var(--app-border-color)] overflow-hidden rounded-xl">
                    <SmallLists
                        name="Actividad"
                        description="Mi actividad reciente."
                        values={[0, 1, 2, 3, 4, 5, 6]}
                        onClick={(value) => navigate(`/petition/${value}`)}
                        icon={<LibraryBooksIcon sx={{ color: "var(--app-icon-list-color)", fontSize: "26px" }} />}
                    />
                    </div>
                </div>
            </div>
        </main>
    );
}