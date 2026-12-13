using System;
using System.Collections.Generic;

namespace RapporteurDos
{
    public class UiContext
    {
        public DosTab ActiveTab { get; set; }
        public int RollSelectedIndex { get; set; }
        public int RollScroll { get; set; }
        public bool GuidedAttendanceActive { get; set; }
        public int GuidedAttendanceIndex { get; set; }
        public bool GuidedVoteActive { get; set; }

        public int StanceCol { get; set; } // 0=FOR, 1=AGAINST, 2=TO
        public int[] StanceIdx { get; set; }

        public int GslIdx { get; set; }
        public int MotionIdx { get; set; }

        public string ActiveModal { get; set; } // "", "HELP", "SETUP", "PROJ", "ADD_DEL", "ADD_SPK", "ADD_MOT", "LOG_VOTE"
        public string StatusNotice { get; set; }

        // Timer states
        public int ResRemaining { get; set; }
        public bool ResRunning { get; set; }
        public int AmdRemaining { get; set; }
        public bool AmdRunning { get; set; }
        public int GslRemaining { get; set; }
        public bool GslRunning { get; set; }

        public bool HasCaucus { get; set; }
        public string CaucusTopic { get; set; }
        public string CaucusProposer { get; set; }
        public MotionType CaucusType { get; set; }
        public int CaucusRemaining { get; set; }
        public bool CaucusRunning { get; set; }
        public int CaucusSpkDuration { get; set; }
        public int CaucusSpkRemaining { get; set; }
        public bool CaucusSpkRunning { get; set; }

        public UiContext()
        {
            ActiveTab = DosTab.RollCall;
            StanceIdx = new int[3];
            ActiveModal = "";
            StatusNotice = "Ready.";
        }
    }

    public static class Views
    {
        public static void RenderSplash(ScreenBuffer sb, bool hasSaved)
        {
            sb.Clear();
            DosPalette pal = sb.Palette;
            int w = sb.Width;
            int h = sb.Height;

            sb.DrawBox(1, 0, w - 2, h, " UNITED NATIONS MODEL CONFERENCE // DOS TERMINAL EDITION ", pal.UnBlueFg, pal.CanvasBg, true, false);

            int y = 2;
            for (int i = 0; i < AsciiArt.UnEmblem.Length; i++)
            {
                sb.DrawCentered(2, y + i, w - 4, AsciiArt.UnEmblem[i], pal.UnBlueFg, pal.CanvasBg);
            }
            y += AsciiArt.UnEmblem.Length + 1;

            for (int i = 0; i < AsciiArt.RapporteurBanner.Length; i++)
            {
                sb.DrawCentered(2, y + i, w - 4, AsciiArt.RapporteurBanner[i], pal.TextFg, pal.CanvasBg);
            }
            y += AsciiArt.RapporteurBanner.Length + 1;

            sb.DrawCentered(2, y, w - 4, "PARLIAMENTARY CHAIRING & COMMITTEE CONSOLE  [MS-DOS / CMD INTERFACE]", pal.UnBlueFg, pal.CanvasBg);
            y += 2;

            int boxW = Math.Min(74, w - 8);
            int boxX = (w - boxW) / 2;
            int boxH = Math.Min(11, h - y - 2);
            if (boxH >= 7)
            {
                sb.DrawBox(boxX, y, boxW, boxH, "SELECT COMMITTEE TO INITIALIZE", pal.BorderFg, pal.PanelBg, false, true);
                sb.DrawText(boxX + 3, y + 2, "[Enter]  Blank Committee (Start Empty)", pal.TextFg, pal.PanelBg);
                sb.DrawText(boxX + 3, y + 3, "[A]      General Assembly (193 Member States, 60s GSL)", pal.TextFg, pal.PanelBg);
                sb.DrawText(boxX + 3, y + 4, "[B]      Social Humanitarian - SOCHUM (24 Member States)", pal.TextFg, pal.PanelBg);
                sb.DrawText(boxX + 3, y + 5, "[C]      Legal Committee - Sixth Comm. (24 Member States)", pal.TextFg, pal.PanelBg);
                sb.DrawText(boxX + 3, y + 6, "[D]      Security Council (15 Members, P5 Veto Enabled)", pal.ToFg, pal.PanelBg);
                if (hasSaved && boxH >= 9)
                {
                    sb.DrawText(boxX + 3, y + 7, "[R]      Resume Last Saved Session", pal.ForFg, pal.PanelBg);
                }
                if (boxH >= 10)
                {
                    sb.DrawText(boxX + 3, y + 8, "[F8]     Toggle Theme   |   [Q] Quit", pal.MutedFg, pal.PanelBg);
                }
            }
        }

        public static void RenderMainShell(ScreenBuffer sb, CommitteeDosState state, UiContext ui)
        {
            sb.Clear();
            DosPalette pal = sb.Palette;
            int w = sb.Width;
            int h = sb.Height;

            // 1. Top Menu Bar (Row 0)
            sb.FillRect(0, 0, w, 1, ' ', pal.ActiveFg, pal.HeaderBg);
            string[] menuItems = new string[]
            {
                "F1:Help",
                "F2:RollCall",
                "F3:ResSpk",
                "F4:AmdSpk",
                "F5:GSL",
                "F6:Motions",
                "F7:Setup",
                "F8:Theme",
                "F9:Proj",
                "F10:Quit"
            };
            int mx = 1;
            for (int i = 0; i < menuItems.Length; i++)
            {
                bool isCurrentTab =
                    (i == 1 && ui.ActiveTab == DosTab.RollCall) ||
                    (i == 2 && ui.ActiveTab == DosTab.Resolution) ||
                    (i == 3 && ui.ActiveTab == DosTab.Amendment) ||
                    (i == 4 && ui.ActiveTab == DosTab.GeneralSpeakers) ||
                    (i == 5 && ui.ActiveTab == DosTab.Motions);

                ConsoleColor fg = isCurrentTab ? ConsoleColor.White : ConsoleColor.Black;
                ConsoleColor bg = isCurrentTab ? ConsoleColor.DarkBlue : pal.HeaderBg;
                string item = " " + menuItems[i] + " ";
                if (mx + item.Length < w)
                {
                    sb.DrawText(mx, 0, item, fg, bg);
                    mx += item.Length + 1;
                }
            }

            // 2. Persistent Quorum & Debate Ledger Strip (Rows 1..3)
            AttendanceCounts att = Calculations.CountAttendance(state.Delegations);
            int maj = Calculations.CalculateSimpleMajority(att.TotalPresent);
            int twoThirds = Calculations.CalculateTwoThirds(att.TotalPresent);
            int curPoi = GetActivePoi(state, ui.ActiveTab);
            int curTime = GetActiveSpeakerTime(state, ui.ActiveTab);

            sb.DrawBox(0, 1, w, 3, state.CommitteeName + " — " + state.SessionLabel, pal.UnBlueFg, pal.PanelBg, true, false);
            string ledger =
                " PRESENT: " + att.TotalPresent + " (" + att.PresentOnly + "P/" + att.PresentAndVoting + "PV)" +
                "  |  MAJ: " + maj +
                "  |  2/3: " + twoThirds +
                "  |  IQ: " + (state.ImportantQuestion ? "YES (2/3)" : "NO (MAJ) ") +
                "  |  POI: " + curPoi +
                "  |  TIME: " + Calculations.FormatTime(curTime);
            sb.DrawText(1, 2, Calculations.Truncate(ledger, w - 2), state.ImportantQuestion ? pal.ToFg : pal.TextFg, pal.PanelBg);

            // 3. Body Area (Row 4 .. h-2)
            int bodyTop = 4;
            int bodyHeight = h - 5;
            if (ui.ActiveTab == DosTab.RollCall)
            {
                RenderRollCallView(sb, state, ui, bodyTop, bodyHeight);
            }
            else if (ui.ActiveTab == DosTab.Resolution || ui.ActiveTab == DosTab.Amendment)
            {
                RenderStanceView(sb, state, ui, bodyTop, bodyHeight);
            }
            else if (ui.ActiveTab == DosTab.GeneralSpeakers)
            {
                RenderGslView(sb, state, ui, bodyTop, bodyHeight);
            }
            else if (ui.ActiveTab == DosTab.Motions)
            {
                RenderMotionsView(sb, state, ui, bodyTop, bodyHeight);
            }

            // 4. Bottom Status / Hotkey Bar (Row h-1)
            sb.FillRect(0, h - 1, w, 1, ' ', ConsoleColor.Black, pal.HeaderBg);
            string hints = GetContextHints(ui);
            string statusRight = " " + ui.StatusNotice + " ";
            sb.DrawText(1, h - 1, Calculations.Truncate(hints, Math.Max(10, w - statusRight.Length - 2)), ConsoleColor.Black, pal.HeaderBg);
            if (w > statusRight.Length + 10)
            {
                sb.DrawText(w - statusRight.Length - 1, h - 1, statusRight, ConsoleColor.DarkBlue, pal.HeaderBg);
            }

            // 5. Modal Overlay (if active)
            if (!string.IsNullOrEmpty(ui.ActiveModal))
            {
                RenderModal(sb, state, ui);
            }
        }

        private static void RenderRollCallView(ScreenBuffer sb, CommitteeDosState state, UiContext ui, int top, int height)
        {
            DosPalette pal = sb.Palette;
            int w = sb.Width;
            int rightW = Math.Min(40, Math.Max(32, w / 3));
            int leftW = w - rightW;

            // Left: Delegation Roster & Roll Call Table
            sb.DrawBox(0, top, leftW, height, "ROLL CALL & VOTING ROSTER", pal.BorderFg, pal.PanelBg, false, false);

            if (state.Delegations.Count == 0)
            {
                int cy = top + 3;
                sb.DrawText(3, cy, "BLANK COMMITTEE — NO DELEGATIONS YET", pal.UnBlueFg, pal.PanelBg);
                sb.DrawText(3, cy + 2, "Press [+] to add a Member State, [M] to import from 193 UN states, or pick a preset:", pal.TextFg, pal.PanelBg);
                sb.DrawText(3, cy + 4, "  [A] General Assembly (193 Member States)", pal.TextFg, pal.PanelBg);
                sb.DrawText(3, cy + 5, "  [B] Social Humanitarian (24)", pal.TextFg, pal.PanelBg);
                sb.DrawText(3, cy + 6, "  [C] Legal Committee (24)", pal.TextFg, pal.PanelBg);
                sb.DrawText(3, cy + 7, "  [D] Security Council (15, P5 Veto)", pal.ToFg, pal.PanelBg);
                sb.DrawText(3, cy + 8, "  [M] Open 193-State Directory / File Importer", pal.ForFg, pal.PanelBg);
            }
            else
            {
                int bannerRows = 0;

                if (ui.GuidedAttendanceActive)
                {
                    int attIdx = Math.Max(0, Math.Min(ui.GuidedAttendanceIndex, state.Delegations.Count - 1));
                    ui.RollSelectedIndex = attIdx;
                    Delegation attTarget = state.Delegations[attIdx];
                    bannerRows = 2;
                    sb.FillRect(1, top + 1, leftW - 2, 2, ' ', pal.ActiveFg, pal.ActiveBg);
                    sb.DrawText(2, top + 1, "ROLL CALL ATTENDANCE (" + (attIdx + 1) + "/" + state.Delegations.Count + "): " + attTarget.Name, pal.ActiveFg, pal.ActiveBg);
                    sb.DrawText(2, top + 2, "[P]Present  [V]P&V  [X]Absent  [Bksp]Back  [C/Esc]Stop", pal.ActiveFg, pal.ActiveBg);
                }
                else if (ui.GuidedVoteActive)
                {
                    Delegation target = FindNextGuidedDelegation(state.Delegations);
                    if (target != null)
                    {
                        bannerRows = 2;
                        sb.FillRect(1, top + 1, leftW - 2, 2, ' ', pal.ActiveFg, pal.ActiveBg);
                        sb.DrawText(2, top + 1, "GUIDED VOTE: " + target.Name + (target.Vote == VoteChoice.Pass ? " [ROUND 2]" : ""), pal.ActiveFg, pal.ActiveBg);
                        sb.DrawText(2, top + 2, "[F]For [Shift+F]ForR [A]Ag [Shift+A]AgR [B]Abs [S]Pass [G]Stop", pal.ActiveFg, pal.ActiveBg);
                    }
                }

                int headerY = top + 1 + bannerRows;
                sb.DrawText(2, headerY, "MEMBER STATE", pal.MutedFg, pal.PanelBg);
                sb.DrawText(Math.Max(22, leftW - 24), headerY, "ATTEND", pal.MutedFg, pal.PanelBg);
                sb.DrawText(Math.Max(31, leftW - 14), headerY, "VOTE", pal.MutedFg, pal.PanelBg);
                sb.DrawHLine(1, headerY + 1, leftW - 2, '─', pal.BorderFg, pal.PanelBg);

                int rowsStart = headerY + 2;
                int visibleRows = Math.Max(1, (top + height - 1) - rowsStart);
                if (ui.RollSelectedIndex < ui.RollScroll) ui.RollScroll = ui.RollSelectedIndex;
                if (ui.RollSelectedIndex >= ui.RollScroll + visibleRows) ui.RollScroll = ui.RollSelectedIndex - visibleRows + 1;
                if (ui.RollScroll < 0) ui.RollScroll = 0;

                for (int r = 0; r < visibleRows; r++)
                {
                    int idx = ui.RollScroll + r;
                    if (idx >= state.Delegations.Count) break;
                    Delegation d = state.Delegations[idx];
                    int rowY = rowsStart + r;
                    bool sel = idx == ui.RollSelectedIndex;

                    ConsoleColor rowBg = sel ? pal.ActiveBg : pal.PanelBg;
                    ConsoleColor rowFg = sel ? pal.ActiveFg : (d.Attendance == AttendanceStatus.Absent ? pal.MutedFg : pal.TextFg);
                    sb.FillRect(1, rowY, leftW - 2, 1, ' ', rowFg, rowBg);

                    string prefix = (sel ? ">" : " ") + d.Name + (state.EnableP5Veto && d.IsP5 ? " [P5]" : "");
                    sb.DrawText(2, rowY, Calculations.Truncate(prefix, Math.Max(10, leftW - 27)), rowFg, rowBg);

                    string attStr = d.Attendance == AttendanceStatus.Present ? "PRES"
                        : d.Attendance == AttendanceStatus.PresentAndVoting ? "P & V" : "ABS ";
                    ConsoleColor attFg = sel ? pal.ActiveFg
                        : d.Attendance == AttendanceStatus.Present ? pal.ForFg
                        : d.Attendance == AttendanceStatus.PresentAndVoting ? pal.UnBlueFg : pal.MutedFg;
                    sb.DrawText(Math.Max(22, leftW - 24), rowY, attStr, attFg, rowBg);

                    string voteStr = d.Attendance == AttendanceStatus.Absent ? "---" : Calculations.VoteShortLabel(d.Vote);
                    ConsoleColor voteFg = sel ? pal.ActiveFg : VoteColor(d.Vote, pal);
                    sb.DrawText(Math.Max(31, leftW - 14), rowY, voteStr, voteFg, rowBg);
                }
            }

            // Right: Tally + Rights + Key + History
            VoteTallyResult tally = Calculations.CalculateVoteTallies(state);
            int tallyH = Math.Min(11, height);
            sb.DrawBox(leftW, top, rightW, tallyH, "VOTING RESULTS", pal.BorderFg, pal.PanelBg, false, false);

            ConsoleColor outcomeColor = tally.Outcome == "PASSED" ? pal.ForFg
                : (tally.Outcome == "FAILED" || tally.Outcome == "VETOED") ? pal.AgainstFg
                : pal.UnBlueFg;
            sb.DrawCentered(leftW + 1, top + 1, rightW - 2, "[ " + tally.Outcome + " ]", outcomeColor, pal.PanelBg);

            sb.DrawText(leftW + 2, top + 2, "For:     " + tally.TotalFor, pal.ForFg, pal.PanelBg);
            sb.DrawText(leftW + 2, top + 3, "Against: " + tally.TotalAgainst, pal.AgainstFg, pal.PanelBg);
            sb.DrawText(leftW + 2, top + 4, "Abstain: " + tally.TotalAbstain, pal.ToFg, pal.PanelBg);
            sb.DrawText(leftW + 2, top + 5, "Cast:    " + tally.TotalCast + "   Req: " + tally.RequiredToPass, pal.TextFg, pal.PanelBg);

            if (tallyH >= 8)
            {
                sb.DrawProgressBar(leftW + 2, top + 6, rightW - 4, tally.TotalFor, tally.RequiredToPass, pal.ForFg, pal.MutedFg, pal.PanelBg);
            }
            if (tallyH >= 10)
            {
                sb.DrawText(leftW + 2, top + 8, "[L] Log Vote  [R] Reset Votes", pal.MutedFg, pal.PanelBg);
                if (tally.VetoedBy.Count > 0)
                {
                    sb.DrawText(leftW + 2, top + 9, Calculations.Truncate("VETO: " + string.Join(", ", tally.VetoedBy.ToArray()), rightW - 4), pal.AgainstFg, pal.PanelBg);
                }
            }

            int remTop = top + tallyH;
            int remH = height - tallyH;
            if (remH >= 5)
            {
                string boxTitle = tally.RightsQueue.Count > 0 ? "RIGHTS OF EXPLANATION (" + tally.RightsQueue.Count + ")" : "WUMUN KEY & HISTORY";
                sb.DrawBox(leftW, remTop, rightW, remH, boxTitle, pal.BorderFg, pal.PanelBg, false, false);

                if (tally.RightsQueue.Count > 0)
                {
                    for (int i = 0; i < tally.RightsQueue.Count && i < remH - 2; i++)
                    {
                        RightsEntry re = tally.RightsQueue[i];
                        sb.DrawText(leftW + 2, remTop + 1 + i, Calculations.Truncate((i + 1) + ". " + re.Name + " (" + Calculations.VoteShortLabel(re.Vote) + ")", rightW - 4), pal.TextFg, pal.PanelBg);
                    }
                }
                else
                {
                    sb.DrawText(leftW + 2, remTop + 1, "P=Pres  V=P&V  X=Abs  I=IQ", pal.MutedFg, pal.PanelBg);
                    sb.DrawText(leftW + 2, remTop + 2, "F=For  A=Ag  B=Abs  S=Pass", pal.MutedFg, pal.PanelBg);
                    if (remH >= 6 && state.VoteHistory.Count > 0)
                    {
                        sb.DrawHLine(leftW + 1, remTop + 3, rightW - 2, '─', pal.BorderFg, pal.PanelBg);
                        for (int i = 0; i < state.VoteHistory.Count && i < remH - 5; i++)
                        {
                            VoteRecord vr = state.VoteHistory[i];
                            string tag = vr.Vetoed ? "VETO" : (vr.Passed ? "PASS" : "FAIL");
                            sb.DrawText(leftW + 2, remTop + 4 + i, Calculations.Truncate("[" + tag + "] " + vr.Title, rightW - 4), vr.Passed && !vr.Vetoed ? pal.ForFg : pal.AgainstFg, pal.PanelBg);
                        }
                    }
                }
            }
        }

        private static void RenderStanceView(ScreenBuffer sb, CommitteeDosState state, UiContext ui, int top, int height)
        {
            DosPalette pal = sb.Palette;
            int w = sb.Width;
            bool isRes = ui.ActiveTab == DosTab.Resolution;
            StanceListState list = isRes ? state.ResolutionList : state.AmendmentList;
            int remaining = isRes ? ui.ResRemaining : ui.AmdRemaining;
            bool running = isRes ? ui.ResRunning : ui.AmdRunning;

            // Active Speaker Timer Strip (5 rows)
            int timerH = 5;
            sb.DrawBox(0, top, w, timerH, list.Title.ToUpperInvariant() + " — FLOOR TIMER", pal.UnBlueFg, pal.PanelBg, false, false);

            string spkName = list.ActiveSpeaker != null ? list.ActiveSpeaker.DelegationName + " [" + list.ActiveSpeaker.Stance.ToString().ToUpperInvariant() + "]" : "(Floor Open — select a queue and press Enter)";
            ConsoleColor spkFg = list.ActiveSpeaker == null ? pal.MutedFg
                : list.ActiveSpeaker.Stance == SpeakerStance.For ? pal.ForFg
                : list.ActiveSpeaker.Stance == SpeakerStance.Against ? pal.AgainstFg : pal.ToFg;
            sb.DrawText(2, top + 1, Calculations.Truncate("SPEAKER: " + spkName, w - 26), spkFg, pal.PanelBg);

            string clock = Calculations.FormatTime(remaining) + (running ? " [RUN]" : " [PAUSED]");
            ConsoleColor clockFg = (remaining == 0 && list.SpeakerTimeSeconds > 0) ? pal.AgainstFg
                : (remaining <= 10 && list.SpeakerTimeSeconds > 10) ? pal.ToFg : pal.UnBlueFg;
            sb.DrawText(w - clock.Length - 3, top + 1, clock, clockFg, pal.PanelBg);

            int poisUsed = list.ActiveSpeaker != null ? list.ActiveSpeaker.PoisUsed : 0;
            string poiStr = "POIs (" + poisUsed + "/" + list.Poi + "): ";
            for (int p = 0; p < list.Poi; p++) poiStr += (p < poisUsed ? "[*]" : "[ ]");
            sb.DrawText(2, top + 2, poiStr, pal.TextFg, pal.PanelBg);
            sb.DrawProgressBar(2, top + 3, w - 4, remaining, Math.Max(1, list.SpeakerTimeSeconds), clockFg, pal.MutedFg, pal.PanelBg);

            // 3-Column Board (FOR | AGAINST | TO)
            int boardTop = top + timerH;
            int boardH = height - timerH;
            int colW = w / 3;
            int lastColW = w - (colW * 2);

            List<SpeakerEntry>[] cols = new List<SpeakerEntry>[] { list.ForList, list.AgainstList, list.ToList };
            string[] titles = new string[] { "FOR (" + list.ForList.Count + ")", "AGAINST (" + list.AgainstList.Count + ")", "TO (" + list.ToList.Count + ")" };
            ConsoleColor[] colColors = new ConsoleColor[] { pal.ForFg, pal.AgainstFg, pal.ToFg };

            for (int c = 0; c < 3; c++)
            {
                int cx = c * colW;
                int cw = c == 2 ? lastColW : colW;
                bool activeCol = ui.StanceCol == c;
                sb.DrawBox(cx, boardTop, cw, boardH, titles[c], activeCol ? colColors[c] : pal.BorderFg, pal.PanelBg, activeCol, false);

                List<SpeakerEntry> items = cols[c];
                if (items.Count == 0)
                {
                    sb.DrawText(cx + 2, boardTop + 2, "(empty)", pal.MutedFg, pal.PanelBg);
                }
                else
                {
                    int maxRows = Math.Max(1, boardH - 2);
                    int selIdx = ui.StanceIdx[c];
                    if (selIdx >= items.Count) selIdx = items.Count - 1;
                    if (selIdx < 0) selIdx = 0;
                    ui.StanceIdx[c] = selIdx;

                    for (int r = 0; r < items.Count && r < maxRows; r++)
                    {
                        bool sel = activeCol && r == selIdx;
                        ConsoleColor fg = sel ? pal.ActiveFg : pal.TextFg;
                        ConsoleColor bg = sel ? pal.ActiveBg : pal.PanelBg;
                        sb.FillRect(cx + 1, boardTop + 1 + r, cw - 2, 1, ' ', fg, bg);
                        sb.DrawText(cx + 2, boardTop + 1 + r, Calculations.Truncate((r + 1) + ". " + items[r].DelegationName, cw - 4), fg, bg);
                    }
                }
            }
        }

        private static void RenderGslView(ScreenBuffer sb, CommitteeDosState state, UiContext ui, int top, int height)
        {
            DosPalette pal = sb.Palette;
            int w = sb.Width;
            GslState gsl = state.GeneralSpeakersList;

            int timerH = 5;
            sb.DrawBox(0, top, w, timerH, gsl.Title.ToUpperInvariant() + " — FLOOR TIMER", pal.UnBlueFg, pal.PanelBg, false, false);

            string spkName = gsl.ActiveSpeaker != null ? gsl.ActiveSpeaker.DelegationName : "(Floor Open — press Enter or N to call next)";
            sb.DrawText(2, top + 1, Calculations.Truncate("SPEAKER: " + spkName, w - 26), gsl.ActiveSpeaker != null ? pal.UnBlueFg : pal.MutedFg, pal.PanelBg);

            string clock = Calculations.FormatTime(ui.GslRemaining) + (ui.GslRunning ? " [RUN]" : " [PAUSED]");
            ConsoleColor clockFg = (ui.GslRemaining == 0 && gsl.SpeakerTimeSeconds > 0) ? pal.AgainstFg
                : (ui.GslRemaining <= 10 && gsl.SpeakerTimeSeconds > 10) ? pal.ToFg : pal.UnBlueFg;
            sb.DrawText(w - clock.Length - 3, top + 1, clock, clockFg, pal.PanelBg);

            int poisUsed = gsl.ActiveSpeaker != null ? gsl.ActiveSpeaker.PoisUsed : 0;
            string poiStr = "POIs (" + poisUsed + "/" + gsl.Poi + "): ";
            for (int p = 0; p < gsl.Poi; p++) poiStr += (p < poisUsed ? "[*]" : "[ ]");
            sb.DrawText(2, top + 2, poiStr, pal.TextFg, pal.PanelBg);
            sb.DrawProgressBar(2, top + 3, w - 4, ui.GslRemaining, Math.Max(1, gsl.SpeakerTimeSeconds), clockFg, pal.MutedFg, pal.PanelBg);

            int boardTop = top + timerH;
            int boardH = height - timerH;
            int rightW = Math.Min(38, w / 3);
            int leftW = w - rightW;

            sb.DrawBox(0, boardTop, leftW, boardH, "GENERAL SPEAKER'S LIST (" + gsl.Queue.Count + ")", pal.UnBlueFg, pal.PanelBg, true, false);
            if (gsl.Queue.Count == 0)
            {
                sb.DrawText(3, boardTop + 2, "Queue empty. Press [+] to add a delegation.", pal.MutedFg, pal.PanelBg);
            }
            else
            {
                int maxRows = Math.Max(1, boardH - 2);
                for (int i = 0; i < gsl.Queue.Count && i < maxRows; i++)
                {
                    bool sel = i == ui.GslIdx;
                    ConsoleColor fg = sel ? pal.ActiveFg : pal.TextFg;
                    ConsoleColor bg = sel ? pal.ActiveBg : pal.PanelBg;
                    sb.FillRect(1, boardTop + 1 + i, leftW - 2, 1, ' ', fg, bg);
                    sb.DrawText(2, boardTop + 1 + i, Calculations.Truncate((i + 1) + ". " + gsl.Queue[i].DelegationName, leftW - 4), fg, bg);
                }
            }

            sb.DrawBox(leftW, boardTop, rightW, boardH, "PROCEDURAL & HISTORY", pal.BorderFg, pal.PanelBg, false, false);
            sb.DrawText(leftW + 2, boardTop + 1, "P5 Veto Tracking: " + (state.EnableP5Veto ? "ON  [V to toggle]" : "OFF [V to toggle]"), state.EnableP5Veto ? pal.ToFg : pal.MutedFg, pal.PanelBg);
            sb.DrawHLine(leftW + 1, boardTop + 2, rightW - 2, '─', pal.BorderFg, pal.PanelBg);
            sb.DrawText(leftW + 2, boardTop + 3, "Recently Spoken:", pal.MutedFg, pal.PanelBg);
            for (int i = 0; i < gsl.SpokenHistory.Count && i < boardH - 5; i++)
            {
                sb.DrawText(leftW + 2, boardTop + 4 + i, Calculations.Truncate(" - " + gsl.SpokenHistory[i], rightW - 4), pal.TextFg, pal.PanelBg);
            }
        }

        private static void RenderMotionsView(ScreenBuffer sb, CommitteeDosState state, UiContext ui, int top, int height)
        {
            DosPalette pal = sb.Palette;
            int w = sb.Width;
            int caucusH = ui.HasCaucus ? 5 : 0;

            if (ui.HasCaucus)
            {
                sb.DrawBox(0, top, w, caucusH, "ACTIVE " + Calculations.MotionTypeLabel(ui.CaucusType) + " CAUCUS — " + ui.CaucusTopic, pal.UnBlueFg, pal.PanelBg, true, false);
                sb.DrawText(2, top + 1, "Proposer: " + ui.CaucusProposer + "  |  Total: " + Calculations.FormatTime(ui.CaucusRemaining) + (ui.CaucusRunning ? " [RUN]" : " [PAUSED]"), pal.TextFg, pal.PanelBg);
                if (ui.CaucusType == MotionType.ModeratedCaucus)
                {
                    sb.DrawText(2, top + 2, "Speaker:  " + Calculations.FormatTime(ui.CaucusSpkRemaining) + (ui.CaucusSpkRunning ? " [RUN]" : " [PAUSED]") + "   ([Space] Caucus, [K] Speaker, [N] Next Spk, [E] End)", pal.UnBlueFg, pal.PanelBg);
                }
                else
                {
                    sb.DrawText(2, top + 2, "[Space] Start/Pause Caucus   |   [E] End Caucus", pal.UnBlueFg, pal.PanelBg);
                }
                sb.DrawProgressBar(2, top + 3, w - 4, ui.CaucusRemaining, Math.Max(1, ui.CaucusRemaining + 1), pal.UnBlueFg, pal.MutedFg, pal.PanelBg);
            }

            int listTop = top + caucusH;
            int listH = height - caucusH;
            List<MotionItem> sorted = Calculations.SortMotionsByDisruptiveness(state.Motions);
            List<MotionItem> pending = new List<MotionItem>();
            List<MotionItem> decided = new List<MotionItem>();
            for (int i = 0; i < sorted.Count; i++)
            {
                if (sorted[i].Status == MotionStatus.Pending) pending.Add(sorted[i]);
                else decided.Add(sorted[i]);
            }

            int decidedH = 0;
            if (decided.Count > 0)
            {
                int maxDec = Math.Max(4, listH / 3);
                decidedH = Math.Min(maxDec, decided.Count + 2);
            }

            if (decidedH > 0)
            {
                sb.DrawBox(0, listTop, w, decidedH, "DECIDED MOTIONS LOG (" + decided.Count + ")  [X=Clear Decided]", pal.BorderFg, pal.PanelBg, false, false);
                int maxDecRows = Math.Max(1, decidedH - 2);
                for (int i = 0; i < decided.Count && i < maxDecRows; i++)
                {
                    MotionItem m = decided[i];
                    string st = m.Status == MotionStatus.Passed ? "[PASS]" : "[FAIL]";
                    ConsoleColor stFg = m.Status == MotionStatus.Passed ? pal.ForFg : pal.AgainstFg;
                    string line = "[" + Calculations.MotionTypeLabel(m.Type) + " R:" + Calculations.MotionRank(m) + "] " + m.Topic + " (" + m.Proposer + ")";
                    sb.DrawText(2, listTop + 1 + i, Calculations.Truncate(line, w - 14), pal.MutedFg, pal.PanelBg);
                    sb.DrawText(w - st.Length - 3, listTop + 1 + i, st, stFg, pal.PanelBg);
                }
            }

            int pendingTop = listTop + decidedH;
            int pendingH = listH - decidedH;
            sb.DrawBox(0, pendingTop, w, pendingH, "MOTIONS TO BE VOTED ON — ORDER OF DISRUPTIVENESS (" + pending.Count + ")", pal.UnBlueFg, pal.PanelBg, true, false);

            if (pending.Count == 0)
            {
                sb.DrawText(3, pendingTop + 2, "No pending motions to vote on. Press [+] to propose a motion or caucus.", pal.MutedFg, pal.PanelBg);
            }
            else
            {
                int maxRows = Math.Max(1, pendingH - 2);
                int selPending = Math.Max(0, Math.Min(ui.MotionIdx, pending.Count - 1));
                ui.MotionIdx = selPending;
                for (int i = 0; i < pending.Count && i < maxRows; i++)
                {
                    MotionItem m = pending[i];
                    bool sel = i == selPending;
                    ConsoleColor fg = sel ? pal.ActiveFg : pal.TextFg;
                    ConsoleColor bg = sel ? pal.ActiveBg : pal.PanelBg;
                    sb.FillRect(1, pendingTop + 1 + i, w - 2, 1, ' ', fg, bg);
                    string line = "#" + (i + 1) + " [" + Calculations.MotionTypeLabel(m.Type) + " R:" + Calculations.MotionRank(m) + "] " + m.Topic + " (" + m.Proposer + ")";
                    if (m.TotalSeconds > 0) line += " " + (m.TotalSeconds / 60) + "m";
                    if (m.SpeakingSeconds > 0) line += "/" + m.SpeakingSeconds + "s";
                    sb.DrawText(2, pendingTop + 1 + i, Calculations.Truncate(line, w - 16), fg, bg);

                    string st = "[VOTE]";
                    sb.DrawText(w - st.Length - 3, pendingTop + 1 + i, st, sel ? pal.ActiveFg : pal.UnBlueFg, bg);
                }
            }
        }

        public static void RenderProjectorView(ScreenBuffer sb, CommitteeDosState state)
        {
            sb.Clear();
            DosPalette pal = sb.Palette;
            int w = sb.Width;
            int h = sb.Height;
            ProjectorDosConfig cfg = state.Projector;

            sb.DrawBox(0, 0, w, h, " RAPPORTEUR // DELEGATE PROJECTION ", pal.UnBlueFg, pal.CanvasBg, true, false);

            if (cfg.HoldScreen || cfg.Scene == ProjectorScene.Hold)
            {
                int y = Math.Max(3, h / 2 - 8);
                for (int i = 0; i < AsciiArt.UnEmblem.Length && y + i < h - 5; i++)
                {
                    sb.DrawCentered(2, y + i, w - 4, AsciiArt.UnEmblem[i], pal.UnBlueFg, pal.CanvasBg);
                }
                y += AsciiArt.UnEmblem.Length + 1;
                sb.DrawCentered(2, y, w - 4, cfg.HoldTitle, pal.TextFg, pal.CanvasBg);
                sb.DrawCentered(2, y + 1, w - 4, cfg.HoldSubtitle, pal.MutedFg, pal.CanvasBg);
                if (!string.IsNullOrEmpty(cfg.BannerText))
                {
                    sb.DrawCentered(2, y + 3, w - 4, "[ " + cfg.BannerText + " ]", pal.ToFg, pal.CanvasBg);
                }
                return;
            }

            int curY = 1;
            if (cfg.ShowHeader)
            {
                sb.DrawText(3, curY, state.CommitteeName.ToUpperInvariant() + "  —  " + state.SessionLabel, pal.UnBlueFg, pal.CanvasBg);
                if (cfg.Frozen) sb.DrawText(w - 14, curY, "[FROZEN]", pal.ToFg, pal.CanvasBg);
                curY++;
            }

            if (!string.IsNullOrEmpty(cfg.BannerText))
            {
                sb.FillRect(2, curY, w - 4, 1, ' ', ConsoleColor.Black, ConsoleColor.Yellow);
                sb.DrawCentered(2, curY, w - 4, cfg.BannerText, ConsoleColor.Black, ConsoleColor.Yellow);
                curY++;
            }

            AttendanceCounts att = Calculations.CountAttendance(state.Delegations);
            VoteTallyResult tally = Calculations.CalculateVoteTallies(state);

            if (cfg.ShowQuorum)
            {
                sb.DrawHLine(1, curY, w - 2, '─', pal.BorderFg, pal.CanvasBg);
                curY++;
                string qLine = "PRESENT: " + att.TotalPresent + "   |   MAJORITY: " + tally.SimpleMajority + "   |   2/3RD: " + tally.TwoThirds + "   |   IQ: " + (state.ImportantQuestion ? "YES (2/3RD)" : "NO");
                sb.DrawCentered(2, curY, w - 4, qLine, state.ImportantQuestion ? pal.ToFg : pal.TextFg, pal.CanvasBg);
                curY++;
                sb.DrawHLine(1, curY, w - 2, '─', pal.BorderFg, pal.CanvasBg);
                curY++;
            }

            ProjectorScene scene = ResolveProjectorScene(cfg.Scene, state.Live.ActiveTab);

            if (cfg.ShowBigTimer && (scene == ProjectorScene.Resolution || scene == ProjectorScene.Amendment || scene == ProjectorScene.GeneralSpeakers || scene == ProjectorScene.Motions))
            {
                string speakerLabel = scene == ProjectorScene.Motions && state.Live.HasActiveCaucus
                    ? "CAUCUS: " + state.Live.CaucusTopic
                    : (!string.IsNullOrEmpty(state.Live.SpeakerName) ? "FLOOR SPEAKER: " + state.Live.SpeakerName + " " + state.Live.SpeakerStanceLabel : "FLOOR OPEN");
                string clockText = scene == ProjectorScene.Motions && state.Live.HasActiveCaucus
                    ? Calculations.FormatTime(state.Live.CaucusRemaining)
                    : Calculations.FormatTime(state.Live.SpeakerRemaining);

                sb.DrawText(4, curY + 1, Calculations.Truncate(speakerLabel, w - 44), pal.TextFg, pal.CanvasBg);
                string[] bigLines = AsciiArt.RenderBigClockLines(clockText);
                for (int r = 0; r < bigLines.Length; r++)
                {
                    sb.DrawText(w - bigLines[r].Length - 5, curY + r, bigLines[r], pal.UnBlueFg, pal.CanvasBg);
                }
                curY += 6;
            }

            int remH = h - curY - 2;
            if (remH < 4) return;

            if (scene == ProjectorScene.Voting && cfg.ShowVotes)
            {
                sb.DrawBox(2, curY, w - 4, remH, "LIVE VOTING RESULTS", pal.UnBlueFg, pal.PanelBg, false, false);
                sb.DrawCentered(4, curY + 2, w - 8, "[ " + tally.Outcome + " ]", tally.Outcome == "PASSED" ? pal.ForFg : pal.AgainstFg, pal.PanelBg);
                sb.DrawCentered(4, curY + 4, w - 8, "FOR: " + tally.TotalFor + "     AGAINST: " + tally.TotalAgainst + "     ABSTAIN: " + tally.TotalAbstain + "     REQUIRED: " + tally.RequiredToPass, pal.TextFg, pal.PanelBg);
            }
            else if ((scene == ProjectorScene.Resolution || scene == ProjectorScene.Amendment) && cfg.ShowQueues)
            {
                StanceListState st = scene == ProjectorScene.Resolution ? state.ResolutionList : state.AmendmentList;
                int cw = (w - 4) / 3;
                List<SpeakerEntry>[] cols = new List<SpeakerEntry>[] { st.ForList, st.AgainstList, st.ToList };
                string[] titles = new string[] { "FOR", "AGAINST", "TO" };
                ConsoleColor[] cFg = new ConsoleColor[] { pal.ForFg, pal.AgainstFg, pal.ToFg };
                for (int c = 0; c < 3; c++)
                {
                    sb.DrawBox(2 + c * cw, curY, cw, remH, titles[c] + " (" + cols[c].Count + ")", cFg[c], pal.PanelBg, false, false);
                    for (int r = 0; r < cols[c].Count && r < remH - 2; r++)
                    {
                        sb.DrawText(4 + c * cw, curY + 1 + r, Calculations.Truncate((r + 1) + ". " + cols[c][r].DelegationName, cw - 4), pal.TextFg, pal.PanelBg);
                    }
                }
            }
            else if (scene == ProjectorScene.GeneralSpeakers && cfg.ShowQueues)
            {
                sb.DrawBox(2, curY, w - 4, remH, state.GeneralSpeakersList.Title, pal.UnBlueFg, pal.PanelBg, false, false);
                for (int r = 0; r < state.GeneralSpeakersList.Queue.Count && r < remH - 2; r++)
                {
                    sb.DrawText(4, curY + 1 + r, (r + 1) + ". " + state.GeneralSpeakersList.Queue[r].DelegationName, pal.TextFg, pal.PanelBg);
                }
            }

            sb.DrawText(2, h - 1, " [Esc / Q] Close Projector Window   [Syncing Live] ", pal.MutedFg, pal.CanvasBg);
        }

        private static void RenderModal(ScreenBuffer sb, CommitteeDosState state, UiContext ui)
        {
            DosPalette pal = sb.Palette;
            int mw = Math.Min(74, sb.Width - 6);
            int mh = Math.Min(18, sb.Height - 6);
            int mx = (sb.Width - mw) / 2;
            int my = (sb.Height - mh) / 2;

            if (ui.ActiveModal == "HELP")
            {
                sb.DrawBox(mx, my, mw, mh, "DOS KEYBOARD REFERENCE", pal.UnBlueFg, pal.PanelBg, true, true);
                string[] lines = new string[]
                {
                    "GLOBAL:   F1=Help  F2=RollCall  F3=Res  F4=Amd  F5=GSL  F6=Motions",
                    "          F7=Setup/Presets  F8=Theme  F9=Projector  Ctrl+Z=Undo  F10=Quit",
                    "ROLLCALL: C=Guided Attendance Roll Call (P/V/X/Bksp)  G=Guided Vote",
                    "          P=Present V=P&V X=Absent  F/A/B/S=Vote  +=AutoSelect Add",
                    "          M=Import 193 UN Member States/File  L=Log Vote  I=IQ  R=Reset",
                    "SPEAKERS: Arrows=Select  +=AutoSelect Add  Enter=Call  Space=Run/Pause",
                    "          S=Custom Time  T=Reset  ]/[=+-10s  O=POI  Y=Yield  N=Next",
                    "MOTIONS:  +=Propose (Custom Rank 1-10)  P/Enter=Pass  F=Fail  X/C=Clear",
                    "Press [Esc] or [Enter] to close help."
                };
                for (int i = 0; i < lines.Length && i < mh - 3; i++)
                {
                    sb.DrawText(mx + 2, my + 2 + i, Calculations.Truncate(lines[i], mw - 4), pal.TextFg, pal.PanelBg);
                }
            }
            else if (ui.ActiveModal == "SETUP")
            {
                sb.DrawBox(mx, my, mw, mh, "COMMITTEE SETUP, PRESETS & EXPORT", pal.UnBlueFg, pal.PanelBg, true, true);
                sb.DrawText(mx + 2, my + 2, "LOAD PRESET:  [0] Blank   [A] GA(193)  [B] SOCHUM  [C] Legal  [D] UNSC", pal.TextFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 4, "SETTINGS:     [1] Edit Committee Name (" + Calculations.Truncate(state.CommitteeName, 26) + ")", pal.TextFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 5, "              [2] Toggle Important Question (IQ): " + (state.ImportantQuestion ? "YES" : "NO"), pal.TextFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 6, "              [3] Toggle P&V No-Abstain Rule:  " + (state.EnforcePvNoAbstain ? "ON" : "OFF"), pal.TextFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 7, "              [4] Toggle P5 Veto Tracking:     " + (state.EnableP5Veto ? "ON" : "OFF"), pal.TextFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 8, "              [5] Toggle Timer Beep Sound:     " + (state.SoundEnabled ? "ON" : "OFF"), pal.TextFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 9, "              [6] Edit Active Tab POI / Speaker Time", pal.TextFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 11, "IMPORT/EXP:   [I] Import Member States   [X] CSV   [M] Minutes TXT", pal.ForFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 13, "Press [Esc] to return.", pal.MutedFg, pal.PanelBg);
            }
            else if (ui.ActiveModal == "PROJ")
            {
                ProjectorDosConfig p = state.Projector;
                sb.DrawBox(mx, my, mw, mh, "TERMINAL PROJECTOR CONTROLS (F9)", pal.UnBlueFg, pal.PanelBg, true, true);
                sb.DrawText(mx + 2, my + 2, "[L] Launch Second CMD Projector Window", pal.ForFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 4, "SCENE: [1]Follow [2]Voting [3]Res [4]Amd [5]GSL [6]Motions [7]Hold", pal.TextFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 5, "       Current Scene: " + p.Scene.ToString().ToUpperInvariant(), pal.UnBlueFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 7, "[F] Freeze Display: " + (p.Frozen ? "FROZEN" : "LIVE") + "    [H] Hold Screen: " + (p.HoldScreen ? "ON" : "OFF"), pal.ToFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 8, "[Q] Quorum Strip:   " + (p.ShowQuorum ? "SHOW" : "HIDE") + "      [T] Big Timer:   " + (p.ShowBigTimer ? "SHOW" : "HIDE"), pal.TextFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 9, "[U] Speaker Queues: " + (p.ShowQueues ? "SHOW" : "HIDE") + "      [V] Vote Totals: " + (p.ShowVotes ? "SHOW" : "HIDE"), pal.TextFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 11, "[B] Set Announcement Banner (" + (string.IsNullOrEmpty(p.BannerText) ? "none" : Calculations.Truncate(p.BannerText, 30)) + ")", pal.TextFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 13, "Press [Esc] to close.", pal.MutedFg, pal.PanelBg);
            }
        }

        private static ProjectorScene ResolveProjectorScene(ProjectorScene scene, DosTab activeTab)
        {
            if (scene != ProjectorScene.Follow) return scene;
            switch (activeTab)
            {
                case DosTab.Resolution: return ProjectorScene.Resolution;
                case DosTab.Amendment: return ProjectorScene.Amendment;
                case DosTab.GeneralSpeakers: return ProjectorScene.GeneralSpeakers;
                case DosTab.Motions: return ProjectorScene.Motions;
                default: return ProjectorScene.Voting;
            }
        }

        private static int GetActivePoi(CommitteeDosState state, DosTab tab)
        {
            if (tab == DosTab.Resolution) return state.ResolutionList.Poi;
            if (tab == DosTab.Amendment) return state.AmendmentList.Poi;
            if (tab == DosTab.GeneralSpeakers) return state.GeneralSpeakersList.Poi;
            return state.RollCallPoi;
        }

        private static int GetActiveSpeakerTime(CommitteeDosState state, DosTab tab)
        {
            if (tab == DosTab.Resolution) return state.ResolutionList.SpeakerTimeSeconds;
            if (tab == DosTab.Amendment) return state.AmendmentList.SpeakerTimeSeconds;
            if (tab == DosTab.GeneralSpeakers) return state.GeneralSpeakersList.SpeakerTimeSeconds;
            return state.RollCallSpeakerTimeSeconds;
        }

        private static ConsoleColor VoteColor(VoteChoice vote, DosPalette pal)
        {
            if (vote == VoteChoice.For || vote == VoteChoice.ForWithRights) return pal.ForFg;
            if (vote == VoteChoice.Against || vote == VoteChoice.AgainstWithRights) return pal.AgainstFg;
            if (vote == VoteChoice.Abstain || vote == VoteChoice.AbstainWithRights) return pal.ToFg;
            if (vote == VoteChoice.Pass) return pal.UnBlueFg;
            return pal.MutedFg;
        }

        public static Delegation FindNextGuidedDelegation(List<Delegation> delegations)
        {
            for (int i = 0; i < delegations.Count; i++)
            {
                Delegation d = delegations[i];
                if (d.Attendance != AttendanceStatus.Absent && d.Vote == VoteChoice.None) return d;
            }
            for (int i = 0; i < delegations.Count; i++)
            {
                Delegation d = delegations[i];
                if (d.Attendance != AttendanceStatus.Absent && d.Vote == VoteChoice.Pass) return d;
            }
            return null;
        }

        private static string GetContextHints(UiContext ui)
        {
            if (ui.ActiveTab == DosTab.RollCall) return "C:RollCall | G:Vote | P/V/X:Att | +:Add | M:Imp | Ctrl+Z:Undo";
            if (ui.ActiveTab == DosTab.Resolution || ui.ActiveTab == DosTab.Amendment) return "+:Add | Enter:Call | Space:Run | S:Time | Y:Yield | N:Next | Ctrl+Z:Undo";
            if (ui.ActiveTab == DosTab.GeneralSpeakers) return "+:Add | Enter/N:Call | Space:Run | S:Time | Y:Yield | V:P5 | Ctrl+Z:Undo";
            return "+:Motion | P/Enter:Pass | F:Fail | X:ClrDecided | C:ClrAll | Ctrl+Z:Undo";
        }
    }
}
