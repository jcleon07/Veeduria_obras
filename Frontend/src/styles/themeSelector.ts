// Preferencias de apariencia: tema, alto contraste y tamaño de letra.
// Se aplican como clases y variables en <html> (ver index.css) y se guardan en localStorage
// para que se mantengan al recargar o volver a entrar.

export type Theme = "claro" | "oscuro" | "sepia";

export type Preferences = {
    theme: Theme;
    highContrast: boolean;
    fontScale: number; // 1 = 100 %
};

const STORAGE_KEY = "app-preferences";
const THEME_CLASSES: Record<Theme, string | null> = { claro: null, oscuro: "tema-oscuro", sepia: "tema-sepia" };
const HIGH_CONTRAST_CLASS = "alto-contraste";

// Pasos del tamaño de letra; los botones + y − se mueven entre ellos
export const FONT_SCALES = [0.875, 1, 1.125, 1.25, 1.375, 1.5] as const;
const DEFAULT_PREFERENCES: Preferences = { theme: "claro", highContrast: false, fontScale: 1 };

const isTheme = (value: unknown): value is Theme => value === "claro" || value === "oscuro" || value === "sepia";

// Lo guardado puede venir incompleto o alterado: se valida campo por campo
export function getPreferences(): Preferences {
    try {
        const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
        return {
            theme: isTheme(stored.theme) ? stored.theme : DEFAULT_PREFERENCES.theme,
            highContrast: stored.highContrast === true,
            fontScale: FONT_SCALES.includes(stored.fontScale) ? stored.fontScale : DEFAULT_PREFERENCES.fontScale,
        };
    } catch {
        return DEFAULT_PREFERENCES;
    }
}

function applyPreferences(preferences: Preferences) {
    const root = document.documentElement;
    for (const themeClass of Object.values(THEME_CLASSES)) {
        if (themeClass) root.classList.remove(themeClass);
    }
    const themeClass = THEME_CLASSES[preferences.theme];
    if (themeClass) root.classList.add(themeClass);
    root.classList.toggle(HIGH_CONTRAST_CLASS, preferences.highContrast);
    root.style.setProperty("--app-font-scale", String(preferences.fontScale));
}

function savePreferences(changes: Partial<Preferences>): Preferences {
    const preferences = { ...getPreferences(), ...changes };
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
        // Sin localStorage (modo privado, bloqueado): se aplica igual, solo que no se recuerda
    }
    applyPreferences(preferences);
    return preferences;
}

// Llamar una vez al iniciar la app (main.tsx), antes de pintar, para no ver el tema claro un instante
export function loadPreferences(): Preferences {
    const preferences = getPreferences();
    applyPreferences(preferences);
    return preferences;
}

export const setTheme = (theme: Theme) => savePreferences({ theme });

export const setHighContrast = (enabled: boolean) => savePreferences({ highContrast: enabled });

// Sube o baja un paso; en los extremos se queda igual
function stepFontScale(direction: 1 | -1): Preferences {
    const index = FONT_SCALES.indexOf(getPreferences().fontScale as (typeof FONT_SCALES)[number]);
    const next = FONT_SCALES[Math.min(Math.max(index + direction, 0), FONT_SCALES.length - 1)];
    return savePreferences({ fontScale: next });
}

export const increaseFontSize = () => stepFontScale(1);
export const decreaseFontSize = () => stepFontScale(-1);
export const resetFontSize = () => savePreferences({ fontScale: DEFAULT_PREFERENCES.fontScale });

export const canIncreaseFontSize = (scale: number) => scale < FONT_SCALES[FONT_SCALES.length - 1];
export const canDecreaseFontSize = (scale: number) => scale > FONT_SCALES[0];
