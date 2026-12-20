import json, re

def decode_weasy_bn(s: str) -> str:
    if not s:
        return s
    # Replace known WeasyPrint Noto-Sans-Bengali ToUnicode broken glyphs
    # Note: '7' and 'Ǭ' are pre-base i-kar (\u09bf) before the next Bengali consonant cluster!
    # 'ǂ' is pre-base e-kar (\u09c7) before the next Bengali consonant cluster!
    # 'ǃ' is pre-base oi-kar (\u09c8) before the next Bengali consonant cluster!
    # '=' is trailing part of e-kar/o-kar
    # '#' is virama/ya-phala artifact
    s = s.replace("বিাংলা", "বাংলা")
    s = s.replace("\x17", "").replace("\x1b", "")

    # Helper: Bengali consonant + optional conjuncts
    C = r"[\u0995-\u09b9\u09dc-\u09df](?:\u09cd[\u0995-\u09b9\u09dc-\u09df])*"

    # 1. Pre-base 7 / Ǭ (i-kar) -> move \u09bf after consonant cluster
    # Also handle 7 followed by space or punctuation safely
    s = re.sub(rf"[7Ǭ]({C})", lambda m: m.group(1) + "\u09bf", s)
    # 2. Pre-base ǃ (oi-kar) -> move \u09c8 after consonant cluster
    s = re.sub(rf"ǃ({C})", lambda m: m.group(1) + "\u09c8", s)
    # 3. Pre-base ǂ (e-kar) followed by cluster + optional '=' + optional 'া'
    # If followed by cluster + '=' + 'া', it's o-kar (\u09cb) or e-kar
    s = re.sub(rf"ǂ({C})=?([\u09be])", lambda m: m.group(1) + "\u09cb", s)
    s = re.sub(rf"ǂ({C})=?", lambda m: m.group(1) + "\u09c7", s)
    # 4. Remaining '=' before or after cluster -> e-kar (\u09c7)
    s = re.sub(rf"=({C})", lambda m: m.group(1) + "\u09c7", s)
    s = s.replace("=", "\u09c7")
    # 5. Cleanup remaining markers
    s = s.replace("7", "\u09bf").replace("Ǭ", "\u09bf").replace("ǂ", "\u09c7").replace("ǃ", "\u09c8")
    s = s.replace("#", "").replace("$", "").replace("&", "").replace(">", "")
    # Collapse duplicate dependent vowels
    s = re.sub(r"([\u09be-\u09cc\u09d7\u0982\u0981\u0983])\1+", r"\1", s)
    # Fix common i+e -> i or e+i artifacts
    s = re.sub(r"\u09bf\u09c7", "\u09bf", s)
    s = re.sub(r"\u09c7\u09bf", "\u09bf", s)
    s = re.sub(r"\u09c7\u09be", "\u09cb", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s

data = json.load(open(r"C:\Users\Arman\.gemini\antigravity\scratch\german-visual-vocab\scripts\raw_vocab.json", encoding="utf-8"))
for d in data:
    if d["words"][0]["garbledBn"]:
        print(f"=== {d['level']} D{d['day']} ===")
        for w in d["words"][:3]:
            print(" ", w["word"], "=>", decode_weasy_bn(w["bn"]), "|", decode_weasy_bn(w["pdfSent"]["bn"]))
