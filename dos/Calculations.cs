using System;
using System.Collections.Generic;

namespace RapporteurDos
{
    public class AttendanceCounts
    {
        public int PresentOnly { get; set; }
        public int PresentAndVoting { get; set; }
        public int Absent { get; set; }
        public int TotalPresent { get; set; }
    }

    public class RightsEntry
    {
        public string Name { get; set; }
        public VoteChoice Vote { get; set; }
    }

    public class VoteTallyResult
    {
        public int TotalPresent { get; set; }
        public int EffectiveVoting { get; set; }
        public int SimpleMajority { get; set; }
        public int TwoThirds { get; set; }
        public int RequiredToPass { get; set; }
        public int TotalFor { get; set; }
        public int TotalAgainst { get; set; }
        public int TotalAbstain { get; set; }
        public int TotalPass { get; set; }
        public int TotalCast { get; set; }
        public int RemainingToVote { get; set; }
        public List<RightsEntry> RightsQueue { get; set; }
        public List<string> VetoedBy { get; set; }
        public string Outcome { get; set; }

        public VoteTallyResult()
        {
            RightsQueue = new List<RightsEntry>();
            VetoedBy = new List<string>();
            Outcome = "PENDING";
        }
    }

    public static class Calculations
    {
        public static AttendanceCounts CountAttendance(List<Delegation> delegations)
        {
            AttendanceCounts counts = new AttendanceCounts();
            if (delegations == null) return counts;

            for (int i = 0; i < delegations.Count; i++)
            {
                Delegation d = delegations[i];
                if (d.Attendance == AttendanceStatus.Present)
                {
                    counts.PresentOnly++;
                }
                else if (d.Attendance == AttendanceStatus.PresentAndVoting)
                {
                    counts.PresentAndVoting++;
                }
                else
                {
                    counts.Absent++;
                }
            }
            counts.TotalPresent = counts.PresentOnly + counts.PresentAndVoting;
            return counts;
        }

        public static int CalculateSimpleMajority(int totalPresent)
        {
            if (totalPresent <= 0) return 0;
            return (totalPresent / 2) + 1;
        }

        public static int CalculateTwoThirds(int totalPresent)
        {
            if (totalPresent <= 0) return 0;
            return (totalPresent * 2 + 2) / 3;
        }

        public static bool IsVoteWithRights(VoteChoice vote)
        {
            return vote == VoteChoice.ForWithRights ||
                   vote == VoteChoice.AgainstWithRights ||
                   vote == VoteChoice.AbstainWithRights;
        }

        public static string VoteShortLabel(VoteChoice vote)
        {
            switch (vote)
            {
                case VoteChoice.For: return "FOR";
                case VoteChoice.ForWithRights: return "FOR w/R";
                case VoteChoice.Against: return "AGAINST";
                case VoteChoice.AgainstWithRights: return "AG w/R";
                case VoteChoice.Abstain: return "ABSTAIN";
                case VoteChoice.AbstainWithRights: return "AB w/R";
                case VoteChoice.Pass: return "PASS";
                default: return "---";
            }
        }

        public static string MotionTypeLabel(MotionType t)
        {
            switch (t)
            {
                case MotionType.UnmoderatedCaucus: return "UNMOD";
                case MotionType.ModeratedCaucus: return "MOD";
                case MotionType.ClosureOfDebate: return "CLOSE";
                case MotionType.MoveToVoting: return "VOTE";
                case MotionType.TableDebate: return "TABLE";
                case MotionType.SetSpeakerTime: return "TIME";
                default: return "CUSTOM";
            }
        }

        public static VoteTallyResult CalculateVoteTallies(CommitteeDosState state)
        {
            AttendanceCounts att = CountAttendance(state.Delegations);
            VoteTallyResult res = new VoteTallyResult();
            res.TotalPresent = att.TotalPresent;

            for (int i = 0; i < state.Delegations.Count; i++)
            {
                Delegation d = state.Delegations[i];
                if (d.Attendance == AttendanceStatus.Absent) continue;

                if (d.Vote == VoteChoice.None)
                {
                    res.RemainingToVote++;
                    continue;
                }

                if (d.Vote == VoteChoice.For || d.Vote == VoteChoice.ForWithRights)
                {
                    res.TotalFor++;
                }
                else if (d.Vote == VoteChoice.Against || d.Vote == VoteChoice.AgainstWithRights)
                {
                    res.TotalAgainst++;
                    if (state.EnableP5Veto && d.IsP5)
                    {
                        res.VetoedBy.Add(d.Name);
                    }
                }
                else if (d.Vote == VoteChoice.Abstain || d.Vote == VoteChoice.AbstainWithRights)
                {
                    res.TotalAbstain++;
                }
                else if (d.Vote == VoteChoice.Pass)
                {
                    res.TotalPass++;
                }

                if (IsVoteWithRights(d.Vote))
                {
                    RightsEntry re = new RightsEntry();
                    re.Name = d.Name;
                    re.Vote = d.Vote;
                    res.RightsQueue.Add(re);
                }
            }

            // Abstentions reduce the effective voting pool and lower majority thresholds
            res.EffectiveVoting = Math.Max(0, att.TotalPresent - res.TotalAbstain);
            res.SimpleMajority = CalculateSimpleMajority(res.EffectiveVoting);
            res.TwoThirds = CalculateTwoThirds(res.EffectiveVoting);
            res.RequiredToPass = state.ImportantQuestion ? res.TwoThirds : res.SimpleMajority;
            res.TotalCast = res.TotalFor + res.TotalAgainst + res.TotalAbstain;

            if (res.TotalPresent == 0 || (res.TotalCast == 0 && res.TotalPass == 0))
            {
                res.Outcome = "PENDING";
            }
            else if (res.VetoedBy.Count > 0)
            {
                res.Outcome = "VETOED";
            }
            else if (res.RemainingToVote > 0 || res.TotalPass > 0)
            {
                res.Outcome = "IN PROGRESS";
            }
            else if (res.EffectiveVoting > 0 && res.TotalFor >= res.RequiredToPass)
            {
                res.Outcome = "PASSED";
            }
            else
            {
                res.Outcome = "FAILED";
            }

            return res;
        }

        public static int MotionRank(MotionItem m)
        {
            if (m != null && m.CustomDisruptiveness > 0) return m.CustomDisruptiveness;
            return MotionRank(m != null ? m.Type : MotionType.Custom);
        }

        public static int MotionRank(MotionType t)
        {
            switch (t)
            {
                case MotionType.UnmoderatedCaucus: return 6;
                case MotionType.ModeratedCaucus: return 5;
                case MotionType.ClosureOfDebate: return 4;
                case MotionType.MoveToVoting: return 4;
                case MotionType.TableDebate: return 3;
                case MotionType.SetSpeakerTime: return 2;
                default: return 1;
            }
        }

        public static List<MotionItem> SortMotionsByDisruptiveness(List<MotionItem> motions)
        {
            List<MotionItem> copy = new List<MotionItem>(motions);
            copy.Sort(delegate(MotionItem a, MotionItem b)
            {
                int rankDiff = MotionRank(b) - MotionRank(a);
                if (rankDiff != 0) return rankDiff;
                int totalDiff = b.TotalSeconds - a.TotalSeconds;
                if (totalDiff != 0) return totalDiff;
                return a.CreatedOrder.CompareTo(b.CreatedOrder);
            });
            return copy;
        }

        public static int ParseTimeInput(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return 0;
            string str = raw.Trim().ToLowerInvariant();
            if (string.IsNullOrEmpty(str)) return 0;

            int colonIdx = str.IndexOf(':');
            if (colonIdx > 0)
            {
                int mins;
                int secs;
                if (int.TryParse(str.Substring(0, colonIdx).Trim(), out mins) &&
                    int.TryParse(str.Substring(colonIdx + 1).Trim(), out secs))
                {
                    return Math.Max(0, mins * 60 + secs);
                }
            }

            int mIdx = str.IndexOf('m');
            if (mIdx > 0)
            {
                int mins = 0;
                int secs = 0;
                string minPart = ExtractDigits(str.Substring(0, mIdx));
                int.TryParse(minPart, out mins);
                string rest = str.Substring(mIdx + 1);
                string secPart = ExtractDigits(rest);
                if (!string.IsNullOrEmpty(secPart)) int.TryParse(secPart, out secs);
                if (mins > 0 || secs > 0) return Math.Max(0, mins * 60 + secs);
            }

            string digits = ExtractDigits(str);
            int plainSecs;
            if (!string.IsNullOrEmpty(digits) && int.TryParse(digits, out plainSecs))
            {
                return Math.Max(0, plainSecs);
            }
            return 0;
        }

        private static string ExtractDigits(string s)
        {
            string res = "";
            for (int i = 0; i < s.Length; i++)
            {
                if (char.IsDigit(s[i])) res += s[i];
            }
            return res;
        }

        public static string FormatTime(int totalSeconds)
        {
            int clamped = totalSeconds < 0 ? 0 : totalSeconds;
            int mins = clamped / 60;
            int secs = clamped % 60;
            return mins.ToString("00") + ":" + secs.ToString("00");
        }

        public static string Truncate(string text, int maxLen)
        {
            if (string.IsNullOrEmpty(text)) return "";
            if (maxLen <= 0) return "";
            if (text.Length <= maxLen) return text;
            if (maxLen <= 3) return text.Substring(0, maxLen);
            return text.Substring(0, maxLen - 2) + "..";
        }
    }
}
