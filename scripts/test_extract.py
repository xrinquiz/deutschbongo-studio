import glob
import os
import re
from concurrent.futures import ProcessPoolExecutor
import pymupdf

BASE_DIR = r"C:\Users\Arman\Downloads\New folder (3)"
FOLDERS = {
    "A1": "German A1 Visual_Vocabulary_50_Words pdf",
    "A2": "German A2 Visual_Vocabulary_50_Words pdf",
    "B1": "German B1 Visual_Vocabulary_50_Words pdf",
}

def clean_bn(s: str) -> str:
    s = re.sub(r"([\u09be-\u09cc\u09d7])\1+", r"\1", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s

def extract_block_text(block: dict) -> str:
    lines = block.get("lines", [])
    if not lines:
        return ""
    sorted_lines = sorted(lines, key=lambda l: (l["bbox"][1], l["bbox"][0]))
    clusters = []
    for l in sorted_lines:
        y = l["bbox"][1]
        if not clusters or abs(y - clusters[-1]["y"]) > 4.5:
            clusters.append({"y": y, "lines": [l]})
        else:
            clusters[-1]["lines"].append(l)

    out_lines = []
    for cl in clusters:
        cl_lines = sorted(cl["lines"], key=lambda l: l["bbox"][0])
        line_str = ""
        prev_x1 = None
        for l in cl_lines:
            t = "".join(s["text"] for s in l["spans"])
            x0 = l["bbox"][0]
            if prev_x1 is not None and (x0 - prev_x1) > 4.0 and not line_str.endswith(" ") and not t.startswith(" "):
                line_str += " "
            line_str += t
            prev_x1 = l["bbox"][2]
        out_lines.append(line_str.strip())
    return "\n".join(out_lines)

def parse_one(args):
    level, day, pdf_path = args
    doc = pymupdf.open(pdf_path)
    prod = doc.metadata.get("producer", "")
    all_words = []
    chapter = ""

    for page_idx, page in enumerate(doc):
        imgs = []
        for im in page.get_images(full=True):
            xref = im[0]
            if xref <= 0:
                continue
            w, h = im[2], im[3]
            if w < 100 or h < 100:
                continue
            for r in page.get_image_rects(xref):
                if r.x0 < 100 and r.x1 < 240 and r.height > 70:
                    imgs.append({"xref": xref, "bbox": (r.x0, r.y0, r.x1, r.y1)})
        imgs.sort(key=lambda i: i["bbox"][1])

        d = page.get_text("dict")
        text_blocks = []
        for b in d["blocks"]:
            if b.get("type", 0) != 0:
                continue
            txt = extract_block_text(b)
            if txt.strip():
                text_blocks.append({"bbox": b["bbox"], "text": txt})

        if page_idx == 0:
            for tb in text_blocks:
                m = re.search(r"(Kapitel\s+\d+\s*:[^\n•]+)", tb["text"])
                if m:
                    chapter = clean_bn(m.group(1))
                    break

        min_card_y = (imgs[0]["bbox"][1] - 32) if imgs else 100
        content_blocks = []
        for tb in text_blocks:
            y0 = tb["bbox"][1]
            t = tb["text"].strip()
            if y0 > 795:
                continue
            if page_idx == 0 and y0 < min_card_y:
                continue
            if t.startswith("অধ্যায়") or t.startswith("Page ") or t.startswith("Netzwerk neu"):
                continue
            if tb["bbox"][0] >= 180:
                content_blocks.append(tb)

        if not imgs:
            continue

        # Build vertical boundaries using midpoints between consecutive images
        boundaries = [0.0]
        for idx in range(len(imgs) - 1):
            mid = (imgs[idx]["bbox"][3] + imgs[idx + 1]["bbox"][1]) / 2.0
            boundaries.append(mid)
        boundaries.append(800.0)

        for idx, img in enumerate(imgs):
            y_lo, y_hi = boundaries[idx], boundaries[idx + 1]
            card_blocks = [
                tb for tb in content_blocks
                if y_lo <= ((tb["bbox"][1] + tb["bbox"][3]) / 2.0) < y_hi
            ]
            card_blocks.sort(key=lambda tb: (tb["bbox"][1], tb["bbox"][0]))
            combined = "\n".join(tb["text"] for tb in card_blocks)
            combined = re.sub(r"([\u09be-\u09cc\u09d7])\1+", r"\1", combined)

            lines = [ln.strip() for ln in combined.splitlines() if ln.strip()]
            if not lines:
                continue

            num = None
            word_lines = []
            plural = ""
            i = 0
            m_num_only = re.match(r"^#?(\d+)$", lines[0])
            m_num_word = re.match(r"^#?(\d+)\s+(.+)$", lines[0])
            if m_num_only:
                num = int(m_num_only.group(1))
                i = 1
            elif m_num_word:
                num = int(m_num_word.group(1))
                rest = m_num_word.group(2).strip()
                # Check if Plural/Pl. got stuck on same line
                m_pl = re.search(r"\s*(?:Plural:|Pl\.?:)\s*(.+)$", rest)
                if m_pl:
                    plural = m_pl.group(1).strip()
                    rest = rest[:m_pl.start()].strip()
                if rest:
                    word_lines.append(rest)
                i = 1

            while i < len(lines):
                ln = lines[i]
                if "•" in ln or ln.startswith("DE"):
                    break
                m_pl_line = re.match(r"^(?:Plural:|Pl\.?:)\s*(.+)$", ln)
                if m_pl_line:
                    plural = m_pl_line.group(1).strip()
                else:
                    m_pl_inline = re.search(r"\s*(?:Plural:|Pl\.?:)\s*(.+)$", ln)
                    if m_pl_inline:
                        plural = m_pl_inline.group(1).strip()
                        part = ln[:m_pl_inline.start()].strip()
                        if part:
                            word_lines.append(part)
                    else:
                        word_lines.append(ln)
                i += 1
            word = " ".join(word_lines).strip()

            meaning_parts = []
            while i < len(lines) and not lines[i].startswith("DE"):
                meaning_parts.append(lines[i])
                i += 1
            meaning_full = clean_bn(" ".join(meaning_parts))
            if "•" in meaning_full:
                parts = meaning_full.split("•", 1)
                meaning_en, meaning_bn = parts[0].strip(), parts[1].strip()
            else:
                meaning_en, meaning_bn = meaning_full, ""

            de_parts = []
            if i < len(lines) and lines[i].startswith("DE"):
                first_de = re.sub(r"^DE(?:\s*\([^)]+\))?\s*", "", lines[i]).strip()
                if first_de:
                    de_parts.append(first_de)
                i += 1
                while i < len(lines) and not (lines[i].startswith("বাংলা") or lines[i].startswith("বিাংলা")):
                    de_parts.append(lines[i])
                    i += 1
            de_full = " ".join(de_parts).strip()
            # Split DE (EN) even if trailing Bengali got merged after ')'
            m_de = re.match(r"^(.*?)\s*\(([^()]+)\)(.*)$", de_full)
            extra_bn = ""
            if m_de:
                de_sent = m_de.group(1).strip()
                en_sent = m_de.group(2).strip()
                extra_bn = m_de.group(3).strip()
            else:
                de_sent, en_sent = de_full, ""

            bn_parts = []
            if extra_bn:
                extra_bn = re.sub(r"^(?:বাংলা|বিাংলা)\s*", "", extra_bn).strip()
                if extra_bn:
                    bn_parts.append(extra_bn)
            if i < len(lines) and (lines[i].startswith("বাংলা") or lines[i].startswith("বিাংলা")):
                first_bn = re.sub(r"^(?:বাংলা|বিাংলা)\s*", "", lines[i]).strip()
                if first_bn:
                    bn_parts.append(first_bn)
                i += 1
                while i < len(lines):
                    bn_parts.append(lines[i])
                    i += 1
            bn_sent = clean_bn(" ".join(bn_parts))

            all_words.append({
                "num": num, "word": word, "plural": plural,
                "en": meaning_en, "bn": meaning_bn,
                "de_sent": de_sent, "en_sent": en_sent, "bn_sent": bn_sent,
                "xref": img["xref"],
            })

    fname = os.path.basename(pdf_path)
    m_expected = re.search(r"_(\d+)_Words\.pdf$", fname)
    expected = int(m_expected.group(1)) if m_expected else -1
    bad = [w for w in all_words if not w["word"] or not w["en"] or not w["bn"] or not w["de_sent"] or not w["bn_sent"]]
    return (level, day, fname, prod, expected, len(all_words), len(bad), chapter, bad[:2])

if __name__ == "__main__":
    tasks = []
    for level, folder in FOLDERS.items():
        pdfs = sorted(glob.glob(os.path.join(BASE_DIR, folder, "*.pdf")))
        for idx, pdf in enumerate(pdfs, 1):
            tasks.append((level, idx, pdf))

    with ProcessPoolExecutor(max_workers=6) as ex:
        results = list(ex.map(parse_one, tasks))

    by_level = {}
    mismatches = 0
    for level, day, fname, prod, exp, got, bad_cnt, chap, sample_bad in results:
        by_level[level] = by_level.get(level, 0) + got
        if exp != got or bad_cnt > 0:
            mismatches += 1
            print(f"ISSUE {level} D{day} [{prod}] ({fname}): got={got} exp={exp} bad={bad_cnt}")
            for sb in sample_bad:
                print("  sample:", sb)
    print("SUMMARY:", by_level, "TOTAL:", sum(by_level.values()), "MISMATCH_FILES:", mismatches)
