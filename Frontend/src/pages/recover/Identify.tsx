import {useNavigate} from "react-router-dom";
import { ArrowBackIosIcon } from "../../utils/Icons";
import InputBox from "../../components/InputBox";
import Buttons from "../../components/Buttons";
import { useState } from "react";
import {validateEmail}  from "../../utils/validate";
import Button from '@mui/material/Button';
import { passwordResetRequest } from "../../services/accountsServices";
import { authCardClass, authMainClass } from "../../layout/authStyles";
import { usePageTitle } from "../../hooks/usePageTitle";
import FormError from "../../components/FormError";
import { apiErrorMessage } from "../../utils/apiErrors";
export default function Identify() {
    usePageTitle("Recuperar contraseña");
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [emailValido, setEmailValido] = useState<boolean | null>(null);
    const [requestError, setRequestError] = useState<string | null>(null);
    const handleConfirmEmail = async () => {
        setRequestError(null);
        try {
            await passwordResetRequest(email);
            navigate('/recover/verify-code', {state: { email: email }});
        } catch (error) {
            setRequestError(apiErrorMessage(error, "No se pudo enviar el código. Intenta de nuevo."));
        }
    }
    return (
        <div className={authMainClass}>
            <div className={authCardClass}>
                <div className="flex justify-start items-center flex-row">
                    <Button
                    onClick={() => navigate(-1)}
                    sx={{
                        minWidth: 0,
                        padding: 1,
                        borderRadius: 20,
                        color: "var(--app-font-color-primary)",
                        fontFamily: '"Space Mono", monospace',
                        fontSize: "var(--app-font-size-third)",
                        fontWeight: 400,
                        textTransform: "none",
                        "&:hover": { backgroundColor: "var(--app-icon-hover-color)"},
                    }}
                    >
                        <ArrowBackIosIcon sx={{ color: "var(--app-icon-color)", fontSize: "22px" }} />
                        Atras
                    </Button>
                </div>
                <div className="flex flex-col mt-6 sm:mt-20 gap-4">
                    <div className="flex flex-col items-center justify-center gap-4 text-center sm:text-left">
                        <h1 className="font-space-mono text-[length:var(--app-font-size-second)] text-[var(--app-font-color-primary)] font-bold gap-1">
                            Recupera tu cuenta
                        </h1>
                        <h2 className="sm:ml-3 text-[var(--app-font-color-primary)] font-space-mono text-[length:var(--app-font-size-third)] w-full max-w-100 text-start">
                            Ingrese su correo electrónico para enviarle un código de verificación.
                        </h2>
                    </div>
                    <div className="mx-auto flex w-full sm:w-1/2 items-center justify-center">
                        <InputBox name="Correo electrónico" placeholder="Ingrese su correo electrónico" label="email" type="email" autoComplete="email" maxLength={40} value={email} onChange={setEmail} 
                        onBlur={(email) => setEmailValido(validateEmail(email))} 
                        validate={emailValido !== false} 
                        message="Ingresa un correo válido."/>
                    </div>
                    <FormError message={requestError} />
                    <div className="flex justify-center items-center">
                        <Buttons text="Enviar código" onClick={handleConfirmEmail} size='45' />
                    </div>
                </div>
            </div>
        </div>
    );
}