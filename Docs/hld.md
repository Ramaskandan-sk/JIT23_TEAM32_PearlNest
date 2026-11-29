# PERLNEST — High-Level Design (HLD)

**System Name:** PERLNEST (Panoramic Evaluation and Recognition using Learning for Neural-Enhanced Smart Teeth)  

**Document Version:** 1.0.0  

**Status:** Approved Architecture  

**Author:** PERLNEST Systems Architecture Team  

---

## 1. Architecture Overview & Principles

PERLNEST is architected as a **high-throughput, modular clinical diagnostic platform** that decouples deep-learning computer vision inference from web presentation and persistence. The system balances **real-time sub-second chairside inference** with **robust enterprise reliability** through a dual-mode persistence fallback.

### 1.1 Architectural Principles

1. **Separation of Concerns:** Deep learning inference (`perlnest_pipeline.py`) is completely decoupled from HTTP transport and web framework concerns (`backend/api.py`).

2. **Graceful Degradation:** The database subsystem operates seamlessly whether connected to an enterprise MongoDB instance or falling back to a zero-configuration embedded local document store (`perlnest_store.json`).

3. **Stateless Inference:** The AI engine processes images in-memory via OpenCV/PyTorch arrays without requiring intermediate temporary disk writes, maximizing I/O speed.

4. **Role-Based Security Boundary:** Strict domain segregation ensures patient users cannot access clinical charts, administrative metrics, or other patients' radiographic studies.

5. **Standardized Clinical Semantics:** Full compliance with the international **FDI Two-Digit World Dental Federation** tooth numbering standard and **ADA CDT (Code on Dental Procedures and Nomenclature)** coding.

---

## 2. System Context (C4 Model — Level 1)

The following diagram illustrates how PERLNEST fits into the clinical healthcare ecosystem:
```mermaid

flowchart TD

    subgraph Users["System Users"]

        Doctor["Dental Clinician / Radiologist\n(Doctor Portal)"]

        Patient["Dental Patient\n(Patient Portal)"]

    end



    subgraph PERLNEST_System["PERLNEST Dental Intelligence Platform"]

        WebApp["PERLNEST Web Application\n(React 18 / Tailwind / 3D Canvas)"]

        APIService["PERLNEST REST API\n(Flask / Python 3.8+)"]

        AIEngine["Deep Learning Inference Engine\n(YOLOv8 Ensemble & Spatial Fusion)"]

        StorageEngine["Dual-Mode Data Store\n(MongoDB or Embedded JSON Store)"]

    end



    subgraph External["External Systems & Future Connectors"]

        EHR["Practice Management / EHR\n(HL7 / FHIR Standards)"]

        PACS["Hospital PACS / DICOM Archives\n(Orthopantomogram Storage)"]

        Insurance["Dental Insurance Clearinghouse\n(ADA CDT Claims)"]

    end



    Doctor -->|Inspects X-rays, updates charts, reviews AI findings| WebApp

    Patient -->|Views findings, explores 3D tooth arch, books appointments| WebApp

    WebApp -->|HTTPS REST Calls / JSON & Multipart Data| APIService

    APIService -->|Raw image tensor handoff| AIEngine

    AIEngine -->|Normalized detection & segmentation results| APIService

    APIService -->|Read / Write clinical records, users, appointments| StorageEngine

    APIService -.->|Export clinical reports / CDA| EHR

    APIService -.->|Future DICOM Query / Retrieve| PACS

    APIService -.->|Insurance pre-authorization narratives| Insurance

```
---

## 3. Container Architecture (C4 Model — Level 2)

The system consists of five distinct runtime containers and modules:
```mermaid

graph TB

    subgraph ClientContainer["Client Tier (Browser)"]

        SPA["React 18 Single Page Application\n- Vite Build System\n- Tailwind CSS & Lucide Icons\n- Three.js / HTML5 2D Canvas Viewer\n- Auth Context & Protected Routing"]

    end



    subgraph ServerContainer["Application & Inference Tier (Flask)"]

        API["Flask REST API Server (Port 5000)\n- Authentication & RBAC Filter\n- Request Validation & Image Decoding\n- JSON Normalizer & Error Handler\n- Copilot Decision Engine ('Ask Pearl')"]



        subgraph PipelineSubsystem["Inference Pipeline Subsystem"]

            M1["Model 1: YOLOv8n Object Detector\n(32 FDI Classes: 11-48)"]

            M2["Model 2: YOLOv8n-Seg Instance Segmenter\n(1 Class: Caries)"]

            M3["Model 3: YOLOv8n-Seg Instance Segmenter\n(5 Classes: Restorations & Findings)"]

            Fusion["Spatial IoU Fusion & Deduplication Engine"]

        end

    end



    subgraph StorageTier["Persistence Tier"]

        DBMgr["DatabaseManager Proxy"]

        MongoDB[("Primary: MongoDB\n'perlnest_db'\nCollections: users, scans, appointments")]

        JSONStore[("Fallback: Embedded JSON Store\n'perlnest_store.json'\nSynchronous UTF-8 Disk Serialization")]

    end



    SPA -->|Multipart Form Upload /api/analyze| API

    SPA -->|JSON REST /api/auth, /api/scans, /api/appointments| API

    API -->|numpy BGR array| PipelineSubsystem

    M1 --> Fusion

    M2 --> Fusion

    M3 --> Fusion

    Fusion -->|Fused DataFrame & Annotated Image| API

    API --> DBMgr

    DBMgr -->|If Active| MongoDB

    DBMgr -->|If Inactive / Network Fail| JSONStore

```
---

## 4. Component Architecture & Subsystems (C4 Model — Level 3)

### 4.1 Frontend Architecture (`frontend/src/`)

The frontend is built on **React 18** with functional components, modern React hooks, and Vite for optimal bundle chunking:

- **`AuthContext.jsx`:** Centralized state management for authenticated session tokens, user profile data, and role verification (`doctor` vs. `patient`).

- **`App.jsx`:** Declarative client-side router with route protection and role-gated navigation tabs.

- **`AnalysisPage.jsx`:** The primary AI Studio interface coordinating file uploads, confidence sliders, live processing telemetry, and synchronized inspection.

- **`MedicalImageViewer.jsx`:** Medical viewport supporting canvas layering, dual-image comparison (original vs. annotated), zoom/pan controls, and visual layer toggling (teeth, caries, fillings).

- **`FdiGridMap.jsx`:** Interactive two-dimensional dental arch rendering all 4 quadrants with color-coded tooth status badges (Green = Healthy, Red = Caries, Amber = Filling, Purple = Crown, Blue = Implant).

- **`DentalArch3D.jsx`:** Three.js procedural rendering of the anatomical mandibular and maxillary arches with raycasting for tooth selection.

- **`ClinicalReportModal.jsx`:** Generates and previews formal multi-page Clinical Diagnostic Reports with QR code validation and instant PDF export.

- **`TreatmentCostEstimator.jsx`:** Dynamic financial calculator providing ADA CDT billing code breakdowns and insurance copay estimates.

- **`DoctorDashboard.jsx` & `PatientDashboard.jsx`:** Role-specialized portals providing clinical records management, appointment booking, and diagnostic reviews.

### 4.2 Backend REST Services (`backend/api.py`)

Flask server configured with strict middleware:

- **`MAX_CONTENT_LENGTH = 25 MB`:** Safeguards against denial-of-service memory exhaustion.

- **CORS Middleware:** Whitelists frontend origin domains (`http://localhost:5173`, etc.).

- **Image Normalizer (`normalize_pipeline_result`):** Converts raw NumPy image arrays into base64 PNG data URLs and serializes pandas DataFrames into JSON-safe dictionaries.

- **System & Telemetry Services:** Health checks, model architecture benchmark metrics, and execution latency reporting.

### 4.3 Deep Learning Pipeline (`perlnest_pipeline.py`)

Encapsulates three PyTorch-backed YOLOv8 networks:

- **Model Path Resolver (`_resolve_model_path`):** Dynamically locates trained `.pt` weight files by querying environment variable overrides, project root paths, or local working directories.

- **Model 1 (Tooth Detection):** Evaluates dental arches to output 32 bounding boxes labeled with FDI numbers (confidence default 0.25).

- **Model 2 (Caries Segmentation):** Generates binary masks for carious lesions (confidence default 0.25).

- **Model 3 (Findings Segmentation):** Generates multi-class masks for existing interventions (`Implant`, `Filling`, `Composite filling`, `Amalgam filling`, `Crown`) with default confidence 0.50.

- **Spatial Overlap Fusion Engine:** Analyzes spatial intersection matrices between bounding boxes and masks to aggregate findings tooth-by-tooth.

### 4.4 Dual-Mode Storage Engine (`backend/database.py`)

Implements the **Proxy Pattern** with automatic failover:

- On instantiation, queries MongoDB with a `serverSelectionTimeoutMS=1500`.

- If connection succeeds, establishes `is_mongo = True` and binds to `perlnest_db`.

- If connection fails or times out, logs a warning and transparently initializes `LOCAL_DB_FILE` (`backend/perlnest_store.json`).

- Exposes uniform CRUD interfaces: `create_user`, `authenticate`, `get_scans`, `save_scan`, `create_appointment`, `update_appointment_status`.

---

## 5. End-to-End Data Flow & Sequence Diagrams

### 5.1 Panoramic Radiograph Analysis Flow

The following sequence diagram details the end-to-end processing pipeline from initial upload to rendering:
```mermaid

sequenceDiagram

    autonumber

    actor Clinician as Doctor / Clinician

    participant UI as React MedicalImageViewer

    participant API as Flask REST Gateway (/api/analyze)

    participant Pipe as perlnest_pipeline.py

    participant M1 as YOLOv8n (Tooth Detection)

    participant M2 as YOLOv8n-Seg (Caries)

    participant M3 as YOLOv8n-Seg (Findings)

    participant Fusion as Spatial IoU Fusion Engine

    participant DB as DatabaseManager



    Clinician->>UI: Selects OPG Radiograph (.jpg/.png) & Clicks Analyze

    UI->>API: POST /api/analyze (multipart/form-data: file, thresholds, patient_id)

    API->>API: Validate file format, size <= 25MB, decode to BGR NumPy array



    API->>Pipe: analyze_image(original_bgr, conf1, conf2, conf3)

    par Parallel Inference Execution

        Pipe->>M1: predict(image, conf=model1_conf)

        M1-->>Pipe: Tooth BBoxes [x1, y1, x2, y2, FDI_class, conf]

    and

        Pipe->>M2: predict(image, conf=model2_conf)

        M2-->>Pipe: Caries Masks [polygons, conf]

    and

        Pipe->>M3: predict(image, conf=model3_conf)

        M3-->>Pipe: Finding Masks [polygons, class_id, conf]

    end



    Pipe->>Fusion: fuse_findings(tooth_boxes, caries_masks, finding_masks)

    Fusion->>Fusion: Compute IoU & Containment Overlaps

    Fusion->>Fusion: Deduplicate & Resolve Class Specificity

    Fusion->>Fusion: Construct Tooth-Wise Findings DataFrame

    Fusion->>Fusion: Render Multi-Layer Annotated BGR Canvas

    Fusion-->>Pipe: Return Dict {annotated, dataframe, fused_summary}

    Pipe-->>API: Return Pipeline Result



    API->>API: normalize_pipeline_result() -> Base64 Images + JSON rows

    opt Auto-Save Patient Scan Record

        API->>DB: save_scan(patient_id, original, annotated, summary, rows)

        DB-->>API: Saved scan_id

    end

    API-->>UI: HTTP 200 OK (JSON Payload)

    UI->>UI: Render Split View Radiograph, FDI Grid Map, and Findings Table

```
### 5.2 Role-Based Authentication & Guarding Flow
```mermaid

sequenceDiagram

    autonumber

    actor User as Doctor or Patient

    participant LoginUI as LoginPage.jsx

    participant AuthAPI as /api/auth/login

    participant DBMgr as DatabaseManager

    participant Store as MongoDB / Local JSON Store



    User->>LoginUI: Enters Email, Password, and Selects Role Tab

    LoginUI->>AuthAPI: POST /api/auth/login {email, password, role}

    AuthAPI->>DBMgr: authenticate(email, password)

    DBMgr->>Store: Lookup user by email

    Store-->>DBMgr: Return user record (with password_hash)

    DBMgr->>DBMgr: check_password_hash(hash, password)



    alt Invalid Credentials

        DBMgr-->>AuthAPI: None

        AuthAPI-->>LoginUI: HTTP 401 Unauthorized ("Invalid email or password")

    else Valid Credentials

        DBMgr-->>AuthAPI: User Object {id, email, role, full_name}

        alt Role Mismatch (e.g. Patient attempts Doctor Portal)

            AuthAPI-->>LoginUI: HTTP 403 Forbidden ("Access Denied: Role mismatch")

        else Role Matched

            AuthAPI-->>LoginUI: HTTP 200 OK {token, user}

            LoginUI->>LoginUI: Set AuthContext token & redirect to Dashboard

        end

    end

```
---

## 6. Deployment Architectures & Topologies

PERLNEST supports three distinct deployment topologies depending on clinical infrastructure requirements:

### 6.1 Topology A: Standalone Chairside Edge Workstation (Recommended for Private Clinics)

- **Deployment:** Single all-in-one clinical PC running Windows 11 or Linux.

- **Hardware:** Intel Core i7 / AMD Ryzen 7, 16 GB RAM, NVIDIA GeForce RTX 3060/4060 GPU.

- **Hosting:** Python Flask server listening on `127.0.0.1:5000`; React SPA compiled to static production assets in `frontend/dist/` served directly by Flask.

- **Persistence:** Embedded `perlnest_store.json` providing zero external dependencies.