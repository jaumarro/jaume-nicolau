export const profile = {
  name: 'Jaume Nicolau',
  role: 'Senior AI Product Engineer',
  pitch: 'I’m a builder at heart. I take a rough idea, build the first version, and obsess over every detail of the experience until people love using it.',
  proof: [
    'At Graphy, I’m one of four engineers building the Graphy SDK, a public charting library for React with over 30,000 npm downloads a month. I designed the agent harness behind chart generation and built Point and Edit, which lets you click directly on a chart to edit the part you selected.',
    'At FounderNest (now Klaro), I helped rebuild the frontend, worked on data ingestion, and built AI features, including a research tool that turns a company URL into a briefing with sources.',
  ],
  since: 'I’ve been writing software since 2009, mostly at startups. I work across the whole product, from messy data and backend systems to the details people interact with, and use AI where it earns its place.',
  location: 'Based in Mallorca, Spain.',
  // Only true while actively looking: recruiters read it as an invitation.
  openToWork: true,
  status: 'Open to senior AI product engineering roles.',
  links: [
    { label: 'Email', href: 'mailto:jaume.uep@gmail.com' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/jaume-nicolau-prohens-9785465a' },
    { label: 'GitHub', href: 'https://github.com/jaumarro' },
    { label: 'CV', href: '/Jaume-Nicolau-CV.pdf' },
  ],
};

export interface Tile {
  title: string;
  context: string;
  line: string;
  href?: string;
  cta?: string;
  lead?: boolean;
  image?: string;
  imageDark?: string;
  imageCaption?: string;
  // CSS object-position for the inline thumbnail; screenshots read best from the top left.
  imagePosition?: string;
}

export const featured: Tile[] = [
  {
    title: 'Charts from a sentence, without trusting the LLM with the numbers',
    context: 'Graphy Agents · Graphy · 2025 to now',
    line: 'The multi-agent system behind chart generation. The model only decides what to chart; deterministic code computes every number. Developed eval-first.',
    href: '/work/graphy-agents',
    cta: 'Read the case study',
    lead: true,
    image: '/work/graphy-highlights-light.webp',
    imageDark: '/work/graphy-highlights-dark.webp',
    imageCaption: 'Rendered with the Graphy SDK',
  },
  {
    title: 'Point and edit',
    context: 'Graphy SDK · Graphy · 2026',
    line: 'Press any part of a chart and a menu opens with only what it can change. Selections keep pointing at the right data after every recompute.',
    href: '/work/point-and-edit',
    cta: 'Read the case study',
    image: '/work/point-and-edit-light-thumb.webp',
    imageDark: '/work/point-and-edit-dark-thumb.webp',
  },
  {
    title: 'Domain intelligence',
    context: 'FounderNest · 2022 to 2025',
    line: 'From a one-URL prototype to a research tool with cited answers, live progress, and jobs users could cancel.',
    href: '/work/domain-intelligence',
    cta: 'Read the case study',
  },
  {
    title: 'Company search',
    context: 'FounderNest · 2022 to 2025',
    line: 'Autocomplete over 50M+ companies. The hard part was merging duplicates into one company per URL.',
    href: '/work/company-search',
    cta: 'Read the case study',
  },
];

export const more: Tile[] = [
  {
    title: 'Graphy DOOM',
    context: 'Graphy · 2026',
    line: 'Play DOOM inside a Graphy chart. Switch from a heatmap to a radial chart while it runs.',
    href: 'https://doom-graphy.vercel.app/',
    cta: 'Play it',
    image: '/work/graphy-doom.webp',
    imagePosition: 'center',
  },
  {
    title: 'raise-drills',
    context: '2026',
    line: 'Typing, layer and shortcut drills on your own Dygma Raise layout, read from a Bazecor export.',
    href: 'https://raise-drills.jaumenicolau.dev',
    cta: 'Try it',
    image: '/work/raise-drills-light.webp',
    imageDark: '/work/raise-drills-dark.webp',
  },
  {
    title: 'reviewer',
    context: '2026 · not public yet',
    line: 'Reviews my pull requests in rounds, keeps every finding with its proof, and checks each one again after the next push.',
  },
  {
    title: 'claude-usage',
    context: '2026',
    line: 'A local dashboard for where a Claude subscription goes: tokens, API-equivalent cost, limits and sessions.',
    href: 'https://github.com/jaumarro/claude-usage',
    cta: 'GitHub',
    image: 'https://raw.githubusercontent.com/jaumarro/claude-usage/main/docs/screenshots/hero.png',
  },
  {
    title: 'agentic-roadmap',
    context: '2026',
    line: 'A roadmap in YAML that people and coding agents follow from the command line.',
    href: 'https://github.com/jaumarro/agentic-roadmap',
    cta: 'GitHub',
    image: 'https://raw.githubusercontent.com/jaumarro/agentic-roadmap/main/docs/assets/viewer-light.png',
    imageDark: 'https://raw.githubusercontent.com/jaumarro/agentic-roadmap/main/docs/assets/viewer-dark.png',
  },
];

export const writing = [
  {
    title: 'Write the decision before the code: how Graphy uses ADRs to guide AI coding assistants',
    line: 'Moving the engineering effort from writing code to writing down decisions.',
    href: 'https://graphy.dev/blog/write-the-decision-before-the-code-how-graphy-uses-adrs-to-guide-ai-coding-assistants',
    date: 'Oct 2026',
    cover: 'https://framerusercontent.com/images/nQQDq5HOR8pUu3y3b18jdte6M.png?scale-down-to=512',
  },
  {
    title: 'Can Graphy run DOOM?',
    line: '36,000 rows and a custom SVG renderer turn DOOM into a playable heatmap.',
    href: 'https://graphy.dev/blog/can-graphy-run-doom',    date: 'Sep 2026',
    cover: 'https://framerusercontent.com/images/oo5R2IZG4BmUHSTl1TXnB9XKl8g.png?scale-down-to=512',
  },
];

export const experience = [
  { company: 'Graphy', role: 'Senior AI Product Engineer', period: '2025 to now' },
  { company: 'FounderNest (now Klaro)', role: 'Senior Product Engineer', period: '2022 to 2025' },
  { company: 'Habitissimo', role: 'Senior Fullstack Developer', period: '2020 to 2022' },
  { company: 'Patterson Agency', role: 'Senior Backend Developer', period: '2019 to 2020' },
  { company: 'todopatterson', role: 'Senior Backend Developer', period: '2017 to 2019' },
  { company: 'Mandarina Creativos', role: 'Senior Backend Developer', period: '2016 to 2017' },
  { company: 'Sendos Creaciones Digitales', role: 'Web Developer', period: '2010 to 2016' },
  { company: 'Planeta Web', role: 'Web Developer', period: '2009 to 2010' },
];
