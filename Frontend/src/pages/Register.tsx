import {useNavigate} from "react-router-dom";
import {ArrowBackIosIcon} from "../utils/Icons";
import FormGroup from '@mui/material/FormGroup';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';
import logo from "../assets/logo.svg";
import InputBox from "../components/InputBox";
import Buttons from "../components/Buttons";
import { useState } from "react";
import {validateEmail, validateEntry, validateEqual, validatePassword}  from "../utils/validate";
import Button from '@mui/material/Button';
import TermsDialog from "../components/TermsDialog";
import { registerUser } from "../services/accountsServices";
import { authCardClass, authMainClass } from "../layout/authStyles";
import { usePageTitle } from "../hooks/usePageTitle";
import FormError from "../components/FormError";
import { apiErrorMessage } from "../utils/apiErrors";

export default function Register() {
    usePageTitle("Registro");
    const navigate = useNavigate();
    const [name, setName] = useState('');
    const [lastName, setLastName] = useState('');
    const [email, setEmail] = useState('');
    const [confirmEmail, setConfirmEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [validName, setValidName] = useState<boolean | null>(null);
    const [validLastName, setValidLastName] = useState<boolean | null>(null);
    const [validEmail, setValidEmail] = useState<boolean | null>(null);
    const [validConfirmEmail, setValidConfirmEmail] = useState<boolean | null>(null);
    const [validPassword, setValidPassword] = useState<boolean | null>(null);
    const [validConfirmPassword, setValidConfirmPassword] = useState<boolean | null>(null);
    const [openTermsDialog, setOpenTermsDialog] = useState(false);
    const [agreedToTerms, setAgreedToTerms] = useState(false);
    const [registerError, setRegisterError] = useState<string | null>(null);
    
    const handleRegister = async () => {
        setRegisterError(null);
        try {
            await registerUser({
                first_name: name,
                last_name: lastName,
                email: email,
                password: password,
                terms_accepted: agreedToTerms
            });
            navigate('/login');
        } catch (error) {
            setRegisterError(apiErrorMessage(error, "No se pudo crear la cuenta. Revisa los datos e intenta de nuevo."));
        }
    };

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
                            Bienvenido, regístrese para continuar
                        </h1>
                </div>
                <div className="flex flex-col gap-4 p-4">
                    <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-start sm:justify-center sm:gap-8">
                        <div className="w-full sm:w-1/3">
                            <InputBox name="Nombre" label="name" placeholder="Ingrese su nombre" type="text" autoComplete="given-name" maxLength={40} value={name} onChange={setName}
                             onBlur={(name)=>setValidName(validateEntry(name))}
                             validate={validName !== false}
                             message = "Campo obligatorio"/>
                        </div>
                        <div className="w-full sm:w-1/3">
                            <InputBox name="Apellido" label="last-name" placeholder="Ingrese su apellido" type="text" autoComplete="family-name" maxLength={40} value={lastName} onChange={setLastName} 
                             onBlur={(lastName)=>setValidLastName(validateEntry(lastName))}
                             validate={validLastName !== false}
                             message = "Campo obligatorio"/>
                        </div>
                    </div>
                    <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-start sm:justify-center sm:gap-8">
                        <div className="w-full sm:w-1/3">
                            <InputBox name="Correo electrónico" label="email" placeholder="Ingrese su correo electrónico" type="email" autoComplete="email" maxLength={40} value={email} onChange={setEmail} 
                             onBlur={(email)=>setValidEmail(validateEmail(email))}
                             validate={validEmail !== false}
                             message = "Ingrese un email válido."/>
                        </div>
                        <div className="w-full sm:w-1/3">
                            <InputBox name="Confirmar correo" label="email" placeholder="Confirme su correo" type="email" autoComplete="email" maxLength={40} value={confirmEmail} onChange={setConfirmEmail} 
                            onBlur={(confirmEmail)=>setValidConfirmEmail(validateEqual(email, confirmEmail))}
                            validate={validConfirmEmail !== false}
                            message = "Email es distinto"/>
                        </div>
                    </div>
                    <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-start sm:justify-center sm:gap-8">
                        <div className="w-full sm:w-1/3">
                            <InputBox name="Contraseña" label="password" placeholder="Ingrese su contraseña" type="password" autoComplete="new-password" maxLength={40} value={password} onChange={setPassword} 
                            onBlur={(password)=>setValidPassword(validatePassword(password))}
                            validate={validPassword !== false}
                            message="Contraseña debe ser mayor a 10 caracteres, usar una mayuscula, un símbolo y un número como mínimo"/>
                        </div>
                        <div className="w-full sm:w-1/3">
                            <InputBox name="Confirmar contraseña" label="confirm-password" placeholder="Confirme su contraseña" type="password"  autoComplete="new-password" maxLength={40} value={confirmPassword} onChange={setConfirmPassword} 
                            onBlur={(confirmPassword)=>setValidConfirmPassword(validateEqual(password,confirmPassword))}
                            validate={validConfirmPassword !== false}
                            message="Contraseña es distinta"/>
                        </div>
                    </div>
                    <div className="flex flex-row justify-center items-center">
                        <FormGroup>
                            <FormControlLabel required control={<Checkbox checked={agreedToTerms} onClick={()=> setOpenTermsDialog(true)} sx={{color: 'var(--app-link-color)', '&.Mui-checked': {color: 'var(--app-link-color)',},}} />} 
                            label="Acepto los términos y condiciones"
                            sx={{ '& .MuiFormControlLabel-label': { fontFamily: 'Space Mono', fontSize: 'var(--app-font-size-fourth)', color: 'var(--app-link-color)', '&:hover': { fontWeight: 'bold' } } }}
                            />
                        </FormGroup>
                    </div>
                    <FormError message={registerError} />
                    <div className="flex flex-row flex-wrap justify-center items-center gap-4">
                        <Buttons text="Registrarse" onClick={handleRegister} size='45' />
                        <Buttons text="Cancelar" onClick={() => navigate('/')} size='45' />
                    </div>
                </div>
            </div>
            <TermsDialog 
            open={openTermsDialog} 
            onAgree={() => {setOpenTermsDialog(false); setAgreedToTerms(true)}} 
            onDisagree={()=>{setOpenTermsDialog(false); setAgreedToTerms(false)}} 
            onClose={() => setOpenTermsDialog(false)} 
            />
        </div>
    );
}