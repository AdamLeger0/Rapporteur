using System;
using System.Collections.Generic;

namespace RapporteurDos
{
    public static class Presets
    {
        public static readonly string[] AllUnMemberStates = new string[]
        {
            "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda",
            "Argentina", "Armenia", "Australia", "Austria", "Azerbaijan", "Bahamas", "Bahrain",
            "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bhutan",
            "Bolivia", "Bosnia and Herzegovina", "Botswana", "Brazil", "Brunei Darussalam",
            "Bulgaria", "Burkina Faso", "Burundi", "Cabo Verde", "Cambodia", "Cameroon",
            "Canada", "Central African Republic", "Chad", "Chile", "China", "Colombia",
            "Comoros", "Congo", "Costa Rica", "Cote d'Ivoire", "Croatia", "Cuba", "Cyprus",
            "Czechia", "Democratic People's Republic of Korea", "Democratic Republic of the Congo",
            "Denmark", "Djibouti", "Dominica", "Dominican Republic", "Ecuador", "Egypt",
            "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia",
            "Fiji", "Finland", "France", "Gabon", "Gambia", "Georgia", "Germany", "Ghana",
            "Greece", "Grenada", "Guatemala", "Guinea", "Guinea-Bissau", "Guyana", "Haiti",
            "Honduras", "Hungary", "Iceland", "India", "Indonesia", "Iran", "Iraq", "Ireland",
            "Israel", "Italy", "Jamaica", "Japan", "Jordan", "Kazakhstan", "Kenya", "Kiribati",
            "Kuwait", "Kyrgyzstan", "Lao People's Democratic Republic", "Latvia", "Lebanon",
            "Lesotho", "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg",
            "Madagascar", "Malawi", "Malaysia", "Maldives", "Mali", "Malta", "Marshall Islands",
            "Mauritania", "Mauritius", "Mexico", "Micronesia", "Monaco", "Mongolia",
            "Montenegro", "Morocco", "Mozambique", "Myanmar", "Namibia", "Nauru", "Nepal",
            "Netherlands", "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Macedonia",
            "Norway", "Oman", "Pakistan", "Palau", "Panama", "Papua New Guinea", "Paraguay",
            "Peru", "Philippines", "Poland", "Portugal", "Qatar", "Republic of Korea",
            "Republic of Moldova", "Romania", "Russian Federation", "Rwanda",
            "Saint Kitts and Nevis", "Saint Lucia", "Saint Vincent and the Grenadines",
            "Samoa", "San Marino", "Sao Tome and Principe", "Saudi Arabia", "Senegal", "Serbia",
            "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia",
            "Solomon Islands", "Somalia", "South Africa", "South Sudan", "Spain", "Sri Lanka",
            "Sudan", "Suriname", "Sweden", "Switzerland", "Syrian Arab Republic", "Tajikistan",
            "Thailand", "Timor-Leste", "Togo", "Tonga", "Trinidad and Tobago", "Tunisia",
            "Turkiye", "Turkmenistan", "Tuvalu", "Uganda", "Ukraine", "United Arab Emirates",
            "United Kingdom", "United Republic of Tanzania", "United States", "Uruguay",
            "Uzbekistan", "Vanuatu", "Venezuela", "Viet Nam", "Yemen", "Zambia", "Zimbabwe"
        };

        private static readonly Dictionary<string, string> Aliases = BuildAliases();

        private static Dictionary<string, string> BuildAliases()
        {
            Dictionary<string, string> map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            map["uk"] = "United Kingdom";
            map["britain"] = "United Kingdom";
            map["great britain"] = "United Kingdom";
            map["usa"] = "United States";
            map["us"] = "United States";
            map["america"] = "United States";
            map["united states of america"] = "United States";
            map["drc"] = "Democratic Republic of the Congo";
            map["dr congo"] = "Democratic Republic of the Congo";
            map["dprk"] = "Democratic People's Republic of Korea";
            map["north korea"] = "Democratic People's Republic of Korea";
            map["rok"] = "Republic of Korea";
            map["south korea"] = "Republic of Korea";
            map["korea"] = "Republic of Korea";
            map["russia"] = "Russian Federation";
            map["uae"] = "United Arab Emirates";
            map["car"] = "Central African Republic";
            map["ivory coast"] = "Cote d'Ivoire";
            map["turkey"] = "Turkiye";
            map["vietnam"] = "Viet Nam";
            map["laos"] = "Lao People's Democratic Republic";
            map["syria"] = "Syrian Arab Republic";
            map["tanzania"] = "United Republic of Tanzania";
            map["moldova"] = "Republic of Moldova";
            map["brunei"] = "Brunei Darussalam";
            map["czech republic"] = "Czechia";
            map["czech"] = "Czechia";
            map["swaziland"] = "Eswatini";
            map["macedonia"] = "North Macedonia";
            map["cape verde"] = "Cabo Verde";
            map["burma"] = "Myanmar";
            map["east timor"] = "Timor-Leste";
            return map;
        }

        private static readonly HashSet<string> P5Names = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "China",
            "France",
            "Russian Federation",
            "United Kingdom",
            "United States"
        };

        public static bool IsP5Member(string name)
        {
            return !string.IsNullOrEmpty(name) && P5Names.Contains(name.Trim());
        }

        public static string NormalizeMemberStateName(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return "";
            string trimmed = raw.Trim();
            for (int i = 0; i < AllUnMemberStates.Length; i++)
            {
                if (string.Equals(AllUnMemberStates[i], trimmed, StringComparison.OrdinalIgnoreCase))
                {
                    return AllUnMemberStates[i];
                }
            }
            string mapped;
            if (Aliases.TryGetValue(trimmed, out mapped))
            {
                return mapped;
            }
            return trimmed;
        }

        public static List<string> FilterMemberStates(string query, IEnumerable<string> candidates)
        {
            List<string> all = new List<string>(candidates);
            if (string.IsNullOrEmpty(query) || string.IsNullOrEmpty(query.Trim()))
            {
                return all;
            }

            string q = query.Trim().ToLowerInvariant();
            string aliasTarget = null;
            string foundAlias;
            if (Aliases.TryGetValue(q, out foundAlias))
            {
                aliasTarget = foundAlias.ToLowerInvariant();
            }

            List<string> exact = new List<string>();
            List<string> starts = new List<string>();
            List<string> contains = new List<string>();

            for (int i = 0; i < all.Count; i++)
            {
                string name = all[i];
                string lower = name.ToLowerInvariant();
                if (lower == q || (aliasTarget != null && lower == aliasTarget))
                {
                    exact.Add(name);
                }
                else if (lower.StartsWith(q))
                {
                    starts.Add(name);
                }
                else
                {
                    bool match = lower.Contains(q);
                    if (!match)
                    {
                        foreach (KeyValuePair<string, string> kv in Aliases)
                        {
                            if (string.Equals(kv.Value, name, StringComparison.OrdinalIgnoreCase) &&
                                kv.Key.ToLowerInvariant().Contains(q))
                            {
                                match = true;
                                break;
                            }
                        }
                    }
                    if (match) contains.Add(name);
                }
            }

            List<string> result = new List<string>(exact.Count + starts.Count + contains.Count);
            result.AddRange(exact);
            result.AddRange(starts);
            result.AddRange(contains);
            return result;
        }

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
            return MakeBase("General Assembly", "UN General Assembly Plenary (193 Member States)", MakeDelegations(AllUnMemberStates, "ga"), false, 60);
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
