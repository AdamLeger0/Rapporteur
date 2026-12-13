# Rapporteur — MUN Committee Console (DOS Terminal & Web Editions)

Rapporteur is a local-first Model United Nations (MUN) committee management suite built for **Winthrop University MUN (WUMUN 51)** and standard UN parliamentary procedure. It ships in two complete editions:

1. **DOS / CMD Terminal Edition** (`dist-exe/Rapporteur-DOS.exe`) — A zero-dependency Windows terminal console featuring United Nations Earth + Olive Branch ASCII art and full keyboard-driven dais controls.
2. **Web / Browser Edition** (`dist-exe/Rapporteur.exe` & `dist-portable/index.html`) — A browser-based console styled with the UN Visual Identity (Roboto typography, UN Blue `#009EDB`, SDG semantic palette) over warm archival white and obsidian dark surfaces.

---

## Quick Start

- **Windows (DOS Terminal Default):** Double-click **`Start-Rapporteur.bat`** or **`Start-Rapporteur-DOS.bat`**, or run `dist-exe/Rapporteur-DOS.exe` directly from any folder.
- **Windows (Web / Browser Edition):** Double-click **`Start-Rapporteur-Web.bat`** (runs the standalone `dist-exe/Rapporteur.exe` local server with PowerShell/Node fallbacks) or open **`dist-portable/index.html`** directly in any modern browser.
- **macOS / Linux (Web / Browser Edition):** Run **`Start-Rapporteur.command`**.

---

## WUMUN 51 Presets & Member State Rosters

Both editions start on a **Blank Committee** (`Untitled Committee`) by default and provide official **WUMUN 51** committee presets with exact Winthrop Member State assignments:

| Key | Committee | Delegations | Notes |
| --- | --- | --- | --- |
| `0` | Blank Committee | 0 | Empty committee default |
| `1` | General Assembly | 80 | WUMUN 51 GA roster |
| `2` | Legal Committee | 80 | WUMUN 51 Legal roster |
| `3` | Political & Security | 80 | WUMUN 51 PolSec roster |
| `4` | Social & Humanitarian | 80 | WUMUN 51 SocHum roster |
| `5` | Security Council | 15 | 5 P5 members flagged, P5 Veto tracking ON, 30s default GSL |
| `6` | UNCCD | 40 | UN Convention to Combat Desertification |
| `7` | COPUOS | 38 | Committee on the Peaceful Uses of Outer Space |
| `8` | IMO | 40 | International Maritime Organization |
| `9` | ICJ | 15 | International Court of Justice |

- **193-UN Member State Directory & Alias Auto-Select:** Adding or proposing a delegation supports type-to-filter search with UN alias recognition (for example: `uk` -> `United Kingdom`, `usa` -> `United States`, `drc` -> `Democratic Republic of the Congo`, `rok` -> `Republic of Korea`, `turkey` -> `Turkiye`).
- **Batch Importers:** Import from the WUMUN 51 / All-193 UN checklist, paste lists, or load `.txt`, `.csv`, and `.xlsx` rosters.

---

## Parliamentary Features (DOS & Web)

### 1. Roll Call, Quorum & Voting (`F2` in DOS)
- **Attendance Statuses:** Mark individual delegations as **Present (`P`)**, **Present & Voting (`V`)**, or **Absent (`X`)**, use **Guided Roll Call Attendance (`C`)** (auto-advancing alphabetically with `Backspace` to step back), or use bulk **All Present** / **All Absent** actions.
- **Abstentions Reduce Voting Thresholds:** Under UN / MUN voting rules, abstentions are excluded from the voting pool (`Effective Voting = Total Present - Abstentions`). As abstentions are cast, both **Simple Majority** (`floor(EffectiveVoting / 2) + 1`) and **2/3rd Majority** (`ceil(2 * EffectiveVoting / 3)`) decrease automatically across the quorum ledger and vote results panel. An all-abstain vote (`EffectiveVoting = 0`) fails rather than passing on zero votes.
- **Guided Roll Call Vote (`G`):** Walks present delegations through Round 1 and any Round 2 **Pass** votes (`F` For, `Shift+F` For with Rights, `A` Against, `Shift+A` Against with Rights, `B` Abstain, `Shift+B` Abstain with Rights, `S`/`P` Pass).
- **Important Question (`I`) & P5 Veto Tracking:** Toggle `Important Question` to switch required thresholds between Simple Majority and 2/3rd Majority; flags `VETOED` when P5 Veto Tracking is active and a P5 member votes Against.
- **Enforce P&V No-Abstain & Vote History (`L`):** Prevents Present & Voting delegations from abstaining when enabled, collects Rights of Explanation, and logs finalized votes into Vote History.

### 2. Resolution & Amendment Speakers (`F3` & `F4` in DOS)
- **Three-Column Stance Board (`FOR` / `AGAINST` / `TO`):** Add, reorder (`U`/`D`), remove (`Del`), or advance speakers.
- **`FOR -> AGAINST -> TO` (Repeat) Rotation:** Advancing the speakers list (`N` in DOS, **Call Next** in Web) automatically cycles **FOR -> AGAINST -> TO -> FOR** (repeating), skipping empty columns and marking the upcoming column with `[NEXT]`.
- **Slot `0` Active Speaker vs. Queued Speakers:** The speaker currently on the floor is pinned in a high-contrast **`0. [SPEAKING]` / `0. [ON FLOOR]`** banner above a **`UP NEXT`** divider so slot `0` cannot be confused with cursor selection on queued speakers `1.`, `2.`, etc.
- **Customizable Speaker Time, POIs & Yields:** Enter arbitrary speaker durations (`30`, `1:45`, `90s`, `2m`), increment POI pips (`O`), adjust live timer `+10s`/`-10s` (`]`/`[`), or press **`Y` (Yield)** to yield remaining time to the Chair, Questions (POIs), Comments, Finish Speech, or transfer remaining time to another delegation (removing them from the pending queues).
- **Recently Spoken (Last 5):** Shows the 5 most recent speakers and their yield notes. Press **`H`** in DOS to clear the on-screen Recently Spoken display without erasing permanent Session Minutes.

### 3. General Speaker's List (`F5` in DOS)
- Manages the main committee speaker queue with the same **Slot `0. [SPEAKING]` / `UP NEXT`** separation, customizable timer, POIs, Yields, P5 Veto toggle (`V`), and **Recently Spoken (Last 5)** with **`H`** to clear the display list.

### 4. Motions & Caucuses (`F6` in DOS)
- **Disruptiveness Ordering:** Automatically sorts pending motions from most disruptive to least disruptive, including **Custom Motions** with dais-configured disruptiveness priority (`1`–`10`).
- **Pending Vote Queue & Decided Log:** Keeps pending motions (`[VOTE]`) separated from decided (`[PASS]`/`[FAIL]`) history, with controls to clear decided motions (`X`) or clear all (`C`).
- **Active Caucus & Speaker Timers:** Passing a Moderated or Unmoderated Caucus starts dual caucus total + individual speaker countdown timers with optional audio chimes.

### 5. Real-Time Chronological Session Minutes & Export Notifications
- **Live Chronological Recording (DOS):** Every committee event—session startup, preset switches, delegation additions/imports, completed roll calls, quorum/rule changes, speakers called, speakers finished/yielded, POIs used, votes logged/reset, motions proposed/passed/failed, caucuses started/ended, timer expiries, and undos—is appended with a timestamp to `SessionMinutes`.
- **Instant Download & Location Notification:**
  - **DOS:** Press **`Ctrl+E`** from any tab (or `F7` -> `[M] Export Minutes` / `[X] Export CSV`) to write a timestamped file (`<Committee>_Minutes_YYYYMMDD_HHMMSS.txt` or `_RollCall_YYYYMMDD_HHMMSS.csv`) directly to your user **`Downloads`** folder (falling back to the app folder if `Downloads` is unavailable). An on-screen **`EXPORT / DOWNLOAD COMPLETE`** modal displays the exact file name, folder, full path, timestamp, and event count, with `[O]` to reveal the file in Windows Explorer and `[V]` to open it.
  - **Web:** Click **Minutes .txt**, **Export .xlsx**, or **Export JSON Backup** in the header or Settings modal to trigger an immediate browser download to your **Downloads** folder, accompanied by a confirmation toast showing the downloaded file name and timestamp.

### 6. Second-Screen Projection, Undo & Themes
- **Second-Screen Projection (`F9` in DOS, `Alt+P` in Web):** Opens a dedicated delegate projector view (a second CMD window via `Rapporteur-DOS.exe --projector`, or a multi-screen targeted `#projector` popup on external displays in Web) with live date/time, freeze/hold screen toggles, scene overrides, customizable widget visibility, and announcement banners.
- **Quick Undo (`Ctrl+Z`):** Reverts recent dais actions (30 steps in DOS, 40 steps in Web).
- **Themes (`F8` in DOS, Header Sun/Moon in Web):** Switch between **UN Obsidian** (`Black` + UN Cyan/SDG accents) and **Classic DOS Blue** (`DarkBlue` + Cyan/Yellow) in DOS, or **Archival White** and **Obsidian Dark** in Web.

---

## DOS Keyboard Reference

| Context | Keybindings |
| --- | --- |
| **Global** | `F1` Help, `F2` Roll Call, `F3` Resolution Speakers, `F4` Amendment Speakers, `F5` GSL, `F6` Motions, `F7` Setup/Presets, `F8` Theme, `F9` Projector, `Ctrl+E` Download Minutes (.txt), `Ctrl+Z` Undo, `F10` Quit |
| **Roll Call (`F2`)** | `C` Guided Attendance, `G` Guided Vote, `P`/`V`/`X` Present / P&V / Absent, `F`/`Shift+F` For / w/R, `A`/`Shift+A` Against / w/R, `B`/`Shift+B` Abstain / w/R, `S` Pass, `+` Auto-Select Add, `M` Import 193 UN Directory/File, `L` Log Vote, `I` Toggle IQ, `R` Reset Votes, `Ctrl+P` All Present, `Ctrl+X` All Absent |
| **Speakers (`F3`/`F4`/`F5`)** | `Up`/`Down`/`Left`/`Right` Select, `+` Auto-Select Add, `Enter` Call Selected, `N` Rotate Next (`For -> Against -> To` on `F3`/`F4`, top of queue on `F5`), `Space` Run/Pause, `S` Custom Time, `T` Reset Timer, `]`/`[` `+10s`/`-10s`, `O` POI Pip, `Y` Yield Menu, `H` Clear On-Screen Recently Spoken, `U`/`D` Reorder, `Del` Remove, `C` Clear Queue, `V` P5 Veto (`F5`) |
| **Motions (`F6`)** | `+` Propose Motion, `P`/`Enter` Pass, `F` Fail, `Space` Run/Pause Caucus, `K` Run/Pause Caucus Speaker, `N` Next Caucus Speaker, `E` End Caucus, `X` Clear Decided, `C` Clear All |

---

## Build & Test Commands

```bash
npm run build:dos       # Compile dist-exe/Rapporteur-DOS.exe (.NET 4.x csc.exe)
npm run build:exe       # Build Web dist/ and dist-exe/Rapporteur.exe
npm run build:portable  # Build single-file dist-portable/index.html
npm run build           # TypeScript check + Vite Web production build
npm test                # Run Vitest unit suite (src/utils/calculations.test.ts)
```
