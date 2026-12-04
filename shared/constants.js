export const ROLES = {
  STUDENT: 'student',
  ADMIN: 'admin',
};

export const DEGREE_LEVELS = [
  { value: 'bachelors', label: "Bachelor's" },
  { value: 'masters', label: "Master's" },
  { value: 'phd', label: 'PhD / Doctorate' },
  { value: 'postdoc', label: 'Postdoctoral' },
];

export const FUNDING_TYPES = [
  { value: 'full', label: 'Full Funding (Tuition + Living)' },
  { value: 'partial', label: 'Partial Funding' },
  { value: 'tuition_only', label: 'Tuition Only' },
  { value: 'any', label: 'Any Funding Level' },
];

export const SCHOLARSHIP_STATUSES = ['open', 'upcoming', 'closed'];

export const APPLICATION_STATUSES = [
  'saved',
  'in_progress',
  'submitted',
  'accepted',
  'rejected',
];

export const FIELDS_OF_STUDY = [
  'Computer Science & Engineering',
  'Data Science & AI',
  'Electrical & Mechanical Engineering',
  'Business, Finance & Economics',
  'Public Policy & International Relations',
  'Law & Governance',
  'Medicine & Public Health',
  'Natural & Life Sciences',
  'Mathematics & Physics',
  'Environmental & Sustainability Studies',
  'Social Sciences & Development',
  'Arts, Humanities & Design',
  'Education',
  'All Fields / Interdisciplinary',
];

export const TARGET_COUNTRIES = [
  'United Kingdom',
  'United States',
  'Germany',
  'Canada',
  'Australia',
  'France',
  'Netherlands',
  'Switzerland',
  'Japan',
  'South Korea',
  'China',
  'Turkey',
  'European Union (Multi-country)',
  'Global / Multiple',
];

export const NATIONALITIES = [
  'Afghanistan',
  'Bangladesh',
  'Brazil',
  'Canada',
  'China',
  'Egypt',
  'France',
  'Germany',
  'Ghana',
  'India',
  'Indonesia',
  'Japan',
  'Kenya',
  'Malaysia',
  'Mexico',
  'Morocco',
  'Nepal',
  'Nigeria',
  'Pakistan',
  'Philippines',
  'South Africa',
  'South Korea',
  'Sri Lanka',
  'Turkey',
  'Ukraine',
  'United Kingdom',
  'United States',
  'Vietnam',
  'Other',
];

export const EMPTY_PROFILE = {
  gpa: '',
  degreeLevel: '',
  fieldOfStudy: '',
  targetCountries: [],
  nationality: '',
  ielts: '',
  graduationYear: '',
  fundingNeeded: [],
};
