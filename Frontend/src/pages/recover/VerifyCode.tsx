import {useNavigate, useLocation} from "react-router-dom";
import { ArrowBackIosIcon } from "../../utils/Icons";
import { type ChangeEvent, type ClipboardEvent, useRef, useState } from "react";
import Buttons from "../../components/Buttons";
import Button from '@mui/material/Button';
import { passwordResetVerify } from "../../services/accountsServices";
import { authCardClass, authMainClass } from "../../layout/authStyles";
import { usePageTitle } from "../../hooks/usePageTitle";
import FormError from "../../components/FormError";
import { apiErrorMessage } from "../../utils/apiErrors";
export default function VerifyCode() {
    usePageTitle("Verificar código");
    const navigate = useNavigate();
    
    const inputRefs = [
        useRef<HTMLInputElement>(null),
        useRef<HTMLInputElement>(null),
        useRef<HTMLInputElement>(null),
        useRef<HTMLInputElement>(null),
        useRef<HTMLInputElement>(null),
        useRef<HTMLInputElement>(null),
    ];
    const { email } = useLocation().state ?? {};
    const [code, setCode] = useState(["", "", "", "", "", ""]);
    const [verifyError, setVerifyError] = useState<string | null>(null);

    function handleInput(event: ChangeEvent<HTMLInputElement>, index: number) {
        const value = event.target.value
            .replace(/[^a-zA-Z0-9]/g, "")
            .slice(-1)
            .toUpperCase();

        setCode((currentCode) => {
            const newCode = [...currentCode];
            newCode[index] = value;
            return newCode;
        });

        if (value === "") {
            inputRefs[index - 1]?.current?.focus();
        } else if (index < inputRefs.length - 1) {
            inputRefs[index + 1].current?.focus();
        }
    }
    function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
        event.preventDefault();

        const pastedCode = event.clipboardData
            .getData("text")
            .replace(/[^a-zA-Z0-9]/g, "")
            .slice(0, 6)
            .toUpperCase();

        if (pastedCode.length === 6) {
            setCode(pastedCode.split(""));
            inputRefs[5].current?.focus();
        }
    }
    const handleVerifyCode = async () => {
        setVerifyError(null);
        try {
            const codeString = code.join("");
            await passwordResetVerify({
                email: email,
                code: codeString
            });
            navigate('/recover/new-password', {state: { email: email, code: codeString }});
        } catch (error) {
            setVerifyError(apiErrorMessage(error, "No se pudo verificar el código. Intenta de nuevo."));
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
                        "&:hover": { backgroundColor: "var(--app-icon-hover-color)" },
                    }}
                    >
                        <ArrowBackIosIcon sx={{ color: "var(--app-icon-color)", fontSize: "22px" }} />
                        Atras
                    </Button>
                </div>
                <div className="flex flex-col items-center justify-center mt-6 sm:mt-10 gap-4">
                    <h1 className="font-space-mono text-[var(--app-font-color-primary)] text-[length:var(--app-font-size-second)] font-bold">
                        Verificar código
                    </h1>
                    <h2 className="sm:ml-3 text-[var(--app-font-color-primary)] font-space-mono text-[length:var(--app-font-size-third)] w-full max-w-100 text-start">
                        Ingrese el código de verificación que se envió a su correo electrónico
                    </h2>
                </div>
                <div className="flex flex-col p-4">
                    <form className="flex flex-row flex-wrap justify-center items-center w-full" role="group" aria-label="Código de verificación de 6 caracteres">
                        {[...Array(6)].map((_, index) => (
                            <input
                                key={index}
                                ref={inputRefs[index]}
                                type="text"
                                maxLength={1}
                                value={code[index]}
                                inputMode="text"
                                autoComplete={index === 0 ? "one-time-code" : "off"}
                                aria-label={`Carácter ${index + 1} de 6`}
                                onChange={(e) => handleInput(e, index)}
                                onPaste={handlePaste}
                                className="text-center m-1 mb-4 p-2 border border-[color:var(--app-input-color)] rounded-xl w-10 font-space-mono text-[var(--app-font-size-third)] uppercase"
                            />
                        ))}
                    </form>
                </div>
                <FormError message={verifyError} />
                <div className="flex flex-row justify-center items-center p-2">
                    <Buttons text="Verificar código" onClick={handleVerifyCode} size='45' />
                </div>
            </div>
        </div>
    );
}