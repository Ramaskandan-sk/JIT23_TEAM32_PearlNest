import sys
from pathlib import Path

# Add project root to sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from backend.api import app


def run_tests():
    print("==================================================")
    print("PERLNEST CLINICAL PLATFORM & SECURITY BACKEND TESTS")
    print("==================================================")
    client = app.test_client()

    # 1. Test Health & DB Status
    print("\n1. Testing /api/health...")
    res = client.get("/api/health")
    assert res.status_code == 200, f"Expected 200, got {res.status_code}"
    health_data = res.get_json()
    print(f"   [OK] Service: {health_data['service']}")
    print(f"   [OK] Database Mode: {health_data['database']['mode']} (Status: {health_data['database']['status']})")

    # 1b. Security: Reject unauthenticated access and usr_ backdoor
    print("\n1b. Testing Security Guards (401 Unauthenticated & Token Spoofing)...")
    for protected_url in ("/api/patients", "/api/scans", "/api/appointments"):
        r = client.get(protected_url)
        assert r.status_code == 401, f"Expected 401 on {protected_url}, got {r.status_code}"
    spoof = client.get("/api/patients", headers={"Authorization": "Bearer usr_doctor"})
    assert spoof.status_code == 401, f"Expected 401 for raw usr_ token spoof, got {spoof.status_code}"
    print("   [OK] Unauthenticated & raw usr_ token spoof blocked with 401")

    # 2. Test Doctor Login & JWT Token
    print("\n2. Testing Doctor Login (doctor@pearl.ai)...")
    res = client.post("/api/auth/login", json={
        "email": "doctor@pearl.ai",
        "password": "doctor123"
    })
    assert res.status_code == 200, f"Doctor login failed: {res.get_json()}"
    doctor_data = res.get_json()
    doctor = doctor_data["user"]
    doctor_token = doctor_data["token"]
    doc_headers = {"Authorization": f"Bearer {doctor_token}"}
    assert doctor["role"] == "doctor"
    assert len(doctor_token.split(".")) == 3, "Doctor token must be a signed 3-part cryptographic JWT"
    print(f"   [OK] Logged in as: {doctor['full_name']} (Role: {doctor['role']})")

    me_res = client.get("/api/auth/me", headers=doc_headers)
    assert me_res.status_code == 200, f"/api/auth/me failed: {me_res.get_json()}"
    assert me_res.get_json()["user"]["id"] == doctor["id"]
    print("   [OK] /api/auth/me verified successfully with JWT Bearer header")

    # 3. Test Patient Login
    print("\n3. Testing Patient Login (patient@pearl.ai)...")
    res = client.post("/api/auth/login", json={
        "email": "patient@pearl.ai",
        "password": "patient123"
    })
    assert res.status_code == 200, f"Patient login failed: {res.get_json()}"
    patient_data = res.get_json()
    patient = patient_data["user"]
    patient_token = patient_data["token"]
    pat_headers = {"Authorization": f"Bearer {patient_token}"}
    assert patient["role"] == "patient"
    assert len(patient_token.split(".")) == 3
    print(f"   [OK] Logged in as: {patient['full_name']} (Role: {patient['role']})")

    # 3b. Test Role-Based Access Enforcement
    print("\n3b. Testing Role-Based Access Enforcement...")
    res_pat_as_doc = client.post("/api/auth/login", json={
        "email": "patient@pearl.ai",
        "password": "patient123",
        "role": "doctor"
    })
    assert res_pat_as_doc.status_code == 403

    res_doc_as_pat = client.post("/api/auth/login", json={
        "email": "doctor@pearl.ai",
        "password": "doctor123",
        "role": "patient"
    })
    assert res_doc_as_pat.status_code == 403

    # Patient blocked from doctor-only /api/patients and public doctor registration
    assert client.get("/api/patients", headers=pat_headers).status_code == 403
    doc_reg_attempt = client.post("/api/auth/register", json={
        "email": "rogue_doc@example.com",
        "password": "password123",
        "role": "doctor",
        "full_name": "Rogue User"
    })
    assert doc_reg_attempt.status_code == 403
    print("   [OK] Cross-role login, /api/patients for patient, and public doctor elevation blocked (403)")

    # 4. Test Listing Patients (Doctor View with Pagination)
    print("\n4. Testing /api/patients...")
    res = client.get("/api/patients?limit=50&offset=0", headers=doc_headers)
    assert res.status_code == 200
    p_list = res.get_json()
    assert p_list["count"] >= 1
    assert "total" in p_list
    print(f"   [OK] Registered patients count: {p_list['count']} (Total: {p_list['total']})")

    # 5. Test Registering a New Patient
    print("\n5. Testing /api/auth/register (New Patient)...")
    test_email = "newpatient@test.com"
    res = client.post("/api/auth/register", json={
        "email": test_email,
        "password": "securepass123",
        "role": "patient",
        "full_name": "Michael Roberts",
        "phone": "+1 (555) 789-0123",
        "extra_info": {"dob": "1994-08-15"}
    })
    if res.status_code == 201:
        new_p = res.get_json()["user"]
        target_patient_id = new_p["id"]
        print(f"   [OK] Registered new patient: {new_p['full_name']} ({target_patient_id})")
    elif res.status_code == 400 and "already exists" in res.get_json().get("error", ""):
        login_res = client.post("/api/auth/login", json={"email": test_email, "password": "securepass123"})
        assert login_res.status_code == 200
        target_patient_id = login_res.get_json()["user"]["id"]
        print("   [OK] Test patient already registered from prior run, authenticated cleanly")
    else:
        raise AssertionError(f"Unexpected registration response: {res.get_json()}")

    # 6. Test Saving a Scan for Patient (including >500 char offloaded image)
    print("\n6. Testing /api/scans/save (Doctor Saving Radiograph for Patient)...")
    big_test_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==" * 8
    save_payload = {
        "patient_id": target_patient_id,
        "annotated_image": big_test_b64,
        "summary": {
            "teeth_detected": 28,
            "caries_assignments": 2,
            "filling_assignments": 3,
            "crown_assignments": 1,
            "implant_assignments": 0
        },
        "rows": [
            {"FDI": "16", "Caries": "No", "Filling": "Yes", "Crown": "No", "Implant": "No"},
            {"FDI": "36", "Caries": "Yes", "Filling": "No", "Crown": "No", "Implant": "No"},
            {"FDI": "46", "Caries": "Yes", "Filling": "No", "Crown": "No", "Implant": "No"}
        ],
        "notes": "Interproximal caries identified on tooth 36 and 46. Scheduled for composite restoration."
    }
    res = client.post("/api/scans/save", json=save_payload, headers=doc_headers)
    assert res.status_code == 201, f"Save scan failed: {res.get_json()}"
    saved_scan = res.get_json()["scan"]
    scan_id = saved_scan["id"]
    print(f"   [OK] Scan saved successfully! Scan ID: {scan_id}")

    # 7. Test Fetching Patient Scans & has_annotated_image Flag + Isolation
    print("\n7. Testing /api/scans?patient_id=... & Cross-Patient Isolation...")
    res = client.get(f"/api/scans?patient_id={target_patient_id}", headers=doc_headers)
    assert res.status_code == 200
    scans_data = res.get_json()
    assert scans_data["count"] >= 1
    matching = [s for s in scans_data["scans"] if s["id"] == scan_id]
    assert matching and matching[0]["has_annotated_image"] is True, "Offloaded scan must report has_annotated_image=True"
    # Verify patient@pearl.ai cannot view Michael Roberts' scan
    cross_res = client.get(f"/api/scans/{scan_id}", headers=pat_headers)
    assert cross_res.status_code == 403, f"Expected 403 cross-patient isolation, got {cross_res.status_code}"
    cross_pdf = client.get(f"/api/scans/{scan_id}/pdf", headers=pat_headers)
    assert cross_pdf.status_code == 403
    print("   [OK] has_annotated_image=True verified & cross-patient scan/PDF isolation enforced (403)")

    # 8. Test Updating Doctor Diagnosis Notes (Doctor vs Patient RBAC)
    print(f"\n8. Testing /api/scans/{scan_id}/notes...")
    assert client.post(f"/api/scans/{scan_id}/notes", json={"notes": "Tamper"}, headers=pat_headers).status_code == 403
    res = client.post(f"/api/scans/{scan_id}/notes", json={
        "notes": "Treatment completed: Tooth 36 restored with composite resin. Follow-up in 6 months."
    }, headers=doc_headers)
    assert res.status_code == 200
    updated_scan = res.get_json()["scan"]
    assert "Tooth 36 restored" in updated_scan["doctor_notes"]
    print("   [OK] Updated clinical notes via doctor JWT; blocked patient write (403)")

    # 9. Verify Scan Detail & PDF Report Generation
    print(f"\n9. Testing /api/scans/{scan_id} & PDF Download...")
    res = client.get(f"/api/scans/{scan_id}", headers=doc_headers)
    assert res.status_code == 200
    assert res.get_json()["scan"]["doctor_notes"] == updated_scan["doctor_notes"]
    pdf_res = client.get(f"/api/scans/{scan_id}/pdf", headers=doc_headers)
    assert pdf_res.status_code == 200
    assert pdf_res.mimetype == "application/pdf"
    assert pdf_res.data.startswith(b"%PDF"), "Response must be valid PDF bytes"
    print("   [OK] Scan detail and valid PDF binary verified")

    # 9b. Test Path Traversal Guard on Media Endpoint
    print("\n9b. Testing Media Path Traversal Prevention...")
    trav_res = client.get("/api/media/scans/..%2Fdatabase.py", headers=doc_headers)
    assert trav_res.status_code in (400, 404), f"Expected 400/404 for traversal, got {trav_res.status_code}"
    print("   [OK] Path traversal blocked")

    # 10. Test Deterministic Appointments Booking & Collision Prevention
    print("\n10. Testing /api/appointments (Booking, Collision Check & Status Validation)...")
    res = client.get(f"/api/appointments?patient_id={patient['id']}", headers=pat_headers)
    assert res.status_code == 200
    existing = res.get_json()["appointments"]
    # Pick deterministic unused date in 2027
    used_dates = {a["date"] for a in existing}
    day = 1
    while f"2027-03-{day:02d}" in used_dates and day < 28:
        day += 1
    test_slot_date = f"2027-03-{day:02d}"
    test_slot_time = "03:15 PM"

    book_res = client.post("/api/appointments", json={
        "patient_id": patient["id"],
        "doctor_id": doctor["id"],
        "date": test_slot_date,
        "time_slot": test_slot_time,
        "treatment_type": "Composite Restoration (Tooth 36)",
        "notes": "Booked after radiograph analysis detected caries."
    }, headers=pat_headers)
    assert book_res.status_code == 201, f"Booking failed: {book_res.get_json()}"
    appt_id = book_res.get_json()["appointment"]["id"]

    duplicate_res = client.post("/api/appointments", json={
        "patient_id": patient["id"],
        "doctor_id": doctor["id"],
        "date": test_slot_date,
        "time_slot": test_slot_time,
        "treatment_type": "Routine Exam"
    }, headers=pat_headers)
    assert duplicate_res.status_code == 409, f"Expected 409 Conflict, got {duplicate_res.status_code}"

    # Patient cannot mark appointment completed (doctor only) and invalid status is 400
    assert client.patch(f"/api/appointments/{appt_id}", json={"status": "completed"}, headers=pat_headers).status_code == 403
    assert client.patch(f"/api/appointments/{appt_id}", json={"status": "bogus"}, headers=doc_headers).status_code == 400

    patch_res = client.patch(f"/api/appointments/{appt_id}", json={"status": "completed"}, headers=doc_headers)
    assert patch_res.status_code == 200
    assert patch_res.get_json()["appointment"]["status"] == "completed"
    print("   [OK] Appointment booking, 409 conflict check, and status RBAC verified")

    # 11. Test AI Copilot & Contact Endpoints
    print("\n11. Testing /api/copilot/chat & /api/contact...")
    copilot_doc = client.post("/api/copilot/chat", json={
        "message": "Generate SOAP chart note for current scan",
        "context": {
            "summary": {"teeth_detected": 28, "caries_assignments": 2, "filling_assignments": 3},
            "rows": [{"FDI": "36", "Caries": "Yes"}, {"FDI": "46", "Caries": "Yes"}],
            "doctor_notes": "Interproximal caries on tooth 36."
        }
    }, headers=doc_headers)
    assert copilot_doc.status_code == 200
    assert "SOAP" in copilot_doc.get_json()["reply"]

    # Spoofing role='doctor' in body while authenticated as patient must still return patient-scoped reply
    copilot_pat = client.post("/api/copilot/chat", json={
        "role": "doctor",
        "message": "What does my X-ray result mean?",
        "context": {
            "summary": {"teeth_detected": 28, "caries_assignments": 1, "filling_assignments": 2},
            "rows": [{"FDI": "36", "Caries": "Yes"}]
        }
    }, headers=pat_headers)
    assert copilot_pat.status_code == 200
    assert "Dental X-Ray Results Explained" in copilot_pat.get_json()["reply"]

    contact_res = client.post("/api/contact", json={
        "name": "Dr. Emily Carter",
        "email": "emily.carter@smileclinic.org",
        "organization": "Smile Dental Group",
        "message": "Interested in clinic integration."
    })
    assert contact_res.status_code == 201
    print("   [OK] Copilot role enforcement and Contact inquiry persistence verified")

    # 12. Test Doctors Directory & Slot Availability Endpoint
    print("\n12. Testing /api/doctors & /api/appointments/availability...")
    doc_list_res = client.get("/api/doctors", headers=pat_headers)
    assert doc_list_res.status_code == 200
    docs_list = doc_list_res.get_json()["doctors"]
    assert any(d["id"] == doctor["id"] for d in docs_list), "Seeded doctor must appear in /api/doctors"

    avail_date = "2027-04-12"
    avail_slot = "03:30 PM"
    # Book a confirmed slot for that date via omitted doctor_id (verifies backend default doctor resolution)
    auto_book = client.post("/api/appointments", json={
        "patient_id": patient["id"],
        "date": avail_date,
        "time_slot": avail_slot,
        "treatment_type": "Comprehensive Oral Examination"
    }, headers=pat_headers)
    if auto_book.status_code == 201:
        booked_appt_id = auto_book.get_json()["appointment"]["id"]
    else:
        assert auto_book.status_code == 409
        booked_appt_id = None

    avail_res = client.get(f"/api/appointments/availability?date={avail_date}&doctor_id={doctor['id']}", headers=pat_headers)
    assert avail_res.status_code == 200
    avail_data = avail_res.get_json()
    assert avail_slot in avail_data["booked_slots"], f"{avail_slot} should appear in booked_slots"
    assert avail_slot not in avail_data["available_slots"], f"{avail_slot} should be removed from available_slots"
    if booked_appt_id:
        client.patch(f"/api/appointments/{booked_appt_id}", json={"status": "cancelled"}, headers=pat_headers)
    print("   [OK] Doctors directory, backend default doctor resolution, and slot availability verified")

    # 13. Test Profile Update (PATCH /api/auth/me) & Password Change
    print("\n13. Testing PATCH /api/auth/me & POST /api/auth/change-password...")
    orig_phone = patient.get("phone") or "+1 (555) 987-6543"
    orig_dob = (patient.get("extra_info") or {}).get("dob", "1995-04-12")
    prof_res = client.patch("/api/auth/me", json={
        "full_name": patient["full_name"],
        "phone": "+1 (555) 111-2222",
        "extra_info": {"dob": orig_dob}
    }, headers=pat_headers)
    assert prof_res.status_code == 200, f"Profile update failed: {prof_res.get_json()}"
    assert prof_res.get_json()["user"]["phone"] == "+1 (555) 111-2222"
    # Restore original phone
    client.patch("/api/auth/me", json={"phone": orig_phone}, headers=pat_headers)

    # Wrong current password must return 401
    bad_pw = client.post("/api/auth/change-password", json={
        "current_password": "wrong_password",
        "new_password": "newpatient999"
    }, headers=pat_headers)
    assert bad_pw.status_code == 401

    # Valid password change -> verify login -> restore seeded password
    good_pw = client.post("/api/auth/change-password", json={
        "current_password": "patient123",
        "new_password": "patient_temp_456"
    }, headers=pat_headers)
    assert good_pw.status_code == 200
    relogin = client.post("/api/auth/login", json={"email": "patient@pearl.ai", "password": "patient_temp_456"})
    assert relogin.status_code == 200
    new_pat_headers = {"Authorization": f"Bearer {relogin.get_json()['token']}"}
    restore_pw = client.post("/api/auth/change-password", json={
        "current_password": "patient_temp_456",
        "new_password": "patient123"
    }, headers=new_pat_headers)
    assert restore_pw.status_code == 200
    print("   [OK] Profile update & password rotation verified (and seeded password restored)")

    print("\n==================================================")
    print("ALL CLINICAL SECURITY & PLATFORM TESTS PASSED!")
    print("==================================================")


if __name__ == "__main__":
    run_tests()
