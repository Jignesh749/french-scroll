#!/usr/bin/env python3
"""Turn the class-notes Google Doc (markdown export) into data/feed.json.

Usage: python scripts/build_feed.py notes.md data/feed.json [config.json]

The doc is split into classes by its date lines (e.g. "**14/12/26**").
Inside each class, every line becomes at most one card:
  vocab     "Bonjour - Hello" style pairs
  sentence  a French sentence (with its English, if the notes give one)
  conj      a verb heading followed by its je / tu / il ... forms
  transform "A -> B" rewrites (negatives, questions, imperatives ...)
  table     one row of a table
  rule      a grammar note written in English
  exercise  a "Q." prompt
  link      a video or audio activity
Uppercase headings in the notes (e.g. "LE NEGATIF") become the topics.
"""
import datetime as dt
import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

FR_WORDS = set("""
le la les un une des du de d l au aux je j tu il elle nous vous ils elles on est sont suis es sommes êtes
ai as a avons avez ont et ou mais pas ne n ce c cet cette ces mon ma mes ton ta tes son sa ses notre nos votre vos leur leurs
qui que qu quoi où quand comment pourquoi combien quel quelle quels quelles dans sur sous avec sans pour par chez en
très bien merci bonjour oui non y il-y-a me m te t se s moi toi lui eux aussi alors donc puis ensuite enfin
""".split())
EN_WORDS = set("""
the is are am a an to of my your his her our their you i he she we they it this that these those and in on at
what how why when where who do does did will would can could should be been was were have has had for with from
by as not no yes or but if so than then there here me him them us its which while about into over under
""".split())
PRONOUN_RE = re.compile(r"^(je|j[’']|tu|il|elle|il/elle|nous|vous|ils|elles|ils/elles|on)\b", re.I)
VERB_HEAD_RE = re.compile(r"^([A-Za-zÀ-ÿ’' ]{2,30}?)\s*\((to [^)]{2,40})\)\s*(\[.*\])?\s*$")
DATE_RE = re.compile(r"^\s*\**\s*(\d{1,2})/(\d{1,2})/(\d{2})\s*\**\s*$")
IMG_RE = re.compile(r"!\[[^\]]*\]\[[^\]]*\]|!\[[^\]]*\]\([^)]*\)")
LINK_RE = re.compile(r"\[([^\]]+)\]\((https?://[^)\s]+)\)")
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def load_config(path):
    cfg = {"first_class_date": "2026-11-04", "names": {}, "drop_lines": []}
    if path and Path(path).exists():
        cfg.update(json.loads(Path(path).read_text(encoding="utf-8")))
    # real names to swap out stay private: they come from the NAME_MAP secret, never from the repo
    import os
    if os.environ.get("NAME_MAP"):
        cfg["names"].update(json.loads(os.environ["NAME_MAP"]))
    # lines with personal details to leave out also stay private (DROP_PATTERNS secret)
    cfg["drop_patterns"] = list(cfg.get("drop_patterns", []))
    if os.environ.get("DROP_PATTERNS"):
        cfg["drop_patterns"] += json.loads(os.environ["DROP_PATTERNS"])
    return cfg


def strip_accents(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def clean_line(line):
    line = IMG_RE.sub("", line)
    # struck-through stems (Parl~~er~~) keep the ending; other struck text was crossed out, so drop it
    line = re.sub(r"(?<=[A-Za-zÀ-ÿ])~~(er|ir|re)~~", r"\1", line)
    line = re.sub(r"~~.*?~~", "", line)
    line = line.replace("**", "").replace("__", "")
    line = re.sub(r"\\([\\`*_{}\[\]()#+\-.!<>|~=])", r"\1", line)  # markdown escapes
    line = re.sub(r"\s+", " ", line).strip()
    return line


def score(text):
    words = re.findall(r"[a-zA-ZÀ-ÿ]+", text.lower().replace("’", "'"))
    fr = sum(1 for w in words if w in FR_WORDS)
    en = sum(1 for w in words if w in EN_WORDS)
    fr += 2 * len(re.findall(r"[àâçéèêëîïôûùüÿœ]", text.lower()))
    # one-letter overlaps ("a") shouldn't decide it
    return fr, en


def is_frenchy(text):
    fr, en = score(re.sub(r"\([^)]*\)", " ", text) or text)
    return fr > en


def apply_names(text, names):
    if names:
        alt = "|".join(re.escape(n) for n in names)
        # a run of two or more names in a row is a class roll call, not content
        text = re.sub(rf"(?:\b(?:{alt})\b[ ,]*){{2,}}", "", text, flags=re.I)
    for real, alias in names.items():
        text = re.sub(rf"\b{re.escape(real)}\b", alias, text, flags=re.I)
    return text


def is_heading(line):
    line = re.sub(r"\([^)]*\)", "", line)  # "LES JOURS DE LA SEMAINE (The Days of the Week)"
    letters = [c for c in line if c.isalpha()]
    if len(letters) < 4 or len(line) > 70:
        return False
    upper = sum(1 for c in letters if c.isupper())
    return upper / len(letters) >= 0.8


def pretty_topic(line):
    t = re.sub(r"\s*\((?:contd\.?|cont\.?)\)", "", line, flags=re.I)
    t = re.sub(r"[:\-–]+$", "", t).strip()
    t = t[:1].upper() + t[1:].lower()
    return t


def pair_split(line):
    """Return (left, right, kind) for 'A - B' or 'A -> B' lines."""
    m = re.match(r"^(.+?)\s*(?:->|→)\s*(.+)$", line)
    if m:
        return m.group(1).strip(), m.group(2).strip(), "transform"
    m = re.match(r"^(.+?)\s+[-–—]\s+(.+)$", line)
    if m:
        return m.group(1).strip(), m.group(2).strip(), "pair"
    return None


def card_id(*parts):
    return hashlib.sha1("|".join(parts).encode("utf-8")).hexdigest()[:10]


def parse_table(rows):
    cells = []
    for r in rows:
        parts = [clean_line(c) for c in r.strip().strip("|").split("|")]
        if all(re.fullmatch(r":?-{2,}:?", p) or p == "" for p in parts):
            continue
        cells.append(parts)
    if not cells:
        return []
    header, body = cells[0], cells[1:]
    out = []
    lower_head = [h.lower() for h in header]
    # alternating English / French columns (food table)
    if len(header) >= 4 and len(header) % 2 == 0 and all(
        lower_head[i].startswith("english") and lower_head[i + 1].startswith("french") for i in range(0, len(header), 2)
    ):
        for r in body:
            for i in range(0, len(r) - 1, 2):
                if r[i] and r[i + 1]:
                    out.append({"type": "vocab", "fr": r[i + 1], "en": r[i]})
        return out
    if not any(h for h in header):
        header, body = [], cells
    for r in body:
        if not any(r):
            continue
        fr_cells, en_cells = [], []
        for c in r:
            if not c:
                continue
            (fr_cells if is_frenchy(c) or not re.search(r"[a-z]{3}", c.lower()) or score(c)[1] == 0 else en_cells).append(c)
        if not fr_cells:
            fr_cells, en_cells = en_cells, []
        labels = [h for h in header if h]
        out.append({
            "type": "table",
            "fr": " · ".join(fr_cells),
            "en": " · ".join(en_cells),
            "extra": " · ".join(labels) if labels else "",
        })
    return out


def parse_class(lines, cfg):
    cards, topic = [], None
    i, n = 0, len(lines)
    blocks_to_drop = set()
    # "Corrections:" paragraphs replace the paragraph just before them
    raw = [clean_line(l) for l in lines]
    for k, l in enumerate(raw):
        if l.lower().startswith("corrections"):
            j = k - 1
            while j >= 0 and raw[j] == "":
                j -= 1
            while j >= 0 and raw[j] != "":
                blocks_to_drop.add(j)
                j -= 1
    while i < n:
        rawline = lines[i]
        if rawline.strip().startswith("|"):
            rows = []
            while i < n and lines[i].strip().startswith("|"):
                rows.append(lines[i])
                i += 1
            for c in parse_table(rows):
                c["topic"] = topic
                cards.append(c)
            continue
        line = raw[i]
        i += 1
        if not line or (i - 1) in blocks_to_drop:
            continue
        line = re.sub(r"^corrections\s*:\s*", "", line, flags=re.I)
        if any(d.lower() == line.lower() for d in cfg["drop_lines"]):
            continue
        links = LINK_RE.findall(line)
        if links:
            for title, url in links:
                cards.append({"type": "link", "fr": title, "en": "Listening activity", "url": url, "topic": topic})
            continue
        if re.fullmatch(r"[_\s.]*", line):
            continue
        # verb conjugation block
        m = VERB_HEAD_RE.match(line.split(" [")[0]) if len(line) < 60 else None
        if m:
            forms = []
            j = i
            while j < n and len(forms) < 6:
                nxt = raw[j]
                if not nxt:
                    if forms:
                        break
                    j += 1
                    continue
                if PRONOUN_RE.match(nxt):
                    forms.append(nxt)
                    j += 1
                elif nxt.startswith("[") and not forms:
                    j += 1
                elif nxt.startswith("(") and forms:
                    j += 1
                else:
                    break
            if len(forms) >= 4:
                cards.append({"type": "conj", "fr": m.group(1).strip().capitalize(), "en": m.group(2), "forms": forms, "topic": topic})
                i = j
                continue
            # a bare heading like "Être (to be)" whose forms come later: treat as a sub-heading
        if is_heading(line) and not pair_split(line):
            topic = pretty_topic(line)
            continue
        if is_heading(line) and pair_split(line):  # "GREETINGS - LES SALUTATIONS"
            l, r, _ = pair_split(line)
            topic = pretty_topic(r if is_frenchy(r) else l)
            continue
        bullet = False
        if line.startswith(("- ", "• ", "* ")):
            bullet, line = True, line[2:].strip()
        line = re.sub(r"^\d{1,2}[.)]\s+", "", line)
        if not line:
            continue
        if re.match(r"^(q\.|q:|activité|exercise|traduisez|trouvez|conjuguez|formulez)", line, re.I):
            cards.append({"type": "exercise", "fr": line, "en": "", "topic": topic})
            continue
        ps = pair_split(line)
        if ps and len(line) < 220:
            l, r, kind = ps
            lfr, len_ = score(l)
            rfr, ren = score(r)
            if kind == "transform":
                if is_frenchy(l) or lfr >= len_:
                    cards.append({"type": "transform", "fr": l, "en": r, "topic": topic})
                else:
                    cards.append({"type": "vocab", "fr": r, "en": l, "topic": topic})
                continue
            if (rfr - ren) > (lfr - len_):
                fr, en = r, l
            else:
                fr, en = l, r
            if not (bullet and not is_frenchy(fr)):
                cards.append({"type": "vocab", "fr": fr, "en": en, "topic": topic})
                continue
        if bullet and not is_frenchy(line) and len(line.split()) >= 3:
            cards.append({"type": "rule", "fr": line, "en": "", "topic": topic})
            continue
        if re.match(r"^(note|ex|exceptions?|rule)\b", line, re.I) and not is_frenchy(line) and len(line.split()) >= 4:
            cards.append({"type": "rule", "fr": line, "en": "", "topic": topic})
            continue
        if is_frenchy(line) and len(re.findall(r"\w+", line)) >= 2:
            pieces = [line] if len(line) <= 170 else re.split(r"(?<=[.!?])\s+", line)
            for p in pieces:
                p = p.strip()
                if len(re.findall(r"\w+", p)) < 2:
                    continue
                en = ""
                pm = re.match(r"^(.*?)\s*[(\[]([^()\[\]]*[a-zA-Z][^()\[\]]*)[)\]]\.?\s*([a-z ]*)$", p)
                if pm and len(pm.group(2)) >= 4 and not is_frenchy(pm.group(2)):
                    p, en = pm.group(1).strip(), pm.group(2).strip()
                cards.append({"type": "sentence", "fr": p, "en": en, "topic": topic})
            continue
        if not is_frenchy(line) and score(line)[1] >= 3 and len(line) < 200:
            cards.append({"type": "rule", "fr": line, "en": "", "topic": topic})
    return cards


PERSONAL_RE = re.compile(r"\b(je|j[’']|me|m[’']|moi|mon|ma|mes|nous|notre|nos|tu|toi|ton|ta|tes|vous|votre|vos)\b", re.I)
FREE_TALK = "Vocabulary & phrases"


def is_lesson_content(c):
    """Keep lesson material only. The free-talk part of each class (before its first heading) is
    students talking about their own lives, so from there keep only short word / phrase pairs."""
    if c.get("topic") != FREE_TALK:
        return True
    if c["type"] not in ("vocab", "table"):
        return c["type"] == "link"
    fr = c["fr"]
    if len(fr.split()) > 4 or len(c.get("en", "").split()) > 6:
        return False
    if PERSONAL_RE.search(fr) or re.search(r"\d", fr + c.get("en", "")):
        return False
    # a capitalised word after the first one is usually a person or a place
    if any(w[:1].isupper() for w in fr.split()[1:]):
        return False
    return True


def build(md_text, cfg):
    text = md_text.replace("\r\n", "\n")
    text = re.sub(r"^\[image\d+\]:.*$", "", text, flags=re.M)  # inline base64 images
    text = apply_names(text, cfg["names"])
    lines = text.split("\n")
    classes, cur_date, cur = [], dt.date.fromisoformat(cfg["first_class_date"]), []
    for line in lines:
        m = DATE_RE.match(line.replace("\\", ""))
        if m:
            classes.append((cur_date, cur))
            d, mo, y = map(int, m.groups())
            try:
                cur_date = dt.date(2000 + y, mo, d)
            except ValueError:
                pass
            cur = []
        else:
            cur.append(line)
    classes.append((cur_date, cur))

    all_cards, topics, days = [], [], []
    seen = set()
    for idx, (date, body) in enumerate(c for c in classes if any(l.strip() for l in c[1])):
        label = f"{date.day} {MONTHS[date.month - 1]}"
        cards = parse_class(body, cfg)
        kept = 0
        for c in cards:
            c["fr"] = c["fr"].strip(" -–:")
            if not c["fr"]:
                continue
            key = strip_accents((c["fr"] + "|" + c.get("en", "")).lower())
            if key in seen:
                continue
            seen.add(key)
            c["topic"] = c.get("topic") or FREE_TALK
            if not is_lesson_content(c):
                continue
            blob = " ".join([c["fr"], c.get("en", ""), *c.get("forms", [])])
            if any(re.search(pat, blob, re.I) for pat in cfg["drop_patterns"]):
                continue
            # phone numbers never belong in a public feed
            if re.search(r"(?:\d{2}[ .-]?){4}\d{2}|\d{3}[ .-]\d{3}[ .-]\d{4}", blob):
                continue
            c.update({"class": idx + 1, "date": date.isoformat(), "dateLabel": label})
            c["id"] = card_id(c["date"], c["type"], c["fr"], c.get("en", ""))
            tkey = f"{c['date']}|{c['topic']}"
            if tkey not in topics:
                topics.append(tkey)
            c["topicKey"] = tkey
            all_cards.append(c)
            kept += 1
        if kept:
            days.append({"class": idx + 1, "date": date.isoformat(), "label": label, "cards": kept})
    topic_list = [{"key": t, "date": t.split("|")[0], "name": t.split("|")[1],
                   "label": f"{next(d['label'] for d in days if d['date'] == t.split('|')[0])} · {t.split('|')[1]}",
                   "cards": sum(1 for c in all_cards if c["topicKey"] == t)} for t in topics]
    practice_cards, practice_topics = load_practice()
    return {
        "generated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes"),
        "classes": days,
        "topics": practice_topics + topic_list,
        "cards": practice_cards + all_cards,
    }


def load_practice(path=ROOT / "data" / "practice.json"):
    """Hand-written Croissanté practice packs (quizzes, fill-ins, examples), kept apart from the notes."""
    if not Path(path).exists():
        return [], []
    packs = json.loads(Path(path).read_text(encoding="utf-8"))["packs"]
    cards, topics = [], []
    for pack in packs:
        key = f"practice|{pack['name']}"
        for item in pack["items"]:
            c = {"type": item["type"], "topic": pack["name"], "topicKey": key, "class": 0,
                 "date": "practice", "dateLabel": "Practice", "emoji": pack.get("emoji", "⭐")}
            if item["type"] == "quiz":
                c.update(fr=item["q"], en=item.get("explain", ""), options=item["options"], answer=item["options"][0])
            elif item["type"] == "fill":
                c.update(fr=item["q"], en=item["answer"], full=item.get("full", ""))
            else:
                c.update(fr=item["fr"], en=item.get("en", ""))
            c["id"] = card_id("practice", c["type"], c["fr"], c.get("en", ""))
            cards.append(c)
        topics.append({"key": key, "date": "practice", "name": pack["name"], "label": f"Practice · {pack['name']}",
                       "cards": len(pack["items"]), "emoji": pack.get("emoji", "⭐")})
    return cards, topics


def main():
    src = Path(sys.argv[1])
    out = Path(sys.argv[2])
    cfg = load_config(sys.argv[3] if len(sys.argv) > 3 else ROOT / "config.json")
    feed = build(src.read_text(encoding="utf-8-sig"), cfg)
    if not feed["cards"]:
        sys.exit("No cards parsed: refusing to overwrite the feed.")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(feed, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(feed['cards'])} cards, {len(feed['topics'])} topics, {len(feed['classes'])} classes -> {out}")


if __name__ == "__main__":
    main()
