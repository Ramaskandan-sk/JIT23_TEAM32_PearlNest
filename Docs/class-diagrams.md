# PERLNEST — Class Diagrams & Object-Oriented Design

**System Name:** PERLNEST (Panoramic Evaluation and Recognition using Learning for Neural-Enhanced Smart Teeth)  
**Document Version:** 1.0.0  
**Status:** Approved / Detailed Architecture  
**Author:** PERLNEST Systems Architecture Team  

---

## 1. Deep Learning Pipeline & Inference Subsystem Class Diagram

The following diagram models the structure of the inference engine, model wrappers, spatial geometry entities, and the tooth-wise fusion subsystem (`perlnest_pipeline.py`).

```mermaid
classDiagram
    class PerlnestPipeline {
        -String model1_path
        -String model2_path
        -String model3_path
        -YOLO model1
        -YOLO model2
        -YOLO model3
        +__init__()
        +analyze_image(image: np.ndarray, model1_conf: float, model2_conf: float, model3_conf: float) dict
        -_load_models()
        -_resolve_model_path(env_var: String, rel_path: Path) String
    }

    class YOLOModelWrapper {
        <<interface>>
        +predict(source: np.ndarray, conf: float) Results
    }

    class SpatialFusionEngine {
        +float iou_threshold
        +float containment_threshold
        +fuse_findings(tooth_boxes: List~ToothEntity~, caries_masks: List~PathologyFinding~, finding_masks: List~PathologyFinding~) FusionResult
        -_calculate_iou(boxA: List, boxB: List) float
        -_calculate_containment(finding_poly: List, tooth_box: List) float
        -_resolve_finding_precedence(findings: List~PathologyFinding~) List~PathologyFinding~
        -_draw_annotated_canvas(base_image: np.ndarray, teeth: List~ToothEntity~, findings: List~PathologyFinding~) np.ndarray
    }

    class ToothEntity {
        +int fdi_number
        +int quadrant
        +float confidence
        +int x1
        +int y1
        +int x2
        +int y2
        +List~PathologyFinding~ assigned_findings
        +get_bounding_box() List~int~
        +get_center() Tuple~int, int~
        +has_caries() bool
        +get_condition() String
    }

    class PathologyFinding {
        +String finding_type
        +float confidence
        +List polygon_points
        +List bounding_box
        +int assigned_fdi
        +String cdt_code
        +get_area() float
        +get_centroid() Tuple~int, int~
    }

    class FusionResult {
        +np.ndarray annotated_image
        +pd.DataFrame findings_dataframe
        +Dict summary_counts
        +to_dict() dict
    }

    PerlnestPipeline --> YOLOModelWrapper : uses
    PerlnestPipeline --> SpatialFusionEngine : orchestrates
    SpatialFusionEngine --> ToothEntity : aggregates
    SpatialFusionEngine --> PathologyFinding : correlates
    SpatialFusionEngine --> FusionResult : produces
    ToothEntity "1" *-- "0..*" PathologyFinding : contains
```

---

## 2. Backend Service & Database Layer Class Diagram

The following diagram models the application server layer (`backend/api.py`) and the persistence layer (`backend/database.py`).

```mermaid
classDiagram
    class FlaskAPIApp {
        +Flask app
        +DatabaseManager db
        +health() Response
        +performance() Response
        +register() Response
        +login() Response
        +get_current_user() Response
        +list_patients() Response
        +list_scans() Response
        +get_scan(scan_id: String) Response
        +save_scan() Response
        +update_scan_notes(scan_id: String) Response
        +list_appointments() Response
        +create_appointment() Response
        +update_appointment(appointment_id: String) Response
        +copilot_chat() Response
        +analyze() Response
        -_encode_image(image: np.ndarray) String
        -_json_safe(value: Any) Any
        +normalize_pipeline_result(result: dict, original_bgr: np.ndarray) dict
    }

    class DatabaseManager {
        +bool is_mongo
        +MongoClient client
        +Database db
        +Path local_db_file
        +__init__()
        -_init_connection()
        -_init_local_store()
        -_read_local() dict
        -_write_local(data: dict)
        -_seed_initial_data()
        +get_status() dict
        +create_user(email, password, role, full_name, phone, extra_info) User
        +authenticate(email, password) User
        +get_user_by_id(user_id: String) User
        +get_user_by_email(email: String) User
        +list_patients() List~User~
        +save_scan(patient_id, original_image, annotated_image, summary, rows, ...) ScanRecord
        +get_scans(patient_id, doctor_id) List~ScanRecord~
        +get_scan_by_id(scan_id: String) ScanRecord
        +update_scan_notes(scan_id: String, doctor_notes, status, ...) ScanRecord
        +create_appointment(patient_id, doctor_id, date, time_slot, ...) Appointment
        +get_appointments(patient_id, doctor_id, date) List~Appointment~
        +update_appointment_status(appointment_id: String, status, notes) Appointment
    }

    class User {
        +String id
        +String email
        +String password_hash
        +String role
        +String full_name
        +String phone
        +Dict extra_info
        +DateTime created_at
        +to_safe_dict() dict
    }

    class ScanRecord {
        +String id
        +String patient_id
        +String doctor_id
        +String doctor_name
        +String filename
        +DateTime timestamp
        +Dict summary
        +List~Dict~ rows
        +String doctor_notes
        +String diagnosis_status
        +String original_image
        +String annotated_image
        +to_summary_dict() dict
    }

    class Appointment {
        +String id
        +String patient_id
        +String doctor_id
        +String patient_name
        +String doctor_name
        +String date
        +String time_slot
        +String treatment_type
        +String status
        +String notes
        +DateTime created_at
    }

    class CopilotEngine {
        +generate_response(message: String, role: String, context: Dict) Dict
        -_generate_doctor_response(message, context) Dict
        -_generate_patient_response(message, context) Dict
    }

    FlaskAPIApp --> DatabaseManager : delegates persistence
    FlaskAPIApp --> CopilotEngine : delegates decision support
    DatabaseManager --> User : manages
    DatabaseManager --> ScanRecord : persists
    DatabaseManager --> Appointment : manages
    User "1" -- "0..*" ScanRecord : owns
    User "1" -- "0..*" Appointment : attends
```

---

## 3. Frontend React Component Hierarchy & Context Diagram

The following diagram maps the React component tree and state consumption (`frontend/src/`).

```mermaid
classDiagram
    class App {
        +State currentRoute
        +render() JSX
    }

    class AuthContext {
        +User currentUser
        +String token
        +String role
        +bool isAuthenticated
        +bool loading
        +login(email, password, role) Promise
        +register(userData) Promise
        +logout() void
    }

    class Navbar {
        +AuthContext auth
        +handleLogout() void
        +renderNavLinks() JSX
    }

    class AnalysisPage {
        +File selectedFile
        +String previewUrl
        +Dict analysisResult
        +bool isAnalyzing
        +float model1_conf
        +float model2_conf
        +float model3_conf
        +handleFileUpload(event) void
        +handleAnalyze() void
        +handleSaveScan() void
    }

    class MedicalImageViewer {
        +String originalImage
        +String annotatedImage
        +float splitPosition
        +bool showTeeth
        +bool showCaries
        +bool showFindings
        +float zoomLevel
        +handleSplitDrag(event) void
        +toggleLayer(layerName) void
    }

    class FdiGridMap {
        +List findingsRows
        +int selectedTooth
        +onSelectTooth(fdiNumber) void
        +renderQuadrant(quadrantNumber) JSX
        +getToothBadgeColor(toothData) String
    }

    class DentalArch3D {
        +ThreeScene scene
        +ThreeCamera camera
        +ThreeRenderer renderer
        +init3DScene() void
        +onToothClick(raycastHit) void
        +animate() void
    }

    class FindingsDataTable {
        +List rows
        +String searchQuery
        +String filterCondition
        +exportCSV() void
        +filterRows() List
    }

    class ClinicalReportModal {
        +Dict scanData
        +User patientData
        +User doctorData
        +bool isOpen
        +onClose() void
        +generatePDF() void
        +printReport() void
    }

    class TreatmentCostEstimator {
        +List findingsRows
        +float insuranceCoveragePercentage
        +float annualDeductible
        +calculateTotalCost() float
        +calculatePatientCopay() float
        +calculateInsurancePayment() float
    }

    class DoctorDashboard {
        +List patientsList
        +List scansList
        +List appointmentsList
        +fetchDoctorData() void
        +updateClinicalNotes(scanId, notes) void
    }

    class PatientDashboard {
        +List personalScans
        +List personalAppointments
        +fetchPatientData() void
        +handleBookAppointment() void
    }

    class LoginPage {
        +String email
        +String password
        +String activeTabRole
        +handleSubmit() void
    }

    App --> AuthContext : wraps with Provider
    App --> Navbar : renders
    App --> AnalysisPage : routes to
    App --> DoctorDashboard : routes to
    App --> PatientDashboard : routes to
    App --> LoginPage : routes to

    AnalysisPage --> MedicalImageViewer : embeds
    AnalysisPage --> FdiGridMap : embeds
    AnalysisPage --> DentalArch3D : embeds
    AnalysisPage --> FindingsDataTable : embeds
    AnalysisPage --> TreatmentCostEstimator : embeds
    AnalysisPage --> ClinicalReportModal : triggers
```

---

## 4. Entity-Relationship (ER) Diagram

The persistence schema across MongoDB collections and the embedded `perlnest_store.json` document store is modeled below:

```mermaid
erDiagram
    USER ||--o{ SCAN_RECORD : "patient_id / doctor_id"
    USER ||--o{ APPOINTMENT : "patient_id / doctor_id"
    SCAN_RECORD ||--|{ CLINICAL_FINDING : "contains"

    USER {
        string id PK "Unique User UUID (e.g. usr_9b1deb4d)"
        string email UK "Normalized login email"
        string password_hash "PBKDF2 SHA-256 hashed password"
        string role "User role: 'doctor' or 'patient'"
        string full_name "Legal full name"
        string phone "Contact telephone number"
        json extra_info "Metadata: license, specialty, DOB, blood group"
        datetime created_at "Timestamp of account registration"
    }

    SCAN_RECORD {
        string id PK "Unique Scan UUID (e.g. scn_a831f298)"
        string patient_id FK "References USER.id (patient)"
        string doctor_id FK "References USER.id (attending doctor)"
        string doctor_name "Attending clinician full name"
        string filename "Original radiograph filename"
        datetime timestamp "Scan analysis timestamp"
        json summary "Counts: teeth_detected, caries, fillings, etc."
        string doctor_notes "Attending doctor clinical diagnosis notes"
        string diagnosis_status "Status: 'Pending', 'Diagnosed', 'Reviewed'"
        string original_image "Base64 data URL of raw radiograph"
        string annotated_image "Base64 data URL of AI annotated radiograph"
    }

    CLINICAL_FINDING {
        string id PK "Unique finding identifier"
        string scan_id FK "References SCAN_RECORD.id"
        int fdi_number "FDI two-digit tooth notation (11-48)"
        string tooth_condition "Condition: 'Healthy', 'Caries', 'Restored'"
        string caries_status "'Yes' or 'No'"
        string filling_type "'None', 'Composite', 'Amalgam'"
        string crown_status "'Yes' or 'No'"
        string implant_status "'Yes' or 'No'"
        float confidence "Model confidence score (0.01 - 1.00)"
        string cdt_code "Recommended ADA CDT Procedure Code"
        json bounding_box "Array [x1, y1, x2, y2]"
    }

    APPOINTMENT {
        string id PK "Unique Appointment UUID (e.g. apt_7c2b04f1)"
        string patient_id FK "References USER.id (patient)"
        string doctor_id FK "References USER.id (doctor)"
        string patient_name "Patient full name"
        string doctor_name "Doctor full name"
        string date "Calendar date string (YYYY-MM-DD)"
        string time_slot "Scheduled time slot (e.g. 10:30 AM)"
        string treatment_type "Procedure category (e.g. ADA D2392)"
        string status "State: 'pending', 'confirmed', 'completed', 'cancelled'"
        string notes "Clinical appointment notes"
        datetime created_at "Creation timestamp"
    }
```

---

## 5. Primary Sequence Diagrams

### 5.1 One-Click Clinical PDF Report Generation Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Clinician as Attending Dentist
    participant UI as AnalysisPage / FindingsTable
    participant Modal as ClinicalReportModal.jsx
    participant Auth as AuthContext
    participant Window as Browser Print / Canvas Engine

    Clinician->>UI: Clicks "Generate Clinical Report"
    UI->>Modal: Open Modal (pass scanData, findingsRows, summary)
    Modal->>Auth: Query current authenticated doctor profile
    Auth-->>Modal: Return {full_name, extra_info: {license, specialty}}
    Modal->>Modal: Format ADA CDT Procedure Summary Table
    Modal->>Modal: Assemble Patient Demographics & Date Header
    Modal->>Modal: Render Cryptographic Verification QR Code
    Modal->>Modal: Embed High-Resolution Annotated Radiograph
    Modal-->>Clinician: Display Live Multi-Page Report Preview

    Clinician->>Modal: Clicks "Download / Print PDF"
    Modal->>Window: window.print() with @media print CSS rules
    Window-->>Clinician: Native System Print/Save-as-PDF Dialog
```

### 5.2 Interactive Appointment Booking & Schedule Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Patient as Dental Patient
    participant Portal as PatientDashboard.jsx
    participant API as Flask Server (/api/appointments)
    participant DBMgr as DatabaseManager
    participant DoctorUI as DoctorDashboard.jsx

    Patient->>Portal: Selects Date (2026-11-25) & Time Slot (10:30 AM)
    Patient->>Portal: Chooses Procedure: "Composite Restoration (ADA D2392)"
    Patient->>Portal: Clicks "Confirm Appointment"
    Portal->>API: POST /api/appointments {patient_id, doctor_id, date, time_slot, treatment_type}
    API->>DBMgr: create_appointment(patient_id, doctor_id, date, time_slot, ...)
    DBMgr->>DBMgr: Generate UUID apt_7c2b04f1 & persist to store
    DBMgr-->>API: Created Appointment Record
    API-->>Portal: HTTP 201 Created {appointment}
    Portal-->>Patient: Display Success Toast & Confirmation Card

    Note over DoctorUI,API: Doctor audits clinic daily schedule
    DoctorUI->>API: GET /api/appointments?date=2026-11-25
    API-->>DoctorUI: Returns scheduled appointments list including apt_7c2b04f1
    DoctorUI->>API: PATCH /api/appointments/apt_7c2b04f1 {status: "confirmed"}
    API-->>DoctorUI: HTTP 200 OK
```

