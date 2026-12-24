export const EMAIL = 'sumedhbajracharya07@gmail.com';
export const LINKEDIN = 'https://np.linkedin.com/in/sumedh-bajracharya';

/** Longest chat message, in characters. The chat box and the server both use it. */
export const MAX_QUESTION = 500;

// The AI assistant reads the lists below too, so a change here also changes what it knows.

// Flockjay: how I work is fine to share. What we're building, planning or fixing, and for whom, is not.
export const flockjay = {
  areas: [
    'New features, from design file to release',
    "Forms and autosave that don't lose your work",
    'Shared components and typed data models',
  ],
  tech: ['React', 'TypeScript', 'MobX', 'Ant Design'],
};

export const projects = [
  {
    id: 'marketing',
    title: 'Marketing Engine',
    summary:
      'A drag-and-drop workflow builder for marketing campaigns. You connect start, decision and action nodes, run it, and the campaign goes out. Say you fetch all the leads, split them by age, and send each group something that fits. It had undo, saving and optimistic locking, and we kept it smooth with caching and memoization.',
    tech: ['React', 'Canvas UI', 'AI'],
  },
  {
    id: 'healthcare',
    title: 'Healthcare App Builder',
    summary:
      'A no-code builder for healthcare apps. You drag in dashboards, tables and charts, and connect them to your data. I also worked on privacy, access and the AWS side.',
    tech: ['React', 'Next.js', 'AWS'],
  },
  {
    id: 'care',
    title: 'Care Assistant AI',
    summary:
      'An AI chat assistant. The hard part was remembering long conversations, keeping token costs down and keeping answers safe, without making it frustrating to use.',
    tech: ['LLM', 'Backend', 'HIPAA'],
  },
] as const;

export type ProjectId = (typeof projects)[number]['id'];

// `now` is what I use at Flockjay, `before` is what I've worked with previously. `also` is left off the page, but the assistant knows it.
export const stack = [
  {
    category: 'Frontend',
    now: ['React', 'TypeScript', 'MobX', 'Ant Design', 'styled-components'],
    before: ['Next.js', 'Vue', 'Redux', 'React Query', 'Tailwind CSS', 'ReactFlow'],
    also: ['GSAP', 'Vite', 'Webpack'],
  },
  {
    category: 'Backend',
    now: [],
    before: ['Node.js', 'NestJS', 'Express', 'GraphQL', 'PostgreSQL', 'MongoDB'],
    also: ['Redis', 'Supabase'],
  },
  {
    category: 'Testing',
    now: ['Playwright'],
    before: ['Cypress', 'Jest'],
    also: ['Vitest', 'React Testing Library'],
  },
  {
    category: 'Cloud',
    now: [],
    before: ['AWS', 'Docker', 'GitHub Actions'],
    also: ['Azure', 'Kubernetes', 'Harness'],
  },
  {
    category: 'AI',
    now: ['Claude Code'],
    before: [],
    also: ['Codex', 'Cursor', 'LLM APIs', 'Intent recognition', 'Cutting token costs'],
  },
  {
    category: 'Auth & security',
    now: [],
    before: [],
    also: ['OAuth', 'JWT', 'AWS Cognito', 'HIPAA requirements'],
  },
  {
    category: 'Design',
    now: [],
    before: [],
    also: ['Figma', 'Adobe XD', 'Storybook', 'Design systems', 'Usability testing'],
  },
];

export const experience = [
  {
    role: 'Frontend Engineer',
    company: 'Flockjay',
    place: 'Kathmandu, Nepal (Remote)',
    period: 'August 2026 – Present',
    summary: 'I work remotely on the frontend of a web app for sales teams, in a large React and TypeScript codebase.',
    highlights: [
      'Build customer-facing features with product, design and backend, from the first design to release.',
      "Make forms, autosave and error states dependable, so people don't lose their work.",
      'Move older code to typed models and shared components that are easier to change.',
      'Test how things really behave in the browser with Playwright.',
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
