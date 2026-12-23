import json
import os
import re

OUT_DIR = r"C:\Users\Arman\.gemini\antigravity\scratch\german-visual-vocab"
RAW_PATH = os.path.join(OUT_DIR, "scripts", "raw_vocab.json")
PUBLIC_DATA = os.path.join(OUT_DIR, "public", "data")

# Manual Bengali fixes for the 4 cards where the source PDF omitted the Bengali sentence at page bottom
MISSING_BN_FIXES = {
    "b1_d22_009": "মজার সার্কাস ক্লাউনটি তার পরিবেশনার মাধ্যমে শিশুদের দারুণ আনন্দ দিয়েছে।",
    "b1_d22_035": "ঘটনাটির পর জাদুঘর কর্তৃপক্ষ পরিচ্ছন্নতাকারী প্রতিষ্ঠানের সকল কর্মীকে বিস্তারিতভাবে জানিয়েছে।",
    "b1_d22_048": "আমরা কোর্সে যা অনুশীলন করেছি, তা নাট্য প্রকল্পে তাৎক্ষণিকভাবে প্রয়োগ করতে পারবো।",
    "b1_d30_064": "অনেক পুরনো হওয়া সত্ত্বেও সবকটি বাড়ি খুব ভালো ও যত্নশীল অবস্থায় রয়েছে।",
}

def decode_weasy_bn(s: str) -> str:
    if not s:
        return s
    s = s.replace("বিাংলা", "বাংলা").replace("\x17", "").replace("\x1b", "")
    C = r"[\u0995-\u09b9\u09dc-\u09df](?:\u09cd[\u0995-\u09b9\u09dc-\u09df])*"
    s = re.sub(rf"[7Ǭ]({C})", lambda m: m.group(1) + "\u09bf", s)
    s = re.sub(rf"ǃ({C})", lambda m: m.group(1) + "\u09c8", s)
    s = re.sub(rf"ǂ({C})=?([\u09be])", lambda m: m.group(1) + "\u09cb", s)
    s = re.sub(rf"ǂ({C})=?", lambda m: m.group(1) + "\u09c7", s)
    s = re.sub(rf"=({C})", lambda m: m.group(1) + "\u09c7", s)
    s = s.replace("=", "\u09c7")
    s = s.replace("7", "\u09bf").replace("Ǭ", "\u09bf").replace("ǂ", "\u09c7").replace("ǃ", "\u09c8")
    s = s.replace("#", "").replace("$", "").replace("&", "").replace(">", "")
    # Fix split nukta consonants (য+ে+় -> য়ে, ড+ে+় -> ড়ে)
    s = re.sub(r"([\u09af\u09a1\u09a2])([\u09be-\u09cc]+)\u09bc", lambda m: m.group(1) + "\u09bc" + m.group(2), s)
    s = s.replace("\u09af\u09bc", "য়").replace("\u09a1\u09bc", "ড়").replace("\u09a2\u09bc", "ঢ়")
    s = s.replace("\u09c7\u09d7", "\u09cc")
    s = re.sub(r"\u09bf\u09c7", "\u09bf", s)
    s = re.sub(r"\u09c7\u09bf", "\u09bf", s)
    s = re.sub(r"\u09c7\u09be", "\u09cb", s)
    s = re.sub(r"([\u09be-\u09cc\u09d7\u0982\u0981\u0983])\1+", r"\1", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s

def split_unsplit_plural(word: str, plural: str):
    # Clean stray "(Sg.)" or embedded "die X die Y"
    if not plural:
        m = re.match(r"^((?:der|die|das)\s+\S+)\s+(die\s+\S+)$", word)
        if m:
            return m.group(1).strip(), m.group(2).strip()
    return word, plural

def detect_pos_and_grammar(word: str, plural: str, en: str):
    """
    Returns dict: pos ('noun'|'verb'|'adj'|'phrase'), article ('der'|'die'|'das'|''),
    bare (core word without article/conjugation), sep_prefix, verb_base, is_reflexive, conj_note
    """
    w_clean = word.strip()
    # Extract conjugation parenthetical e.g. "(er fährt rauf, ...)"
    conj_note = ""
    m_conj = re.match(r"^(.+?)\s*(\([^()]*(?:er |sie |es |hat |ist |fuhr|ging|sah|kam|nimmt|gibt|spricht)[^()]*\))(.*)$", w_clean)
    if m_conj:
        w_head = (m_conj.group(1) + " " + m_conj.group(3)).strip()
        conj_note = m_conj.group(2).strip("() ")
    else:
        w_head = re.sub(r"\s*\([^)]*\)\s*", " ", w_clean).strip()

    # Check Noun via article (including der/die)
    m_art = re.match(r"^(der/die|der|die|das)\s+(.+)$", w_head)
    if m_art:
        raw_art = m_art.group(1)
        art = "der" if raw_art == "der/die" else raw_art
        bare = m_art.group(2).strip()
        # Split unsplit plural if "die X" remains at end
        m_tail_pl = re.match(r"^(\S+)\s+(die\s+\S+)$", bare)
        if m_tail_pl:
            bare = m_tail_pl.group(1).strip()
        bare_clean = bare.replace("(Pl.)", "").strip()
        is_plural_only = (
            (art == "die" and "(Pl.)" in word)
            or bare.endswith("Pl.")
            or bare_clean in {"Eltern", "Leute", "Ferien", "Sommerferien", "Winterferien", "Möbel", "Geschwister", "Kosten", "Lebensmittel", "Daten", "Finanzen", "Schulden", "Zinsen"}
            or (art == "die" and not plural and bare_clean.endswith(("ferien", "eltern", "leute", "kosten", "geschwister")))
        )
        return {
            "pos": "noun",
            "article": art,
            "bare": bare_clean,
            "is_plural_only": is_plural_only,
            "conj_note": conj_note,
        }

    # Check Verb
    en_low = en.lower().strip()
    is_verb = (
        "|" in w_head
        or w_head.startswith("sich ")
        or en_low.startswith("to ")
        or bool(conj_note)
        or (w_head[0:1].islower() and any(w_head.endswith(suf) for suf in ("en", "ern", "eln")) and " " not in w_head)
    )
    if is_verb:
        is_refl = w_head.startswith("sich ")
        core = w_head[5:].strip() if is_refl else w_head
        sep_prefix = ""
        verb_base = core
        if "|" in core:
            parts = core.split("|", 1)
            sep_prefix = parts[0].strip()
            verb_base = parts[1].strip()
        inf_no_bar = core.replace("|", "")
        return {
            "pos": "verb",
            "article": "",
            "bare": w_head.replace("|", ""),
            "inf": inf_no_bar,
            "sep_prefix": sep_prefix,
            "verb_base": verb_base,
            "is_reflexive": is_refl,
            "conj_note": conj_note,
        }

    # Check Phrase / Prepositional / Multi-word vs Adjective/Adverb
    if " " in w_head or w_head.endswith("!") or w_head.endswith("?"):
        return {"pos": "phrase", "article": "", "bare": w_head, "conj_note": conj_note}

    # Single lowercase or language capitalized word
    return {"pos": "adj", "article": "", "bare": w_head, "conj_note": conj_note}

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
    # das
    return {
        "nom_def": f"das {bare}", "acc_def": f"das {bare}", "dat_def": f"dem {bare}",
        "nom_indef": f"ein {bare}", "acc_indef": f"ein {bare}", "dat_indef": f"einem {bare}",
    }

def classify_semantic(gram: dict, en: str, chapter: str) -> str:
    en_low = en.lower()
    def has_any(words_list):
        return any(re.search(rf"\b{re.escape(k)}\b", en_low) for k in words_list)

    if gram["pos"] == "noun":
        if has_any(["female", "male", "person", "worker", "clerk", "agent", "doctor", "physician", "teacher", "student", "pupil", "friend", "colleague", "musician", "singer", "apprentice", "trainee", "soldier", "author", "neighbor", "member", "customer", "guest", "driver", "boss", "chef", "police", "firefighter", "cleaner", "composer", "hunter", "sailor", "director", "manager", "partner", "child", "boy", "girl", "man", "woman", "mother", "father", "brother", "sister", "parents", "artist", "actor", "waiter", "cook", "baker", "pilot", "engineer", "nurse", "therapist", "lawyer", "judge", "coach", "trainer", "player", "visitor", "tourist", "passenger", "expert", "specialist"]) or "(m)" in en_low or "(f)" in en_low:
            return "person"
        if has_any(["station", "office", "authority", "room", "building", "shop", "store", "market", "supermarket", "school", "college", "hospital", "clinic", "hotel", "restaurant", "café", "cafe", "park", "city", "town", "country", "village", "street", "road", "square", "center", "centre", "museum", "airport", "hall", "kitchen", "bathroom", "bedroom", "garden", "cinema", "theater", "theatre", "bank", "library", "bakery", "pharmacy", "station", "stop", "harbor", "port", "studio", "factory", "company", "firm"]) or re.search(r"\buniversity\b(?! entrance)", en_low):
            return "place"
        if has_any(["food", "bread", "meat", "fish", "fruit", "apple", "mushroom", "soup", "cake", "coffee", "tea", "water", "juice", "milk", "beer", "wine", "cheese", "salad", "meal", "breakfast", "dinner", "lunch", "sugar", "salt", "vegetable", "snack", "butter", "egg", "rice", "pasta", "pizza", "chocolate", "ice cream", "dish", "drink", "beverage"]):
            return "food"
        if has_any(["car", "train", "bus", "bike", "bicycle", "plane", "airplane", "flight", "ticket", "ship", "boat", "tram", "subway", "taxi", "vehicle", "motorcycle", "ferry", "scooter"]):
            return "transport"
        if has_any(["book", "pen", "pencil", "bag", "backpack", "suitcase", "key", "phone", "smartphone", "laptop", "computer", "tablet", "table", "chair", "bed", "window", "door", "net", "glasses", "sunglasses", "camera", "card", "letter", "newspaper", "magazine", "shirt", "shoe", "shoes", "jacket", "coat", "dress", "pants", "trousers", "instrument", "guitar", "piano", "tool", "machine", "device", "ribbon", "checklist", "toothpaste", "toothbrush", "soap", "towel", "bottle", "cup", "glass", "plate", "spoon", "fork", "knife", "umbrella", "watch", "clock", "lamp", "mirror", "pillow", "blanket", "gift", "present", "passport", "wallet", "money", "coin", "ring"]):
            return "object"
        if has_any(["sky", "sun", "moon", "star", "cloud", "rain", "wind", "snow", "weather", "tree", "flower", "plant", "animal", "dog", "cat", "bird", "insect", "mountain", "river", "lake", "sea", "ocean", "forest", "woods", "valley", "hill", "island", "beach", "thunder", "lightning", "storm", "fly", "bee", "mosquito", "nature", "earth", "fire", "air", "smoke", "shadow"]):
            return "nature"
        return "concept"
    if gram["pos"] == "verb":
        if has_any(["speak", "talk", "say", "ask", "answer", "tell", "explain", "describe", "call", "discuss", "repeat", "read", "write", "sign", "interpret", "translate", "suggest", "thank", "greet"]):
            return "comm"
        if has_any(["go", "come", "drive", "travel", "walk", "run", "fly", "swim", "return", "arrive", "leave", "move", "fall", "climb", "ride"]):
            return "motion"
        return "action"
    if gram["pos"] == "adj":
        if has_any(["bulgarian", "german", "english", "indonesian", "italian", "japanese", "russian", "serbian", "turkish", "hungarian", "chinese", "french", "spanish", "arabic", "polish", "portuguese", "dutch", "greek", "korean", "bengali"]):
            return "language"
        if has_any(["today", "tomorrow", "yesterday", "always", "never", "often", "sometimes", "soon", "at the most", "at least", "therefore", "when", "however", "actually", "already", "still", "perhaps", "maybe", "mostly", "only", "first", "especially", "finally", "unfortunately"]):
            return "adverb"
        return "adj"
    return "phrase"

def make_zu_infinitive(gram: dict) -> str:
    if gram.get("sep_prefix"):
        return f"{gram['sep_prefix']}zu{gram['verb_base']}"
    return f"zu {gram['inf']}"

def cap_first(s: str) -> str:
    return s[0].upper() + s[1:] if s else s

def bn_infinitive(bn_phrase: str) -> str:
    """Convert Bengali verbal noun ('সাজানো', 'করা', 'দেওয়া') to infinitive ('সাজাতে', 'করতে', 'দিতে') for 'চাই/পারি'."""
    s = bn_phrase.split(",")[0].split("/")[0].strip()
    if not s:
        return bn_phrase
    replacements = [
        ("দেওয়া", "দিতে"), ("নেওয়া", "নিতে"), ("হওয়া", "হতে"), ("যাওয়া", "যেতে"),
        ("পাওয়া", "পেতে"), ("খাওয়া", "খেতে"), ("গাওয়া", "গাইতে"), ("শোয়া", "শুতে"),
        ("করা", "করতে"), ("বলা", "বলতে"), ("পড়া", "পড়তে"), ("লেখা", "লিখতে"),
        ("দেখা", "দেখতে"), ("শোনা", "শুনতে"), ("জানা", "জানতে"), ("থাকা", "থাকতে"),
        ("রাখা", "রাখতে"), ("চলা", "চলতে"), ("পারা", "পারতে"), ("বোঝা", "বুঝতে"),
        ("শেখা", "শিখতে"), ("শিখা", "শিখতে"), ("কেনা", "কিনতে"), ("বেচা", "বেচতে"),
        ("আসা", "আসতে"), ("বসা", "বসতে"), ("হাসা", "হাসতে"), ("কাঁদা", "কাঁদতে"),
        ("খোঁজা", "খুঁজতে"), ("খোলা", "খুলতে"), ("ধরা", "ধরতে"), ("ছাড়", "ছাড়তে"),
        ("মারা", "মারতে"), ("তোলা", "তুলতে"), ("ফেলা", "ফেলতে"), ("আনা", "আনতে"),
    ]
    for suf, rep in replacements:
        if s.endswith(suf):
            return s[:-len(suf)] + rep
    if s.endswith("ানো"):
        return s[:-3] + "াতে"
    if s.endswith("নো"):
        return s[:-2] + "তে"
    if s.endswith("া"):
        return s[:-1] + "তে"
    return s

def build_sentences_and_usage(w: dict, chapter: str, gram: dict, sem: str):
    pdf_sent = w["pdfSent"]
    pdf_lvl = pdf_sent["level"]
    bn_meaning = w["bn"]
    bn_short = bn_meaning.split(",")[0].split("/")[0].strip() or bn_meaning
    en_meaning = w["en"]
    en_short = en_meaning.split(",")[0].split("/")[0].strip() or en_meaning
    bare = gram["bare"]

    generated = {}

    if gram["pos"] == "noun":
        f = noun_forms(gram["article"], bare)
        if gram.get("is_plural_only"):
            generated["A1"] = {
                "de": f"Die {bare} sind schön.",
                "en": f"The {en_meaning} are nice.",
                "bn": f"{bn_meaning} খুব সুন্দর।",
            }
            generated["A2"] = {
                "de": f"Wir haben uns schon lange auf die {bare} gefreut.",
                "en": f"We have been looking forward to the {en_meaning} for a long time.",
                "bn": f"আমরা অনেক দিন ধরে {bn_meaning}-এর অপেক্ষায় ছিলাম।",
            }
            generated["B2"] = {
                "de": f"In der Planung für das kommende Jahr spielen die {bare} eine wichtige Rolle.",
                "en": f"In the planning for the coming year, the {en_meaning} play an important role.",
                "bn": f"আগামী বছরের পরিকল্পনায় {bn_meaning} একটি গুরুত্বপূর্ণ ভূমিকা পালন করে।",
            }
        elif sem == "person":
            generated["A1"] = {
                "de": f"{cap_first(f['nom_def'])} ist heute hier.",
                "en": f"The {en_meaning} is here today.",
                "bn": f"{bn_meaning} আজ এখানে আছেন।",
            }
            generated["A2"] = {
                "de": f"Gestern habe ich kurz mit {f['dat_def']} gesprochen, weil ich eine wichtige Frage hatte.",
                "en": f"Yesterday I spoke briefly with the {en_meaning} because I had an important question.",
                "bn": f"গতকাল আমি {bn_meaning}-এর সাথে সংক্ষেপে কথা বলেছি, কারণ আমার একটি জরুরি প্রশ্ন ছিল।",
            }
            generated["B2"] = {
                "de": f"Im beruflichen Alltag übernimmt {f['nom_def']} eine verantwortungsvolle Aufgabe, da klare Kommunikation entscheidend ist.",
                "en": f"In everyday working life, the {en_meaning} takes on a responsible task, as clear communication is crucial.",
                "bn": f"পেশাগত জীবনে {bn_meaning} একটি দায়িত্বশীল ভূমিকা পালন করেন, কারণ স্পষ্ট যোগাযোগ এখানে অত্যন্ত গুরুত্বপূর্ণ।",
            }
        elif sem == "place":
            generated["A1"] = {
                "de": f"Wo ist {f['nom_def']}?",
                "en": f"Where is the {en_meaning}?",
                "bn": f"{bn_meaning} কোথায়?",
            }
            generated["A2"] = {
                "de": f"Nach dem Kurs gehe ich noch zu {f['dat_def']}, weil es ganz in der Nähe liegt.",
                "en": f"After the course I am still going to the {en_meaning} because it is very close by.",
                "bn": f"কোর্সের পর আমি {bn_meaning}-এ যাব, কারণ এটি খুব কাছেই অবস্থিত।",
            }
            generated["B2"] = {
                "de": f"Obwohl {f['nom_def']} heute besonders gut besucht ist, findet man dort meist schnell Orientierung.",
                "en": f"Although the {en_meaning} is especially busy today, one usually finds one's way quickly there.",
                "bn": f"যদিও আজ {bn_meaning}-এ বেশ ভিড় রয়েছে, তবুও সেখানে সাধারণত দ্রুত সবকিছু খুঁজে পাওয়া যায়।",
            }
        elif sem == "food":
            generated["A1"] = {
                "de": f"Ich möchte {f['acc_indef']}, bitte.",
                "en": f"I would like a/some {en_meaning}, please.",
                "bn": f"দয়া করে আমাকে {bn_meaning} দিন।",
            }
            generated["A2"] = {
                "de": f"Am Wochenende haben wir {f['acc_def']} gemeinsam gekauft und zu Hause probiert.",
                "en": f"On the weekend we bought the {en_meaning} together and tried it at home.",
                "bn": f"সপ্তাহান্তে আমরা একসাথে {bn_meaning} কিনেছি এবং বাসায় খেয়ে দেখেছি।",
            }
            generated["B2"] = {
                "de": f"Viele achten heute bewusst darauf, {f['acc_def']} in guter Qualität und möglichst regional auszuwählen.",
                "en": f"Today many people consciously make sure to choose the {en_meaning} in good quality and as locally as possible.",
                "bn": f"আজকাল অনেকেই সচেতনভাবে ভালো মানের এবং স্থানীয়ভাবে উৎপাদিত {bn_meaning} বেছে নেওয়ার চেষ্টা করেন।",
            }
        elif sem == "transport":
            generated["A1"] = {
                "de": f"Ich nehme {f['acc_def']}.",
                "en": f"I am taking the {en_meaning}.",
                "bn": f"আমি {bn_meaning} নিচ্ছি।",
            }
            generated["A2"] = {
                "de": f"Wenn ich pünktlich ankommen möchte, plane ich meine Zeit mit {f['dat_def']} genau ein.",
                "en": f"When I want to arrive on time, I plan my time carefully with the {en_meaning}.",
                "bn": f"আমি যখন সময়মতো পৌঁছাতে চাই, তখন {bn_meaning}-এর সময়সূচি অনুযায়ী ভালোভাবে পরিকল্পনা করি।",
            }
            generated["B2"] = {
                "de": f"Angesichts steigender Mobilitätskosten spielt {f['nom_def']} im Alltag eine zunehmend wichtige Rolle.",
                "en": f"In view of rising mobility costs, the {en_meaning} plays an increasingly important role in everyday life.",
                "bn": f"যাতায়াত খরচ বেড়ে যাওয়ার প্রেক্ষাপটে দৈনন্দিন জীবনে {bn_meaning} ক্রমশ আরও গুরুত্বপূর্ণ ভূমিকা রাখছে।",
            }
        elif sem == "object":
            generated["A1"] = {
                "de": f"Ich brauche {f['acc_indef']}.",
                "en": f"I need a {en_meaning}.",
                "bn": f"আমার একটি {bn_meaning} দরকার।",
            }
            generated["A2"] = {
                "de": f"Bevor wir losgehen, legen wir {f['acc_def']} bereit, damit wir nichts vergessen.",
                "en": f"Before we leave, we put the {en_meaning} ready so that we don't forget anything.",
                "bn": f"বের হওয়ার আগে আমরা {bn_meaning} হাতের কাছে গুছিয়ে রাখি, যাতে কিছু ভুলে না যাই।",
            }
            generated["B2"] = {
                "de": f"Ohne {f['acc_def']} ließe sich diese Aufgabe im Alltag kaum so effizient und ordentlich erledigen.",
                "en": f"Without the {en_meaning}, this everyday task could hardly be accomplished so efficiently and neatly.",
                "bn": f"{bn_meaning} ছাড়া দৈনন্দিন এই কাজটি এতটা দক্ষতার সাথে ও গুছিয়ে করা প্রায় অসম্ভব হতো।",
            }
        elif sem == "nature":
            generated["A1"] = {
                "de": f"Schau mal: {f['nom_def']}!",
                "en": f"Look: the {en_meaning}!",
                "bn": f"দেখো: {bn_meaning}!",
            }
            generated["A2"] = {
                "de": f"Bei unserem Spaziergang draußen haben wir auf {f['acc_def']} geachtet.",
                "en": f"During our walk outside we paid attention to the {en_meaning}.",
                "bn": f"বাইরে হাঁটার সময় আমরা {bn_meaning}-এর দিকে বিশেষভাবে খেয়াল করেছি।",
            }
            generated["B2"] = {
                "de": f"Wer die Natur aufmerksam beobachtet, erkennt sofort, welche Rolle {f['nom_def']} im Ökosystem spielt.",
                "en": f"Anyone who observes nature attentively immediately recognizes what role {en_meaning} plays in the ecosystem.",
                "bn": f"যিনি প্রকৃতিকে মনোযোগ দিয়ে পর্যবেক্ষণ করেন, তিনি সহজেই বুঝতে পারেন পরিবেশে {bn_meaning} কী ভূমিকা রাখে।",
            }
        else:  # concept
            is_negative = any(k in en_meaning.lower() for k in ["problem", "error", "mistake", "stress", "danger", "accident", "fear", "pain", "damage", "crisis", "conflict", "loss", "risk", "trouble", "illness", "disease", "garbage", "waste", "noise", "limitation"])
            if is_negative:
                generated["A1"] = {
                    "de": f"Das ist {f['nom_indef']}.",
                    "en": f"That is a {en_meaning}.",
                    "bn": f"এটি একটি {bn_meaning}।",
                }
            else:
                generated["A1"] = {
                    "de": f"{cap_first(f['nom_def'])} ist wichtig.",
                    "en": f"The {en_meaning} is important.",
                    "bn": f"{bn_meaning} গুরুত্বপূর্ণ।",
                }
            generated["A2"] = {
                "de": f"Im Unterricht haben wir über {f['acc_def']} gesprochen, weil das im Alltag oft vorkommt.",
                "en": f"In class we talked about {en_meaning} because that happens often in everyday life.",
                "bn": f"ক্লাসে আমরা '{bn_meaning}' নিয়ে কথা বলেছি, কারণ দৈনন্দিন জীবনে এটি প্রায়ই কাজে লাগে।",
            }
            generated["B2"] = {
                "de": f"In der modernen Gesellschaft gewinnt {f['nom_def']} immer mehr an Bedeutung, weshalb man sich damit auseinandersetzen sollte.",
                "en": f"In modern society, {en_meaning} is gaining more and more importance, which is why one should engage with it.",
                "bn": f"আধুনিক সমাজে '{bn_meaning}' ক্রমশ আরও গুরুত্বপূর্ণ হয়ে উঠছে, তাই এ বিষয়ে আমাদের সচেতন থাকা উচিত।",
            }

    elif gram["pos"] == "verb":
        inf = gram["inf"]
        zu_inf = make_zu_infinitive(gram)
        bn_inf = bn_infinitive(bn_meaning)
        en_verb = en_short[3:].strip() if en_short.lower().startswith("to ") else en_short
        trans_kw = ["throw", "keep", "decorate", "solve", "take", "buy", "make", "eat", "drink", "read", "write", "learn", "find", "open", "close", "use", "apply", "bring", "call", "ask", "explain", "describe", "check", "choose", "clean", "pay", "change", "start", "stop", "wear", "wash", "cook", "order", "book", "shoot", "build", "repair", "save", "send", "show", "visit", "watch", "hear", "see", "need", "love", "like", "know", "understand", "forget", "remember", "repeat", "sign", "free", "clear", "switch off", "turn off", "write additionally", "undertake", "do something"]
        impersonal_kw = ["seem", "appear", "happen", "occur", "cost", "last", "belong", "fit", "suit", "taste", "smell", "mean", "exist", "weigh", "matter", "function", "work out"]
        en_low = en_meaning.lower()
        is_trans = any(re.search(rf"\b{re.escape(k)}\b", en_low) for k in trans_kw)
        is_imp = any(re.search(rf"\b{re.escape(k)}\b", en_low) for k in impersonal_kw)
        if gram["is_reflexive"]:
            generated["A1"] = {
                "de": f"Wir wollen uns {inf}.",
                "en": f"We want to {en_verb}.",
                "bn": f"আমরা {bn_inf} চাই।",
            }
            generated["A2"] = {
                "de": f"Wenn ich Zeit habe, kann ich mich in Ruhe {inf}.",
                "en": f"When I have time, I can {en_verb} in peace.",
                "bn": f"আমার সময় থাকলে আমি শান্তভাবে {bn_inf} পারি।",
            }
            generated["B2"] = {
                "de": f"In solchen Situationen hilft es weiter, sich bewusst {zu_inf}, bevor man eine Entscheidung trifft.",
                "en": f"In such situations it helps to consciously {en_verb} before making a decision.",
                "bn": f"এ ধরনের পরিস্থিতিতে কোনো সিদ্ধান্ত নেওয়ার আগে সচেতনভাবে {bn_meaning} অনেক কাজে আসে।",
            }
        elif is_trans:
            generated["A1"] = {
                "de": f"Ich möchte das {inf}.",
                "en": f"I would like to {en_verb} that.",
                "bn": f"আমি এটি {bn_inf} চাই।",
            }
            generated["A2"] = {
                "de": f"Wir bleiben noch hier, weil wir das heute zusammen {inf} wollen.",
                "en": f"We are still staying here because we want to {en_verb} together today.",
                "bn": f"আমরা এখনো এখানে আছি কারণ আজ একসাথে আমরা এটি {bn_inf} চাই।",
            }
            generated["B2"] = {
                "de": f"Je nach Situation kann es sinnvoll sein, gezielt {zu_inf}, statt abzuwarten.",
                "en": f"Depending on the situation, it can make sense to purposefully {en_verb} instead of waiting.",
                "bn": f"পরিস্থিতি অনুযায়ী অপেক্ষা না করে সচেতনভাবে {bn_meaning} বেশ কার্যকর হতে পারে।",
            }
        elif is_imp:
            generated["A1"] = {
                "de": f"Das kann {inf}.",
                "en": f"That can {en_verb}.",
                "bn": f"এটি {bn_inf} পারে।",
            }
            generated["A2"] = {
                "de": f"Manchmal weiß man nicht genau, warum so etwas {inf} kann.",
                "en": f"Sometimes you don't know exactly why something like that can {en_verb}.",
                "bn": f"মাঝে মাঝে বোঝা যায় না কেন এমনটা {bn_inf} পারে।",
            }
            generated["B2"] = {
                "de": f"Je nach Situation kann es vorkommen, dass ein Eindruck völlig anders als erwartet {inf} kann.",
                "en": f"Depending on the situation, it may happen that things {en_verb} differently than expected.",
                "bn": f"পরিস্থিতি ভেদে প্রত্যাশার চেয়ে ভিন্নভাবে এটি {bn_inf} পারে।",
            }
        else:
            generated["A1"] = {
                "de": f"Wir können jetzt {inf}.",
                "en": f"We can {en_verb} now.",
                "bn": f"আমরা এখন {bn_inf} পারি।",
            }
            generated["A2"] = {
                "de": f"Am Wochenende haben wir viel Zeit, also können wir einfach {inf}.",
                "en": f"On the weekend we have a lot of time, so we can simply {en_verb}.",
                "bn": f"সপ্তাহান্তে আমাদের অনেক সময় আছে, তাই আমরা সহজেই {bn_inf} পারি।",
            }
            generated["B2"] = {
                "de": f"Je nach Situation kann es sinnvoll sein, rechtzeitig {zu_inf}, statt abzuwarten.",
                "en": f"Depending on the situation, it can make sense to {en_verb} in good time instead of waiting.",
                "bn": f"পরিস্থিতি অনুযায়ী অপেক্ষা না করে সময়মতো {bn_meaning} বেশ কার্যকর হতে পারে।",
            }

    elif gram["pos"] == "adj":
        if sem == "language":
            other_lang = "Englisch" if bare == "Deutsch" else "Deutsch"
            generated["A1"] = {
                "de": f"Ich spreche ein bisschen {bare}.",
                "en": f"I speak a little {en_meaning}.",
                "bn": f"আমি একটু {bn_meaning} বলি।",
            }
            generated["A2"] = {
                "de": f"Mein Kollege kommt aus dem Ausland und spricht fließend {bare}, obwohl er auch {other_lang} lernt.",
                "en": f"My colleague comes from abroad and speaks {en_meaning} fluently, although he is also learning {other_lang}.",
                "bn": f"আমার সহকর্মী বিদেশ থেকে এসেছেন এবং তিনি সাবলীলভাবে {bn_meaning} বলেন, যদিও তিনি {other_lang}-ও শিখছেন।",
            }
            generated["B2"] = {
                "de": f"Wer neben {other_lang} auch {bare} beherrscht, hat im internationalen Arbeitsumfeld oft deutliche Vorteile.",
                "en": f"Anyone who masters {en_meaning} in addition to {other_lang} often has clear advantages in an international work environment.",
                "bn": f"{other_lang}-এর পাশাপাশি যিনি {bn_meaning} ভালো জানেন, আন্তর্জাতিক কর্মক্ষেত্রে তিনি প্রায়ই বাড়তি সুবিধা পান।",
            }
        elif sem == "adverb":
            generated["A1"] = {
                "de": f"Man sagt oft „{bare}“.",
                "en": f"People often say '{bare}' ({en_meaning}).",
                "bn": f"সবাই প্রায়ই '{bare}' ({bn_meaning}) বলে।",
            }
            generated["A2"] = {
                "de": f"Wenn ich auf Deutsch erzähle, benutze ich '{bare}', damit mein Satz klarer klingt.",
                "en": f"When I tell a story in German, I use '{bare}' ({en_meaning}) so my sentence sounds clearer.",
                "bn": f"জার্মান ভাষায় কোনো কিছু বলার সময় বাক্যটি আরও স্পষ্ট করার জন্য আমি '{bare}' ({bn_meaning}) ব্যবহার করি।",
            }
            generated["B2"] = {
                "de": f"Durch den gezielten Einsatz von '{bare}' lässt sich eine Aussage im Gespräch deutlich präziser formulieren.",
                "en": f"Through the targeted use of '{bare}' ({en_meaning}), a statement in conversation can be formulated much more precisely.",
                "bn": f"কথোপকথনে '{bare}' ({bn_meaning}) সঠিকভাবে ব্যবহার করলে বক্তব্য আরও নিখুঁত ও প্রাঞ্জলভাবে প্রকাশ করা যায়।",
            }
        else:
            generated["A1"] = {
                "de": f"Das ist {bare}.",
                "en": f"That is {en_meaning}.",
                "bn": f"এটি {bn_meaning}।",
            }
            generated["A2"] = {
                "de": f"Auf den ersten Blick wirkt alles {bare}, aber wir schauen genau hin.",
                "en": f"At first glance everything seems {en_meaning}, but we are looking closely.",
                "bn": f"প্রথম দেখায় সবকিছু {bn_meaning} মনে হলেও আমরা বিষয়টি ভালোভাবে খতিয়ে দেখছি।",
            }
            generated["B2"] = {
                "de": f"Obwohl die Situation zunächst {bare} erscheint, sollte man alle Einzelheiten sorgfältig bewerten.",
                "en": f"Although the situation initially appears {en_meaning}, one should evaluate all details carefully.",
                "bn": f"যদিও পরিস্থিতিটি প্রাথমিকভাবে {bn_meaning} বলে মনে হয়, তবুও সব দিক গুরুত্বসহকারে বিবেচনা করা উচিত।",
            }
    else:  # phrase
        generated["A1"] = {
            "de": f"Wir sagen oft: „{bare}“.",
            "en": f"We often say: '{bare}' ({en_meaning}).",
            "bn": f"আমরা প্রায়ই বলি: '{bare}' ({bn_meaning})।",
        }
        generated["A2"] = {
            "de": f"Wenn man höflich und natürlich klingen möchte, passt „{bare}“ sehr gut.",
            "en": f"When you want to sound polite and natural, '{bare}' ({en_meaning}) fits very well.",
            "bn": f"ভদ্র ও স্বাভাবিক ভঙ্গিতে কথা বলতে চাইলে '{bare}' ({bn_meaning}) ব্যবহার করা খুবই মানানসই।",
        }
        generated["B2"] = {
            "de": f"Wer die Wendung „{bare}“ sicher im passenden Kontext einsetzt, wirkt im Gespräch deutlich spontaner.",
            "en": f"Anyone who uses the expression '{bare}' ({en_meaning}) confidently in the right context comes across as much more natural.",
            "bn": f"সঠিক পরিস্থিতিতে '{bare}' ({bn_meaning}) বাক্যাংশটি আত্মবিশ্বাসের সাথে ব্যবহার করতে পারলে জার্মান বলা অনেক স্বাভাবিক শোনায়।",
        }

    # Combine PDF authentic sentence + generated A1 / A2 / B2 without duplicating PDF level
    sentences = []
    # Always include A1, A2, (B1 if pdf is B1), B2 in ascending CEFR order
    for lvl in ["A1", "A2", "B1", "B2"]:
        if lvl == pdf_lvl:
            sentences.append({
                "level": lvl,
                "source": "pdf",
                "de": re.sub(r"\s+", " ", pdf_sent["de"]).strip(),
                "en": re.sub(r"\s+", " ", pdf_sent["en"]).strip(),
                "bn": re.sub(r"\s+", " ", pdf_sent["bn"]).strip(),
            })
        elif lvl in generated:
            sentences.append({
                "level": lvl,
                "source": "study",
                "de": re.sub(r"\s+", " ", generated[lvl]["de"]).strip(),
                "en": re.sub(r"\s+", " ", generated[lvl]["en"]).strip(),
                "bn": re.sub(r"\s+", " ", generated[lvl]["bn"]).strip(),
            })

    # Real-life usage & memory tips in Bengali
    chap_clean = chapter.split(":", 1)[1].strip() if ":" in chapter else chapter
    situation_map = {
        "person": f"মানুষ, পেশা বা কারও পরিচয় নিয়ে কথা বলার সময় ({chap_clean}) এই শব্দটি ব্যবহার করবেন।",
        "place": f"ঠিকানা জিজ্ঞাসা করতে, গন্তব্য বলতে বা শহরের কোনো জায়গায় যাওয়ার সময় ({chap_clean}) এটি কাজে লাগবে।",
        "food": f"রেস্তোরাঁয় অর্ডার করতে, সুপারমার্কেটে কেনাকাটা করতে বা খাবারের গল্প করার সময় এটি ব্যবহার করবেন।",
        "transport": f"বাস, ট্রেন, গাড়ি, টিকিট বা ভ্রমণের পরিকল্পনা নিয়ে কথা বলার সময় ({chap_clean}) এটি নিয়মিত ব্যবহৃত হয়।",
        "object": f"দৈনন্দিন প্রয়োজনে কোনো জিনিস চাইতে, খুঁজতে বা ব্যবহারের কথা বলতে ({chap_clean}) এটি ব্যবহার করবেন।",
        "nature": f"প্রকৃতি, আবহাওয়া, পরিবেশ বা বাইরের ভ্রমণের বর্ণনা দেওয়ার সময় ({chap_clean}) এটি কাজে লাগবে।",
        "concept": f"মতামত প্রকাশ করতে, পড়াশোনা, অফিস বা দৈনন্দিন আলোচনায় ({chap_clean}) বিষয়টির কথা বলতে এটি কাজে আসে।",
        "comm": f"কারও সাথে কথা বলা, প্রশ্ন করা, ব্যাখ্যা দেওয়া বা আলোচনার সময় এই ক্রিয়াটি সরাসরি ব্যবহার করতে পারবেন।",
        "motion": f"কোথাও যাওয়া, আসা, ভ্রমণ বা চলাফেরার বর্ণনা দেওয়ার সময় ({chap_clean}) এই ক্রিয়াটি ব্যবহার করবেন।",
        "action": f"দৈনন্দিন কাজকর্ম, পরিকল্পনা বা অভ্যাসের কথা বলার সময় ({chap_clean}) এই ক্রিয়াটি কাজে লাগবে।",
        "language": f"নিজের পরিচয় দেওয়ার সময়, ভাষার দক্ষতা জানাতে বা ইন্টারভিউতে এই শব্দটি ব্যবহার করবেন।",
        "adverb": f"বাক্যে সময়, পরিমাণ বা কারণ বোঝাতে এবং কথাকে আরও সুন্দরভাবে যুক্ত করতে এটি ব্যবহার করবেন।",
        "adj": f"কোনো ব্যক্তি, বস্তু বা পরিস্থিতির গুণ, অবস্থা বা অনুভূতি বর্ণনা করার সময় এটি ব্যবহার করবেন।",
        "phrase": f"দৈনন্দিন জার্মান কথোপকথনে (Spoken German) স্বাভাবিক ও সাবলীলভাবে প্রতিক্রিয়া জানাতে এটি ব্যবহার করবেন।",
    }

    if gram["pos"] == "noun":
        f = noun_forms(gram["article"], bare)
        pl_txt = f" বহুবচন (Plural): {w['plural']}।" if w["plural"] else ""
        mem_tip = f"আর্টিকেল: {gram['article']} ({'পুংলিঙ্গ/Masculine' if gram['article']=='der' else 'স্ত্রীলিঙ্গ/Feminine' if gram['article']=='die' else 'ক্লীবলিঙ্গ/Neuter'})। Akkusativ: {f['acc_def']} / {f['acc_indef']}।{pl_txt}"
    elif gram["pos"] == "verb":
        conj_txt = f" রূপান্তর: ({gram['conj_note']})।" if gram.get("conj_note") else ""
        sep_txt = f" এটি একটি বিচ্ছেদ্য ক্রিয়া (Trennbare Verben) — মূল বাক্যে '{gram['sep_prefix']}' শেষে বসবে।" if gram.get("sep_prefix") else ""
        mem_tip = f"ক্রিয়া (Verb){sep_txt}{conj_txt}"
    elif gram["pos"] == "adj":
        mem_tip = "বিশেষণ/ক্রিয়াবিশেষণ — মনে রাখার জন্য এটির বিপরীত শব্দ বা একটি দৃশ্যের সাথে মিলিয়ে পড়ুন।"
    else:
        mem_tip = "প্রচলিত অভিব্যক্তি (Expression) — পুরো বাক্যাংশটি একসাথে মুখস্থ করে জোরে বলার অভ্যাস করুন।"

    speaking_prompt = pdf_sent["de"]

    return sentences, {
        "situationBn": situation_map.get(sem, f"দৈনন্দিন জার্মান কথোপকথন ও '{chap_clean}' অধ্যায়ে এটি ব্যবহার করবেন।"),
        "memoryTipBn": mem_tip,
        "speakingPrompt": speaking_prompt,
    }

def main():
    raw = json.load(open(RAW_PATH, encoding="utf-8"))
    os.makedirs(PUBLIC_DATA, exist_ok=True)

    index_meta = {"levels": {"A1": [], "A2": [], "B1": []}, "totalWords": 0}
    search_index = []

    for day_obj in raw:
        level = day_obj["level"]
        day = day_obj["day"]
        chapter = day_obj["chapter"]
        words_out = []

        for w in day_obj["words"]:
            wid = w["id"]
            word_str, plural_str = split_unsplit_plural(w["word"], w["plural"])
            w["word"] = word_str
            w["plural"] = plural_str

            # Fix WeasyPrint garbled Bengali if needed
            if w.get("garbledBn"):
                w["bn"] = decode_weasy_bn(w["bn"])
                w["pdfSent"]["bn"] = decode_weasy_bn(w["pdfSent"]["bn"])

            # Fix the 4 missing B1 page-bottom Bengali sentences
            if wid in MISSING_BN_FIXES and not w["pdfSent"]["bn"]:
                w["pdfSent"]["bn"] = MISSING_BN_FIXES[wid]

            # Split any un-parenthesized English translation stuck inside pdfSent.de
            if not w["pdfSent"]["en"] and re.search(r"[.!?]\s+[A-Z]", w["pdfSent"]["de"]):
                parts = re.split(r"(?<=[.!?])\s+(?=[A-ZÄÖÜ])", w["pdfSent"]["de"])
                if len(parts) >= 2:
                    last_part = parts[-1]
                    if re.search(r"\b(the|is|are|was|were|he|she|they|it|his|her|you|many|after|during|this|that|with|from|for|to)\b", last_part.lower()) and not re.search(r"[äöüßÄÖÜ]", last_part):
                        # Find boundary where English starts
                        for split_i in range(1, len(parts)):
                            cand_en = " ".join(parts[split_i:])
                            if re.search(r"\b(the|is|are|was|were|he|she|they|it|his|her|you|many|after|during|this|that|with|from|for|to|of|a|an)\b", cand_en.lower()) and not re.search(r"[äöüßÄÖÜ]", cand_en):
                                w["pdfSent"]["de"] = " ".join(parts[:split_i]).strip()
                                w["pdfSent"]["en"] = cand_en.strip()
                                break

            gram = detect_pos_and_grammar(w["word"], w["plural"], w["en"])
            sem = classify_semantic(gram, w["en"], chapter)
            sentences, usage = build_sentences_and_usage(w, chapter, gram, sem)

            entry = {
                "id": wid,
                "level": level,
                "day": day,
                "num": w["num"],
                "word": w["word"],
                "bare": gram["bare"],
                "article": gram["article"],
                "pos": gram["pos"],
                "plural": w["plural"],
                "conj": gram.get("conj_note", ""),
                "en": w["en"],
                "bn": w["bn"],
                "image": w["image"],
                "sentences": sentences,
                "usage": usage,
            }
            words_out.append(entry)
            search_index.append({
                "id": wid,
                "l": level,
                "d": day,
                "w": w["word"],
                "e": w["en"],
                "b": w["bn"],
            })

        lvl_dir = os.path.join(PUBLIC_DATA, level.lower())
        os.makedirs(lvl_dir, exist_ok=True)
        day_file = os.path.join(lvl_dir, f"day_{day:02d}.json")
        with open(day_file, "w", encoding="utf-8") as f:
            json.dump({
                "level": level,
                "day": day,
                "chapter": chapter,
                "count": len(words_out),
                "words": words_out,
            }, f, ensure_ascii=False)

        index_meta["levels"][level].append({
            "day": day,
            "chapter": chapter,
            "count": len(words_out),
        })
        index_meta["totalWords"] += len(words_out)

    with open(os.path.join(PUBLIC_DATA, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index_meta, f, ensure_ascii=False, indent=1)

    with open(os.path.join(PUBLIC_DATA, "search_index.json"), "w", encoding="utf-8") as f:
        json.dump(search_index, f, ensure_ascii=False)

    print(f"ENRICHED {index_meta['totalWords']} words across 90 day JSONs!")

if __name__ == "__main__":
    main()
