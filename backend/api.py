from __future__ import annotations

import base64
import html
import io
import os
import re
import sys
import threading
import time
from functools import wraps
from pathlib import Path

import cv2
import numpy as np
import pandas as pd
from flask import Flask, jsonify, request, send_from_directory, Response, g
from flask_cors import CORS
from PIL import Image
from werkzeug.utils import secure_filename

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

DIST_DIR = PROJECT_ROOT / "frontend" / "dist"

from backend.database import db, generate_token, decode_token, UPLOADS_DIR
from backend.clinical_report_pdf import generate_clinical_pdf

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 25 * 1024 * 1024  # 25 MB upload limit

_raw_origins = os.environ.get(
    "ALLOWED_ORIGINS",
    "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:5000,http://localhost:5000"
)
ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]
CORS(
    app,
    resources={r"/api/*": {"origins": ALLOWED_ORIGINS}},
    expose_headers=["Content-Disposition", "Content-Type"],
)

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg"}
ALLOWED_APPOINTMENT_STATUSES = {"confirmed", "completed", "cancelled"}
ALLOWED_DIAGNOSIS_STATUSES = {"Pending Review", "Diagnosed", "Follow-up Required", "Completed"}
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

_failed_logins: dict[str, list[float]] = {}
_rate_lock = threading.Lock()
LOGIN_FAILURE_WINDOW_SEC = 600
MAX_LOGIN_FAILURES = 15


@app.after_request
def add_security_headers(response):
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    if request.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    return response


def _extract_bearer_token() -> str:
    auth_header = request.headers.get("Authorization", "").strip()
    if auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()
    return ""


def _prune_expired_failures(now: float) -> None:
    expired_keys = [
        k for k, stamps in _failed_logins.items()
        if not stamps or (now - stamps[-1]) >= LOGIN_FAILURE_WINDOW_SEC
    ]
    for k in expired_keys:
        _failed_logins.pop(k, None)


def _record_login_failure(key: str) -> None:
    now = time.monotonic()
    with _rate_lock:
        if len(_failed_logins) > 500:
            _prune_expired_failures(now)
        recent = [t for t in _failed_logins.get(key, []) if now - t < LOGIN_FAILURE_WINDOW_SEC]
        recent.append(now)
        _failed_logins[key] = recent


def _is_rate_limited(key: str) -> bool:
    now = time.monotonic()
    with _rate_lock:
        recent = [t for t in _failed_logins.get(key, []) if now - t < LOGIN_FAILURE_WINDOW_SEC]
        if recent:
            _failed_logins[key] = recent
        else:
            _failed_logins.pop(key, None)
        return len(recent) >= MAX_LOGIN_FAILURES


def _clear_login_failures(key: str) -> None:
    with _rate_lock:
        _failed_logins.pop(key, None)


def require_auth(roles: tuple[str, ...] | list[str] | None = None):
    """Verify cryptographic Bearer JWT and optional role authorization."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            token_str = _extract_bearer_token()
            if not token_str:
                return jsonify({"error": "Authentication required. Please sign in."}), 401

            claims = decode_token(token_str)
            if not claims or not claims.get("sub"):
                return jsonify({"error": "Session expired or invalid authentication token."}), 401

            user = db.get_user_by_id(claims["sub"])
            if not user:
                return jsonify({"error": "Authenticated user record not found."}), 401

            if roles and user.get("role") not in roles:
                return jsonify({"error": "Forbidden: insufficient clinical permissions for this action."}), 403

            g.current_user = user
            return fn(*args, **kwargs)
        return wrapper
    return decorator

PERFORMANCE = [
    {
        "id": "tooth",
        "name": "Tooth Detection & FDI",
        "architecture": "YOLOv8n · 32 FDI classes",
        "test_images": 28,
        "instances": 690,
        "metrics": {"Precision": 95.4, "Recall": 95.0, "mAP@50": 97.9, "mAP@50-95": 67.2},
        "note": "Held-out test set contains 28 X-rays."
    },
    {
        "id": "caries",
        "name": "Caries Segmentation",
        "architecture": "YOLOv8n-Seg · 1 class",
        "test_images": 53,
        "instances": 53,
        "metrics": {"Mask Precision": 98.1, "Mask Recall": 99.4, "Mask mAP@50": 99.3, "Mask mAP@50-95": 70.5},
        "note": "Held-out test set contains 53 images and 53 instances."
    },
    {
        "id": "findings",
        "name": "Dental Findings Segmentation",
        "architecture": "YOLOv8n-Seg · 5 classes",
        "test_images": 130,
        "instances": 3651,
        "metrics": {"Mask Precision": 73.3, "Mask Recall": 73.6, "Mask mAP@50": 75.2, "Mask mAP@50-95": 53.2},
        "note": "Image-level random split; patient-level separation has not been established."
    },
]

FINDING_KEYS = [
    ("Caries", ("Caries", "caries")),
    ("Implant", ("Implant", "implant")),
    ("Filling", ("Filling", "filling")),
    ("Composite", ("Composite filling", "Composite", "composite")),
    ("Amalgam", ("Amalgam filling", "Amalgam", "amalgam")),
    ("Crown", ("Crown", "crown")),
]


def _encode_image(image_array):
    if image_array is None:
        return None
    arr = np.asarray(image_array)
    if arr.ndim == 3 and arr.shape[2] == 3:
        ok, encoded = cv2.imencode(".png", arr)
    elif arr.ndim == 2:
        ok, encoded = cv2.imencode(".png", arr)
    else:
        return None
    if not ok:
        return None
    return base64.b64encode(encoded.tobytes()).decode("ascii")


def _json_safe(value):
    if value is None:
        return None
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating,)):
        val = float(value)
        return None if np.isnan(val) else val
    if isinstance(value, (np.bool_,)):
        return bool(value)
    if isinstance(value, (str, bytes, dict, list, tuple)):
        return value
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    return value


def _summary_count(summary, candidates):
    if not isinstance(summary, dict):
        return 0
    for key in candidates:
        if key in summary:
            try:
                return int(summary[key])
            except (TypeError, ValueError):
                pass
    for key, value in summary.items():
        key_text = str(key).lower()
        if any(candidate.lower() == key_text for candidate in candidates):
            try:
                return int(value)
            except (TypeError, ValueError):
                pass
    return 0


def normalize_pipeline_result(result, original_bgr):
    """Convert the current pipeline result into a stable frontend response."""
    if not isinstance(result, dict):
        raise ValueError("analyze_image() must return a dictionary.")

    annotated = result.get("annotated")
    if annotated is None:
        annotated = original_bgr

    dataframe = result.get("dataframe")
    if isinstance(dataframe, pd.DataFrame):
        rows = [
            {str(k): _json_safe(v) for k, v in row.items()}
            for row in dataframe.to_dict(orient="records")
        ]
        columns = [str(c) for c in dataframe.columns]
    elif isinstance(dataframe, list):
        rows = dataframe
        columns = list(rows[0].keys()) if rows and isinstance(rows[0], dict) else []
    else:
        rows, columns = [], []

    fused = result.get("fused_summary") or {}
    summary = {
        "teeth_detected": len({str(row.get("FDI", row.get("fdi", ""))) for row in rows
                               if row.get("FDI", row.get("fdi")) not in (None, "")}),
        "caries_assignments": _summary_count(fused, ["Caries", "caries"]),
        "implant_assignments": _summary_count(fused, ["Implant", "implant"]),
        "filling_assignments": _summary_count(fused, ["Filling", "filling"]),
        "composite_assignments": _summary_count(fused, ["Composite filling", "Composite", "composite"]),
        "amalgam_assignments": _summary_count(fused, ["Amalgam filling", "Amalgam", "amalgam"]),
        "crown_assignments": _summary_count(fused, ["Crown", "crown"]),
    }

    for key in ("teeth_detected", "Teeth detected", "tooth_count"):
        if key in fused:
            try:
                summary["teeth_detected"] = int(fused[key])
                break
            except (TypeError, ValueError):
                pass

    return {
        "annotated_image": _encode_image(annotated),
        "original_image": _encode_image(original_bgr),
        "summary": summary,
        "rows": rows,
        "columns": columns,
        "disclaimer": "Model-generated predictions and tooth-wise assignments only; not a clinical diagnosis."
    }


# ============================================================
# SYSTEM & HEALTH ENDPOINTS
# ============================================================

@app.get("/api/health")
def health():
    runs_dir = PROJECT_ROOT / "runs"
    return jsonify({
        "status": "ok",
        "service": "PERLNEST Clinic & AI API",
        "database": db.get_status(),
        "storage": {
            "uploads_ready": UPLOADS_DIR.exists() and os.access(UPLOADS_DIR, os.W_OK),
            "models_ready": runs_dir.exists(),
        }
    })


@app.get("/api/performance")
def performance():
    return jsonify({"models": PERFORMANCE})


@app.post("/api/contact")
def submit_contact_inquiry():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name") or "").strip()
    email = str(data.get("email") or "").strip()
    organization = str(data.get("organization") or "").strip()[:120]
    phone = str(data.get("phone") or "").strip()[:30]
    role = str(data.get("role") or "").strip()[:80]
    message = str(data.get("message") or "").strip()

    if not name or len(name) > 120:
        return jsonify({"error": "Please enter your full name (1-120 characters)."}), 400
    if not EMAIL_RE.match(email):
        return jsonify({"error": "Please provide a valid work email address."}), 400
    if len(message) > 3000:
        return jsonify({"error": "Message must not exceed 3000 characters."}), 400

    inquiry = db.save_contact_inquiry(
        name=name,
        email=email,
        organization=organization,
        phone=phone,
        role=role,
        message=message,
    )
    return jsonify({
        "message": "Your inquiry has been received by our clinical solutions team.",
        "inquiry_id": inquiry["id"],
    }), 201


# ============================================================
# AUTHENTICATION ENDPOINTS (PATIENT & DOCTOR)
# ============================================================

@app.post("/api/auth/register")
def register():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email") or "").strip()
    password = data.get("password") or ""
    role = str(data.get("role") or "patient").strip().lower()
    full_name = str(data.get("full_name") or "").strip()
    phone = str(data.get("phone") or "").strip()
    extra_info = data.get("extra_info") if isinstance(data.get("extra_info"), dict) else {}
    invite_code = str(data.get("invite_code") or "").strip()

    if not full_name or len(full_name) > 120:
        return jsonify({"error": "Full name is required (max 120 characters)."}), 400
    if not EMAIL_RE.match(email) or len(email) > 254:
        return jsonify({"error": "Please provide a valid email address."}), 400
    if not isinstance(password, str) or len(password.strip()) < 6:
        return jsonify({"error": "Password must be at least 6 characters long."}), 400
    if len(phone) > 30:
        return jsonify({"error": "Phone number cannot exceed 30 characters."}), 400

    if role not in ("doctor", "patient"):
        return jsonify({"error": "Role must be 'doctor' or 'patient'."}), 400

    # Prevent unauthorized privilege escalation to 'doctor' via public registration
    if role == "doctor":
        expected_code = os.environ.get("DOCTOR_INVITE_CODE", "").strip()
        caller_claims = decode_token(_extract_bearer_token())
        caller = db.get_user_by_id(caller_claims["sub"]) if caller_claims and caller_claims.get("sub") else None
        is_authorized_creator = bool(caller and caller.get("role") == "doctor")
        has_valid_invite = bool(expected_code and invite_code == expected_code)
        if not is_authorized_creator and not has_valid_invite:
            return jsonify({
                "error": "Doctor accounts require clinic administrator provisioning or a valid clinical invite code."
            }), 403

    try:
        user = db.create_user(
            email=email,
            password=password,
            role=role,
            full_name=full_name,
            phone=phone,
            extra_info=extra_info
        )
        token = generate_token(user)
        return jsonify({
            "message": "Registration successful.",
            "user": user,
            "token": token
        }), 201
    except ValueError as val_err:
        return jsonify({"error": str(val_err)}), 400
    except Exception:
        app.logger.exception("Registration failed")
        return jsonify({"error": "Failed to create account due to a server error."}), 500


@app.post("/api/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email") or "").strip()
    password = data.get("password") or ""
    requested_role = data.get("role")

    if not email or not password:
        return jsonify({"error": "Please enter both email and password."}), 400

    rate_key = f"{request.remote_addr or 'local'}:{email.lower()}"
    if _is_rate_limited(rate_key):
        return jsonify({"error": "Too many failed login attempts. Please wait 10 minutes before trying again."}), 429

    user = db.authenticate(email, password)
    if not user:
        _record_login_failure(rate_key)
        return jsonify({"error": "Invalid email or password."}), 401

    if requested_role and user.get("role") != requested_role:
        if requested_role == "doctor":
            return jsonify({
                "error": "Access Denied: This account is registered as a Patient and cannot access the Doctor Clinical Portal. Please switch to the Patient Portal login tab."
            }), 403
        elif requested_role == "patient":
            return jsonify({
                "error": "Access Denied: This account is registered as a Doctor. Please switch to the Doctor / Clinic login tab to sign in."
            }), 403

    _clear_login_failures(rate_key)
    token = generate_token(user)
    return jsonify({
        "message": "Login successful.",
        "user": user,
        "token": token
    })


@app.get("/api/auth/me")
@require_auth()
def get_current_user():
    return jsonify({"user": g.current_user})


@app.patch("/api/auth/me")
@require_auth()
def update_current_user():
    data = request.get_json(silent=True) or {}
    full_name = data.get("full_name")
    phone = data.get("phone")
    extra_info = data.get("extra_info")

    if full_name is not None and (not str(full_name).strip() or len(str(full_name).strip()) > 120):
        return jsonify({"error": "Full name must be between 1 and 120 characters."}), 400
    if phone is not None and len(str(phone).strip()) > 30:
        return jsonify({"error": "Phone number cannot exceed 30 characters."}), 400
    if extra_info is not None and not isinstance(extra_info, dict):
        return jsonify({"error": "extra_info must be an object."}), 400

    updated = db.update_user_profile(
        g.current_user["id"],
        full_name=str(full_name) if full_name is not None else None,
        phone=str(phone) if phone is not None else None,
        extra_info=extra_info,
    )
    if not updated:
        return jsonify({"error": "User record not found."}), 404
    return jsonify({"message": "Profile updated successfully.", "user": updated})


@app.post("/api/auth/change-password")
@require_auth()
def change_current_user_password():
    data = request.get_json(silent=True) or {}
    current_password = data.get("current_password") or ""
    new_password = data.get("new_password") or ""

    if not current_password or not new_password:
        return jsonify({"error": "Both current_password and new_password are required."}), 400
    if not isinstance(new_password, str) or len(new_password.strip()) < 6:
        return jsonify({"error": "New password must be at least 6 characters long."}), 400

    ok = db.update_user_password(g.current_user["id"], current_password, new_password)
    if not ok:
        return jsonify({"error": "Current password is incorrect."}), 401
    return jsonify({"message": "Password changed successfully."})


@app.get("/api/doctors")
@require_auth()
def list_doctors():
    doctors = sorted(
        db.list_doctors(),
        key=lambda d: (0 if d.get("email") == "doctor@pearl.ai" else 1, d.get("created_at") or ""),
    )
    # Deduplicate by full_name if multiple demo aliases share practitioner identity,
    # keeping primary doctor@pearl.ai consistent with get_default_doctor().
    seen_names = set()
    unique_docs = []
    for d in doctors:
        key = (d.get("full_name") or "").strip().lower()
        if key not in seen_names:
            seen_names.add(key)
            unique_docs.append({
                "id": d["id"],
                "full_name": d["full_name"],
                "email": d.get("email"),
                "extra_info": d.get("extra_info") or {},
            })
    return jsonify({"doctors": unique_docs, "count": len(unique_docs)})


def _parse_pagination():
    try:
        limit = request.args.get("limit", type=int)
        offset = max(0, request.args.get("offset", default=0, type=int) or 0)
        if limit is not None:
            limit = max(1, min(200, limit))
        return limit, offset
    except (TypeError, ValueError):
        return None, 0


def _can_access_scan(user: dict, scan: dict) -> bool:
    return user.get("role") == "doctor" or scan.get("patient_id") == user.get("id")


# ============================================================
# PATIENTS & RECORDS ENDPOINTS
# ============================================================

@app.get("/api/patients")
@require_auth(roles=["doctor"])
def list_patients():
    patients = db.list_patients()
    total = len(patients)
    limit, offset = _parse_pagination()
    if limit is not None:
        patients = patients[offset:offset + limit]
    return jsonify({"patients": patients, "count": len(patients), "total": total})


@app.get("/api/scans")
@require_auth()
def list_scans():
    current_user = g.current_user
    if current_user.get("role") == "doctor":
        patient_id = request.args.get("patient_id")
        doctor_id = request.args.get("doctor_id")
    else:
        patient_id = current_user.get("id")
        doctor_id = None

    scans = db.get_scans(patient_id=patient_id, doctor_id=doctor_id)
    total = len(scans)
    limit, offset = _parse_pagination()
    if limit is not None:
        scans = scans[offset:offset + limit]

    # Return scan summary list without heavy full base64 images to keep listings fast
    light_scans = []
    for s in scans:
        sc = dict(s)
        sc["has_annotated_image"] = bool(sc.get("annotated_image") or sc.get("annotated_image_file"))
        sc.pop("annotated_image", None)
        sc.pop("original_image", None)
        light_scans.append(sc)
    return jsonify({"scans": light_scans, "count": len(light_scans), "total": total})


@app.get("/api/scans/<scan_id>")
@require_auth()
def get_scan(scan_id):
    scan = db.get_scan_by_id(scan_id)
    if not scan:
        return jsonify({"error": "Scan record not found."}), 404
    if not _can_access_scan(g.current_user, scan):
        return jsonify({"error": "Forbidden: you do not have access to this radiograph record."}), 403
    return jsonify({"scan": scan})


@app.get("/api/scans/<scan_id>/pdf")
@require_auth()
def download_scan_pdf(scan_id):
    try:
        scan = db.get_scan_by_id(scan_id)
        if not scan:
            return jsonify({"error": "Scan record not found."}), 404
        if not _can_access_scan(g.current_user, scan):
            return jsonify({"error": "Forbidden: you do not have access to this report."}), 403

        patient = db.get_user_by_id(scan.get("patient_id"))
        doctor = db.get_user_by_id(scan.get("doctor_id"))
        pdf_bytes = generate_clinical_pdf(scan, patient=patient, doctor=doctor)

        patient_name = scan.get("patient_name") or (patient.get("full_name") if patient else "Patient")
        safe_name = "".join(c for c in patient_name if c.isalnum() or c in (" ", "_", "-")).replace(" ", "_")
        filename = f"PERLNEST_Clinical_Report_{safe_name}_{scan_id[:8]}.pdf"
        return Response(
            pdf_bytes,
            mimetype="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=\"{filename}\"",
                "Content-Type": "application/pdf",
                "Access-Control-Expose-Headers": "Content-Disposition"
            }
        )
    except Exception:
        app.logger.exception("Failed to generate PDF for scan %s", scan_id)
        return jsonify({"error": "Failed to generate clinical PDF report."}), 500


@app.post("/api/scans/pdf")
@require_auth()
def generate_pdf_on_the_fly():
    try:
        data = request.get_json(silent=True) or {}
        scan = data.get("scan") or data
        patient_data = data.get("patient") or {}
        doctor_data = data.get("doctor") or {}

        current_user = g.current_user
        if current_user.get("role") == "patient":
            scan_pid = scan.get("patient_id")
            if scan_pid and scan_pid != current_user.get("id"):
                return jsonify({"error": "Forbidden: cannot generate report for another patient."}), 403
            patient = current_user
        else:
            patient_id = scan.get("patient_id") or patient_data.get("id")
            patient = db.get_user_by_id(patient_id) if patient_id else None
            if not patient and patient_data:
                patient = patient_data

        doctor_id = scan.get("doctor_id") or doctor_data.get("id")
        doctor = db.get_user_by_id(doctor_id) if doctor_id else None
        if not doctor and doctor_data:
            doctor = doctor_data

        pdf_bytes = generate_clinical_pdf(scan, patient=patient, doctor=doctor)

        scan_id = scan.get("id", "preview")
        patient_name = scan.get("patient_name") or (patient.get("full_name") if isinstance(patient, dict) else "Patient")
        safe_name = "".join(c for c in str(patient_name) if c.isalnum() or c in (" ", "_", "-")).replace(" ", "_")
        filename = f"PERLNEST_Clinical_Report_{safe_name}_{str(scan_id)[:8]}.pdf"
        return Response(
            pdf_bytes,
            mimetype="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=\"{filename}\"",
                "Content-Type": "application/pdf",
                "Access-Control-Expose-Headers": "Content-Disposition"
            }
        )
    except Exception:
        app.logger.exception("Failed to generate PDF on the fly")
        return jsonify({"error": "Failed to generate clinical PDF report."}), 500


@app.post("/api/scans/save")
@require_auth()
def save_scan():
    data = request.get_json(silent=True) or {}
    current_user = g.current_user
    is_doctor = current_user.get("role") == "doctor"

    patient_id = data.get("patient_id") if is_doctor else current_user.get("id")
    if not patient_id:
        return jsonify({"error": "patient_id is required to associate scan record."}), 400

    target_patient = db.get_user_by_id(patient_id)
    if not target_patient:
        return jsonify({"error": "Target patient record not found."}), 404

    notes = str(data.get("notes") or "")[:5000]
    doctor_id = current_user.get("id") if is_doctor else None
    doctor_name = current_user.get("full_name", "") if is_doctor else ""
    doctor_notes = (str(data.get("doctor_notes") or "") or notes)[:5000] if is_doctor else ""
    patient_notes = (str(data.get("patient_notes") or "") or notes)[:5000] if not is_doctor else ""

    scan = db.save_scan(
        patient_id=patient_id,
        original_image=data.get("original_image"),
        annotated_image=data.get("annotated_image"),
        summary=data.get("summary", {}),
        rows=data.get("rows", []),
        doctor_id=doctor_id,
        doctor_name=doctor_name,
        filename=secure_filename(str(data.get("filename") or "radiograph.jpg")) or "radiograph.jpg",
        doctor_notes=doctor_notes,
        patient_notes=patient_notes
    )
    return jsonify({"message": "Scan record stored successfully.", "scan": scan}), 201


@app.post("/api/scans/<scan_id>/notes")
@require_auth(roles=["doctor"])
def update_scan_notes(scan_id):
    data = request.get_json(silent=True) or {}
    doctor_notes = str(data.get("notes") if "notes" in data else data.get("doctor_notes", ""))[:5000]
    status = str(data.get("diagnosis_status", "Diagnosed"))
    if status not in ALLOWED_DIAGNOSIS_STATUSES:
        return jsonify({"error": f"Invalid diagnosis_status. Must be one of: {', '.join(sorted(ALLOWED_DIAGNOSIS_STATUSES))}"}), 400

    updated = db.update_scan_notes(
        scan_id=scan_id,
        doctor_notes=doctor_notes,
        status=status,
        doctor_id=g.current_user.get("id"),
        doctor_name=g.current_user.get("full_name")
    )
    if not updated:
        return jsonify({"error": "Scan not found."}), 404

    return jsonify({"message": "Clinical notes updated successfully.", "scan": updated})


# ============================================================
# APPOINTMENT MANAGEMENT ENDPOINTS
# ============================================================

@app.get("/api/appointments")
@require_auth()
def list_appointments():
    current_user = g.current_user
    if current_user.get("role") == "doctor":
        patient_id = request.args.get("patient_id")
        doctor_id = request.args.get("doctor_id")
    else:
        patient_id = current_user.get("id")
        doctor_id = None
    date = request.args.get("date")
    appts = db.get_appointments(patient_id=patient_id, doctor_id=doctor_id, date=date)
    total = len(appts)
    limit, offset = _parse_pagination()
    if limit is not None:
        appts = appts[offset:offset + limit]
    return jsonify({"appointments": appts, "count": len(appts), "total": total})


STANDARD_TIME_SLOTS = [
    "09:00 AM",
    "10:30 AM",
    "11:45 AM",
    "02:00 PM",
    "03:30 PM",
    "04:45 PM",
]


@app.get("/api/appointments/availability")
@require_auth()
def check_appointment_availability():
    date = str(request.args.get("date") or "").strip()
    if not DATE_RE.match(date):
        return jsonify({"error": "date query parameter (YYYY-MM-DD) is required."}), 400

    doctor_id = request.args.get("doctor_id")
    if not doctor_id:
        default_doc = db.get_default_doctor()
        doctor_id = default_doc["id"] if default_doc else None

    appts = db.get_appointments(doctor_id=doctor_id, date=date)
    booked_slots = sorted({
        a.get("time_slot") for a in appts
        if a.get("status") != "cancelled" and a.get("time_slot")
    })
    available_slots = [slot for slot in STANDARD_TIME_SLOTS if slot not in booked_slots]
    return jsonify({
        "date": date,
        "doctor_id": doctor_id,
        "booked_slots": booked_slots,
        "available_slots": available_slots,
        "all_slots": STANDARD_TIME_SLOTS,
    })


@app.post("/api/appointments")
@require_auth()
def create_appointment():
    data = request.get_json(silent=True) or {}
    current_user = g.current_user
    is_doctor = current_user.get("role") == "doctor"

    patient_id = data.get("patient_id") if is_doctor else current_user.get("id")
    requested_doctor_id = data.get("doctor_id")
    doctor_user = db.get_user_by_id(requested_doctor_id) if requested_doctor_id else None
    if not doctor_user or doctor_user.get("role") != "doctor":
        doctor_user = current_user if is_doctor else db.get_default_doctor()

    doctor_id = doctor_user["id"] if doctor_user else "usr_doctor"
    doctor_name = (doctor_user.get("full_name") if doctor_user else None) or str(data.get("doctor_name") or "Dr. Sarah Mitchell, DDS").strip()[:120]
    date = str(data.get("date") or "").strip()
    time_slot = str(data.get("time_slot") or "").strip()
    treatment_type = str(data.get("treatment_type") or "Comprehensive Oral Examination").strip()[:120]
    notes = str(data.get("notes") or "")[:2000]

    if not patient_id or not date or not time_slot:
        return jsonify({"error": "patient_id, date, and time_slot are required."}), 400
    if not DATE_RE.match(date):
        return jsonify({"error": "date must follow YYYY-MM-DD format."}), 400

    patient_user = db.get_user_by_id(patient_id)
    if not patient_user:
        return jsonify({"error": "Patient record not found."}), 404
    patient_name = patient_user.get("full_name", "Patient")

    try:
        appt = db.create_appointment(
            patient_id=patient_id,
            doctor_id=doctor_id,
            date=date,
            time_slot=time_slot,
            treatment_type=treatment_type,
            notes=notes,
            patient_name=patient_name,
            doctor_name=doctor_name
        )
        return jsonify({"message": "Appointment booked successfully.", "appointment": appt}), 201
    except ValueError as val_err:
        return jsonify({"error": str(val_err)}), 409


@app.get("/api/media/scans/<path:filename>")
@require_auth()
def serve_scan_media(filename):
    safe_name = secure_filename(filename)
    if not safe_name or safe_name != filename:
        return jsonify({"error": "Invalid media asset path."}), 400

    uploads_root = UPLOADS_DIR.resolve()
    file_path = (UPLOADS_DIR / safe_name).resolve()
    if not file_path.is_relative_to(uploads_root) or not file_path.exists() or not file_path.is_file():
        return jsonify({"error": "Media asset not found"}), 404

    if g.current_user.get("role") != "doctor":
        # Verify scan ownership for patient access
        scan_id_prefix = safe_name.split("_orig")[0].split("_annotated")[0]
        scan = db.get_scan_by_id(scan_id_prefix)
        if not scan or scan.get("patient_id") != g.current_user.get("id"):
            return jsonify({"error": "Forbidden: you do not have access to this media asset."}), 403

    if safe_name.endswith(".b64"):
        try:
            b64_content = file_path.read_text(encoding="utf-8")
            img_data = base64.b64decode(b64_content)
            return Response(img_data, mimetype="image/png")
        except Exception:
            return jsonify({"error": "Invalid base64 payload"}), 500
    return send_from_directory(str(uploads_root), safe_name)


@app.patch("/api/appointments/<appointment_id>")
@require_auth()
def update_appointment(appointment_id):
    appt = db.get_appointment_by_id(appointment_id)
    if not appt:
        return jsonify({"error": "Appointment not found."}), 404

    current_user = g.current_user
    is_doctor = current_user.get("role") == "doctor"
    if not is_doctor and appt.get("patient_id") != current_user.get("id"):
        return jsonify({"error": "Forbidden: you cannot modify another patient's appointment."}), 403

    data = request.get_json(silent=True) or {}
    status = data.get("status")
    notes = data.get("notes")
    if not status and notes is None:
        return jsonify({"error": "No update fields provided."}), 400

    if status:
        if status not in ALLOWED_APPOINTMENT_STATUSES:
            return jsonify({"error": f"Invalid status. Must be one of: {', '.join(sorted(ALLOWED_APPOINTMENT_STATUSES))}"}), 400
        if not is_doctor and status != "cancelled":
            return jsonify({"error": "Patients may only cancel their own appointments."}), 403

    clean_notes = str(notes)[:2000] if notes is not None else None
    updated = db.update_appointment_status(appointment_id, status=status or appt.get("status", "confirmed"), notes=clean_notes)
    return jsonify({"message": "Appointment updated successfully.", "appointment": updated})


# ============================================================
# CHAIRSIDE AI COPILOT ENDPOINT ("Ask Pearl")
# ============================================================

@app.post("/api/copilot/chat")
@require_auth()
def copilot_chat():
    data = request.get_json(silent=True) or {}
    message = str(data.get("message") or "").strip()[:1500]
    # Trust authenticated role instead of client-supplied role
    role = g.current_user.get("role", "patient").lower()
    context = data.get("context") if isinstance(data.get("context"), dict) else {}

    if not message:
        return jsonify({"error": "Please provide a query for the AI Copilot."}), 400

    summary = context.get("summary") or {}
    teeth_count = summary.get("teeth_detected", 0)
    caries_count = summary.get("caries_assignments", 0)
    filling_count = summary.get("filling_assignments", 0)
    crown_count = summary.get("crown_assignments", 0)
    implant_count = summary.get("implant_assignments", 0)
    rows = context.get("rows") or []
    doctor_notes = html.escape(str(context.get("doctor_notes") or ""))[:1500]

    caries_teeth = [str(r.get("FDI", "")) for r in rows if str(r.get("Caries", "")).lower() == "yes" or "caries" in str(r.get("Finding", "")).lower()]
    filling_teeth = [str(r.get("FDI", "")) for r in rows if str(r.get("Filling", "")).lower() == "yes" or "filling" in str(r.get("Finding", "")).lower()]

    msg_lower = message.lower()
    reply = ""
    cdt_codes = []
    suggested = []

    if role == "doctor":
        if "soap" in msg_lower or "chart" in msg_lower or "note" in msg_lower:
            reply = f"""### Clinical SOAP Note — Radiographic Analysis

**S (Subjective):**
Patient presents for routine/diagnostic panoramic radiograph evaluation. Clinical notes: *\"{doctor_notes or 'Asymptomatic baseline radiograph; patient denies spontaneous pulpal pain.'}\"*

**O (Objective):**
Panoramic radiograph processed via Pearl deep learning pipeline:
- **Teeth Identified:** {teeth_count} permanent teeth (FDI notation).
- **Carious Lesions:** {caries_count} identified {'(Teeth: ' + ', '.join(caries_teeth) + ')' if caries_teeth else '(No overt radiolucencies)'}.
- **Existing Restorations:** {filling_count} restorations, {crown_count} crowns, {implant_count} fixtures.

**A (Assessment):**
{f'Active dental caries penetrating enamel-dentin junction on {", ".join(caries_teeth)} (ICD-10 K02.52).' if caries_teeth else 'Satisfactory restorative margins with no active secondary recurrent decay noted.'}

**P (Plan):**
1. {f'Operative restoration on tooth/teeth {", ".join(caries_teeth)} utilizing direct composite resin.' if caries_teeth else 'Continued 6-month prophylactic hygiene and bitewing surveillance.'}
2. Bitewing confirmation recommended for proximal contact verification.
3. Oral hygiene instruction reinforcement on interproximal flossing."""
            cdt_codes = ["D0330", "D2391", "D0120"]
            suggested = ["Draft insurance pre-authorization letter", "List recommended CDT billing codes", "Treatment cost & copay breakdown"]

        elif "insurance" in msg_lower or "pre-auth" in msg_lower or "authorization" in msg_lower:
            reply = f"""### Dental Insurance Pre-Authorization Narrative

**Claim Header:** Predetermination of Benefits / Prior Authorization
**Attending Clinician:** Dr. Sarah Mitchell, DDS
**Diagnostic Modality:** Digital Panoramic Radiograph (CDT D0330)

**Clinical Justification:**
Evaluation of the panoramic radiograph confirms radiographic radiolucency on the coronal/proximal surface{' of tooth/teeth ' + ', '.join(caries_teeth) if caries_teeth else ''}, with demineralization extending beyond the cementoenamel threshold.

**Proposed Treatment Codes:**
{chr(10).join([f'- **CDT D2392**: Resin-based composite, 2 surfaces, posterior (Tooth {t})' for t in caries_teeth]) if caries_teeth else '- **CDT D2391**: Resin-based composite restoration'}
- **CDT D0330**: Panoramic radiographic image

**Medical Necessity Statement:**
Prompt restorative intervention is clinically necessary to arrest progressive microbial demineralization, avoid endodontic pulpal involvement, and preserve natural coronal structure."""
            cdt_codes = ["D0330", "D2392", "D0140"]
            suggested = ["Generate clinical SOAP note", "Recommend post-op instructions", "Cost & insurance copay breakdown"]

        elif "cdt" in msg_lower or "billing" in msg_lower or "code" in msg_lower or "fee" in msg_lower:
            reply = f"""### Recommended ADA CDT Procedure Codes

Based on current radiograph findings ({teeth_count} teeth, {caries_count} carious lesions):

| CDT Code | Procedure Description | Classification | Avg. Fee |
| :--- | :--- | :--- | :--- |
| **D0330** | Panoramic Radiographic Image | Diagnostic | ₹145.00 |
| **D0120** | Periodic Oral Evaluation | Preventive | ₹65.00 |
{chr(10).join([f'| **D2392** | Resin-based composite - 2 surfaces, posterior (Tooth {t}) | Restorative | ₹295.00 |' for t in caries_teeth]) if caries_teeth else '| **D2391** | Resin-based composite - 1 surface, posterior | Restorative | ₹225.00 |'}
| **D1110** | Prophylaxis - Adult Dental Cleaning | Preventive | ₹110.00 |

*All codes comply with current ADA Current Dental Terminology guidelines.*"""
            cdt_codes = ["D0330", "D2392", "D0120", "D1110"]
            suggested = ["Generate insurance pre-authorization", "View treatment cost estimator", "Generate SOAP chart note"]

        else:
            reply = f"""### PERLNEST Clinical Decision Assistant

Radiograph telemetry for this scan:
- **Teeth in Arch:** {teeth_count} FDI teeth mapped.
- **Active Lesions:** {caries_count} {'lesions flagged on ' + ', '.join(caries_teeth) if caries_teeth else 'No significant carious lesions detected'}.
- **Existing Restorations:** {filling_count} restorations, {crown_count} crowns.

How would you like to proceed with this diagnostic dataset?
- **SOAP Charting**: Generate instant clinical chart note for your practice management software.
- **Insurance Prior Auth**: Generate a CDT medical necessity narrative for pre-authorization.
- **Cost & Coverage**: Run insurance deductible and patient copay breakdown."""
            suggested = ["Generate SOAP chart note", "Draft insurance pre-authorization letter", "List recommended CDT billing codes"]

    else:
        if "mean" in msg_lower or "result" in msg_lower or "explain" in msg_lower:
            reply = f"""### Your Dental X-Ray Results Explained Simply

Here is what PERLNEST AI found on your panoramic scan:

1. **Overall Teeth:** We identified **{teeth_count} teeth** in your scan.
2. **Cavity / Decay Watch:** We spotted **{caries_count} spot(s)** that show early signs of tooth decay{f' (around tooth {", ".join(caries_teeth)})' if caries_teeth else ''}. When caught early, these can be easily treated before they ever cause pain.
3. **Existing Dental Work:** You have **{filling_count} filling(s)** and **{crown_count} crown(s)** that are currently in place.

**What to do next:**
Dr. Sarah Mitchell will examine these areas visually in the clinic to confirm whether a small filling or preventative treatment is recommended."""
            suggested = ["How does a filling work? Will it hurt?", "What questions should I ask my dentist?", "How can I prevent decay between teeth?"]

        elif "filling" in msg_lower or "hurt" in msg_lower or "pain" in msg_lower:
            reply = """### What Happens During a Dental Filling?

It is completely normal to wonder what getting a filling is like. Here is what happens step by step:

1. **Gentle Numbing:** The dentist numbs the area completely with a quick local anesthetic so **you will not feel pain** during the procedure.
2. **Gentle Cleaning:** The dentist cleans away the small soft decayed area in just a couple of minutes.
3. **Tooth-Colored Resin:** A composite material that matches the natural color of your tooth is placed, shaped, and cured with a special blue light.
4. **Bite Check & Polish:** The dentist smooths the tooth so it feels completely natural when you chew.

**Total time:** Usually only 30 to 45 minutes, and you can resume normal activities immediately!"""
            suggested = ["How much will my insurance cover?", "Tips for caring for a new filling", "Book an appointment for my filling"]

        elif "prevent" in msg_lower or "clean" in msg_lower or "brush" in msg_lower:
            reply = """### Tips to Protect Your Teeth & Existing Fillings

To keep your teeth healthy and prevent decay from developing between teeth:

1. **Floss Daily:** Brushing only cleans 60% of tooth surfaces. Flossing or using a water flosser cleans the tight spaces where cavities usually start.
2. **Fluoride Toothpaste:** Brush for 2 full minutes twice a day. Avoid rinsing immediately after spitting to let the fluoride strengthen your enamel.
3. **Cut Down on Sugary Sips:** Sipping soda, sweet tea, or energy drinks bathes teeth in acid for hours. Drinking water after meals helps neutralize acids.
4. **Regular Cleanings:** Visiting Dr. Sarah Mitchell every 6 months removes hardened plaque that brushing alone cannot reach."""
            suggested = ["Explain my X-ray results in simple words", "How much does a filling cost with insurance?", "Book my next dental cleaning"]

        else:
            reply = f"""### Welcome to PERLNEST Assistant!

I am your dental health assistant. I can help explain your X-ray results, break down dental terms, and help you prepare questions for your visit with Dr. Sarah Mitchell.

- **{teeth_count} teeth** mapped in your radiograph.
- **{caries_count} areas** flagged for review.

Feel free to ask me anything about your teeth, procedure costs, or what to expect at your appointment!"""
            suggested = ["Explain my X-ray results in simple words", "How does a filling work? Will it hurt?", "How much will my insurance cover?"]

    return jsonify({
        "reply": reply,
        "suggested_prompts": suggested,
        "cdt_codes": cdt_codes,
        "disclaimer": "PERLNEST AI provides educational decision support and does not replace the clinical evaluation of a licensed dentist."
    })


# ============================================================
# AI SCAN INFERENCE ENDPOINT
# ============================================================

@app.post("/api/analyze")
@require_auth()
def analyze():
    uploaded = request.files.get("file")
    if uploaded is None or not uploaded.filename:
        return jsonify({"error": "Choose a panoramic X-ray image first."}), 400

    extension = uploaded.filename.rsplit(".", 1)[-1].lower() if "." in uploaded.filename else ""
    if extension not in ALLOWED_EXTENSIONS:
        return jsonify({"error": "Unsupported file type. Upload JPG, JPEG, or PNG."}), 400

    raw = uploaded.read()
    if not raw:
        return jsonify({"error": "The uploaded file is empty."}), 400

    try:
        probe = Image.open(io.BytesIO(raw))
        probe.verify()
        if probe.format not in ("JPEG", "PNG"):
            return jsonify({"error": "File signature is not a valid JPEG or PNG image."}), 400
        pil_image = Image.open(io.BytesIO(raw)).convert("RGB")
        rgb = np.array(pil_image)
        original_bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    except Exception:
        return jsonify({"error": "Could not read this image. Try another JPG or PNG file."}), 400

    try:
        from perlnest_pipeline import analyze_image

        def read_conf(name, default):
            try:
                value = float(request.form.get(name, default))
                return max(0.01, min(0.99, value))
            except (TypeError, ValueError):
                return default

        result = analyze_image(
            original_bgr,
            model1_conf=read_conf("model1_conf", 0.25),
            model2_conf=read_conf("model2_conf", 0.25),
            model3_conf=read_conf("model3_conf", 0.50),
        )
        response = normalize_pipeline_result(result, original_bgr)
        safe_filename = secure_filename(uploaded.filename) or "radiograph.jpg"
        response["filename"] = safe_filename

        # Optional auto-save with strict ownership enforcement
        current_user = g.current_user
        is_doctor = current_user.get("role") == "doctor"
        requested_pid = request.form.get("patient_id")
        target_pid = requested_pid if is_doctor else (current_user.get("id") if requested_pid else None)

        if target_pid:
            target_patient = db.get_user_by_id(target_pid)
            if not target_patient:
                return jsonify({"error": "Target patient record not found."}), 404
            notes = str(request.form.get("doctor_notes") or request.form.get("notes") or "")[:5000]
            saved = db.save_scan(
                patient_id=target_pid,
                original_image=response["original_image"],
                annotated_image=response["annotated_image"],
                summary=response["summary"],
                rows=response["rows"],
                doctor_id=current_user.get("id") if is_doctor else None,
                doctor_name=current_user.get("full_name", "") if is_doctor else "",
                filename=safe_filename,
                doctor_notes=notes if is_doctor else "",
                patient_notes=notes if not is_doctor else ""
            )
            response["saved_scan_id"] = saved["id"]

        return jsonify(response)
    except Exception:
        app.logger.exception("PERLNEST analysis failed")
        return jsonify({
            "error": "Radiograph analysis failed due to an internal processing error."
        }), 500


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_spa(path):
    if path.startswith("api/"):
        return jsonify({"error": "Endpoint not found"}), 404
    dist_root = DIST_DIR.resolve()
    if path:
        candidate = (DIST_DIR / path).resolve()
        if candidate.is_relative_to(dist_root) and candidate.exists() and candidate.is_file():
            return send_from_directory(str(dist_root), str(candidate.relative_to(dist_root)))
    index_file = DIST_DIR / "index.html"
    if index_file.exists():
        return send_from_directory(str(dist_root), "index.html")
    return jsonify({"message": "PERLNEST Clinic API is running."}), 200


if __name__ == "__main__":
    print("PERLNEST Clinic API starting at http://127.0.0.1:5000")
    app.run(host="127.0.0.1", port=5000, debug=False, use_reloader=False, threaded=True)
