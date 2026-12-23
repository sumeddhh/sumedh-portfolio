export const EMAIL = 'sumedhbajracharya07@gmail.com';
export const LINKEDIN = 'https://np.linkedin.com/in/sumedh-bajracharya';

export const flockjay = {
  areas: [
    'AI practice sessions and feedback',
    'Online courses and learning paths',
    'Secure content sharing',
    'In-browser document viewer',
  ],
  tech: ['React', 'TypeScript', 'MobX', 'Ant Design'],
};

export const projects = [
  {
    id: 'marketing',
    title: 'Marketing Engine',
    summary: 'A complex visual editor that had to stay easy to use.',
    tech: ['React', 'Canvas UI', 'AI'],
  },
  {
    id: 'healthcare',
    title: 'Healthcare AI',
    summary: 'A healthcare platform with strict privacy rules.',
    tech: ['React', 'Next.js', 'AWS'],
  },
  {
    id: 'care',
    title: 'Care Assistant AI',
    summary: 'An AI chat assistant that can handle long conversations.',
    tech: ['LLM', 'Backend', 'HIPAA'],
  },
  {
    id: 'team',
    title: 'Team Collaboration',
    summary: 'Real-time messaging and collaboration for teams.',
    tech: ['Socket.io', 'Real-time', 'Architecture'],
  },
] as const;

export type ProjectId = (typeof projects)[number]['id'];

// `now` is what I use at Flockjay, `before` is what I've worked with previously.
export const stack = [
  {
    category: 'Frontend',
    now: ['React', 'TypeScript', 'MobX', 'Ant Design', 'styled-components'],
    before: ['Next.js', 'Vue.js', 'Redux', 'React Query', 'Tailwind CSS', 'ReactFlow', 'GSAP', 'Vite', 'Webpack'],
  },
  {
    category: 'Backend',
    now: ['REST APIs'],
    before: ['Node.js', 'NestJS', 'Express', 'GraphQL', 'PostgreSQL', 'MongoDB', 'Redis', 'Supabase'],
  },
  {
    category: 'Testing',
    now: ['Playwright'],
    before: ['Cypress', 'Jest', 'Vitest', 'React Testing Library'],
  },
  {
    category: 'AI',
    now: ['Claude Code'],
    before: ['Codex', 'Cursor', 'LLM APIs', 'Intent recognition', 'Cutting token costs'],
  },
  {
    category: 'Cloud & DevOps',
    now: [],
    before: ['AWS', 'Azure', 'Docker', 'Kubernetes', 'GitHub Actions', 'Harness'],
  },
  {
    category: 'Auth & security',
    now: [],
    before: ['OAuth', 'JWT', 'AWS Cognito', 'HIPAA requirements'],
  },
  {
    category: 'Design',
    now: [],
    before: ['Figma', 'Adobe XD', 'Storybook', 'Design systems', 'Usability testing'],
  },
];

export const experience = [
  {
    role: 'Frontend Engineer',
    company: 'Flockjay',
    place: 'Kathmandu, Nepal (Remote)',
    period: 'August 2026 – Present',
    summary: 'I work on the frontend of a B2B SaaS product, remotely, with product, design and backend teams.',
    highlights: [
      'Build customer-facing features in a large React and TypeScript codebase.',
      'Work on AI features, including screens where people can review and override what the AI said.',
      'Built secure content sharing and an in-browser document viewer.',
      'Fix reliability problems like lost progress, stale saves and pages that crash on bad data.',
      'Clean up old code, move it to typed models and keep UI copy consistent.',
    ],
    tech: ['React', 'TypeScript', 'MobX', 'Ant Design', 'styled-components', 'Playwright', 'REST APIs'],
  },
  {
    role: 'Software Engineer',
    company: 'GritFeat Solutions',
    place: '',
    period: 'December 2020 – July 2026',
    summary: 'Joined as a junior engineer and grew into a senior contributor over five and a half years.',
    highlights: [
      'Built and maintained web apps for international clients, on both frontend and backend.',
      'Built reusable UI components and worked on frontend architecture.',
      'Worked with designers, product owners and stakeholders from first idea to release.',
      'Improved performance and accessibility.',
      'Mentored junior engineers and reviewed their code.',
      'Helped with hiring: reviewed resumes, ran technical interviews and evaluated candidates.',
      'Helped set engineering standards for the team.',
    ],
    tech: ['React', 'Next.js', 'Vue', 'TypeScript', 'JavaScript', 'Node.js', 'Express', 'PostgreSQL', 'MongoDB', 'Tailwind CSS', 'Git'],
  },
  {
    role: 'UX & Full-Stack Intern',
    company: 'ITGlance',
    place: '',
    period: '2020',
    summary: 'Helped build a system for digitizing manual records.',
    highlights: ['Did UX work and built full-stack features in JavaScript and Java.'],
    tech: ['JavaScript', 'Java'],
  },
];
