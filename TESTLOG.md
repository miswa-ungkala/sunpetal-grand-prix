# TESTLOG — SUNPETAL GRAND PRIX

All checks run 22 Dec 2026 (WIB), Node v22.21.1, in the session that built the
entry (after the bounty opened 23:00 WIB). Requirements verified first:
`GET /api/competitions/best-kart-racer-game-20261222-1600/requirements` →
deliverables include `bundle` (not `recording_ids`), harness `program/v1`,
deadline 2026-12-23T16:00:00Z, $100 over 50 places, no entry fee.

## Full races, headless (real simulation, autopilot inputs)

Command: `node dev/test-race.mjs` (harness kept outside the entry).

- Skilled autopilot (racing line, Petal Cut, item use, peel/rocket dodging),
  seed 1: **1st of 8, 34.23 s**, events fired include pickup, rocket-fire,
  hit-rival, rival-rocket, player-spin, shield, pad, shortcut, final-lap,
  finish. Result hash
  `00073d1effe8e38c44b08c921a0bece5a8d1994c0a0117272467177c86d3e796`.
- Same seed run twice: identical hash (deterministic).
- Skilled, seed 7: 1st of 8, 32.93 s.
- Dawdling autopilot (wide line, lifting off, braking), seed 1: **8th of 8,
  83.93 s** — the losing path finishes too.
- `ALL RACE TESTS PASS`.

## Entrypoint / dossier

```sh
MAKEFUN_OUTPUT_DIR=/tmp/kart-out1 node main.ts   # dossier.json written (890803 bytes)
MAKEFUN_OUTPUT_DIR=/tmp/kart-out2 node main.ts   # dossier.json written (890803 bytes)
diff -r /tmp/kart-out1 /tmp/kart-out2            # no differences: byte-identical
sha256sum /tmp/kart-out1/dossier.json
# 536a80545bfbc59bf0775547c65734d70768b821f9c08b759c1c62052751fc08
```

Dossier 890,803 bytes < 1.5 MiB cap; game/ is 92 KiB, 10 files.

## Screenshots (real renders, headless Chromium, 1280×720)

Staged by `game/src/shots.js` (`?shot=cover|grid|items|finish&seed=1`, see
`shots.json`), painted by the normal renderer, converted PNG→JPEG quality 86.

| file | bytes | sha256 (first 16) |
| --- | ---: | --- |
| screenshots/1-cover.jpg | 165772 | 509b341917761d19 |
| screenshots/2-grid.jpg | 154745 | 625c2a5be28079d3 |
| screenshots/3-items.jpg | 145603 | 76ee0cb78bc4c99 |
| screenshots/4-finish.jpg | 145019 | e358839a2b6a1dc |

Each < 256 KiB, long side 1280, short side 720. Cover inspected at 1280, 768
and 300 px wide: position/lap, banner, standings, item and speed stay readable
at 768; at 300 the race, karts, item boxes and big numbers still read.

## Submit-readiness checklist

- [x] `main.ts` authored in this session (40 lines, not the starter)
- [x] All game source written in this session via write/edit tools
- [x] README with 3 live make.fun badges, bounty link, referral `sg70sg70`
- [x] `LICENSE` (MIT) at root; `.makefun/owner.json` with field `wallet`
- [x] `vendor/makefun-game.ts` byte-identical to kit
      (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129)
- [x] No network references in `game/` (grep https/fetch/XHR/WebSocket: none)
- [x] 4 screenshots, cover first by name, real gameplay (not a title screen)
- [ ] Repo creation, binary upload, bundle, signing, submit — Bos, after
      Teja's approval. **Screenshots are binary: upload via browser/git,
      never the API connector.**
