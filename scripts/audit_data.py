import json, os, re

base = r"C:\Users\Arman\.gemini\antigravity\scratch\german-visual-vocab\public\data"
for p in ["a1/day_01.json", "a2/day_01.json", "b1/day_01.json"]:
    d = json.load(open(os.path.join(base, p), encoding="utf-8"))
    print("===", p, d["chapter"], "count:", d["count"])
    for w in d["words"][:3]:
        print("WORD:", w["word"], "| pos:", w["pos"], "| bn:", w["bn"])
        for s in w["sentences"]:
            print("  ", s["level"], f"[{s['source']}]", s["de"], "-->", s["bn"])
        print("   USAGE:", w["usage"]["situationBn"])
        print("   TIP:", w["usage"]["memoryTipBn"])

# Audit all 90 files
issues = []
for lvl in ["a1", "a2", "b1"]:
    for day in range(1, 31):
        d = json.load(open(os.path.join(base, f"{lvl}/day_{day:02d}.json"), encoding="utf-8"))
        for w in d["words"]:
            if not w["word"] or not w["en"] or not w["bn"] or len(w["sentences"]) < 3:
                issues.append(("missing", w["id"]))
            for s in w["sentences"]:
                if not s["de"] or not s["bn"] or "  " in s["de"] or "der der" in s["de"].lower():
                    issues.append(("bad_sent", w["id"], s["level"], s["de"]))
print("AUDIT ISSUES:", len(issues), issues[:10])
