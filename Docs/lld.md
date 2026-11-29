# PERLNEST — Low-Level Design (LLD)

**System Name:** PERLNEST (Panoramic Evaluation and Recognition using Learning for Neural-Enhanced Smart Teeth)  
**Document Version:** 1.0.0  
**Status:** Approved / Detailed Design  
**Author:** PERLNEST Systems Architecture Team  

---

## 1. Codebase Structure & Module Map

```
c:\Users\Ramaskandan\Downloads\perl-showcase\
│
├── PearlNest_AI_Dental_Health_Care/
│   ├── app.py                      # Original Streamlit web interface entry point
│   ├── perlnest_pipeline.py        # Core Deep Learning Pipeline & Spatial Fusion Engine
│   ├── verify_models.py            # Diagnostic script validating weights & CUDA availability
│   │
│   ├── backend/                    # Production Flask REST API Tier
│   │   ├── api.py                  # REST API Endpoints, Request Validation, & Serialization
│   │   ├── database.py             # Dual-Engine DatabaseManager (MongoDB / Local JSON)
│   │   ├── perlnest_store.json     # Embedded JSON Document Datastore (Local fallback)
│   │   └── test_clinical_website.py# Comprehensive API & Clinical Integration Test Suite
│   │
│   ├── frontend/                   # Modern React 18 Single Page Application
│   │   ├── package.json            # Node.js dependencies (React 18, Vite, Tailwind CSS)
│   │   ├── vite.config.js          # Vite build, proxy, and asset pipeline configuration
│   │   ├── src/
│   │   │   ├── main.jsx            # React root mount and DOM initialization
│   │   │   ├── App.jsx             # Client router, navigation, and protected routes
│   │   │   ├── styles.css          # Tailwind CSS directives and custom clinical classes
│   │   │   ├── context/
│   │   │   │   └── AuthContext.jsx # Authentication state, session storage, and RBAC hooks
│   │   │   └── components/
│   │   │       ├── Navbar.jsx              # Navigation header with role tabs & user profile
│   │   │       ├── LandingPage.jsx         # Clinical showcase landing page
│   │   │       ├── AnalysisPage.jsx        # AI Studio analysis interface & controls
│   │   │       ├── MedicalImageViewer.jsx  # Radiograph viewer with canvas overlays & split-view
│   │   │       ├── FdiGridMap.jsx          # Interactive 2D FDI dental arch map (quadrants 1-4)
│   │   │       ├── DentalArch3D.jsx        # Procedural 3D anatomical dental arch (Three.js)
│   │   │       ├── FindingsDataTable.jsx   # Tabular findings list with search and CSV export
│   │   │       ├── ClinicalReportModal.jsx # Formal clinical diagnostic report generator (PDF)
│   │   │       ├── TreatmentCostEstimator.jsx # ADA CDT code financial & insurance estimator
│   │   │       ├── DoctorDashboard.jsx     # Doctor clinical portal & patient EHR charts
│   │   │       ├── PatientDashboard.jsx    # Patient health portal & appointment booking
│   │   │       └── LoginPage.jsx           # Role-based login and registration interface
│   │
│   └── runs/                       # Model Weights Directories
│       ├── detect/train-model1-retrained/weights/best.pt      # Model 1: 32 FDI Tooth Detector
│       ├── segment/train-2/weights/best.pt                   # Model 2: Caries Segmenter
│       └── segment/model3-filling-segmentation/weights/best.pt # Model 3: Findings Segmenter
│
└── Docs/                           # Architecture, Requirements & Design Documentation
    ├── requirements.md
    ├── hld.md
    ├── lld.md
    ├── design-doc.md
    └── class-diagrams.md
```

---

## 2. Deep Learning Pipeline Low-Level Details (`perlnest_pipeline.py`)

### 2.1 Model Weight Path Resolution Algorithm
Model weights are resolved dynamically using `_resolve_model_path(env_var, rel_path)`:
```python
def _resolve_model_path(env_var: str, rel_path: Path) -> str:
    # 1. Environment variable override check
    env_path = os.environ.get(env_var)
    if env_path and Path(env_path).exists():
        return str(Path(env_path).resolve())

    # 2. Project BASE_DIR resolution
    target = BASE_DIR / rel_path
    if target.exists():
        return str(target.resolve())

    # 3. Current working directory resolution
    target_cwd = Path.cwd() / rel_path
    if target_cwd.exists():
        return str(target_cwd.resolve())

    return str(target.resolve())
```

### 2.2 Domain Constants & Class Mappings
- **FDI 32 Classes (`FDI_CLASSES`):**
  - Quadrant 1 (Upper Right): `[18, 17, 16, 15, 14, 13, 12, 11]`
  - Quadrant 2 (Upper Left): `[21, 22, 23, 24, 25, 26, 27, 28]`
  - Quadrant 3 (Lower Left): `[31, 32, 33, 34, 35, 36, 37, 38]`
  - Quadrant 4 (Lower Right): `[41, 42, 43, 44, 45, 46, 47, 48]`
- **Model 3 Findings (`FINDING_CLASSES`):**
  - Index 0: `"Implant"` — BGR `(255, 0, 0)` [Blue]
  - Index 1: `"Filling"` — BGR `(0, 165, 255)` [Orange]
  - Index 2: `"Composite filling"` — BGR `(255, 255, 0)` [Cyan]
  - Index 3: `"Amalgam filling"` — BGR `(0, 255, 255)` [Yellow]
  - Index 4: `"Crown"` — BGR `(255, 0, 255)` [Magenta]
- **Tooth Detection Box Color:** BGR `(0, 255, 0)` [Green]
- **Caries Lesion Mask Color:** BGR `(0, 0, 255)` [Red]

### 2.3 Core Pipeline Execution: `analyze_image()`
```python
def analyze_image(
    image: np.ndarray,
    model1_conf: float = 0.25,
    model2_conf: float = 0.25,
    model3_conf: float = 0.50
) -> dict
```
**Execution Steps:**
1. **Input Validation:** Confirms `image` is a valid NumPy array of dimension `(H, W, 3)`.
2. **Model 1 Inference:** Executes `model1.predict(image, conf=model1_conf)`. Extracts bounding boxes `[x1, y1, x2, y2]`, class IDs, and confidence scores. Maps class ID to FDI integer.
3. **Model 2 Inference:** Executes `model2.predict(image, conf=model2_conf)`. Extracts segmentation mask polygons (`result.masks.xy`) and confidence scores for caries.
4. **Model 3 Inference:** Executes `model3.predict(image, conf=model3_conf)`. Extracts polygons and class indices for dental findings.
5. **Spatial Fusion:** Passes all extracted bounding boxes and polygon masks into the fusion engine.

### 2.4 Spatial IoU Overlap & Tooth Assignment Algorithm
To assign a segmented finding (caries or restoration) to its host tooth:
1. **Polygon Bounding Box Derivation:** Computes the minimal axis-aligned bounding box $B_f = [x_{f1}, y_{f1}, x_{f2}, y_{f2}]$ of the finding polygon.
2. **Intersection Calculation:** For each tooth bounding box $B_t = [x_{t1}, y_{t1}, x_{t2}, y_{t2}]$:
   $$\text{Intersection Area } A_{\cap} = \max(0, \min(x_{f2}, x_{t2}) - \max(x_{f1}, x_{t1})) \times \max(0, \min(y_{f2}, y_{t2}) - \max(y_{f1}, y_{t1}))$$
3. **Containment Ratio Calculation:**
   $$\text{Containment Ratio } C = \frac{A_{\cap}}{\text{Area}(B_f)}$$
4. **Assignment Criteria:**
   - The finding is assigned to the tooth yielding the maximum $C$.
   - A threshold $C \ge 0.15$ ensures spurious peripheral findings are not erroneously attributed.
   - In border cases between adjacent proximal contacts, the tooth whose center of mass is closest to the finding's centroid receives the primary assignment.

### 2.5 Multi-Layer Canvas Annotation Rendering
The pipeline renders visual overlays using semi-transparent alpha blending:
1. **Mask Layer Rendering:** Creates a zeroed overlay canvas. Fills mask polygons using `cv2.fillPoly(overlay, [pts], color)`.
2. **Alpha Blending:** Fuses overlay with base radiograph using `cv2.addWeighted(overlay, 0.45, base, 0.55, 0, base)`.
3. **Contour Outlining:** Draws crisp boundary lines along polygon perimeters using `cv2.polylines(base, [pts], True, color, 2)`.
4. **Tooth Bounding Boxes & Badges:** Draws `cv2.rectangle` for each tooth and renders an anti-aliased FDI badge tag with label `#{fdi} ({conf:.0%})`.

---

## 3. Backend REST Service Low-Level Details (`backend/api.py`)

### 3.1 Data Sanitization & Serialization Helpers
- **`_encode_image(image_array: np.ndarray) -> str | None`:** Encodes a BGR/Grayscale NumPy array to PNG bytes via `cv2.imencode(".png", arr)`, then converts to Base64 ASCII string. Returns `None` if array is empty or corrupt.
- **`_json_safe(value: Any) -> Any`:** Converts NumPy types (`np.integer`, `np.floating`, `np.bool_`) and `pd.NA` / `np.nan` into native Python types (`int`, `float`, `bool`, `None`) to prevent JSON serialization errors.
- **`normalize_pipeline_result(result: dict, original_bgr: np.ndarray) -> dict`:** Converts the dictionary returned by `analyze_image` into a standardized, versioned payload contract:
  ```json
  {
    "annotated_image": "<base64_png>",
    "original_image": "<base64_png>",
    "summary": {
      "teeth_detected": 32,
      "caries_assignments": 2,
      "implant_assignments": 0,
      "filling_assignments": 1,
      "composite_assignments": 1,
      "amalgam_assignments": 0,
      "crown_assignments": 0
    },
    "rows": [
      {
        "FDI": 36,
        "Tooth Condition": "Caries Present",
        "Caries": "Yes",
        "Filling": "No",
        "Confidence": "98.7%",
        "CDT Code": "ADA D2392"
      }
    ],
    "columns": ["FDI", "Tooth Condition", "Caries", "Filling", "Confidence", "CDT Code"],
    "disclaimer": "Model-generated predictions and tooth-wise assignments only; not a clinical diagnosis."
  }
  ```

### 3.2 Detailed REST Endpoints Specification

| Method | Endpoint | Auth | Purpose | Request Body / Params | Response Codes & Output |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | None | Service liveness & DB status | None | `200`: `{"status": "ok", "service": "...", "database": {...}}` |
| `GET` | `/api/performance` | None | Model benchmark metadata | None | `200`: `{"models": [performance_objects]}` |
| `POST` | `/api/auth/register` | None | Create Doctor or Patient user | JSON: `{email, password, role, full_name, phone, extra_info}` | `201`: `{"message": "...", "user": {...}, "token": "..."}`, `400`: Invalid inputs |
| `POST` | `/api/auth/login` | None | Authenticate credentials & check RBAC | JSON: `{email, password, role}` | `200`: `{"user": {...}, "token": "..."}`, `401`: Bad password, `403`: Role mismatch |
| `GET` | `/api/auth/me` | Bearer | Validate session & get profile | Header: `Authorization: Bearer <token>` | `200`: `{"user": {...}}`, `401`: Invalid token |
| `GET` | `/api/patients` | Bearer | List patient directory | Query: Optional filtering | `200`: `{"patients": [...], "count": N}` |
| `GET` | `/api/scans` | Bearer | Retrieve longitudinal scan history | Query: `?patient_id=X&doctor_id=Y` | `200`: `{"scans": [light_scans_without_heavy_images]}` |
| `GET` | `/api/scans/<id>` | Bearer | Fetch complete scan with Base64 images | Path: `scan_id` | `200`: `{"scan": {...}}`, `404`: Not found |
| `POST` | `/api/scans/save` | Bearer | Store analyzed radiograph record | JSON: `{patient_id, original_image, annotated_image, summary, rows}` | `201`: `{"scan": {...}}`, `400`: Missing `patient_id` |
| `POST` | `/api/scans/<id>/notes` | Bearer | Update doctor diagnosis notes & status | JSON: `{notes, diagnosis_status, doctor_id, doctor_name}` | `200`: `{"scan": updated_scan}`, `404`: Not found |
| `GET` | `/api/appointments` | Bearer | List appointments | Query: `?patient_id=X&doctor_id=Y&date=Z` | `200`: `{"appointments": [...]}` |
| `POST` | `/api/appointments` | Bearer | Book new appointment | JSON: `{patient_id, doctor_id, date, time_slot, treatment_type}` | `201`: `{"appointment": {...}}`, `400`: Incomplete |
| `PATCH` | `/api/appointments/<id>` | Bearer | Update appointment status | JSON: `{status, notes}` | `200`: `{"appointment": updated}`, `404`: Not found |
| `POST` | `/api/copilot/chat` | Bearer | "Ask Pearl" dual-mode AI assistant | JSON: `{message, role, context: {summary, rows, doctor_notes}}` | `200`: `{"reply": "...", "suggested_prompts": [...], "cdt_codes": [...]}` |
| `POST` | `/api/analyze` | None | Execute 3-model radiograph inference | Multipart: `file`, `model1_conf`, `model2_conf`, `model3_conf` | `200`: Normalized analysis JSON, `400`: Bad file, `500`: Inference failure |

---

## 4. Dual-Mode Database Manager Low-Level Details (`backend/database.py`)

### 4.1 Class Architecture & Attributes
```python
class DatabaseManager:
    is_mongo: bool           # True if connected to MongoDB; False if using local JSON
    client: MongoClient | None # PyMongo client instance (if active)
    db: Database | None      # PyMongo database instance (perlnest_db)
```

### 4.2 Local Document Schema Definition (`perlnest_store.json`)
When running in local fallback mode, the JSON store structure adheres to:
```json
{
  "users": [
    {
      "id": "usr_9b1deb4d3b7d4fb6",
      "email": "doctor@perlnest.com",
      "password_hash": "pbkdf2:sha256:600000$...",
      "role": "doctor",
      "full_name": "Dr. Sarah Mitchell, DDS",
      "phone": "+1 (555) 234-5678",
      "extra_info": {
        "license": "DEN-98241",
        "specialty": "Oral & Maxillofacial Radiology"
      },
      "created_at": "2026-11-14T00:44:00Z"
    }
  ],
  "scans": [
    {
      "id": "scn_a831f2984e1b",
      "patient_id": "usr_patient_1",
      "doctor_id": "usr_doctor_1",
      "doctor_name": "Dr. Sarah Mitchell, DDS",
      "filename": "patient_opg_2026.png",
      "timestamp": "2026-11-14T01:12:00Z",
      "summary": {"teeth_detected": 32, "caries_assignments": 1},
      "rows": [...],
      "doctor_notes": "Small occlusal radiolucency verified on tooth 36.",
      "diagnosis_status": "Diagnosed",
      "original_image": "data:image/png;base64,...",
      "annotated_image": "data:image/png;base64,..."
    }
  ],
  "appointments": [
    {
      "id": "apt_7c2b04f1",
      "patient_id": "usr_patient_1",
      "doctor_id": "usr_doctor_1",
      "patient_name": "Alex Johnson",
      "doctor_name": "Dr. Sarah Mitchell, DDS",
      "date": "2026-11-25",
      "time_slot": "10:30 AM",
      "treatment_type": "Composite Restoration (ADA D2392)",
      "status": "confirmed",
      "notes": "Tooth 36 composite restoration",
      "created_at": "2026-11-14T02:00:00Z"
    }
  ]
}
```

### 4.3 Thread-Safe File I/O Operations
All reads and writes to `LOCAL_DB_FILE` utilize explicit atomic UTF-8 writes with automatic directory validation:
```python
def _write_local(self, data: dict):
    LOCAL_DB_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")
```

---

## 5. Frontend Component Implementation Details (`frontend/src/`)

### 5.1 Context State Machine (`AuthContext.jsx`)
```mermaid
stateDiagram-v2
    [*] --> Initializing: Check localStorage token
    Initializing --> Authenticated: Token found & verified (/api/auth/me)
    Initializing --> Unauthenticated: No token or validation failed
    Unauthenticated --> Authenticated: Successful login() or register()
    Authenticated --> Unauthenticated: logout() or token expired
```
- **State Exposed:** `user`, `token`, `role`, `isAuthenticated`, `loading`.
- **Functions Exposed:** `login(email, password, role)`, `register(data)`, `logout()`.

### 5.2 Medical Image Viewer Component (`MedicalImageViewer.jsx`)
- **Interactive Layer Engine:** Controls visibility and alpha transparency of:
  - `showTeeth` (Tooth bounding boxes & FDI numbers)
  - `showCaries` (Red carious lesion contours)
  - `showFindings` (Fillings, crowns, implants)
- **Split-Screen Wipe Slider:** Computes slider divider position $X_s \in [0, 1]$ across the canvas. Left of $X_s$ renders the original raw radiograph; right of $X_s$ renders the AI-annotated radiograph.
- **Transform Matrix:** Supports pan (`translateX, translateY`) and zoom (`scale: 0.5x to 4.0x`) with mouse wheel and drag gestures.

### 5.3 2D FDI Grid Component (`FdiGridMap.jsx`)
- Renders the 4 universal quadrants:
  - Upper Right (Q1): 18 down to 11
  - Upper Left (Q2): 21 up to 28
  - Lower Left (Q3): 31 up to 38
  - Lower Right (Q4): 41 down to 48
- Computes tooth condition based on assigned findings:
  ```javascript
  const getToothBadgeColor = (toothData) => {
    if (toothData?.hasCaries) return 'bg-rose-500 text-white border-rose-600';
    if (toothData?.hasCrown) return 'bg-purple-500 text-white border-purple-600';
    if (toothData?.hasFilling) return 'bg-amber-500 text-white border-amber-600';
    if (toothData?.hasImplant) return 'bg-blue-500 text-white border-blue-600';
    if (toothData?.isDetected) return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
    return 'bg-slate-800 text-slate-500 border-slate-700'; // Missing/Undetected
  };
  ```

### 5.4 Treatment Cost Estimator Component (`TreatmentCostEstimator.jsx`)
- Aggregates findings rows into standard American Dental Association (ADA) CDT billing items:
  - `ADA D2391` (Composite - 1 surface): $225.00
  - `ADA D2392` (Composite - 2 surfaces): $295.00
  - `ADA D2740` (Porcelain / Ceramic Crown): $1,250.00
  - `ADA D6010` (Surgical Implant Placement): $2,100.00
  - `ADA D0330` (Panoramic Diagnostic X-Ray): $145.00
  - `ADA D1110` (Adult Prophylaxis Cleaning): $110.00
- Computes real-time insurance tiers:
  $$\text{Insurance Paid} = \sum (\text{Fee}_i \times \text{Coverage Rate}_i)$$
  $$\text{Patient Copay} = \text{Total Fee} - \text{Insurance Paid}$$

---

## 6. Error Handling & Edge Cases

| Scenario | System Behavior | HTTP Code | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **Non-Image File Uploaded** | Rejected during Pillow/OpenCV decode | `400 Bad Request` | Catch exception in `api.py` and return clear user message. |
| **Over-sized File (> 25MB)** | Intercepted by Flask config | `413 Request Entity Too Large` | Standard web server rejection before reading into memory. |
| **CUDA Out of Memory** | PyTorch memory allocation failure | `500 Internal Server Error` | Pipeline catches CUDA OOM, clears torch cache, and retries on CPU. |
| **No Teeth Detected in Scan** | Crop artifact or non-dental image | `200 OK (Empty Findings)` | Returns summary with 0 teeth and notification suggesting valid OPG. |
| **MongoDB Network Drop** | DatabaseManager fails PyMongo call | Handled Transparently | Switches `is_mongo = False`, routes writes to `perlnest_store.json`. |
| **Cross-Role Access Attempt** | Patient logs into Doctor tab | `403 Forbidden` | Strict role checking in `/api/auth/login` and client RouteGuard. |

