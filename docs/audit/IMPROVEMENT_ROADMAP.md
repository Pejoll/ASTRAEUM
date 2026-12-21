# ASTRAEUM — Remaining Engineering & Polish Roadmap

> **Status (2026-12-22):** All engineering audit fixes (`AST-001`–`AST-021`), all Priority 6 Release / Passive Desktop / Polish items (#1–#9), full NORAD SGP4 ISS tracking (`satellite.js`), Phase 10 core/UI unit tests (`19/19` passing), and live multi-aspect visual QA (`32:9`, `9:16` portrait, `16:9` at `textscale=1.3` + Bahasa Melayu) are **complete**.

Only one hardware-specific profiling check remains open:

- [ ] **Intel UHD iGPU Hardware Profiling (`AST-015`):** On a machine actively running Wallpaper Engine on the integrated Intel UHD GPU (not discrete RTX GPU), check Windows Task Manager GPU 3D % for `balanced` mode to confirm whether the 13 dynamic drop-shadow clones stay comfortably under budget.
