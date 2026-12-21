# DistriMaps · Frontend

Aplicación web de DistriMaps hecha con **React 19 + TypeScript + Vite**. Usa **MUI** y **Tailwind CSS** para la interfaz y **Leaflet / React-Leaflet** para el mapa.

En producción, Nginx compila esta carpeta y sirve el resultado. Las peticiones a `/api/` las reenvía al backend de Django (ver el `README.md` de la raíz).

---

## Comandos

Se ejecutan dentro de la carpeta `Frontend/`:

| Comando | Qué hace |
|---|---|
| `npm install` | Instala las dependencias |
| `npm run dev` | Servidor de desarrollo con recarga automática (`http://localhost:5173`) |
| `npm run build` | Revisa los tipos (`tsc`) y genera la versión de producción en `dist/` |
| `npm run lint` | Revisa el código con ESLint (`npm run lint -- --fix` corrige lo que pueda) |
| `npm run preview` | Sirve localmente el contenido de `dist/` |

**Ver los cambios en Docker:** el frontend se compila dentro de la imagen de Nginx, así que reiniciar el contenedor no basta. Hay que reconstruirlo desde la raíz del proyecto:

```bash
docker compose up -d --build nginx
```

Si `npm run build` tiene errores de TypeScript, la imagen no se construye y Nginx sigue mostrando la versión anterior.

**Sobre `npm run dev`:** `vite.config.ts` todavía no tiene un proxy hacia el backend. Con `npm run dev`, las peticiones a `/api/v1/...` llegan a Vite y no a Django. Para probar algo que use la API, hay que usar la app a través de Docker (`http://localhost`).

---

## Estructura

```
src/
├── adapters/        Adaptador de la API: instancia de axios con la URL base y el CSRF (api.ts)
├── assets/          Imágenes y demás archivos multimedia que usa la app
├── components/      Componentes reutilizables: botones, inputs, tarjetas, listas, diálogos, mapa, barra lateral
├── context/         Estado global de la app: sesión del usuario (AuthContext y AuthProvider)
├── hooks/           Hooks propios (useAuth para leer la sesión desde cualquier componente)
├── layout/          Plantillas donde se ubican las páginas
│   ├── MainLayout   Páginas principales, con barra lateral
│   └── AuthLayout   Páginas de inicio de sesión, registro y recuperación
├── pages/           Páginas de la aplicación (una por ruta)
│   └── recover/     Páginas para recuperar la contraseña (identificar, verificar código, nueva contraseña)
├── services/        Llamadas a la API, agrupadas por módulo del backend
│   ├── accountsServices   Registro, login, logout, perfil y recuperación de contraseña
│   └── sitesServices      Lista de obras, detalle y totales por estado
├── styles/          Estilos globales, variables CSS (colores, tamaños) y tema claro/oscuro
├── types/           Tipos de TypeScript
│   ├── api.types    Datos que envía y recibe la API
│   └── user.types   Tipos de props de componentes
├── utils/           Funciones que se reutilizan en la app (validaciones, íconos)
├── App.tsx          Definición de las rutas (React Router)
└── main.tsx         Punto de entrada: monta la app dentro del AuthProvider
```

---

## Cómo se conecta con el backend

Las páginas nunca llaman a axios directamente. El flujo es:

```
pages / components  ──►  services/*.ts  ──►  adapters/api.ts  ──►  /api/v1/... (Django)
```

- **`adapters/api.ts`** tiene la configuración común: URL base `/api/v1`, y lee la cookie `csrftoken` para enviarla en la cabecera `X-CSRFToken`.
- **`services/`** tiene una función por endpoint, ya tipada (por ejemplo `getSiteListView`, `loginUser`).
- **`context/AuthProvider`**, al cargar la app, pide la cookie CSRF (`accounts/csrf/`) y revisa si hay una sesión abierta (`accounts/me/`).

### Reglas para agregar un endpoint

1. **La ruta termina en `/`**: `"sites/"`, `` `sites/${id}/` ``. Django la exige, y sin ella los `POST` fallan.
2. **Los tipos usan los mismos nombres que la API** (snake_case): `first_name`, `physical_progress`, etc.
3. **Los genéricos van `<Respuesta, Cuerpo>`**: `apiBackend.post<AccountProfile, Login>("accounts/login/", datos)`.
4. **Los archivos se envían con `FormData`**, no como JSON (por ejemplo, la foto de perfil).
5. **Las listas vienen paginadas** (20 por página) con el tipo `Paginated<T>`: `{ count, next, previous, results }`.
