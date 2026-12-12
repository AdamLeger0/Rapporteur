# Rapporteur — MUN Committee Console (DOS Terminal & Web Editions)

A local-first Model United Nations (MUN) committee management application featuring both a **CMD / MS-DOS Terminal Edition** with **United Nations ASCII art** and a **Browser / Web Edition** styled with the United Nations Visual Identity.

## DOS / CMD Terminal Edition (Zero Dependencies)

- **Double-Click Startup**: Run **`Start-Rapporteur.bat`** (or **`Start-Rapporteur-DOS.bat`**) or copy the standalone **`dist-exe/Rapporteur-DOS.exe`** anywhere on Windows—no browser, no Node.js, and no installation required.
- **UN ASCII Art & Classic DOS Aesthetics**:
  - Starts with a full **UN Polar-Projection Emblem ASCII Art** splash screen and `RAPPORTEUR` banner.
  - Press **`F8`** at any time to switch between **UN Obsidian (`Black` + UN Cyan/SDG accents)** and **Classic DOS Blue (`DarkBlue` + Cyan/Yellow)**.
- **Full Parliamentary Features in CMD**:
  - **`F2` Roll Call & Voting**: `P`/`V`/`X` attendance, `F`/`Shift+F`/`A`/`Shift+A`/`B`/`S` voting, `G` Guided Roll Call Vote, `I` Important Question (IQ) toggle, `L` Log vote, `+` Add delegation.
  - **`F3` Resolution Speakers & `F4` Amendment Speakers**: 3-column `FOR` / `AGAINST` / `TO` board, `Space` run/pause timer, `O` POI pips, `Y` yield, `N` next speaker, `Console.Beep` chimes.
  - **`F5` General Speaker's List**: Dedicated GSL queue, timer, P5 veto toggle (`V`), and spoken history.
  - **`F6` Motions & Caucuses**: Disruptiveness-sorted motions queue and dual caucus/speaker countdown timers.
  - **`F7` Setup, Presets & Export**: Load Blank Committee or Presets **A) General Assembly**, **B) Social Humanitarian**, **C) Legal Committee**, **D) Security Council**, and export `.csv` / `.txt` minutes.
  - **`F9` Terminal Projector Window**: Launches a second CMD window (`Rapporteur-DOS.exe --projector`) with giant 5-line ASCII countdown timers, UN emblem hold screen, and customizable widgets/announcement banner.
  - **`F1` Help / `F10` Quit**.

## Web / Browser Edition

- **`Start-Rapporteur-Web.bat`** (or `Start-Rapporteur.command` on macOS/Linux) starts the browser edition (`dist-exe/Rapporteur.exe` or `dist-portable/index.html`) with second-screen browser projection and `.xlsx` import/export.

## Build Commands

```bash
npm run build:dos       # Build dist-exe/Rapporteur-DOS.exe (CMD Terminal Version)
npm run build:exe       # Build dist-exe/Rapporteur.exe (Web Launcher)
npm run build:portable  # Build dist-portable/index.html
npm test                # Run Vitest suite
```
