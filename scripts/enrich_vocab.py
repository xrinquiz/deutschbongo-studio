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
        is_plural_only = (art == "die" and "(Pl.)" in word) or bare.endswith("Pl.")
        return {
            "pos": "noun",
            "article": art,
            "bare": bare.replace("(Pl.)", "").strip(),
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
    txt = f"{en} {chapter}".lower()
    if gram["pos"] == "noun":
        if any(k in txt for k in ["(m)", "(f)", "female", "male", "person", "worker", "clerk", "agent", "doctor", "teacher", "student", "friend", "colleague", "musician", "singer", "apprentice", "trainee", "soldier", "author", "neighbor", "member", "customer", "guest", "driver", "boss", "chef", "police", "firefighter", "cleaner"]):
            return "person"
        if any(k in txt for k in ["station", "office", "room", "building", "shop", "store", "market", "school", "university", "hospital", "hotel", "restaurant", "café", "park", "city", "town", "country", "village", "street", "place", "center", "centre", "museum", "airport", "hall", "kitchen", "bathroom", "garden", "forest", "beach", "lake", "sea"]):
            return "place"
        if any(k in txt for k in ["food", "bread", "meat", "fish", "fruit", "apple", "mushroom", "soup", "cake", "coffee", "tea", "water", "juice", "milk", "beer", "wine", "cheese", "salad", "meal", "breakfast", "dinner", "lunch", "sugar", "salt", "vegetable", "snack"]):
            return "food"
        if any(k in txt for k in ["car", "train", "bus", "bike", "bicycle", "plane", "flight", "ticket", "ship", "boat", "tram", "subway", "taxi", "vehicle", "traffic", "highway", "road"]):
            return "transport"
        if any(k in txt for k in ["book", "pen", "bag", "key", "phone", "laptop", "computer", "table", "chair", "bed", "window", "door", "net", "glasses", "camera", "card", "letter", "newspaper", "shirt", "shoe", "jacket", "coat", "instrument", "tool", "machine", "device", "ribbon", "checklist"]):
            return "object"
        if any(k in txt for k in ["sky", "sun", "moon", "star", "cloud", "rain", "wind", "snow", "weather", "tree", "flower", "plant", "animal", "dog", "cat", "bird", "fish", "insect", "mushroom", "mountain", "river", "nature", "earth", "fire", "air"]):
            return "nature"
        return "concept"
    if gram["pos"] == "verb":
        if any(k in txt for k in ["speak", "talk", "say", "ask", "answer", "tell", "explain", "describe", "call", "discuss", "repeat", "read", "write", "sign", "interpret", "translate", "suggest"]):
            return "comm"
        if any(k in txt for k in ["go", "come", "drive", "travel", "walk", "run", "fly", "swim", "return", "arrive", "leave", "move", "fall", "climb"]):
            return "motion"
        return "action"
    if gram["pos"] == "adj":
        if any(k in en.lower() for k in ["bulgarian", "german", "english", "indonesian", "italian", "japanese", "russian", "serbian", "turkish", "hungarian", "chinese", "french", "spanish", "arabic", "polish", "portuguese", "dutch", "greek", "korean"]):
            return "language"
        if any(k in en.lower() for k in ["today", "tomorrow", "yesterday", "always", "never", "often", "sometimes", "soon", "at the most", "at least", "therefore", "when", "however", "actually", "already", "still", "perhaps", "maybe", "mostly", "only"]):
            return "adverb"
        return "adj"
    return "phrase"

def make_zu_infinitive(gram: dict) -> str:
    if gram.get("sep_prefix"):
        return f"{gram['sep_prefix']}zu{gram['verb_base']}"
    return f"zu {gram['inf']}"

def cap_first(s: str) -> str:
    return s[0].upper() + s[1:] if s else s

def build_sentences_and_usage(w: dict, chapter: str, gram: dict, sem: str):
    pdf_sent = w["pdfSent"]
    pdf_lvl = pdf_sent["level"]
    bn_meaning = w["bn"]
    en_meaning = w["en"]
    bare = gram["bare"]

    generated = {}

    if gram["pos"] == "noun":
        f = noun_forms(gram["article"], bare)
        if sem == "person":
            generated["A1"] = {
                "de": f"Heute treffe ich {f['acc_indef']}. {cap_first(f['nom_def'])} ist sehr freundlich.",
                "en": f"Today I am meeting a/an {en_meaning}. He/she is very friendly.",
                "bn": f"আজ আমার এক {bn_meaning}-এর সাথে দেখা হচ্ছে। তিনি খুবই বন্ধুত্বপূর্ণ।",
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
                "de": f"Entschuldigung, wo ist {f['nom_def']}? Ich suche {f['acc_def']}.",
                "en": f"Excuse me, where is the {en_meaning}? I am looking for the {en_meaning}.",
                "bn": f"দুঃখিত, {bn_meaning} কোথায়? আমি {bn_meaning} খুঁজছি।",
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
                "de": f"Ich möchte bitte {f['acc_indef']}. Das schmeckt sehr gut.",
                "en": f"I would like a/some {en_meaning}, please. That tastes very good.",
                "bn": f"দয়া করে আমাকে {bn_meaning} দিন। এটি খেতে খুব ভালো।",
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
                "de": f"Heute nehme ich {f['acc_def']}. Das ist sehr praktisch.",
                "en": f"Today I am taking the {en_meaning}. That is very practical.",
                "bn": f"আজ আমি {bn_meaning} ব্যবহার করছি। এটি খুবই সুবিধাজনক।",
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
                "de": f"Hast du {f['acc_indef']}? Ich brauche {f['acc_def']} jetzt.",
                "en": f"Do you have a {en_meaning}? I need the {en_meaning} now.",
                "bn": f"তোমার কাছে কি {bn_meaning} আছে? আমার এখন {bn_meaning} দরকার।",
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
                "de": f"Schau mal, {f['nom_def']} sieht heute wirklich interessant aus.",
                "en": f"Look, the {en_meaning} looks really interesting today.",
                "bn": f"দেখো, আজ {bn_meaning} দেখতে সত্যিই দারুণ লাগছে।",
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
            generated["A1"] = {
                "de": f"{cap_first(f['nom_def'])} ist heute ein wichtiges Thema für uns.",
                "en": f"The {en_meaning} is an important topic for us today.",
                "bn": f"আজ আমাদের জন্য '{bn_meaning}' একটি গুরুত্বপূর্ণ বিষয়।",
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
        if gram["is_reflexive"]:
            generated["A1"] = {
                "de": f"Ich möchte mich heute kurz {inf}.",
                "en": f"I would like to {en_meaning} briefly today.",
                "bn": f"আমি আজ একটু {bn_meaning} চাই।",
            }
            generated["A2"] = {
                "de": f"Wenn ich Zeit habe, kann ich mich in Ruhe {inf}.",
                "en": f"When I have time, I can {en_meaning} in peace.",
                "bn": f"আমার সময় থাকলে আমি শান্তভাবে {bn_meaning} পারি।",
            }
            generated["B2"] = {
                "de": f"In solchen Situationen hilft es weiter, sich bewusst {zu_inf}, bevor man eine Entscheidung trifft.",
                "en": f"In such situations it helps to consciously {en_meaning} before making a decision.",
                "bn": f"এ ধরনের পরিস্থিতিতে কোনো সিদ্ধান্ত নেওয়ার আগে সচেতনভাবে {bn_meaning} অনেক কাজে আসে।",
            }
        else:
            generated["A1"] = {
                "de": f"Ich möchte das heute gern {inf}.",
                "en": f"I would like to {en_meaning} today.",
                "bn": f"আমি আজ এটি {bn_meaning} চাই।",
            }
            generated["A2"] = {
                "de": f"Wir bleiben noch hier, weil wir das heute zusammen {inf} wollen.",
                "en": f"We are still staying here because we want to {en_meaning} together today.",
                "bn": f"আমরা এখনো এখানে আছি কারণ আজ একসাথে আমরা {bn_meaning} চাই।",
            }
            generated["B2"] = {
                "de": f"Je nach Situation kann es sinnvoll sein, gezielt {zu_inf}, statt abzuwarten.",
                "en": f"Depending on the situation, it can make sense to purposefully {en_meaning} instead of waiting.",
                "bn": f"পরিস্থিতি অনুযায়ী অপেক্ষা না করে সচেতনভাবে {bn_meaning} বেশ কার্যকর হতে পারে।",
            }

    elif gram["pos"] == "adj":
        if sem == "language":
            other_lang = "Englisch" if bare == "Deutsch" else "Deutsch"
            generated["A1"] = {
                "de": f"Ich lerne {bare} und spreche schon ein bisschen {bare}.",
                "en": f"I am learning {en_meaning} and already speak a little {en_meaning}.",
                "bn": f"আমি {bn_meaning} শিখছি এবং ইতোমধ্যে একটু একটু {bn_meaning} বলতে পারি।",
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
                "de": f"Im Alltag hört man '{bare}' sehr oft.",
                "en": f"In everyday life you hear '{bare}' ({en_meaning}) very often.",
                "bn": f"দৈনন্দিন কথাবার্তায় '{bare}' ({bn_meaning}) কথাটি খুব বেশি শোনা যায়।",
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
                "de": f"Das ist heute wirklich {bare}.",
                "en": f"That is really {en_meaning} today.",
                "bn": f"আজ এটি সত্যিই খুব {bn_meaning}।",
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
            "de": f"Im Gespräch sagt man oft: „{bare}“.",
            "en": f"In conversation people often say: '{bare}' ({en_meaning}).",
            "bn": f"কথা বলার সময় জার্মানরা প্রায়ই বলে: '{bare}' ({bn_meaning})।",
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
