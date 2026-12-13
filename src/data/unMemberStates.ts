export const UN_MEMBER_STATES: readonly string[] = [
  'Afghanistan',
  'Albania',
  'Algeria',
  'Andorra',
  'Angola',
  'Antigua and Barbuda',
  'Argentina',
  'Armenia',
  'Australia',
  'Austria',
  'Azerbaijan',
  'Bahamas',
  'Bahrain',
  'Bangladesh',
  'Barbados',
  'Belarus',
  'Belgium',
  'Belize',
  'Benin',
  'Bhutan',
  'Bolivia',
  'Bosnia and Herzegovina',
  'Botswana',
  'Brazil',
  'Brunei Darussalam',
  'Bulgaria',
  'Burkina Faso',
  'Burundi',
  'Cabo Verde',
  'Cambodia',
  'Cameroon',
  'Canada',
  'Central African Republic',
  'Chad',
  'Chile',
  'China',
  'Colombia',
  'Comoros',
  'Congo',
  'Costa Rica',
  "Cote d'Ivoire",
  'Croatia',
  'Cuba',
  'Cyprus',
  'Czechia',
  "Democratic People's Republic of Korea",
  'Democratic Republic of the Congo',
  'Denmark',
  'Djibouti',
  'Dominica',
  'Dominican Republic',
  'Ecuador',
  'Egypt',
  'El Salvador',
  'Equatorial Guinea',
  'Eritrea',
  'Estonia',
  'Eswatini',
  'Ethiopia',
  'Fiji',
  'Finland',
  'France',
  'Gabon',
  'Gambia',
  'Georgia',
  'Germany',
  'Ghana',
  'Greece',
  'Grenada',
  'Guatemala',
  'Guinea',
  'Guinea-Bissau',
  'Guyana',
  'Haiti',
  'Honduras',
  'Hungary',
  'Iceland',
  'India',
  'Indonesia',
  'Iran',
  'Iraq',
  'Ireland',
  'Israel',
  'Italy',
  'Jamaica',
  'Japan',
  'Jordan',
  'Kazakhstan',
  'Kenya',
  'Kiribati',
  'Kuwait',
  'Kyrgyzstan',
  "Lao People's Democratic Republic",
  'Latvia',
  'Lebanon',
  'Lesotho',
  'Liberia',
  'Libya',
  'Liechtenstein',
  'Lithuania',
  'Luxembourg',
  'Madagascar',
  'Malawi',
  'Malaysia',
  'Maldives',
  'Mali',
  'Malta',
  'Marshall Islands',
  'Mauritania',
  'Mauritius',
  'Mexico',
  'Micronesia',
  'Monaco',
  'Mongolia',
  'Montenegro',
  'Morocco',
  'Mozambique',
  'Myanmar',
  'Namibia',
  'Nauru',
  'Nepal',
  'Netherlands',
  'New Zealand',
  'Nicaragua',
  'Niger',
  'Nigeria',
  'North Macedonia',
  'Norway',
  'Oman',
  'Pakistan',
  'Palau',
  'Panama',
  'Papua New Guinea',
  'Paraguay',
  'Peru',
  'Philippines',
  'Poland',
  'Portugal',
  'Qatar',
  'Republic of Korea',
  'Republic of Moldova',
  'Romania',
  'Russian Federation',
  'Rwanda',
  'Saint Kitts and Nevis',
  'Saint Lucia',
  'Saint Vincent and the Grenadines',
  'Samoa',
  'San Marino',
  'Sao Tome and Principe',
  'Saudi Arabia',
  'Senegal',
  'Serbia',
  'Seychelles',
  'Sierra Leone',
  'Singapore',
  'Slovakia',
  'Slovenia',
  'Solomon Islands',
  'Somalia',
  'South Africa',
  'South Sudan',
  'Spain',
  'Sri Lanka',
  'Sudan',
  'Suriname',
  'Sweden',
  'Switzerland',
  'Syrian Arab Republic',
  'Tajikistan',
  'Thailand',
  'Timor-Leste',
  'Togo',
  'Tonga',
  'Trinidad and Tobago',
  'Tunisia',
  'Turkiye',
  'Turkmenistan',
  'Tuvalu',
  'Uganda',
  'Ukraine',
  'United Arab Emirates',
  'United Kingdom',
  'United Republic of Tanzania',
  'United States',
  'Uruguay',
  'Uzbekistan',
  'Vanuatu',
  'Venezuela',
  'Viet Nam',
  'Yemen',
  'Zambia',
  'Zimbabwe',
];

export const UN_MEMBER_ALIASES: Record<string, string> = {
  uk: 'United Kingdom',
  britain: 'United Kingdom',
  'great britain': 'United Kingdom',
  usa: 'United States',
  us: 'United States',
  america: 'United States',
  'united states of america': 'United States',
  drc: 'Democratic Republic of the Congo',
  'dr congo': 'Democratic Republic of the Congo',
  dprk: "Democratic People's Republic of Korea",
  'north korea': "Democratic People's Republic of Korea",
  rok: 'Republic of Korea',
  'south korea': 'Republic of Korea',
  korea: 'Republic of Korea',
  russia: 'Russian Federation',
  uae: 'United Arab Emirates',
  car: 'Central African Republic',
  'ivory coast': "Cote d'Ivoire",
  turkey: 'Turkiye',
  türkiye: 'Turkiye',
  vietnam: 'Viet Nam',
  phillipines: 'Philippines',
  philippines: 'Philippines',
  laos: "Lao People's Democratic Republic",
  syria: 'Syrian Arab Republic',
  tanzania: 'United Republic of Tanzania',
  moldova: 'Republic of Moldova',
  brunei: 'Brunei Darussalam',
  'czech republic': 'Czechia',
  czech: 'Czechia',
  swaziland: 'Eswatini',
  macedonia: 'North Macedonia',
  'cape verde': 'Cabo Verde',
  burma: 'Myanmar',
  'east timor': 'Timor-Leste',
  greece: 'The Hellenic Republic (Greece)',
  netherlands: 'Netherlands (Kingdom of the)',
  bolivia: 'Bolivia (Plurinational State of)',
};

const CANONICAL_BY_LOWER = new Map<string, string>(
  UN_MEMBER_STATES.map((s) => [s.toLowerCase(), s])
);

export function normalizeMemberStateName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (CANONICAL_BY_LOWER.has(lower)) {
    return CANONICAL_BY_LOWER.get(lower)!;
  }
  if (UN_MEMBER_ALIASES[lower]) {
    return UN_MEMBER_ALIASES[lower];
  }
  return trimmed;
}

export function filterMemberStates(
  query: string,
  candidates: readonly string[] = UN_MEMBER_STATES
): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...candidates];

  const aliasTarget = UN_MEMBER_ALIASES[q]?.toLowerCase() ?? null;
  const exactOrAlias: string[] = [];
  const startsWith: string[] = [];
  const contains: string[] = [];

  for (const name of candidates) {
    const lower = name.toLowerCase();
    if (
      lower === q ||
      (aliasTarget && (lower === aliasTarget || lower.startsWith(aliasTarget)))
    ) {
      exactOrAlias.push(name);
    } else if (lower.startsWith(q)) {
      startsWith.push(name);
    } else if (
      lower.includes(q) ||
      Object.entries(UN_MEMBER_ALIASES).some(
        ([alias, target]) =>
          (lower === target.toLowerCase() || lower.startsWith(target.toLowerCase())) &&
          alias.includes(q)
      )
    ) {
      contains.push(name);
    }
  }

  return [...exactOrAlias, ...startsWith, ...contains];
}
