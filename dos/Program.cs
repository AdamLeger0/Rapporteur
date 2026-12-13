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
        private static readonly Stack<string> _undoStack = new Stack<string>();

        private static void PushUndoSnapshot(string json)
        {
            if (string.IsNullOrEmpty(json)) return;
            _undoStack.Push(json);
            if (_undoStack.Count > 30)
            {
                string[] arr = _undoStack.ToArray();
                _undoStack.Clear();
                for (int i = 29; i >= 0; i--) _undoStack.Push(arr[i]);
            }
        }

        internal static void LogMinute(CommitteeDosState state, string category, string detail)
        {
            if (state == null) return;
            if (state.SessionMinutes == null) state.SessionMinutes = new List<MinuteEntry>();
            state.SessionMinutes.Add(new MinuteEntry
            {
                Timestamp = DateTime.Now.ToString("HH:mm:ss"),
                Category = category ?? "EVENT",
                Detail = detail ?? ""
            });
        }

        private static void RecordOutgoingStanceSpeaker(CommitteeDosState state, StanceListState list, string listLabel, int remainingSecs)
        {
            if (list == null || list.ActiveSpeaker == null) return;
            string remStr = Calculations.FormatTime(remainingSecs);
            if (list.SpokenHistory == null) list.SpokenHistory = new List<StanceSpokenEntry>();
            list.SpokenHistory.Insert(0, new StanceSpokenEntry
            {
                DelegationName = list.ActiveSpeaker.DelegationName,
                Stance = list.ActiveSpeaker.Stance,
                YieldNote = "Spoke (" + remStr + " left)"
            });
            LogMinute(state, "SPEAKER", listLabel + ": " + list.ActiveSpeaker.DelegationName + " [" + list.ActiveSpeaker.Stance.ToString().ToUpperInvariant() + "] finished speech (" + remStr + " left, POIs " + list.ActiveSpeaker.PoisUsed + "/" + list.Poi + ")");
        }

        private static void RecordOutgoingGslSpeaker(CommitteeDosState state, int remainingSecs)
        {
            if (state == null || state.GeneralSpeakersList == null || state.GeneralSpeakersList.ActiveSpeaker == null) return;
            GslState gsl = state.GeneralSpeakersList;
            string remStr = Calculations.FormatTime(remainingSecs);
            if (gsl.SpokenHistory == null) gsl.SpokenHistory = new List<string>();
            gsl.SpokenHistory.Insert(0, gsl.ActiveSpeaker.DelegationName + " (" + remStr + " left)");
            LogMinute(state, "SPEAKER", "GSL: " + gsl.ActiveSpeaker.DelegationName + " finished speech (" + remStr + " left, POIs " + gsl.ActiveSpeaker.PoisUsed + "/" + gsl.Poi + ")");
        }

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

            // 3. WUMUN 51 Presets verification
            if (Presets.Wumun51All.Length != 80) throw new Exception("WUMUN 51 All must have 80 entries.");
            if (Presets.CreateGeneralAssembly().Delegations.Count != 80) throw new Exception("GA must have 80 delegations.");
            if (Presets.CreateLegalCommittee().Delegations.Count != 80) throw new Exception("Legal must have 80 delegations.");
            if (Presets.CreatePolSec().Delegations.Count != 80) throw new Exception("PolSec must have 80 delegations.");
            if (Presets.CreateSocialHumanitarian().Delegations.Count != 80) throw new Exception("SocHum must have 80 delegations.");
            CommitteeDosState sc = Presets.CreateSecurityCouncil();
            if (sc.Delegations.Count != 15 || !sc.EnableP5Veto) throw new Exception("SC must have 15 delegations and P5 veto.");
            if (Presets.CreateUnccd().Delegations.Count != 40) throw new Exception("UNCCD must have 40 delegations.");
            if (Presets.CreateCopuos().Delegations.Count != 38) throw new Exception("COPUOS must have 38 delegations.");
            if (Presets.CreateImo().Delegations.Count != 40) throw new Exception("IMO must have 40 delegations.");
            if (Presets.CreateIcj().Delegations.Count != 15) throw new Exception("ICJ must have 15 delegations.");

            // 3b. Alias & auto-select verification
            if (Presets.NormalizeMemberStateName("drc") != "Democratic Republic of the Congo") throw new Exception("Alias drc failed.");
            if (Presets.NormalizeMemberStateName("usa") != "United States") throw new Exception("Alias usa failed.");
            List<string> ukMatches = Presets.FilterMemberStates("uk", Presets.Wumun51All);
            if (ukMatches.Count == 0 || ukMatches[0] != "United Kingdom") throw new Exception("FilterMemberStates uk failed.");

            // 4. Vote tally + P5 veto check + Abstention threshold reduction
            sc.Delegations[0].Vote = VoteChoice.For;
            Delegation p5Del = sc.Delegations.Find(delegate(Delegation d) { return d.IsP5; });
            if (p5Del == null) throw new Exception("SC must include P5 delegations.");
            p5Del.Vote = VoteChoice.AgainstWithRights;
            VoteTallyResult tally = Calculations.CalculateVoteTallies(sc);
            if (tally.Outcome != "VETOED") throw new Exception("P5 against vote must trigger VETOED.");

            CommitteeDosState absTest = Presets.CreateBlankCommittee();
            for (int i = 0; i < 10; i++)
            {
                absTest.Delegations.Add(new Delegation { Id = "a" + i, Name = "State " + i, Attendance = AttendanceStatus.Present, Vote = i < 4 ? VoteChoice.For : (i < 6 ? VoteChoice.Against : VoteChoice.Abstain) });
            }
            VoteTallyResult absTally = Calculations.CalculateVoteTallies(absTest);
            if (absTally.EffectiveVoting != 6 || absTally.SimpleMajority != 4 || absTally.RequiredToPass != 4 || absTally.Outcome != "PASSED")
            {
                throw new Exception("Abstentions must reduce effective voting pool and simple majority threshold.");
            }
            absTest.ImportantQuestion = true;
            VoteTallyResult absIqTally = Calculations.CalculateVoteTallies(absTest);
            if (absIqTally.TwoThirds != 4 || absIqTally.RequiredToPass != 4 || absIqTally.Outcome != "PASSED")
            {
                throw new Exception("Abstentions must reduce 2/3rd majority threshold.");
            }
            for (int i = 0; i < 10; i++) absTest.Delegations[i].Vote = VoteChoice.Abstain;
            VoteTallyResult allAbs = Calculations.CalculateVoteTallies(absTest);
            if (allAbs.EffectiveVoting != 0 || allAbs.Outcome != "FAILED")
            {
                throw new Exception("All abstentions must fail.");
            }

            // 4b. Custom speaker time parsing, custom motion disruptiveness, stance rotation, and JSON undo round-trip
            if (Calculations.ParseTimeInput("2:45") != 165) throw new Exception("ParseTimeInput 2:45 failed.");
            if (Calculations.ParseTimeInput("1m 30s") != 90) throw new Exception("ParseTimeInput 1m 30s failed.");
            List<MotionItem> mList = new List<MotionItem>();
            mList.Add(new MotionItem { Id = "u", Type = MotionType.UnmoderatedCaucus, Topic = "Unmod" });
            mList.Add(new MotionItem { Id = "c", Type = MotionType.Custom, Topic = "Dais Priority", CustomDisruptiveness = 8 });
            List<MotionItem> mSorted = Calculations.SortMotionsByDisruptiveness(mList);
            if (mSorted[0].Id != "c") throw new Exception("Custom disruptiveness 8 must sort before UnmoderatedCaucus.");
            if (string.IsNullOrEmpty(Persistence.GetExportDirectory())) throw new Exception("GetExportDirectory failed.");

            StanceListState rotList = new StanceListState();
            rotList.ForList.Add(new SpeakerEntry { Id = "rf", DelegationName = "France" });
            rotList.AgainstList.Add(new SpeakerEntry { Id = "ra", DelegationName = "Brazil" });
            rotList.ToList.Add(new SpeakerEntry { Id = "rt", DelegationName = "Japan" });
            if (ResolveNextStanceColumn(rotList) != 0) throw new Exception("Rotation must start at For.");
            rotList.NextRotationStance = SpeakerStance.Against;
            if (ResolveNextStanceColumn(rotList) != 1) throw new Exception("Rotation must advance to Against.");
            rotList.NextRotationStance = SpeakerStance.To;
            if (ResolveNextStanceColumn(rotList) != 2) throw new Exception("Rotation must advance to To.");
            rotList.ForList.Clear();
            rotList.AgainstList.Clear();
            rotList.NextRotationStance = SpeakerStance.For;
            if (ResolveNextStanceColumn(rotList) != 2) throw new Exception("Rotation must skip empty queues cleanly.");
            string snap = Persistence.SerializeState(sc);
            sc.CommitteeName = "Changed";
            CommitteeDosState restored = Persistence.DeserializeState(snap);
            if (restored.CommitteeName != "Security Council") throw new Exception("Undo snapshot round-trip failed.");
            sc = restored;

            // 5. Session Minutes & Recently Spoken verification
            GslState scGsl = sc.GeneralSpeakersList;
            scGsl.Queue.Add(new SpeakerEntry { Id = "t1", DelegationName = "France" });
            scGsl.Queue.Add(new SpeakerEntry { Id = "t2", DelegationName = "Brazil" });
            scGsl.Queue.Add(new SpeakerEntry { Id = "t3", DelegationName = "Japan" });
            scGsl.ActiveSpeaker = new ActiveGslSpeaker { DelegationName = scGsl.Queue[0].DelegationName, PoisUsed = 0 };
            scGsl.Queue.RemoveAt(0);
            LogMinute(sc, "SPEAKER", "GSL: Called " + scGsl.ActiveSpeaker.DelegationName + " to the floor");

            RecordOutgoingGslSpeaker(sc, 12);
            scGsl.ActiveSpeaker = new ActiveGslSpeaker { DelegationName = scGsl.Queue[0].DelegationName, PoisUsed = 1 };
            scGsl.Queue.RemoveAt(0);
            LogMinute(sc, "SPEAKER", "GSL: Called " + scGsl.ActiveSpeaker.DelegationName + " to the floor");
            if (scGsl.SpokenHistory.Count != 1 || !scGsl.SpokenHistory[0].Contains("France"))
            {
                throw new Exception("Outgoing speaker France should move into SpokenHistory.");
            }

            scGsl.SpokenHistory.Insert(0, scGsl.ActiveSpeaker.DelegationName + " (Yield to Chair 00:05)");
            LogMinute(sc, "YIELD", "GSL: Brazil -> Yield to the Chair (00:05 left)");
            scGsl.SpokenHistory.Clear();
            LogMinute(sc, "SESSION", "GSL: Cleared on-screen Recently Spoken display");
            if (scGsl.SpokenHistory.Count != 0) throw new Exception("SpokenHistory clear failed.");
            if (sc.SessionMinutes.Count < 4) throw new Exception("SessionMinutes must keep historical events after clearing display.");
            string minutesTxt = Persistence.BuildMinutesText(sc);
            if (!minutesTxt.Contains("CHRONOLOGICAL SESSION MINUTES:") || !minutesTxt.Contains("France") || !minutesTxt.Contains("Yield to the Chair"))
            {
                throw new Exception("BuildMinutesText missing expected chronological events.");
            }

            // Re-populate sample floor state to verify GSL & Resolution UI rendering
            scGsl.SpokenHistory.Add("Brazil (Yield to Chair 00:05)");
            scGsl.SpokenHistory.Add("France (00:12 left)");
            scGsl.ActiveSpeaker = new ActiveGslSpeaker { DelegationName = scGsl.Queue[0].DelegationName, PoisUsed = 1 };
            scGsl.Queue.RemoveAt(0);
            scGsl.Queue.Add(new SpeakerEntry { Id = "t4", DelegationName = "China" });
            scGsl.Queue.Add(new SpeakerEntry { Id = "t5", DelegationName = "United Kingdom" });

            sc.ResolutionList.ActiveSpeaker = new ActiveStanceSpeaker { DelegationName = "United States", Stance = SpeakerStance.For, PoisUsed = 0 };
            sc.ResolutionList.ForList.Add(new SpeakerEntry { Id = "r1", DelegationName = "Denmark" });
            sc.ResolutionList.SpokenHistory.Add(new StanceSpokenEntry { DelegationName = "Greece", Stance = SpeakerStance.Against, YieldNote = "Yield to Comments (00:08)" });

            UiContext testUi = new UiContext();
            testUi.ActiveTab = DosTab.GeneralSpeakers;
            testUi.GslRemaining = scGsl.SpeakerTimeSeconds;
            testUi.ResRemaining = sc.ResolutionList.SpeakerTimeSeconds;

            ScreenBuffer sb = new ScreenBuffer(110, 36, DosTheme.UnObsidian);
            Views.RenderMainShell(sb, sc, testUi);
            string gslFrame = sb.RenderPlainText();
            if (!gslFrame.Contains("0. [") || !gslFrame.Contains("UP NEXT") || !gslFrame.Contains("RECENTLY SPOKEN"))
            {
                throw new Exception("GSL render missing 0. speaker slot / UP NEXT / RECENTLY SPOKEN.");
            }

            testUi.ActiveTab = DosTab.Resolution;
            Views.RenderMainShell(sb, sc, testUi);
            string resFrame = sb.RenderPlainText();
            if (!resFrame.Contains("0. [") || !resFrame.Contains("RECENTLY SPOKEN"))
            {
                throw new Exception("Resolution render missing 0. speaker slot / RECENTLY SPOKEN.");
            }

            Views.RenderSplash(sb, false);
            string splashText = sb.RenderPlainText();
            if (!splashText.Contains("WUMUN 51") || !splashText.Contains("General Assembly"))
            {
                throw new Exception("Splash render missing WUMUN 51 / General Assembly.");
            }

            Console.WriteLine("SELF-TEST PASSED (WUMUN math, 9 WUMUN 51 presets, P5 veto, Earth+Olive ASCII, Minutes Log, Slot 0 UI).");
            Console.WriteLine();
            Console.WriteLine("--- GSL ACTIVE SPEAKER & RECENTLY SPOKEN PREVIEW ---");
            Console.WriteLine(gslFrame);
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
            if (state.SessionMinutes == null) state.SessionMinutes = new List<MinuteEntry>();
            if (state.SessionMinutes.Count == 0)
            {
                LogMinute(state, "SESSION", "Session opened: " + state.CommitteeName + " (" + state.Delegations.Count + " delegations)");
            }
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

        private static CommitteeDosState TryLoadWumunPresetByKey(ConsoleKey key)
        {
            if (key == ConsoleKey.D1 || key == ConsoleKey.NumPad1) return Presets.CreateGeneralAssembly();
            if (key == ConsoleKey.D2 || key == ConsoleKey.NumPad2) return Presets.CreateLegalCommittee();
            if (key == ConsoleKey.D3 || key == ConsoleKey.NumPad3) return Presets.CreatePolSec();
            if (key == ConsoleKey.D4 || key == ConsoleKey.NumPad4) return Presets.CreateSocialHumanitarian();
            if (key == ConsoleKey.D5 || key == ConsoleKey.NumPad5) return Presets.CreateSecurityCouncil();
            if (key == ConsoleKey.D6 || key == ConsoleKey.NumPad6) return Presets.CreateUnccd();
            if (key == ConsoleKey.D7 || key == ConsoleKey.NumPad7) return Presets.CreateCopuos();
            if (key == ConsoleKey.D8 || key == ConsoleKey.NumPad8) return Presets.CreateImo();
            if (key == ConsoleKey.D9 || key == ConsoleKey.NumPad9) return Presets.CreateIcj();
            return null;
        }

        private static CommitteeDosState ShowSplashAndChoosePreset(ScreenBuffer sb)
        {
            bool hasSaved = Persistence.HasSavedState();
            while (true)
            {
                sb.Resize(SafeWidth(), SafeHeight());
                Views.RenderSplash(sb, hasSaved);
                sb.Flush();

                if (!Console.KeyAvailable)
                {
                    Thread.Sleep(250);
                    continue;
                }

                ConsoleKeyInfo key = Console.ReadKey(true);
                if (key.Key == ConsoleKey.Enter) return Presets.CreateBlankCommittee();
                CommitteeDosState preset = TryLoadWumunPresetByKey(key.Key);
                if (preset != null) return preset;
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
                if (ui.ResRemaining == 0)
                {
                    ui.ResRunning = false;
                    PlayChime(state.SoundEnabled);
                    if (state.ResolutionList.ActiveSpeaker != null)
                    {
                        LogMinute(state, "TIMER", "Resolution time expired: " + state.ResolutionList.ActiveSpeaker.DelegationName);
                    }
                }
                else if (ui.ResRemaining == 10 && state.ResolutionList.SpeakerTimeSeconds > 12) PlayWarnBeep(state.SoundEnabled);
            }
            if (ui.AmdRunning && ui.AmdRemaining > 0)
            {
                ui.AmdRemaining--;
                if (ui.AmdRemaining == 0)
                {
                    ui.AmdRunning = false;
                    PlayChime(state.SoundEnabled);
                    if (state.AmendmentList.ActiveSpeaker != null)
                    {
                        LogMinute(state, "TIMER", "Amendment time expired: " + state.AmendmentList.ActiveSpeaker.DelegationName);
                    }
                }
                else if (ui.AmdRemaining == 10 && state.AmendmentList.SpeakerTimeSeconds > 12) PlayWarnBeep(state.SoundEnabled);
            }
            if (ui.GslRunning && ui.GslRemaining > 0)
            {
                ui.GslRemaining--;
                if (ui.GslRemaining == 0)
                {
                    ui.GslRunning = false;
                    PlayChime(state.SoundEnabled);
                    if (state.GeneralSpeakersList.ActiveSpeaker != null)
                    {
                        LogMinute(state, "TIMER", "GSL time expired: " + state.GeneralSpeakersList.ActiveSpeaker.DelegationName);
                    }
                }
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
                        LogMinute(state, "CAUCUS", "Caucus time expired: " + ui.CaucusTopic);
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

            if ((key.Modifiers & ConsoleModifiers.Control) != 0 && key.Key == ConsoleKey.Z)
            {
                if (_undoStack.Count > 0)
                {
                    CommitteeDosState prev = Persistence.DeserializeState(_undoStack.Pop());
                    if (prev != null)
                    {
                        state = prev;
                        sb.SetTheme(state.Theme);
                        ui.ResRemaining = state.ResolutionList.SpeakerTimeSeconds;
                        ui.AmdRemaining = state.AmendmentList.SpeakerTimeSeconds;
                        ui.GslRemaining = state.GeneralSpeakersList.SpeakerTimeSeconds;
                        ui.ResRunning = false;
                        ui.AmdRunning = false;
                        ui.GslRunning = false;
                        LogMinute(state, "UNDO", "Reverted most recent dais action");
                        ui.StatusNotice = "Reverted (" + _undoStack.Count + " undo left)";
                    }
                }
                else
                {
                    ui.StatusNotice = "Nothing to undo.";
                }
                return false;
            }

            if ((key.Modifiers & ConsoleModifiers.Control) != 0 && key.Key == ConsoleKey.E)
            {
                TriggerMinutesExport(state, ui);
                return false;
            }

            string beforeSnap = Persistence.SerializeState(state);

            // Modal Input Handling
            if (!string.IsNullOrEmpty(ui.ActiveModal))
            {
                HandleModalKey(key, ref state, ui, sb);
            }
            else if (ui.ActiveTab == DosTab.RollCall)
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

            string afterSnap = Persistence.SerializeState(state);
            if (afterSnap != beforeSnap)
            {
                PushUndoSnapshot(beforeSnap);
            }

            return false;
        }

        private static void TriggerMinutesExport(CommitteeDosState state, UiContext ui)
        {
            try
            {
                LogMinute(state, "EXPORT", "Exported Session Minutes TXT");
                string path = Persistence.ExportMinutesTxt(state);
                ui.LastExportKind = "SESSION MINUTES (.TXT)";
                ui.LastExportPath = path;
                ui.LastExportTime = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss");
                ui.LastExportEvents = state.SessionMinutes != null ? state.SessionMinutes.Count : 0;
                ui.ActiveModal = "EXPORT_DONE";
                ui.StatusNotice = "Downloaded Minutes: " + System.IO.Path.GetFileName(path);
                PlayWarnBeep(state.SoundEnabled);
            }
            catch (Exception ex)
            {
                ui.StatusNotice = Calculations.Truncate("Export failed: " + ex.Message, 36);
            }
        }

        private static void TriggerCsvExport(CommitteeDosState state, UiContext ui)
        {
            try
            {
                LogMinute(state, "EXPORT", "Exported Roll Call CSV");
                string path = Persistence.ExportRollCallCsv(state);
                ui.LastExportKind = "ROLL CALL ROSTER (.CSV)";
                ui.LastExportPath = path;
                ui.LastExportTime = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss");
                ui.LastExportEvents = state.Delegations != null ? state.Delegations.Count : 0;
                ui.ActiveModal = "EXPORT_DONE";
                ui.StatusNotice = "Downloaded CSV: " + System.IO.Path.GetFileName(path);
                PlayWarnBeep(state.SoundEnabled);
            }
            catch (Exception ex)
            {
                ui.StatusNotice = Calculations.Truncate("Export failed: " + ex.Message, 36);
            }
        }

        private static void HandleModalKey(ConsoleKeyInfo key, ref CommitteeDosState state, UiContext ui, ScreenBuffer sb)
        {
            if (ui.ActiveModal == "EXPORT_DONE")
            {
                if (key.Key == ConsoleKey.Escape || key.Key == ConsoleKey.Enter)
                {
                    ui.ActiveModal = "";
                    return;
                }
                if (key.Key == ConsoleKey.O && !string.IsNullOrEmpty(ui.LastExportPath))
                {
                    try
                    {
                        Process.Start("explorer.exe", "/select,\"" + ui.LastExportPath + "\"");
                    }
                    catch
                    {
                        try
                        {
                            string dir = System.IO.Path.GetDirectoryName(ui.LastExportPath);
                            if (!string.IsNullOrEmpty(dir)) Process.Start("explorer.exe", "\"" + dir + "\"");
                        }
                        catch { }
                    }
                    return;
                }
                if (key.Key == ConsoleKey.V && !string.IsNullOrEmpty(ui.LastExportPath))
                {
                    try
                    {
                        Process.Start(new ProcessStartInfo { FileName = ui.LastExportPath, UseShellExecute = true });
                    }
                    catch { }
                    return;
                }
                return;
            }

            if (key.Key == ConsoleKey.Escape || (ui.ActiveModal == "HELP" && key.Key == ConsoleKey.Enter))
            {
                ui.ActiveModal = "";
                return;
            }

            if (ui.ActiveModal == "SETUP")
            {
                if (key.Key == ConsoleKey.D0 || key.Key == ConsoleKey.NumPad0)
                {
                    state = ApplyPresetPreservePrefs(Presets.CreateBlankCommittee(), state);
                    LogMinute(state, "SESSION", "Loaded Blank Committee preset");
                    ui.StatusNotice = "Loaded Blank";
                    return;
                }
                CommitteeDosState chosenPreset = TryLoadWumunPresetByKey(key.Key);
                if (chosenPreset != null)
                {
                    state = ApplyPresetPreservePrefs(chosenPreset, state);
                    ui.ResRemaining = state.ResolutionList.SpeakerTimeSeconds;
                    ui.AmdRemaining = state.AmendmentList.SpeakerTimeSeconds;
                    ui.GslRemaining = state.GeneralSpeakersList.SpeakerTimeSeconds;
                    LogMinute(state, "SESSION", "Loaded WUMUN 51 preset: " + state.CommitteeName + " (" + state.Delegations.Count + " delegations)");
                    ui.StatusNotice = "Loaded " + state.CommitteeName;
                    return;
                }
                if (key.Key == ConsoleKey.E)
                {
                    string name = PromptText(sb, "Committee Name", state.CommitteeName);
                    if (!string.IsNullOrEmpty(name))
                    {
                        state.CommitteeName = name;
                        LogMinute(state, "SESSION", "Committee renamed to: " + name);
                    }
                }
                else if (key.Key == ConsoleKey.Q)
                {
                    state.ImportantQuestion = !state.ImportantQuestion;
                    LogMinute(state, "RULE", "Important Question set to " + (state.ImportantQuestion ? "YES (2/3rd)" : "NO (Simple)"));
                }
                else if (key.Key == ConsoleKey.V)
                {
                    state.EnforcePvNoAbstain = !state.EnforcePvNoAbstain;
                    LogMinute(state, "RULE", "Enforce P&V No-Abstain set to " + (state.EnforcePvNoAbstain ? "ON" : "OFF"));
                }
                else if (key.Key == ConsoleKey.P)
                {
                    state.EnableP5Veto = !state.EnableP5Veto;
                    LogMinute(state, "RULE", "P5 Veto tracking set to " + (state.EnableP5Veto ? "ON" : "OFF"));
                }
                else if (key.Key == ConsoleKey.S) { state.SoundEnabled = !state.SoundEnabled; }
                else if (key.Key == ConsoleKey.T)
                {
                    string poiStr = PromptText(sb, "POIs Allowed (number)", "2");
                    int p;
                    if (int.TryParse(poiStr, out p) && p >= 0)
                    {
                        if (ui.ActiveTab == DosTab.Resolution) state.ResolutionList.Poi = p;
                        else if (ui.ActiveTab == DosTab.Amendment) state.AmendmentList.Poi = p;
                        else if (ui.ActiveTab == DosTab.GeneralSpeakers) state.GeneralSpeakersList.Poi = p;
                        else state.RollCallPoi = p;
                        LogMinute(state, "RULE", ui.ActiveTab.ToString() + " POIs allowed set to " + p);
                    }
                    string secStr = PromptText(sb, "Speaker Time (e.g. 1:30, 45s, 2m)", "30");
                    int s = Calculations.ParseTimeInput(secStr);
                    if (s >= 1)
                    {
                        if (ui.ActiveTab == DosTab.Resolution) { state.ResolutionList.SpeakerTimeSeconds = s; ui.ResRemaining = s; }
                        else if (ui.ActiveTab == DosTab.Amendment) { state.AmendmentList.SpeakerTimeSeconds = s; ui.AmdRemaining = s; }
                        else if (ui.ActiveTab == DosTab.GeneralSpeakers) { state.GeneralSpeakersList.SpeakerTimeSeconds = s; ui.GslRemaining = s; }
                        else state.RollCallSpeakerTimeSeconds = s;
                        LogMinute(state, "RULE", ui.ActiveTab.ToString() + " speaker time set to " + Calculations.FormatTime(s));
                    }
                }
                else if (key.Key == ConsoleKey.I)
                {
                    ui.ActiveModal = "";
                    ImportMemberStatesModal(sb, state, ui);
                }
                else if (key.Key == ConsoleKey.X)
                {
                    TriggerCsvExport(state, ui);
                }
                else if (key.Key == ConsoleKey.M)
                {
                    TriggerMinutesExport(state, ui);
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

        private static List<string> GetCandidateDelegations(CommitteeDosState state, bool presentOnly)
        {
            List<string> list = new List<string>();
            for (int i = 0; i < state.Delegations.Count; i++)
            {
                Delegation d = state.Delegations[i];
                if (!presentOnly || d.Attendance != AttendanceStatus.Absent)
                {
                    list.Add(d.Name);
                }
            }
            if (list.Count == 0 && state.Delegations.Count > 0)
            {
                for (int i = 0; i < state.Delegations.Count; i++) list.Add(state.Delegations[i].Name);
            }
            if (list.Count == 0)
            {
                list.AddRange(Presets.AllUnMemberStates);
            }
            return list;
        }

        private static int AddDelegationsBatch(CommitteeDosState state, IEnumerable<string> rawNames)
        {
            HashSet<string> existing = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < state.Delegations.Count; i++)
            {
                existing.Add(state.Delegations[i].Name);
            }

            int added = 0;
            foreach (string raw in rawNames)
            {
                string norm = Presets.NormalizeMemberStateName(raw);
                if (string.IsNullOrEmpty(norm) || existing.Contains(norm)) continue;
                existing.Add(norm);
                Delegation d = new Delegation();
                d.Id = "del_" + DateTime.UtcNow.Ticks + "_" + added;
                d.Name = norm;
                d.Attendance = AttendanceStatus.Present;
                d.Vote = VoteChoice.None;
                d.IsP5 = Presets.IsP5Member(norm);
                state.Delegations.Add(d);
                added++;
            }

            if (added > 0)
            {
                state.Delegations.Sort(delegate(Delegation x, Delegation y) { return string.Compare(x.Name, y.Name, StringComparison.OrdinalIgnoreCase); });
            }
            return added;
        }

        private static void HandleRollCallKey(ConsoleKeyInfo key, ref CommitteeDosState state, UiContext ui, ScreenBuffer sb)
        {
            if (state.Delegations.Count == 0)
            {
                CommitteeDosState chosen = TryLoadWumunPresetByKey(key.Key);
                if (chosen != null)
                {
                    state = ApplyPresetPreservePrefs(chosen, state);
                    ui.ResRemaining = state.ResolutionList.SpeakerTimeSeconds;
                    ui.AmdRemaining = state.AmendmentList.SpeakerTimeSeconds;
                    ui.GslRemaining = state.GeneralSpeakersList.SpeakerTimeSeconds;
                    LogMinute(state, "SESSION", "Loaded WUMUN 51 preset: " + state.CommitteeName + " (" + state.Delegations.Count + " delegations)");
                    ui.StatusNotice = "Loaded " + state.CommitteeName;
                    return;
                }
            }

            if (key.Key == ConsoleKey.M)
            {
                ImportMemberStatesModal(sb, state, ui);
                return;
            }

            if (key.KeyChar == '+' || key.Key == ConsoleKey.OemPlus)
            {
                List<string> candidates = new List<string>(Presets.AllUnMemberStates);
                string picked = PickFromListModal(sb, "ADD MEMBER STATE (TYPE TO AUTO-SELECT)", candidates, true, true);
                if (!string.IsNullOrEmpty(picked))
                {
                    string norm = Presets.NormalizeMemberStateName(picked);
                    int added = AddDelegationsBatch(state, new string[] { picked });
                    if (added > 0) LogMinute(state, "ROSTER", "Added delegation: " + norm);
                    ui.StatusNotice = added > 0 ? ("Added " + norm) : "Delegation already in roster.";
                }
                return;
            }

            if (key.Key == ConsoleKey.I)
            {
                state.ImportantQuestion = !state.ImportantQuestion;
                LogMinute(state, "RULE", "Important Question set to " + (state.ImportantQuestion ? "YES (2/3rd)" : "NO (Simple)"));
                return;
            }
            if (key.Key == ConsoleKey.R)
            {
                for (int i = 0; i < state.Delegations.Count; i++) state.Delegations[i].Vote = VoteChoice.None;
                LogMinute(state, "VOTE", "All votes reset");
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
                    LogMinute(state, "VOTE", "Logged \"" + title + "\": " + t.Outcome + " (For " + t.TotalFor + ", Against " + t.TotalAgainst + ", Abstain " + t.TotalAbstain + ", Req " + t.RequiredToPass + ")");
                    ui.StatusNotice = "Logged: " + title;
                }
                return;
            }

            if (state.Delegations.Count == 0) return;

            if (key.Key == ConsoleKey.C)
            {
                ui.GuidedVoteActive = false;
                ui.GuidedAttendanceActive = !ui.GuidedAttendanceActive;
                if (ui.GuidedAttendanceActive)
                {
                    ui.GuidedAttendanceIndex = 0;
                    ui.RollSelectedIndex = 0;
                }
                return;
            }
            if (key.Key == ConsoleKey.G)
            {
                ui.GuidedAttendanceActive = false;
                ui.GuidedVoteActive = !ui.GuidedVoteActive;
                return;
            }

            if (ui.GuidedAttendanceActive)
            {
                if (key.Key == ConsoleKey.Escape) { ui.GuidedAttendanceActive = false; return; }
                if (key.Key == ConsoleKey.Backspace)
                {
                    ui.GuidedAttendanceIndex = Math.Max(0, ui.GuidedAttendanceIndex - 1);
                    ui.RollSelectedIndex = ui.GuidedAttendanceIndex;
                    return;
                }
                Delegation cur = state.Delegations[Math.Max(0, Math.Min(ui.GuidedAttendanceIndex, state.Delegations.Count - 1))];
                bool advance = false;
                if (key.Key == ConsoleKey.P)
                {
                    cur.Attendance = AttendanceStatus.Present;
                    advance = true;
                }
                else if (key.Key == ConsoleKey.V)
                {
                    cur.Attendance = AttendanceStatus.PresentAndVoting;
                    if (state.EnforcePvNoAbstain && (cur.Vote == VoteChoice.Abstain || cur.Vote == VoteChoice.AbstainWithRights))
                    {
                        cur.Vote = VoteChoice.None;
                    }
                    advance = true;
                }
                else if (key.Key == ConsoleKey.X)
                {
                    cur.Attendance = AttendanceStatus.Absent;
                    cur.Vote = VoteChoice.None;
                    advance = true;
                }

                if (advance)
                {
                    if (ui.GuidedAttendanceIndex + 1 >= state.Delegations.Count)
                    {
                        ui.GuidedAttendanceActive = false;
                        AttendanceCounts att = Calculations.CountAttendance(state.Delegations);
                        VoteTallyResult qTally = Calculations.CalculateVoteTallies(state);
                        LogMinute(state, "ROLLCALL", "Guided roll call completed: " + att.TotalPresent + " Present (" + att.PresentOnly + " P, " + att.PresentAndVoting + " P&V, " + att.Absent + " Abs) | Maj " + qTally.SimpleMajority + ", 2/3 " + qTally.TwoThirds);
                        ui.StatusNotice = "Roll Call Complete: " + att.TotalPresent + " Present.";
                    }
                    else
                    {
                        ui.GuidedAttendanceIndex++;
                        ui.RollSelectedIndex = ui.GuidedAttendanceIndex;
                    }
                }
                return;
            }

            if ((key.Modifiers & ConsoleModifiers.Control) != 0)
            {
                if (key.Key == ConsoleKey.P)
                {
                    for (int i = 0; i < state.Delegations.Count; i++) state.Delegations[i].Attendance = AttendanceStatus.Present;
                    LogMinute(state, "ROLLCALL", "Marked all " + state.Delegations.Count + " delegations Present");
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
                    LogMinute(state, "ROLLCALL", "Marked all " + state.Delegations.Count + " delegations Absent");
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
            string tabLabel = isRes ? "Resolution" : "Amendment";
            StanceListState list = isRes ? state.ResolutionList : state.AmendmentList;
            List<SpeakerEntry>[] cols = new List<SpeakerEntry>[] { list.ForList, list.AgainstList, list.ToList };

            if (key.Key == ConsoleKey.LeftArrow) { ui.StanceCol = (ui.StanceCol + 2) % 3; return; }
            if (key.Key == ConsoleKey.RightArrow) { ui.StanceCol = (ui.StanceCol + 1) % 3; return; }

            List<SpeakerEntry> activeCol = cols[ui.StanceCol];
            if (key.Key == ConsoleKey.UpArrow) { ui.StanceIdx[ui.StanceCol] = Math.Max(0, ui.StanceIdx[ui.StanceCol] - 1); return; }
            if (key.Key == ConsoleKey.DownArrow) { ui.StanceIdx[ui.StanceCol] = Math.Min(Math.Max(0, activeCol.Count - 1), ui.StanceIdx[ui.StanceCol] + 1); return; }

            if (key.Key == ConsoleKey.H)
            {
                list.SpokenHistory.Clear();
                LogMinute(state, "SESSION", tabLabel + ": Cleared on-screen Recently Spoken display");
                ui.StatusNotice = "Cleared Recently Spoken (kept in Minutes).";
                return;
            }

            if (key.KeyChar == '+' || key.Key == ConsoleKey.OemPlus)
            {
                string name = PickFromListModal(sb, "ADD SPEAKER TO " + ((SpeakerStance)ui.StanceCol).ToString().ToUpperInvariant(), GetCandidateDelegations(state, true), true, true);
                if (!string.IsNullOrEmpty(name))
                {
                    string norm = Presets.NormalizeMemberStateName(name);
                    SpeakerEntry sp = new SpeakerEntry { Id = "sp_" + DateTime.UtcNow.Ticks, DelegationName = norm };
                    activeCol.Add(sp);
                    LogMinute(state, "QUEUE", tabLabel + ": Added " + norm + " to " + ((SpeakerStance)ui.StanceCol).ToString().ToUpperInvariant());
                }
                return;
            }

            if (key.Key == ConsoleKey.Spacebar)
            {
                if (isRes) ui.ResRunning = !ui.ResRunning; else ui.AmdRunning = !ui.AmdRunning;
                return;
            }
            if (key.Key == ConsoleKey.S)
            {
                string timeInput = PromptText(sb, "Custom Speaker Time (e.g. 1:45, 90s, 2m)", Calculations.FormatTime(list.SpeakerTimeSeconds));
                int customSecs = Calculations.ParseTimeInput(timeInput);
                if (customSecs >= 1)
                {
                    list.SpeakerTimeSeconds = customSecs;
                    if (isRes) { ui.ResRunning = false; ui.ResRemaining = customSecs; }
                    else { ui.AmdRunning = false; ui.AmdRemaining = customSecs; }
                    LogMinute(state, "RULE", tabLabel + " speaker time set to " + Calculations.FormatTime(customSecs));
                    ui.StatusNotice = "Time set to " + Calculations.FormatTime(customSecs);
                }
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
                if (list.Poi > 0)
                {
                    list.ActiveSpeaker.PoisUsed = (list.ActiveSpeaker.PoisUsed + 1) % (list.Poi + 1);
                    if (list.ActiveSpeaker.PoisUsed > 0)
                    {
                        LogMinute(state, "POI", tabLabel + ": " + list.ActiveSpeaker.DelegationName + " POI " + list.ActiveSpeaker.PoisUsed + "/" + list.Poi);
                    }
                }
                return;
            }
            if (key.Key == ConsoleKey.Y && list.ActiveSpeaker != null)
            {
                if (isRes) ui.ResRunning = false; else ui.AmdRunning = false;
                int rem = isRes ? ui.ResRemaining : ui.AmdRemaining;
                string remStr = Calculations.FormatTime(rem);
                List<string> yieldOpts = new List<string>(new string[]
                {
                    "Yield to the Chair",
                    "Yield to Questions (POIs)",
                    "Yield to Comments",
                    "Yield to Another Delegation",
                    "Finish Speech (No Yield)"
                });
                string choice = PickFromListModal(sb, "YIELD " + remStr + " REMAINING TIME", yieldOpts, false, false);
                if (string.IsNullOrEmpty(choice)) return;

                if (choice == "Yield to Another Delegation")
                {
                    string targetDel = PickFromListModal(sb, "YIELD REMAINING " + remStr + " TO DELEGATION", GetCandidateDelegations(state, true), true, true);
                    if (string.IsNullOrEmpty(targetDel)) return;
                    string normTarget = Presets.NormalizeMemberStateName(targetDel);
                    SpeakerStance curStance = list.ActiveSpeaker.Stance;
                    list.SpokenHistory.Insert(0, new StanceSpokenEntry { DelegationName = list.ActiveSpeaker.DelegationName, Stance = curStance, YieldNote = "Yielded " + remStr + " to " + normTarget });
                    LogMinute(state, "YIELD", tabLabel + ": " + list.ActiveSpeaker.DelegationName + " [" + curStance.ToString().ToUpperInvariant() + "] yielded " + remStr + " to " + normTarget);
                    RemoveSpeakerByName(list.ForList, normTarget);
                    RemoveSpeakerByName(list.AgainstList, normTarget);
                    RemoveSpeakerByName(list.ToList, normTarget);
                    list.ActiveSpeaker = new ActiveStanceSpeaker { DelegationName = normTarget, Stance = curStance, PoisUsed = 0 };
                    ui.StatusNotice = "Yielded " + remStr + " to " + normTarget;
                    return;
                }

                list.SpokenHistory.Insert(0, new StanceSpokenEntry { DelegationName = list.ActiveSpeaker.DelegationName, Stance = list.ActiveSpeaker.Stance, YieldNote = choice + " (" + remStr + ")" });
                LogMinute(state, "YIELD", tabLabel + ": " + list.ActiveSpeaker.DelegationName + " [" + list.ActiveSpeaker.Stance.ToString().ToUpperInvariant() + "] -> " + choice + " (" + remStr + " left)");
                list.ActiveSpeaker = null;
                if (isRes) ui.ResRemaining = list.SpeakerTimeSeconds;
                else ui.AmdRemaining = list.SpeakerTimeSeconds;
                ui.StatusNotice = choice;
                return;
            }
            if (key.Key == ConsoleKey.Enter && activeCol.Count > 0)
            {
                int prevRem = isRes ? ui.ResRemaining : ui.AmdRemaining;
                RecordOutgoingStanceSpeaker(state, list, tabLabel, prevRem);
                int idx = Math.Min(ui.StanceIdx[ui.StanceCol], activeCol.Count - 1);
                SpeakerEntry picked = activeCol[idx];
                activeCol.RemoveAt(idx);
                SpeakerStance pickedStance = (SpeakerStance)ui.StanceCol;
                list.ActiveSpeaker = new ActiveStanceSpeaker { DelegationName = picked.DelegationName, Stance = pickedStance, PoisUsed = 0 };
                list.NextRotationStance = (SpeakerStance)((ui.StanceCol + 1) % 3);
                LogMinute(state, "SPEAKER", tabLabel + ": Called " + picked.DelegationName + " [" + pickedStance.ToString().ToUpperInvariant() + "] to the floor");
                if (isRes) { ui.ResRunning = false; ui.ResRemaining = list.SpeakerTimeSeconds; }
                else { ui.AmdRunning = false; ui.AmdRemaining = list.SpeakerTimeSeconds; }
                return;
            }
            if (key.Key == ConsoleKey.N)
            {
                int nextCol = ResolveNextStanceColumn(list);
                if (nextCol >= 0)
                {
                    int prevRem = isRes ? ui.ResRemaining : ui.AmdRemaining;
                    RecordOutgoingStanceSpeaker(state, list, tabLabel, prevRem);
                    SpeakerEntry picked = cols[nextCol][0];
                    cols[nextCol].RemoveAt(0);
                    SpeakerStance pickedStance = (SpeakerStance)nextCol;
                    list.ActiveSpeaker = new ActiveStanceSpeaker { DelegationName = picked.DelegationName, Stance = pickedStance, PoisUsed = 0 };
                    list.NextRotationStance = (SpeakerStance)((nextCol + 1) % 3);
                    LogMinute(state, "SPEAKER", tabLabel + ": Called " + picked.DelegationName + " [" + pickedStance.ToString().ToUpperInvariant() + "] to the floor");
                    if (isRes) { ui.ResRunning = false; ui.ResRemaining = list.SpeakerTimeSeconds; }
                    else { ui.AmdRunning = false; ui.AmdRemaining = list.SpeakerTimeSeconds; }
                    ui.StatusNotice = pickedStance.ToString().ToUpperInvariant() + ": " + picked.DelegationName + " (Next: " + list.NextRotationStance.ToString().ToUpperInvariant() + ")";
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
                list.NextRotationStance = SpeakerStance.For;
                LogMinute(state, "QUEUE", tabLabel + ": Cleared active speaker and all stance queues");
            }
        }

        internal static int ResolveNextStanceColumn(StanceListState list)
        {
            if (list == null) return -1;
            List<SpeakerEntry>[] cols = new List<SpeakerEntry>[] { list.ForList, list.AgainstList, list.ToList };
            int start = (int)list.NextRotationStance;
            if (start < 0 || start > 2) start = 0;
            for (int offset = 0; offset < 3; offset++)
            {
                int colIdx = (start + offset) % 3;
                if (cols[colIdx] != null && cols[colIdx].Count > 0) return colIdx;
            }
            return -1;
        }

        private static void HandleGslKey(ConsoleKeyInfo key, CommitteeDosState state, UiContext ui, ScreenBuffer sb)
        {
            GslState gsl = state.GeneralSpeakersList;
            if (key.Key == ConsoleKey.V)
            {
                state.EnableP5Veto = !state.EnableP5Veto;
                LogMinute(state, "RULE", "P5 Veto tracking set to " + (state.EnableP5Veto ? "ON" : "OFF"));
                return;
            }
            if (key.Key == ConsoleKey.H)
            {
                gsl.SpokenHistory.Clear();
                LogMinute(state, "SESSION", "GSL: Cleared on-screen Recently Spoken display");
                ui.StatusNotice = "Cleared Recently Spoken (kept in Minutes).";
                return;
            }
            if (key.Key == ConsoleKey.UpArrow) { ui.GslIdx = Math.Max(0, ui.GslIdx - 1); return; }
            if (key.Key == ConsoleKey.DownArrow) { ui.GslIdx = Math.Min(Math.Max(0, gsl.Queue.Count - 1), ui.GslIdx + 1); return; }

            if (key.KeyChar == '+' || key.Key == ConsoleKey.OemPlus)
            {
                string name = PickFromListModal(sb, "ADD SPEAKER TO GENERAL SPEAKER'S LIST", GetCandidateDelegations(state, true), true, true);
                if (!string.IsNullOrEmpty(name))
                {
                    string norm = Presets.NormalizeMemberStateName(name);
                    gsl.Queue.Add(new SpeakerEntry { Id = "gsl_" + DateTime.UtcNow.Ticks, DelegationName = norm });
                    LogMinute(state, "QUEUE", "GSL: Added " + norm + " to queue");
                }
                return;
            }
            if (key.Key == ConsoleKey.Spacebar) { ui.GslRunning = !ui.GslRunning; return; }
            if (key.Key == ConsoleKey.S)
            {
                string timeInput = PromptText(sb, "Custom Speaker Time (e.g. 1:45, 90s, 2m)", Calculations.FormatTime(gsl.SpeakerTimeSeconds));
                int customSecs = Calculations.ParseTimeInput(timeInput);
                if (customSecs >= 1)
                {
                    gsl.SpeakerTimeSeconds = customSecs;
                    ui.GslRunning = false;
                    ui.GslRemaining = customSecs;
                    LogMinute(state, "RULE", "GSL speaker time set to " + Calculations.FormatTime(customSecs));
                    ui.StatusNotice = "GSL Time set to " + Calculations.FormatTime(customSecs);
                }
                return;
            }
            if (key.Key == ConsoleKey.T) { ui.GslRunning = false; ui.GslRemaining = gsl.SpeakerTimeSeconds; return; }
            if (key.KeyChar == ']') { ui.GslRemaining += 10; return; }
            if (key.KeyChar == '[') { ui.GslRemaining = Math.Max(0, ui.GslRemaining - 10); return; }
            if (key.Key == ConsoleKey.O && gsl.ActiveSpeaker != null)
            {
                if (gsl.Poi > 0)
                {
                    gsl.ActiveSpeaker.PoisUsed = (gsl.ActiveSpeaker.PoisUsed + 1) % (gsl.Poi + 1);
                    if (gsl.ActiveSpeaker.PoisUsed > 0)
                    {
                        LogMinute(state, "POI", "GSL: " + gsl.ActiveSpeaker.DelegationName + " POI " + gsl.ActiveSpeaker.PoisUsed + "/" + gsl.Poi);
                    }
                }
                return;
            }
            if (key.Key == ConsoleKey.Y && gsl.ActiveSpeaker != null)
            {
                ui.GslRunning = false;
                string remStr = Calculations.FormatTime(ui.GslRemaining);
                List<string> yieldOpts = new List<string>(new string[]
                {
                    "Yield to the Chair",
                    "Yield to Questions (POIs)",
                    "Yield to Comments",
                    "Yield to Another Delegation",
                    "Finish Speech (No Yield)"
                });
                string choice = PickFromListModal(sb, "YIELD " + remStr + " REMAINING TIME", yieldOpts, false, false);
                if (string.IsNullOrEmpty(choice)) return;

                if (choice == "Yield to Another Delegation")
                {
                    string targetDel = PickFromListModal(sb, "YIELD REMAINING " + remStr + " TO DELEGATION", GetCandidateDelegations(state, true), true, true);
                    if (string.IsNullOrEmpty(targetDel)) return;
                    string normTarget = Presets.NormalizeMemberStateName(targetDel);
                    gsl.SpokenHistory.Insert(0, gsl.ActiveSpeaker.DelegationName + " -> " + normTarget + " (" + remStr + ")");
                    LogMinute(state, "YIELD", "GSL: " + gsl.ActiveSpeaker.DelegationName + " yielded " + remStr + " to " + normTarget);
                    RemoveSpeakerByName(gsl.Queue, normTarget);
                    gsl.ActiveSpeaker = new ActiveGslSpeaker { DelegationName = normTarget, PoisUsed = 0 };
                    ui.StatusNotice = "Yielded " + remStr + " to " + normTarget;
                    return;
                }

                gsl.SpokenHistory.Insert(0, gsl.ActiveSpeaker.DelegationName + " (" + choice + " " + remStr + ")");
                LogMinute(state, "YIELD", "GSL: " + gsl.ActiveSpeaker.DelegationName + " -> " + choice + " (" + remStr + " left)");
                gsl.ActiveSpeaker = null;
                ui.GslRemaining = gsl.SpeakerTimeSeconds;
                ui.StatusNotice = choice;
                return;
            }
            if ((key.Key == ConsoleKey.Enter || key.Key == ConsoleKey.N) && gsl.Queue.Count > 0)
            {
                RecordOutgoingGslSpeaker(state, ui.GslRemaining);
                int idx = key.Key == ConsoleKey.N ? 0 : Math.Min(ui.GslIdx, gsl.Queue.Count - 1);
                SpeakerEntry picked = gsl.Queue[idx];
                gsl.Queue.RemoveAt(idx);
                gsl.ActiveSpeaker = new ActiveGslSpeaker { DelegationName = picked.DelegationName, PoisUsed = 0 };
                LogMinute(state, "SPEAKER", "GSL: Called " + picked.DelegationName + " to the floor");
                ui.GslRunning = false; ui.GslRemaining = gsl.SpeakerTimeSeconds;
                return;
            }
            if (key.Key == ConsoleKey.Delete && gsl.Queue.Count > 0)
            {
                int idx = Math.Min(ui.GslIdx, gsl.Queue.Count - 1);
                gsl.Queue.RemoveAt(idx);
            }
        }

        private static void RemoveSpeakerByName(List<SpeakerEntry> queue, string delegationName)
        {
            for (int i = queue.Count - 1; i >= 0; i--)
            {
                if (string.Equals(queue[i].DelegationName, delegationName, StringComparison.OrdinalIgnoreCase))
                {
                    queue.RemoveAt(i);
                }
            }
        }

        private static void HandleMotionsKey(ConsoleKeyInfo key, CommitteeDosState state, UiContext ui, ScreenBuffer sb)
        {
            List<MotionItem> sorted = Calculations.SortMotionsByDisruptiveness(state.Motions);
            List<MotionItem> pending = new List<MotionItem>();
            for (int i = 0; i < sorted.Count; i++)
            {
                if (sorted[i].Status == MotionStatus.Pending) pending.Add(sorted[i]);
            }

            if (key.Key == ConsoleKey.UpArrow) { ui.MotionIdx = Math.Max(0, ui.MotionIdx - 1); return; }
            if (key.Key == ConsoleKey.DownArrow) { ui.MotionIdx = Math.Min(Math.Max(0, pending.Count - 1), ui.MotionIdx + 1); return; }

            if (key.Key == ConsoleKey.X)
            {
                int removed = 0;
                for (int i = state.Motions.Count - 1; i >= 0; i--)
                {
                    if (state.Motions[i].Status != MotionStatus.Pending)
                    {
                        state.Motions.RemoveAt(i);
                        removed++;
                    }
                }
                if (removed > 0) LogMinute(state, "MOTION", "Cleared " + removed + " decided motions");
                ui.StatusNotice = "Cleared decided motions.";
                return;
            }
            if (key.Key == ConsoleKey.C)
            {
                state.Motions.Clear();
                ui.MotionIdx = 0;
                LogMinute(state, "MOTION", "Cleared all motions");
                ui.StatusNotice = "Cleared all motions.";
                return;
            }

            if (key.KeyChar == '+' || key.Key == ConsoleKey.OemPlus)
            {
                List<string> motionChoices = new List<string>(new string[]
                {
                    "Moderated Caucus",
                    "Unmoderated Caucus",
                    "Closure of Debate",
                    "Move to Voting Procedure",
                    "Table Debate",
                    "Set Speaker Time",
                    "Custom Motion"
                });
                string pickedType = PickFromListModal(sb, "SELECT MOTION TYPE (TYPE TO FILTER)", motionChoices, false, false);
                if (string.IsNullOrEmpty(pickedType)) return;

                MotionType mt = MotionType.Custom;
                if (pickedType == "Moderated Caucus") mt = MotionType.ModeratedCaucus;
                else if (pickedType == "Unmoderated Caucus") mt = MotionType.UnmoderatedCaucus;
                else if (pickedType == "Closure of Debate") mt = MotionType.ClosureOfDebate;
                else if (pickedType == "Move to Voting Procedure") mt = MotionType.MoveToVoting;
                else if (pickedType == "Table Debate") mt = MotionType.TableDebate;
                else if (pickedType == "Set Speaker Time") mt = MotionType.SetSpeakerTime;

                string proposer = PickFromListModal(sb, "PROPOSING DELEGATION (AUTO-SELECT)", GetCandidateDelegations(state, true), true, true);
                if (proposer == null) return;
                string topic = PromptText(sb, "Motion Topic", pickedType);
                int totalSec = 0;
                int spkSec = 0;
                int customRank = 0;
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
                else if (mt == MotionType.Custom)
                {
                    int r = 5;
                    int.TryParse(PromptText(sb, "Disruptiveness Rank 1-10 (Unmod=6, Mod=5, Close=4, Table=3)", "5"), out r);
                    customRank = Math.Max(1, Math.Min(10, r));
                }

                MotionItem addedMotion = new MotionItem
                {
                    Id = "mot_" + DateTime.UtcNow.Ticks,
                    Type = mt,
                    Proposer = string.IsNullOrEmpty(proposer) ? "Chair" : Presets.NormalizeMemberStateName(proposer),
                    Topic = string.IsNullOrEmpty(topic) ? pickedType : topic,
                    TotalSeconds = totalSec,
                    SpeakingSeconds = spkSec,
                    CustomDisruptiveness = customRank,
                    Status = MotionStatus.Pending,
                    CreatedOrder = _motionSeq++
                };
                state.Motions.Add(addedMotion);
                LogMinute(state, "MOTION", "Proposed [" + Calculations.MotionTypeLabel(addedMotion.Type) + " R:" + Calculations.MotionRank(addedMotion) + "] \"" + addedMotion.Topic + "\" by " + addedMotion.Proposer);
                return;
            }

            if (ui.HasCaucus)
            {
                if (key.Key == ConsoleKey.Spacebar) { ui.CaucusRunning = !ui.CaucusRunning; return; }
                if (key.Key == ConsoleKey.K) { ui.CaucusSpkRunning = !ui.CaucusSpkRunning; return; }
                if (key.Key == ConsoleKey.N) { ui.CaucusSpkRunning = false; ui.CaucusSpkRemaining = ui.CaucusSpkDuration; return; }
                if (key.Key == ConsoleKey.E)
                {
                    LogMinute(state, "CAUCUS", "Ended caucus \"" + ui.CaucusTopic + "\" (" + Calculations.FormatTime(ui.CaucusRemaining) + " left)");
                    ui.HasCaucus = false; ui.CaucusRunning = false; ui.CaucusSpkRunning = false;
                    return;
                }
            }

            if (pending.Count == 0) return;
            MotionItem sel = pending[Math.Min(ui.MotionIdx, pending.Count - 1)];

            if (key.Key == ConsoleKey.Enter || key.Key == ConsoleKey.P)
            {
                sel.Status = MotionStatus.Passed;
                LogMinute(state, "MOTION", "PASSED: [" + Calculations.MotionTypeLabel(sel.Type) + "] \"" + sel.Topic + "\" (" + sel.Proposer + ")");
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
                    LogMinute(state, "CAUCUS", "Started " + Calculations.MotionTypeLabel(sel.Type) + ": \"" + sel.Topic + "\" (" + (sel.TotalSeconds / 60) + "m" + (sel.SpeakingSeconds > 0 ? ", " + sel.SpeakingSeconds + "s spk" : "") + ")");
                }
            }
            else if (key.Key == ConsoleKey.F)
            {
                sel.Status = MotionStatus.Failed;
                LogMinute(state, "MOTION", "FAILED: [" + Calculations.MotionTypeLabel(sel.Type) + "] \"" + sel.Topic + "\" (" + sel.Proposer + ")");
            }
            else if (key.Key == ConsoleKey.Delete) { state.Motions.Remove(sel); }
        }

        private static string PickFromListModal(ScreenBuffer sb, string title, List<string> candidates, bool allowCustom, bool useCountryAliases)
        {
            DosPalette pal = sb.Palette;
            int mw = Math.Min(68, sb.Width - 6);
            int mh = Math.Min(18, sb.Height - 4);
            int mx = (sb.Width - mw) / 2;
            int my = (sb.Height - mh) / 2;

            StringBuilder query = new StringBuilder();
            int selectedIdx = 0;
            int scroll = 0;

            while (true)
            {
                string qStr = query.ToString();
                List<string> matches = useCountryAliases
                    ? Presets.FilterMemberStates(qStr, candidates)
                    : FilterPlain(qStr, candidates);

                if (selectedIdx >= matches.Count) selectedIdx = Math.Max(0, matches.Count - 1);
                if (selectedIdx < 0) selectedIdx = 0;

                sb.DrawBox(mx, my, mw, mh, title, pal.UnBlueFg, pal.PanelBg, true, true);
                sb.DrawText(mx + 2, my + 1, "Search: " + Calculations.Truncate(qStr + "_", mw - 12), pal.UnBlueFg, pal.PanelBg);
                sb.DrawHLine(mx + 1, my + 2, mw - 2, '─', pal.BorderFg, pal.PanelBg);

                int listTop = my + 3;
                int visible = Math.Max(1, mh - 5);
                if (selectedIdx < scroll) scroll = selectedIdx;
                if (selectedIdx >= scroll + visible) scroll = selectedIdx - visible + 1;

                if (matches.Count == 0)
                {
                    sb.DrawText(mx + 3, listTop + 1, allowCustom ? "(No match — press Enter to add custom text)" : "(No matching items)", pal.MutedFg, pal.PanelBg);
                }
                else
                {
                    for (int r = 0; r < visible && (scroll + r) < matches.Count; r++)
                    {
                        int idx = scroll + r;
                        bool sel = idx == selectedIdx;
                        ConsoleColor fg = sel ? pal.ActiveFg : pal.TextFg;
                        ConsoleColor bg = sel ? pal.ActiveBg : pal.PanelBg;
                        sb.FillRect(mx + 1, listTop + r, mw - 2, 1, ' ', fg, bg);
                        sb.DrawText(mx + 2, listTop + r, Calculations.Truncate((sel ? "> " : "  ") + matches[idx], mw - 4), fg, bg);
                    }
                }

                sb.DrawText(mx + 2, my + mh - 2, "[Up/Dn] Select   [Tab] Fill   [Enter] Confirm   [Esc] Cancel", pal.MutedFg, pal.PanelBg);
                sb.Flush();

                ConsoleKeyInfo k = Console.ReadKey(true);
                if (k.Key == ConsoleKey.Escape) return null;
                if (k.Key == ConsoleKey.UpArrow) { selectedIdx = Math.Max(0, selectedIdx - 1); continue; }
                if (k.Key == ConsoleKey.DownArrow) { selectedIdx = Math.Min(Math.Max(0, matches.Count - 1), selectedIdx + 1); continue; }
                if (k.Key == ConsoleKey.Tab && matches.Count > 0)
                {
                    query.Length = 0;
                    query.Append(matches[selectedIdx]);
                    continue;
                }
                if (k.Key == ConsoleKey.Enter)
                {
                    if (matches.Count > 0) return matches[selectedIdx];
                    if (allowCustom && !string.IsNullOrEmpty(qStr.Trim())) return qStr.Trim();
                    return null;
                }
                if (k.Key == ConsoleKey.Backspace)
                {
                    if (query.Length > 0) { query.Remove(query.Length - 1, 1); selectedIdx = 0; scroll = 0; }
                }
                else if (!char.IsControl(k.KeyChar))
                {
                    query.Append(k.KeyChar);
                    selectedIdx = 0;
                    scroll = 0;
                }
            }
        }

        private static List<string> FilterPlain(string query, List<string> candidates)
        {
            if (string.IsNullOrEmpty(query) || string.IsNullOrEmpty(query.Trim())) return new List<string>(candidates);
            string q = query.Trim().ToLowerInvariant();
            List<string> res = new List<string>();
            for (int i = 0; i < candidates.Count; i++)
            {
                if (candidates[i].ToLowerInvariant().Contains(q)) res.Add(candidates[i]);
            }
            return res;
        }

        private static void ImportMemberStatesModal(ScreenBuffer sb, CommitteeDosState state, UiContext ui)
        {
            DosPalette pal = sb.Palette;
            int mw = Math.Min(74, sb.Width - 4);
            int mh = Math.Min(24, sb.Height - 4);
            int mx = (sb.Width - mw) / 2;
            int my = (sb.Height - mh) / 2;

            HashSet<string> existing = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < state.Delegations.Count; i++) existing.Add(state.Delegations[i].Name);

            HashSet<string> selected = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            StringBuilder query = new StringBuilder();
            int cursorIdx = 0;
            int scroll = 0;

            while (true)
            {
                List<string> matches = Presets.FilterMemberStates(query.ToString(), Presets.AllUnMemberStates);
                if (cursorIdx >= matches.Count) cursorIdx = Math.Max(0, matches.Count - 1);
                if (cursorIdx < 0) cursorIdx = 0;

                sb.DrawBox(mx, my, mw, mh, "IMPORT MEMBER STATES (193 UN DIRECTORY)", pal.UnBlueFg, pal.PanelBg, true, true);
                sb.DrawText(mx + 2, my + 1, "Filter: " + Calculations.Truncate(query.ToString() + "_", mw - 28) + "  Selected: " + selected.Count, pal.UnBlueFg, pal.PanelBg);
                sb.DrawHLine(mx + 1, my + 2, mw - 2, '─', pal.BorderFg, pal.PanelBg);

                int listTop = my + 3;
                int visible = Math.Max(1, mh - 6);
                if (cursorIdx < scroll) scroll = cursorIdx;
                if (cursorIdx >= scroll + visible) scroll = cursorIdx - visible + 1;

                for (int r = 0; r < visible && (scroll + r) < matches.Count; r++)
                {
                    int idx = scroll + r;
                    string name = matches[idx];
                    bool isCursor = idx == cursorIdx;
                    bool isChecked = selected.Contains(name);
                    bool alreadyIn = existing.Contains(name);
                    ConsoleColor fg = isCursor ? pal.ActiveFg : (alreadyIn ? pal.MutedFg : pal.TextFg);
                    ConsoleColor bg = isCursor ? pal.ActiveBg : pal.PanelBg;
                    sb.FillRect(mx + 1, listTop + r, mw - 2, 1, ' ', fg, bg);
                    string mark = alreadyIn ? "[IN] " : (isChecked ? "[X]  " : "[ ]  ");
                    sb.DrawText(mx + 2, listTop + r, Calculations.Truncate(mark + name, mw - 4), fg, bg);
                }

                sb.DrawText(mx + 2, my + mh - 3, "[Space] Toggle  [Ctrl+A] Select Filtered  [F2] Import .TXT/.CSV File", pal.ForFg, pal.PanelBg);
                sb.DrawText(mx + 2, my + mh - 2, "[Enter] Import Selected (" + selected.Count + ")   [Esc] Cancel", pal.MutedFg, pal.PanelBg);
                sb.Flush();

                ConsoleKeyInfo k = Console.ReadKey(true);
                if (k.Key == ConsoleKey.Escape) return;
                if (k.Key == ConsoleKey.UpArrow) { cursorIdx = Math.Max(0, cursorIdx - 1); continue; }
                if (k.Key == ConsoleKey.DownArrow) { cursorIdx = Math.Min(Math.Max(0, matches.Count - 1), cursorIdx + 1); continue; }
                if (k.Key == ConsoleKey.PageUp) { cursorIdx = Math.Max(0, cursorIdx - visible); continue; }
                if (k.Key == ConsoleKey.PageDown) { cursorIdx = Math.Min(Math.Max(0, matches.Count - 1), cursorIdx + visible); continue; }

                if (k.Key == ConsoleKey.Spacebar && matches.Count > 0)
                {
                    string target = matches[cursorIdx];
                    if (!existing.Contains(target))
                    {
                        if (selected.Contains(target)) selected.Remove(target);
                        else selected.Add(target);
                    }
                    continue;
                }
                if ((k.Modifiers & ConsoleModifiers.Control) != 0 && k.Key == ConsoleKey.A)
                {
                    for (int i = 0; i < matches.Count; i++)
                    {
                        if (!existing.Contains(matches[i])) selected.Add(matches[i]);
                    }
                    continue;
                }
                if (k.Key == ConsoleKey.F2)
                {
                    string filePath = PromptText(sb, "Path to .txt or .csv Member State List", "");
                    if (!string.IsNullOrEmpty(filePath))
                    {
                        try
                        {
                            List<string> imported = Persistence.ImportDelegationsFromFile(filePath);
                            int count = AddDelegationsBatch(state, imported);
                            if (count > 0) LogMinute(state, "ROSTER", "Imported " + count + " delegations from file: " + System.IO.Path.GetFileName(filePath));
                            ui.StatusNotice = "Imported " + count + " delegations from file.";
                            return;
                        }
                        catch (Exception ex)
                        {
                            ui.StatusNotice = Calculations.Truncate(ex.Message, 32);
                        }
                    }
                    continue;
                }
                if (k.Key == ConsoleKey.Enter)
                {
                    if (selected.Count > 0)
                    {
                        int count = AddDelegationsBatch(state, selected);
                        if (count > 0) LogMinute(state, "ROSTER", "Imported " + count + " Member States from UN directory");
                        ui.StatusNotice = "Imported " + count + " Member States.";
                    }
                    return;
                }
                if (k.Key == ConsoleKey.Backspace)
                {
                    if (query.Length > 0) { query.Remove(query.Length - 1, 1); cursorIdx = 0; scroll = 0; }
                }
                else if (!char.IsControl(k.KeyChar))
                {
                    query.Append(k.KeyChar);
                    cursorIdx = 0;
                    scroll = 0;
                }
            }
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
