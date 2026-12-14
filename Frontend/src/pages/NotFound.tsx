import {useNavigate} from "react-router-dom";
import olruggioImage from "../assets/olruggio.jpg";
import { usePageTitle } from "../hooks/usePageTitle";

export default function NotFound() {
    usePageTitle("Página no encontrada");
    const navigate = useNavigate();

    return (
        <main className="flex min-h-dvh w-full items-center justify-center overflow-y-auto px-4 py-8">
            <div className="flex justify-start items-center flex-col flex-1">
                <div className="flex flex-col items-center justify-center mt-10">
                    <img src={olruggioImage} alt="Olruggio" className="h-32 w-32 sm:h-40 sm:w-40" />
                    <h1 className="font-space-mono text-[var(--app-font-color-primary)] text-[length:var(--app-font-size-second)] font-bold mt-4 text-center">
                        Error 404: Página no encontrada
                    </h1>
                    <h2 className="text-[var(--app-font-color-primary)] font-space-mono text-[length:var(--app-font-size-third)] mt-4 w-full max-w-100 text-center sm:text-start">
                        La página que está buscando no existe o ha sido movida. Verifique la URL o regrese a la página de inicio.
                    </h2>
                </div>
                
                <div className="flex flex-row justify-center items-center mt-10">
                    <button className="cursor-pointer w-45 bg-[var(--app-button-color)] text-[var(--app-button-text-color)] font-space-mono text-[15px] py-2 px-4 rounded-xl hover:bg-[var(--app-button-hover-color)]"
                            onClick={() => navigate('/')}>
                        Volver al inicio
                    </button>
                </div>
            </div>
        </main>
    );
}