using System;
using System.Collections.Generic;

namespace RapporteurDos
{
    public static class Presets
    {
        private static readonly HashSet<string> P5Names = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "China",
            "France",
            "Russian Federation",
            "United Kingdom",
            "United States"
        };

        private static List<Delegation> MakeDelegations(string[] names, string prefix)
        {
            List<string> sorted = new List<string>(names);
            sorted.Sort(StringComparer.OrdinalIgnoreCase);
            List<Delegation> list = new List<Delegation>();
            for (int i = 0; i < sorted.Count; i++)
            {
                string name = sorted[i];
                Delegation d = new Delegation();
                d.Id = prefix + "_" + i;
                d.Name = name;
                d.Attendance = AttendanceStatus.Present;
                d.Vote = VoteChoice.None;
                d.IsP5 = P5Names.Contains(name);
                list.Add(d);
            }
            return list;
        }

        private static CommitteeDosState MakeBase(string name, string session, List<Delegation> delegations, bool p5Veto, int gslSeconds)
        {
            CommitteeDosState s = new CommitteeDosState();
            s.CommitteeName = name;
            s.SessionLabel = session;
            s.EnableP5Veto = p5Veto;
            s.Delegations = delegations;

            s.ResolutionList.Title = "Resolution Speakers List";
            s.ResolutionList.Poi = 2;
            s.ResolutionList.SpeakerTimeSeconds = 20;

            s.AmendmentList.Title = "Amendment Speakers List";
            s.AmendmentList.Poi = 1;
            s.AmendmentList.SpeakerTimeSeconds = 15;

            s.GeneralSpeakersList.Title = "General Speaker's List";
            s.GeneralSpeakersList.Poi = 2;
            s.GeneralSpeakersList.SpeakerTimeSeconds = gslSeconds;

            return s;
        }

        public static CommitteeDosState CreateBlankCommittee()
        {
            return MakeBase("Untitled Committee", "Blank Session", new List<Delegation>(), false, 30);
        }

        public static CommitteeDosState CreateGeneralAssembly()
        {
            string[] members = new string[]
            {
                "Argentina", "Australia", "Brazil", "Canada", "China",
                "Costa Rica", "DRC", "Egypt", "France", "Germany",
                "India", "Indonesia", "Israel", "Italy", "Jamaica",
                "Japan", "Mexico", "Mozambique", "Netherlands", "Nigeria",
                "Poland", "Republic of Korea", "Russian Federation", "Saudi Arabia", "Sierra Leone",
                "South Africa", "Turkiye", "Ukraine", "United Kingdom", "United States"
            };
            return MakeBase("General Assembly", "UN General Assembly Plenary", MakeDelegations(members, "ga"), false, 60);
        }

        public static CommitteeDosState CreateSocialHumanitarian()
        {
            string[] members = new string[]
            {
                "Argentina", "Australia", "Bangladesh", "Brazil", "Canada",
                "Colombia", "Costa Rica", "DRC", "Egypt", "Ethiopia",
                "France", "Germany", "India", "Indonesia", "Italy",
                "Japan", "Jordan", "Kenya", "Mexico", "Netherlands",
                "Norway", "Philippines", "Poland", "South Africa"
            };
            return MakeBase("Social Humanitarian", "Third Committee (SOCHUM)", MakeDelegations(members, "sochum"), false, 60);
        }

        public static CommitteeDosState CreateLegalCommittee()
        {
            string[] members = new string[]
            {
                "Australia", "Austria", "Belgium", "Brazil", "Canada",
                "Chile", "China", "Egypt", "Finland", "France",
                "Germany", "India", "Ireland", "Italy", "Japan",
                "Mexico", "Netherlands", "New Zealand", "Nigeria", "Republic of Korea",
                "Russian Federation", "Singapore", "South Africa", "Switzerland"
            };
            return MakeBase("Legal Committee", "Sixth Committee (Legal)", MakeDelegations(members, "legal"), false, 60);
        }

        public static CommitteeDosState CreateSecurityCouncil()
        {
            string[] members = new string[]
            {
                "Algeria", "China", "Denmark", "France", "Greece",
                "Guyana", "Pakistan", "Panama", "Republic of Korea", "Russian Federation",
                "Sierra Leone", "Slovenia", "Somalia", "United Kingdom", "United States"
            };
            return MakeBase("Security Council", "UN Security Council", MakeDelegations(members, "unsc"), true, 30);
        }
    }
}
