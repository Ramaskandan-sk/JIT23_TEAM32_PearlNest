# PERLNEST — Panoramic Dental AI & Clinical EHR Platform

[![Python](https://img.shields.io/badge/Python-3.10+-blue.svg)](https://www.python.org/downloads/)
[![React](https://img.shields.io/badge/React-18-61DAFB.svg)](https://react.dev/)
[![Flask](https://img.shields.io/badge/Backend-Flask%20%2B%20Waitress-000000.svg)](https://flask.palletsprojects.com/)
[![YOLOv8](https://img.shields.io/badge/Vision-YOLOv8%20Ultralytics-00FFFF.svg)](https://github.com/ultralytics/ultralytics)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)

**PERLNEST** (*Panoramic Evaluation and Recognition using Learning for Neural-Enhanced Smart Teeth*) is a full-stack dental AI radiographic screening and electronic health record (EHR) platform. It combines three specialized YOLOv8 models with spatial tooth-wise fusion, role-based Doctor and Patient portals, real-time appointment scheduling, clinical PDF reporting, and treatment cost estimation (`₹`).

---

## Key Capabilities

### 1. Multi-Model Dental Computer Vision (`perlnest_pipeline.py`)
- **Model 1 — Tooth Detection & FDI Numbering (`YOLOv8n`)**: Detects and classifies all 32 permanent teeth (`FDI 11–48`) with `97.9% mAP@50`, `95.4% Precision`, and `95.0% Recall`.
- **Model 2 — Caries Segmentation (`YOLOv8n-Seg`)**: Instance segmentation for carious enamel/dentin lesions (`99.3% mAP@50`, `98.1% Precision`, `99.4% Recall`).
- **Model 3 — Findings & Restorations Segmentation (`YOLOv8n-Seg`)**: Segments `Filling`, `Composite`, `Amalgam`, `Crown`, and `Implant` fixtures.
- **Spatial Mask-to-Box Fusion**: Computes pixel-overlap IoU/intersection between pathology/restoration masks and FDI tooth bounding boxes (thread-safe inference protected by `_INFERENCE_LOCK`), generating a structured 32-tooth clinical ledger.

### 2. Full-Stack Clinical Portals & Workstation (`frontend/` + `backend/`)
- **AI Radiograph Studio (`/studio`)**:
  - 3-step sequential workflow: **Upload Radiograph → Calibrate Thresholds & Run Analysis → Sync Clinical Notes to EHR**.
  - Interactive `MedicalImageViewer` (split-wipe, side-by-side comparison, zoom/pan, fullscreen), **3D Anatomical Arch** (`Three.js`), and **32 FDI Matrix**.
  - CSV export of tooth-wise findings, PNG overlay download, and AI Clinical Copilot drawer.
- **Doctor Clinical Portal (`/doctor/dashboard`)**:
  - Interactive KPI cards, paginated patient directory (clickable `mailto:` / `tel:`), triage filters (`All`, `Pending Review`, `Caries Flagged`, `Diagnosed`), inline `MedicalImageViewer` inside scan review modal, SOAP note saving, side-by-side longitudinal scan comparison, ReportLab clinical PDF export, and chairside appointment management.
- **Patient Dental Portal (`/patient/dashboard`)**:
  - Personal dental summary cards, scan history with **Tooth-by-Tooth FDI Chart** and plain-English **Patient Education Guide**, radiograph upload with optional dentist symptoms/questions, dynamic clinician selection and real-time slot availability booking, Treatment Cost & Insurance Estimator (`₹`), and AI Assistant.
- **Public & Informational Views**: Landing Showcase (`/`), Benchmarks (`/benchmarks`), Architecture & Scope (`/architecture`), About (`/about`), Contact Us (`/contact`), Unified Sign In / Registration (`/login`, `/register`), Profile & Password Settings modal, and global Accessibility Preferences (High Contrast & Larger Text).

---

## Quick Start

### Prerequisites
- **Python** 3.10+
- **Node.js** 18+ (for building/running the React frontend)
- **MongoDB** (optional — connects automatically if running on `MONGO_URI`; falls back cleanly to an embedded local JSON store when inactive)

### 1. Install Python Dependencies
```bash
pip install -r requirements.txt
```

### 2. Install Frontend Dependencies & Build Production UI
```bash
cd frontend
npm install
npm run build
cd ..
```

### 3. Confirm Trained YOLO Model Weights
Ensure the 3 trained weight files are present under `runs/`:
- `runs/detect/train-model1-retrained/weights/best.pt`
- `runs/segment/train-2/weights/best.pt`
- `runs/segment/model3-filling-segmentation/weights/best.pt`

---

## Running the Application

### Production Server (Serves API + Built React UI on Port `5000`)
```bash
python serve.py
```
Open **http://127.0.0.1:5000** in your browser.

### Local Development Mode (Hot-Reload Frontend + Flask API)
- **Terminal 1 (Backend API):**
  ```bash
  python backend/api.py
  ```
- **Terminal 2 (Frontend Vite Dev Server):**
  ```bash
  cd frontend
  npm run dev
  ```
Open **http://localhost:5173** in your browser.

### Demo Accounts (Seeded on Startup)
- **Doctor Portal:** `doctor@pearl.ai` / `doctor123`
- **Patient Portal:** `patient@pearl.ai` / `patient123`

*(One-click demo sign-in buttons are also available on `/login`.)*

---

## Environment Variables (Optional)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `MONGO_URI` | `mongodb://localhost:27017/` | MongoDB connection string |
| `PERLNEST_DB_NAME` | `perlnest_db` | MongoDB database name |
| `JWT_SECRET` | Auto-generated in `backend/.jwt_secret` | HMAC-SHA256 JWT signing key (`>= 32` chars recommended) |
| `JWT_EXPIRY_HOURS` | `12` | JWT session token lifetime in hours |
| `DOCTOR_INVITE_CODE` | *unset* | Required provisioning code when registering new doctor accounts |
| `ALLOWED_ORIGINS` | `http://127.0.0.1:5173,http://localhost:5173,...` | Comma-separated CORS origins for `/api/*` |
| `PERLNEST_HOST` | `127.0.0.1` | Host interface for `serve.py` |
| `PERLNEST_PORT` | `5000` | Port for `serve.py` |
| `PERLNEST_THREADS` | `6` | Waitress WSGI worker thread count |
| `PERLNEST_MODEL1_PATH` / `2` / `3` | Under `runs/` | Override default YOLO `.pt` weight file paths |

---

## Testing & Verification

```bash
# Backend integration, RBAC, PDF, booking & security tests
python backend/test_clinical_website.py

# Frontend utility unit tests
node --test frontend/src/utils/findingMath.test.js

# Production frontend bundle check
cd frontend && npm run build
```

---

## Project Structure

```text
PearlNest_AI_Dental_Health_Care/
├── backend/
│   ├── api.py                   # Flask REST API + SPA static hosting
│   ├── database.py              # MongoDB / fallback store, JWT & RBAC persistence
│   ├── clinical_report_pdf.py   # ReportLab clinical PDF diagnostic report generator
│   └── test_clinical_website.py # Integration & security test suite
├── frontend/
│   ├── public/                  # Favicon, logo & demo sample radiograph
│   ├── src/
│   │   ├── components/          # Portals, AI Studio, Viewer, Copilot, Modals
│   │   ├── context/             # AuthContext (JWT session state)
│   │   └── utils/               # API client, PDF download, FDI & cost helpers (+ tests)
│   ├── index.html
│   └── package.json
├── Docs/                        # Architecture, HLD/LLD & design documentation
├── runs/                        # YOLO model weights
├── perlnest_pipeline.py         # Multi-model YOLO inference & spatial fusion engine
├── serve.py                     # Waitress production WSGI entrypoint
├── requirements.txt
├── LICENSE
├── .gitignore
└── README.md
```

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## Clinical Decision-Support Notice

PERLNEST provides multi-model deep learning assistance for panoramic dental radiography (`OPG`) and clinical workflow support. Model predictions, segmentation overlays, and cost estimates support triage and patient communication; final diagnostic interpretation and treatment planning remain the responsibility of a licensed dental practitioner.
