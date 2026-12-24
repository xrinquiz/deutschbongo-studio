import io
import json
import math
import os
import re
import sys
import zipfile
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
import pymupdf

sys.path.insert(0, os.path.dirname(__file__))
import enrich_vocab as ev

ZIP_PATH = r"c:\Users\Arman\Downloads\Langenscheidt Basic German Vocabulary — Complete (Day 01–Day 30)-20261224T105642Z-1-001.zip"
OUT_DIR = r"C:\Users\Arman\.gemini\antigravity\scratch\german-visual-vocab"
EXTRA_DATA_DIR = os.path.join(OUT_DIR, "public", "data", "extra")
EXTRA_IMG_DIR = os.path.join(OUT_DIR, "public", "images", "extra")
SEARCH_INDEX_PATH = os.path.join(OUT_DIR, "public", "data", "search_index.json")

TILE_W, TILE_H = 240, 180
SPRITE_COLS = 10

EXACT_TITLE_SPLIT = {
    "auf Wiedersehen good-bye": ("auf Wiedersehen", "", "good-bye"),
    "guten Abend good evening": ("guten Abend", "", "good evening"),
    "guten Morgen good morning": ("guten Morgen", "", "good morning"),
    "guten Tag Hello, Good morning, Good day": ("guten Tag", "", "Hello, Good morning, Good day"),
    "ich wünsche Ihnen... I wish you...": ("ich wünsche Ihnen...", "", "I wish you..."),
    "Grüß Gott (süddt.) Good day! Hello!": ("Grüß Gott (süddt.)", "", "Good day! Hello!"),
    "Wie geht es Ihnen? / Wie geht's? How are you?": ("Wie geht es Ihnen? / Wie geht's?", "", "How are you?"),
    "zu sein be closed": ("zu sein", "", "be closed"),
    "vor allem first and foremost, primarily, most (of all)": ("vor allem", "", "first and foremost, primarily, most (of all)"),
    "recht sein, Recht (+ bekommen, haben, geben) right, fair, appropriate": ("recht sein, Recht", "(+ bekommen, haben, geben)", "right, fair, appropriate"),
}

GRAM_PATTERNS = [
    # Verbs: e.g. "erkälten V/refl., erkältete, hat erkältet catch a cold" or "können Mod.V./i., konnte, hat gekonnt can, may, could"
    r"^(.+?)\s+((?:Mod\.V\.|V/|Hilfsverb)[^,]*,\s*[^,]+,\s*(?:hat|ist)\s+\S+(?:\s+\S+)?(?:\s*\([^)]+\))?)\s+(.+)$",
    # Simpler verb grammar e.g. "V/t., ..." without 3rd part
    r"^(.+?)\s+((?:Mod\.V\.|V/)[^,]+,\s*\S+)\s+(.+)$",
    # Part. II (+ von)
    r"^(.+?)\s+(Part\.\s*II(?:\s*\([^)]+\))?)\s+(.+)$",
    # Pronouns: "1. P.Sg. Nom." / "2. P.Sg./Pl. Akk. (reflexiv)"
    r"^(.+?)\s+(\d\.\s*P\.(?:,\s*)?(?:Sg\.|Pl\.|Sg\./Pl\.)(?:\s*(?:u\.\s*Pl\.|Nom\.|Akk\.|Dat\.|Gen\.))?(?:\s*\([^)]+\))?)\s+(.+)$",
    # Pronoun / Country tags (with optional parentheticals)
    r"^(.+?)\s+((?:Demonstrativpronomen|Interrogativ-/Relativpronomen|Interrogativpronomen|Indefinitpronomen|Personalpronomen|Possessivpronomen|Reflexivpronomen|Relativpronomen)(?:\s*\([^)]+\))?|n\s*\(Country[^)]*\)|f\s*\(Country[^)]*\)|m\s*\(Country[^)]*\)|Pl\.\s*\(Country[^)]*\))\s+(.+)$",
]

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
        if line_str.strip():
            out_lines.append(line_str.strip())
    return "\n".join(out_lines)

def clean_lang_word(raw: str) -> tuple[str, str]:
    raw = re.sub(r"\s+", " ", raw.strip())
    m_dup = re.match(r"^(der|die|das)\s+\1\s+(.+)$", raw, re.IGNORECASE)
    if m_dup:
        return f"{m_dup.group(1).lower()} {m_dup.group(2).strip()}", "noun"
    m_pos = re.match(r"^(verb|adj\.?|adv\.?|word|prep\.?|präp\.?|conj\.?|konj\.?|pron\.?|num\.?|phrase)\s+(.+)$", raw, re.IGNORECASE)
    if m_pos:
        tag = m_pos.group(1).lower().rstrip(".")
        rest = m_pos.group(2).strip()
        pos_tag = "verb" if tag == "verb" else "adj" if tag in ("adj", "adv") else "phrase" if tag == "phrase" else ""
        return rest, pos_tag
    return raw, ""

def split_merged_title_en(line: str) -> tuple[str, str, str]:
    if line in EXACT_TITLE_SPLIT:
        return EXACT_TITLE_SPLIT[line]
    for pat in GRAM_PATTERNS:
        m = re.match(pat, line)
        if m:
            return m.group(1).strip(), m.group(2).strip(), m.group(3).strip()
    # Fallback for 2-token numbers/ordinals like "null zero", "einundzwanzig twenty-one"
    toks = line.split(" ")
    if len(toks) == 2:
        return toks[0], "", toks[1]
    # Fallback: look for first lowercase English-like word if German word is lowercase too
    return line, "", ""

def process_one_day(zip_name: str):
    m_info = re.search(r"Day_(\d+)_Visual_Vocabulary_(\d+)_Words\.pdf", zip_name)
    day_num = int(m_info.group(1))
    with zipfile.ZipFile(ZIP_PATH, "r") as zf:
        doc = pymupdf.open(stream=zf.read(zip_name), filetype="pdf")

    chapter = ""
    raw_cards = []
    tiles = []
    seq = 0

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
                if r.x0 < 100 and r.x1 < 230 and r.height > 70:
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
                t_flat = clean_bn(tb["text"].replace("\n", " "))
                if tb["bbox"][1] < 130 and ("Category " in t_flat or "Actions and Activities" in t_flat):
                    if "LANGENSCHEIDT" in t_flat or t_flat.startswith("Day "):
                        continue
                    chapter = re.sub(r"\s*\([^)]*#\d+[^)]*\)", "", t_flat).strip()
                    break

        if not imgs:
            continue

        min_card_y = imgs[0]["bbox"][1] - 25.0
        content_blocks = []
        for tb in text_blocks:
            y0 = tb["bbox"][1]
            t = tb["text"].strip()
            if y0 > 805 or y0 < min_card_y:
                continue
            if t.startswith("Category ") or t.startswith("Page ") or t.startswith("LANGENSCHEIDT"):
                continue
            if tb["bbox"][0] >= 180:
                content_blocks.append(tb)

        boundaries = [max(0.0, imgs[0]["bbox"][1] - 25.0)]
        for idx in range(len(imgs) - 1):
            boundaries.append((imgs[idx]["bbox"][3] + imgs[idx + 1]["bbox"][1]) / 2.0)
        boundaries.append(805.0)

        for idx, img in enumerate(imgs):
            seq += 1
            y_lo, y_hi = boundaries[idx], boundaries[idx + 1]
            card_blocks = [
                tb for tb in content_blocks
                if y_lo <= ((tb["bbox"][1] + tb["bbox"][3]) / 2.0) < y_hi
            ]
            card_blocks.sort(key=lambda tb: (tb["bbox"][1], tb["bbox"][0]))

            lines = []
            for tb in card_blocks:
                t = re.sub(r"([\u09be-\u09cc\u09d7\u0982\u0981\u0983])\1+", r"\1", tb["text"])
                lines.extend(ln.strip() for ln in t.splitlines() if ln.strip())

            # If pill badge ('word', 'verb', 'adj.', 'der', 'die', 'das') is on its own line 0, join with line 1
            if len(lines) >= 2 and lines[0].lower().rstrip(".") in ("word", "verb", "adj", "adv", "der", "die", "das", "phrase", "prep", "präp", "conj", "konj", "pron", "num"):
                lines[0] = f"{lines[0]} {lines[1]}"
                lines.pop(1)

            word_str, pos_hint = clean_lang_word(lines[0])
            plural = ""
            grammar = ""
            i = 1

            # Check if any line in [1..3] starts directly with '•' (meaning title+grammar+EN wrapped across 1-2 lines before '• bn')
            bullet_start_idx = next((idx_ln for idx_ln in range(1, min(4, len(lines))) if lines[idx_ln].startswith("•")), None)
            if bullet_start_idx is not None:
                merged_head = " ".join([word_str] + lines[1:bullet_start_idx]).strip()
                word_str, grammar, en_merged = split_merged_title_en(merged_head)
                if not pos_hint and ("V/" in grammar or "Mod.V" in grammar):
                    pos_hint = "verb"
                bn = clean_bn(lines[bullet_start_idx].lstrip("• "))
                i = bullet_start_idx + 1
                while i < len(lines) and not re.search(r"[A-Za-zÄÖÜäöüß]", lines[i]):
                    bn = clean_bn(bn + " " + lines[i])
                    i += 1
                en = en_merged
            else:
                # Extract inline Plural: or grammar tags from lines[0] (when side-by-side on same y)
                m_pl_inline = re.search(r"\s+Plural:\s*(.+)$", word_str)
                if m_pl_inline:
                    pl_val = m_pl_inline.group(1).strip()
                    plural = "" if ("Singular only" in pl_val or pl_val == "—") else pl_val
                    word_str = word_str[:m_pl_inline.start()].strip()

                m_gr_inline = re.search(r"\s+((?:Mod\.V\.|V/|Part\.\s*II|Adj\.|Adv\.|Präp\.|Konj\.|Pron\.|Num\.).+)$", word_str)
                if m_gr_inline:
                    grammar = m_gr_inline.group(1).strip()
                    word_str = word_str[:m_gr_inline.start()].strip()

                while i < len(lines) and "•" not in lines[i]:
                    ln = lines[i]
                    if ln.startswith("Plural:"):
                        pl_val = ln[len("Plural:"):].strip()
                        plural = "" if ("Singular only" in pl_val or pl_val == "—") else pl_val
                    elif re.match(r"^(V/|Mod\.V|Part\.|Adj\.|Adv\.|Präp\.|Konj\.|Pron\.|Num\.)", ln):
                        grammar = ln
                    elif ln.startswith("/"):
                        break
                    else:
                        if not grammar and not plural:
                            word_str = (word_str + " " + ln).strip()
                        else:
                            grammar = (grammar + " " + ln).strip()
                    i += 1

                meaning_parts = []
                while i < len(lines):
                    meaning_parts.append(lines[i])
                    if "•" in lines[i]:
                        i += 1
                        while i < len(lines) and not re.search(r"[A-Za-zÄÖÜäöüß]", lines[i]):
                            meaning_parts.append(lines[i])
                            i += 1
                        break
                    i += 1

                meaning_full = clean_bn(" ".join(meaning_parts))
                if meaning_full.startswith("/"):
                    m_sp = re.match(r"^(/\s*(?:die|der|das)\s+\S+)\s+(.+)$", meaning_full)
                    if m_sp:
                        plural = f"{plural} {m_sp.group(1)}".strip() if plural else m_sp.group(1).strip()
                        meaning_full = m_sp.group(2).strip()

                if "•" in meaning_full:
                    en, bn = [p.strip() for p in meaning_full.split("•", 1)]
                else:
                    en, bn = meaning_full, ""

            rest = lines[i:]
            bn_lines = [clean_bn(l) for l in rest if any("\u0980" <= c <= "\u09ff" for c in l)]
            lat_lines = [l for l in rest if not any("\u0980" <= c <= "\u09ff" for c in l)]
            bn_sent = clean_bn(" ".join(bn_lines))

            lat_joined = " ".join(lat_lines).strip()
            sents = re.split(r"(?<=[.!?])\s+(?=[A-ZÄÖÜ\"„—-])", lat_joined)
            if len(sents) >= 2:
                split_idx = len(sents) - 1
                for si in range(1, len(sents)):
                    cand = " ".join(sents[si:])
                    if not re.search(r"[äöüßÄÖÜ]", cand) and re.search(
                        r"\b(the|a|an|is|are|was|were|he|she|they|it|we|you|my|his|her|in|on|at|to|for|with|of|this|that|there|have|has|had|can|will|not|don't|didn't)\b",
                        cand.lower(),
                    ):
                        split_idx = si
                        break
                de_sent = " ".join(sents[:split_idx]).strip()
                en_sent = " ".join(sents[split_idx:]).strip()
            else:
                de_sent, en_sent = lat_joined, ""

            # Extract raw image tile for sprite sheet only if sprite doesn't exist yet
            sprite_rel = f"/images/extra/day_{day_num:02d}.jpg"
            sprite_abs = os.path.join(EXTRA_IMG_DIR, f"day_{day_num:02d}.jpg")
            if not os.path.exists(sprite_abs):
                img_dict = doc.extract_image(img["xref"])
                pil_img = Image.open(io.BytesIO(img_dict["image"]))
                if pil_img.mode != "RGB":
                    pil_img = pil_img.convert("RGB")
                pil_img = pil_img.resize((TILE_W, TILE_H), Image.Resampling.LANCZOS)
                tiles.append(pil_img)

            raw_cards.append({
                "num": seq,
                "word": word_str,
                "pos_hint": pos_hint,
                "plural": plural,
                "grammar": grammar,
                "en": en,
                "bn": bn,
                "de_sent": de_sent,
                "en_sent": en_sent,
                "bn_sent": bn_sent,
            })

    # Build day sprite sheet if missing
    rows = math.ceil(len(raw_cards) / SPRITE_COLS)
    os.makedirs(EXTRA_IMG_DIR, exist_ok=True)
    sprite_rel = f"/images/extra/day_{day_num:02d}.jpg"
    sprite_abs = os.path.join(EXTRA_IMG_DIR, f"day_{day_num:02d}.jpg")
    if tiles and not os.path.exists(sprite_abs):
        sheet = Image.new("RGB", (SPRITE_COLS * TILE_W, rows * TILE_H), (248, 250, 252))
        for ti, tile in enumerate(tiles):
            col = ti % SPRITE_COLS
            row = ti // SPRITE_COLS
            sheet.paste(tile, (col * TILE_W, row * TILE_H))
        sheet.save(sprite_abs, format="JPEG", quality=58, optimize=True, progressive=True)

    # Enrich each card with A1 / A2 / B2 sentences & usage notes
    words_out = []
    for ti, c in enumerate(raw_cards):
        col = ti % SPRITE_COLS
        row = ti // SPRITE_COLS
        # Determine PDF sentence complexity (A1 if <=7 words and single simple clause, else A2)
        pdf_lvl = "A1" if (len(c["de_sent"].split()) <= 7 and "," not in c["de_sent"]) else "A2"
        gram = ev.detect_pos_and_grammar(c["word"], c["plural"], c["en"])
        if c["pos_hint"] == "verb" and gram["pos"] != "verb":
            gram = ev.detect_pos_and_grammar(c["word"], c["plural"], "to " + c["en"])
        elif c["pos_hint"] and gram["pos"] not in ("noun", "verb"):
            gram["pos"] = c["pos_hint"]
        if c["grammar"] and "V/refl" in c["grammar"] and gram["pos"] == "verb":
            gram["is_reflexive"] = True
        sem = ev.classify_semantic(gram, c["en"], chapter)

        fake_w = {
            "word": c["word"],
            "plural": c["plural"],
            "en": c["en"],
            "bn": c["bn"],
            "pdfSent": {
                "level": pdf_lvl,
                "de": c["de_sent"],
                "en": c["en_sent"],
                "bn": c["bn_sent"],
            },
        }
        sentences, usage = ev.build_sentences_and_usage(fake_w, chapter or f"Day {day_num:02d}", gram, sem)

        words_out.append({
            "id": f"ex_d{day_num:02d}_{c['num']:03d}",
            "level": "A1",
            "day": day_num,
            "num": c["num"],
            "word": c["word"],
            "bare": gram["bare"],
            "article": gram["article"],
            "pos": gram["pos"],
            "plural": c["plural"],
            "conj": c["grammar"] or gram.get("conj_note", ""),
            "en": c["en"],
            "bn": c["bn"],
            "image": sprite_rel,
            "sprite": {
                "url": sprite_rel,
                "col": col,
                "row": row,
                "cols": SPRITE_COLS,
                "rows": rows,
            },
            "sentences": sentences,
            "usage": usage,
        })

    os.makedirs(EXTRA_DATA_DIR, exist_ok=True)
    day_payload = {
        "level": "EX",
        "day": day_num,
        "chapter": chapter or f"Day {day_num:02d} Vocabulary",
        "count": len(words_out),
        "words": words_out,
    }
    with open(os.path.join(EXTRA_DATA_DIR, f"day_{day_num:02d}.json"), "w", encoding="utf-8") as f:
        json.dump(day_payload, f, ensure_ascii=False)

    bad = [w for w in words_out if not w["word"] or not w["en"] or not w["bn"] or len(w["sentences"]) < 3]
    return day_num, chapter, len(words_out), len(bad), os.path.getsize(sprite_abs), bad[:2]

if __name__ == "__main__":
    with zipfile.ZipFile(ZIP_PATH, "r") as zf:
        pdfs = sorted(zf.namelist(), key=lambda n: int(re.search(r"Day_(\d+)_", n).group(1)))

    with ProcessPoolExecutor(max_workers=6) as ex:
        results = list(ex.map(process_one_day, pdfs))

    results.sort(key=lambda r: r[0])
    index_days = []
    total_words = 0
    total_bad = 0
    total_img_bytes = 0

    for d_num, chap, cnt, bcnt, img_bytes, sbad in results:
        total_words += cnt
        total_bad += bcnt
        total_img_bytes += img_bytes
        index_days.append({"day": d_num, "chapter": chap or f"Day {d_num:02d}", "count": cnt})
        if bcnt > 0:
            print(f"BAD D{d_num:02d}: {bcnt}", sbad)

    with open(os.path.join(EXTRA_DATA_DIR, "index.json"), "w", encoding="utf-8") as f:
        json.dump({"days": index_days, "totalWords": total_words}, f, ensure_ascii=False, indent=1)

    # Rebuild search_index.json with EX entries cleanly
    search_idx = json.load(open(SEARCH_INDEX_PATH, encoding="utf-8"))
    search_idx = [s for s in search_idx if not s["id"].startswith("ex_")]
    for d_num in range(1, 31):
        d = json.load(open(os.path.join(EXTRA_DATA_DIR, f"day_{d_num:02d}.json"), encoding="utf-8"))
        for w in d["words"]:
            search_idx.append({
                "id": w["id"],
                "l": "EX",
                "d": d_num,
                "w": w["word"],
                "e": w["en"],
                "b": w["bn"],
            })
    with open(SEARCH_INDEX_PATH, "w", encoding="utf-8") as f:
        json.dump(search_idx, f, ensure_ascii=False)

    print(f"BUILT Extra Vocabulary: {len(results)} days, {total_words} words, bad={total_bad}, sprites={total_img_bytes/1024/1024:.2f} MB. Search total: {len(search_idx)}")
