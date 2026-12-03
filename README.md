# DriveGo — Online Vehicle Rental & Reservation System

**Sabaragamuwa University of Sri Lanka | Faculty of Computing | IS 7108 – Web Service Technology**

DriveGo is a full-stack academic vehicle rental and reservation platform designed to run 100% locally on Windows (`localhost`) with zero paid hosting, zero external cloud databases, and zero paid APIs. It demonstrates real-world integration between **RESTful JSON Web Services** and an **independent SOAP/XML/WSDL Pricing Web Service**.

---

## Quick Start (Windows Localhost)

1. Ensure **Git**, **Node.js (v20+)**, and **npm (v10+)** are installed.
2. Double-click **`SETUP.bat`** (installs dependencies, generates local secrets & `.env`, runs Prisma SQLite migrations, seeds 12 Sri Lankan vehicles and demo accounts).
3. Double-click **`START.bat`** (starts SOAP on `5001`, REST backend on `5000`, React frontend on `5173`, waits for health checks, and opens the browser).
4. View locally generated demo login credentials in **`.local/demo-accounts.txt`** (Git-ignored).
5. To stop only DriveGo processes cleanly, double-click **`STOP.bat`**.

## Localhost Service URLs

| Service | URL | Protocol / Format |
| :--- | :--- | :--- |
| **DriveGo Website** | http://localhost:5173 | React + Vite SPA |
| **RESTful Backend API** | http://localhost:5000/api/v1 | HTTP / JSON |
| **Swagger OpenAPI Docs** | http://localhost:5000/api/docs | OpenAPI 3.0 UI |
| **Independent SOAP Service** | http://localhost:5001/soap/rental | SOAP 1.1 / XML |
| **WSDL Service Contract** | http://localhost:5001/soap/rental?wsdl | WSDL 1.1 / XSD |
| **Web Service Inspector** | http://localhost:5173/inspector | Live REST + SOAP Demo UI |

## Architecture Overview

```mermaid
flowchart LR
  User["Browser (React + TypeScript :5173)"] -->|"REST JSON (/api/v1)"| API["Express REST Backend (:5000)"]
  API -->|"Prisma ORM"| DB[("SQLite Database (prisma/dev.db)")]
  API -->|"Node.js SOAP Client (XML)"| SOAP["Independent SOAP Service (:5001)"]
  SOAP -->|"WSDL 1.1 / XML Response"| API
```

## Team Automation Toolkit (`TEAM-MENU.bat`)

- **`SETUP.bat`**: First-time setup, `.env` generation, migrations, and seeding.
- **`START.bat` / `STOP.bat`**: Health-checked startup and PID-tracked safe shutdown.
- **`scripts/members/01-core.bat` .. `10-yeshika-customer.bat`**: Safe module & feature-branch selector.
- **`COMMIT.bat`**: Ownership-checked, secret-checked, conflict-safe commit and push workflow.
- **`SYNC.bat`**: Safe feature branch synchronization with `develop`.
- **`TEST.bat` / `BUILD.bat`**: Full lint, typecheck, unit/REST/SOAP/concurrency tests, and production builds.
- **`RESET-DEMO.bat`**: Backed-up local SQLite demo database reset.

## Documentation Index

- [Project Overview](docs/PROJECT_OVERVIEW.md)
- [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [REST API Guide](docs/REST_API_GUIDE.md)
- [SOAP & WSDL Guide](docs/SOAP_WSDL_GUIDE.md)
- [Team Contribution Guide](docs/TEAM_CONTRIBUTION_GUIDE.md)
- [Git Workflow](docs/GIT_WORKFLOW.md)
- [Conflict Recovery Guide](docs/CONFLICT_RECOVERY.md)
- [Windows Setup Guide](docs/WINDOWS_SETUP.md)
- [Security Guide](docs/SECURITY_GUIDE.md)
- [Testing Guide](docs/TESTING_GUIDE.md)
- [Live Demonstration Script](docs/LIVE_DEMONSTRATION.md)
- [Viva Questions (All 10 Members)](docs/VIVA_QUESTIONS.md)
- [Academic Requirements Mapping](docs/ACADEMIC_REQUIREMENTS_MAPPING.md)
- [Third-Party Acknowledgements](docs/THIRD_PARTY_ACKNOWLEDGEMENTS.md)
