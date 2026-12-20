import glob
import json
import os
import re
from concurrent.futures import ProcessPoolExecutor
import pymupdf

BASE_DIR = r"C:\Users\Arman\Downloads\New folder (3)"
OUT_DIR = r"C:\Users\Arman\.gemini\antigravity\scratch\german-visual-vocab"
IMG_ROOT = os.path.join(OUT_DIR, "public", "images")
DATA_OUT = os.path.join(OUT_DIR, "scripts", "raw_vocab.json")

FOLDERS = {
    "A1": "German A1 Visual_Vocabulary_50_Words pdf",
    "A2": "German A2 Visual_Vocabulary_50_Words pdf",
    "B1": "German B1 Visual_Vocabulary_50_Words pdf",
}

def clean_bn(s: str) -> str:
    s = re.sub(r"([\u09be-\u09cc\u09d7\u0982\u0981\u0983])\1+", r"\1", s)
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
            has_bn = any("\u0980" <= c <= "\u09ff" for c in (line_str[-4:] + t[:4]))
            gap_thresh = 13.0 if has_bn else 3.5
            if prev_x1 is not None and (x0 - prev_x1) > gap_thresh and not line_str.endswith(" ") and not t.startswith(" "):
                line_str += " "
            line_str += t
            prev_x1 = l["bbox"][2]
        out_lines.append(line_str.strip())
    return "\n".join(out_lines)

def parse_and_save_one(args):
    level, day, pdf_path = args
    doc = pymupdf.open(pdf_path)
    prod = doc.metadata.get("producer", "")
    all_words = []
    chapter = ""

    day_img_dir = os.path.join(IMG_ROOT, level.lower(), f"day_{day:02d}")
    os.makedirs(day_img_dir, exist_ok=True)

    card_seq = 0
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

        min_card_y = (imgs[0]["bbox"][1] - 35) if imgs else 100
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

        # Each card starts at the numbered title block near img.y0 (or img.y0 - 25)
        boundaries = [max(0.0, imgs[0]["bbox"][1] - 35.0)]
        for idx in range(len(imgs) - 1):
            next_y = imgs[idx + 1]["bbox"][1]
            # Find the numbered title block closest to next_img.y0 (within [next_y - 30, next_y + 18])
            cand = [
                tb["bbox"][1] for tb in content_blocks
                if (next_y - 30.0) <= tb["bbox"][1] <= (next_y + 18.0)
                and re.match(r"^#?\d+\b", tb["text"].strip())
            ]
            boundaries.append(min(cand) - 2.0 if cand else (next_y - 18.0))
        boundaries.append(800.0)

        for idx, img in enumerate(imgs):
            card_seq += 1
            y_lo, y_hi = boundaries[idx], boundaries[idx + 1]
            card_blocks = [
                tb for tb in content_blocks
                if y_lo <= tb["bbox"][1] < y_hi
            ]
            card_blocks.sort(key=lambda tb: (tb["bbox"][1], tb["bbox"][0]))

            # Title block is the first block (contains #num + word + optional Plural)
            title_lines = []
            rest_lines = []
            if card_blocks:
                title_text = re.sub(r"([\u09be-\u09cc\u09d7\u0982\u0981\u0983])\1+", r"\1", card_blocks[0]["text"])
                title_lines = [ln.strip() for ln in title_text.splitlines() if ln.strip()]
                for tb in card_blocks[1:]:
                    t = re.sub(r"([\u09be-\u09cc\u09d7\u0982\u0981\u0983])\1+", r"\1", tb["text"])
                    rest_lines.extend(ln.strip() for ln in t.splitlines() if ln.strip())

            # Parse title_lines
            num = card_seq
            word_parts = []
            plural = ""
            ti = 0
            if title_lines:
                m_num_only = re.match(r"^#?(\d+)$", title_lines[0])
                m_num_word = re.match(r"^#?(\d+)\s+(.+)$", title_lines[0])
                if m_num_only:
                    num = int(m_num_only.group(1))
                    ti = 1
                elif m_num_word:
                    num = int(m_num_word.group(1))
                    rest = m_num_word.group(2).strip()
                    m_pl = re.search(r"\s*(?:Plural:|Pl\.?:?)\s+(.+)$", rest)
                    if m_pl:
                        plural = m_pl.group(1).strip()
                        rest = rest[:m_pl.start()].strip()
                    if rest:
                        word_parts.append(rest)
                    ti = 1
                while ti < len(title_lines):
                    ln = title_lines[ti]
                    if "•" in ln or ln.startswith("DE"):
                        rest_lines = title_lines[ti:] + rest_lines
                        break
                    m_pl_line = re.match(r"^(?:Plural:|Pl\.?:?)\s+(.+)$", ln)
                    if m_pl_line:
                        plural = m_pl_line.group(1).strip()
                    else:
                        m_pl_inline = re.search(r"\s*(?:Plural:|Pl\.?:?)\s+(.+)$", ln)
                        if m_pl_inline:
                            plural = m_pl_inline.group(1).strip()
                            part = ln[:m_pl_inline.start()].strip()
                            if part:
                                word_parts.append(part)
                        else:
                            word_parts.append(ln)
                    ti += 1
            word = " ".join(word_parts).strip()

            # Check if a separate Plural block or Word+Conjugation was placed in rest_lines
            ri = 0
            if not word and ri < len(rest_lines):
                # Look for line before '•' or line with conjugation (...) before meaning
                while ri < len(rest_lines) and "•" not in rest_lines[ri] and not rest_lines[ri].startswith("DE"):
                    ln = rest_lines[ri]
                    m_pl_line = re.match(r"^(?:Plural:|Pl\.?:?)\s+(.+)$", ln)
                    if m_pl_line:
                        plural = m_pl_line.group(1).strip()
                    else:
                        word_parts.append(ln)
                    ri += 1
                word = " ".join(word_parts).strip()

            while ri < len(rest_lines):
                m_pl_line = re.match(r"^(?:Plural:|Pl\.?:?)\s+(.+)$", rest_lines[ri])
                if m_pl_line and not plural:
                    plural = m_pl_line.group(1).strip()
                    ri += 1
                else:
                    break

            # Meaning lines until DE
            meaning_parts = []
            while ri < len(rest_lines) and not rest_lines[ri].startswith("DE"):
                meaning_parts.append(rest_lines[ri])
                ri += 1
            meaning_full = clean_bn(" ".join(meaning_parts))
            if "•" in meaning_full:
                parts = meaning_full.split("•", 1)
                meaning_en, meaning_bn = parts[0].strip(), parts[1].strip()
            else:
                meaning_en, meaning_bn = meaning_full, ""

            # If word is still empty and meaning_en starts with "<german verb> (<conj>) <en>"
            if not word and meaning_en:
                m_vc = re.match(r"^([^()]+?\([^)]*(?:hat|ist|er |sie |es )[^)]*\))\s+(.+)$", meaning_en)
                if m_vc:
                    word = m_vc.group(1).strip()
                    meaning_en = m_vc.group(2).strip()

            # DE sentence
            de_parts = []
            if ri < len(rest_lines) and rest_lines[ri].startswith("DE"):
                first_de = re.sub(r"^DE(?:\s*\([^)]+\))?\s*", "", rest_lines[ri]).strip()
                if first_de:
                    de_parts.append(first_de)
                ri += 1
                while ri < len(rest_lines) and not (rest_lines[ri].startswith("বাংলা") or rest_lines[ri].startswith("বিাংলা")):
                    de_parts.append(rest_lines[ri])
                    ri += 1
            de_full = " ".join(de_parts).strip()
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
            if ri < len(rest_lines) and (rest_lines[ri].startswith("বাংলা") or rest_lines[ri].startswith("বিাংলা")):
                first_bn = re.sub(r"^(?:বাংলা|বিাংলা)\s*", "", rest_lines[ri]).strip()
                if first_bn:
                    bn_parts.append(first_bn)
                ri += 1
                while ri < len(rest_lines):
                    bn_parts.append(rest_lines[ri])
                    ri += 1
            bn_sent = clean_bn(" ".join(bn_parts))

            # Save image cleanly
            img_rel = f"/images/{level.lower()}/day_{day:02d}/{card_seq:03d}.jpg"
            img_abs = os.path.join(day_img_dir, f"{card_seq:03d}.jpg")
            if not os.path.exists(img_abs):
                pix = pymupdf.Pixmap(doc, img["xref"])
                if pix.n - pix.alpha >= 4:
                    pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
                elif pix.alpha:
                    pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
                pix.save(img_abs, jpg_quality=82)
                pix = None

            all_words.append({
                "id": f"{level.lower()}_d{day:02d}_{card_seq:03d}",
                "level": level,
                "day": day,
                "num": num,
                "word": word,
                "plural": plural,
                "en": meaning_en,
                "bn": meaning_bn,
                "pdfSent": {
                    "level": level,
                    "de": de_sent,
                    "en": en_sent,
                    "bn": bn_sent,
                },
                "image": img_rel,
                "garbledBn": ("WeasyPrint" in prod),
            })

    return {
        "level": level,
        "day": day,
        "chapter": chapter,
        "producer": prod,
        "words": all_words,
    }

if __name__ == "__main__":
    tasks = []
    for level, folder in FOLDERS.items():
        pdfs = sorted(glob.glob(os.path.join(BASE_DIR, folder, "*.pdf")))
        for idx, pdf in enumerate(pdfs, 1):
            tasks.append((level, idx, pdf))

    with ProcessPoolExecutor(max_workers=6) as ex:
        days_data = list(ex.map(parse_and_save_one, tasks))

    days_data.sort(key=lambda d: ({"A1": 1, "A2": 2, "B1": 3}[d["level"]], d["day"]))

    total = sum(len(d["words"]) for d in days_data)
    bad = []
    garbled_count = 0
    for d in days_data:
        for w in d["words"]:
            if w["garbledBn"]:
                garbled_count += 1
            if not w["word"] or not w["en"] or not w["bn"] or not w["pdfSent"]["de"] or not w["pdfSent"]["bn"]:
                bad.append((d["level"], d["day"], w["num"], w["word"], w["en"], w["bn"], w["pdfSent"]))

    os.makedirs(os.path.dirname(DATA_OUT), exist_ok=True)
    with open(DATA_OUT, "w", encoding="utf-8") as f:
        json.dump(days_data, f, ensure_ascii=False, indent=1)

    print(f"EXTRACTED {len(days_data)} days, {total} words. garbledBn(WeasyPrint)={garbled_count}, missing_fields={len(bad)}")
    for b in bad[:10]:
        print("  BAD:", b)
