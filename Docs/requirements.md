# PERLNEST — Software Requirements Specification (SRS)

**System Name:** PERLNEST (Panoramic Evaluation and Recognition using Learning for Neural-Enhanced Smart Teeth)  
**Document Version:** 1.0.0  
**Target Platform:** Web (React 18 SPA) & API Backend (Python 3.8+ / Flask / PyTorch / Ultralytics)  
**Status:** Approved / Implemented  

---

## 1. Executive Summary & Product Vision

### 1.1 Product Purpose
**PERLNEST** is an enterprise-grade chairside artificial intelligence and dental clinic management system designed to assist oral healthcare clinicians, maxillofacial radiologists, dental hygienists, and patients. By integrating deep-learning computer vision models with real-time electronic health records (EHR), PERLNEST automates the detection of individual teeth under the universal FDI Two-Digit World Dental Federation notation, performs sub-millimeter instance segmentation of dental caries and restorative structures, and facilitates seamless clinical documentation.

### 1.2 Core Problem Statement
Dental panoramic radiographs (orthopantomograms or OPGs) represent complex anatomical structures compressed into a two-dimensional projection. Clinicians routinely review dozens of radiographs daily under intense time constraints. This leads to diagnostic fatigue, inter-observer variability in micro-caries detection, inconsistent manual charting, and communication gaps between clinicians and patients regarding treatment plans and associated costs.

### 1.3 Solution Vision
PERLNEST acts as an intelligent chairside copilot that:
1. Ingests standard panoramic dental X-rays (JPG, JPEG, PNG).
2. Executes sub-second inference across an ensemble of three specialized YOLOv8 neural networks.
3. Maps findings to an interactive 32-tooth universal FDI grid using spatial IoU fusion.
4. Generates instant, hospital-grade Clinical Diagnostic PDF Reports with ADA/CDT billing codes.
5. Bridges the clinician-patient divide with interactive 2D/3D dental arches, insurance cost estimators, appointment scheduling, and role-based portals.

---

## 2. User Personas & Stakeholders

| Persona | Role | Primary Goals | Key Pain Points |
| :--- | :--- | :--- | :--- |
| **Dr. Sarah Mitchell, DDS** | General Dentist / Clinic Lead | Rapid diagnostic second opinion; automated chart population; error-free insurance billing narratives. | Manual charting takes 10+ minutes per patient; early interproximal caries can be missed. |
| **Dr. Elena Rostova, DMD** | Oral & Maxillofacial Radiologist | High-throughput batch auditing; verification of restorative margins (fillings, crowns, implants). | High diagnostic fatigue; tedious FDI tooth labeling across hundreds of panoramic scans. |
| **Alex Johnson** | Dental Patient | Understanding radiograph findings without intimidating medical jargon; transparent treatment costs. | Confusion regarding proposed procedures; lack of price transparency and fear of pain. |
| **Marcus Vance** | Practice Office Manager | Real-time appointment scheduling; claim pre-authorization; patient retention and compliance tracking. | Friction in scheduling; rejected insurance claims due to lacking diagnostic documentation. |

---

## 3. Functional Requirements (FR)

### Module 1: Image Acquisition & Preprocessing
- **FR-1.1 (Format Support):** The system shall accept orthopantomogram images in `JPEG`, `JPG`, and `PNG` formats.
- **FR-1.2 (Payload Limits):** The system shall enforce a maximum file upload limit of 25 MB per scan image.
- **FR-1.3 (Image Normalization):** Uploaded images must be converted from raw bytes to BGR arrays (OpenCV), validated for minimum dimension thresholds (≥ 512×256 pixels), and converted to RGB color spaces for model ingestion.
- **FR-1.4 (Input Sanitization):** Corrupt or non-image payloads must be rejected with HTTP 400 and human-readable diagnostic messages.

### Module 2: Deep Learning Inference Pipeline
- **FR-2.1 (Model 1 — Tooth Detection & FDI Numbering):**
  - The system shall detect up to 32 permanent teeth using a custom-trained YOLOv8n detector.
  - Each tooth must be assigned its exact FDI two-digit code:
    - Upper Right Quadrant: 18, 17, 16, 15, 14, 13, 12, 11
    - Upper Left Quadrant: 21, 22, 23, 24, 25, 26, 27, 28
    - Lower Left Quadrant: 31, 32, 33, 34, 35, 36, 37, 38
    - Lower Right Quadrant: 41, 42, 43, 44, 45, 46, 47, 48
  - The system shall provide configurable confidence filtering (default: 0.25, range: 0.01–0.99).
- **FR-2.2 (Model 2 — Caries Instance Segmentation):**
  - The system shall segment active carious lesions at pixel-level contour precision using YOLOv8n-Seg.
  - The model shall return polygon masks, bounding boxes, and lesion confidence scores.
  - Default confidence threshold: 0.25.
- **FR-2.3 (Model 3 — Dental Findings Segmentation):**
  - The system shall segment 5 classes of existing dental work and appliances using YOLOv8n-Seg:
    1. `Implant`
    2. `Filling`
    3. `Composite filling`
    4. `Amalgam filling`
    5. `Crown`
  - Default confidence threshold: 0.50.

### Module 3: Intelligent Spatial Tooth-Wise Fusion
- **FR-3.1 (Spatial Overlap Assignment):** The system shall compute the Intersection-over-Union (IoU) and bounding box containment ratio between every detected pathology/finding mask and all localized teeth bounding boxes.
- **FR-3.2 (Deduplication & Tie-Breaking):** If a finding overlaps multiple teeth boundaries (e.g. interproximal contacts), the finding shall be assigned to the tooth exhibiting the maximum spatial overlap and center-of-mass proximity.
- **FR-3.3 (Conflict Resolution):** Where overlapping predictions occur between general `Filling` and specific `Composite filling` or `Amalgam filling`, the model with higher classification specificity and confidence shall supersede.
- **FR-3.4 (Tabular Assembly):** The system shall compile a comprehensive findings matrix containing:
  - FDI Tooth Number
  - Tooth Condition (Healthy, Caries Present, Restored, Missing)
  - Specific Findings List with Confidence Percentages
  - Geometric Coordinates `[x1, y1, x2, y2]`
  - Suggested CDT Billing Codes and Clinical Priority

### Module 4: Authentication, Authorization & Role-Based Access Control (RBAC)
- **FR-4.1 (Role Segregation):** The system shall strictly differentiate between `Doctor` and `Patient` roles.
- **FR-4.2 (Credential Security):** Passwords must be salted and hashed using PBKDF2 with SHA-256 (via Werkzeug security).
- **FR-4.3 (Portal Route Protection):**
  - Patients shall only access the `Patient Portal` and the public `AI Studio`.
  - Doctors shall access the `Doctor Clinical Portal`, `Patient Management`, and `AI Studio`.
  - Cross-role login attempts (e.g. patient attempting to authenticate via doctor endpoint) must be rejected with HTTP 403 Access Denied.
- **FR-4.4 (Session Tokens):** The system shall issue secure bearer authentication tokens upon successful credential validation.

### Module 5: Clinical Records & Scan Persistence
- **FR-5.1 (Scan Association):** Analyzed scans must be saveable to a persistent patient record, associating the original radiograph, annotated radiograph, detection metadata, summary counts, and attending clinician notes.
- **FR-5.2 (Longitudinal History):** The system shall allow clinicians and patients to query historical scans filtered by `patient_id` or `doctor_id`.
- **FR-5.3 (Clinical Notes Management):** Doctors shall be able to append, update, and sign diagnostic notes on any scan record (`/api/scans/<scan_id>/notes`).

### Module 6: One-Click Clinical PDF Report Generator
- **FR-6.1 (Report Layout):** The system shall generate a publication-ready, multi-page clinical report containing:
  - Practice Header & Attending Doctor Information
  - Patient Demographics & Exam Metadata
  - High-Resolution Annotated Panoramic Radiograph
  - Full 32-Tooth FDI Status Matrix Table
  - Findings Ledger with Recommended ADA CDT Codes & Estimated Fees
  - Cryptographic Verification QR Code & Attending Clinician Digital Signature Block
- **FR-6.2 (Export Formats):** The system shall support instant PDF generation in the browser, direct download, and CSV data table export.

### Module 7: Treatment Cost & Insurance Estimator
- **FR-7.1 (CDT Cost Calculation):** The system shall automatically aggregate estimated procedure costs based on detected pathologies (e.g. ADA D2392 Composite 2-surface: $295.00, ADA D0330 OPG: $145.00).
- **FR-7.2 (Insurance Coverage Simulation):** The system shall compute real-time insurance reimbursement breakdowns:
  - Preventative Care Coverage (e.g. 100%)
  - Basic Restorative Coverage (e.g. 80%)
  - Major Prosthodontics Coverage (e.g. 50%)
  - Estimated Patient Out-of-Pocket Copay and Remaining Annual Deductible

### Module 8: Chairside AI Copilot ("Ask Pearl")
- **FR-8.1 (Dual-Mode Response Engine):**
  - **Doctor Mode:** Generates structured clinical SOAP notes (Subjective, Objective, Assessment, Plan), insurance pre-authorization justification letters, and CDT billing code suggestions.
  - **Patient Mode:** Translates technical radiographic findings into clear, empathetic, jargon-free health explanations with procedural walkthroughs and oral hygiene guidance.
- **FR-8.2 (Context Injection):** The copilot must automatically ingest the telemetry of the active scan (tooth count, carious teeth list, existing crowns/implants, and doctor's notes) to formulate grounded responses.

### Module 9: Interactive Appointment Management
- **FR-9.1 (Appointment Booking):** Patients and doctors shall be able to schedule appointments specifying date, time slot, procedure category, and clinical notes.
- **FR-9.2 (Schedule Audit):** The system shall list upcoming appointments filtered by doctor, patient, or date.
- **FR-9.3 (Status Lifecycle):** Appointments must transition through standard states: `Pending` → `Confirmed` → `Completed` / `Cancelled`.

---

## 4. Non-Functional Requirements (NFR)

### 4.1 Performance & Latency
- **NFR-1.1 (Inference Speed):** End-to-end AI inference for all three models (Tooth Detection + Caries Segmentation + Findings Segmentation) plus spatial fusion must complete in:
  - GPU Mode (NVIDIA CUDA): **< 800 ms** per image.
  - CPU Mode (Intel/AMD x86_64): **< 3.5 s** per image.
- **NFR-1.2 (API Response Time):** Database read operations (`/api/scans`, `/api/patients`, `/api/appointments`) must return responses in **< 150 ms** under normal load.
- **NFR-1.3 (Frontend Responsiveness):** React SPA time-to-interactive (TTI) must remain **< 1.8 seconds** on broadband connections.

### 4.2 Accuracy & Clinical Performance Metrics
Based on held-out empirical evaluation:
- **NFR-2.1 (Tooth Detection):** Model 1 must achieve **≥ 97.0% mAP@50**, with precision ≥ 95.0% and recall ≥ 95.0% across 32 FDI classes.
- **NFR-2.2 (Caries Segmentation):** Model 2 must achieve **≥ 99.0% Mask mAP@50** and **≥ 98.0% Mask Precision**.
- **NFR-2.3 (Findings Segmentation):** Model 3 must achieve **≥ 70.0% Mask Recall** and **≥ 75.0% Mask mAP@50** across 5 restorative classes.

### 4.3 Reliability & Dual-Mode Persistence Architecture
- **NFR-3.1 (Resilient Storage Engine):** The database subsystem must support hybrid operation:
  - **Primary Engine:** MongoDB (via PyMongo) with automated connection pooling.
  - **Automatic Fallback:** If MongoDB is unavailable or unreachable, the system must immediately fail over without downtime to an embedded JSON document store (`perlnest_store.json`).
- **NFR-3.2 (Data Durability):** Every write operation to the local JSON store must be committed synchronously with UTF-8 encoding.
- **NFR-3.3 (System Availability):** 99.9% uptime target for clinical web and inference services.

### 4.4 Security, Privacy & HIPAA/GDPR Alignment
- **NFR-4.1 (Data in Transit):** All external client-server communications must use TLS 1.3 / HTTPS.
- **NFR-4.2 (Protected Health Information - PHI):**
  - Base64 image payloads in listing endpoints (`/api/scans`) must be stripped into lightweight metadata summaries to prevent bandwidth choking and unauthorized data leakage.
  - Full image payloads are delivered solely on individual authenticated scan queries (`/api/scans/<scan_id>`).
- **NFR-4.3 (Password Security):** Plaintext passwords must never be stored, logged, or transmitted across API responses.
- **NFR-4.4 (CORS Policy):** Cross-Origin Resource Sharing must be locked down strictly to approved origins (`http://localhost:5173`, `http://127.0.0.1:5173`, and production domains).

### 4.5 Usability, Ergonomics & Accessibility
- **NFR-5.1 (UI Design Language):** The interface must adhere to the high-contrast "Pearl Luminous" and "Dark Clinical Diagnostic" medical themes with high-contrast WCAG AAA compliance.
- **NFR-5.2 (Adaptive Layout):** The application must be fully responsive across desktop workstations (1920×1080), clinical tablets (iPad Pro, 1024×768), and mobile devices.
- **NFR-5.3 (Interactive Visualizations):** Radiograph viewers must support interactive pan, zoom, layer toggle (teeth boxes, caries masks, restorative masks), and hover inspection.

---

## 5. System Constraints & Assumptions

1. **Hardware Requirements:** Recommended 8 GB+ RAM and dedicated NVIDIA GPU (RTX 3060 or better) for chairside real-time sub-second inference; operates on multi-core CPU with graceful latency scaling.
2. **Clinical Disclaimer:** PERLNEST is an auxiliary educational and diagnostic support tool. Final clinical diagnosis and treatment plans remain the exclusive legal responsibility of the licensed attending dentist.
3. **Radiograph Projection:** Deep learning models are trained and calibrated specifically on panoramic orthopantomograms (OPGs); bitewing, periapical, and 3D CBCT volumes require designated pipeline adapters.

---

## 6. Requirements Traceability Matrix (RTM)

| Requirement ID | Module | Implementation File | Verification Test |
| :--- | :--- | :--- | :--- |
| **FR-1.1 – FR-1.4** | Image Gateway | `backend/api.py` (`/api/analyze`) | `test_clinical_website.py::test_analyze_validation` |
| **FR-2.1 – FR-2.3** | Deep Learning Ensemble | `perlnest_pipeline.py` | `verify_models.py` |
| **FR-3.1 – FR-3.4** | Spatial IoU Fusion | `perlnest_pipeline.py` (`fuse_findings`) | `test_clinical_website.py::test_fusion_integrity` |
| **FR-4.1 – FR-4.4** | Auth & RBAC | `backend/database.py`, `backend/api.py` | `test_clinical_website.py::test_auth_rbac` |
| **FR-5.1 – FR-5.3** | Scan Management | `backend/api.py` (`/api/scans`) | `test_clinical_website.py::test_scan_persistence` |
| **FR-6.1 – FR-6.2** | Clinical PDF Export | `frontend/src/components/ClinicalReportModal.jsx` | UI Component Verification |
| **FR-7.1 – FR-7.2** | Cost Estimator | `frontend/src/components/TreatmentCostEstimator.jsx` | Calculation Unit Tests |
| **FR-8.1 – FR-8.2** | AI Copilot ("Ask Pearl") | `backend/api.py` (`/api/copilot/chat`) | `test_clinical_website.py::test_copilot` |
| **FR-9.1 – FR-9.3** | Appointment Manager | `backend/api.py` (`/api/appointments`) | `test_clinical_website.py::test_appointments` |
| **NFR-3.1 – NFR-3.2** | Resilient Database | `backend/database.py` (`DatabaseManager`) | `test_clinical_website.py::test_db_fallback` |

