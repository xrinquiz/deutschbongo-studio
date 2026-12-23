import os
import re
import json
import pymupdf

PDF_PATH = r"C:\Users\Arman\Downloads\German_Fruits_Vegetables_Flashcards_A1_A2.pdf"
OUT_DIR = r"C:\Users\Arman\.gemini\antigravity\scratch\german-visual-vocab"
IMG_DIR = os.path.join(OUT_DIR, "public", "images", "obst_gemuese")
DATA_OUT = os.path.join(OUT_DIR, "public", "data", "obst_gemuese.json")
SEARCH_INDEX_PATH = os.path.join(OUT_DIR, "public", "data", "search_index.json")

def clean_bn(s: str) -> str:
    s = re.sub(r"([\u09be-\u09cc\u09d7\u0982\u0981\u0983])\1+", r"\1", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s

def extract_block_lines(block: dict) -> list[str]:
    lines = block.get("lines", [])
    if not lines:
        return []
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
    return out_lines

SPECIAL_CASE_MAP = {
    "DIE ACAI-BEERE": "die Acai-Beere",
    "DIE GOJI-BEERE": "die Goji-Beere",
    "DIE UGLI-FRUCHT": "die Ugli-Frucht",
    "DIE SÜSSKIRSCHE": "die Süßkirsche",
    "DIE SÜSSKARTOFFEL": "die Süßkartoffel",
    "DER WEISSKOHL": "der Weißkohl",
    "DIE WEISSE BOHNE": "die weiße Bohne",
    "DIE GRÜNE BOHNE": "die grüne Bohne",
    "DER GRÜNE SPARGEL": "der grüne Spargel",
    "DER GRÜNE PAPRIKA": "der grüne Paprika",
    "DIE SCHWARZE BOHNE": "die schwarze Bohne",
    "DIE ROTE LINSE": "die rote Linse",
    "DIE GRÜNE LINSE": "die grüne Linse",
    "DIE ROTE BETE": "die Rote Bete",
    "DIE DICKE BOHNE": "die Dicke Bohne",
    "DIE JAPANISCHE PFLAUME": "die Japanische Pflaume",
    "DER PAK CHOI": "der Pak Choi",
    "DER LOLLO ROSSO": "der Lollo Rosso",
    "DIE BAOBAB-FRUCHT": "die Baobab-Frucht",
    "DIE NASHI-BIRNE": "die Nashi-Birne",
    "DIE CANTALOUPE-MELONE": "die Cantaloupe-Melone",
    "DIE GALIA-MELONE": "die Galia-Melone",
    "DIE CHARENTAIS-MELONE": "die Charentais-Melone",
    "DIE PIEL-DE-SAPO-MELONE": "die Piel-de-Sapo-Melone",
    "DIE CANARY-MELONE": "die Canary-Melone",
    "DIE CASABA-MELONE": "die Casaba-Melone",
    "DIE KAFFIR-LIMETTE": "die Kaffir-Limette",
    "DAS KOHLRABI-BLATT": "das Kohlrabi-Blatt",
    "DER ENOKI-PILZ": "der Enoki-Pilz",
    "DER HOKKAIDO-KÜRBIS": "der Hokkaido-Kürbis",
    "DER CHICORÉE": "der Chicorée",
}

def format_german_noun(raw_upper: str) -> tuple[str, str, str]:
    raw_upper = re.sub(r"\s+", " ", raw_upper.strip())
    if raw_upper in SPECIAL_CASE_MAP:
        full = SPECIAL_CASE_MAP[raw_upper]
        art, bare = full.split(" ", 1)
        return full, art, bare
    m = re.match(r"^(DER|DIE|DAS)\s+(.+)$", raw_upper)
    if not m:
        return raw_upper, "", raw_upper
    art = m.group(1).lower()
    rest = m.group(2).strip()
    parts = []
    for tok in rest.split(" "):
        sub = "-".join(s[:1].upper() + s[1:].lower() for s in tok.split("-"))
        parts.append(sub)
    bare = " ".join(parts)
    return f"{art} {bare}", art, bare

def noun_forms(art: str, bare: str):
    if art == "der":
        return {
            "nom_def": f"der {bare}", "acc_def": f"den {bare}", "dat_def": f"dem {bare}",
            "nom_indef": f"ein {bare}", "acc_indef": f"einen {bare}", "dat_indef": f"einem {bare}",
        }
    if art == "die":
        return {
            "nom_def": f"die {bare}", "acc_def": f"die {bare}", "dat_def": f"der {bare}",
            "nom_indef": f"eine {bare}", "acc_indef": f"eine {bare}", "dat_indef": f"einer {bare}",
        }
    return {
        "nom_def": f"das {bare}", "acc_def": f"das {bare}", "dat_def": f"dem {bare}",
        "nom_indef": f"ein {bare}", "acc_indef": f"ein {bare}", "dat_indef": f"einem {bare}",
    }

def build_obst_gemuese_sentences(word: str, art: str, bare: str, en: str, bn: str, section: str, category: str, pdf_de: str, pdf_en: str, pdf_bn: str):
    f = noun_forms(art, bare)
    en_short = en.split("/")[0].split("(")[0].strip()
    bn_short = bn.split("/")[0].strip()

    is_herb = (category == "Herbs")
    is_legume = (category == "Legumes")
    is_fruit = (section == "Obst")

    # Determine whether the PDF sentence is simpler (A1) or A2-level
    pdf_words = len(pdf_de.split())
    pdf_level = "A1" if (pdf_words <= 7 and "," not in pdf_de) else "A2"

    if is_herb:
        a1 = {
            "level": "A1", "source": "study",
            "de": f"Ich kaufe {f['acc_indef']}." if art != "das" else f"Ich brauche {f['nom_indef']}.",
            "en": f"I buy fresh {en_short.lower()}." if art != "das" else f"I need {en_short.lower()}.",
            "bn": f"আমি তাজা {bn_short} কিনি।" if art != "das" else f"আমার {bn_short} দরকার।",
        }
        a2 = {
            "level": "A2", "source": "study",
            "de": f"Beim Kochen benutze ich oft {f['acc_def']}, weil das Gericht dann frischer schmeckt.",
            "en": f"When cooking I often use the {en_short.lower()} because the dish tastes fresher then.",
            "bn": f"রান্নার সময় আমি প্রায়ই {bn_short} ব্যবহার করি, কারণ এতে খাবারের স্বাদ আরও তাজা হয়।",
        }
        b2 = {
            "level": "B2", "source": "study",
            "de": f"In der modernen Küche verleiht {f['nom_def']} vielen Gerichten ein unverwechselbares Aroma und spart zugleich Salz.",
            "en": f"In modern cuisine, {en_short.lower()} gives many dishes an unmistakable aroma while saving salt.",
            "bn": f"আধুনিক রান্নায় {bn_short} অনেক খাবারকে অনন্য সুবাস দেয় এবং একইসাথে লবণের ব্যবহার কমাতে সাহায্য করে।",
        }
    elif is_legume:
        a1 = {
            "level": "A1", "source": "study",
            "de": f"Ich koche heute {f['acc_def']}.",
            "en": f"Today I am cooking the {en_short.lower()}.",
            "bn": f"আজ আমি {bn_short} রান্না করছি।",
        }
        a2 = {
            "level": "A2", "source": "study",
            "de": f"Auf dem Markt habe ich {f['acc_indef']} gekauft, weil wir heute Suppe kochen wollen.",
            "en": f"At the market I bought {en_short.lower()} because we want to cook soup today.",
            "bn": f"বাজার থেকে আমি {bn_short} কিনেছি, কারণ আজ আমরা স্যুপ রান্না করতে চাই।",
        }
        b2 = {
            "level": "B2", "source": "study",
            "de": f"Da {f['nom_def']} viel pflanzliches Eiweiß liefert, spielt sie in einer ausgewogenen Ernährung eine wichtige Rolle.",
            "en": f"Since {en_short.lower()} provides a lot of plant protein, it plays an important role in a balanced diet.",
            "bn": f"যেহেতু {bn_short} প্রচুর উদ্ভিজ্জ প্রোটিন জোগায়, তাই সুষম খাদ্যে এটি গুরুত্বপূর্ণ ভূমিকা রাখে।",
        }
    elif is_fruit:
        a1 = {
            "level": "A1", "source": "study",
            "de": f"Ich möchte {f['acc_indef']}, bitte.",
            "en": f"I would like a {en_short.lower()}, please.",
            "bn": f"দয়া করে আমাকে একটি {bn_short} দিন।",
        }
        a2 = {
            "level": "A2", "source": "study",
            "de": f"Auf dem Wochenmarkt kaufe ich gern {f['acc_def']}, wenn das Obst schön reif ist.",
            "en": f"At the weekly market I like to buy the {en_short.lower()} when the fruit is nicely ripe.",
            "bn": f"সাপ্তাহিক বাজারে ফল ভালোভাবে পাকলে আমি {bn_short} কিনতে পছন্দ করি।",
        }
        b2 = {
            "level": "B2", "source": "study",
            "de": f"Durch den hohen Vitamingehalt eignet sich {f['nom_def']} hervorragend als gesunder Snack für zwischendurch.",
            "en": f"Due to its high vitamin content, {en_short.lower()} is ideal as a healthy snack in between meals.",
            "bn": f"প্রচুর ভিটামিন থাকায় {bn_short} মাঝের সময়ের স্বাস্থ্যকর নাস্তা হিসেবে দারুণ উপযোগী।",
        }
    else:  # Vegetables
        a1 = {
            "level": "A1", "source": "study",
            "de": f"Ich brauche {f['acc_indef']}.",
            "en": f"I need a {en_short.lower()}.",
            "bn": f"আমার একটি {bn_short} দরকার।",
        }
        a2 = {
            "level": "A2", "source": "study",
            "de": f"Für das Abendessen schneide ich {f['acc_def']} klein und brate alles kurz in der Pfanne.",
            "en": f"For dinner I chop the {en_short.lower()} and fry everything briefly in the pan.",
            "bn": f"রাতের খাবারের জন্য আমি {bn_short} কুচি করে কেটে প্যানে হালকা ভেজে নিই।",
        }
        b2 = {
            "level": "B2", "source": "study",
            "de": f"Ernährungsexperten empfehlen, {f['acc_def']} möglichst frisch und saisonal zuzubereiten, damit die Nährstoffe erhalten bleiben.",
            "en": f"Nutrition experts recommend preparing {en_short.lower()} as fresh and seasonal as possible so the nutrients are preserved.",
            "bn": f"পুষ্টিবিদদের পরামর্শ হলো পুষ্টিগুণ অক্ষুণ্ণ রাখতে {bn_short} যতটা সম্ভব তাজা এবং মৌসুমি অবস্থায় রান্না করা উচিত।",
        }

    pdf_entry = {"level": pdf_level, "source": "pdf", "de": pdf_de, "en": pdf_en, "bn": pdf_bn}
    sentences = [
        pdf_entry if pdf_level == "A1" else a1,
        pdf_entry if pdf_level == "A2" else a2,
        b2,
    ]
    return sentences

def main():
    doc = pymupdf.open(PDF_PATH)
    os.makedirs(IMG_DIR, exist_ok=True)

    COL_BOUNDS = [(25, 298), (298, 575)]
    ROW_BOUNDS = [(55, 305), (305, 555), (555, 805)]

    cards = []
    for pi in range(1, len(doc)):
        page = doc[pi]
        d = page.get_text("dict")
        blocks = []
        for b in d["blocks"]:
            if b.get("type", 0) != 0:
                continue
            lines = extract_block_lines(b)
            if lines:
                blocks.append({"bbox": b["bbox"], "lines": lines})

        section = "Obst"
        for b in blocks:
            if b["bbox"][1] < 55 and "GEMÜSE" in " ".join(b["lines"]).upper():
                section = "Gemüse"
                break

        banners = [dr["rect"] for dr in page.get_drawings() if dr["rect"].width > 200 and 40 < dr["rect"].height < 85]

        for r_idx, (ry0, ry1) in enumerate(ROW_BOUNDS):
            for c_idx, (cx0, cx1) in enumerate(COL_BOUNDS):
                cell_blocks = [
                    b for b in blocks
                    if cx0 <= (b["bbox"][0] + b["bbox"][2]) / 2.0 < cx1
                    and ry0 <= (b["bbox"][1] + b["bbox"][3]) / 2.0 < ry1
                ]
                if not cell_blocks:
                    continue
                cell_blocks.sort(key=lambda b: (b["bbox"][1], b["bbox"][0]))

                items = []
                for cb in cell_blocks:
                    x_mid = (cb["bbox"][0] + cb["bbox"][2]) / 2.0
                    for li, ln in enumerate(cb["lines"]):
                        items.append((cb["bbox"][1] + li * 13, x_mid, ln))

                num = None
                category = ""
                raw_word = ""
                en = ""
                bn = ""
                emoji = ""
                region = ""
                sent_lines = []

                for y, x, ln in items:
                    m_head = re.match(r"^([A-ZÄÖÜ\s-]+?)\s+#(\d+)$", ln)
                    if m_head:
                        category = m_head.group(1).strip().title()
                        num = int(m_head.group(2))
                    elif re.match(r"^#(\d+)$", ln):
                        num = int(re.match(r"^#(\d+)$", ln).group(1))
                    elif re.match(r"^(DER|DIE|DAS)\s+[A-ZÄÖÜÉÀÈẞ\- ]+$", ln) and "·" not in ln and not raw_word:
                        raw_word = ln
                    elif ("·" in ln or "•" in ln) and y < ry0 + 130:
                        sep = "·" if "·" in ln else "•"
                        p0, p1 = ln.split(sep, 1)
                        en, bn = p0.strip(), clean_bn(p1)
                    elif y < ry0 + 150 and x > cx0 + 170 and ln in ("Global", "Europe", "Asia", "Americas", "Tropical", "Africa"):
                        region = ln
                    elif y < ry0 + 150 and len(ln) <= 4:
                        emoji = ln
                    elif y < ry0 + 30 and not category and not re.match(r"^(DER|DIE|DAS)\b", ln):
                        category = ln.strip().title()
                    else:
                        sent_lines.append(ln)

                bn_parts = [clean_bn(l) for l in sent_lines if any("\u0980" <= c <= "\u09ff" for c in l)]
                lat_parts = [l for l in sent_lines if not any("\u0980" <= c <= "\u09ff" for c in l)]
                joined_lat = " ".join(lat_parts)
                sents = re.split(r"(?<=[.!?])\s+", joined_lat)
                if len(sents) >= 2:
                    de_sent = sents[0].strip()
                    en_sent = " ".join(sents[1:]).strip()
                else:
                    de_sent = joined_lat
                    en_sent = ""
                bn_sent = clean_bn(" ".join(bn_parts))

                cell_banner = [
                    br for br in banners
                    if cx0 <= (br.x0 + br.x1) / 2.0 < cx1 and ry0 <= (br.y0 + br.y1) / 2.0 < ry1
                ]
                img_rel = f"/images/obst_gemuese/{num:03d}.jpg"
                img_abs = os.path.join(IMG_DIR, f"{num:03d}.jpg")
                if cell_banner and not os.path.exists(img_abs):
                    pix = page.get_pixmap(clip=cell_banner[0], matrix=pymupdf.Matrix(2, 2), alpha=False)
                    pix.save(img_abs, jpg_quality=85)

                word_proper, art, bare = format_german_noun(raw_word)
                sentences = build_obst_gemuese_sentences(
                    word_proper, art, bare, en, bn, section, category, de_sent, en_sent, bn_sent
                )
                art_bn = "পুংলিঙ্গ/Masculine" if art == "der" else "স্ত্রীলিঙ্গ/Feminine" if art == "die" else "ক্লীবলিঙ্গ/Neuter"
                sec_bn = "ফল (Obst)" if section == "Obst" else "শাকসবজি (Gemüse)"
                f_forms = noun_forms(art, bare)
                cards.append({
                    "id": f"og_{num:03d}",
                    "level": "A1",
                    "day": 1 if section == "Obst" else 2,
                    "num": num,
                    "section": section,
                    "category": category,
                    "region": region or "Global",
                    "emoji": emoji,
                    "word": word_proper,
                    "bare": bare,
                    "article": art,
                    "pos": "noun",
                    "plural": "",
                    "conj": "",
                    "en": en,
                    "bn": bn,
                    "image": img_rel,
                    "sentences": sentences,
                    "usage": {
                        "situationBn": f"জার্মানিতে সুপারমার্কেট (Edeka/Rewe/Aldi), কাঁচাবাজার (Wochenmarkt) বা রান্না ও খাবারের অর্ডারের সময় {sec_bn} হিসেবে এই শব্দটি ব্যবহৃত হয়।",
                        "memoryTipBn": f"আর্টিকেল: {art} ({art_bn})। ক্যাটাগরি: {category}। Akkusativ: {f_forms['acc_def']} / {f_forms['acc_indef']}।",
                        "speakingPrompt": de_sent,
                    },
                })

    cards.sort(key=lambda c: c["num"])
    assert len(cards) == 300, f"Expected 300 cards, got {len(cards)}"
    bad = [c for c in cards if not c["word"] or not c["bn"] or not c["sentences"][0]["de"]]
    assert not bad, f"Found bad cards: {bad[:3]}"

    obst_cats = []
    gem_cats = []
    for c in cards:
        if c["section"] == "Obst" and c["category"] not in obst_cats:
            obst_cats.append(c["category"])
        if c["section"] == "Gemüse" and c["category"] not in gem_cats:
            gem_cats.append(c["category"])

    payload = {
        "title": "Obst & Gemüse — 300 Essential Fruits & Vegetables",
        "count": len(cards),
        "obstCount": sum(1 for c in cards if c["section"] == "Obst"),
        "gemueseCount": sum(1 for c in cards if c["section"] == "Gemüse"),
        "categories": {
            "Obst": obst_cats,
            "Gemüse": gem_cats,
        },
        "words": cards,
    }
    with open(DATA_OUT, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False)

    # Update global search_index.json cleanly (remove old og_ entries first so idempotent)
    search_idx = json.load(open(SEARCH_INDEX_PATH, encoding="utf-8"))
    search_idx = [s for s in search_idx if not s["id"].startswith("og_")]
    for c in cards:
        search_idx.append({
            "id": c["id"],
            "l": "OG",
            "d": 1 if c["section"] == "Obst" else 2,
            "w": c["word"],
            "e": c["en"],
            "b": c["bn"],
        })
    with open(SEARCH_INDEX_PATH, "w", encoding="utf-8") as f:
        json.dump(search_idx, f, ensure_ascii=False)

    print(f"SUCCESS: Built {len(cards)} Obst & Gemüse cards ({payload['obstCount']} Obst, {payload['gemueseCount']} Gemüse). Search index total: {len(search_idx)}")

if __name__ == "__main__":
    main()
