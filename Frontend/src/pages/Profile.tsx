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
import { useAuth } from "../hooks/useAuth";
import { editProfile } from "../services/accountsServices";
import { getUserComments, getUserSubscriptions } from "../services/participationServices";
import { usePaginatedList } from "../hooks/usePaginatedList";

const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });

export default function Profile() {
    const { user, setUser } = useAuth();
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const navigate = useNavigate();
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [description, setDescription] = useState('');
    const  avatarSrc = avatarPreview ?? user?.profile_photo ?? undefined;

    // Obras suscritas e historial de comentarios: solo ciudadanos (a un administrador el backend responde 403)
    const isCitizen = user?.role === "citizen";
    const subscriptions = usePaginatedList(getUserSubscriptions, isCitizen);
    const activity = usePaginatedList(getUserComments, isCitizen);

    // Una suscripción por obra: la fila usa el id de la obra y el clic la abre directamente
    const subscriptionItems = isCitizen
        ? subscriptions.items.map((subscription) => ({
            id: subscription.construction_site.id,
            name: subscription.construction_site.name,
            description: `Suscrito desde ${formatDate(subscription.created_at)}`,
        }))
        : [];
    const subscriptionsEmptyMessage =
        !isCitizen ? "Las suscripciones a obras son solo para ciudadanos."
        : subscriptions.error ? "No se pudieron cargar tus obras. Intenta de nuevo más tarde."
        : "Aún no sigues ninguna obra.";

    const activityItems = isCitizen
        ? activity.items.map((comment) => ({
            id: comment.id,
            name: `${comment.construction_site.name} · ${formatDate(comment.published_at)}`,
            description: comment.text,
        }))
        : [];
    const activityEmptyMessage =
        !isCitizen ? "El historial de comentarios es solo para ciudadanos."
        : activity.error ? "No se pudo cargar tu actividad. Intenta de nuevo más tarde."
        : "Aún no has comentado ninguna obra.";

    // onClick recibe el id del comentario: se busca su obra para abrirla
    const openCommentedSite = (commentId: number) => {
        const comment = activity.items.find((item) => item.id === commentId);
        if (comment) navigate(`/works/${comment.construction_site.id}`);
    };

    const loadMoreFooter = (list: { hasMore: boolean; loadMore: () => void; loadingMore: boolean }) =>
        isCitizen && list.hasMore && (
            <div className="flex justify-center pb-3">
                <ButtonBase
                onClick={list.loadMore}
                disabled={list.loadingMore}
                className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-link-color)] px-3 py-1 rounded-lg"
                >
                    {list.loadingMore ? "Cargando..." : "Ver más"}
                </ButtonBase>
            </div>
        );
    const startEditing = () => {
        setEditing(true);
        setDescription(user?.description ?? '');
    }
    const resetAvar = () => {
        if(avatarPreview) URL.revokeObjectURL(avatarPreview);
        setAvatarFile(null);
        setAvatarPreview(null);
    }

    const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
        setAvatarFile(file);
        setAvatarPreview(URL.createObjectURL(file));
    };
    const handleSave = async () => {
        setSaving(true);
        try{
            const updated = await editProfile({
                description: description,
                ...(avatarFile && { profile_photo: avatarFile })
            });
            setUser(updated);
            resetAvar();
            setEditing(false);
        } catch (error) {
            console.error("Error updating profile:", error);
        } finally {
            setSaving(false);
    }
    };
    const handleCancel = () => {
        resetAvar();
        setEditing(false);
    }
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
                            <InputBox name="Nombre de usuario" label="name" type="text" value={user?.first_name+' '+user?.last_name} isDisabled onChange={()=>null}
                                validate={true}/>
                        </div>
                        <div className="flex flex-col items-center p-2 gap-4">
                            <InputBox name="Correo electrónico" label="email" type="email" value={user?.email || ' '} onChange={()=>null} isDisabled 
                            validate={true}/>
                            <InputBox name="Fecha de registro" label="date" type="date" value={user?.created_at || ' '} onChange={()=>null} isDisabled 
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
                            value={editing ? description : user?.description || ''}
                            onChange={(e) => setDescription(e.target.value)}
                            multiline
                            rows={4}
                            variant="outlined"
                            fullWidth
                            placeholder="Escribe tu comentario aquí..."
                            slotProps={{htmlInput: {maxLength: 400}}}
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
                            <Buttons text={editing ?(saving ? "Guardando..." : "Guardar cambios") : "Editar perfil"} onClick={editing ? handleSave : startEditing} />
                            <Buttons text={editing ? "Cancelar" : "Actualizar Contraseña"} onClick={editing ? handleCancel : () => {navigate('/recover/identify')}} />
                        </div>
                    </div>
                </div>
                <div className="flex min-w-0 flex-[2] flex-col gap-4">
                    <div className="h-1/2 border-[1.5px] border-box border-[var(--app-border-color)] overflow-hidden rounded-xl">
                    <SmallLists
                        name="Obras"
                        description="Obras que sigues."
                        values={subscriptionItems}
                        onClick={(siteId) => navigate(`/works/${siteId}`)}
                        emptyMessage={subscriptionsEmptyMessage}
                        footer={loadMoreFooter(subscriptions)}
                        icon={<BookmarkBorderIcon sx={{ color: "#ffffff", fontSize: "26px" }} />}
                    />
                    </div>
                    <div className="h-1/2 border-[1.5px] border-box border-[var(--app-border-color)] overflow-hidden rounded-xl">
                    <SmallLists
                        name="Actividad"
                        description="Mis comentarios recientes."
                        values={activityItems}
                        onClick={openCommentedSite}
                        emptyMessage={activityEmptyMessage}
                        footer={loadMoreFooter(activity)}
                        icon={<LibraryBooksIcon sx={{ color: "var(--app-icon-list-color)", fontSize: "26px" }} />}
                    />
                    </div>
                </div>
            </div>
        </main>
    );
}