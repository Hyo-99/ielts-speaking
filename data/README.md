# data/expressions.json

Expressions from the two logs in the Claude project **English**:

- `claude/speaking-200-expressions.md`: the 200 speaking expressions log (entries like `A-01`, `F-01`)
- `claude/daily-expressions-log.md`: the daily expression cards (`- YYYY-MM-DD | theme | expr; expr; ...`)

When the site loads, it adds every item it hasn't imported before to the 표현 bank (IndexedDB in the browser).
Imported ids are remembered in localStorage (`log-expressions-imported`), so an expression deleted from the bank does not come back.
A large import is spread out so that at most 20 new items come up for review per day.

A scheduled task updates this file every 3 days. To do it by hand, follow the same steps.

## Item format

```json
{
  "id": "daily:2026-11-07:busy:i-m-swamped",
  "key": "daily:2026-11-07:busy",
  "origin": "daily",
  "expression": "I'm swamped",
  "type": "vocabulary",
  "register": "casual",
  "meaning_ko": "일에 파묻혀서 정신이 하나도 없어요",
  "nuance_ko": "busy보다 훨씬 강한 '완전 바쁨'이에요.",
  "stress": "I'm SWAMPED",
  "ipa": "",
  "replaces": "busy",
  "example": "I'm absolutely swamped with marking this week.",
  "sourceQuestion": "데일리 카드 2026-11-07 · busy (바쁘다)"
}
```

- `key` names one log entry:
  - 200 log: `200:<code>`, for example `200:F-01`
  - daily log: `daily:<date>:<slug of the English theme word>`, for example `daily:2026-11-23:very` (slug = lowercase, every run of non-alphanumerics becomes `-`)
- `id` = `key` + `:` + slug of `expression`. Never change an existing id: the site uses it to know what it already imported.
- `origin`: `200` or `daily`.
- `type`: one of `chunk | collocation | idiom | phrasal verb | discourse marker | vocabulary`.
- `register`: `casual | neutral | formal`.
- `meaning_ko`: short Korean meaning. It is the prompt in review and speed recall, so expressions from the same daily theme must have **different** meanings that point to the right one.
- `nuance_ko`: one Korean sentence on when to use it or a common mistake.
- `stress`: the expression with stressed syllables in CAPITALS (`it got to the POINT where ~`).
- `ipa`: British-style IPA. Filled for 200-log items, empty for daily items.
- `replaces`: daily items only, the plain English word the card replaces (`busy`, `I think`).
- `example`: one natural example sentence. Use the log's own example when it has one.
- Daily items marked `(tip)` in the log are included as normal items.

## Adding new log entries

1. Read both logs. An entry is new if its `key` is not in this file yet.
2. Append one item per expression for each new entry (for 200-log entries, the expressions in the entry's top table; skip trivial ones like plain `I like something`). Update `updated`.
3. Run `python3 tools/check_expressions.py` and fix anything it reports.
4. Commit and push to `main`. GitHub Pages redeploys and the site imports the new items on next load.
