# Rapporteur — WUMUN Committee Console

A modern Model United Nations (MUN) committee management application designed for **WUMUN** in the **Salesforce Lightning Design System 2 (SLDS 2 / Cosmos)** visual style, combining full parity with the WUMUN Excel workbook and Muncoordinated-2–inspired dais ergonomics.

## Features

- **SLDS 2 Cosmos Interface & Dark Mode**: Built with semantic CSS custom properties (`--slds-g-color-*`, `--slds-g-radius-*`), soft rounded cards, pill buttons, and full Light/Dark theme support.
- **Persistent Quorum & Majority Highlights Strip**: Displays live `Present` (`Present + Present & Voting`), `Simple Majority`, `2/3rd Majority`, interactive `Important Question (IQ)` toggle, `POI` stepper, and `Speaker's Time` editor without duplicating cells across tabs.
- **Roll Call & Voting (`Roll Call 261`)**:
  - Track `Present`, `Present and Voting`, and `Absent` delegations.
  - Supports `For`, `For With Rights`, `Against`, `Against With Rights`, `Abstain`, `Abstain With Rights`, and `Pass`, with automatic Rights of Explanation queue and optional `P & V` no-abstention enforcement.
  - **Guided Roll Call Vote** mode with single-keystroke shortcuts (`F`, `Shift+F`, `A`, `Shift+A`, `B`, `Shift+B`, `P`) and Round 2 handling for Passes.
  - Vote History log and optional P5 Veto detection.
- **Resolution & Amendment Speakers Lists (`260`)**:
  - 3-column `FOR` / `AGAINST` / `TO` speaker queues with reorder, quick-add, and active speaker floor tracking.
  - Built-in countdown timer with progress bar, clickable POI pips, and gentle Web Audio end-of-speech chime.
- **Security Council**:
  - Dedicated General Speaker's List with `30s` / `2 POIs` defaults, P5 Veto toggle, and a 1-click 15-Member UNSC preset.
- **Motions & Caucuses**:
  - Automatically ranks motions by disruptiveness and provides dual countdown timers for Moderated and Unmoderated Caucuses.
- **Projector View (`Alt+P`) & Excel Import/Export (`.xlsx`)**:
  - Full-screen delegate display mode and bidirectional `.xlsx` import/export compatible with the WUMUN 4-sheet workbook structure.

## Development

```bash
npm install
npm run dev
npm test
npm run build
```
