# DistriMaps · Backend

API REST de DistriMaps hecha con **Django 5.2 + Django REST Framework** sobre **MySQL 8.0**. Corre con Gunicorn detrás de Nginx (ver el `README.md` de la raíz para la arquitectura completa y la lista de endpoints).

---

## Ejecutar con Docker (recomendado)

Desde la raíz del proyecto, con el archivo `.env` creado a partir de `.env.example`:

```bash
docker compose up -d --build                                              # levanta db, backend y nginx
docker compose exec backend python manage.py load_localities              # 20 localidades
docker compose exec backend python manage.py load_sites data/sites.geojson
docker compose exec backend python manage.py createsuperuser              # usuario = tu correo
```

Al arrancar, `entrypoint.sh` ejecuta `migrate` y `collectstatic` antes de iniciar Gunicorn (3 workers, puerto 8000).

| Comando | Qué hace |
|---|---|
| `docker compose logs -f backend` | Ver los registros (ahí aparecen los correos si no hay SMTP configurado) |
| `docker compose exec backend python manage.py test apps` | Correr las pruebas |
| `docker compose exec backend python manage.py shell` | Consola de Django |
| `docker compose up -d --build backend` | Aplicar cambios de código (la imagen copia el código, no lo monta) |

## Ejecutar sin Docker (desarrollo)

Requiere Python 3.11 y un MySQL accesible (las librerías cliente de MySQL son necesarias para compilar `mysqlclient`).

```bash
cd Backend
python -m venv .venv
.venv\Scripts\activate            # Windows  (Linux/macOS: source .venv/bin/activate)
pip install -r requirements.txt
# variables de entorno: las mismas de .env, con DB_HOST=127.0.0.1
python manage.py migrate
python manage.py runserver
```

Las migraciones se generan aquí, en local (`python manage.py makemigrations`), y se suben al repositorio.

---

## Estructura

```
Backend/
├── config/            settings.py, urls.py (rutas /admin/ y /api/v1/<módulo>/), wsgi.py
├── apps/
│   ├── accounts/      usuarios, perfiles, roles, registro, sesión y recuperación de contraseña
│   ├── sites/         obras, catálogos, avances, hitos, cierres viales, imágenes, estadísticas e importador
│   ├── participation/ calificaciones, comentarios, reportes, moderación y suscripciones
│   ├── documents/     PDF del derecho de petición y de la ficha de la obra
│   ├── core/          correo, validador de imágenes y manejo seguro de errores (NFR_05)
│   └── datasync/      actualización automática (scraper): SECOP II, páginas oficiales, CCB y prensa
├── data/              sites.geojson (obras reales) y sites.template.geojson (formato)
├── Dockerfile         imagen en dos etapas (compila mysqlclient y deja solo lo necesario)
├── entrypoint.sh      migrate + collectstatic al arrancar
└── requirements.txt
```

Cada módulo tiene las mismas capas: `models` → `selectors` (lecturas) / `services` (escrituras y reglas de negocio) → `serializers` → `views` → `urls`. Las vistas no escriben modelos directamente: llaman a `services` (patrón Facade). Un módulo solo usa los `selectors` y `services` de otro, nunca sus modelos.

### Dónde están las reglas

- **Reglas de negocio (BR-xx):** en `services.py` de cada módulo, con un comentario `# BR-xx`. Las mismas reglas se aplican desde el API, el admin de Django y `load_sites`, porque todos pasan por `services`.
- **Permisos:** `permissions.py` de cada módulo (`IsAdministrator`, `IsCitizen`, `IsCommentAuthorOrAdministrator`). El rol está en `AccountProfile.role`; los superusuarios son administradores.
- **Eventos (Observer):** `sites/events.py` publica cada avance registrado después del commit; `participation/apps.py` se suscribe para enviar el correo a quienes siguen la obra.
- **Seguridad y RNF:** throttle del detalle (NFR_03) en `settings.py` y `sites/views.py`; errores genéricos con referencia (NFR_05) en `core/errors.py`; mensaje genérico en el registro (NFR_06) en `accounts/serializers.py`; validación de imágenes (5 MB e imagen real) en `core/validators.py`.

---

## Cargar obras: `load_sites`

```bash
python manage.py load_sites data/sites.geojson             # crea las obras que no existen
python manage.py load_sites data/sites.geojson --update    # además actualiza las existentes y agrega avances
python manage.py load_sites data/sites.geojson --dry-run   # solo valida, no guarda nada
```

- Lee un `FeatureCollection` GeoJSON (Point o LineString). Una obra se identifica por su nombre: correrlo dos veces no la duplica.
- Obligatorios: `name`, `description`, `type`, `status`, `locality` (código o nombre, sin importar tildes), `entity_acronym` y `data_source` (máx. 200 caracteres).
- Opcionales (vacío o `"NO ENCONTRADO"` = sin dato): `budget`, `start_date`, `contractual_end_date`, `estimated_end_date`, `physical_progress`, `contractor_name`, `contractor_tax_id`, `last_data_update`. Una entidad nueva solo necesita `entity_name`.
- Se aplican las reglas de negocio: una obra en progreso necesita fecha de inicio (BR-15), 100 % exige estado FINISHED y con `--update` el avance nunca baja.
- Las obras inválidas se reportan con el motivo y el resto se carga.
- Se ignoran las claves de trabajo `sources`, `verification_notes`, `loadable` y `missing_to_load`.

`load_sample_sites` carga obras ficticias solo para desarrollo (`--reset` las recrea).

## Actualización automática: `datasync`

Revisa cada semana las fuentes de cada obra y propone cambios (ver la sección *Automatic data updates* del `README.md` de la raíz).

| Comando | Qué hace |
|---|---|
| `python manage.py seed_source_links [archivo]` | Crea las fuentes de cada obra: contratos SECOP II (del `data_source`, la descripción o las notas) y las URL de `sources` del GeoJSON que sean de sitios aceptados |
| `python manage.py sync_sites` | Una actualización ahora. `--dry-run` no guarda nada, `--no-discovery` no busca obras nuevas, `--site <id>` solo esa obra |
| `python manage.py sync_scheduler` | Servicio que la ejecuta cada `--interval-days` días (7 por defecto); es el que corre el contenedor `scheduler` |

- **Fuentes** (`sources/`): `secop.py` (API de datos.gov.co, dataset `jbjy-vk9h`), `pages.py` (lee el % de avance del texto de una página y su fecha de publicación), `trust.py` (qué sitios se aceptan y su nivel) y `http.py` (cliente con User-Agent propio, `robots.txt` y pausa entre peticiones; solo librería estándar).
- **Modelos:** `SourceLink` (dónde buscar cada obra), `UpdateProposal` (cambios encontrados: pendientes, aprobados, descartados o aplicados solos) y `SyncRun` (registro de cada ejecución).
- **Revisión:** en el admin de Django, *Cambios propuestos*. El avance se aprueba en lote o uno por uno; una obra nueva se aprueba en su formulario, con localidad, entidad, tipo y coordenadas.
- **Reglas:** todo cambio pasa por `sites/services.py` (BR-15, BR-22). Lo único que se aplica sin revisión son datos de SECOP II que llenan un vacío, alargan la fecha de fin o suben el valor del contrato.
- **Ajustes opcionales en `settings.py`:** `DATASYNC_MIN_CONTRACT_VALUE` (valor mínimo de un contrato nuevo, 1.000 millones por defecto) y `DATASYNC_DISCOVERY_DAYS` (antigüedad máxima de la firma, 180 días).

## Pruebas

```bash
python manage.py test apps                                    # las 386 pruebas
python manage.py test apps.sites                              # un módulo
python manage.py test apps.accounts.tests.PasswordResetTests  # una clase
```

Las pruebas están en `apps/<módulo>/tests/` (o `tests.py`) y crean su propia base de datos temporal. La CI de GitHub Actions las corre contra MySQL 8.0 en cada push y pull request a `develop` y `main`.

## Variables de entorno

Ver la tabla del `README.md` de la raíz. Lo mínimo: `DJANGO_SECRET_KEY`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` y `DB_HOST`. Sin las variables `DJANGO_EMAIL_*`, los correos se escriben en los registros del contenedor.
