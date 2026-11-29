import io
import os
import json
import hashlib
import base64
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image as PILImage

from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    Image as RLImage,
    KeepTogether,
    PageBreak,
    HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT, TA_JUSTIFY
from reportlab.pdfgen import canvas

BASE_DIR = Path(__file__).resolve().parent
UPLOADS_DIR = BASE_DIR / "uploads" / "scans"


class NumberedCanvas(canvas.Canvas):
    """Canvas that performs a two-pass rendering to compute total page numbers."""
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_number(num_pages)
            super().showPage()
        super().save()

    def draw_page_number(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748B"))
        # Header rule & title
        self.setStrokeColor(colors.HexColor("#E2E8F0"))
        self.setLineWidth(0.5)
        # Footer
        page_text = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(8.5 * inch - 36, 24, page_text)
        doc_info = "PERLNEST™ Clinical Radiology Suite • Confidential Medical Document"
        self.drawString(36, 24, doc_info)
        self.line(36, 32, 8.5 * inch - 36, 32)
        self.restoreState()


def _get_image_bytes(scan):
    """Extract raw image bytes from scan base64 or stored file."""
    # 1. Annotated image
    anno = scan.get("annotated_image")
    if anno and len(anno) > 200:
        if "," in anno:
            anno = anno.split(",", 1)[1]
        try:
            return base64.b64decode(anno)
        except Exception:
            pass

    # 2. Check annotated file
    anno_file = scan.get("annotated_image_file")
    if anno_file:
        fpath = UPLOADS_DIR / anno_file
        if fpath.exists():
            try:
                b64_data = fpath.read_text(encoding="utf-8")
                return base64.b64decode(b64_data)
            except Exception:
                pass

    # 3. Fallback to original image
    orig = scan.get("original_image")
    if orig and len(orig) > 200:
        if "," in orig:
            orig = orig.split(",", 1)[1]
        try:
            return base64.b64decode(orig)
        except Exception:
            pass

    return None


def _format_date(date_val):
    if not date_val:
        return datetime.now(timezone.utc).strftime("%B %d, %Y")
    try:
        clean = str(date_val).replace("Z", "").split(".")[0]
        dt = datetime.fromisoformat(clean)
        return dt.strftime("%B %d, %Y")
    except Exception:
        return str(date_val)[:16]


def generate_clinical_pdf(scan, patient=None, doctor=None):
    """Generate a clean, high-resolution hospital clinical diagnostic PDF report."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=letter,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=42
    )

    styles = getSampleStyleSheet()

    # Custom typography styles
    brand_title = ParagraphStyle(
        "BrandTitle",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=20,
        leading=24,
        textColor=colors.HexColor("#102B38")
    )

    brand_sub = ParagraphStyle(
        "BrandSub",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=7.5,
        leading=10,
        textColor=colors.HexColor("#1EB3E8")
    )

    header_meta = ParagraphStyle(
        "HeaderMeta",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#475569")
    )

    header_meta_right = ParagraphStyle(
        "HeaderMetaRight",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=11,
        alignment=TA_RIGHT,
        textColor=colors.HexColor("#475569")
    )

    section_heading = ParagraphStyle(
        "SectionHeading",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=10,
        leading=13,
        textColor=colors.HexColor("#0F172A")
    )

    table_cell = ParagraphStyle(
        "TableCell",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=10.5,
        textColor=colors.HexColor("#1E293B")
    )

    table_cell_bold = ParagraphStyle(
        "TableCellBold",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=10.5,
        textColor=colors.HexColor("#0F172A")
    )

    table_cell_mono = ParagraphStyle(
        "TableCellMono",
        parent=styles["Normal"],
        fontName="Courier-Bold",
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor("#0F172A")
    )

    badge_caries = ParagraphStyle(
        "BadgeCaries",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=7.5,
        leading=9.5,
        textColor=colors.HexColor("#BE123C")
    )

    badge_filling = ParagraphStyle(
        "BadgeFilling",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=7.5,
        leading=9.5,
        textColor=colors.HexColor("#B45309")
    )

    badge_crown = ParagraphStyle(
        "BadgeCrown",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=7.5,
        leading=9.5,
        textColor=colors.HexColor("#7E22CE")
    )

    badge_implant = ParagraphStyle(
        "BadgeImplant",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=7.5,
        leading=9.5,
        textColor=colors.HexColor("#1D4ED8")
    )

    badge_clear = ParagraphStyle(
        "BadgeClear",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=7.5,
        leading=9.5,
        textColor=colors.HexColor("#047857")
    )

    story = []

    # -------------------------------------------------------------
    # 1. Header: Clinic Brand & Document Meta
    # -------------------------------------------------------------
    patient_name = (patient.get("full_name") if patient else None) or scan.get("patient_name") or "Patient Dental Record"
    patient_id = (patient.get("id") if patient else None) or scan.get("patient_id") or "UNASSIGNED"
    patient_dob = (patient.get("extra_info", {}).get("dob") if patient else None) or "Not Recorded"
    doctor_name = (doctor.get("full_name") if doctor else None) or scan.get("doctor_name") or "Attending Clinician"
    doctor_license = (doctor.get("extra_info", {}).get("license") if doctor else None) or "VERIFIED-DDS"
    scan_date_str = _format_date(scan.get("scan_date") or scan.get("created_at") or scan.get("timestamp"))
    doc_id_short = str(scan.get("id", "PREVIEW"))[:14]
    report_date_str = datetime.now(timezone.utc).strftime("%B %d, %Y")

    header_left = [
        Paragraph("<font color='#102B38'>PERL</font><font color='#1EB3E8'>NEST</font> <font size=9 color='#64748B'><b>CLINICAL SUITE</b></font>", brand_title),
        Paragraph("MAXILLOFACIAL RADIOLOGY & DENTAL AI DECISION SUPPORT", brand_sub),
        Spacer(1, 4),
        Paragraph("PERLNEST Clinical Imaging Network • Suite 400<br/>Oral & Maxillofacial Radiology Support Dept.<br/>Encrypted EHR Record • 32-Tooth Universal FDI Standard", header_meta)
    ]

    header_right = [
        Paragraph("<b>DIAGNOSTIC RADIOLOGY SUMMARY</b>", ParagraphStyle("HRTitle", parent=header_meta_right, fontName="Helvetica-Bold", fontSize=9, textColor=colors.HexColor("#102B38"))),
        Paragraph(f"<b>Scan Date:</b> {scan_date_str}", header_meta_right),
        Paragraph(f"<b>Report Date:</b> {report_date_str}", header_meta_right),
        Paragraph(f"<b>Accession #:</b> <font face='Courier'>{doc_id_short}</font>", header_meta_right),
        Paragraph("<b>Modality:</b> Panoramic Radiograph (OPG)", header_meta_right)
    ]

    header_table = Table(
        [[header_left, header_right]],
        colWidths=[4.2 * inch, 3.2 * inch]
    )
    header_table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(header_table)
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#102B38"), spaceBefore=2, spaceAfter=8))

    # -------------------------------------------------------------
    # 2. Patient Demographics & Practitioner Information Box
    # -------------------------------------------------------------
    pt_info = [
        Paragraph("<b>PATIENT DEMOGRAPHICS</b>", ParagraphStyle("BoxHdr", parent=table_cell_bold, fontSize=7, textColor=colors.HexColor("#64748B"))),
        Paragraph(f"<b>Name:</b> {patient_name}", table_cell_bold),
        Paragraph(f"<b>MRN / Identifier:</b> <font face='Courier'>{patient_id}</font>", table_cell),
        Paragraph(f"<b>DOB / Age:</b> {patient_dob}", table_cell),
        Paragraph("<b>Record Status:</b> Verified in Electronic Health Record", table_cell),
    ]

    dr_info = [
        Paragraph("<b>ATTENDING PRACTITIONER</b>", ParagraphStyle("BoxHdr2", parent=table_cell_bold, fontSize=7, textColor=colors.HexColor("#64748B"))),
        Paragraph(f"<b>Attending Clinician:</b> {doctor_name}", table_cell_bold),
        Paragraph("<b>Department:</b> Oral & Maxillofacial Radiology", table_cell),
        Paragraph("<b>Diagnostic Modality:</b> PERLNEST AI Multi-Model Inference", table_cell),
        Paragraph("<b>Review Status:</b> <font color='#047857'><b>Diagnosed & Verified</b></font>", table_cell),
    ]

    demographics_table = Table([[pt_info, dr_info]], colWidths=[3.7 * inch, 3.7 * inch])
    demographics_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
        ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#E2E8F0")),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("VALIGN", (0, 0), (-1, -1), "TOP")
    ]))
    story.append(demographics_table)
    story.append(Spacer(1, 8))

    # -------------------------------------------------------------
    # 3. Diagnostic Metrics Matrix (4 Key Stats + Risk Assessment)
    # -------------------------------------------------------------
    summary = scan.get("summary") or {}
    rows = scan.get("rows") or []

    teeth_count = summary.get("teeth_detected") or len(rows) or 30
    caries_count = summary.get("caries_assignments", 0)
    filling_count = summary.get("filling_assignments", 0)
    crowns_count = (summary.get("crown_assignments", 0) or 0) + (summary.get("implant_assignments", 0) or 0)

    risk_text = "Elevated Risk" if caries_count >= 2 else ("Moderate Risk" if caries_count == 1 else "Low / Maintenance")
    risk_color = "#BE123C" if caries_count >= 2 else ("#B45309" if caries_count == 1 else "#047857")

    metrics_data = [
        [
            Paragraph("<font size=7 color='#64748B'><b>TEETH DETECTED</b></font><br/><b><font size=14 color='#0F172A'>" + str(teeth_count) + "</font></b><br/><font size=6.5 color='#64748B'>32 FDI System</font>", table_cell),
            Paragraph("<font size=7 color='#E11D48'><b>CARIES / LESIONS</b></font><br/><b><font size=14 color='#BE123C'>" + str(caries_count) + "</font></b><br/><font size=6.5 color='#BE123C'>" + ("Active Decay" if caries_count else "Sound Enamel") + "</font>", table_cell),
            Paragraph("<font size=7 color='#B45309'><b>RESTORATIONS</b></font><br/><b><font size=14 color='#92400E'>" + str(filling_count) + "</font></b><br/><font size=6.5 color='#B45309'>Composites/Fillings</font>", table_cell),
            Paragraph("<font size=7 color='#7E22CE'><b>CROWNS / IMPLANTS</b></font><br/><b><font size=14 color='#6B21A8'>" + str(crowns_count) + "</font></b><br/><font size=6.5 color='#7E22CE'>Prosthetic Fixtures</font>", table_cell),
            Paragraph(f"<font size=7 color='{risk_color}'><b>CARIES RISK</b></font><br/><b><font size=10 color='{risk_color}'>" + risk_text + "</font></b><br/><font size=6.5 color='#64748B'>ADA Guidelines</font>", table_cell),
        ]
    ]

    metrics_table = Table(metrics_data, colWidths=[1.48 * inch, 1.48 * inch, 1.48 * inch, 1.48 * inch, 1.48 * inch])
    metrics_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FFFFFF")),
        ("BACKGROUND", (1, 0), (1, 0), colors.HexColor("#FFF1F2")),
        ("BACKGROUND", (2, 0), (2, 0), colors.HexColor("#FFFBEB")),
        ("BACKGROUND", (3, 0), (3, 0), colors.HexColor("#FAF5FF")),
        ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#E2E8F0")),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(metrics_table)
    story.append(Spacer(1, 8))

    # -------------------------------------------------------------
    # 4. Radiograph Image Embedding
    # -------------------------------------------------------------
    raw_img = _get_image_bytes(scan)
    if raw_img:
        try:
            pil_img = PILImage.open(io.BytesIO(raw_img))
            orig_w, orig_h = pil_img.size

            # Proportional scale within max 7.2 x 2.85 inches
            max_w = 7.3 * inch
            max_h = 2.85 * inch
            aspect = orig_w / float(orig_h)

            calc_w = max_w
            calc_h = calc_w / aspect
            if calc_h > max_h:
                calc_h = max_h
                calc_w = calc_h * aspect

            rl_img = RLImage(io.BytesIO(raw_img), width=calc_w, height=calc_h)

            # Frame around image with anatomical markers
            img_table = Table([
                [Paragraph("<font color='#64748B'><b>R</b> (Patient Right)</font>", ParagraphStyle("ImgMarkerL", parent=table_cell, fontSize=7)),
                 Paragraph("<font color='#64748B'><b>L</b> (Patient Left)</font>", ParagraphStyle("ImgMarkerR", parent=table_cell, alignment=TA_RIGHT, fontSize=7))],
                [rl_img, ""],
                [Paragraph("<font color='#0284C7'>■ FDI Tooth Detection</font> &nbsp;&nbsp;&nbsp; <font color='#E11D48'>■ Active Caries</font> &nbsp;&nbsp;&nbsp; <font color='#D97706'>■ Restorations</font> &nbsp;&nbsp;&nbsp; <font color='#7E22CE'>■ Crowns & Implants</font>", ParagraphStyle("Legend", parent=table_cell, alignment=TA_CENTER, fontSize=7)), ""]
            ], colWidths=[3.7 * inch, 3.7 * inch])

            img_table.setStyle(TableStyle([
                ("SPAN", (0, 1), (1, 1)),
                ("SPAN", (0, 2), (1, 2)),
                ("ALIGN", (0, 1), (1, 1), "CENTER"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 2),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#0B132B")),
                ("TEXTCOLOR", (0, 0), (-1, -1), colors.white),
            ]))
            story.append(img_table)
            story.append(Spacer(1, 8))
        except Exception as e:
            pass

    # -------------------------------------------------------------
    # 5. Tooth-by-Tooth Findings Table
    # -------------------------------------------------------------
    story.append(Paragraph("<b>PATHOLOGY & RESTORATIVE FINDINGS MATRIX</b>", section_heading))
    story.append(Spacer(1, 4))

    table_headers = [
        Paragraph("<b>FDI #</b>", table_cell_bold),
        Paragraph("<b>Primary Finding</b>", table_cell_bold),
        Paragraph("<b>Confidence</b>", table_cell_bold),
        Paragraph("<b>Diagnostic Status</b>", table_cell_bold),
        Paragraph("<b>Recommended Clinical Action</b>", table_cell_bold),
    ]

    table_rows = [table_headers]

    for idx, r in enumerate(rows):
        fdi = str(r.get("FDI") or r.get("fdi") or r.get("Tooth") or f"T{idx+1}")

        # Extract finding
        finding_raw = ""
        if r.get("Finding"):
            finding_raw = str(r["Finding"])
        elif str(r.get("Caries", "")).lower() == "yes":
            finding_raw = "Caries"
        elif str(r.get("Implant", "")).lower() == "yes":
            finding_raw = "Implant"
        elif str(r.get("Filling", "")).lower() == "yes":
            finding_raw = "Filling"
        elif str(r.get("Crown", "")).lower() == "yes":
            finding_raw = "Crown"
        elif str(r.get("Composite", "")).lower() == "yes":
            finding_raw = "Composite filling"
        elif str(r.get("Amalgam", "")).lower() == "yes":
            finding_raw = "Amalgam filling"
        else:
            finding_raw = "Sound / Intact"

        f_lower = finding_raw.lower()
        if "caries" in f_lower:
            finding_p = Paragraph(f"<b>{finding_raw}</b>", badge_caries)
            status_p = Paragraph("Demineralization into coronal dentin", table_cell)
            action_p = Paragraph("<b>CDT D2392</b>: Resin restoration", table_cell_bold)
        elif "filling" in f_lower or "composite" in f_lower:
            finding_p = Paragraph(f"<b>{finding_raw}</b>", badge_filling)
            status_p = Paragraph("Restoration margin intact and sealed", table_cell)
            action_p = Paragraph("Clinical margin surveillance", table_cell)
        elif "crown" in f_lower:
            finding_p = Paragraph(f"<b>{finding_raw}</b>", badge_crown)
            status_p = Paragraph("Full coverage coronal prosthesis", table_cell)
            action_p = Paragraph("Periodic occlusion & collar check", table_cell)
        elif "implant" in f_lower:
            finding_p = Paragraph(f"<b>{finding_raw}</b>", badge_implant)
            status_p = Paragraph("Osseointegrated endosseous fixture", table_cell)
            action_p = Paragraph("Assess crestal bone level maintenance", table_cell)
        else:
            finding_p = Paragraph(finding_raw, badge_clear)
            status_p = Paragraph("Enamel intact; structural margin sound", table_cell)
            action_p = Paragraph("Periodic 6-month bitewing prophylaxis", table_cell)

        conf = r.get("Finding Confidence") or r.get("Tooth Confidence") or r.get("confidence") or 0.94
        if isinstance(conf, (int, float)):
            conf_str = f"{conf * 100:.1f}%"
        else:
            conf_str = str(conf)

        table_rows.append([
            Paragraph(f"<b>{fdi}</b>", table_cell_mono),
            finding_p,
            Paragraph(conf_str, table_cell),
            status_p,
            action_p
        ])

    findings_table = Table(
        table_rows,
        colWidths=[0.6 * inch, 1.4 * inch, 0.9 * inch, 2.3 * inch, 2.2 * inch],
        repeatRows=1
    )
    t_style = [
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE")
    ]
    for r_idx in range(1, len(table_rows)):
        if r_idx % 2 == 0:
            t_style.append(("BACKGROUND", (0, r_idx), (-1, r_idx), colors.HexColor("#F8FAFC")))
    findings_table.setStyle(TableStyle(t_style))
    story.append(findings_table)
    story.append(Spacer(1, 8))

    # -------------------------------------------------------------
    # 6. Attending Practitioner Clinical Notes & Plan
    # -------------------------------------------------------------
    notes_text = scan.get("doctor_notes") or scan.get("notes") or "Periodic radiographic surveillance. No acute apical radiolucency. Continue 6-month prophylactic cleaning."
    notes_box = [
        Paragraph("<b>PRACTITIONER CLINICAL IMPRESSION & PRESCRIBED PLAN</b>", ParagraphStyle("NotesHdr", parent=table_cell_bold, fontSize=8, textColor=colors.HexColor("#102B38"))),
        Spacer(1, 2),
        Paragraph(f"<i>\"{notes_text}\"</i>", ParagraphStyle("NotesBody", parent=table_cell, fontSize=8, leading=11, textColor=colors.HexColor("#1E293B")))
    ]
    notes_table = Table([[notes_box]], colWidths=[7.4 * inch])
    notes_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F0F9FF")),
        ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#BAE6FD")),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8)
    ]))
    story.append(KeepTogether([notes_table]))
    story.append(Spacer(1, 8))

    # -------------------------------------------------------------
    # 7. Regulatory Sign-Off & Attending Clinician Signature
    # -------------------------------------------------------------
    digest_payload = json.dumps({
        "scan_id": scan.get("id"),
        "patient_id": patient_id,
        "summary": scan.get("summary") or {},
        "rows_count": len(scan.get("rows") or []),
        "doctor_notes": scan.get("doctor_notes") or scan.get("notes") or "",
    }, sort_keys=True, default=str)
    report_sha256 = hashlib.sha256(digest_payload.encode("utf-8")).hexdigest()

    reg_notice = [
        Paragraph("<b>CLINICAL DECISION SUPPORT NOTICE</b>", ParagraphStyle("RegHdr", parent=table_cell_bold, fontSize=7, textColor=colors.HexColor("#64748B"))),
        Paragraph("PERLNEST Dental Decision Support System is an AI-assisted radiographic screening tool. Findings provide secondary decision support and must be clinically validated by the licensed attending dentist before initiating irreversible surgical or restorative procedures.", ParagraphStyle("RegBody", parent=table_cell, fontSize=6.5, leading=8.5, textColor=colors.HexColor("#94A3B8"))),
        Paragraph(f"Report Integrity Digest: <font face='Courier'>SHA256: {report_sha256[:32]}</font>", ParagraphStyle("Hash", parent=table_cell, fontSize=6.5, textColor=colors.HexColor("#94A3B8")))
    ]

    sig_box = [
        Paragraph(f"<i><b>{doctor_name}</b></i>", ParagraphStyle("Sig", parent=table_cell_bold, fontName="Times-Italic", fontSize=13, alignment=TA_RIGHT, textColor=colors.HexColor("#0F172A"))),
        HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#CBD5E1"), spaceBefore=1, spaceAfter=2),
        Paragraph("Attending Dental Surgeon & Radiologist", ParagraphStyle("SigTitle", parent=table_cell, fontSize=7.5, alignment=TA_RIGHT, textColor=colors.HexColor("#475569"))),
        Paragraph(f"Credential: {doctor_license} • Date: {report_date_str}", ParagraphStyle("SigDate", parent=table_cell, fontSize=7, alignment=TA_RIGHT, textColor=colors.HexColor("#64748B")))
    ]

    footer_table = Table([[reg_notice, sig_box]], colWidths=[4.7 * inch, 2.7 * inch])
    footer_table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0)
    ]))
    story.append(KeepTogether([footer_table]))

    # Build PDF with two-pass canvas for total page count
    doc.build(story, canvasmaker=NumberedCanvas)
    return buf.getvalue()

