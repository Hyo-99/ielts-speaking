#!/usr/bin/env python3
"""Validate data/expressions.json (the expressions the site imports into the 표현 bank).

Usage: python3 tools/check_expressions.py [path]
Exits non-zero and lists problems if anything is wrong.
"""
import json, re, sys
from collections import Counter

PATH = sys.argv[1] if len(sys.argv) > 1 else "data/expressions.json"
TYPES = {"chunk", "collocation", "idiom", "phrasal verb", "discourse marker", "vocabulary"}
REGISTERS = {"casual", "neutral", "formal"}
REQUIRED = ["id", "key", "origin", "expression", "type", "register", "meaning_ko", "stress", "example", "sourceQuestion"]
KEY_RE = re.compile(r"^(200:[A-Z]-\d{2}|daily:\d{4}-\d{2}-\d{2}:[a-z0-9-]+)$")

data = json.load(open(PATH, encoding="utf-8"))
items = data.get("items", [])
errors = []
ids = Counter(it.get("id") for it in items)
for d, n in ids.items():
    if n > 1:
        errors.append(f"duplicate id: {d}")
for i, it in enumerate(items):
    where = f"#{i} {it.get('expression', '?')!r}"
    for f in REQUIRED:
        if not str(it.get(f, "")).strip():
            errors.append(f"{where}: missing {f}")
    if it.get("type") not in TYPES:
        errors.append(f"{where}: bad type {it.get('type')!r}")
    if it.get("register") not in REGISTERS:
        errors.append(f"{where}: bad register {it.get('register')!r}")
    if it.get("origin") not in {"200", "daily"}:
        errors.append(f"{where}: bad origin {it.get('origin')!r}")
    if not KEY_RE.match(it.get("key", "")):
        errors.append(f"{where}: bad key {it.get('key')!r}")
    elif not it.get("id", "").startswith(it["key"] + ":"):
        errors.append(f"{where}: id must start with key")
    if not re.search(r"[A-Z]{2,}", it.get("stress", "")):
        errors.append(f"{where}: stress needs at least one CAPITALISED stressed syllable")
    if not re.search(r"[가-힣]", it.get("meaning_ko", "")):
        errors.append(f"{where}: meaning_ko should be Korean")

if errors:
    print("\n".join(errors))
    sys.exit(1)
keys = Counter(it["key"] for it in items)
print(f"OK: {len(items)} items from {len(keys)} log entries "
      f"({sum(1 for k in keys if k.startswith('200:'))} from the 200 log, "
      f"{sum(1 for k in keys if k.startswith('daily:'))} daily cards)")
