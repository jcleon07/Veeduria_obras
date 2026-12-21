import {Link, useLocation, useNavigate} from "react-router-dom";
import logo from "../assets/logo.svg";
import InputBox from "../components/InputBox";
import Buttons from "../components/Buttons";
import { useState } from "react";
import {validateEmail, validateEntry}  from "../utils/validate";
import { useAuth } from "../hooks/useAuth";
import { authCardClass, authMainClass } from "../layout/authStyles";
import { usePageTitle } from "../hooks/usePageTitle";
import FormError from "../components/FormError";
import { apiErrorMessage } from "../utils/apiErrors";

export default function Login() {
    usePageTitle("Iniciar sesión");
    const navigate = useNavigate();
    const location = useLocation();
    // RequireRole guarda aquí la ruta privada que se intentó abrir sin sesión
    const from = (location.state as { from?: string } | null)?.from;
    const [email, setEmail] = useState('');
    const [emailValido, setEmailValido] = useState<boolean | null>(null);
    const [password, setPassword] = useState('');
    const [passwordValido, setPasswordValido] = useState<boolean | null>(null);
    const { login } = useAuth();
    const [loginError, setLoginError] = useState<string | null>(null);
    const handleLogin = async () => {
        setLoginError(null);
        try{
            await login({
                email: email,
                password: password
            });
            navigate(from ?? '/', { replace: true });
        }
        catch(error){
            // WCAG 3.3.1: el error se muestra y se anuncia, no solo en la consola
            setLoginError(apiErrorMessage(error, "No se pudo iniciar sesión. Revisa tu correo y contraseña."));
        }
    };
    
    return (
        <div className={authMainClass}>
            <div className={`${authCardClass} items-center justify-center`}>
                <div>
                    <div className="flex flex-row items-center justify-center gap-2">
                        <img className="h-20 w-20 md:h-20 md:w-20" 
                        src={logo} 
                        alt="Logo"
                        style={{ filter: "var(--app-logo-filter)" }}
                        />
                        <h1 className="p-2 text-[var(--app-font-color-primary)] font-space-mono font-bold text-[length:var(--app-font-size-first)]">
                            Iniciar sesión
                        </h1>
                    </div>
                    <div className="flex flex-col gap-4 p-2">
                        <InputBox name="Correo electrónico" label="email" placeholder="Ingrese su correo" type="email" autoComplete="email" maxLength={40} value={email} onChange={setEmail} 
                        onBlur={(email) => setEmailValido(validateEmail(email))} 
                        validate={emailValido !== false} 
                        message="Ingresa un correo válido."/>
                        <InputBox name="Contraseña" label="password" placeholder="Ingrese su contraseña" type="password" autoComplete="current-password" maxLength={40} value={password} onChange={setPassword} 
                        onBlur={(password) => setPasswordValido(validateEntry(password))}
                        validate={passwordValido !== false}
                        message="Campo obligatorio."/>
                    </div>
                    <FormError message={loginError} />
                    <div className="flex flex-row flex-wrap justify-center items-center p-2 gap-4">
                        <Buttons text="Iniciar sesión" onClick={handleLogin} size='45' />
                        <Buttons text="Cancelar" onClick={() => navigate('/')} size='45' />
                    </div>
                    <div className="flex flex-row justify-center items-center p-2 gap-4">
                        <Link to="/recover/identify" className="text-center text-[var(--app-link-color)] font-space-mono text-[length:var(--app-font-size-third)] hover:underline hover:text-[var(--app-link-color)] hover:font-bold">
                            ¿Olvidaste tu contraseña?
                        </Link>
                    </div>
                    <div className="flex flex-col sm:flex-row justify-center items-center p-2 gap-2 sm:gap-4">
                        <p className="text-center text-[var(--app-font-color-primary)] font-space-mono text-[length:var(--app-font-size-third)]">
                            ¿No tiene una cuenta?
                        </p>
                        <Buttons text="Registrarse" onClick={() => navigate('/register')} size='45' />
                    </div>
                </div>
            </div>
        </div>
    );
}