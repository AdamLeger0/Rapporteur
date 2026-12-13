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

        public static CommitteeDosState LoadSavedStateOrNull()
        {
            try
            {
                string path = StateFilePath();
                if (!File.Exists(path)) return null;
                string json = File.ReadAllText(path, Encoding.UTF8);
                CommitteeDosState state = Serializer.Deserialize<CommitteeDosState>(json);
                if (state != null && state.Delegations != null) return state;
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
            return Serializer.Deserialize<CommitteeDosState>(json);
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

        public static string ExportRollCallCsv(CommitteeDosState state)
        {
            string safeName = MakeSafeFilename(state.CommitteeName);
            string path = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, safeName + "_RollCall.csv");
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

        public static string ExportMinutesTxt(CommitteeDosState state)
        {
            string safeName = MakeSafeFilename(state.CommitteeName);
            string path = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, safeName + "_Minutes.txt");
            AttendanceCounts att = Calculations.CountAttendance(state.Delegations);
            VoteTallyResult tally = Calculations.CalculateVoteTallies(state);

            StringBuilder sb = new StringBuilder();
            sb.AppendLine("============================================================");
            sb.AppendLine("RAPPORTEUR DOS SESSION MINUTES");
            sb.AppendLine("Committee: " + state.CommitteeName + " (" + state.SessionLabel + ")");
            sb.AppendLine("Exported:  " + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"));
            sb.AppendLine("============================================================");
            sb.AppendLine("Present: " + att.TotalPresent + " (" + att.PresentOnly + " Present, " + att.PresentAndVoting + " P&V)");
            sb.AppendLine("Simple Majority: " + tally.SimpleMajority + " | 2/3rd Majority: " + tally.TwoThirds + " | IQ: " + (state.ImportantQuestion ? "YES" : "NO"));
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

            File.WriteAllText(path, sb.ToString(), Encoding.UTF8);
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
