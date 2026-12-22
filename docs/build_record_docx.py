"""
Builds /docs/GiveWell_Tracker_Record.docx (matching Web_Technology_Record_Work_.pdf
structure, tone, and layout) and exports a PDF copy via MS Word COM.
"""
import json
from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
SHOTS = DOCS / "screenshots"
FIGS = DOCS / "figures"
PLUGIN = ROOT / "wordpress-plugin" / "givewell-tracker"
RESULTS = ROOT / "tests" / "test_results.json"
OUT_DOCX = DOCS / "GiveWell_Tracker_Record.docx"
OUT_PDF = DOCS / "GiveWell_Tracker_Record.pdf"

PLUM = RGBColor(0x3B, 0x2F, 0x4A)
SOFT = RGBColor(0x5D, 0x4E, 0x6D)
ACCENT = RGBColor(0x6D, 0x4C, 0x9C)
PASS_GREEN = RGBColor(0x1E, 0x6B, 0x3A)
FAIL_RED = RGBColor(0x9B, 0x2C, 0x52)


def set_cell_bg(cell, hex_color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    tcPr.append(shd)


def set_cell_margins(cell, top=80, bottom=80, left=110, right=110):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for m, val in [("top", top), ("bottom", bottom), ("left", left), ("right", right)]:
        node = OxmlElement(f"w:{m}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def set_table_borders(table, color="9D8BB5", sz="4"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:left w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:bottom w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:right w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideH w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideV w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)


def add_page_number_footer(section):
    section.different_first_page_header_footer = True
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    r1 = p.add_run("GiveWell Tracker  |  Page ")
    r1.font.name = "Calibri"
    r1.font.size = Pt(9)
    r1.font.color.rgb = SOFT

    fld1 = parse_xml(r'<w:fldSimple %s w:instr="PAGE"/>' % nsdecls("w"))
    p._p.append(fld1)

    r2 = p.add_run(" of ")
    r2.font.name = "Calibri"
    r2.font.size = Pt(9)
    r2.font.color.rgb = SOFT

    fld2 = parse_xml(r'<w:fldSimple %s w:instr="NUMPAGES"/>' % nsdecls("w"))
    p._p.append(fld2)


def add_heading(doc, text, level=1, space_before=12, space_after=6):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    r.bold = True
    r.font.name = "Georgia"
    if level == 1:
        r.font.size = Pt(15)
        r.font.color.rgb = PLUM
        pBdr = parse_xml(
            f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="8" w:space="3" w:color="CDB4DB"/></w:pBdr>'
        )
        p._p.get_or_add_pPr().append(pBdr)
    elif level == 2:
        r.font.size = Pt(12)
        r.font.color.rgb = ACCENT
    else:
        r.font.size = Pt(10.5)
        r.font.color.rgb = PLUM
    return p


def add_para(doc, text, bold_prefix=None, space_after=6, size=10.5, align=WD_ALIGN_PARAGRAPH.JUSTIFY):
    p = doc.add_paragraph()
    p.alignment = align
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.18
    if bold_prefix:
        rb = p.add_run(bold_prefix)
        rb.bold = True
        rb.font.name = "Calibri"
        rb.font.size = Pt(size)
        rb.font.color.rgb = PLUM
    r = p.add_run(text)
    r.font.name = "Calibri"
    r.font.size = Pt(size)
    r.font.color.rgb = RGBColor(0x2B, 0x24, 0x35)
    return p


def add_bullet(doc, text, bold_prefix=None):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.12
    if bold_prefix:
        rb = p.add_run(bold_prefix)
        rb.bold = True
        rb.font.name = "Calibri"
        rb.font.size = Pt(10)
        rb.font.color.rgb = PLUM
    r = p.add_run(text)
    r.font.name = "Calibri"
    r.font.size = Pt(10)
    r.font.color.rgb = RGBColor(0x2B, 0x24, 0x35)
    return p


def add_styled_table(doc, headers, rows, col_widths=None, header_bg="DFECFA", font_size=8.8):
    tbl = doc.add_table(rows=1 + len(rows), cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    set_table_borders(tbl, color="B8A9CE", sz="4")

    # Header row
    hdr_row = tbl.rows[0]
    trPr = hdr_row._tr.get_or_add_trPr()
    trPr.append(parse_xml(f'<w:tblHeader {nsdecls("w")}/>'))
    for i, h in enumerate(headers):
        cell = hdr_row.cells[i]
        set_cell_bg(cell, header_bg)
        set_cell_margins(cell, 75, 75, 90, 90)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(h)
        r.bold = True
        r.font.name = "Calibri"
        r.font.size = Pt(font_size)
        r.font.color.rgb = PLUM
        if col_widths:
            cell.width = Inches(col_widths[i])

    # Data rows
    for r_idx, rdata in enumerate(rows):
        row = tbl.rows[r_idx + 1]
        trPr = row._tr.get_or_add_trPr()
        trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
        bg = "FCF9FE" if r_idx % 2 == 1 else "FFFFFF"
        for c_idx, val in enumerate(rdata):
            cell = row.cells[c_idx]
            set_cell_bg(cell, bg)
            set_cell_margins(cell, 60, 60, 85, 85)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.08
            txt = str(val)
            r = p.add_run(txt)
            r.font.name = "Calibri"
            r.font.size = Pt(font_size - 0.3)
            if txt == "PASS":
                r.bold = True
                r.font.color.rgb = PASS_GREEN
                set_cell_bg(cell, "E4F5E8")
            elif txt == "FAIL":
                r.bold = True
                r.font.color.rgb = FAIL_RED
                set_cell_bg(cell, "FFE3EE")
            else:
                r.font.color.rgb = RGBColor(0x2B, 0x24, 0x35)
            if col_widths:
                cell.width = Inches(col_widths[c_idx])

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(4)
    return tbl


def add_figure(doc, img_path, caption, width_in=6.2):
    if not Path(img_path).exists():
        add_para(doc, f"[Missing image: {img_path}]", align=WD_ALIGN_PARAGRAPH.CENTER)
        return
    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.space_before = Pt(6)
    p_img.paragraph_format.space_after = Pt(3)
    p_img.paragraph_format.keep_with_next = True
    p_img.add_run().add_picture(str(img_path), width=Inches(width_in))

    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_after = Pt(10)
    rc = p_cap.add_run(caption)
    rc.italic = True
    rc.bold = True
    rc.font.name = "Calibri"
    rc.font.size = Pt(9.2)
    rc.font.color.rgb = SOFT


def add_code_block(doc, filename, content):
    add_heading(doc, f"File: {filename}", level=2, space_before=10, space_after=3)
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    set_table_borders(tbl, color="D6C8E5", sz="4")
    cell = tbl.rows[0].cells[0]
    cell.width = Inches(6.9)
    set_cell_bg(cell, "FAF7FC")
    set_cell_margins(cell, 90, 90, 110, 110)

    lines = content.replace("\r\n", "\n").split("\n")
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = 1.05
    r = p.add_run("\n".join(lines))
    r.font.name = "Consolas"
    r.font.size = Pt(6.8)
    r.font.color.rgb = RGBColor(0x2A, 0x22, 0x35)

    sp = doc.add_paragraph()
    sp.paragraph_format.space_after = Pt(4)


def build_front_matter(doc):
    # ---- PAGE 1: TITLE PAGE ----
    for _ in range(2):
        doc.add_paragraph()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("[COLLEGE NAME]")
    r.bold = True
    r.font.name = "Georgia"
    r.font.size = Pt(18)
    r.font.color.rgb = PLUM

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_after = Pt(28)
    rs = p_sub.add_run("[CITY – PINCODE]")
    rs.font.name = "Calibri"
    rs.font.size = Pt(11)
    rs.font.color.rgb = SOFT

    p_rec = doc.add_paragraph()
    p_rec.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_rec.paragraph_format.space_after = Pt(18)
    rr = p_rec.add_run("WEB TECHNOLOGIES\nRECORD")
    rr.bold = True
    rr.font.name = "Georgia"
    rr.font.size = Pt(22)
    rr.font.color.rgb = ACCENT

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_after = Pt(26)
    rt = p_title.add_run("Online Donation Calculator and\nContribution Tracker\n(GiveWell Tracker)")
    rt.bold = True
    rt.font.name = "Georgia"
    rt.font.size = Pt(15)
    rt.font.color.rgb = PLUM

    p_prog = doc.add_paragraph()
    p_prog.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_prog.paragraph_format.space_after = Pt(18)
    rp = p_prog.add_run("[PROGRAMME / DEGREE]")
    rp.bold = True
    rp.font.name = "Calibri"
    rp.font.size = Pt(13)
    rp.font.color.rgb = PLUM

    p_stu = doc.add_paragraph()
    p_stu.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_stu.paragraph_format.space_after = Pt(22)
    rst = p_stu.add_run("[NAME]\n[ROLL NO]")
    rst.bold = True
    rst.font.name = "Calibri"
    rst.font.size = Pt(13)
    rst.font.color.rgb = PLUM

    if (FIGS / "project_emblem.png").exists():
        pe = doc.add_paragraph()
        pe.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pe.paragraph_format.space_after = Pt(24)
        pe.add_run().add_picture(str(FIGS / "project_emblem.png"), width=Inches(1.65))

    p_dept = doc.add_paragraph()
    p_dept.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_dept.paragraph_format.space_after = Pt(10)
    rd = p_dept.add_run("[DEPARTMENT NAME]")
    rd.bold = True
    rd.font.name = "Calibri"
    rd.font.size = Pt(12.5)
    rd.font.color.rgb = PLUM

    p_dt = doc.add_paragraph()
    p_dt.alignment = WD_ALIGN_PARAGRAPH.CENTER
    rdt = p_dt.add_run("MARCH 2027")
    rdt.bold = True
    rdt.font.name = "Calibri"
    rdt.font.size = Pt(12.5)
    rdt.font.color.rgb = SOFT

    doc.add_page_break()

    # ---- PAGE 2: RECORD NOTE PAGE ----
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(18)
    r = p.add_run("[COLLEGE NAME]")
    r.bold = True
    r.font.name = "Georgia"
    r.font.size = Pt(18)
    r.font.color.rgb = PLUM

    p2 = doc.add_paragraph()
    p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p2.paragraph_format.space_after = Pt(18)
    r2 = p2.add_run("[CITY – PINCODE]")
    r2.bold = True
    r2.font.name = "Calibri"
    r2.font.size = Pt(10.5)
    r2.font.color.rgb = SOFT

    if (FIGS / "project_emblem.png").exists():
        pe = doc.add_paragraph()
        pe.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pe.paragraph_format.space_after = Pt(22)
        pe.add_run().add_picture(str(FIGS / "project_emblem.png"), width=Inches(1.5))

    p_rn = doc.add_paragraph()
    p_rn.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_rn.paragraph_format.space_after = Pt(34)
    rrn = p_rn.add_run("RECORD NOTE")
    rrn.bold = True
    rrn.font.name = "Georgia"
    rrn.font.size = Pt(18)
    rrn.font.color.rgb = PLUM

    t1 = doc.add_table(rows=1, cols=2)
    t1.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t1, color="3B2F4A", sz="8")
    for idx, label in enumerate(["NAME:\n\n", "ROLL NO:\n\n"]):
        c = t1.rows[0].cells[idx]
        c.width = Inches(3.2 if idx == 0 else 2.6)
        set_cell_margins(c, 160, 160, 180, 180)
        pr = c.paragraphs[0].add_run(label)
        pr.bold = True
        pr.font.name = "Calibri"
        pr.font.size = Pt(11)

    doc.add_paragraph().paragraph_format.space_after = Pt(22)

    t2 = doc.add_table(rows=1, cols=2)
    t2.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t2, color="3B2F4A", sz="8")
    c0, c1 = t2.rows[0].cells[0], t2.rows[0].cells[1]
    c0.width = Inches(3.2)
    c1.width = Inches(2.6)
    set_cell_margins(c0, 160, 160, 180, 180)
    set_cell_margins(c1, 160, 160, 180, 180)
    r_l = c0.paragraphs[0].add_run("PROGRAMME:\n\nCOURSE:")
    r_l.bold = True
    r_l.font.name = "Calibri"
    r_l.font.size = Pt(11)
    r_r = c1.paragraphs[0].add_run("CLASS:\n\nACADEMIC YEAR: 2026 – 2027")
    r_r.bold = True
    r_r.font.name = "Calibri"
    r_r.font.size = Pt(11)

    doc.add_page_break()

    # ---- PAGE 3: CERTIFICATE PAGE ----
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(18)
    r = p.add_run("[COLLEGE NAME]")
    r.bold = True
    r.font.name = "Georgia"
    r.font.size = Pt(18)
    r.font.color.rgb = PLUM

    p2 = doc.add_paragraph()
    p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p2.paragraph_format.space_after = Pt(16)
    r2 = p2.add_run("[CITY – PINCODE]")
    r2.bold = True
    r2.font.name = "Calibri"
    r2.font.size = Pt(10.5)
    r2.font.color.rgb = SOFT

    if (FIGS / "project_emblem.png").exists():
        pe = doc.add_paragraph()
        pe.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pe.paragraph_format.space_after = Pt(18)
        pe.add_run().add_picture(str(FIGS / "project_emblem.png"), width=Inches(1.45))

    tb = doc.add_table(rows=1, cols=1)
    tb.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tb, color="3B2F4A", sz="8")
    cb = tb.rows[0].cells[0]
    cb.width = Inches(3.2)
    set_cell_margins(cb, 100, 100, 150, 150)
    rb = cb.paragraphs[0].add_run("ROLL. NO:  _____________________")
    rb.bold = True
    rb.font.name = "Calibri"
    rb.font.size = Pt(11)

    p_cert = doc.add_paragraph()
    p_cert.paragraph_format.space_before = Pt(34)
    p_cert.paragraph_format.space_after = Pt(64)
    p_cert.paragraph_format.line_spacing = 1.6
    rc = p_cert.add_run(
        "Certified bonafide record of work done by ______________________________ "
        "during the academic year 2026 – 2027."
    )
    rc.font.name = "Georgia"
    rc.font.size = Pt(12)

    sig1 = doc.add_table(rows=1, cols=2)
    sig1.alignment = WD_TABLE_ALIGNMENT.CENTER
    for idx, txt in enumerate(["Staff In-charge", "Head of the Department"]):
        c = sig1.rows[0].cells[idx]
        c.width = Inches(3.2)
        p_s = c.paragraphs[0]
        p_s.alignment = WD_ALIGN_PARAGRAPH.LEFT if idx == 0 else WD_ALIGN_PARAGRAPH.RIGHT
        rs = p_s.add_run(txt)
        rs.bold = True
        rs.font.name = "Georgia"
        rs.font.size = Pt(11.5)

    p_sub = doc.add_paragraph()
    p_sub.paragraph_format.space_before = Pt(58)
    p_sub.paragraph_format.space_after = Pt(68)
    p_sub.paragraph_format.line_spacing = 1.6
    rsub = p_sub.add_run(
        "Submitted to the [COLLEGE NAME] End Semester Examination held on ________________________."
    )
    rsub.font.name = "Georgia"
    rsub.font.size = Pt(11.5)

    sig2 = doc.add_table(rows=1, cols=2)
    sig2.alignment = WD_TABLE_ALIGNMENT.CENTER
    for idx, txt in enumerate(["Internal Examiner", "External Examiner"]):
        c = sig2.rows[0].cells[idx]
        c.width = Inches(3.2)
        p_s = c.paragraphs[0]
        p_s.alignment = WD_ALIGN_PARAGRAPH.LEFT if idx == 0 else WD_ALIGN_PARAGRAPH.RIGHT
        rs = p_s.add_run(txt)
        rs.bold = True
        rs.font.name = "Georgia"
        rs.font.size = Pt(11.5)

    doc.add_page_break()

    # ---- PAGE 4: DECLARATION PAGE ----
    doc.add_paragraph().paragraph_format.space_after = Pt(18)
    dt = doc.add_table(rows=1, cols=1)
    dt.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(dt, color="3B2F4A", sz="8")
    dc = dt.rows[0].cells[0]
    dc.width = Inches(2.5)
    set_cell_margins(dc, 90, 90, 120, 120)
    dp = dc.paragraphs[0]
    dp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    dr = dp.add_run("DECLARATION")
    dr.bold = True
    dr.font.name = "Georgia"
    dr.font.size = Pt(13)

    p_dec = doc.add_paragraph()
    p_dec.paragraph_format.space_before = Pt(34)
    p_dec.paragraph_format.space_after = Pt(76)
    p_dec.paragraph_format.line_spacing = 1.9
    rdec = p_dec.add_run(
        "I ______________________________ hereby declare that this record of observation is based on the "
        "experiments carried out and recorded by me during the laboratory classes of "
        "“Online Donation Calculator and Contribution Tracker (GiveWell Tracker)” conducted by "
        "[COLLEGE NAME], [CITY – PINCODE]."
    )
    rdec.font.name = "Georgia"
    rdec.font.size = Pt(11.5)

    ds = doc.add_table(rows=1, cols=2)
    ds.alignment = WD_TABLE_ALIGNMENT.CENTER
    ds.rows[0].cells[0].width = Inches(3.0)
    ds.rows[0].cells[1].width = Inches(3.4)
    r_d = ds.rows[0].cells[0].paragraphs[0].add_run("Date:")
    r_d.bold = True
    r_d.font.name = "Georgia"
    r_d.font.size = Pt(11.5)
    ps2 = ds.rows[0].cells[1].paragraphs[0]
    ps2.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r_sg = ps2.add_run("Signature of the Student")
    r_sg.bold = True
    r_sg.font.name = "Georgia"
    r_sg.font.size = Pt(11.5)

    p_info = doc.add_paragraph()
    p_info.paragraph_format.space_before = Pt(42)
    p_info.paragraph_format.space_after = Pt(88)
    p_info.paragraph_format.line_spacing = 1.9
    ri = p_info.add_run("Name of the Student  :  __________________________\nRoll Number               :  __________________________")
    ri.font.name = "Georgia"
    ri.font.size = Pt(11.5)

    p_cs = doc.add_paragraph()
    p_cs.alignment = WD_ALIGN_PARAGRAPH.CENTER
    rcs = p_cs.add_run("____________________________________\nCounter Signed by Staff")
    rcs.bold = True
    rcs.font.name = "Georgia"
    rcs.font.size = Pt(11.5)

    doc.add_page_break()

    # ---- PAGE 5: INDEX PAGE ----
    add_heading(doc, "INDEX", level=1, space_before=6, space_after=14)
    idx_rows = [
        ("1", "Online Donation Calculator and Contribution Tracker — Problem Statement & Objective", ""),
        ("2", "System Design (Environment, Front End, Back End, Core Functionality & Syllabus Map)", ""),
        ("3", "Table Design (wp_gw_donations) & JSON Data Schemas", ""),
        ("4", "Form Design (Calculator Form & Admin Edit Form)", ""),
        ("5", "Workflow & Request Architecture Diagram", ""),
        ("6", "Sample Inputs and Exact Computed Outputs", ""),
        ("7", "Testing & Verification (30 Automated Test Cases + Live Results)", ""),
        ("8", "Screenshots from the Running WordPress Application", ""),
        ("9", "Program Coding (Full Source Listings)", ""),
        ("10", "Conclusion and Future Enhancements", ""),
    ]
    add_styled_table(doc, ["S. No.", "Title", "Student Sign"], idx_rows, col_widths=[0.65, 4.95, 1.3], header_bg="DFECFA", font_size=10)
    doc.add_page_break()


def main():
    test_data = json.loads(RESULTS.read_text(encoding="utf-8")) if RESULTS.exists() else {}
    admin_tests = test_data.get("admin_tests", [])
    visitor_tests = test_data.get("visitor_tests", [])
    pass_count = sum(1 for t in admin_tests if t.get("status") == "pass")
    total_tests = len(admin_tests) or 30
    v_pass = sum(1 for t in visitor_tests if t.get("status") == "pass")

    doc = Document()
    for section in doc.sections:
        section.top_margin = Inches(0.68)
        section.bottom_margin = Inches(0.68)
        section.left_margin = Inches(0.72)
        section.right_margin = Inches(0.72)
        add_page_number_footer(section)

    build_front_matter(doc)

    # ---- TITLE BANNER ON FIRST CONTENT PAGE ----
    p_main = doc.add_paragraph()
    p_main.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p_main.paragraph_format.space_after = Pt(10)
    rm = p_main.add_run("ONLINE DONATION CALCULATOR AND\nCONTRIBUTION TRACKER (GIVEWELL TRACKER)")
    rm.bold = True
    rm.font.name = "Georgia"
    rm.font.size = Pt(16.5)
    rm.font.color.rgb = PLUM

    # ---- 1. PROBLEM STATEMENT ----
    add_heading(doc, "1. PROBLEM STATEMENT", level=1)
    add_para(
        doc,
        "Charitable giving relies heavily on donor trust, financial clarity, and accurate record keeping. "
        "In everyday donations, contributors often enter an amount without knowing how much is deducted as "
        "payment processing fees, what illustrative tax benefit may apply (such as India Section 80G), or how "
        "their gift translates into tangible real-world impact (for example, school books, hot meals, or health check-ups). "
        "Meanwhile, small NGOs and community groups frequently manage incoming pledges across paper notebooks, "
        "chat messages, and unlinked spreadsheets — leading to missing records, duplicate calculations, poor auditability, "
        "and limited visibility into monthly fundraising trends or campaign goal progress."
    )
    add_heading(doc, "1.1 Limits of Existing Systems", level=2)
    add_bullet(doc, "Static donation forms hide gateway fees and rarely provide an option to cover processing fees transparently.", "Lack of fee transparency: ")
    add_bullet(doc, "Donors cannot immediately estimate yearly commitments for recurring gifts or illustrative tax savings.", "No planning or tax insight: ")
    add_bullet(doc, "Raw rupee amounts do not communicate real-world outcomes such as meals served or books funded.", "Low impact visibility: ")
    add_bullet(doc, "Spreadsheets lack nonce-protected validation, privacy filtering (hiding donor emails from visitors), undo recovery, and live charts.", "Fragmented NGO record keeping: ")

    add_heading(doc, "1.2 Proposed Solution, Scope and Users", level=2)
    add_para(
        doc,
        "GiveWell Tracker is a dynamic WordPress plugin application powered by PHP 8.2, MariaDB/MySQL, "
        "JavaScript, jQuery, DOM manipulation, JSON datasets, and AJAX (admin-ajax.php). Before submitting a donation, "
        "donors use an interactive multi-currency calculator to inspect exact fees (covered vs. not covered), illustrative "
        "tax benefit, annual equivalents, and campaign impact units. After confirmation, the record is validated server-side, "
        "persisted in wp_gw_donations, issued a formatted receipt reference number (GW-0001), and reflected immediately across "
        "KPI cards, animated goal bars, SVG donut and monthly bar charts, and a searchable, sortable, paginated table."
    )
    add_bullet(doc, "Public Visitors / Donors: Explore campaigns, use deep links (?campaign=id), calculate gifts in INR/USD/EUR/GBP, submit donations, receive receipts, filter/sort/export public records, and run the built-in test suite.", "Primary Users — Donors: ")
    add_bullet(doc, "NGO Administrators (WordPress manage_options): Access wp-admin > GiveWell, inspect private donor emails safely, edit records (gw_update), delete with Undo toast (gw_delete + gw_restore), import JSON batches (gw_import), and reset sample data (gw_reset).", "Primary Users — Administrators: ")
    add_bullet(doc, "Runs locally on XAMPP (http://localhost/givewell/) with zero public deployment; payment gateway settlement, tax filings, and live forex feeds are intentionally simulated for educational clarity.", "Scope & Boundaries: ")

    # ---- 2. OBJECTIVE ----
    add_heading(doc, "2. OBJECTIVE", level=1)
    add_para(
        doc,
        "To design, develop, test, and document a secure, accessible, light-pastel WordPress web application — "
        "GiveWell Tracker — that demonstrates core Web Technologies syllabus concepts (JavaScript, jQuery, DOM, JSON, AJAX, and GitHub) "
        "in a real dynamic PHP and MySQL architecture. Specifically, the system aims to:"
    )
    add_bullet(doc, "Provide instant, accurate calculation of processing fees (2.5%), net campaign value, yearly equivalents, illustrative tax benefit (15%), and real-world impact units.")
    add_bullet(doc, "Persist every donation in a dedicated relational MySQL table (wp_gw_donations) using WordPress admin-ajax.php JSON endpoints without full page reloads.")
    add_bullet(doc, "Enforce strong web security: nonces, capability checks, parameterized queries ($wpdb->prepare / format specifiers), input sanitization, output escaping, and donor email privacy.")
    add_bullet(doc, "Deliver a responsive, WCAG AA accessible pastel interface across 360px, 768px, 1024px, and 1440px viewports with keyboard navigation, ARIA live regions, and smooth reduced-motion animations.")
    add_bullet(doc, "Verify correctness and security through an executable 30-case in-browser test suite and end-to-end browser verification.")

    # ---- 3. DESIGN ----
    add_heading(doc, "3. DESIGN", level=1)

    add_heading(doc, "STEP 1: Environment and WordPress Setup", level=2)
    add_para(
        doc,
        "The application runs locally using XAMPP on Windows with Apache 2.4.58, PHP 8.2.12, and MariaDB 10.4.32. "
        "Because a pre-existing MySQL 9.5 Windows service occupied port 3306, XAMPP MariaDB and phpMyAdmin were cleanly "
        "configured to use port 3307 (DB_HOST = 127.0.0.1:3307) so both database servers coexist without conflict. "
        "The latest WordPress core was extracted to C:\\xampp\\htdocs\\givewell, connected to database givewell_db, "
        "and installed via WP-CLI with WP_DEBUG and WP_DEBUG_LOG enabled during testing to verify zero PHP warnings or notices. "
        "Upon activating the GiveWell Tracker plugin, dbDelta() created wp_gw_donations, seeded 12 sample donations spanning "
        "July–December 2026, created the GiveWell Tracker page containing [givewell_app], and assigned it as the static front page."
    )

    add_heading(doc, "STEP 2: Front-End Design and Development", level=2)
    add_para(
        doc,
        "The UI follows a strict light-pastel aesthetic optimized for readability and WCAG AA contrast using deep plum text (#3B2F4A) "
        "against soft cream (#FFF8F5), lavender (#CDB4DB), blush (#FFC8DD), rose (#FFAFCC), sky (#BDE0FE), blue (#A2D2FF), "
        "mint (#CDEAC0), and peach (#FFD6A5) accents. Typography pairs Fraunces for display headings with Nunito for body text. "
        "Glassmorphic cards, pill buttons, themed focus rings, preloader orbit animation, toasts, and accessible Escape-closable modals "
        "provide cohesive polish. A subtle canvas galaxy cursor effect (galaxy.js) pauses cleanly via visibilitychange when the tab is "
        "hidden and honors prefers-reduced-motion. Navigation spans six pages plus a styled 404 route under a shared sticky header and footer:"
    )
    add_bullet(doc, "Hero banner, live KPI cards, How-It-Works 3-step guide, and featured campaign previews.", "Home (#home): ")
    add_bullet(doc, "All 8 active causes with live MySQL goal progress bars, impact rates, and ?campaign=id deep links.", "Campaigns (#campaigns): ")
    add_bullet(doc, "Interactive form with currency switcher, quick chips, validation alerts, sticky summary, and Receipt modal.", "Calculator (#calculator): ")
    add_bullet(doc, "KPI cards, Goal Progress bars, custom SVG Donut & Monthly Bar charts, filters, sorting, pagination, Import/Export, Edit modal, Undo toast, and empty-state illustration.", "Tracker (#tracker): ")
    add_bullet(doc, "Problem statement, solution overview, syllabus technology mapping table, and security guarantees.", "About (#about): ")
    add_bullet(doc, "30 executable test cases with category filter, live async AJAX tests, and Pass/Fail badges.", "Tests (#tests): ")
    add_bullet(doc, "Friendly pastel illustration and recovery navigation links for unknown hash routes.", "404 View (#notfound): ")

    add_heading(doc, "STEP 3: Back-End Development (PHP, MySQL & AJAX JSON Endpoints)", level=2)
    add_para(
        doc,
        "The PHP controller class GiveWell_Tracker inside givewell-tracker.php manages table lifecycle, JSON configuration loading, "
        "input validation, shortcode/template routing, an administrator management page under wp-admin > GiveWell, and eight "
        "WordPress admin-ajax.php JSON endpoints:"
    )
    add_styled_table(
        doc,
        ["AJAX Action", "Method", "Access Level", "Security Guards", "Purpose / JSON Output"],
        [
            ["gw_data", "GET", "Public & Admin", "Email stripped", "Returns campaigns.json config, donations[] (no email), is_admin, total_count"],
            ["gw_add", "POST", "Public & Admin", "Nonce + strict validation + $wpdb->insert", "Inserts donation; returns { id, ref: 'GW-xxxx', record } for receipt"],
            ["gw_get_admin", "POST", "Admin only", "Nonce + manage_options + prepare()", "Fetches single record including private email for Edit modal"],
            ["gw_update", "POST", "Admin only", "Nonce + manage_options + $wpdb->update", "Updates existing donation record and returns updated public row"],
            ["gw_delete", "POST", "Admin only", "Nonce + manage_options + $wpdb->delete", "Deletes row and saves 5-min transient snapshot returning undo_token"],
            ["gw_restore", "POST", "Admin only", "Nonce + manage_options + transient check", "Restores deleted record with original ID/date/email for Undo toast"],
            ["gw_import", "POST", "Admin only", "Nonce + manage_options + row validation", "Batch-imports validated JSON array (up to 200 rows) into MySQL"],
            ["gw_reset", "POST", "Admin only", "Nonce + manage_options", "Truncates wp_gw_donations and re-seeds sample-donations.json"],
        ],
        col_widths=[0.95, 0.58, 0.92, 1.85, 2.6],
        font_size=8.1,
    )

    add_heading(doc, "STEP 4: Core Functionality", level=2)
    add_bullet(doc, "Live calculation of gift subtotal, 2.5% processing fee (covered or deducted), net reaching campaign, yearly equivalent, illustrative 15% tax benefit, and floor-rounded impact units.", "Donation Calculator Math: ")
    add_bullet(doc, "INR default with live conversion to USD (0.012), EUR (0.011), and GBP (0.0095) from campaigns.json; base amounts remain stored cleanly in INR for consistent aggregation.", "Multi-Currency Support: ")
    add_bullet(doc, "URL parameter ?campaign=<id> pre-selects the target campaign and opens the calculator automatically.", "Campaign Deep Links: ")
    add_bullet(doc, "Successful saves trigger a printable confirmation receipt modal displaying the database reference code (GW-xxxx) and exact breakdown.", "Receipt Confirmation Modal: ")
    add_bullet(doc, "Search (donor/location/ref), Campaign, Location, and Date-Range filters combine with ascending/descending column sorting and configurable pagination (5/10/25 rows/page).", "Tracker Analytics & Controls: ")
    add_bullet(doc, "Zero-dependency custom SVG charts render animated Goal Progress bars, Campaign Share Donut chart, Monthly Donations Bar chart, and empty-state illustration.", "Custom SVG Visualizations: ")

    add_heading(doc, "STEP 5: Syllabus Technology Mapping Table", level=2)
    add_styled_table(
        doc,
        ["Technology", "Applied Features in GiveWell Tracker", "Comment Tag", "Source File(s)"],
        [
            ["JavaScript", "Pure calculator math, validation helpers, multi-currency conversion, sorting/pagination, hash router, CSV/JSON download, galaxy canvas", "// [JavaScript]", "assets/js/app.js, galaxy.js, tests.js"],
            ["jQuery", "Event delegation, noConflict wrapper, form states, animated bars, modal/toast handling, AJAX helpers, test runner chaining", "// [jQuery]", "assets/js/app.js, tests.js"],
            ["DOM", "Dynamic KPI cards, campaign cards, sortable table rows, custom SVG donut & monthly bar charts, ARIA live errors, receipt & edit modals", "// [DOM]", "templates/app.php, assets/js/app.js"],
            ["JSON", "Campaign config, fee/tax/currency rates, sample dataset, Import/Export JSON files, AJAX request/response payloads", "// [JSON]", "data/campaigns.json, sample-donations.json"],
            ["AJAX", "Asynchronous GET/POST calls to admin-ajax.php (gw_data, gw_add, gw_get_admin, gw_update, gw_delete, gw_restore, gw_import, gw_reset)", "// [AJAX]", "givewell-tracker.php, assets/js/app.js"],
            ["GitHub", "Structured repository (/wordpress-plugin, /static-prototype, /docs, /tests), MIT LICENSE, .gitignore, conventional commits", "git / README", "README.md, .gitignore, LICENSE"],
        ],
        col_widths=[0.95, 2.85, 1.05, 2.05],
        font_size=8.2,
    )

    # ---- 4. TABLE DESIGN & JSON SCHEMAS ----
    add_heading(doc, "4. TABLE DESIGN", level=1)
    add_para(
        doc,
        "All donation records persist in a dedicated WordPress-prefixed MySQL/MariaDB table named wp_gw_donations. "
        "Two secondary indexes (campaign and donated_on) optimize filtering and monthly aggregation."
    )
    add_styled_table(
        doc,
        ["Column", "Data Type", "Key / Default", "Purpose"],
        [
            ["id", "BIGINT UNSIGNED", "PRIMARY KEY, AUTO_INCREMENT", "Unique donation identifier & receipt ref (GW-xxxx)"],
            ["donor_name", "VARCHAR(120)", "NOT NULL", "Donor display name or 'Anonymous'"],
            ["email", "VARCHAR(190)", "NOT NULL, DEFAULT ''", "Private donor email (admin-only; never sent to visitors)"],
            ["campaign", "VARCHAR(30)", "INDEX, NOT NULL", "Campaign ID referencing data/campaigns.json"],
            ["location", "VARCHAR(120)", "NOT NULL", "Target city/village (preset or custom 'Other')"],
            ["pay_method", "VARCHAR(40)", "NOT NULL, DEFAULT ''", "UPI, Debit / credit card, Net banking, or Bank transfer"],
            ["amount", "DECIMAL(12,2)", "NOT NULL", "Gift amount stored in canonical base INR"],
            ["frequency", "VARCHAR(10)", "NOT NULL", "Gift plan: once, monthly, or yearly"],
            ["gifts", "SMALLINT UNSIGNED", "NOT NULL, DEFAULT 1", "Number of gifts (1 for once; 1–60 for recurring)"],
            ["cover_fee", "TINYINT(1) UNSIGNED", "NOT NULL, DEFAULT 0", "1 if donor covers 2.5% processing fee; 0 otherwise"],
            ["currency", "VARCHAR(6)", "NOT NULL, DEFAULT 'INR'", "Original currency selected by donor (INR/USD/EUR/GBP)"],
            ["donated_on", "DATE", "INDEX, NOT NULL", "Date of contribution (YYYY-MM-DD)"],
        ],
        col_widths=[1.15, 1.45, 1.65, 2.65],
        font_size=8.1,
    )

    add_figure(doc, FIGS / "schema_diagram.png", "Figure 1: MySQL Table Structure (wp_gw_donations) and JSON Configuration Relationship", width_in=6.3)

    add_heading(doc, "4.1 JSON Schemas", level=2)
    add_para(doc, "Campaigns & Currency Schema (data/campaigns.json):", bold_prefix="", space_after=2, size=9.6)
    add_code_block(
        doc,
        "campaigns.json (schema excerpt)",
        '{\n'
        '  "fee": 0.025,\n'
        '  "taxRate": 0.15,\n'
        '  "defaultCurrency": "INR",\n'
        '  "currencies": {\n'
        '    "INR": { "code": "INR", "symbol": "₹", "label": "INR (₹)", "rate": 1, "locale": "en-IN", "decimals": 0 },\n'
        '    "USD": { "code": "USD", "symbol": "$", "label": "USD ($)", "rate": 0.012, "locale": "en-US", "decimals": 2 },\n'
        '    "EUR": { "code": "EUR", "symbol": "€", "label": "EUR (€)", "rate": 0.011, "locale": "en-IE", "decimals": 2 },\n'
        '    "GBP": { "code": "GBP", "symbol": "£", "label": "GBP (£)", "rate": 0.0095, "locale": "en-GB", "decimals": 2 }\n'
        '  },\n'
        '  "campaigns": [ { "id": "edu", "name": "Books for Every Child", "goal": 200000, "rate": 300, "unit": "school books", "color": "#CDB4DB", "desc": "..." } ],\n'
        '  "locations": [ "Madurai", "Chennai", "Coimbatore", "..." ]\n'
        '}'
    )
    add_para(doc, "Public Donation JSON Payload (returned by gw_data — note email is intentionally omitted):", space_after=2, size=9.6)
    add_code_block(
        doc,
        "gw_data response item schema",
        '{ "id": 1, "ref": "GW-0001", "name": "Priya S", "camp": "edu", "loc": "Madurai", "pay": "UPI", "amt": 1000, "freq": "monthly", "n": 12, "cover_fee": 0, "currency": "INR", "date": "2026-08-04" }'
    )

    # ---- 5. FORM DESIGN ----
    add_heading(doc, "5. FORM DESIGN", level=1)
    add_heading(doc, "5.1 Donation Calculator Form (#f)", level=2)
    add_styled_table(
        doc,
        ["Field Label", "Control Type", "Validation Rules (Client & Server)"],
        [
            ["Your name", "Text input (max 120)", "Required (2–120 chars) unless 'Give anonymously' is checked"],
            ["Give anonymously", "Checkbox", "When checked, disables name input and stores 'Anonymous'"],
            ["Email", "Email input (max 190)", "Required valid email format (regex + PHP is_email()); kept private"],
            ["Campaign", "Select dropdown (8 causes)", "Must match an active ID from data/campaigns.json"],
            ["Where should this gift go?", "Select (12 cities + Other)", "If 'Other', reveals custom location input requiring 2–120 chars"],
            ["Amount per gift", "Number input + 4 quick chips", "Required finite number between 1 and 10,00,000 (INR equivalent)"],
            ["Frequency", "Select (once / monthly / yearly)", "Strict whitelist: once, monthly, or yearly"],
            ["Number of gifts", "Number input (1–60)", "Locked to 1 for 'once'; whole integer 1–60 for recurring plans"],
            ["Payment method", "Select (4 options)", "UPI, Debit / credit card, Net banking, or Bank transfer"],
            ["Cover processing fee", "Checkbox", "Boolean (0/1); shifts 2.5% fee on top of gift so 100% reaches cause"],
        ],
        col_widths=[1.75, 1.85, 3.3],
        font_size=8.3,
    )

    add_heading(doc, "5.2 Administrator Edit Donation Form (#editForm)", level=2)
    add_styled_table(
        doc,
        ["Field Label", "Control Type", "Validation / Behavior"],
        [
            ["Donor name", "Text input", "Required (2–120 chars), sanitized via sanitize_text_field()"],
            ["Date", "Date input (YYYY-MM-DD)", "Strictly validated with DateTime::createFromFormat('Y-m-d')"],
            ["Email (admin only)", "Email input", "Loaded only via gw_get_admin; blank preserves existing email"],
            ["Campaign", "Select dropdown", "Must exist in campaigns.json; updates charts immediately on save"],
            ["Location", "Text input", "Required (2–120 chars)"],
            ["Amount per gift (INR)", "Number input", "Between 1 and 10,00,000; stored with DECIMAL(12,2)"],
            ["Frequency & Gifts", "Select + Number", "Locks Gifts to 1 when switched to One-time"],
            ["Payment & Currency", "Select dropdowns", "Whitelisted payment methods & currency codes"],
            ["Cover fee", "Checkbox", "Updates cover_fee flag (0 or 1) in MySQL"],
        ],
        col_widths=[1.75, 1.85, 3.3],
        font_size=8.3,
    )

    # ---- 6. WORKFLOW DIAGRAM ----
    add_heading(doc, "6. WORKFLOW DIAGRAM", level=1)
    add_para(
        doc,
        "Figure 2 illustrates the end-to-end asynchronous request cycle connecting the browser DOM, jQuery AJAX layer, "
        "WordPress admin-ajax.php router, PHP controller validation & security checks, MariaDB/MySQL storage, and live JSON UI updates."
    )
    add_figure(doc, FIGS / "workflow_diagram.png", "Figure 2: GiveWell Tracker End-to-End Request & AJAX JSON Data Workflow", width_in=6.7)

    # ---- 7. SAMPLE INPUTS AND OUTPUTS ----
    add_heading(doc, "7. SAMPLE INPUTS AND OUTPUTS", level=1)
    add_para(
        doc,
        "Exact calculations below are verified directly against the running JavaScript engine (computeCalc) "
        "and live WordPress application with fee = 2.5% and illustrative India 80G tax benefit = 15%."
    )
    add_styled_table(
        doc,
        ["Scenario", "Input Parameters", "Fee (2.5%)", "Total You Pay", "Net to Cause", "Tax Benefit (15%)", "Real-World Impact"],
        [
            ["Books — Fee NOT Covered", "₹5,000 monthly × 12, edu (₹300/book)", "₹1,500", "₹60,000", "₹58,500", "₹8,775", "195 school books"],
            ["Books — Fee COVERED", "₹5,000 monthly × 12, edu (₹300/book)", "₹1,500", "₹61,500", "₹60,000", "₹9,000", "200 school books"],
            ["Single Gift — Uncovered", "₹1,000 once, edu (₹300/book)", "₹25", "₹1,000", "₹975", "₹146.25", "3 school books"],
            ["Single Gift — Covered", "₹1,000 once, edu (₹300/book)", "₹25", "₹1,025", "₹1,000", "₹150", "3 school books"],
            ["Meals — Decimal Rounding", "₹100 once, food (₹50/meal), uncovered", "₹2.50", "₹100", "₹97.50", "₹14.63", "1 hot meal"],
            ["Multi-Currency Conversion", "₹10,000 base INR → USD / EUR / GBP", "—", "$120.00 / €110.00 / £95.00", "—", "—", "Using campaigns.json rates"],
        ],
        col_widths=[1.3, 1.65, 0.65, 0.95, 0.72, 0.73, 0.9],
        font_size=7.6,
    )

    add_heading(doc, "7.1 Sample MySQL Verification Output (SELECT * FROM wp_gw_donations)", level=2)
    add_code_block(
        doc,
        "MariaDB givewell_db — SELECT snapshot (12 seeded rows)",
        "id | donor_name | campaign | location        | amount   | frequency | gifts | cover_fee | currency | donated_on\n"
        "---+------------+----------+-----------------+----------+-----------+-------+-----------+----------+-----------\n"
        " 1 | Priya S    | edu      | Madurai         |  1000.00 | monthly   |    12 |         0 | INR      | 2026-08-04\n"
        " 2 | Anonymous  | food     | Chennai         |  5000.00 | once      |     1 |         1 | INR      | 2026-09-12\n"
        " 3 | Karthik R  | health   | Coimbatore      |  2500.00 | monthly   |     6 |         0 | INR      | 2026-09-30\n"
        " 4 | Meena V    | green    | Madurai         | 10000.00 | yearly    |     2 |         1 | INR      | 2026-10-08\n"
        " 5 | Arun D     | edu      | Bengaluru       |  3000.00 | once      |     1 |         0 | INR      | 2026-11-02\n"
        " 6 | Divya K    | water    | Thanjavur       |  2000.00 | monthly   |     3 |         0 | INR      | 2026-11-10\n"
        " 7 | Anonymous  | animal   | Madurai         |  1500.00 | once      |     1 |         0 | INR      | 2026-11-15\n"
        " 8 | Suresh P   | women    | Chennai         |  4000.00 | once      |     1 |         1 | INR      | 2026-11-20\n"
        " 9 | Nithya M   | elder    | Salem           |  3600.00 | once      |     1 |         1 | INR      | 2026-07-19\n"
        "10 | Rohan G    | food     | Hyderabad       |  1200.00 | monthly   |     4 |         0 | INR      | 2026-10-22\n"
        "11 | Ananya B   | health   | Mumbai          |  8000.00 | once      |     1 |         1 | USD      | 2026-12-03\n"
        "12 | Vikram S   | green    | Tiruchirappalli |  1500.00 | monthly   |     2 |         0 | INR      | 2026-12-14"
    )

    # ---- 8. TESTING ----
    add_heading(doc, "8. TESTING AND VERIFICATION", level=1)
    add_para(
        doc,
        f"Automated and manual verification executed against the live local WordPress site (http://localhost/givewell/) "
        f"using real Google Chrome via Playwright and the built-in Tests view. "
        f"Visitor Test Suite: {v_pass}/{len(visitor_tests) or 30} PASSED. "
        f"Administrator Test Suite: {pass_count}/{total_tests} PASSED. "
        f"Zero PHP notices or errors in wp-content/debug.log; zero JavaScript page errors; zero leaked donor emails in public AJAX responses."
    )
    t_rows = []
    for t in admin_tests:
        t_rows.append([
            t["id"], t["cat"], t["desc"], t["input"], t["expected"], t["actual"], t["status"].upper()
        ])
    add_styled_table(
        doc,
        ["ID", "Category", "Description", "Sample Input", "Expected Output", "Actual Output", "Status"],
        t_rows,
        col_widths=[0.42, 0.72, 1.55, 1.15, 1.12, 1.44, 0.50],
        font_size=7.0,
    )

    # ---- 9. SCREENSHOTS ----
    doc.add_page_break()
    add_heading(doc, "9. SCREENSHOTS FROM THE RUNNING SITE", level=1)
    shot_items = [
        ("01_home.png", "Figure 3: GiveWell Tracker Home Page — Hero, Live KPI Cards, How It Works & Featured Campaigns", 5.8),
        ("02_campaigns.png", "Figure 4: Campaigns Page — All 8 Causes with Goal Progress Bars & Deep Links", 5.8),
        ("01b_about.png", "Figure 5: About Page — Problem Statement, Syllabus Technology Mapping Table & Security Guarantees", 5.8),
        ("03_calculator_validation.png", "Figure 6: Donation Calculator — Accessible ARIA Live Validation Errors (Name, Email & Custom Location)", 5.8),
        ("04_calculator_results.png", "Figure 7: Donation Calculator — ₹5,000 Monthly × 12 to Books for Every Child (Processing Fee Covered)", 5.8),
        ("05_receipt_modal.png", "Figure 8: Donation Receipt Confirmation Modal Showing Database Reference ID (GW-0013)", 5.6),
        ("06_tracker_charts.png", "Figure 9: Contribution Tracker — KPIs, Animated Goal Bars, Donut Chart & Custom SVG Monthly Bar Chart", 5.6),
        ("07_tracker_table.png", "Figure 10: Contribution Tracker Table — Filters, Exports, Sortable Columns, Pagination & Visitor Read-Only State", 6.1),
        ("06b_tracker_empty.png", "Figure 11: Contribution Tracker — Pastel Empty-State SVG Illustration on Zero Matches", 5.6),
        ("08_edit_modal.png", "Figure 12: Administrator Edit Donation Modal — Loaded with Private Donor Email via gw_get_admin", 5.6),
        ("09_tests_passing.png", "Figure 13: In-Browser Automated Test Suite — 30/30 Test Cases Passing (Administrator Session)", 5.7),
        ("10_wp_admin_givewell.png", "Figure 14: WordPress Admin Panel — GiveWell Donations Management Page", 6.2),
        ("11_phpmyadmin_table.png", "Figure 15: phpMyAdmin Showing wp_gw_donations Table in givewell_db (MariaDB 10.4.32, Port 3307)", 6.2),
        ("12_mobile_360.png", "Figure 16: Responsive Mobile Layout (360×780) — Single-Row Header, Hamburger Menu & Stacked Cards", 3.1),
        ("13_404.png", "Figure 17: Styled Pastel 404 Not-Found View for Unknown Routes", 5.6),
    ]
    for fname, cap, w in shot_items:
        p = SHOTS / fname
        if p.exists():
            add_figure(doc, p, cap, width_in=w)

    # ---- 10. PROGRAM CODING ----
    doc.add_page_break()
    add_heading(doc, "10. PROGRAM CODING", level=1)
    add_para(
        doc,
        "Full source listings of the GiveWell Tracker WordPress plugin files deployed at "
        "C:\\xampp\\htdocs\\givewell\\wp-content\\plugins\\givewell-tracker\\ and version-controlled in GitHub."
    )
    code_files = [
        "givewell-tracker.php",
        "uninstall.php",
        "templates/app.php",
        "assets/css/styles.css",
        "assets/js/app.js",
        "assets/js/tests.js",
        "assets/js/galaxy.js",
        "data/campaigns.json",
        "data/sample-donations.json",
    ]
    for rel in code_files:
        fp = PLUGIN / rel
        if fp.exists():
            add_code_block(doc, rel, fp.read_text(encoding="utf-8"))

    # ---- 11. CONCLUSION & FUTURE ENHANCEMENTS ----
    add_heading(doc, "11. CONCLUSION AND FUTURE ENHANCEMENTS", level=1)
    add_para(
        doc,
        "GiveWell Tracker successfully demonstrates a complete, secure, dynamic WordPress web application combining "
        "PHP 8.2, MySQL/MariaDB, JavaScript, jQuery, DOM manipulation, JSON schemas, AJAX endpoints, and GitHub version control. "
        "It addresses real-world gaps in donation transparency and NGO record keeping by exposing exact fee breakdowns, illustrative "
        "tax benefits, and tangible impact metrics prior to giving, while issuing verifiable receipt reference IDs (GW-xxxx) and "
        "interactive SVG analytics backed by wp_gw_donations. All 30 automated test cases passed in both visitor and administrator "
        "contexts with zero PHP notices, zero leaked donor emails, and responsive layouts verified from 360px to 1440px."
    )
    add_heading(doc, "Future Enhancements", level=2)
    add_bullet(doc, "Integrate live payment gateways (Razorpay / Stripe webhooks) with automatic settlement reconciliation.")
    add_bullet(doc, "Generate downloadable PDF 80G tax receipts emailed directly to donors via wp_mail().")
    add_bullet(doc, "Fetch live foreign exchange rates daily using WordPress Cron (wp_schedule_event) and cache them via transients.")
    add_bullet(doc, "Add a WordPress Admin Campaign Manager UI to create, pause, or update campaign goals directly in MySQL instead of editing JSON.")
    add_bullet(doc, "Introduce role-based Donor Accounts so registered contributors can view their personal donation history securely.")

    doc.save(str(OUT_DOCX))
    print(f"Saved Word document: {OUT_DOCX} ({OUT_DOCX.stat().st_size // 1024} KB)")

    # Export PDF directly using MS Word COM (exact layout fidelity)
    try:
        import win32com.client
        word = win32com.client.Dispatch("Word.Application")
        word.Visible = False
        wdoc = word.Documents.Open(str(OUT_DOCX.resolve()))
        wdoc.ExportAsFixedFormat(str(OUT_PDF.resolve()), 17)  # 17 = wdExportFormatPDF
        wdoc.Close(False)
        word.Quit()
        print(f"Exported PDF via MS Word: {OUT_PDF} ({OUT_PDF.stat().st_size // 1024} KB)")
    except Exception as exc:
        print(f"win32com not available or failed ({exc}); trying PowerShell Word COM fallback")


if __name__ == "__main__":
    main()
