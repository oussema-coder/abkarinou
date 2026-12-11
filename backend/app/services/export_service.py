import html
import logging
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import List, Optional, Tuple

import arabic_reshaper
import pymupdf
from bidi.algorithm import get_display
from docx import Document as DocxDocument
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Inches, Mm, Pt, RGBColor
from PIL import Image, ImageDraw, ImageFont

from app.core.config import settings

logger = logging.getLogger(__name__)

CHROME_CANDIDATES = [
    Path("C:/Program Files/Google/Chrome/Application/chrome.exe"),
    Path("C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"),
    Path("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"),
    Path("C:/Program Files/Microsoft/Edge/Application/msedge.exe"),
    Path("/usr/bin/google-chrome"),
    Path("/usr/bin/chromium"),
    Path("/usr/bin/chromium-browser"),
]


def _clean_text(text: str) -> str:
    if not text:
        return ""
    text = text.replace("$\\leftarrow$", "←").replace("\\leftarrow", "←")
    text = text.replace("$\\rightarrow$", "→").replace("\\rightarrow", "→")
    text = text.replace("$\\times$", "×").replace("\\times", "×")
    text = text.replace("$\\div$", "÷").replace("\\div", "÷")
    text = re.sub(r"<[^>]+>", "", text)
    # Strip bold/italic/heading markdown markers cleanly
    text = re.sub(r"\*{2,}(.*?)\*{2,}", r"\1", text)
    text = re.sub(r"\*(.*?)\*", r"\1", text)
    text = re.sub(r"_{2,}(.*?)_{2,}", r"\1", text)
    text = re.sub(r"`(.*?)`", r"\1", text)
    text = re.sub(r"\$([^$]{1,20})\$", r"\1", text)
    # Remove any leftover stray runs of * (e.g. **, ***, *****) or leading #
    text = re.sub(r"\*{2,}", "", text)
    text = re.sub(r"(?<!\w)\*(?!\w)", "", text)
    text = re.sub(r"^#{1,6}\s*", "", text)
    return text.strip()


def _try_parse_chart_lines(lines: List[str], is_chart_tag: bool) -> Optional[dict]:
    title = ""
    items: List[Tuple[str, float]] = []
    if is_chart_tag:
        for ln in lines:
            s = _clean_text(ln)
            if not s or ":" not in s:
                continue
            k, v = s.split(":", 1)
            k = k.strip()
            v = v.strip().replace("%", "")
            if k.lower() == "title":
                title = v
            else:
                try:
                    items.append((k, float(v)))
                except ValueError:
                    continue
        if items:
            return {"title": title or "التمثيل البياني للنتائج", "items": items}
    return None


def _parse_markdown_blocks(content: str) -> List[dict]:
    lines = content.splitlines()
    blocks: List[dict] = []
    i = 0
    while i < len(lines):
        line = lines[i].rstrip()
        stripped = line.strip()
        if not stripped:
            i += 1
            continue

        if stripped.startswith("```"):
            lang_tag = stripped[3:].strip().lower()
            i += 1
            block_lines: List[str] = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                block_lines.append(lines[i])
                i += 1
            i += 1

            chart_data = _try_parse_chart_lines(block_lines, is_chart_tag=(lang_tag == "chart"))
            if chart_data:
                blocks.append({"type": "chart", **chart_data})
            else:
                text_block = _clean_text("\n".join(block_lines))
                if text_block:
                    blocks.append({"type": "p", "text": text_block})
            continue

        if re.match(r"^[-*_]{3,}$", stripped):
            blocks.append({"type": "hr"})
            i += 1
            continue

        if stripped.startswith("|") and "|" in stripped[1:]:
            raw_rows: List[List[str]] = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                row_str = lines[i].strip().strip("|")
                if not re.match(r"^[\s\-:|]+$", row_str):
                    cells = [_clean_text(c) for c in row_str.split("|")]
                    raw_rows.append(cells)
                i += 1
            if raw_rows:
                max_cols = max(len(r) for r in raw_rows)
                norm_rows = [r + [""] * (max_cols - len(r)) for r in raw_rows]
                blocks.append({"type": "table", "rows": norm_rows})
            continue

        heading_match = re.match(r"^(#{1,6})\s+(.+)$", stripped)
        if heading_match:
            level = len(heading_match.group(1))
            htext = _clean_text(heading_match.group(2))
            if htext:
                if level == 1:
                    blocks.append({"type": "h1", "text": htext})
                elif level == 2:
                    blocks.append({"type": "h2", "text": htext})
                else:
                    blocks.append({"type": "h3", "text": htext})
        elif stripped.startswith(("- ", "* ", "• ")):
            cleaned_b = _clean_text(stripped[2:]).lstrip("• ").strip()
            if cleaned_b:
                blocks.append({"type": "bullet", "text": cleaned_b})
        else:
            cleaned_p = _clean_text(stripped)
            if cleaned_p:
                blocks.append({"type": "p", "text": cleaned_p})
        i += 1

    return blocks


def _has_arabic(text: str) -> bool:
    return bool(re.search(r"[\u0600-\u06FF]", text))


def _shape_pil_text(text: str) -> str:
    if _has_arabic(text):
        return get_display(arabic_reshaper.reshape(text))
    return text


def _render_chart_png(title: str, items: List[Tuple[str, float]]) -> Path:
    width, height = 1200, 500
    img = Image.new("RGB", (width, height), "#FFFFFF")
    draw = ImageDraw.Draw(img)

    font_path = Path("C:/Windows/Fonts/tahoma.ttf")
    if not font_path.exists():
        font_path = Path("C:/Windows/Fonts/arial.ttf")

    try:
        font_title = ImageFont.truetype(str(font_path), 28)
        font_label = ImageFont.truetype(str(font_path), 20)
        font_val = ImageFont.truetype(str(font_path), 22)
    except Exception:
        font_title = ImageFont.load_default()
        font_label = ImageFont.load_default()
        font_val = ImageFont.load_default()

    draw.rounded_rectangle([8, 8, width - 8, height - 8], radius=18, fill="#F8FAFC", outline="#CBD5E1", width=2)
    draw.text((width // 2, 36), _shape_pil_text(title), fill="#1E3A8A", font=font_title, anchor="mm")

    left, right, top, bottom = 110, width - 70, 82, height - 88
    draw.line([(left, top), (left, bottom), (right, bottom)], fill="#64748B", width=2)

    for pct in (0, 20, 40, 60, 80, 100):
        y = bottom - int((pct / 100.0) * (bottom - top))
        draw.line([(left, y), (right, y)], fill="#E2E8F0", width=1)
        draw.text((left - 14, y), f"{pct}%", fill="#475569", font=font_label, anchor="rm")

    palette = ["#2563EB", "#10B981", "#EF4444", "#F59E0B", "#6366F1"]
    n = max(1, len(items))
    slot_w = (right - left) / n
    bar_w = min(130, int(slot_w * 0.46))

    for idx, (label, val) in enumerate(items):
        clamped = max(0.0, min(100.0, val))
        cx = int(left + slot_w * (idx + 0.5))
        bar_h = int((clamped / 100.0) * (bottom - top))
        y0 = bottom - bar_h
        color = palette[idx % len(palette)]

        draw.rounded_rectangle([cx - bar_w // 2, y0, cx + bar_w // 2, bottom], radius=10, fill=color)
        draw.text((cx, y0 - 16), f"{int(clamped) if clamped.is_integer() else clamped}%", fill="#0F172A", font=font_val, anchor="mm")
        draw.text((cx, bottom + 28), _shape_pil_text(label[:26]), fill="#1E293B", font=font_label, anchor="mm")

    out_path = settings.exports_path / f"chart_{abs(hash(title + str(items)))}.png"
    img.save(str(out_path), format="PNG")
    return out_path


# ---------------------------------------------------------------------------
# DOCX EXPORT (Clean Official School Paper — No Brand/Logo Inside Work Paper)
# ---------------------------------------------------------------------------

def _set_paragraph_rtl(paragraph, align_right: bool = True) -> None:
    pPr = paragraph._p.get_or_add_pPr()
    for old in pPr.findall(qn("w:bidi")):
        pPr.remove(old)
    bidi = OxmlElement("w:bidi")
    bidi.set(qn("w:val"), "1")
    pPr.append(bidi)
    if align_right:
        paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT


def _set_run_rtl(run) -> None:
    rPr = run._r.get_or_add_rPr()
    for tag in ("w:rFonts", "w:rtl", "w:lang"):
        for old in rPr.findall(qn(tag)):
            rPr.remove(old)
    rFonts = OxmlElement("w:rFonts")
    rFonts.set(qn("w:ascii"), "Tahoma")
    rFonts.set(qn("w:hAnsi"), "Tahoma")
    rFonts.set(qn("w:cs"), "Tahoma")
    rPr.insert(0, rFonts)

    rtl = OxmlElement("w:rtl")
    rtl.set(qn("w:val"), "1")
    rPr.append(rtl)

    lang = OxmlElement("w:lang")
    lang.set(qn("w:bidi"), "ar-SA")
    rPr.append(lang)


def _set_section_rtl(section) -> None:
    sectPr = section._sectPr
    for old in sectPr.findall(qn("w:bidi")):
        sectPr.remove(old)
    bidi = OxmlElement("w:bidi")
    bidi.set(qn("w:val"), "1")
    sectPr.append(bidi)


def _configure_docx_rtl_defaults(docx: DocxDocument) -> None:
    normal = docx.styles["Normal"]
    normal.font.name = "Tahoma"
    pPr = normal.element.get_or_add_pPr()
    for old in pPr.findall(qn("w:bidi")):
        pPr.remove(old)
    bidi = OxmlElement("w:bidi")
    bidi.set(qn("w:val"), "1")
    pPr.append(bidi)

    rPr = normal.element.get_or_add_rPr()
    for tag in ("w:rFonts", "w:rtl", "w:lang"):
        for old in rPr.findall(qn(tag)):
            rPr.remove(old)
    rFonts = OxmlElement("w:rFonts")
    rFonts.set(qn("w:ascii"), "Tahoma")
    rFonts.set(qn("w:hAnsi"), "Tahoma")
    rFonts.set(qn("w:cs"), "Tahoma")
    rPr.insert(0, rFonts)
    rtl = OxmlElement("w:rtl")
    rtl.set(qn("w:val"), "1")
    rPr.append(rtl)
    lang = OxmlElement("w:lang")
    lang.set(qn("w:bidi"), "ar-SA")
    rPr.append(lang)


def _style_heading_paragraph(paragraph, bg_hex: str, border_hex: str, is_rtl: bool, is_sub: bool = False) -> None:
    pPr = paragraph._p.get_or_add_pPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="{bg_hex}"/>')
    pPr.append(shd)
    if is_sub:
        pBdr = parse_xml(
            f'<w:pBdr {nsdecls("w")}>'
            f'<w:bottom w:val="single" w:sz="8" w:space="4" w:color="{border_hex}"/>'
            f"</w:pBdr>"
        )
    else:
        side = "right" if is_rtl else "left"
        pBdr = parse_xml(
            f'<w:pBdr {nsdecls("w")}>'
            f'<w:{side} w:val="single" w:sz="24" w:space="8" w:color="{border_hex}"/>'
            f"</w:pBdr>"
        )
    pPr.append(pBdr)


def _set_cell_shading(cell, hex_color: str) -> None:
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def _set_cell_margins(cell, top=90, bottom=90, left=120, right=120) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for m, val in (("top", top), ("bottom", bottom), ("left", left), ("right", right)):
        node = OxmlElement(f"w:{m}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def _set_table_borders(table, color: str = "93C5FD", sz: str = "6") -> None:
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="10" w:space="0" w:color="{color}"/>'
        f'<w:bottom w:val="single" w:sz="10" w:space="0" w:color="{color}"/>'
        f'<w:left w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:right w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
        f'<w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
        f"</w:tblBorders>"
    )
    tblPr.append(borders)


def _add_page_border(section) -> None:
    sectPr = section._sectPr
    pgBorders = parse_xml(
        f'<w:pgBorders {nsdecls("w")} w:offsetFrom="page">'
        f'<w:top w:val="double" w:sz="8" w:space="24" w:color="93C5FD"/>'
        f'<w:left w:val="double" w:sz="8" w:space="24" w:color="93C5FD"/>'
        f'<w:bottom w:val="double" w:sz="8" w:space="24" w:color="93C5FD"/>'
        f'<w:right w:val="double" w:sz="8" w:space="24" w:color="93C5FD"/>'
        f"</w:pgBorders>"
    )
    sectPr.append(pgBorders)


def _add_page_number_field(run) -> None:
    fldChar1 = parse_xml(r'<w:fldChar %s w:fldCharType="begin"/>' % nsdecls("w"))
    instrText = parse_xml(r'<w:instrText %s xml:space="preserve"> PAGE </w:instrText>' % nsdecls("w"))
    fldChar2 = parse_xml(r'<w:fldChar %s w:fldCharType="separate"/>' % nsdecls("w"))
    fldChar3 = parse_xml(r'<w:fldChar %s w:fldCharType="end"/>' % nsdecls("w"))
    run._r.append(fldChar1)
    run._r.append(instrText)
    run._r.append(fldChar2)
    run._r.append(fldChar3)


def export_to_docx(
    doc_id: str,
    title: str,
    subject: str,
    grade: str,
    language: str,
    content: str,
    answer_key: Optional[str] = None,
) -> Path:
    is_rtl = (language == "ar") or _has_arabic(title) or _has_arabic(content)
    docx = DocxDocument()
    if is_rtl:
        _configure_docx_rtl_defaults(docx)

    section = docx.sections[0]
    section.page_width = Mm(210)
    section.page_height = Mm(297)
    section.top_margin = Inches(0.85)
    section.bottom_margin = Inches(0.8)
    section.left_margin = Inches(0.75)
    section.right_margin = Inches(0.75)
    _add_page_border(section)
    if is_rtl:
        _set_section_rtl(section)

    # Clean Running Header (Subject & Grade only)
    hdr = section.header
    hp = hdr.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT if is_rtl else WD_ALIGN_PARAGRAPH.LEFT
    if is_rtl:
        _set_paragraph_rtl(hp, align_right=True)
    hrun = hp.add_run(f"{subject}  |  {grade}")
    hrun.font.name = "Tahoma"
    hrun.font.size = Pt(9)
    hrun.font.color.rgb = RGBColor(0x25, 0x63, 0xEB)
    hrun.bold = True
    if is_rtl:
        _set_run_rtl(hrun)

    # Clean Running Footer (Page Number only)
    ftr = section.footer
    fp = ftr.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    if is_rtl:
        _set_paragraph_rtl(fp, align_right=False)
    fr_pg = fp.add_run()
    fr_pg.font.name = "Tahoma"
    fr_pg.font.size = Pt(9)
    fr_pg.font.color.rgb = RGBColor(0x64, 0x74, 0x8B)
    if is_rtl:
        _set_run_rtl(fr_pg)
    _add_page_number_field(fr_pg)

    # Styled Title Banner
    banner_tbl = docx.add_table(rows=1, cols=1)
    banner_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    if is_rtl:
        banner_tbl._tbl.tblPr.append(OxmlElement("w:bidiVisual"))
    banner_cell = banner_tbl.cell(0, 0)
    banner_cell.width = Inches(6.77)
    _set_cell_shading(banner_cell, "EFF6FF")
    _set_cell_margins(banner_cell, top=160, bottom=160, left=200, right=200)
    _set_table_borders(banner_tbl, color="2563EB", sz="12")

    bp = banner_cell.paragraphs[0]
    bp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    if is_rtl:
        _set_paragraph_rtl(bp, align_right=False)
    brun = bp.add_run(_clean_text(title))
    brun.font.name = "Tahoma"
    brun.font.size = Pt(16)
    brun.bold = True
    brun.font.color.rgb = RGBColor(0x1E, 0x3A, 0x8A)
    if is_rtl:
        _set_run_rtl(brun)

    bp2 = banner_cell.add_paragraph()
    bp2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    if is_rtl:
        _set_paragraph_rtl(bp2, align_right=False)
    brun2 = bp2.add_run(f"{subject}  •  {grade}")
    brun2.font.name = "Tahoma"
    brun2.font.size = Pt(10.5)
    brun2.bold = True
    brun2.font.color.rgb = RGBColor(0xEF, 0x44, 0x44)
    if is_rtl:
        _set_run_rtl(brun2)

    docx.add_paragraph().paragraph_format.space_after = Pt(4)

    last_heading = ""

    def _render_blocks(md_text: str):
        nonlocal last_heading
        for blk in _parse_markdown_blocks(md_text):
            btype = blk["type"]
            if btype == "hr":
                continue

            if btype == "chart":
                chart_png = _render_chart_png(blk["title"], blk["items"])
                cp = docx.add_paragraph()
                cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
                cp.add_run().add_picture(str(chart_png), width=Inches(6.1))
                continue

            if btype == "table":
                rows = blk["rows"]
                cols = max(len(r) for r in rows)
                table = docx.add_table(rows=len(rows), cols=cols)
                table.alignment = WD_TABLE_ALIGNMENT.CENTER
                table.autofit = False

                is_green_table = any(k in last_heading for k in ("أخطاء", "الأخطاء", "Erreur"))
                hdr_fill = "15803D" if is_green_table else "1E3A8A"
                border_col = "86EFAC" if is_green_table else "93C5FD"
                _set_table_borders(table, color=border_col)

                tblPr = table._tbl.tblPr
                tblPr.append(parse_xml(f'<w:tblLayout {nsdecls("w")} w:type="fixed"/>'))
                if is_rtl:
                    tblPr.append(OxmlElement("w:bidiVisual"))

                col_width = Inches(6.75 / max(1, cols))

                for r_idx, row_data in enumerate(rows):
                    row_obj = table.rows[r_idx]
                    trPr = row_obj._tr.get_or_add_trPr()
                    trPr.append(OxmlElement("w:cantSplit"))

                    is_summary_row = any(
                        kw in " ".join(row_data)
                        for kw in ("عدد الذين", "النسبة المئوية", "التملك الأدنى")
                    )

                    for c_idx in range(cols):
                        cell_text = row_data[c_idx] if c_idx < len(row_data) else ""
                        cell = table.cell(r_idx, c_idx)
                        cell.width = col_width
                        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
                        _set_cell_margins(cell, top=80, bottom=80, left=90, right=90)

                        if r_idx == 0:
                            _set_cell_shading(cell, hdr_fill)
                        elif is_summary_row:
                            _set_cell_shading(cell, "EFF6FF")
                        elif r_idx % 2 == 1:
                            _set_cell_shading(cell, "F8FAFC")

                        p = cell.paragraphs[0]
                        p.paragraph_format.space_before = Pt(1)
                        p.paragraph_format.space_after = Pt(1)
                        run = p.add_run(cell_text)
                        run.font.name = "Tahoma"
                        run.font.size = Pt(9.2 if cols >= 5 else 10)
                        if r_idx == 0:
                            run.bold = True
                            run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
                        elif is_summary_row:
                            run.bold = True
                            run.font.color.rgb = RGBColor(0x1E, 0x3A, 0x8A)
                        else:
                            run.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)

                        if is_rtl:
                            _set_paragraph_rtl(p, align_right=True)
                            _set_run_rtl(run)

                sp = docx.add_paragraph()
                sp.paragraph_format.space_after = Pt(4)
                continue

            txt = blk["text"]
            if btype == "h1" and txt.strip() == _clean_text(title).strip():
                continue

            p = docx.add_paragraph()
            p.paragraph_format.space_before = Pt(7 if btype in ("h1", "h2") else 3)
            p.paragraph_format.space_after = Pt(3)

            if btype in ("h1", "h2"):
                last_heading = txt
                is_green_h = "أخطاء" in txt or "الأخطاء" in txt
                run = p.add_run(txt)
                run.font.name = "Tahoma"
                run.font.size = Pt(12.5)
                run.bold = True
                run.font.color.rgb = RGBColor(0x15, 0x80, 0x3D) if is_green_h else RGBColor(0x1E, 0x3A, 0x8A)
                p.paragraph_format.keep_with_next = True
                _style_heading_paragraph(p, "F0FDF4" if is_green_h else "EFF6FF", "15803D" if is_green_h else "2563EB", is_rtl)
            elif btype == "h3":
                run = p.add_run(txt)
                run.font.name = "Tahoma"
                run.font.size = Pt(11)
                run.bold = True
                run.font.color.rgb = RGBColor(0xDC, 0x26, 0x26)
                p.paragraph_format.keep_with_next = True
                _style_heading_paragraph(p, "FEF2F2", "FECACA", is_rtl, is_sub=True)
            elif btype == "bullet":
                run = p.add_run(f"• {txt}")
                run.font.name = "Tahoma"
                run.font.size = Pt(10.5)
                run.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)
            else:
                run = p.add_run(txt)
                run.font.name = "Tahoma"
                run.font.size = Pt(10.5)
                run.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)

            if is_rtl:
                _set_paragraph_rtl(p, align_right=True)
                _set_run_rtl(run)

    _render_blocks(content)

    if answer_key:
        docx.add_page_break()
        ak_title = "الإصلاح النموذجي (ملحق خاص بالمعلم)" if is_rtl else ("Corrigé" if language == "fr" else "Answer Key")
        ak_p = docx.add_paragraph()
        ak_run = ak_p.add_run(ak_title)
        ak_run.font.name = "Tahoma"
        ak_run.font.size = Pt(14)
        ak_run.bold = True
        ak_run.font.color.rgb = RGBColor(0xB9, 0x1C, 0x1C)
        _style_heading_paragraph(ak_p, "FEF2F2", "EF4444", is_rtl)
        if is_rtl:
            _set_paragraph_rtl(ak_p, align_right=True)
            _set_run_rtl(ak_run)
        _render_blocks(answer_key)

    out_path = settings.exports_path / f"{doc_id}.docx"
    docx.save(str(out_path))
    return out_path


# ---------------------------------------------------------------------------
# PDF EXPORT (Chromium HTML5 -> PDF with Safe Inner Frame, No Brand/Logo)
# ---------------------------------------------------------------------------

def _find_chrome() -> Optional[Path]:
    for name in ("google-chrome", "chromium", "chromium-browser", "chrome", "msedge"):
        found = shutil.which(name)
        if found:
            return Path(found)
    for c in CHROME_CANDIDATES:
        if c.exists():
            return c
    return None


def _render_chart_svg(title: str, items: List[Tuple[str, float]]) -> str:
    w, h = 680, 255
    left, right, top, bottom = 55, w - 30, 44, h - 42
    palette = ["#2563EB", "#10B981", "#EF4444", "#F59E0B", "#6366F1"]

    grid_lines = []
    for pct in (0, 20, 40, 60, 80, 100):
        y = bottom - (pct / 100.0) * (bottom - top)
        grid_lines.append(
            f'<line x1="{left}" y1="{y:.1f}" x2="{right}" y2="{y:.1f}" stroke="#E2E8F0" stroke-width="1"/>'
            f'<text x="{left - 8}" y="{y + 4:.1f}" font-size="11" fill="#64748B" text-anchor="end">{pct}%</text>'
        )

    n = max(1, len(items))
    slot_w = (right - left) / n
    bar_w = min(72, slot_w * 0.45)
    bars = []
    for idx, (label, val) in enumerate(items):
        clamped = max(0.0, min(100.0, val))
        cx = left + slot_w * (idx + 0.5)
        bar_h = (clamped / 100.0) * (bottom - top)
        y0 = bottom - bar_h
        col = palette[idx % len(palette)]
        val_lbl = f"{int(clamped) if clamped.is_integer() else clamped}%"
        bars.append(
            f'<rect x="{cx - bar_w / 2:.1f}" y="{y0:.1f}" width="{bar_w:.1f}" height="{bar_h:.1f}" rx="6" fill="{col}"/>'
            f'<text x="{cx:.1f}" y="{y0 - 6:.1f}" font-size="12" font-weight="bold" fill="#0F172A" text-anchor="middle">{val_lbl}</text>'
            f'<text x="{cx:.1f}" y="{bottom + 20}" font-size="12" font-weight="600" fill="#1E293B" text-anchor="middle">{html.escape(label)}</text>'
        )

    return f"""
    <div class="chart-card">
      <div class="chart-title">{html.escape(title)}</div>
      <svg viewBox="0 0 {w} {h}" width="100%" height="225" xmlns="http://www.w3.org/2000/svg">
        {''.join(grid_lines)}
        <line x1="{left}" y1="{top}" x2="{left}" y2="{bottom}" stroke="#64748B" stroke-width="1.5"/>
        <line x1="{left}" y1="{bottom}" x2="{right}" y2="{bottom}" stroke="#64748B" stroke-width="1.5"/>
        {''.join(bars)}
      </svg>
    </div>
    """


def _subject_svg_motif(subject: str) -> str:
    s = subject.lower()
    if any(k in s for k in ("علوم", "إيقاظ", "science", "éveil", "ضوء")):
        return """
        <svg viewBox="0 0 120 120" width="96" height="96" fill="none" stroke="#2563EB" stroke-width="2">
          <circle cx="60" cy="48" r="22"/>
          <path d="M49 70h22M52 79h16M60 12v8M26 48h-8M102 48h-8M34 22l6 6M86 22l-6 6"/>
        </svg>
        """
    if any(k in s for k in ("رياضيات", "math")):
        return """
        <svg viewBox="0 0 120 120" width="96" height="96" fill="none" stroke="#2563EB" stroke-width="2">
          <polygon points="60,18 102,92 18,92"/>
          <circle cx="60" cy="64" r="16"/>
        </svg>
        """
    return """
    <svg viewBox="0 0 120 120" width="96" height="96" fill="none" stroke="#2563EB" stroke-width="2">
      <path d="M22 30h33a10 10 0 0 1 10 10v52a8 8 0 0 0-8-8H22z"/>
      <path d="M98 30H65a10 10 0 0 0-10 10v52a8 8 0 0 1 8-8h35z"/>
    </svg>
    """


def _corner_ornament_svg() -> str:
    return """
    <svg viewBox="0 0 60 60" width="46" height="46" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 56V14C4 8.5 8.5 4 14 4H56" stroke="#2563EB" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M12 46V18C12 14.7 14.7 12 18 12H46" stroke="#EF4444" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="4 4"/>
      <circle cx="12" cy="12" r="3" fill="#2563EB"/>
    </svg>
    """


def _blocks_to_html(blocks: List[dict], title: str) -> str:
    parts: List[str] = []
    last_heading = ""
    clean_title = _clean_text(title)

    for blk in blocks:
        btype = blk["type"]
        if btype == "hr":
            parts.append('<hr class="divider"/>')
        elif btype == "chart":
            parts.append(_render_chart_svg(blk["title"], blk["items"]))
        elif btype == "table":
            rows = blk["rows"]
            is_green = any(k in last_heading for k in ("أخطاء", "الأخطاء", "Erreur"))
            tbl_cls = "edu-table green-table" if is_green else "edu-table blue-table"
            trs = []
            for r_idx, row in enumerate(rows):
                tag = "th" if r_idx == 0 else "td"
                is_sum = any(kw in " ".join(row) for kw in ("عدد الذين", "النسبة المئوية", "التملك الأدنى"))
                row_cls = ' class="summary-row"' if (r_idx > 0 and is_sum) else ""
                tds = "".join(f"<{tag}>{html.escape(c)}</{tag}>" for c in row)
                trs.append(f"<tr{row_cls}>{tds}</tr>")
            parts.append(f'<table class="{tbl_cls}"><thead>{trs[0]}</thead><tbody>{"".join(trs[1:])}</tbody></table>')
        elif btype == "h1":
            if blk["text"].strip() != clean_title:
                last_heading = blk["text"]
                parts.append(f"<h2>{html.escape(blk['text'])}</h2>")
        elif btype == "h2":
            last_heading = blk["text"]
            cls = ' class="green-heading"' if any(k in blk["text"] for k in ("أخطاء", "الأخطاء", "Erreur")) else ""
            parts.append(f"<h2{cls}>{html.escape(blk['text'])}</h2>")
        elif btype == "h3":
            parts.append(f"<h3>{html.escape(blk['text'])}</h3>")
        elif btype == "bullet":
            parts.append(f'<div class="bullet-item">• {html.escape(blk["text"])}</div>')
        else:
            txt = blk["text"]
            if set(txt) <= {".", " ", "…"} and len(txt) >= 10:
                parts.append('<div class="writing-line"></div>')
            else:
                parts.append(f"<p>{html.escape(txt)}</p>")
    return "\n".join(parts)


def _blocks_to_story_html(blocks: List[dict], title: str, is_rtl: bool) -> str:
    """Simplified HTML for PyMuPDF Story (no linear-gradient or fixed positioning)."""
    parts: List[str] = []
    last_heading = ""
    clean_title = _clean_text(title)
    align = "right" if is_rtl else "left"

    for blk in blocks:
        btype = blk["type"]
        if btype == "hr":
            parts.append('<hr style="border:none;border-top:1px solid #CBD5E1;margin:10px 0;"/>')
        elif btype == "chart":
            chart_png = _render_chart_png(blk["title"], blk["items"])
            parts.append(
                f'<div style="text-align:center;margin:10px 0;">'
                f'<img src="{chart_png.name}" style="width:100%;max-width:500px;"/>'
                f'</div>'
            )
        elif btype == "table":
            rows = blk["rows"]
            is_green = any(k in last_heading for k in ("أخطاء", "الأخطاء", "Erreur"))
            th_bg = "#15803D" if is_green else "#1E3A8A"
            trs = []
            for r_idx, row in enumerate(rows):
                tag = "th" if r_idx == 0 else "td"
                bg = th_bg if r_idx == 0 else ("#F8FAFC" if r_idx % 2 == 1 else "#FFFFFF")
                fg = "#FFFFFF" if r_idx == 0 else "#0F172A"
                fw = "bold" if r_idx == 0 else "normal"
                tds = "".join(
                    f'<{tag} style="border:1px solid #CBD5E1;padding:5px 7px;background:{bg};color:{fg};font-weight:{fw};text-align:{align};">{html.escape(c)}</{tag}>'
                    for c in row
                )
                trs.append(f"<tr>{tds}</tr>")
            parts.append(
                f'<table style="width:100%;border-collapse:collapse;margin:8px 0 12px 0;font-size:10.5px;">'
                f'{"".join(trs)}</table>'
            )
        elif btype == "h1":
            if blk["text"].strip() != clean_title:
                last_heading = blk["text"]
                parts.append(
                    f'<h2 style="color:#1E3A8A;background:#EFF6FF;padding:6px 10px;border-radius:4px;font-size:13.5px;margin:12px 0 6px 0;text-align:{align};">{html.escape(blk["text"])}</h2>'
                )
        elif btype == "h2":
            last_heading = blk["text"]
            is_green = any(k in blk["text"] for k in ("أخطاء", "الأخطاء", "Erreur"))
            fg = "#15803D" if is_green else "#1E3A8A"
            bg = "#F0FDF4" if is_green else "#EFF6FF"
            parts.append(
                f'<h2 style="color:{fg};background:{bg};padding:6px 10px;font-size:13.5px;margin:12px 0 6px 0;text-align:{align};">{html.escape(blk["text"])}</h2>'
            )
        elif btype == "h3":
            parts.append(
                f'<h3 style="color:#DC2626;font-size:12px;border-bottom:1px solid #FECACA;padding-bottom:3px;margin:10px 0 4px 0;text-align:{align};">{html.escape(blk["text"])}</h3>'
            )
        elif btype == "bullet":
            parts.append(
                f'<p style="margin:3px 0;text-align:{align};">• {html.escape(blk["text"])}</p>'
            )
        else:
            txt = blk["text"]
            if set(txt) <= {".", " ", "…"} and len(txt) >= 10:
                parts.append('<p style="color:#94A3B8;margin:4px 0;">................................................................................</p>')
            else:
                parts.append(f'<p style="margin:4px 0 6px 0;text-align:{align};">{html.escape(txt)}</p>')
    return "\n".join(parts)


def _export_pdf_with_pymupdf(
    out_path: Path,
    title: str,
    subject: str,
    grade: str,
    language: str,
    content: str,
    answer_key: Optional[str],
    is_rtl: bool,
) -> Path:
    direction = "rtl" if is_rtl else "ltr"
    align = "right" if is_rtl else "left"
    main_html = _blocks_to_story_html(_parse_markdown_blocks(content), title, is_rtl)

    ak_html = ""
    if answer_key:
        ak_title = "الإصلاح النموذجي (ملحق خاص بالمعلم)" if is_rtl else ("Corrigé" if language == "fr" else "Answer Key")
        ak_body = _blocks_to_story_html(_parse_markdown_blocks(answer_key), ak_title, is_rtl)
        ak_html = (
            f'<div style="page-break-before:always;">'
            f'<div style="background:#FEF2F2;border:1.5px solid #EF4444;color:#B91C1C;font-size:14px;font-weight:bold;text-align:center;padding:8px;margin-bottom:12px;">'
            f'{html.escape(ak_title)}</div>{ak_body}</div>'
        )

    story_html = f"""<!DOCTYPE html>
<html lang="{language}" dir="{direction}">
<head><meta charset="utf-8"/></head>
<body style="font-family:sans-serif;color:#0F172A;font-size:11.5px;line-height:1.65;direction:{direction};text-align:{align};">
  <div style="background:#EFF6FF;border:1.5px solid #2563EB;padding:12px 16px;margin-bottom:14px;text-align:center;">
    <div style="font-size:10px;font-weight:bold;color:#DC2626;margin-bottom:4px;">{html.escape(subject)}  •  {html.escape(grade)}</div>
    <div style="font-size:16px;font-weight:bold;color:#1E3A8A;">{html.escape(_clean_text(title))}</div>
  </div>
  {main_html}
  {ak_html}
</body>
</html>"""

    arch = pymupdf.Archive(str(settings.exports_path))
    story = pymupdf.Story(html=story_html, archive=arch)
    mediabox = pymupdf.paper_rect("a4")
    where = mediabox + (38, 40, -38, -42)

    tmp_raw = out_path.with_suffix(".raw.pdf")
    writer = pymupdf.DocumentWriter(str(tmp_raw))
    more = True
    while more:
        dev = writer.begin_page(mediabox)
        more, _ = story.place(where)
        story.draw(dev, None)
        writer.end_page()
    writer.close()
    del writer
    del story

    # Add clean A4 border frame and page numbers
    doc = pymupdf.open(str(tmp_raw))
    blue_outer = (147 / 255, 197 / 255, 253 / 255)
    blue_inner = (219 / 255, 234 / 255, 254 / 255)
    slate = (100 / 255, 116 / 255, 139 / 255)
    for idx, page in enumerate(doc, start=1):
        r1 = mediabox + (18, 18, -18, -18)
        r2 = mediabox + (22, 22, -22, -22)
        page.draw_rect(r1, color=blue_outer, width=1.6)
        page.draw_rect(r2, color=blue_inner, width=0.8)
        page.insert_text(
            (mediabox.width / 2 - 6, mediabox.height - 25),
            f"{idx}",
            fontsize=9,
            color=slate,
        )
    doc.save(str(out_path))
    doc.close()
    try:
        tmp_raw.unlink(missing_ok=True)
    except OSError:
        pass
    return out_path


def export_to_pdf(
    doc_id: str,
    title: str,
    subject: str,
    grade: str,
    language: str,
    content: str,
    answer_key: Optional[str] = None,
) -> Path:
    chrome = _find_chrome()
    out_path = settings.exports_path / f"{doc_id}.pdf"
    is_rtl = (language == "ar") or _has_arabic(title) or _has_arabic(content)

    if not chrome:
        return _export_pdf_with_pymupdf(
            out_path, title, subject, grade, language, content, answer_key, is_rtl
        )

    direction = "rtl" if is_rtl else "ltr"
    motif_svg = _subject_svg_motif(subject)
    corner_svg = _corner_ornament_svg()
    main_html = _blocks_to_html(_parse_markdown_blocks(content), title)

    ak_html = ""
    if answer_key:
        ak_title = "الإصلاح النموذجي (ملحق خاص بالمعلم)" if is_rtl else ("Corrigé" if language == "fr" else "Answer Key")
        ak_body = _blocks_to_html(_parse_markdown_blocks(answer_key), ak_title)
        ak_html = f"""
        <div class="answer-key-section">
          <div class="ak-banner">{html.escape(ak_title)}</div>
          {ak_body}
        </div>
        """

    html_doc = f"""<!DOCTYPE html>
<html lang="{language}" dir="{direction}">
<head>
<meta charset="utf-8"/>
<style>
  @page {{
    size: A4;
    margin: 9mm 9mm 9mm 9mm;
  }}
  * {{
    box-sizing: border-box;
  }}
  body {{
    font-family: "Tahoma", "Segoe UI", "Arial", sans-serif;
    color: #0F172A;
    margin: 0;
    padding: 0;
    font-size: 12.5px;
    line-height: 1.68;
    background: #FFFFFF;
  }}

  /* Fixed Outer A4 Frame & Decorative Corners (Never overlapped by content) */
  .page-frame {{
    position: fixed;
    inset: 0;
    border: 2px solid #93C5FD;
    border-radius: 14px;
    pointer-events: none;
    z-index: 10;
  }}
  .page-frame-inner {{
    position: fixed;
    inset: 3px;
    border: 1px solid #DBEAFE;
    border-radius: 11px;
    pointer-events: none;
    z-index: 10;
  }}
  .corner-tl {{
    position: fixed;
    top: 6px;
    left: 6px;
    opacity: 0.45;
    pointer-events: none;
    z-index: 11;
  }}
  .corner-tr {{
    position: fixed;
    top: 6px;
    right: 6px;
    transform: scaleX(-1);
    opacity: 0.45;
    pointer-events: none;
    z-index: 11;
  }}
  .corner-bl {{
    position: fixed;
    bottom: 6px;
    left: 6px;
    transform: scaleY(-1);
    opacity: 0.45;
    pointer-events: none;
    z-index: 11;
  }}
  .corner-br {{
    position: fixed;
    bottom: 6px;
    right: 6px;
    transform: scale(-1, -1);
    opacity: 0.45;
    pointer-events: none;
    z-index: 11;
  }}
  .bg-watermark {{
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) scale(2.8);
    opacity: 0.045;
    pointer-events: none;
    z-index: 0;
  }}

  /* Layout table guarantees safe top/bottom/side margin inside the border on EVERY page */
  .page-layout-table {{
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }}
  .page-spacer-top {{
    height: 11mm;
  }}
  .page-spacer-bottom {{
    height: 11mm;
  }}
  .page-body-cell {{
    padding: 0 10mm;
    vertical-align: top;
    position: relative;
    z-index: 1;
  }}

  .doc-header {{
    background: linear-gradient(135deg, #EFF6FF 0%, #FFFFFF 60%, #FEF2F2 100%);
    border: 1.5px solid #2563EB;
    border-radius: 14px;
    padding: 14px 20px;
    margin-bottom: 16px;
    text-align: center;
  }}
  .doc-pills {{
    display: flex;
    justify-content: center;
    gap: 8px;
    margin-bottom: 6px;
  }}
  .pill-blue {{
    display: inline-block;
    background: #2563EB;
    color: #FFFFFF;
    font-size: 10.5px;
    font-weight: bold;
    padding: 2px 12px;
    border-radius: 999px;
  }}
  .pill-red {{
    display: inline-block;
    background: #FEE2E2;
    color: #DC2626;
    font-size: 10.5px;
    font-weight: bold;
    padding: 2px 12px;
    border-radius: 999px;
  }}
  .doc-title {{
    margin: 4px 0 0 0;
    font-size: 18px;
    font-weight: 800;
    color: #1E3A8A;
  }}

  h2 {{
    color: #1E3A8A;
    font-size: 14.5px;
    background: #EFF6FF;
    border-inline-start: 4px solid #2563EB;
    padding: 6px 12px;
    border-radius: 8px;
    margin: 14px 0 8px 0;
    page-break-after: avoid;
  }}
  h2.green-heading {{
    color: #15803D;
    background: #F0FDF4;
    border-inline-start-color: #16A34A;
  }}
  h3 {{
    color: #DC2626;
    font-size: 13px;
    border-bottom: 1.5px solid #FECACA;
    padding-bottom: 3px;
    margin: 12px 0 5px 0;
    page-break-after: avoid;
  }}
  p {{
    margin: 4px 0 6px 0;
  }}
  .bullet-item {{
    margin: 3px 0;
    padding-inline-start: 10px;
  }}
  .writing-line {{
    height: 18px;
    border-bottom: 1.5px dotted #94A3B8;
    margin: 4px 0 8px 0;
  }}
  .divider {{
    border: none;
    border-top: 1px dashed #CBD5E1;
    margin: 12px 0;
  }}

  .edu-table {{
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    margin: 8px 0 14px 0;
    font-size: 11px;
    background: #FFFFFF;
    word-wrap: break-word;
    overflow-wrap: break-word;
  }}
  .edu-table th, .edu-table td {{
    border: 1px solid #CBD5E1;
    padding: 6px 7px;
    text-align: start;
    vertical-align: middle;
  }}
  .edu-table tr {{
    break-inside: avoid;
  }}
  .blue-table th {{
    background: #1E3A8A;
    color: #FFFFFF;
    font-weight: bold;
  }}
  .green-table th {{
    background: #15803D;
    color: #FFFFFF;
    font-weight: bold;
  }}
  .edu-table tbody tr:nth-child(even) {{
    background: #F8FAFC;
  }}
  .edu-table tbody tr.summary-row td {{
    background: #EFF6FF;
    color: #1E3A8A;
    font-weight: bold;
  }}

  .chart-card {{
    border: 1px solid #CBD5E1;
    border-radius: 12px;
    background: #F8FAFC;
    padding: 10px 14px;
    margin: 10px 0 14px 0;
    break-inside: avoid;
  }}
  .chart-title {{
    text-align: center;
    font-weight: bold;
    color: #1E3A8A;
    font-size: 13px;
    margin-bottom: 4px;
  }}
  .answer-key-section {{
    page-break-before: always;
  }}
  .ak-banner {{
    background: #FEF2F2;
    border: 2px solid #EF4444;
    color: #B91C1C;
    font-size: 15.5px;
    font-weight: bold;
    text-align: center;
    padding: 8px 14px;
    border-radius: 12px;
    margin-bottom: 14px;
  }}
</style>
</head>
<body>
  <div class="page-frame"></div>
  <div class="page-frame-inner"></div>
  <div class="corner-tl">{corner_svg}</div>
  <div class="corner-tr">{corner_svg}</div>
  <div class="corner-bl">{corner_svg}</div>
  <div class="corner-br">{corner_svg}</div>
  <div class="bg-watermark">{motif_svg}</div>

  <table class="page-layout-table">
    <thead><tr><td class="page-spacer-top"></td></tr></thead>
    <tfoot><tr><td class="page-spacer-bottom"></td></tr></tfoot>
    <tbody>
      <tr>
        <td class="page-body-cell">
          <header class="doc-header">
            <div class="doc-pills">
              <span class="pill-blue">{html.escape(subject)}</span>
              <span class="pill-red">{html.escape(grade)}</span>
            </div>
            <div class="doc-title">{html.escape(_clean_text(title))}</div>
          </header>

          {main_html}
          {ak_html}
        </td>
      </tr>
    </tbody>
  </table>
</body>
</html>
"""

    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as tmp:
        tmp.write(html_doc)
        tmp_html = Path(tmp.name)

    try:
        subprocess.run(
            [
                str(chrome),
                "--headless=new",
                "--disable-gpu",
                "--no-sandbox",
                "--no-pdf-header-footer",
                f"--print-to-pdf={out_path}",
                tmp_html.as_uri(),
            ],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=45,
        )
    except Exception as exc:
        logger.warning("Chrome PDF export failed (%s); falling back to PyMuPDF", exc)
        return _export_pdf_with_pymupdf(
            out_path, title, subject, grade, language, content, answer_key, is_rtl
        )
    finally:
        try:
            tmp_html.unlink(missing_ok=True)
        except OSError:
            pass

    if not out_path.exists() or out_path.stat().st_size < 100:
        return _export_pdf_with_pymupdf(
            out_path, title, subject, grade, language, content, answer_key, is_rtl
        )

    return out_path
