import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { validateBudget, validateEntry } from "../utils/validate";
import { ArrowBackIosIcon } from "../utils/Icons";
import InputBox from "../components/InputBox";
import Button from "@mui/material/Button";
import logo from "../assets/logo.svg";
import type { SiteType, SiteStatus, GeometryKind, Locality, ResponsibleEntity, Contractor } from "../types/api.types";
import SelectBox, { type SelectOption } from "../components/SelectBox";
import AutocompleteBox from "../components/AutocompleteBox";
import { createSite, getContractors, getEntities, getLocalities, getSingleSite, updateSite } from "../services/sitesServices";
import { EMPTY_ROW, rowsToPoints, toGeoJSON, toLatLngs, validateLat, validateLng, type CoordRow } from "../utils/geometry";
import Buttons from "../components/Buttons";
import { usePageTitle } from "../hooks/usePageTitle";

const SITE_TYPE_LABELS: Record<SiteType, string> = {
    ROAD: "Vial",
    BUILDING: "Edificación",
};
const SITE_STATUS_LABELS: Record<SiteStatus, string> = {
    PLANNED: "Planificada",
    IN_PROGRESS: "En progreso",
    SUSPENDED: "Suspendida",
    FINISHED: "Finalizada"
};
const GEOMETRY_KIND_LABELS: Record<GeometryKind, string> = {
    POINT: "Punto",
    LINE: "Línea"
};
// Opciones para SelectBox a partir de los diccionarios de etiquetas
function toOptions<K extends string>(labels: Record<K, string>): SelectOption[] {
    return (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));
}
const TYPE_OPTIONS = toOptions(SITE_TYPE_LABELS);
const STATUS_OPTIONS = toOptions(SITE_STATUS_LABELS);
const GEOMETRY_KIND_OPTIONS = toOptions(GEOMETRY_KIND_LABELS);

// Errores del backend: un 400 llega como { campo: ["mensaje"] } o ["mensaje"]
function formatApiError(error: unknown): string {
    if (isAxiosError(error) && error.response) {
        const { status, data } = error.response;
        if (status === 401 || status === 403) return "Necesitas una cuenta de administrador para crear o editar obras.";
        if (status === 404) return "La obra ya no existe.";
        if (status === 400 && data && typeof data === "object") return Object.values(data).flat().join(" ");
    }
    return "No se pudo guardar la obra. Intenta de nuevo.";
}

// Crear (/new-work) o editar (/works/:id/edit) una obra: el mismo formulario.
// Al editar no se cambia el avance ni la fecha estimada de entrega: solo cambian al registrar avance (BR-22).
export default function AddNewWork() {
    const { id } = useParams();
    const editId = id ? Number(id) : null;
    const isEdit = editId !== null;
    usePageTitle(isEdit ? "Editar obra" : "Agregar obra");
    const navigate = useNavigate();
    // Solo al editar: mientras carga la obra y si no existe
    const [loadingSite, setLoadingSite] = useState(isEdit);
    const [siteNotFound, setSiteNotFound] = useState(false);
    const [name, setName] = useState('');
    const [validName, setValidName] = useState<boolean | null>(null);
    const [description, setDescription] = useState('');
    const [validDescription, setValidDescription] = useState<boolean | null>(null);
    const [type, setType] = useState<SiteType | "">("");
    const [status, setStatus] = useState<SiteStatus | "">("");
    const [geometryKind, setGeometryKind] = useState<GeometryKind | "">("");
    // Una fila por punto: un punto tiene 1 fila y una línea arranca con 2 (mínimo del backend)
    const [coords, setCoords] = useState<CoordRow[]>([]);
    const handleGeometryKindChange = (value: string) => {
        const kind = value as GeometryKind | "";
        setGeometryKind(kind);
        setCoords(kind === "POINT" ? [EMPTY_ROW] : kind === "LINE" ? [EMPTY_ROW, EMPTY_ROW] : []);
    };
    const updateCoord = (index: number, field: keyof CoordRow, value: string) =>
        setCoords((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
    const addPoint = () => setCoords((prev) => [...prev, EMPTY_ROW]);
    const removePoint = (index: number) => setCoords((prev) => prev.filter((_, i) => i !== index));

    // Catálogos del backend. Al POST se envía solo el id de cada uno.
    const [localities, setLocalities] = useState<Locality[]>([]);
    const [entities, setEntities] = useState<ResponsibleEntity[]>([]);
    const [contractors, setContractors] = useState<Contractor[]>([]);
    const [catalogError, setCatalogError] = useState(false);
    const [localityId, setLocalityId] = useState<number | "">("");
    // El Autocomplete necesita el objeto completo para mostrar la opción elegida
    const [entity, setEntity] = useState<ResponsibleEntity | null>(null);
    const [contractor, setContractor] = useState<Contractor | null>(null); // opcional: null = sin contratista

    const [dataSource, setDataSource] = useState('');
    const [validDataSource, setValidDataSource] = useState<boolean | null>(null);
    // Opcionales: vacío = "Sin dato" (se envía null)
    const [budget, setBudget] = useState('');
    const [startDate, setStartDate] = useState('');
    const [contractualEndDate, setContractualEndDate] = useState('');
    // Solo se fija al crear la obra; después cambia únicamente al registrar avance (BR-22)
    const [estimatedEndDate, setEstimatedEndDate] = useState('');
    // BR-15: una obra en progreso debe tener fecha de inicio
    const missingStartDate = status === "IN_PROGRESS" && startDate === "";
    // Fechas YYYY-MM-DD: comparar el texto las ordena. Sin fecha de inicio no hay restricción.
    const endsBeforeStart = (end: string) => startDate !== "" && end !== "" && end < startDate;

    useEffect(() => {
        let ignore = false;
        Promise.all([getLocalities(), getEntities(), getContractors()])
            .then(async ([locs, ents, cons]) => {
                if (ignore) return;
                setLocalities(locs);
                setEntities(ents);
                setContractors(cons);
                if (editId === null) return;
                // Editar: llenar el formulario con la obra. Entidad y contratista se toman del catálogo
                // (el Autocomplete compara objetos y necesita el mismo que está en sus opciones).
                try {
                    const site = await getSingleSite(editId);
                    if (ignore) return;
                    setName(site.name);
                    setDescription(site.description);
                    setDataSource(site.data_source);
                    setType(site.type);
                    setStatus(site.status);
                    setGeometryKind(site.geometry_kind);
                    setCoords(toLatLngs(site.geometry).map(([lat, lng]) => ({ lat: String(lat), lng: String(lng) })));
                    setLocalityId(site.locality.id);
                    setEntity(ents.find((e) => e.id === site.responsible_entity.id) ?? null);
                    setContractor(site.contractor ? cons.find((c) => c.id === site.contractor!.id) ?? null : null);
                    setBudget(site.budget === null ? "" : String(site.budget));
                    setStartDate(site.start_date ?? "");
                    setContractualEndDate(site.contractual_end_date ?? "");
                } catch {
                    if (!ignore) setSiteNotFound(true);
                } finally {
                    if (!ignore) setLoadingSite(false);
                }
            })
            .catch(() => {
                if (ignore) return;
                setCatalogError(true);
                setLoadingSite(false);
            });
        return () => { ignore = true; };
    }, [editId]);

    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const handleSubmit = async () => {
        if (submitting) return; // evita crear la obra dos veces con doble clic
        // Marca en rojo los campos de texto obligatorios que estén vacíos
        setValidName(validateEntry(name));
        setValidDescription(validateEntry(description));
        setValidDataSource(validateEntry(dataSource));
        const points = rowsToPoints(coords); // null si hay coordenadas vacías o fuera de Bogotá
        if (
            !validateEntry(name) || !validateEntry(description) || !validateEntry(dataSource)
            || type === "" || status === "" || geometryKind === "" || !points
            || localityId === "" || entity === null
            || (budget !== "" && !validateBudget(budget))
            || missingStartDate || endsBeforeStart(contractualEndDate) || (!isEdit && endsBeforeStart(estimatedEndDate))
        ) {
            setSubmitError("Revisa los campos obligatorios y los marcados en rojo.");
            return;
        }
        // Después del return, TypeScript ya sabe que estos valores no están vacíos
        setSubmitting(true);
        setSubmitError(null);
        const fields = {
            name: name.trim(),
            description: description.trim(),
            type,
            status,
            geometry_kind: geometryKind,
            geometry: toGeoJSON(geometryKind, points),
            locality: localityId,
            responsible_entity: entity.id,
            contractor: contractor?.id ?? null,
            data_source: dataSource.trim(),
            budget: budget === "" ? null : Number(budget.trim().replace(",", ".")),
            start_date: startDate || null,
            contractual_end_date: contractualEndDate || null,
        };
        try {
            if (editId !== null) {
                await updateSite(editId, fields);
                navigate(`/works/${editId}`, { replace: true }); // "Atrás" no vuelve al formulario
            } else {
                await createSite({ ...fields, estimated_end_date: estimatedEndDate || null });
                navigate('/works');
            }
        } catch (error) {
            setSubmitError(formatApiError(error));
        } finally {
            setSubmitting(false);
        }
    };

    if (loadingSite) return <p role="status" className="m-auto font-space-mono">Cargando obra...</p>;
    if (siteNotFound) return <p className="m-auto font-space-mono">No se encontró la obra.</p>;

    return(
        // Como Registro: en móvil sin cuadro, campos uno debajo del otro y la página hace scroll.
        // Desde sm: el cuadro centrado, con el formulario de dos columnas y su propio scroll.
        <div className="flex h-full w-full items-start justify-center overflow-y-auto sm:items-center sm:overflow-hidden sm:p-4">
            <div className="flex w-full flex-col px-4 py-6 sm:h-170 sm:max-h-full sm:max-w-300 sm:flex-1 sm:rounded-3xl sm:border-[1.5px] sm:border-[var(--app-border-color)] sm:p-1">
                <div className="flex justify-start items-center flex-row">
                    <Button
                    onClick={() => navigate(-1)}
                    sx={{
                        minWidth: 0,
                        padding: 1,
                        borderRadius: 20,
                        color: "var(--app-icon-color)",
                        fontFamily: '"Space Mono", monospace',
                        fontSize: "var(--app-font-size-third)",
                        fontWeight: 400,
                        textTransform: "none",
                        "&:hover": { backgroundColor: "var(--app-icon-hover-color)" },
                    }}
                    >
                        <ArrowBackIosIcon sx={{ color: "var(--app-icon-color)", fontSize: "22px" }} />
                        Atras
                    </Button>
                </div>
                <div className="flex flex-row items-center justify-center gap-2">
                        <img className="h-15 w-15 md:h-15 md:w-15" 
                        src={logo} 
                        alt="Logo"
                        style={{ filter: "var(--app-logo-filter)" }}/>
                        <h1 className="p-2 text-[var(--app-font-color-primary)] font-space-mono font-bold text-[length:var(--app-font-size-second)]">
                            {isEdit ? "Editar obra" : "Agrega una obra nueva"}
                        </h1>
                </div>
                <div className="flex flex-col gap-4 py-4 sm:p-4 sm:flex-1 sm:min-h-0 sm:overflow-y-auto">
                    <div className="flex w-full flex-col gap-4 sm:flex-row sm:justify-center sm:items-center sm:gap-8">
                        <div className="w-full sm:w-1/3">
                            <InputBox name="Nombre" label="name" placeholder="Ingrese nombre de la obra" type="text" maxLength={200} value={name} onChange={setName}
                            onBlur={(name)=>setValidName(validateEntry(name))}
                            validate = {validName !== false}
                            message = "Campo obligatorio"/>
                        </div>
                        <div className="w-full sm:w-1/3">
                            <InputBox name="Fuente de datos" label="data-source" placeholder="Ej: SECOP II, IDU" type="text" maxLength={200} value={dataSource} onChange={setDataSource}
                            onBlur={(value)=>setValidDataSource(validateEntry(value))}
                            validate = {validDataSource !== false}
                            message = "Campo obligatorio"/>
                        </div>
                    </div>
                    <div className="flex w-full flex-row justify-center">
                        {/* Mismo ancho que dos columnas w-1/3 + gap-8 de las demás filas */}
                        <div className="w-full sm:w-[calc(66.667%_+_2rem)]">
                            <InputBox name="Descripción" label="description" type="text" multiLine
                            placeholder="Agrega la descripción de la obra..." maxLength={400}
                            value={description} onChange={setDescription}
                            onBlur={(value)=>setValidDescription(validateEntry(value))}
                            validate={validDescription !== false}
                            message="Campo obligatorio"/>
                        </div>
                    </div>
                    <div className="flex w-full flex-col gap-4 sm:flex-row sm:justify-center sm:items-center sm:gap-8">
                        <div className="w-full sm:w-1/3">
                            <SelectBox name="Tipo" label="site-type" placeholder="Seleccione el tipo"
                            value={type} options={TYPE_OPTIONS}
                            onChange={(value) => setType(value as SiteType | "")}/>
                        </div>
                        <div className="w-full sm:w-1/3">
                            <SelectBox name="Estado" label="site-status" placeholder="Seleccione el estado"
                            value={status} options={STATUS_OPTIONS}
                            onChange={(value) => setStatus(value as SiteStatus | "")}/>
                        </div>
                    </div>
                    <div className="flex w-full flex-col gap-4 sm:flex-row sm:justify-center sm:items-center sm:gap-8">
                        <div className="w-full sm:w-1/3">
                            <SelectBox name="Geometría" label="site-geometry" placeholder="Seleccione punto o línea"
                            value={geometryKind} options={GEOMETRY_KIND_OPTIONS}
                            onChange={handleGeometryKindChange}/>
                        </div>
                        <div className="hidden sm:block sm:w-1/3">
                        </div>
                    </div>
                    {coords.map((row, i) => (
                        <div key={i} className="flex w-full flex-col gap-4 sm:flex-row sm:justify-center sm:items-end sm:gap-8">
                            <div className="w-full sm:w-1/3">
                                <InputBox
                                name={geometryKind === "LINE" ? `Punto ${i + 1} - Latitud` : "Latitud"}
                                label={`lat-${i}`}
                                placeholder="4.6356"
                                type="text"
                                maxLength={20}
                                value={row.lat}
                                onChange={(value) => updateCoord(i, "lat", value)}
                                validate={row.lat === "" || validateLat(row.lat)}
                                message="Latitud fuera de Bogotá"/>
                            </div>
                            <div className="w-full sm:w-1/3">
                                <InputBox
                                name="Longitud"
                                label={`lng-${i}`}
                                placeholder="-74.0828"
                                type="text"
                                maxLength={20}
                                value={row.lng}
                                onChange={(value) => updateCoord(i, "lng", value)}
                                validate={row.lng === "" || validateLng(row.lng)}
                                message="Longitud fuera de Bogotá"/>
                            </div>
                            {geometryKind === "LINE" && coords.length > 2 && (
                                <Button onClick={() => removePoint(i)} sx={{ color: "var(--app-link-color)", textTransform: "none" }}>
                                    Quitar
                                </Button>
                            )}
                        </div>
                    ))}
                    {geometryKind === "LINE" && (
                        <div className="flex flex-row justify-center items-center">
                            <Button onClick={addPoint} sx={{ color: "var(--app-link-color)", textTransform: "none" }}>
                                Agregar punto
                            </Button>
                        </div>
                    )}
                    <div className="flex w-full flex-col gap-4 sm:flex-row sm:justify-center sm:items-center sm:gap-8">
                        <div className="w-full sm:w-1/3">
                            <SelectBox name="Localidad" label="site-locality" placeholder="Seleccione la localidad"
                            value={localityId === "" ? "" : String(localityId)}
                            options={localities.map((l) => ({ value: String(l.id), label: l.name }))}
                            onChange={(value) => setLocalityId(value === "" ? "" : Number(value))}/>
                        </div>
                        <div className="w-full sm:w-1/3">
                            <AutocompleteBox name="Entidad responsable" label="site-entity" placeholder="Busque por sigla o nombre"
                            options={entities} value={entity} onChange={setEntity}
                            getOptionLabel={(e) => `${e.acronym} - ${e.name}`}/>
                        </div>
                    </div>
                    <div className="flex w-full flex-col gap-4 sm:flex-row sm:justify-center sm:items-center sm:gap-8">
                        <div className="w-full sm:w-1/3">
                            <AutocompleteBox name="Contratista (opcional)" label="site-contractor" placeholder="Busque por nombre o NIT"
                            options={contractors} value={contractor} onChange={setContractor}
                            getOptionLabel={(c) => (c.tax_id ? `${c.name} (NIT ${c.tax_id})` : c.name)}/>
                        </div>
                        <div className="w-full sm:w-1/3">
                            <InputBox name="Presupuesto (opcional)" label="budget" placeholder="Ej: 1500000000" type="text" maxLength={16} value={budget} onChange={setBudget}
                            validate={budget === "" || validateBudget(budget)}
                            message="Solo números, sin puntos de miles (máx. 2 decimales)"/>
                        </div>
                    </div>
                    <div className="flex w-full flex-col gap-4 sm:flex-row sm:justify-center sm:items-start sm:gap-8">
                        <div className="w-full sm:w-1/3">
                            <InputBox name={status === "IN_PROGRESS" ? "Fecha de inicio" : "Fecha de inicio (opcional)"} label="start-date" type="date" value={startDate} onChange={setStartDate}
                            validate={!missingStartDate}
                            message="Obligatoria si la obra está en progreso"/>
                        </div>
                        <div className="w-full sm:w-1/3">
                            <InputBox name="Fin contractual (opcional)" label="contractual-end-date" type="date" value={contractualEndDate} onChange={setContractualEndDate}
                            validate={!endsBeforeStart(contractualEndDate)}
                            message="No puede ser anterior a la fecha de inicio"/>
                        </div>
                    </div>
                    {isEdit ? (
                    <p className="text-center text-[var(--app-font-color-primary)] font-space-mono text-[13px]">
                        El avance y la fecha estimada de entrega no se editan aquí: cambian al registrar un avance desde la página de la obra.
                    </p>
                    ) : (
                    <div className="flex w-full flex-col gap-4 sm:flex-row sm:justify-center sm:items-start sm:gap-8">
                        <div className="w-full sm:w-1/3">
                            <InputBox name="Fin estimado (opcional)" label="estimated-end-date" type="date" value={estimatedEndDate} onChange={setEstimatedEndDate}
                            validate={!endsBeforeStart(estimatedEndDate)}
                            message="No puede ser anterior a la fecha de inicio"/>
                        </div>
                        <div className="hidden sm:block sm:w-1/3">
                        </div>
                    </div>
                    )}
                    {catalogError && (
                        <p className="text-center text-[var(--app-input-rejected-color)] font-space-mono text-[13px]">
                            No se pudieron cargar localidades, entidades o contratistas. Recarga la página.
                        </p>
                    )}
                    <p className="text-center text-[var(--app-font-color-primary)] font-space-mono text-[13px]">
                        Si la entidad o el contratista no aparece, créalo primero en el panel de administración.
                    </p>
                    {submitError && (
                        <p className="text-center text-[var(--app-input-rejected-color)] font-space-mono text-[13px]">
                            {submitError}
                        </p>
                    )}
                    <div className="flex flex-row flex-wrap justify-center items-center gap-4">
                        <Buttons text={submitting ? "Guardando..." : isEdit ? "Guardar cambios" : "Crear obra"} onClick={handleSubmit} size='45' disabled={submitting} />
                        <Buttons text="Cancelar" onClick={() => navigate(isEdit ? `/works/${editId}` : '/works')} size='45' />
                    </div>
                </div>
            </div>
        </div>
    );
}