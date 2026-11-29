# PERLNEST — Engineering Design Document (EDD)

**System Name:** PERLNEST (Panoramic Evaluation and Recognition using Learning for Neural-Enhanced Smart Teeth)  
**Document Version:** 1.0.0  
**Status:** In Production / Active  
**Author:** PERLNEST Architecture Review Board  

---

## 1. Context, Motivation & Problem Space

### 1.1 Clinical Background
In modern dentistry, panoramic radiographs (orthopantomograms, or OPGs) are the standard screening modality for evaluating dentition, alveolar bone architecture, periodontal pathology, and restorative work. A single panoramic scan depicts all 32 permanent teeth alongside the maxillary sinus, mandibular canal, and temporomandibular joints.

However, interpreting OPGs involves substantial clinical complexity:
- **Magnification & Distortion:** Due to the curved focal trough (the tomographic image layer), anatomical structures and restorations undergo non-uniform magnification (15–30%) and overlap.
- **Micro-Caries Radiographic Subtlety:** Early interproximal and recurrent caries often present as faint radiolucencies easily obscured by cervical burnout or overlapping enamel caps.
- **Operational Throughput:** High-volume practices require dentists to evaluate hundreds of teeth per hour while simultaneously documenting findings in Practice Management Systems (PMS/EHR).

### 1.2 System Goals
1. **Sub-Second Chairside Assistance:** Deliver end-to-end full-mouth detection, caries segmentation, and restorative auditing in under 800 milliseconds on standard clinical GPU hardware.
2. **Universal FDI Standardization:** Standardize tooth mapping to the two-digit World Dental Federation (FDI 11–48) notation universally understood by clinicians worldwide.
3. **Resilient Zero-Friction Operations:** Provide a plug-and-play architecture requiring zero external database setup in standalone clinics while scaling effortlessly to multi-location cloud deployments.
4. **Actionable Clinical Outputs:** Transform raw AI detections into structured clinical artifacts: interactive 2D/3D dental arches, insurance narratives with ADA CDT codes, and verifiable clinical diagnostic PDF reports.

### 1.3 Non-Goals
- **Autonomous Diagnosis:** The system is explicitly designed as a clinical assistive tool. It does not replace the diagnostic authority of a licensed dentist or write autonomous medical orders.
- **Direct 3D CBCT Reconstructions:** The current release targets 2D panoramic radiographs; volumetric Cone Beam CT (CBCT) slice reconstruction is reserved for subsequent major releases.

---

## 2. Architecture & Design Rationale

```
+---------------------------------------------------------------------------------+
|                                 CLIENT TIER                                     |
|                                                                                 |
|   +-----------------------+     +--------------------+     +----------------+   |
|   |  MedicalImageViewer   |     |    FdiGridMap      |     |  DentalArch3D  |   |
|   |  - Canvas Pan/Zoom    |     |  - 4 Quadrants     |     |  - Procedural  |   |
|   |  - Layer Toggles      |     |  - FDI Color Code  |     |    Three.js    |   |
|   +-----------------------+     +--------------------+     +----------------+   |
|               ^                          ^                          ^           |
|               |                          |                          |           |
|               +--------------------------+--------------------------+           |
|                                          |                                      |
|                                 (React Context State)                           |
+------------------------------------------|--------------------------------------+
                                           | HTTPS / JSON
+------------------------------------------v--------------------------------------+
|                           APPLICATION & API TIER (Flask)                        |
|                                                                                 |
|   +-------------------+    +----------------------+    +--------------------+   |
|   |    Auth & RBAC    |    |  normalize_pipeline  |    |   Copilot Engine   |   |
|   |   Route Guards    |    |      _result()       |    |   ('Ask Pearl')    |   |
|   +-------------------+    +----------------------+    +--------------------+   |
|               |                          |                          |           |
+---------------|--------------------------|--------------------------|-----------+
                |                          |                          |
+---------------v--------------------------v--------------------------v-----------+
|                          DEEP LEARNING PIPELINE TIER                            |
|                                                                                 |
|   +-------------------+    +----------------------+    +--------------------+   |
|   |   Model 1 (FDI)   |    |   Model 2 (Caries)   |    | Model 3 (Findings) |   |
|   |  YOLOv8n Detect   |    |     YOLOv8n-Seg      |    |    YOLOv8n-Seg     |   |
|   +-------------------+    +----------------------+    +--------------------+   |
|             \                            |                            /         |
|              \                           |                           /          |
|               +------------------------->v<-------------------------+           |
|                             Spatial IoU Fusion Engine                           |
|                             - Overlap Heuristic                                 |
|                             - Specificity Tie-Breaker                           |
+------------------------------------------|--------------------------------------+
                                           |
+------------------------------------------v--------------------------------------+
|                              PERSISTENCE TIER                                   |
|                                                                                 |
|   +-------------------------------------------------------------------------+   |
|   |                    DatabaseManager (Proxy Pattern)                      |   |
|   |   - Tests MongoDB connection (1500ms timeout)                           |   |
|   |   - Active -> MongoDB (perlnest_db)                                     |   |
|   |   - Inactive / Timeout -> Local Document Store (perlnest_store.json)    |   |
|   +-------------------------------------------------------------------------+   |
+---------------------------------------------------------------------------------+
```

---

## 3. Architectural Decision Records (ADRs)

### ADR-01: Modular Specialized Ensemble vs. Monolithic Multi-Task Network
- **Context:** Detecting 32 teeth, segmenting caries, and segmenting 5 classes of dental restorations can theoretically be formulated as a single multi-task segmentation network.
- **Decision:** Deploy three specialized, decoupled YOLOv8 neural networks:
  - Model 1: YOLOv8n object detection (32 tooth classes)
  - Model 2: YOLOv8n-Seg instance segmentation (1 caries class)
  - Model 3: YOLOv8n-Seg instance segmentation (5 finding classes)
- **Trade-Off Analysis:**
  - *Benefits:*
    1. **Independent Retraining:** Caries datasets (often small, highly annotated) can be fine-tuned or retrained with new clinical data without destabilizing the tooth numbering model.
    2. **Class Imbalance Mitigation:** Caries pixels are vastly rarer than tooth pixels; separate loss functions prevent gradient starvation of the caries segmentation branch.
    3. **Threshold Decoupling:** Clinicians can adjust caries sensitivity (e.g. higher recall at 0.20) without inducing spurious tooth bounding boxes.
  - *Costs:* Requires running three forward passes, slightly increasing GPU compute from ~250ms to ~450ms (well within the 800ms budget).

### ADR-02: Spatial Overlap Heuristic vs. Graph Neural Network (GNN) for Tooth Assignment
- **Context:** Once individual teeth and pathologies are localized, each pathology must be assigned to its host tooth.
- **Decision:** Implement a deterministic geometric bounding box containment and Intersection-over-Union (IoU) spatial fusion heuristic.
- **Trade-Off Analysis:**
  - *Benefits:*
    1. **Deterministic & Verifiable:** 100% explainable algorithmic behavior; zero risk of "hallucinated" tooth assignments.
    2. **Negligible Latency:** Executes in < 8 milliseconds in CPU NumPy operations.
    3. **No Additional Training Data Required:** Does not require thousands of paired graph-annotated scans to train an auxiliary GNN.
  - *Costs:* In rare cases of extreme tooth crowding or severe impactions, manual verification by the dentist is advised.

### ADR-03: Dual-Mode Persistence Architecture (MongoDB + Embedded JSON Store)
- **Context:** Clinical environments vary wildly: large hospital systems operate enterprise database clusters, while private practices often run software on standalone workstations without IT staff.
- **Decision:** Implement the Proxy Pattern in `backend/database.py` that transparently tests for MongoDB on initialization; if absent, it instantly routes all transactions to an embedded `perlnest_store.json` flat-file store.
- **Trade-Off Analysis:**
  - *Benefits:*
    1. **Zero-Configuration Setup:** Junior clinicians or researchers can clone the repo and run the system immediately without installing or configuring database services.
    2. **Automatic High Availability:** If a clinic's network to MongoDB drops, the app falls back to local disk persistence rather than crashing during patient consultation.
  - *Costs:* Local JSON storage is bounded by single-machine disk I/O and not designed for concurrent writes across thousands of simultaneous web clients (mitigated by MongoDB for multi-node deployments).

### ADR-04: Flask REST Gateway with In-Memory Array Pipelines
- **Context:** Image transfer between web clients and deep learning engines can easily create I/O bottlenecks if temporary files are written to disk.
- **Decision:** Utilize Flask with Pillow/OpenCV in-memory buffer streaming and Base64 response encoding.
- **Trade-Off Analysis:**
  - *Benefits:*
    1. **Zero Disk Churn:** Temporary images are never written to disk, avoiding SSD wear and latency overhead.
    2. **Native NumPy Compatibility:** OpenCV arrays pass directly into PyTorch tensors without serialization friction.
  - *Costs:* Base64 encoding increases JSON payload size by ~33% compared to binary streams, which is solved by stripping heavy images from listing endpoints (`/api/scans`).

### ADR-05: Hybrid Client/Server PDF Generation
- **Context:** Generating clinical diagnostic reports requires pixel-perfect formatting, ADA code tables, and radiographic images.
- **Decision:** Implement browser-native PDF synthesis in React (`ClinicalReportModal.jsx`) utilizing HTML5 Canvas rendering and print stylesheet styling.
- **Trade-Off Analysis:**
  - *Benefits:*
    1. **Zero Server Load:** Offloads CPU-intensive document rendering from the Flask inference server to the client browser.
    2. **Instant Preview:** The user sees a live interactive preview before initiating the print/save operation.
  - *Costs:* Slight variations in browser print engines (Chrome vs Safari), mitigated by strict CSS print media queries.

---

## 4. Cross-Cutting Concerns

### 4.1 Performance Optimization & Caching
- **Model Warm-Up:** The pipeline initializes model weights into GPU VRAM upon application startup, eliminating cold-start latency for the first patient scan.
- **Payload Pruning:** The `/api/scans` endpoint strips Base64 images from history listings, shrinking multi-megabyte payloads to lightweight < 15 KB JSON responses. Full image data is transferred only when opening a specific scan.

### 4.2 Security, PHI & HIPAA Privacy Safeguards
- **Protected Health Information (PHI) Handling:** All patient identifiers and radiograph records are encapsulated within role-gated endpoints.
- **Password Salting:** Passwords are hashed using PBKDF2 with SHA-256 and unique salts; raw passwords never touch persistent storage or logs.
- **CORS Whitelisting:** Cross-origin HTTP requests are strictly limited to verified frontend origins.

### 4.3 Telemetry, Observability & Error Logging
- Structured logging records model inference times, image resolution, detected tooth counts, and database failover events.
- Health probe at `/api/health` reports status of the REST gateway and persistent storage mode.

---

## 5. Failure Modes & Mitigation Strategies

```mermaid
flowchart TD
    ErrorEvent[Error Event Occurs] --> Decision{Error Type}

    Decision -->|Invalid / Corrupt Image Upload| RejectImage[Return HTTP 400 Bad Request\nClear Diagnostic Message]
    Decision -->|CUDA GPU Out-Of-Memory| OOMFallback[Catch RuntimeError\nEmpty CUDA Cache\nFallback to CPU Inference]
    Decision -->|MongoDB Unreachable| DBFallback[Switch is_mongo to False\nEngage perlnest_store.json\nLog Warning]
    Decision -->|Cross-Role Login Attempt| BlockAuth[Return HTTP 403 Forbidden\nPrevent Unauthorized Access]
```

---

## 6. Future Technical Roadmap

1. **DICOM PACS Direct Query/Retrieve (C-MOVE/C-STORE):** Implement native DICOM network listener allowing dental X-ray machines to push radiographs directly to PERLNEST.
2. **Volumetric 3D Cone Beam CT (CBCT) Support:** Extend segmentation capabilities to multi-planar slices and 3D mesh reconstruction.
3. **Federated Clinical Learning:** Enable decentralized training across partner clinics without transmitting raw radiograph images off premises.

