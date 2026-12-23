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
import { fieldSx } from "../components/inputStyles";
import { formatDate } from "../utils/dates";
import { usePageTitle } from "../hooks/usePageTitle";
import { apiErrorMessage } from "../utils/apiErrors";

// Mismo límite que el backend (core/validators.py)
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;


export default function Profile() {
    usePageTitle("Mi cuenta");
    const { user, setUser } = useAuth();
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const navigate = useNavigate();
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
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
        if (file.size > MAX_PHOTO_SIZE) {
            setSaveError("La foto no puede pesar más de 5 MB.");
            event.target.value = ""; // permite volver a elegir el mismo archivo
            return;
        }
        setSaveError(null);
        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
        setAvatarFile(file);
        setAvatarPreview(URL.createObjectURL(file));
    };
    const handleSave = async () => {
        setSaving(true);
        setSaveError(null);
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
            setSaveError(apiErrorMessage(error, "No se pudo guardar el perfil. Intenta de nuevo."));
        } finally {
            setSaving(false);
    }
    };
    const handleCancel = () => {
        setSaveError(null);
        resetAvar();
        setEditing(false);
    }
    return (
        // Móvil y tablet: perfil, luego Obras y Actividad, y la página hace scroll. Escritorio (lg): dos columnas.
        <div className="h-full w-full overflow-y-auto p-3 sm:p-6 box-border lg:overflow-hidden">
            <h1 className="sr-only">Mi cuenta</h1>
            <div className="flex w-full flex-col gap-4 lg:h-full lg:flex-row lg:overflow-hidden">
                <div className="flex min-w-0 flex-col lg:flex-[2]">
                    <div className="flex flex-col border-[1.5px] border-box border-[var(--app-border-color)] p-4 rounded-xl gap-1 lg:h-full lg:overflow-y-auto">
                        <div className="flex flex-col items-center gap-4 p-2 sm:flex-row sm:gap-8">
                            <ButtonBase
                            component="label"
                            role={undefined}
                            tabIndex={-1}
                            aria-label="Cambiar foto de perfil"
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
                            <InputBox name="Nombre de usuario" label="name" type="text" value={user ? `${user.first_name} ${user.last_name}`.trim() : ''} isDisabled onChange={()=>null}
                                validate={true}/>
                        </div>
                        <div className="flex flex-col items-center p-2 gap-4">
                            <InputBox name="Correo electrónico" label="email" type="email" value={user?.email || ' '} onChange={()=>null} isDisabled 
                            validate={true}/>
                            <InputBox name="Fecha de registro" label="date" type="text" value={formatDate(user?.created_at, '')} onChange={()=>null} isDisabled 
                            validate={true}/>
                            <div className="flex flex-col w-full">
                            <label
                                htmlFor={"description"}
                                className="ml-4 text-[var(--app-font-color-primary)] font-space-mono text-[15px]"
                            >
                                Descripción
                            </label>
                            <TextField
                            id="description"
                            disabled={!editing}
                            value={editing ? description : user?.description || ''}
                            onChange={(e) => setDescription(e.target.value)}
                            multiline
                            rows={4}
                            variant="outlined"
                            fullWidth
                            placeholder="Escribe tu comentario aquí..."
                            slotProps={{htmlInput: {maxLength: 400}}}
                            sx={fieldSx(false)} // mismo estilo que InputBox, también deshabilitado y en modo oscuro
                            />
                            </div>
                        </div>
                        {saveError && (
                            <p role="alert" className="text-center font-space-mono text-[13px] text-[var(--app-input-rejected-color)]">{saveError}</p>
                        )}
                        <div className="flex flex-row flex-wrap items-center justify-center gap-4 p-2">
                            <Buttons text={editing ?(saving ? "Guardando..." : "Guardar cambios") : "Editar perfil"} onClick={editing ? handleSave : startEditing} />
                            <Buttons text={editing ? "Cancelar" : "Actualizar Contraseña"} onClick={editing ? handleCancel : () => {navigate('/recover/identify')}} />
                        </div>
                    </div>
                </div>
                <div className="flex min-w-0 flex-col gap-4 lg:flex-[2]">
                    <div className="h-[24rem] border-[1.5px] border-box border-[var(--app-border-color)] overflow-hidden rounded-xl lg:h-1/2">
                    <SmallLists
                        name="Obras"
                        description="Obras que sigues."
                        values={subscriptionItems}
                        onClick={(siteId) => navigate(`/works/${siteId}`)}
                        emptyMessage={subscriptionsEmptyMessage}
                        footer={loadMoreFooter(subscriptions)}
                        icon={<BookmarkBorderIcon sx={{ color: "var(--app-background-color)", fontSize: "26px" }} />}
                    />
                    </div>
                    <div className="h-[24rem] border-[1.5px] border-box border-[var(--app-border-color)] overflow-hidden rounded-xl lg:h-1/2">
                    <SmallLists
                        name="Actividad"
                        description="Mis comentarios recientes."
                        values={activityItems}
                        onClick={openCommentedSite}
                        emptyMessage={activityEmptyMessage}
                        footer={loadMoreFooter(activity)}
                        icon={<LibraryBooksIcon sx={{ color: "var(--app-background-color)", fontSize: "26px" }} />}
                    />
                    </div>
                </div>
            </div>
        </div>
    );
}