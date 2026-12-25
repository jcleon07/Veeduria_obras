# DistriMaps

**DistriMaps** is a citizen oversight web platform for public construction works in Bogotá, Colombia. Anyone can see where public works are, how far along they are and which roads are closed; registered citizens can follow works, rate them, comment and download a petition letter addressed to the entity in charge.

Final project for **Software Engineering II**, Universidad Nacional de Colombia (2026-II).

---

## Features

**Everyone (no account needed)**
- **Interactive map** of road and building works across Bogotá's 20 localities, synchronized with the search.
- **List, search and filters** by locality, status, type, contractor and responsible entity, with ordering by name, dates, progress or budget.
- **Site detail**: budget, schedule, contractor, responsible entity, progress history chart, milestones, active road closures and photos.
- Only *active* works are listed (they have a start date, are not finished and are below 100 %); a finished work can still be opened by its URL.

**Registered citizens**
- Follow works and get an email when their progress or estimated end date changes.
- Rate works (0–5), comment (one comment per minute) and report other people's comments.
- Download the **site data sheet** and a **petition letter** (*derecho de petición*) as PDF.
- Profile with photo, description, followed works and comment history.
- Password recovery with a 6-digit code sent by email.

**Administrators**
- Dashboard with works per locality and status (clicking a locality lists all its works, finished ones included), a moderation panel for reported comments and the review of the automatic data updates.
- Create, edit and delete works; **register progress** (reaching 100 % finishes the work).
- Manage milestones, road closures and images of each work.
- Review the changes found by the **weekly automatic update** (SECOP II, official pages, the Bogotá Chamber of Commerce and the press) before they reach the public site.

Also available in the API but without a screen yet: side-by-side comparison of 2–4 works, the citywide list of active road closures and the petition writing guide.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19 · TypeScript · Vite · React Router · MUI (+ x-charts) · Tailwind CSS · Leaflet / React-Leaflet (OpenStreetMap) · axios |
| Backend | Python 3.11 · Django 5.2 · Django REST Framework · django-filter · Pillow · ReportLab (PDF) · Gunicorn · WhiteNoise |
| Database | MySQL 8.0 |
| Web server | Nginx (serves the React build and proxies the backend) |
| Infrastructure | Docker · Docker Compose · GitHub Actions (CI) |

## Architecture

DistriMaps is a **layered modular monolith**: a single Django project split into apps (modules), each one organized in layers.

```
Browser ──► Nginx :80 ──┬── /            → React build (static files)
                        ├── /media/      → uploaded files (shared volume)
                        └── /api/, /admin/, /static/ → Django (Gunicorn :8000, 3 workers) ──► MySQL

scheduler (same image as the backend) ── every 7 days ──► sync_sites ──► SECOP II API, IDU, bogota.gov.co, CCB, press
```

- Map tiles are requested by the browser directly from OpenStreetMap.
- Authentication uses Django **sessions + CSRF** (the session cookie is `HttpOnly`; the frontend sends the `csrftoken` cookie back in the `X-CSRFToken` header).
- Emails (progress notifications, password recovery) are sent over SMTP; without SMTP settings they are printed in the backend logs.

### Backend modules

| App | Responsibility |
|---|---|
| `apps/accounts` | Users, profiles and roles (citizen / administrator), registration, session login, password recovery |
| `apps/sites` | Construction sites, localities, contractors, public entities, progress, milestones, road closures, images, statistics and the `load_sites` importer |
| `apps/participation` | Ratings, comments, comment reports and moderation, subscriptions and their email notifications |
| `apps/documents` | PDF generation: petition letter and site data sheet, and the petition guide |
| `apps/core` | Shared code: email service, image validator and the secure API error handler |
| `apps/datasync` | Automatic update (scraper): reads SECOP II, official pages, the CCB and the press every week and proposes changes for review |

### Layers inside each module

```
apps/<module>/
├── models.py        # tables, relations and database constraints
├── selectors.py     # read-only queries
├── services.py      # writes and business rules (BR-xx)
├── serializers.py   # model <-> JSON conversion and input format validation
├── filters.py       # query-string filters (django-filter)
├── views.py         # thin API endpoints: permissions, serializer, service, response
├── urls.py          # routes under /api/v1/<module>/
├── permissions.py   # module-specific permissions
├── admin.py         # Django admin registration
├── management/commands/   # data-loading commands
└── tests/
```

Modules only talk to each other through their `selectors` and `services`, never by using another module's models directly.

### Design patterns

- **Facade**: each module's `services.py` is the single entry point for writes; views, the admin and other modules never write models directly.
- **Observer**: `sites/events.py` publishes an event after a progress record is committed; `participation` subscribes to it to email the followers of the work, without `sites` knowing about `participation`.
- **Adapter** (frontend): `src/adapters/api.ts` wraps axios; pages call typed functions in `src/services/`.

### Non-functional requirements in the code

| Requirement | Where |
|---|---|
| NFR_03 — rate limit on the site detail (60 requests/min per user or IP) | `SiteDetailView` + `DEFAULT_THROTTLE_RATES` in `config/settings.py` |
| NFR_05 — generic error messages with a reference number, details only in the logs | `apps/core/errors.py` |
| NFR_06 — registration does not reveal which emails already have an account | `accounts/serializers.py` |
| Passwords hashed by Django (PBKDF2); recovery codes stored hashed, with expiry and attempt limit | `accounts/services.py` |
| SQL injection: only the Django ORM (parameterized queries), validated filters and whitelisted ordering | `selectors.py`, `filters.py` |
| Uploaded images: max 5 MB, real image content checked with Pillow | `apps/core/validators.py` |

## Repository structure

```
.
├── .github/workflows/ci.yml   # CI: backend checks + tests on MySQL, frontend type-check + build
├── Backend/              # Django project (config/ + apps/), data/, Dockerfile, entrypoint.sh
├── Frontend/             # React + Vite application
├── Nginx/                # Nginx Dockerfile (builds the frontend) and nginx.conf
├── Workshops/            # Course deliverables
├── docker-compose.yml
├── .env.example          # environment variables template
└── README.md
```

See also [`Backend/README.md`](Backend/README.md) and [`Frontend/README.md`](Frontend/README.md).

---

## Getting started

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Compose)
- Git

### 1. Clone and configure

```bash
git clone https://github.com/jcleon07/Proyecto_Ingesoft_II.git
cd Proyecto_Ingesoft_II
cp .env.example .env      # then edit the values
```

| Variable | Purpose |
|---|---|
| `DJANGO_SECRET_KEY` | Django secret key (use a long random value) |
| `DJANGO_DEBUG` | `False` except for local debugging |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated host names, e.g. `localhost` |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Comma-separated origins, e.g. `http://localhost` |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_ROOT_PASSWORD`, `DB_HOST` | MySQL database (`DB_HOST=db` inside Docker Compose) |
| `DJANGO_EMAIL_*`, `DJANGO_DEFAULT_FROM_EMAIL` | Optional SMTP settings; without them emails go to the backend logs |

### 2. Build and start

```bash
docker compose up -d --build
```

On startup the backend automatically runs `migrate` and `collectstatic`. The site is available at **http://localhost** and the Django admin at **http://localhost/admin/**.

> On the very first start MySQL initializes itself and the backend may restart once with `Can't connect to server on 'db'`. It recovers by itself.

### 3. Load data and create an administrator

```bash
docker compose exec backend python manage.py load_localities                         # Bogotá's 20 localities
docker compose exec backend python manage.py load_sites data/sites.geojson           # real works of 2026 (see below)
docker compose exec backend python manage.py createsuperuser                         # administrator account
```

- All loading commands are idempotent. `load_sites` accepts `--update` (refresh existing works and add new progress) and `--dry-run` (only validate the file); invalid features are reported and the rest are loaded.
- `load_sample_sites` loads fictitious works for development only (`--reset` recreates them). Do not mix it with the real data.
- Superusers get the **administrator** role. The web app logs in with the email, so **type your email as the username** in `createsuperuser`. The command does not ask for a name, so the username is used as the display name; set the real first and last name in the Django admin (*Users*).

### Data

`Backend/data/sites.geojson` contains 151 public works in Bogotá (144 can be loaded; the rest are missing a required field). Every feature keeps its `sources` and `verification_notes`: data come from SECOP II (datos.gov.co), IDU, bogota.gov.co, the Bogotá Chamber of Commerce and the press. Progress values marked **ESTIMADO** in the notes were estimated from the elapsed contract time because no published figure was found. `sites.template.geojson` documents the expected format.

---

## Automatic data updates

The `scheduler` service of `docker-compose.yml` runs `python manage.py sync_scheduler`, which launches the synchronization of `apps/datasync` every 7 days (it checks every hour, so restarts neither repeat nor skip a run).

**Sources, in order of trust** (`apps/datasync/sources/trust.py`):

| Tier | Sources | Used for |
|---|---|---|
| 1 · Official | SECOP II open data API (datos.gov.co), IDU, bogota.gov.co and other `.gov.co` sites, RenoBo, EAAB | Contract value, dates and contractor; physical progress |
| 2 · Trusted | Bogotá Chamber of Commerce (CCB) observatory | Physical progress |
| 3 · Press | El Tiempo, El Espectador, Infobae, Publimetro, La FM and other national media | Physical progress, only when there is no official or trusted figure |

Pages from any other site are ignored. Among the figures found for a site, the most trusted source wins; among equals, the most recent.

**What happens with each change:**
- **SECOP II contract data** (by contract number): filling a missing value, a later contractual end date or a higher contract value is applied automatically; any other difference waits for review.
- **Physical progress** read from the text of the pages ("avance del 71,69 %"): always waits for an administrator, who sees the source, its date and the sentence it comes from.
- **New construction contracts** of Bogotá entities signed in the last 180 days (over 1,000 million pesos) are proposed as new works; the administrator adds the location, which SECOP II does not publish.

Approved changes go through the same services as the rest of the app, so the business rules still apply (progress never goes down, 100 % finishes the work). Review them in the administrator's dashboard (**Actualización de datos** card) or in the Django admin under **Actualización automática de obras → Cambios propuestos**.

```bash
docker compose exec backend python manage.py seed_source_links          # once: sources of each work from data/sites.geojson
docker compose exec backend python manage.py sync_sites --dry-run       # try it without saving anything
docker compose exec backend python manage.py sync_sites                 # run it now (--no-discovery, --site <id>)
docker compose logs -f scheduler                                        # the weekly service
```

The scraper identifies itself as `DistriMapsBot`, respects `robots.txt` and waits between requests to the same site. Sources can be added or turned off per work in the admin (*Fuentes de las obras*); for a page that lists several works, set the text that names the work (e.g. `Grupo 4`).

---

## API

Base path: `/api/v1/`. Responses are JSON; lists are paginated with 20 items (`count`, `next`, `previous`, `results`) unless noted. Writes with a session need the `X-CSRFToken` header.

Access: **Public** = anyone · **Citizen** = logged-in citizen · **User** = any logged-in user · **Admin** = administrator.

### Accounts (`/api/v1/accounts/`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `csrf/` | Public | Sets the `csrftoken` cookie |
| POST | `register/` | Public | Create a citizen account (requires accepting the data policy) |
| POST | `login/` · `logout/` | Public · User | Start / end the session |
| GET, PATCH | `me/` | User | Current profile; PATCH updates name, description and photo (multipart) |
| POST | `password-reset/request/` | Public | Send a 6-digit code by email (same answer whether the email exists or not) |
| POST | `password-reset/verify/` | Public | Check the code |
| POST | `password-reset/confirm/` | Public | Set the new password with the code |

### Sites (`/api/v1/sites/`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `` | Public | Active works. Filters: `locality`, `status`, `type`, `contractor`, `responsible_entity`; `search`; `ordering` (`name`, `start_date`, `estimated_end_date`, `physical_progress`, `budget`, `-` for descending). Administrators can add `include_inactive=true` to also get finished works and planned ones without a start date |
| POST | `` | Admin | Create a work |
| GET | `map/` | Public | Active works with their GeoJSON geometry (not paginated, same filters) |
| GET | `{id}/` | Public | Detail with milestones, images and active road closures (60 requests/min) |
| PATCH, DELETE | `{id}/` | Admin | Edit (progress fields excluded) / delete with everything related |
| GET | `{id}/progress/` | Public | Progress history, oldest first |
| POST | `{id}/progress/` | Admin | Register progress `{physical_progress, estimated_end_date}`; it cannot decrease and 100 % finishes the work |
| GET | `compare/?ids=1,2,3` | User | 2 to 4 works side by side |
| POST | `{id}/milestones/` | Admin | Add a milestone |
| POST | `milestones/{id}/complete/` | Admin | Complete a milestone (default date: today, never in the future) |
| DELETE | `milestones/{id}/` | Admin | Delete a milestone |
| GET | `road-closures/active/` | Public | Road closures in force today (`?locality=`) |
| POST | `{id}/road-closures/` | Admin | Create a road closure (without `end_date` it is indefinite) |
| POST | `road-closures/{id}/end/` | Admin | End a road closure (default date: today) |
| POST | `{id}/images/` | Admin | Upload an image (multipart `image`, optional `caption`; max 5 MB) |
| DELETE | `images/{id}/` | Admin | Delete an image |
| GET | `stats/by-locality/` | Admin | Works per locality and status, including the ones not active yet |
| GET | `localities/` · `contractors/` · `entities/` | Public | Catalogs (not paginated) |

### Participation (`/api/v1/participation/`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `sites/{id}/rating/` | Public | Average and number of ratings |
| GET, POST | `sites/{id}/ratings/` | Public, Citizen | List ratings / rate `{score}` from 0 to 5 |
| GET, POST | `sites/{id}/comments/` | Public, Citizen | List comments (newest first) / publish `{text}` (max 400 characters, one per minute) |
| DELETE | `comments/{id}/` | Author or Admin | Delete a comment and its reports |
| POST | `comments/{id}/reports/` | Citizen | Report a comment once `{reason, details}` |
| GET, POST, DELETE | `sites/{id}/subscription/` | Citizen | Check, subscribe to or cancel email notifications of a work |
| GET | `me/comments/` · `me/subscriptions/` | Citizen | My comments / the works I follow |
| GET | `reports/?status=PENDING` | Admin | Reports to moderate |
| POST | `reports/{id}/resolve/` | Admin | Dismiss a report |
| GET | `reports/stats/by-month/?months=6` | Admin | Reports per month for the moderation chart |

### Automatic update (`/api/v1/datasync/`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `proposals/?status=PENDING&kind=PROGRESS` | Admin | Changes found by the synchronization (`kind`: `PROGRESS`, `CONTRACT`, `NEW_SITE`), newest first |
| POST | `proposals/{id}/approve/` | Admin | Apply a pending change; progress may carry `estimated_end_date`, a new site needs `name`, `type`, `locality`, `responsible_entity`, `latitude`, `longitude` |
| POST | `proposals/{id}/reject/` | Admin | Discard a pending change `{note}` |
| GET | `summary/` | Admin | Pending changes per kind and the last run |
| GET | `runs/` | Admin | Log of the runs |

### Documents (`/api/v1/documents/`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `petition-guide/` | Public | How to write a petition |
| GET | `sites/{id}/petition/` | Citizen | Petition letter in PDF, filled with the citizen's and the entity's data |
| GET | `sites/{id}/sheet/` | Citizen | Data sheet of the work in PDF |

---

## Testing and CI

The backend has **386 automated tests** (unit tests of models, services and selectors; API integration tests; tests of the importer, the admin forms, permissions, security, the rate limit and the scraper, with the external sites simulated).

```bash
docker compose exec backend python manage.py test apps
docker compose exec backend python manage.py test apps.sites.tests.test_throttling   # one file
```

**GitHub Actions** (`.github/workflows/ci.yml`) runs on every push and pull request to `develop` and `main`:
- **Backend**: `manage.py check`, missing migrations check, `collectstatic` and the full test suite against MySQL 8.0.
- **Frontend**: `npm ci` and `npm run build` (TypeScript check + production build).

The frontend has no automated tests yet.

## Development workflow

- Branches: `main` (stable), `develop` (integration) and feature branches merged into `develop` through pull requests; CI must pass.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat(sites): ...`, `fix(frontend): ...`).

### Migrations

Generate migrations **on your machine**, not inside the container (the container does not mount the source code, so files created there are lost):

```bash
cd Backend
python manage.py makemigrations        # with your local virtual environment activated
```

Commit the generated files, then run `docker compose up -d --build`; the backend applies them on startup.

### Applying frontend changes

The frontend is compiled inside the Nginx image, so restarting is not enough: run `docker compose up -d --build nginx`.

## Known limitations

- The rate limit uses each Gunicorn worker's local memory cache, so the effective limit is per worker, not shared.
- Response times have not been measured and there are no load tests.
- Some backend validation messages are still in English.

## Team

| Member |
|---|
| Alejandro Ramírez Núñez |
| Juan Felipe Quiroga Medina |
| Juan Camilo López León |
| Juan David Yopasa Maldonado |

Universidad Nacional de Colombia · Software Engineering II · 2026-II
