import os
import secrets
import uuid
import json
import logging
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path
import jwt
from werkzeug.security import generate_password_hash, check_password_hash

logger = logging.getLogger("perlnest.database")

BASE_DIR = Path(__file__).resolve().parent
LOCAL_DB_FILE = BASE_DIR / "perlnest_store.json"
JWT_SECRET_FILE = BASE_DIR / ".jwt_secret"
UPLOADS_DIR = BASE_DIR / "uploads" / "scans"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

MONGO_URI = os.environ.get("MONGO_URI", "mongodb://localhost:27017/")
DB_NAME = os.environ.get("PERLNEST_DB_NAME", "perlnest_db")
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_HOURS = int(os.environ.get("JWT_EXPIRY_HOURS", "12"))


def _load_or_create_jwt_secret() -> str:
    env_secret = os.environ.get("JWT_SECRET", "").strip()
    if env_secret:
        return env_secret
    if JWT_SECRET_FILE.exists():
        stored = JWT_SECRET_FILE.read_text(encoding="utf-8").strip()
        if len(stored) >= 32:
            return stored
    generated = secrets.token_urlsafe(48)
    try:
        JWT_SECRET_FILE.write_text(generated, encoding="utf-8")
    except OSError as exc:
        logger.warning("Unable to persist generated JWT secret file: %s", exc)
    return generated


JWT_SECRET = _load_or_create_jwt_secret()


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def sanitize_user(user: dict | None) -> dict | None:
    if not user:
        return None
    safe = dict(user)
    safe.pop("_id", None)
    safe.pop("password_hash", None)
    return safe


def generate_token(user: dict) -> str:
    """Generate a signed cryptographic JWT for an authenticated user session."""
    now = utc_now()
    payload = {
        "sub": user["id"],
        "email": user.get("email"),
        "role": user.get("role"),
        "full_name": user.get("full_name"),
        "iat": now,
        "exp": now + timedelta(hours=JWT_EXPIRY_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token_str: str) -> dict | None:
    """Decode and cryptographically verify a signed JWT."""
    if not token_str:
        return None
    try:
        return jwt.decode(token_str, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        return None


class DatabaseManager:
    def __init__(self):
        self._lock = threading.RLock()
        self.is_mongo = False
        self.client = None
        self.db = None
        self._init_connection()
        self._seed_initial_data()

    def _ensure_mongo_indexes(self):
        if not self.is_mongo or self.db is None:
            return
        try:
            self.db.users.create_index("id", unique=True)
            self.db.users.create_index("email", unique=True)
            self.db.scans.create_index("id", unique=True)
            self.db.scans.create_index([("patient_id", 1), ("scan_date", -1)])
            self.db.appointments.create_index("id", unique=True)
            self.db.appointments.create_index([("patient_id", 1), ("date", 1)])
            self.db.appointments.create_index([("doctor_id", 1), ("date", 1), ("time_slot", 1)])
        except Exception as exc:
            logger.warning("Could not ensure MongoDB indexes: %s", exc)

    def _init_connection(self):
        try:
            import pymongo
            client = pymongo.MongoClient(MONGO_URI, serverSelectionTimeoutMS=1500)
            client.server_info()
            self.client = client
            self.db = client[DB_NAME]
            self.is_mongo = True
            self._ensure_mongo_indexes()
            logger.info("Connected to MongoDB at %s (Database: %s)", MONGO_URI, DB_NAME)
        except Exception as exc:
            self.is_mongo = False
            logger.warning("MongoDB not active (%s). Operating with embedded persistent store.", type(exc).__name__)
            self._init_local_store()

    def _init_local_store(self):
        with self._lock:
            if not LOCAL_DB_FILE.exists():
                initial_data = {
                    "users": [],
                    "scans": [],
                    "appointments": [],
                    "inquiries": []
                }
                LOCAL_DB_FILE.write_text(json.dumps(initial_data, indent=2), encoding="utf-8")

    def _read_local(self):
        with self._lock:
            try:
                data = json.loads(LOCAL_DB_FILE.read_text(encoding="utf-8"))
                data.setdefault("users", [])
                data.setdefault("scans", [])
                data.setdefault("appointments", [])
                data.setdefault("inquiries", [])
                return data
            except (OSError, json.JSONDecodeError) as exc:
                logger.warning("Local clinical store read failed (%s); resetting structure.", exc)
                return {"users": [], "scans": [], "appointments": [], "inquiries": []}

    def _write_local(self, data):
        with self._lock:
            temp_file = LOCAL_DB_FILE.with_suffix(".tmp")
            temp_file.write_text(json.dumps(data, indent=2), encoding="utf-8")
            temp_file.replace(LOCAL_DB_FILE)

    def _seed_initial_data(self):
        # Seed Pearl Doctor & Patient if not present
        pearl_doctor = self.get_user_by_email("doctor@pearl.ai")
        if not pearl_doctor:
            try:
                self.create_user(
                    email="doctor@pearl.ai",
                    password="doctor123",
                    role="doctor",
                    full_name="Dr. Sarah Mitchell, DDS",
                    phone="+1 (555) 234-5678",
                    extra_info={"license": "DEN-98241", "specialty": "Oral & Maxillofacial Radiology"}
                )
            except Exception:
                pass

        perlnest_doctor = self.get_user_by_email("doctor@perlnest.com")
        if not perlnest_doctor:
            try:
                self.create_user(
                    email="doctor@perlnest.com",
                    password="doctor123",
                    role="doctor",
                    full_name="Dr. Sarah Mitchell, DDS",
                    phone="+1 (555) 234-5678",
                    extra_info={"license": "DEN-98241", "specialty": "Oral & Maxillofacial Radiology"}
                )
            except Exception:
                pass

        pearl_patient = self.get_user_by_email("patient@pearl.ai")
        if not pearl_patient:
            try:
                self.create_user(
                    email="patient@pearl.ai",
                    password="patient123",
                    role="patient",
                    full_name="Alex Johnson",
                    phone="+1 (555) 876-5432",
                    extra_info={"dob": "1994-06-15", "blood_group": "O+"}
                )
            except Exception:
                pass

        perlnest_patient = self.get_user_by_email("patient@perlnest.com")
        if not perlnest_patient:
            try:
                self.create_user(
                    email="patient@perlnest.com",
                    password="patient123",
                    role="patient",
                    full_name="Alex Johnson",
                    phone="+1 (555) 876-5432",
                    extra_info={"dob": "1994-06-15", "blood_group": "O+"}
                )
            except Exception:
                pass

        # Seed sample appointments if none exist
        existing_appts = self.get_appointments()
        if not existing_appts:
            try:
                doc = self.get_user_by_email("doctor@pearl.ai")
                pat = self.get_user_by_email("patient@pearl.ai")
                if doc and pat:
                    self.create_appointment(
                        patient_id=pat["id"],
                        doctor_id=doc["id"],
                        date="2026-11-20",
                        time_slot="10:30 AM",
                        treatment_type="Composite Restoration (Tooth 36)",
                        notes="Follow-up restorative procedure for class II interproximal caries detected on OPG.",
                        patient_name=pat["full_name"],
                        doctor_name=doc["full_name"]
                    )
                    self.create_appointment(
                        patient_id=pat["id"],
                        doctor_id=doc["id"],
                        date="2026-12-05",
                        time_slot="02:00 PM",
                        treatment_type="Periodic Cleaning & Occlusal Check",
                        notes="Routine prophylactic hygiene and post-restoration margin evaluation.",
                        patient_name=pat["full_name"],
                        doctor_name=doc["full_name"]
                    )
            except Exception:
                pass

    # -------------------------------------------------------------
    # User Operations
    # -------------------------------------------------------------
    def create_user(self, email, password, role, full_name, phone="", extra_info=None):
        email_clean = email.strip().lower()
        with self._lock:
            if self.get_user_by_email(email_clean):
                raise ValueError(f"User with email '{email_clean}' already exists.")

            user_doc = {
                "id": f"usr_{uuid.uuid4().hex[:10]}",
                "email": email_clean,
                "password_hash": generate_password_hash(password),
                "role": role.lower(),
                "full_name": full_name.strip(),
                "phone": phone.strip(),
                "extra_info": extra_info or {},
                "created_at": utc_now().isoformat()
            }

            if self.is_mongo:
                doc_copy = dict(user_doc)
                doc_copy["_id"] = doc_copy["id"]
                self.db.users.insert_one(doc_copy)
            else:
                data = self._read_local()
                data["users"].append(user_doc)
                self._write_local(data)

            return sanitize_user(user_doc)

    def get_user_by_email(self, email, include_hash=False):
        if not email:
            return None
        email_clean = email.strip().lower()
        doc = None
        if self.is_mongo:
            raw = self.db.users.find_one({"email": email_clean})
            if raw:
                doc = dict(raw)
                doc.pop("_id", None)
        else:
            data = self._read_local()
            for u in data.get("users", []):
                if u.get("email") == email_clean:
                    doc = dict(u)
                    break
        if not doc:
            return None
        return doc if include_hash else sanitize_user(doc)

    def get_user_by_id(self, user_id):
        if not user_id:
            return None
        doc = None
        if self.is_mongo:
            raw = self.db.users.find_one({"id": user_id})
            if raw:
                doc = dict(raw)
        else:
            data = self._read_local()
            for u in data.get("users", []):
                if u.get("id") == user_id:
                    doc = dict(u)
                    break
        return sanitize_user(doc)

    def authenticate(self, email, password):
        user = self.get_user_by_email(email, include_hash=True)
        if not user:
            return None
        if check_password_hash(user.get("password_hash", ""), password):
            return sanitize_user(user)
        return None

    def list_patients(self):
        if self.is_mongo:
            docs = list(self.db.users.find({"role": "patient"}))
            return [sanitize_user(d) for d in docs]
        else:
            data = self._read_local()
            return [sanitize_user(u) for u in data.get("users", []) if u.get("role") == "patient"]

    def list_doctors(self):
        if self.is_mongo:
            docs = list(self.db.users.find({"role": "doctor"}))
            return [sanitize_user(d) for d in docs]
        else:
            data = self._read_local()
            return [sanitize_user(u) for u in data.get("users", []) if u.get("role") == "doctor"]

    def get_default_doctor(self):
        doctors = self.list_doctors()
        for d in doctors:
            if d.get("email") == "doctor@pearl.ai":
                return d
        return doctors[0] if doctors else None

    def update_user_profile(self, user_id, full_name=None, phone=None, extra_info=None):
        with self._lock:
            if self.is_mongo:
                update_fields = {"updated_at": utc_now().isoformat()}
                if full_name is not None and full_name.strip():
                    update_fields["full_name"] = full_name.strip()
                if phone is not None:
                    update_fields["phone"] = phone.strip()
                if isinstance(extra_info, dict):
                    existing = self.get_user_by_id(user_id) or {}
                    merged_extra = dict(existing.get("extra_info") or {})
                    merged_extra.update(extra_info)
                    update_fields["extra_info"] = merged_extra
                self.db.users.update_one({"id": user_id}, {"$set": update_fields})
                return self.get_user_by_id(user_id)
            else:
                data = self._read_local()
                updated = None
                for u in data.get("users", []):
                    if u.get("id") == user_id:
                        if full_name is not None and full_name.strip():
                            u["full_name"] = full_name.strip()
                        if phone is not None:
                            u["phone"] = phone.strip()
                        if isinstance(extra_info, dict):
                            u.setdefault("extra_info", {}).update(extra_info)
                        u["updated_at"] = utc_now().isoformat()
                        updated = sanitize_user(u)
                        break
                if updated:
                    self._write_local(data)
                return updated

    def update_user_password(self, user_id, current_password, new_password):
        with self._lock:
            if self.is_mongo:
                raw = self.db.users.find_one({"id": user_id})
                if not raw or not check_password_hash(raw.get("password_hash", ""), current_password):
                    return False
                self.db.users.update_one(
                    {"id": user_id},
                    {"$set": {
                        "password_hash": generate_password_hash(new_password),
                        "updated_at": utc_now().isoformat()
                    }}
                )
                return True
            else:
                data = self._read_local()
                for u in data.get("users", []):
                    if u.get("id") == user_id:
                        if not check_password_hash(u.get("password_hash", ""), current_password):
                            return False
                        u["password_hash"] = generate_password_hash(new_password)
                        u["updated_at"] = utc_now().isoformat()
                        self._write_local(data)
                        return True
                return False

    # -------------------------------------------------------------
    # Scans Operations
    # -------------------------------------------------------------
    def save_scan(self, patient_id, original_image, annotated_image, summary, rows,
                  doctor_id=None, doctor_name="", filename="radiograph.jpg", doctor_notes="", patient_notes=""):
        patient = self.get_user_by_id(patient_id)
        patient_name = patient["full_name"] if patient else "Unknown Patient"
        now_iso = utc_now().isoformat()
        scan_id = f"scn_{uuid.uuid4().hex[:10]}"

        orig_filename = ""
        anno_filename = ""

        # Offload high-res Base64 payloads to file storage to keep database light & fast
        if original_image and len(original_image) > 500:
            try:
                orig_filename = f"{scan_id}_orig.b64"
                (UPLOADS_DIR / orig_filename).write_text(original_image, encoding="utf-8")
            except Exception as exc:
                logger.warning("Could not offload original image to file: %s", exc)
                orig_filename = ""

        if annotated_image and len(annotated_image) > 500:
            try:
                anno_filename = f"{scan_id}_annotated.b64"
                (UPLOADS_DIR / anno_filename).write_text(annotated_image, encoding="utf-8")
            except Exception as exc:
                logger.warning("Could not offload annotated image to file: %s", exc)
                anno_filename = ""

        scan_doc = {
            "id": scan_id,
            "patient_id": patient_id,
            "patient_name": patient_name,
            "doctor_id": doctor_id,
            "doctor_name": doctor_name or ("Dr. Sarah Mitchell, DDS" if doctor_id else "Pending Assignment"),
            "filename": filename,
            "scan_date": now_iso,
            "created_at": now_iso,
            "timestamp": now_iso,
            "original_image": "" if orig_filename else (original_image or ""),
            "original_image_file": orig_filename,
            "annotated_image": "" if anno_filename else (annotated_image or ""),
            "annotated_image_file": anno_filename,
            "summary": summary or {},
            "rows": rows or [],
            "patient_notes": patient_notes or "",
            "doctor_notes": doctor_notes or "",
            "diagnosis_status": "Diagnosed" if (doctor_notes and doctor_id) else "Pending Review"
        }

        with self._lock:
            if self.is_mongo:
                doc_copy = dict(scan_doc)
                doc_copy["_id"] = doc_copy["id"]
                self.db.scans.insert_one(doc_copy)
            else:
                data = self._read_local()
                data["scans"].insert(0, scan_doc)
                self._write_local(data)

        resp = dict(scan_doc)
        resp["original_image"] = original_image
        resp["annotated_image"] = annotated_image
        return resp

    def get_scans(self, patient_id=None, doctor_id=None):
        if self.is_mongo:
            query = {}
            if patient_id:
                query["patient_id"] = patient_id
            if doctor_id:
                query["doctor_id"] = doctor_id
            docs = list(self.db.scans.find(query).sort("scan_date", -1))
            out = []
            for d in docs:
                item = dict(d)
                item.pop("_id", None)
                out.append(item)
            return out
        else:
            data = self._read_local()
            scans = data.get("scans", [])
            if patient_id:
                scans = [s for s in scans if s.get("patient_id") == patient_id]
            if doctor_id:
                scans = [s for s in scans if s.get("doctor_id") == doctor_id]
            return [dict(s) for s in scans]

    def get_scan_by_id(self, scan_id):
        item = None
        if self.is_mongo:
            doc = self.db.scans.find_one({"id": scan_id})
            if doc:
                item = dict(doc)
                item.pop("_id", None)
        else:
            data = self._read_local()
            for s in data.get("scans", []):
                if s.get("id") == scan_id:
                    item = dict(s)
                    break
        if item:
            if not item.get("original_image") and item.get("original_image_file"):
                fpath = (UPLOADS_DIR / item["original_image_file"]).resolve()
                if fpath.is_relative_to(UPLOADS_DIR.resolve()) and fpath.exists():
                    try:
                        item["original_image"] = fpath.read_text(encoding="utf-8")
                    except OSError as exc:
                        logger.warning("Failed to read original image file: %s", exc)
            if not item.get("annotated_image") and item.get("annotated_image_file"):
                fpath = (UPLOADS_DIR / item["annotated_image_file"]).resolve()
                if fpath.is_relative_to(UPLOADS_DIR.resolve()) and fpath.exists():
                    try:
                        item["annotated_image"] = fpath.read_text(encoding="utf-8")
                    except OSError as exc:
                        logger.warning("Failed to read annotated image file: %s", exc)
        return item

    def update_scan_notes(self, scan_id, doctor_notes, status="Diagnosed", doctor_id=None, doctor_name=None):
        with self._lock:
            if self.is_mongo:
                update_fields = {
                    "doctor_notes": doctor_notes,
                    "diagnosis_status": status,
                    "updated_at": utc_now().isoformat()
                }
                if doctor_id:
                    update_fields["doctor_id"] = doctor_id
                if doctor_name:
                    update_fields["doctor_name"] = doctor_name

                self.db.scans.update_one({"id": scan_id}, {"$set": update_fields})
                return self.get_scan_by_id(scan_id)
            else:
                data = self._read_local()
                updated = None
                for s in data.get("scans", []):
                    if s.get("id") == scan_id:
                        s["doctor_notes"] = doctor_notes
                        s["diagnosis_status"] = status
                        s["updated_at"] = utc_now().isoformat()
                        if doctor_id:
                            s["doctor_id"] = doctor_id
                        if doctor_name:
                            s["doctor_name"] = doctor_name
                        updated = dict(s)
                        break
                if updated:
                    self._write_local(data)
                return updated

    # -------------------------------------------------------------
    # Appointment Operations
    # -------------------------------------------------------------
    def find_appointment_conflict(self, doctor_id, date, time_slot, exclude_id=None):
        """Check for scheduling conflicts with the same doctor, date, and active time slot."""
        if not doctor_id or not date or not time_slot:
            return None
        if self.is_mongo:
            q = {
                "doctor_id": doctor_id,
                "date": date,
                "time_slot": time_slot,
                "status": {"$ne": "cancelled"}
            }
            if exclude_id:
                q["id"] = {"$ne": exclude_id}
            doc = self.db.appointments.find_one(q)
            if doc:
                res = dict(doc)
                res.pop("_id", None)
                return res
            return None
        else:
            data = self._read_local()
            for a in data.get("appointments", []):
                if (a.get("doctor_id") == doctor_id and
                    a.get("date") == date and
                    a.get("time_slot") == time_slot and
                    a.get("status") != "cancelled"):
                    if exclude_id and a.get("id") == exclude_id:
                        continue
                    return dict(a)
            return None

    def create_appointment(self, patient_id, doctor_id, date, time_slot, treatment_type, notes="", patient_name="", doctor_name=""):
        with self._lock:
            conflict = self.find_appointment_conflict(doctor_id or "usr_doctor", date, time_slot)
            if conflict:
                raise ValueError(f"Time slot '{time_slot}' on {date} is already booked. Please choose an alternate time or day.")

            appt_doc = {
                "id": f"apt_{uuid.uuid4().hex[:10]}",
                "patient_id": patient_id,
                "patient_name": patient_name,
                "doctor_id": doctor_id,
                "doctor_name": doctor_name or "Dr. Sarah Mitchell, DDS",
                "date": date,
                "time_slot": time_slot,
                "treatment_type": treatment_type,
                "notes": notes,
                "status": "confirmed",  # "confirmed" | "completed" | "cancelled"
                "created_at": utc_now().isoformat()
            }
            if self.is_mongo:
                doc_copy = dict(appt_doc)
                doc_copy["_id"] = doc_copy["id"]
                self.db.appointments.insert_one(doc_copy)
            else:
                data = self._read_local()
                if "appointments" not in data:
                    data["appointments"] = []
                data["appointments"].append(appt_doc)
                self._write_local(data)
            return appt_doc

    def get_appointments(self, patient_id=None, doctor_id=None, date=None):
        if self.is_mongo:
            query = {}
            if patient_id:
                query["patient_id"] = patient_id
            if doctor_id:
                query["doctor_id"] = doctor_id
            if date:
                query["date"] = date
            docs = list(self.db.appointments.find(query).sort("date", 1))
            out = []
            for d in docs:
                item = dict(d)
                item.pop("_id", None)
                out.append(item)
            return out
        else:
            data = self._read_local()
            appts = data.get("appointments", [])
            if patient_id:
                appts = [a for a in appts if a.get("patient_id") == patient_id]
            if doctor_id:
                appts = [a for a in appts if a.get("doctor_id") == doctor_id]
            if date:
                appts = [a for a in appts if a.get("date") == date]
            appts = [dict(a) for a in appts]
            appts.sort(key=lambda x: (x.get("date") or "", x.get("time_slot") or ""))
            return appts

    def get_appointment_by_id(self, appointment_id):
        if self.is_mongo:
            doc = self.db.appointments.find_one({"id": appointment_id})
            if doc:
                item = dict(doc)
                item.pop("_id", None)
                return item
            return None
        else:
            data = self._read_local()
            for a in data.get("appointments", []):
                if a.get("id") == appointment_id:
                    return dict(a)
            return None

    def update_appointment_status(self, appointment_id, status, notes=None):
        with self._lock:
            if self.is_mongo:
                update_fields = {
                    "status": status,
                    "updated_at": utc_now().isoformat()
                }
                if notes is not None:
                    update_fields["notes"] = notes
                self.db.appointments.update_one({"id": appointment_id}, {"$set": update_fields})
                return self.get_appointment_by_id(appointment_id)
            else:
                data = self._read_local()
                updated = None
                for a in data.get("appointments", []):
                    if a.get("id") == appointment_id:
                        a["status"] = status
                        a["updated_at"] = utc_now().isoformat()
                        if notes is not None:
                            a["notes"] = notes
                        updated = dict(a)
                        break
                if updated:
                    self._write_local(data)
                return updated

    # -------------------------------------------------------------
    # Contact / Clinical Inquiries
    # -------------------------------------------------------------
    def save_contact_inquiry(self, name, email, organization="", phone="", role="", message=""):
        inquiry = {
            "id": f"inq_{uuid.uuid4().hex[:10]}",
            "name": name.strip(),
            "email": email.strip().lower(),
            "organization": organization.strip(),
            "phone": phone.strip(),
            "role": role.strip(),
            "message": message.strip(),
            "created_at": utc_now().isoformat()
        }
        with self._lock:
            if self.is_mongo:
                doc_copy = dict(inquiry)
                doc_copy["_id"] = doc_copy["id"]
                self.db.inquiries.insert_one(doc_copy)
            else:
                data = self._read_local()
                data.setdefault("inquiries", []).insert(0, inquiry)
                self._write_local(data)
        return inquiry

    def check_connection(self):
        if not self.is_mongo:
            try:
                import pymongo
                client = pymongo.MongoClient(MONGO_URI, serverSelectionTimeoutMS=800)
                client.server_info()
                self.client = client
                self.db = client[DB_NAME]
                self.is_mongo = True
                self._ensure_mongo_indexes()
                self._seed_initial_data()
                logger.info("Connected to MongoDB at %s", MONGO_URI)
            except Exception:
                pass
        return self.is_mongo

    def get_status(self):
        self.check_connection()
        return {
            "mode": "Enterprise EHR Database" if self.is_mongo else "High-Performance Clinical Store",
            "status": "connected"
        }

db = DatabaseManager()

