# Rapporteur — MUN Committee Console

A local-first Model United Nations (MUN) committee management application styled with the **United Nations Visual Identity** (**Roboto / Roboto Condensed / Roboto Mono**, UN Blue `#009EDB`, UN Deep Blue `#00689D`, and UN SDG semantic accents) over warm archival light and obsidian dark backgrounds (see [DESIGN.md](DESIGN.md)).

## One-Click Startup (Chairs & Rapporteurs)

1. **Standalone Windows Executable (`dist-exe/Rapporteur.exe`)**:
   - Build once with `npm run build:exe`.
   - Copy the single **`dist-exe/Rapporteur.exe`** file to any Windows PC or USB drive and double-click it—no Node.js, no installation, and no admin permissions required. It starts a local server (`http://localhost:4173/`) and opens Rapporteur automatically.

2. **Windows Double-Click Batch Launcher (`Start-Rapporteur.bat`)**:
   - Double-click **`Start-Rapporteur.bat`** in the project folder.
   - Automatically builds if needed, launches a local + LAN Wi-Fi server (using Node.js if installed, or built-in Windows PowerShell / `Rapporteur.exe` if Node.js is absent), and opens your browser.

3. **macOS / Linux Double-Click Launcher (`Start-Rapporteur.command`)**:
   - Run `chmod +x Start-Rapporteur.command` once, then double-click to launch via Node.js or Python 3.

4. **Zero-Dependency Portable HTML (`dist-portable/index.html`) & Offline PWA**:
   - Run `npm run build:portable` to generate a single-file HTML bundle at `dist-portable/index.html` for any device/browser, or click **Install App / Add to Home Screen** when served over HTTP/LAN for offline tablet/phone use.

## Second-Screen Projection & Rapporteur Controls

- Click **`Second Screen`** (or press `Alt+P`) to launch the dedicated `#projector` window automatically targeted to your external/second monitor (using the Window Management API with automatic extended-display fallback).
- Use **`Display Controls`** to open the slide-over control panel without leaving your console:
  - Choose the exact projected view (**Follow Active Tab**, **Live Voting Tally**, **Roll Call & Votes**, **Resolution Speakers**, **Amendment Speakers**, **General Speaker's List**, **Motions & Caucus**, or **Hold / Announcement**).
  - Toggle individual projector elements (header, quorum strip, POI & time, active speaker, live timer, POI pips, speaker queues, vote totals, individual delegation votes grid, rights queue).
  - **Freeze Display** while editing queues, trigger a **Hold / Recess Screen**, adjust text scale (`Compact` to `Auditorium`), or push a live **Announcement Banner**.

## Committee Presets & Core Features

- **Blank Committee Default**: Opens clean for custom rosters, `.xlsx` import, or one-click presets:
  - **General Assembly** (30 Member States)
  - **Social Humanitarian** (24 Member States)
  - **Legal Committee** (24 Member States)
  - **Security Council** (15 Member States, P5 Veto tracking enabled)
- **Full WUMUN Excel Parity**: Bidirectional `.xlsx` import/export, Roll Call & Guided Voting (`F`, `Shift+F`, `A`, `Shift+A`, `B`, `Shift+B`, `P`), Resolution & Amendment `FOR`/`AGAINST`/`TO` speakers lists, General Speaker's List, and disruptiveness-sorted Motions & Caucuses.

## Development Commands

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build
npm run build:portable
npm run build:exe
```
