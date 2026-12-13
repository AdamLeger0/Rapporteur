using System;
using System.IO;
using System.Text;
using System.Web.Script.Serialization;

namespace RapporteurDos
{
    public static class Persistence
    {
        private static readonly JavaScriptSerializer Serializer = new JavaScriptSerializer
        {
            MaxJsonLength = 16 * 1024 * 1024
        };

        public static string StateFilePath()
        {
            return Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "rapporteur-dos-state.json");
        }

        public static string LiveProjectorFilePath()
        {
            return Path.Combine(Path.GetTempPath(), "rapporteur-dos-live.json");
        }

        public static bool HasSavedState()
        {
            return File.Exists(StateFilePath());
        }

        private static void EnsureCollections(CommitteeDosState state)
        {
            if (state == null) return;
            if (state.Delegations == null) state.Delegations = new System.Collections.Generic.List<Delegation>();
            if (state.Motions == null) state.Motions = new System.Collections.Generic.List<MotionItem>();
            if (state.VoteHistory == null) state.VoteHistory = new System.Collections.Generic.List<VoteRecord>();
            if (state.SessionMinutes == null) state.SessionMinutes = new System.Collections.Generic.List<MinuteEntry>();
            if (state.ResolutionList == null) state.ResolutionList = new StanceListState();
            if (state.ResolutionList.ForList == null) state.ResolutionList.ForList = new System.Collections.Generic.List<SpeakerEntry>();
            if (state.ResolutionList.AgainstList == null) state.ResolutionList.AgainstList = new System.Collections.Generic.List<SpeakerEntry>();
            if (state.ResolutionList.ToList == null) state.ResolutionList.ToList = new System.Collections.Generic.List<SpeakerEntry>();
            if (state.ResolutionList.SpokenHistory == null) state.ResolutionList.SpokenHistory = new System.Collections.Generic.List<StanceSpokenEntry>();
            if (state.AmendmentList == null) state.AmendmentList = new StanceListState();
            if (state.AmendmentList.ForList == null) state.AmendmentList.ForList = new System.Collections.Generic.List<SpeakerEntry>();
            if (state.AmendmentList.AgainstList == null) state.AmendmentList.AgainstList = new System.Collections.Generic.List<SpeakerEntry>();
            if (state.AmendmentList.ToList == null) state.AmendmentList.ToList = new System.Collections.Generic.List<SpeakerEntry>();
            if (state.AmendmentList.SpokenHistory == null) state.AmendmentList.SpokenHistory = new System.Collections.Generic.List<StanceSpokenEntry>();
            if (state.GeneralSpeakersList == null) state.GeneralSpeakersList = new GslState();
            if (state.GeneralSpeakersList.Queue == null) state.GeneralSpeakersList.Queue = new System.Collections.Generic.List<SpeakerEntry>();
            if (state.GeneralSpeakersList.SpokenHistory == null) state.GeneralSpeakersList.SpokenHistory = new System.Collections.Generic.List<string>();
            if (state.Projector == null) state.Projector = new ProjectorDosConfig();
            if (state.Live == null) state.Live = new LiveTimerDto();
        }

        public static CommitteeDosState LoadSavedStateOrNull()
        {
            try
            {
                string path = StateFilePath();
                if (!File.Exists(path)) return null;
                string json = File.ReadAllText(path, Encoding.UTF8);
                CommitteeDosState state = Serializer.Deserialize<CommitteeDosState>(json);
                if (state != null && state.Delegations != null)
                {
                    EnsureCollections(state);
                    return state;
                }
            }
            catch { }
            return null;
        }

        public static string SerializeState(CommitteeDosState state)
        {
            return Serializer.Serialize(state);
        }

        public static CommitteeDosState DeserializeState(string json)
        {
            CommitteeDosState state = Serializer.Deserialize<CommitteeDosState>(json);
            EnsureCollections(state);
            return state;
        }

        public static void SaveState(CommitteeDosState state)
        {
            try
            {
                string json = Serializer.Serialize(state);
                File.WriteAllText(StateFilePath(), json, Encoding.UTF8);
            }
            catch { }
        }

        public static void WriteLiveProjectorSnapshot(CommitteeDosState state)
        {
            try
            {
                string path = LiveProjectorFilePath();
                string tmp = path + ".tmp";
                string json = Serializer.Serialize(state);
                File.WriteAllText(tmp, json, Encoding.UTF8);
                if (File.Exists(path))
                {
                    File.Replace(tmp, path, null);
                }
                else
                {
                    File.Move(tmp, path);
                }
            }
            catch { }
        }

        public static CommitteeDosState ReadLiveProjectorSnapshot()
        {
            try
            {
                string path = LiveProjectorFilePath();
                if (!File.Exists(path)) return null;
                string json = File.ReadAllText(path, Encoding.UTF8);
                return Serializer.Deserialize<CommitteeDosState>(json);
            }
            catch
            {
                return null;
            }
        }

        public static string GetExportDirectory()
        {
            try
            {
                string userProfile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
                if (!string.IsNullOrEmpty(userProfile))
                {
                    string downloads = Path.Combine(userProfile, "Downloads");
                    if (Directory.Exists(downloads)) return downloads;
                }
            }
            catch { }
            return AppDomain.CurrentDomain.BaseDirectory;
        }

        public static string ExportRollCallCsv(CommitteeDosState state)
        {
            string safeName = MakeSafeFilename(state.CommitteeName);
            string stamp = DateTime.Now.ToString("yyyyMMdd_HHmmss");
            string path = Path.Combine(GetExportDirectory(), safeName + "_RollCall_" + stamp + ".csv");
            StringBuilder sb = new StringBuilder();
            sb.AppendLine("Member State,Attendance,Vote,P5");
            for (int i = 0; i < state.Delegations.Count; i++)
            {
                Delegation d = state.Delegations[i];
                sb.AppendLine(
                    "\"" + d.Name.Replace("\"", "\"\"") + "\"," +
                    d.Attendance.ToString() + "," +
                    Calculations.VoteShortLabel(d.Vote) + "," +
                    (d.IsP5 ? "TRUE" : "FALSE")
                );
            }
            File.WriteAllText(path, sb.ToString(), Encoding.UTF8);
            return path;
        }

        public static string BuildMinutesText(CommitteeDosState state)
        {
            EnsureCollections(state);
            AttendanceCounts att = Calculations.CountAttendance(state.Delegations);
            VoteTallyResult tally = Calculations.CalculateVoteTallies(state);

            StringBuilder sb = new StringBuilder();
            sb.AppendLine("============================================================");
            sb.AppendLine("RAPPORTEUR DOS SESSION MINUTES");
            sb.AppendLine("Committee: " + state.CommitteeName + " (" + state.SessionLabel + ")");
            sb.AppendLine("Exported:  " + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"));
            sb.AppendLine("============================================================");
            sb.AppendLine("Present: " + att.TotalPresent + " (" + att.PresentOnly + " Present, " + att.PresentAndVoting + " P&V, " + att.Absent + " Absent)");
            if (tally.TotalAbstain > 0)
            {
                sb.AppendLine("Effective Voting (excl. " + tally.TotalAbstain + " Abstentions): " + tally.EffectiveVoting);
            }
            sb.AppendLine("Simple Majority: " + tally.SimpleMajority + " | 2/3rd Majority: " + tally.TwoThirds + " | IQ: " + (state.ImportantQuestion ? "YES" : "NO") + " | P5 Veto: " + (state.EnableP5Veto ? "ON" : "OFF"));
            sb.AppendLine();

            sb.AppendLine("CHRONOLOGICAL SESSION MINUTES:");
            if (state.SessionMinutes.Count == 0)
            {
                sb.AppendLine("  (no events recorded)");
            }
            else
            {
                for (int i = 0; i < state.SessionMinutes.Count; i++)
                {
                    MinuteEntry entry = state.SessionMinutes[i];
                    string cat = (entry.Category ?? "EVENT").PadRight(9);
                    sb.AppendLine("  [" + (entry.Timestamp ?? "--:--:--") + "] [" + cat + "] " + (entry.Detail ?? ""));
                }
            }
            sb.AppendLine();

            sb.AppendLine("CURRENT VOTE TALLY: For=" + tally.TotalFor + " Against=" + tally.TotalAgainst + " Abstain=" + tally.TotalAbstain + " (" + tally.Outcome + ")");
            sb.AppendLine();

            sb.AppendLine("VOTE HISTORY:");
            if (state.VoteHistory.Count == 0)
            {
                sb.AppendLine("  (none recorded)");
            }
            else
            {
                for (int i = 0; i < state.VoteHistory.Count; i++)
                {
                    VoteRecord v = state.VoteHistory[i];
                    string status = v.Vetoed ? "VETOED" : (v.Passed ? "PASSED" : "FAILED");
                    sb.AppendLine("  - " + v.Title + " -> " + status + " (For " + v.TotalFor + ", Ag " + v.TotalAgainst + ", Ab " + v.TotalAbstain + ", Req " + v.RequiredToPass + ")");
                }
            }
            sb.AppendLine();

            sb.AppendLine("SPEAKERS LISTS SNAPSHOT:");
            sb.AppendLine("  GSL Floor: " + (state.GeneralSpeakersList.ActiveSpeaker != null ? state.GeneralSpeakersList.ActiveSpeaker.DelegationName : "(Open)"));
            sb.AppendLine("  GSL Queue: " + FormatSpeakerNames(state.GeneralSpeakersList.Queue));
            sb.AppendLine("  Resolution Floor: " + (state.ResolutionList.ActiveSpeaker != null ? (state.ResolutionList.ActiveSpeaker.DelegationName + " [" + state.ResolutionList.ActiveSpeaker.Stance.ToString().ToUpperInvariant() + "]") : "(Open)"));
            sb.AppendLine("    FOR: " + FormatSpeakerNames(state.ResolutionList.ForList));
            sb.AppendLine("    AGAINST: " + FormatSpeakerNames(state.ResolutionList.AgainstList));
            sb.AppendLine("    TO: " + FormatSpeakerNames(state.ResolutionList.ToList));
            sb.AppendLine("  Amendment Floor: " + (state.AmendmentList.ActiveSpeaker != null ? (state.AmendmentList.ActiveSpeaker.DelegationName + " [" + state.AmendmentList.ActiveSpeaker.Stance.ToString().ToUpperInvariant() + "]") : "(Open)"));
            sb.AppendLine("    FOR: " + FormatSpeakerNames(state.AmendmentList.ForList));
            sb.AppendLine("    AGAINST: " + FormatSpeakerNames(state.AmendmentList.AgainstList));
            sb.AppendLine("    TO: " + FormatSpeakerNames(state.AmendmentList.ToList));
            sb.AppendLine();

            sb.AppendLine("MOTIONS SUMMARY:");
            if (state.Motions.Count == 0)
            {
                sb.AppendLine("  (none)");
            }
            else
            {
                System.Collections.Generic.List<MotionItem> sorted = Calculations.SortMotionsByDisruptiveness(state.Motions);
                for (int i = 0; i < sorted.Count; i++)
                {
                    MotionItem m = sorted[i];
                    sb.AppendLine("  - [" + m.Status.ToString().ToUpperInvariant() + "] [" + Calculations.MotionTypeLabel(m.Type) + " R:" + Calculations.MotionRank(m) + "] " + m.Topic + " (" + m.Proposer + ")");
                }
            }

            return sb.ToString();
        }

        private static string FormatSpeakerNames(System.Collections.Generic.List<SpeakerEntry> entries)
        {
            if (entries == null || entries.Count == 0) return "(empty)";
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < entries.Count; i++)
            {
                if (i > 0) sb.Append(", ");
                sb.Append((i + 1) + ". " + entries[i].DelegationName);
            }
            return sb.ToString();
        }

        public static string ExportMinutesTxt(CommitteeDosState state)
        {
            string safeName = MakeSafeFilename(state.CommitteeName);
            string stamp = DateTime.Now.ToString("yyyyMMdd_HHmmss");
            string path = Path.Combine(GetExportDirectory(), safeName + "_Minutes_" + stamp + ".txt");
            File.WriteAllText(path, BuildMinutesText(state), Encoding.UTF8);
            return path;
        }

        public static System.Collections.Generic.List<string> ImportDelegationsFromFile(string filePath)
        {
            System.Collections.Generic.List<string> names = new System.Collections.Generic.List<string>();
            if (string.IsNullOrEmpty(filePath)) return names;
            string cleanedPath = filePath.Trim().Trim('"');
            if (!File.Exists(cleanedPath))
            {
                throw new FileNotFoundException("File not found: " + cleanedPath);
            }
            string[] lines = File.ReadAllLines(cleanedPath, Encoding.UTF8);
            for (int i = 0; i < lines.Length; i++)
            {
                string line = lines[i].Trim();
                if (string.IsNullOrEmpty(line)) continue;
                // If CSV, take first column
                int commaIdx = line.IndexOf(',');
                if (commaIdx >= 0)
                {
                    line = line.Substring(0, commaIdx).Trim().Trim('"');
                }
                if (string.IsNullOrEmpty(line)) continue;
                if (string.Equals(line, "Member State", StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(line, "Country", StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(line, "Delegation", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }
                names.Add(Presets.NormalizeMemberStateName(line));
            }
            return names;
        }

        private static string MakeSafeFilename(string name)
        {
            if (string.IsNullOrEmpty(name)) return "Committee";
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < name.Length; i++)
            {
                char c = name[i];
                if (char.IsLetterOrDigit(c) || c == '-' || c == '_') sb.Append(c);
                else if (c == ' ') sb.Append('_');
            }
            string res = sb.ToString();
            return string.IsNullOrEmpty(res) ? "Committee" : res;
        }
    }
}
