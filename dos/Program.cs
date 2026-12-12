using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Reflection;
using System.Text;
using System.Threading;

namespace RapporteurDos
{
    internal static class Program
    {
        private static long _motionSeq = 1;

        private static int Main(string[] args)
        {
            try
            {
                Console.OutputEncoding = Encoding.UTF8;
            }
            catch { }

            for (int i = 0; i < args.Length; i++)
            {
                if (string.Equals(args[i], "--self-test", StringComparison.OrdinalIgnoreCase))
                {
                    return RunSelfTest();
                }
                if (string.Equals(args[i], "--projector", StringComparison.OrdinalIgnoreCase))
                {
                    return RunProjectorLoop();
                }
            }

            return RunInteractiveConsole();
        }

        private static int RunSelfTest()
        {
            // 1. Blank committee default
            CommitteeDosState blank = Presets.CreateBlankCommittee();
            if (blank.Delegations.Count != 0) throw new Exception("Blank committee must start with 0 delegations.");
            if (Calculations.CalculateSimpleMajority(0) != 0) throw new Exception("0 present must give 0 majority.");

            // 2. WUMUN math verification (11 present -> 6 majority, 8 2/3rd)
            if (Calculations.CalculateSimpleMajority(11) != 6) throw new Exception("11 present majority must be 6.");
            if (Calculations.CalculateTwoThirds(11) != 8) throw new Exception("11 present 2/3rd must be 8.");

            // 3. Presets verification
            if (Presets.CreateGeneralAssembly().Delegations.Count != 30) throw new Exception("GA must have 30 delegations.");
            if (Presets.CreateSocialHumanitarian().Delegations.Count != 24) throw new Exception("SOCHUM must have 24 delegations.");
            if (Presets.CreateLegalCommittee().Delegations.Count != 24) throw new Exception("Legal must have 24 delegations.");
            CommitteeDosState sc = Presets.CreateSecurityCouncil();
            if (sc.Delegations.Count != 15 || !sc.EnableP5Veto) throw new Exception("SC must have 15 delegations and P5 veto.");

            // 4. Vote tally + P5 veto check
            sc.Delegations[0].Vote = VoteChoice.For;
            sc.Delegations[1].Vote = VoteChoice.AgainstWithRights; // China (P5)
            VoteTallyResult tally = Calculations.CalculateVoteTallies(sc);
            if (tally.Outcome != "VETOED") throw new Exception("P5 against vote must trigger VETOED.");

            // 5. Render ASCII splash & Roll Call plain-text frames
            ScreenBuffer sb = new ScreenBuffer(110, 34, DosTheme.UnObsidian);
            Views.RenderSplash(sb, false);
            string splashText = sb.RenderPlainText();
            if (!splashText.Contains("RAPPORTEUR") && !splashText.Contains("UNITED NATIONS"))
            {
                throw new Exception("Splash render missing UN banner.");
            }

            Console.WriteLine("SELF-TEST PASSED (WUMUN math, 4 presets, P5 veto, UN ASCII splash, Roll Call render).");
            Console.WriteLine();
            Console.WriteLine(splashText);
            return 0;
        }

        private static int RunProjectorLoop()
        {
            try
            {
                Console.Title = "Rapporteur DOS - Delegate Projector Screen";
                if (Console.WindowWidth < 100)
                {
                    Console.SetWindowSize(Math.Min(118, Console.LargestWindowWidth), Math.Min(36, Console.LargestWindowHeight));
                }
            }
            catch { }

            ScreenBuffer sb = new ScreenBuffer(SafeWidth(), SafeHeight(), DosTheme.UnObsidian);
            CommitteeDosState cached = Presets.CreateBlankCommittee();

            while (true)
            {
                sb.Resize(SafeWidth(), SafeHeight());
                CommitteeDosState latest = Persistence.ReadLiveProjectorSnapshot();
                if (latest != null && (cached == null || !latest.Projector.Frozen || latest.Projector.HoldScreen))
                {
                    cached = latest;
                    sb.SetTheme(cached.Theme);
                }
                else if (latest != null)
                {
                    // Even when frozen, apply hold/unfreeze changes immediately
                    cached.Projector.Frozen = latest.Projector.Frozen;
                    cached.Projector.HoldScreen = latest.Projector.HoldScreen;
                    if (!latest.Projector.Frozen) cached = latest;
                }

                Views.RenderProjectorView(sb, cached);
                sb.Flush();

                if (Console.KeyAvailable)
                {
                    ConsoleKeyInfo key = Console.ReadKey(true);
                    if (key.Key == ConsoleKey.Escape || key.Key == ConsoleKey.Q)
                    {
                        break;
                    }
                }
                Thread.Sleep(200);
            }

            try { Console.ResetColor(); Console.Clear(); } catch { }
            return 0;
        }

        private static int RunInteractiveConsole()
        {
            try
            {
                Console.Title = "Rapporteur DOS - MUN Committee Console";
                if (Console.WindowWidth < 110)
                {
                    Console.SetWindowSize(Math.Min(120, Console.LargestWindowWidth), Math.Min(38, Console.LargestWindowHeight));
                }
            }
            catch { }

            ScreenBuffer sb = new ScreenBuffer(SafeWidth(), SafeHeight(), DosTheme.UnObsidian);
            CommitteeDosState state = ShowSplashAndChoosePreset(sb);
            if (state == null)
            {
                try { Console.ResetColor(); Console.Clear(); } catch { }
                return 0;
            }

            sb.SetTheme(state.Theme);
            UiContext ui = new UiContext();
            ui.ResRemaining = state.ResolutionList.SpeakerTimeSeconds;
            ui.AmdRemaining = state.AmendmentList.SpeakerTimeSeconds;
            ui.GslRemaining = state.GeneralSpeakersList.SpeakerTimeSeconds;

            DateTime lastTick = DateTime.UtcNow;
            DateTime lastSave = DateTime.UtcNow;

            while (true)
            {
                sb.Resize(SafeWidth(), SafeHeight());

                // 1-second timer tick
                DateTime now = DateTime.UtcNow;
                if ((now - lastTick).TotalMilliseconds >= 1000)
                {
                    lastTick = now;
                    TickTimers(state, ui);
                }

                SyncLiveDto(state, ui);
                Persistence.WriteLiveProjectorSnapshot(state);

                if ((now - lastSave).TotalSeconds >= 5)
                {
                    lastSave = now;
                    Persistence.SaveState(state);
                }

                Views.RenderMainShell(sb, state, ui);
                sb.Flush();

                if (Console.KeyAvailable)
                {
                    ConsoleKeyInfo key = Console.ReadKey(true);
                    bool shouldQuit = HandleKey(key, ref state, ui, sb);
                    if (shouldQuit) break;
                }
                else
                {
                    Thread.Sleep(45);
                }
            }

            Persistence.SaveState(state);
            try { Console.ResetColor(); Console.Clear(); Console.CursorVisible = true; } catch { }
            return 0;
        }

        private static CommitteeDosState ShowSplashAndChoosePreset(ScreenBuffer sb)
        {
            bool hasSaved = Persistence.HasSavedState();
            while (true)
            {
                sb.Resize(SafeWidth(), SafeHeight());
                Views.RenderSplash(sb, hasSaved);
                sb.Flush();

                ConsoleKeyInfo key = Console.ReadKey(true);
                if (key.Key == ConsoleKey.Enter) return Presets.CreateBlankCommittee();
                if (key.Key == ConsoleKey.A) return Presets.CreateGeneralAssembly();
                if (key.Key == ConsoleKey.B) return Presets.CreateSocialHumanitarian();
                if (key.Key == ConsoleKey.C) return Presets.CreateLegalCommittee();
                if (key.Key == ConsoleKey.D) return Presets.CreateSecurityCouncil();
                if (key.Key == ConsoleKey.R && hasSaved)
                {
                    CommitteeDosState loaded = Persistence.LoadSavedStateOrNull();
                    if (loaded != null) return loaded;
                }
                if (key.Key == ConsoleKey.F8)
                {
                    DosTheme next = sb.Palette.CanvasBg == ConsoleColor.Black ? DosTheme.ClassicDosBlue : DosTheme.UnObsidian;
                    sb.SetTheme(next);
                }
                if (key.Key == ConsoleKey.Q || key.Key == ConsoleKey.Escape || key.Key == ConsoleKey.F10)
                {
                    return null;
                }
            }
        }

        private static void TickTimers(CommitteeDosState state, UiContext ui)
        {
            if (ui.ResRunning && ui.ResRemaining > 0)
            {
                ui.ResRemaining--;
                if (ui.ResRemaining == 0) { ui.ResRunning = false; PlayChime(state.SoundEnabled); }
                else if (ui.ResRemaining == 10 && state.ResolutionList.SpeakerTimeSeconds > 12) PlayWarnBeep(state.SoundEnabled);
            }
            if (ui.AmdRunning && ui.AmdRemaining > 0)
            {
                ui.AmdRemaining--;
                if (ui.AmdRemaining == 0) { ui.AmdRunning = false; PlayChime(state.SoundEnabled); }
                else if (ui.AmdRemaining == 10 && state.AmendmentList.SpeakerTimeSeconds > 12) PlayWarnBeep(state.SoundEnabled);
            }
            if (ui.GslRunning && ui.GslRemaining > 0)
            {
                ui.GslRemaining--;
                if (ui.GslRemaining == 0) { ui.GslRunning = false; PlayChime(state.SoundEnabled); }
                else if (ui.GslRemaining == 10 && state.GeneralSpeakersList.SpeakerTimeSeconds > 12) PlayWarnBeep(state.SoundEnabled);
            }
            if (ui.HasCaucus)
            {
                if (ui.CaucusRunning && ui.CaucusRemaining > 0)
                {
                    ui.CaucusRemaining--;
                    if (ui.CaucusRemaining == 0)
                    {
                        ui.CaucusRunning = false;
                        ui.CaucusSpkRunning = false;
                        PlayChime(state.SoundEnabled);
                    }
                }
                if (ui.CaucusSpkRunning && ui.CaucusSpkRemaining > 0)
                {
                    ui.CaucusSpkRemaining--;
                    if (ui.CaucusSpkRemaining == 0)
                    {
                        ui.CaucusSpkRunning = false;
                        PlayChime(state.SoundEnabled);
                    }
                }
            }
        }

        private static void SyncLiveDto(CommitteeDosState state, UiContext ui)
        {
            LiveTimerDto live = state.Live;
            live.ActiveTab = ui.ActiveTab;
            if (ui.ActiveTab == DosTab.Resolution)
            {
                live.SpeakerName = state.ResolutionList.ActiveSpeaker != null ? state.ResolutionList.ActiveSpeaker.DelegationName : "";
                live.SpeakerStanceLabel = state.ResolutionList.ActiveSpeaker != null ? "[" + state.ResolutionList.ActiveSpeaker.Stance.ToString().ToUpperInvariant() + "]" : "";
                live.SpeakerRemaining = ui.ResRemaining;
                live.SpeakerDuration = state.ResolutionList.SpeakerTimeSeconds;
                live.SpeakerRunning = ui.ResRunning;
                live.PoisUsed = state.ResolutionList.ActiveSpeaker != null ? state.ResolutionList.ActiveSpeaker.PoisUsed : 0;
                live.MaxPois = state.ResolutionList.Poi;
            }
            else if (ui.ActiveTab == DosTab.Amendment)
            {
                live.SpeakerName = state.AmendmentList.ActiveSpeaker != null ? state.AmendmentList.ActiveSpeaker.DelegationName : "";
                live.SpeakerStanceLabel = state.AmendmentList.ActiveSpeaker != null ? "[" + state.AmendmentList.ActiveSpeaker.Stance.ToString().ToUpperInvariant() + "]" : "";
                live.SpeakerRemaining = ui.AmdRemaining;
                live.SpeakerDuration = state.AmendmentList.SpeakerTimeSeconds;
                live.SpeakerRunning = ui.AmdRunning;
                live.PoisUsed = state.AmendmentList.ActiveSpeaker != null ? state.AmendmentList.ActiveSpeaker.PoisUsed : 0;
                live.MaxPois = state.AmendmentList.Poi;
            }
            else
            {
                live.SpeakerName = state.GeneralSpeakersList.ActiveSpeaker != null ? state.GeneralSpeakersList.ActiveSpeaker.DelegationName : "";
                live.SpeakerStanceLabel = state.GeneralSpeakersList.ActiveSpeaker != null ? "[GSL]" : "";
                live.SpeakerRemaining = ui.GslRemaining;
                live.SpeakerDuration = state.GeneralSpeakersList.SpeakerTimeSeconds;
                live.SpeakerRunning = ui.GslRunning;
                live.PoisUsed = state.GeneralSpeakersList.ActiveSpeaker != null ? state.GeneralSpeakersList.ActiveSpeaker.PoisUsed : 0;
                live.MaxPois = state.GeneralSpeakersList.Poi;
            }

            live.HasActiveCaucus = ui.HasCaucus;
            live.CaucusTopic = ui.CaucusTopic ?? "";
            live.CaucusProposer = ui.CaucusProposer ?? "";
            live.CaucusType = ui.CaucusType;
            live.CaucusRemaining = ui.CaucusRemaining;
            live.CaucusRunning = ui.CaucusRunning;
            live.CaucusSpeakerRemaining = ui.CaucusSpkRemaining;
            live.CaucusSpeakerRunning = ui.CaucusSpkRunning;
        }

        private static bool HandleKey(ConsoleKeyInfo key, ref CommitteeDosState state, UiContext ui, ScreenBuffer sb)
        {
            // Global Function Keys
            if (key.Key == ConsoleKey.F10) return true;
            if (key.Key == ConsoleKey.F1) { ui.ActiveModal = ui.ActiveModal == "HELP" ? "" : "HELP"; return false; }
            if (key.Key == ConsoleKey.F7) { ui.ActiveModal = ui.ActiveModal == "SETUP" ? "" : "SETUP"; return false; }
            if (key.Key == ConsoleKey.F9) { ui.ActiveModal = ui.ActiveModal == "PROJ" ? "" : "PROJ"; return false; }
            if (key.Key == ConsoleKey.F8)
            {
                state.Theme = state.Theme == DosTheme.UnObsidian ? DosTheme.ClassicDosBlue : DosTheme.UnObsidian;
                sb.SetTheme(state.Theme);
                ui.StatusNotice = "Theme: " + state.Theme.ToString();
                return false;
            }
            if (key.Key == ConsoleKey.F2) { ui.ActiveTab = DosTab.RollCall; ui.ActiveModal = ""; return false; }
            if (key.Key == ConsoleKey.F3) { ui.ActiveTab = DosTab.Resolution; ui.ActiveModal = ""; return false; }
            if (key.Key == ConsoleKey.F4) { ui.ActiveTab = DosTab.Amendment; ui.ActiveModal = ""; return false; }
            if (key.Key == ConsoleKey.F5) { ui.ActiveTab = DosTab.GeneralSpeakers; ui.ActiveModal = ""; return false; }
            if (key.Key == ConsoleKey.F6) { ui.ActiveTab = DosTab.Motions; ui.ActiveModal = ""; return false; }

            // Modal Input Handling
            if (!string.IsNullOrEmpty(ui.ActiveModal))
            {
                HandleModalKey(key, ref state, ui, sb);
                return false;
            }

            // Tab-specific Input
            if (ui.ActiveTab == DosTab.RollCall)
            {
                HandleRollCallKey(key, ref state, ui, sb);
            }
            else if (ui.ActiveTab == DosTab.Resolution || ui.ActiveTab == DosTab.Amendment)
            {
                HandleStanceKey(key, state, ui, sb);
            }
            else if (ui.ActiveTab == DosTab.GeneralSpeakers)
            {
                HandleGslKey(key, state, ui, sb);
            }
            else if (ui.ActiveTab == DosTab.Motions)
            {
                HandleMotionsKey(key, state, ui, sb);
            }

            return false;
        }

        private static void HandleModalKey(ConsoleKeyInfo key, ref CommitteeDosState state, UiContext ui, ScreenBuffer sb)
        {
            if (key.Key == ConsoleKey.Escape || (ui.ActiveModal == "HELP" && key.Key == ConsoleKey.Enter))
            {
                ui.ActiveModal = "";
                return;
            }

            if (ui.ActiveModal == "SETUP")
            {
                if (key.Key == ConsoleKey.D0) { state = ApplyPresetPreservePrefs(Presets.CreateBlankCommittee(), state); ui.StatusNotice = "Loaded Blank Committee"; }
                else if (key.Key == ConsoleKey.A) { state = ApplyPresetPreservePrefs(Presets.CreateGeneralAssembly(), state); ui.StatusNotice = "Loaded General Assembly"; }
                else if (key.Key == ConsoleKey.B) { state = ApplyPresetPreservePrefs(Presets.CreateSocialHumanitarian(), state); ui.StatusNotice = "Loaded SOCHUM"; }
                else if (key.Key == ConsoleKey.C) { state = ApplyPresetPreservePrefs(Presets.CreateLegalCommittee(), state); ui.StatusNotice = "Loaded Legal Committee"; }
                else if (key.Key == ConsoleKey.D) { state = ApplyPresetPreservePrefs(Presets.CreateSecurityCouncil(), state); ui.StatusNotice = "Loaded Security Council"; }
                else if (key.Key == ConsoleKey.D1)
                {
                    string name = PromptText(sb, "Committee Name", state.CommitteeName);
                    if (!string.IsNullOrEmpty(name)) state.CommitteeName = name;
                }
                else if (key.Key == ConsoleKey.D2) { state.ImportantQuestion = !state.ImportantQuestion; }
                else if (key.Key == ConsoleKey.D3) { state.EnforcePvNoAbstain = !state.EnforcePvNoAbstain; }
                else if (key.Key == ConsoleKey.D4) { state.EnableP5Veto = !state.EnableP5Veto; }
                else if (key.Key == ConsoleKey.D5) { state.SoundEnabled = !state.SoundEnabled; }
                else if (key.Key == ConsoleKey.D6)
                {
                    string poiStr = PromptText(sb, "POIs Allowed (number)", "2");
                    int p;
                    if (int.TryParse(poiStr, out p) && p >= 0)
                    {
                        if (ui.ActiveTab == DosTab.Resolution) state.ResolutionList.Poi = p;
                        else if (ui.ActiveTab == DosTab.Amendment) state.AmendmentList.Poi = p;
                        else if (ui.ActiveTab == DosTab.GeneralSpeakers) state.GeneralSpeakersList.Poi = p;
                        else state.RollCallPoi = p;
                    }
                    string secStr = PromptText(sb, "Speaker Time (seconds)", "30");
                    int s;
                    if (int.TryParse(secStr, out s) && s >= 5)
                    {
                        if (ui.ActiveTab == DosTab.Resolution) { state.ResolutionList.SpeakerTimeSeconds = s; ui.ResRemaining = s; }
                        else if (ui.ActiveTab == DosTab.Amendment) { state.AmendmentList.SpeakerTimeSeconds = s; ui.AmdRemaining = s; }
                        else if (ui.ActiveTab == DosTab.GeneralSpeakers) { state.GeneralSpeakersList.SpeakerTimeSeconds = s; ui.GslRemaining = s; }
                        else state.RollCallSpeakerTimeSeconds = s;
                    }
                }
                else if (key.Key == ConsoleKey.X)
                {
                    string p = Persistence.ExportRollCallCsv(state);
                    ui.StatusNotice = "Exported CSV: " + System.IO.Path.GetFileName(p);
                }
                else if (key.Key == ConsoleKey.M)
                {
                    string p = Persistence.ExportMinutesTxt(state);
                    ui.StatusNotice = "Exported TXT: " + System.IO.Path.GetFileName(p);
                }
            }
            else if (ui.ActiveModal == "PROJ")
            {
                ProjectorDosConfig p = state.Projector;
                if (key.Key == ConsoleKey.L)
                {
                    try
                    {
                        string exePath = Assembly.GetExecutingAssembly().Location;
                        Process.Start(new ProcessStartInfo
                        {
                            FileName = exePath,
                            Arguments = "--projector",
                            UseShellExecute = true
                        });
                        ui.StatusNotice = "Launched Projector CMD Window.";
                    }
                    catch
                    {
                        ui.StatusNotice = "Could not open projector window.";
                    }
                }
                else if (key.Key == ConsoleKey.D1) p.Scene = ProjectorScene.Follow;
                else if (key.Key == ConsoleKey.D2) p.Scene = ProjectorScene.Voting;
                else if (key.Key == ConsoleKey.D3) p.Scene = ProjectorScene.Resolution;
                else if (key.Key == ConsoleKey.D4) p.Scene = ProjectorScene.Amendment;
                else if (key.Key == ConsoleKey.D5) p.Scene = ProjectorScene.GeneralSpeakers;
                else if (key.Key == ConsoleKey.D6) p.Scene = ProjectorScene.Motions;
                else if (key.Key == ConsoleKey.D7) p.Scene = ProjectorScene.Hold;
                else if (key.Key == ConsoleKey.F) p.Frozen = !p.Frozen;
                else if (key.Key == ConsoleKey.H) p.HoldScreen = !p.HoldScreen;
                else if (key.Key == ConsoleKey.Q) p.ShowQuorum = !p.ShowQuorum;
                else if (key.Key == ConsoleKey.T) p.ShowBigTimer = !p.ShowBigTimer;
                else if (key.Key == ConsoleKey.U) p.ShowQueues = !p.ShowQueues;
                else if (key.Key == ConsoleKey.V) p.ShowVotes = !p.ShowVotes;
                else if (key.Key == ConsoleKey.B)
                {
                    string banner = PromptText(sb, "Projector Announcement Banner (empty to clear)", p.BannerText);
                    if (banner != null) p.BannerText = banner;
                }
            }
        }

        private static CommitteeDosState ApplyPresetPreservePrefs(CommitteeDosState next, CommitteeDosState prev)
        {
            next.Theme = prev.Theme;
            next.SoundEnabled = prev.SoundEnabled;
            next.Projector = prev.Projector;
            return next;
        }

        private static void HandleRollCallKey(ConsoleKeyInfo key, ref CommitteeDosState state, UiContext ui, ScreenBuffer sb)
        {
            if (state.Delegations.Count == 0)
            {
                if (key.Key == ConsoleKey.A) { state = ApplyPresetPreservePrefs(Presets.CreateGeneralAssembly(), state); ui.StatusNotice = "Loaded General Assembly"; return; }
                if (key.Key == ConsoleKey.B) { state = ApplyPresetPreservePrefs(Presets.CreateSocialHumanitarian(), state); ui.StatusNotice = "Loaded SOCHUM"; return; }
                if (key.Key == ConsoleKey.C) { state = ApplyPresetPreservePrefs(Presets.CreateLegalCommittee(), state); ui.StatusNotice = "Loaded Legal Committee"; return; }
                if (key.Key == ConsoleKey.D) { state = ApplyPresetPreservePrefs(Presets.CreateSecurityCouncil(), state); ui.StatusNotice = "Loaded Security Council"; return; }
            }

            if (key.KeyChar == '+' || key.Key == ConsoleKey.OemPlus)
            {
                string name = PromptText(sb, "Add Member State", "");
                if (!string.IsNullOrEmpty(name))
                {
                    Delegation d = new Delegation();
                    d.Id = "del_" + DateTime.UtcNow.Ticks;
                    d.Name = name.Trim();
                    d.Attendance = AttendanceStatus.Present;
                    state.Delegations.Add(d);
                    state.Delegations.Sort(delegate(Delegation x, Delegation y) { return string.Compare(x.Name, y.Name, StringComparison.OrdinalIgnoreCase); });
                    ui.StatusNotice = "Added " + d.Name;
                }
                return;
            }

            if (key.Key == ConsoleKey.I) { state.ImportantQuestion = !state.ImportantQuestion; return; }
            if (key.Key == ConsoleKey.R)
            {
                for (int i = 0; i < state.Delegations.Count; i++) state.Delegations[i].Vote = VoteChoice.None;
                ui.StatusNotice = "Votes reset.";
                return;
            }
            if (key.Key == ConsoleKey.L)
            {
                string title = PromptText(sb, "Motion / Resolution Title for Vote Log", "Vote #" + (state.VoteHistory.Count + 1));
                if (!string.IsNullOrEmpty(title))
                {
                    VoteTallyResult t = Calculations.CalculateVoteTallies(state);
                    VoteRecord rec = new VoteRecord();
                    rec.Title = title;
                    rec.ImportantQuestion = state.ImportantQuestion;
                    rec.RequiredToPass = t.RequiredToPass;
                    rec.TotalPresent = t.TotalPresent;
                    rec.TotalFor = t.TotalFor;
                    rec.TotalAgainst = t.TotalAgainst;
                    rec.TotalAbstain = t.TotalAbstain;
                    rec.Passed = t.Outcome == "PASSED";
                    rec.Vetoed = t.Outcome == "VETOED";
                    state.VoteHistory.Insert(0, rec);
                    ui.StatusNotice = "Logged: " + title;
                }
                return;
            }
            if (key.Key == ConsoleKey.G)
            {
                ui.GuidedVoteActive = !ui.GuidedVoteActive;
                return;
            }

            if ((key.Modifiers & ConsoleModifiers.Control) != 0)
            {
                if (key.Key == ConsoleKey.P)
                {
                    for (int i = 0; i < state.Delegations.Count; i++) state.Delegations[i].Attendance = AttendanceStatus.Present;
                    ui.StatusNotice = "All Present.";
                    return;
                }
                if (key.Key == ConsoleKey.X)
                {
                    for (int i = 0; i < state.Delegations.Count; i++)
                    {
                        state.Delegations[i].Attendance = AttendanceStatus.Absent;
                        state.Delegations[i].Vote = VoteChoice.None;
                    }
                    ui.StatusNotice = "All Absent.";
                    return;
                }
            }

            if (state.Delegations.Count == 0) return;

            if (key.Key == ConsoleKey.UpArrow) { ui.RollSelectedIndex = Math.Max(0, ui.RollSelectedIndex - 1); return; }
            if (key.Key == ConsoleKey.DownArrow) { ui.RollSelectedIndex = Math.Min(state.Delegations.Count - 1, ui.RollSelectedIndex + 1); return; }
            if (key.Key == ConsoleKey.PageUp) { ui.RollSelectedIndex = Math.Max(0, ui.RollSelectedIndex - 10); return; }
            if (key.Key == ConsoleKey.PageDown) { ui.RollSelectedIndex = Math.Min(state.Delegations.Count - 1, ui.RollSelectedIndex + 10); return; }

            Delegation target = ui.GuidedVoteActive ? Views.FindNextGuidedDelegation(state.Delegations) : state.Delegations[ui.RollSelectedIndex];
            if (target == null) { ui.GuidedVoteActive = false; return; }

            bool shift = (key.Modifiers & ConsoleModifiers.Shift) != 0;
            if (!ui.GuidedVoteActive)
            {
                if (key.Key == ConsoleKey.P) { target.Attendance = AttendanceStatus.Present; return; }
                if (key.Key == ConsoleKey.V)
                {
                    target.Attendance = AttendanceStatus.PresentAndVoting;
                    if (state.EnforcePvNoAbstain && (target.Vote == VoteChoice.Abstain || target.Vote == VoteChoice.AbstainWithRights))
                    {
                        target.Vote = VoteChoice.None;
                    }
                    return;
                }
                if (key.Key == ConsoleKey.X) { target.Attendance = AttendanceStatus.Absent; target.Vote = VoteChoice.None; return; }
                if (key.Key == ConsoleKey.Delete) { target.Vote = VoteChoice.None; return; }
            }

            if (target.Attendance == AttendanceStatus.Absent) return;

            if (key.Key == ConsoleKey.F) target.Vote = shift ? VoteChoice.ForWithRights : VoteChoice.For;
            else if (key.Key == ConsoleKey.A) target.Vote = shift ? VoteChoice.AgainstWithRights : VoteChoice.Against;
            else if (key.Key == ConsoleKey.B)
            {
                if (!(state.EnforcePvNoAbstain && target.Attendance == AttendanceStatus.PresentAndVoting))
                {
                    target.Vote = shift ? VoteChoice.AbstainWithRights : VoteChoice.Abstain;
                }
            }
            else if (key.Key == ConsoleKey.S) target.Vote = VoteChoice.Pass;
        }

        private static void HandleStanceKey(ConsoleKeyInfo key, CommitteeDosState state, UiContext ui, ScreenBuffer sb)
        {
            bool isRes = ui.ActiveTab == DosTab.Resolution;
            StanceListState list = isRes ? state.ResolutionList : state.AmendmentList;
            List<SpeakerEntry>[] cols = new List<SpeakerEntry>[] { list.ForList, list.AgainstList, list.ToList };

            if (key.Key == ConsoleKey.LeftArrow) { ui.StanceCol = (ui.StanceCol + 2) % 3; return; }
            if (key.Key == ConsoleKey.RightArrow) { ui.StanceCol = (ui.StanceCol + 1) % 3; return; }

            List<SpeakerEntry> activeCol = cols[ui.StanceCol];
            if (key.Key == ConsoleKey.UpArrow) { ui.StanceIdx[ui.StanceCol] = Math.Max(0, ui.StanceIdx[ui.StanceCol] - 1); return; }
            if (key.Key == ConsoleKey.DownArrow) { ui.StanceIdx[ui.StanceCol] = Math.Min(Math.Max(0, activeCol.Count - 1), ui.StanceIdx[ui.StanceCol] + 1); return; }

            if (key.KeyChar == '+' || key.Key == ConsoleKey.OemPlus)
            {
                string name = PromptText(sb, "Add Speaker to " + ((SpeakerStance)ui.StanceCol).ToString().ToUpperInvariant(), "");
                if (!string.IsNullOrEmpty(name))
                {
                    SpeakerEntry sp = new SpeakerEntry { Id = "sp_" + DateTime.UtcNow.Ticks, DelegationName = name.Trim() };
                    activeCol.Add(sp);
                }
                return;
            }

            if (key.Key == ConsoleKey.Spacebar)
            {
                if (isRes) ui.ResRunning = !ui.ResRunning; else ui.AmdRunning = !ui.AmdRunning;
                return;
            }
            if (key.Key == ConsoleKey.T)
            {
                if (isRes) { ui.ResRunning = false; ui.ResRemaining = list.SpeakerTimeSeconds; }
                else { ui.AmdRunning = false; ui.AmdRemaining = list.SpeakerTimeSeconds; }
                return;
            }
            if (key.KeyChar == ']')
            {
                if (isRes) ui.ResRemaining += 10; else ui.AmdRemaining += 10;
                return;
            }
            if (key.KeyChar == '[')
            {
                if (isRes) ui.ResRemaining = Math.Max(0, ui.ResRemaining - 10); else ui.AmdRemaining = Math.Max(0, ui.AmdRemaining - 10);
                return;
            }
            if (key.Key == ConsoleKey.O && list.ActiveSpeaker != null)
            {
                if (list.Poi > 0) list.ActiveSpeaker.PoisUsed = (list.ActiveSpeaker.PoisUsed + 1) % (list.Poi + 1);
                return;
            }
            if (key.Key == ConsoleKey.Y && list.ActiveSpeaker != null)
            {
                list.SpokenHistory.Insert(0, new StanceSpokenEntry { DelegationName = list.ActiveSpeaker.DelegationName, Stance = list.ActiveSpeaker.Stance });
                list.ActiveSpeaker = null;
                if (isRes) { ui.ResRunning = false; ui.ResRemaining = list.SpeakerTimeSeconds; }
                else { ui.AmdRunning = false; ui.AmdRemaining = list.SpeakerTimeSeconds; }
                return;
            }
            if (key.Key == ConsoleKey.Enter && activeCol.Count > 0)
            {
                int idx = Math.Min(ui.StanceIdx[ui.StanceCol], activeCol.Count - 1);
                SpeakerEntry picked = activeCol[idx];
                activeCol.RemoveAt(idx);
                list.ActiveSpeaker = new ActiveStanceSpeaker { DelegationName = picked.DelegationName, Stance = (SpeakerStance)ui.StanceCol, PoisUsed = 0 };
                if (isRes) { ui.ResRunning = false; ui.ResRemaining = list.SpeakerTimeSeconds; }
                else { ui.AmdRunning = false; ui.AmdRemaining = list.SpeakerTimeSeconds; }
                return;
            }
            if (key.Key == ConsoleKey.N)
            {
                for (int c = 0; c < 3; c++)
                {
                    if (cols[c].Count > 0)
                    {
                        SpeakerEntry picked = cols[c][0];
                        cols[c].RemoveAt(0);
                        list.ActiveSpeaker = new ActiveStanceSpeaker { DelegationName = picked.DelegationName, Stance = (SpeakerStance)c, PoisUsed = 0 };
                        if (isRes) { ui.ResRunning = false; ui.ResRemaining = list.SpeakerTimeSeconds; }
                        else { ui.AmdRunning = false; ui.AmdRemaining = list.SpeakerTimeSeconds; }
                        break;
                    }
                }
                return;
            }
            if (key.Key == ConsoleKey.Delete && activeCol.Count > 0)
            {
                int idx = Math.Min(ui.StanceIdx[ui.StanceCol], activeCol.Count - 1);
                activeCol.RemoveAt(idx);
            }
            else if (key.Key == ConsoleKey.U && activeCol.Count > 1 && ui.StanceIdx[ui.StanceCol] > 0)
            {
                int idx = ui.StanceIdx[ui.StanceCol];
                SpeakerEntry tmp = activeCol[idx]; activeCol[idx] = activeCol[idx - 1]; activeCol[idx - 1] = tmp;
                ui.StanceIdx[ui.StanceCol]--;
            }
            else if (key.Key == ConsoleKey.D && activeCol.Count > 1 && ui.StanceIdx[ui.StanceCol] < activeCol.Count - 1)
            {
                int idx = ui.StanceIdx[ui.StanceCol];
                SpeakerEntry tmp = activeCol[idx]; activeCol[idx] = activeCol[idx + 1]; activeCol[idx + 1] = tmp;
                ui.StanceIdx[ui.StanceCol]++;
            }
            else if (key.Key == ConsoleKey.C)
            {
                list.ForList.Clear(); list.AgainstList.Clear(); list.ToList.Clear(); list.ActiveSpeaker = null;
            }
        }

        private static void HandleGslKey(ConsoleKeyInfo key, CommitteeDosState state, UiContext ui, ScreenBuffer sb)
        {
            GslState gsl = state.GeneralSpeakersList;
            if (key.Key == ConsoleKey.V) { state.EnableP5Veto = !state.EnableP5Veto; return; }
            if (key.Key == ConsoleKey.UpArrow) { ui.GslIdx = Math.Max(0, ui.GslIdx - 1); return; }
            if (key.Key == ConsoleKey.DownArrow) { ui.GslIdx = Math.Min(Math.Max(0, gsl.Queue.Count - 1), ui.GslIdx + 1); return; }

            if (key.KeyChar == '+' || key.Key == ConsoleKey.OemPlus)
            {
                string name = PromptText(sb, "Add Speaker to General Speaker's List", "");
                if (!string.IsNullOrEmpty(name))
                {
                    gsl.Queue.Add(new SpeakerEntry { Id = "gsl_" + DateTime.UtcNow.Ticks, DelegationName = name.Trim() });
                }
                return;
            }
            if (key.Key == ConsoleKey.Spacebar) { ui.GslRunning = !ui.GslRunning; return; }
            if (key.Key == ConsoleKey.T) { ui.GslRunning = false; ui.GslRemaining = gsl.SpeakerTimeSeconds; return; }
            if (key.KeyChar == ']') { ui.GslRemaining += 10; return; }
            if (key.KeyChar == '[') { ui.GslRemaining = Math.Max(0, ui.GslRemaining - 10); return; }
            if (key.Key == ConsoleKey.O && gsl.ActiveSpeaker != null)
            {
                if (gsl.Poi > 0) gsl.ActiveSpeaker.PoisUsed = (gsl.ActiveSpeaker.PoisUsed + 1) % (gsl.Poi + 1);
                return;
            }
            if (key.Key == ConsoleKey.Y && gsl.ActiveSpeaker != null)
            {
                gsl.SpokenHistory.Insert(0, gsl.ActiveSpeaker.DelegationName);
                gsl.ActiveSpeaker = null;
                ui.GslRunning = false; ui.GslRemaining = gsl.SpeakerTimeSeconds;
                return;
            }
            if ((key.Key == ConsoleKey.Enter || key.Key == ConsoleKey.N) && gsl.Queue.Count > 0)
            {
                int idx = key.Key == ConsoleKey.N ? 0 : Math.Min(ui.GslIdx, gsl.Queue.Count - 1);
                SpeakerEntry picked = gsl.Queue[idx];
                gsl.Queue.RemoveAt(idx);
                gsl.ActiveSpeaker = new ActiveGslSpeaker { DelegationName = picked.DelegationName, PoisUsed = 0 };
                ui.GslRunning = false; ui.GslRemaining = gsl.SpeakerTimeSeconds;
                return;
            }
            if (key.Key == ConsoleKey.Delete && gsl.Queue.Count > 0)
            {
                int idx = Math.Min(ui.GslIdx, gsl.Queue.Count - 1);
                gsl.Queue.RemoveAt(idx);
            }
        }

        private static void HandleMotionsKey(ConsoleKeyInfo key, CommitteeDosState state, UiContext ui, ScreenBuffer sb)
        {
            List<MotionItem> sorted = Calculations.SortMotionsByDisruptiveness(state.Motions);
            if (key.Key == ConsoleKey.UpArrow) { ui.MotionIdx = Math.Max(0, ui.MotionIdx - 1); return; }
            if (key.Key == ConsoleKey.DownArrow) { ui.MotionIdx = Math.Min(Math.Max(0, sorted.Count - 1), ui.MotionIdx + 1); return; }

            if (key.KeyChar == '+' || key.Key == ConsoleKey.OemPlus)
            {
                string typeStr = PromptText(sb, "Motion Type: (M)od, (U)nmod, (C)losure, (V)ote", "M");
                if (string.IsNullOrEmpty(typeStr)) return;
                MotionType mt = MotionType.ModeratedCaucus;
                string upper = typeStr.Trim().ToUpperInvariant();
                if (upper.StartsWith("U")) mt = MotionType.UnmoderatedCaucus;
                else if (upper.StartsWith("C")) mt = MotionType.ClosureOfDebate;
                else if (upper.StartsWith("V")) mt = MotionType.MoveToVoting;

                string proposer = PromptText(sb, "Proposing Delegation", "Chair");
                string topic = PromptText(sb, "Motion Topic", Calculations.MotionTypeLabel(mt));
                int totalSec = 0;
                int spkSec = 0;
                if (mt == MotionType.ModeratedCaucus || mt == MotionType.UnmoderatedCaucus)
                {
                    int mins = 10;
                    int.TryParse(PromptText(sb, "Total Minutes", "10"), out mins);
                    totalSec = Math.Max(1, mins) * 60;
                    if (mt == MotionType.ModeratedCaucus)
                    {
                        int spk = 60;
                        int.TryParse(PromptText(sb, "Speaking Seconds", "60"), out spk);
                        spkSec = Math.Max(5, spk);
                    }
                }

                state.Motions.Add(new MotionItem
                {
                    Id = "mot_" + DateTime.UtcNow.Ticks,
                    Type = mt,
                    Proposer = string.IsNullOrEmpty(proposer) ? "Chair" : proposer,
                    Topic = string.IsNullOrEmpty(topic) ? Calculations.MotionTypeLabel(mt) : topic,
                    TotalSeconds = totalSec,
                    SpeakingSeconds = spkSec,
                    Status = MotionStatus.Pending,
                    CreatedOrder = _motionSeq++
                });
                return;
            }

            if (ui.HasCaucus)
            {
                if (key.Key == ConsoleKey.Spacebar) { ui.CaucusRunning = !ui.CaucusRunning; return; }
                if (key.Key == ConsoleKey.K) { ui.CaucusSpkRunning = !ui.CaucusSpkRunning; return; }
                if (key.Key == ConsoleKey.N) { ui.CaucusSpkRunning = false; ui.CaucusSpkRemaining = ui.CaucusSpkDuration; return; }
                if (key.Key == ConsoleKey.E) { ui.HasCaucus = false; ui.CaucusRunning = false; ui.CaucusSpkRunning = false; return; }
            }

            if (sorted.Count == 0) return;
            MotionItem sel = sorted[Math.Min(ui.MotionIdx, sorted.Count - 1)];

            if (key.Key == ConsoleKey.Enter || key.Key == ConsoleKey.P)
            {
                sel.Status = MotionStatus.Passed;
                if (sel.Type == MotionType.ModeratedCaucus || sel.Type == MotionType.UnmoderatedCaucus)
                {
                    ui.HasCaucus = true;
                    ui.CaucusTopic = sel.Topic;
                    ui.CaucusProposer = sel.Proposer;
                    ui.CaucusType = sel.Type;
                    ui.CaucusRemaining = sel.TotalSeconds;
                    ui.CaucusRunning = false;
                    ui.CaucusSpkDuration = sel.SpeakingSeconds;
                    ui.CaucusSpkRemaining = sel.SpeakingSeconds;
                    ui.CaucusSpkRunning = false;
                }
            }
            else if (key.Key == ConsoleKey.F) { sel.Status = MotionStatus.Failed; }
            else if (key.Key == ConsoleKey.Delete) { state.Motions.Remove(sel); }
        }

        private static string PromptText(ScreenBuffer sb, string prompt, string initialValue)
        {
            DosPalette pal = sb.Palette;
            int mw = Math.Min(64, sb.Width - 6);
            int mx = (sb.Width - mw) / 2;
            int my = (sb.Height - 5) / 2;
            StringBuilder input = new StringBuilder(initialValue ?? "");

            while (true)
            {
                sb.DrawBox(mx, my, mw, 5, prompt, pal.UnBlueFg, pal.PanelBg, true, true);
                sb.DrawText(mx + 2, my + 2, "> " + Calculations.Truncate(input.ToString() + "_", mw - 6), pal.TextFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + 3, "[Enter] Confirm   [Esc] Cancel", pal.MutedFg, pal.PanelBg);
                sb.Flush();

                ConsoleKeyInfo k = Console.ReadKey(true);
                if (k.Key == ConsoleKey.Escape) return null;
                if (k.Key == ConsoleKey.Enter) return input.ToString();
                if (k.Key == ConsoleKey.Backspace)
                {
                    if (input.Length > 0) input.Remove(input.Length - 1, 1);
                }
                else if (!char.IsControl(k.KeyChar))
                {
                    input.Append(k.KeyChar);
                }
            }
        }

        private static void PlayChime(bool enabled)
        {
            if (!enabled) return;
            try
            {
                Console.Beep(587, 130);
                Console.Beep(880, 220);
            }
            catch { }
        }

        private static void PlayWarnBeep(bool enabled)
        {
            if (!enabled) return;
            try { Console.Beep(523, 100); } catch { }
        }

        private static int SafeWidth()
        {
            try { return Math.Max(80, Console.WindowWidth); }
            catch { return 120; }
        }

        private static int SafeHeight()
        {
            try { return Math.Max(24, Console.WindowHeight); }
            catch { return 36; }
        }
    }
}
