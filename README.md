# DistriMaps

**DistriMaps** is a citizen oversight web platform for public construction works in Bogotá, Colombia. It lets anyone see where public works are, how far along they are and which roads are closed, and lets registered citizens follow works, rate them, comment and send petitions to the responsible entities.

Final project for **Software Engineering II**, Universidad Nacional de Colombia (2026-II).

---

## Features

- **Interactive map** of road and building works across Bogotá's 20 localities, plus a layer of active road closures.
- **Search and filters** by locality, status, type, contractor and responsible entity.
- **Site detail**: budget, schedule, physical progress history, milestones, photos, contractor and the public entity in charge (with its petition contacts).
- **Registered citizens**: follow works and get notified of progress updates, rate works, comment, report comments and compare works side by side.
- **Administrators**: manage works, progress records, milestones, road closures and images, and moderate reported comments.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19 · TypeScript · Vite · Leaflet / React-Leaflet (OpenStreetMap) · MUI · Tailwind CSS |
| Backend | Python 3.11 · Django 5.2 · Django REST Framework · django-filter · Gunicorn · WhiteNoise |
| Database | MySQL 8.0 |
| Web server | Nginx (serves the React build and proxies the API) |
| Infrastructure | Docker · Docker Compose |

## Architecture

DistriMaps is a **layered modular monolith**: a single Django project split into apps (modules), each one organized in layers.

```
Browser ──► Nginx :80 ──┬── /            → React build (static files)
                        ├── /media/      → uploaded files (shared volume)
                        └── /api/, /admin/, /static/ → Django (Gunicorn :8000) ──► MySQL
```

- Map tiles are requested by the browser directly from OpenStreetMap.
- Email notifications are sent synchronously over SMTP from the service layer.

### Backend modules

| App | Responsibility |
|---|---|
| `apps/accounts` | Users, profiles and roles (citizen / administrator), registration and authentication |
| `apps/sites` | Construction sites, localities, contractors, public entities, progress, milestones, road closures and images |
| `apps/participation` | Ratings, comments, comment reports and subscriptions |
| `apps/documents` | Documents and petitions related to construction sites |
| `apps/core` | Shared utilities (email service, common base classes) |

### Layers inside each module

```
apps/<module>/
├── models.py        # tables, relations and constraints
├── selectors.py     # read-only queries
├── services.py      # writes and business rules (BR-xx)
├── serializers.py   # model <-> JSON conversion and input validation
├── filters.py       # query-string filters (django-filter)
├── views.py         # thin API endpoints
├── urls.py          # routes under /api/v1/<module>/
├── permissions.py   # module-specific permissions
├── admin.py         # Django admin registration
├── management/commands/   # data-loading commands
└── tests/
```

Modules only talk to each other through their `selectors` and `services`, never by using another module's models directly.

## Repository structure

```
.
├── Backend/              # Django project (config/ + apps/), Dockerfile, entrypoint.sh
├── Frontend/             # React + Vite application
├── Nginx/                # Nginx Dockerfile (builds the frontend) and nginx.conf
├── Workshops/            # Course deliverables
├── docker-compose.yml
├── .env.example          # environment variables template
└── README.md
```

---

## Getting started

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Compose)
- Git

### 1. Clone and configure

```bash
git clone <repository-url>
cd Veeduria_Obras
cp .env.example .env
```

### 2. Build and start

```bash
docker compose up -d --build
```

On startup the backend automatically runs `migrate` and `collectstatic`. The site is available at **http://localhost**.

> On the very first start MySQL initializes itself and the backend may restart once with `Can't connect to server on 'db'`. It recovers by itself.

### 3. Load initial data

```bash
docker compose exec backend python manage.py load_localities      # Bogotá's 20 localities
docker compose exec backend python manage.py load_sample_sites    # sample works (development only)
```

Both commands are idempotent. `load_sample_sites --reset` deletes and recreates only the sample data.

## API

Base path: `/api/v1/`. Read endpoints are public; write endpoints require an authenticated session.

### Sites (`/api/v1/sites/`)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/sites/` | Paginated list. Filters: `locality`, `status`, `type`, `contractor`, `responsible_entity`; `search`; `ordering` |
| GET | `/api/v1/sites/map/` | All sites with their GeoJSON geometry (not paginated) |
| GET | `/api/v1/sites/{id}/` | Site detail with milestones, images and active road closures |
| GET | `/api/v1/sites/{id}/progress/` | Progress history, oldest first |
| GET | `/api/v1/sites/road-closures/active/` | Road closures in force today (`?locality=`) |
| GET | `/api/v1/sites/stats/by-locality/` | Administrators only. Every locality with its number of sites per status (`counts`) and `total`, including sites that are not active yet |
| GET | `/api/v1/sites/localities/` | Localities with their number of sites |
| GET | `/api/v1/sites/contractors/` | Contractors |
| GET | `/api/v1/sites/entities/` | Public entities |

Endpoints of the other modules will be documented as they are implemented.

---

## Development workflow

### Migrations

Generate migrations **on your machine**, not inside the container (the container does not mount the source code, so files created there are lost):

```bash
cd Backend
python manage.py makemigrations        # with your local virtual environment activated
```

Commit the generated files, then run `docker compose up -d --build`; the backend applies them on startup.

## Team

| Member |
|---|
| Alejandro Ramírez Núñez |
| Juan Felipe Quiroga Medina |
| Juan Camilo López León |
| Juan David Yopasa Maldonado |

Universidad Nacional de Colombia · Software Engineering II · 2026-II
