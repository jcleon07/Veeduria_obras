import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/index.css";
import  AuthProvider from "./context/AuthProvider";
import { loadPreferences } from "./styles/themeSelector";

// Tema, contraste y tamaño de letra guardados, antes del primer render
loadPreferences();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AuthProvider>
        <App />
    </AuthProvider>
  </React.StrictMode>,
);