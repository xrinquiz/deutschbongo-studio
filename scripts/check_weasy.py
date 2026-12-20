import json

data = json.load(open(r"C:\Users\Arman\.gemini\antigravity\scratch\german-visual-vocab\scripts\raw_vocab.json", encoding="utf-8"))
chars = set()
samples = []
for d in data:
    for w in d["words"]:
        if w["garbledBn"]:
            for s in (w["bn"], w["pdfSent"]["bn"]):
                for ch in s:
                    if not ("\u0980" <= ch <= "\u09ff" or ch in " .,?!:;-()'\"/–—|"):
                        chars.add((ch, hex(ord(ch))))
print("Special/Digit chars in WeasyPrint bn:", sorted(chars))
