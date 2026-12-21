// Contenedores compartidos de Login, Registro y Recuperación.
// Móvil (< sm): sin cuadro; el contenido ocupa la pantalla, ordenado en una columna, y hace scroll si no cabe.
// Desde sm: el cuadro centrado con borde, como en escritorio.

export const authMainClass =
    "flex min-h-full w-full justify-center sm:h-full sm:items-center sm:overflow-hidden";

export const authCardClass =
    "flex w-full flex-col px-4 py-6 " +
    "sm:h-130 sm:max-w-200 sm:flex-1 sm:rounded-3xl sm:border-[1.5px] sm:border-[var(--app-border-color)] " +
    "sm:bg-[var(--app-background-elements-color)] sm:p-1";
