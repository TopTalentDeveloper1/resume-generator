/**
 * Deterministic normalisation for generated skill entries.
 *
 * Rule 48 of the generation prompt asks the model to emit canonical technology names with
 * consistent casing. Across repeated runs it does not reliably comply, producing "Javascript",
 * "Typescript", "Node" and "API's" alongside correctly cased neighbours. Casing is a lookup
 * problem, not a reasoning problem, so it is solved here instead of in the prompt: the result is
 * identical regardless of which model or reasoning effort generated the resume.
 */

/** lowercase lookup key -> the form the industry actually writes. */
const CANONICAL: Record<string, string> = {
  // --- languages ---
  javascript: 'JavaScript',
  js: 'JavaScript',
  typescript: 'TypeScript',
  ts: 'TypeScript',
  python: 'Python',
  java: 'Java',
  'c++': 'C++',
  'c#': 'C#',
  c: 'C',
  go: 'Go',
  golang: 'Go',
  ruby: 'Ruby',
  php: 'PHP',
  rust: 'Rust',
  kotlin: 'Kotlin',
  swift: 'Swift',
  scala: 'Scala',
  perl: 'Perl',
  dart: 'Dart',
  'objective-c': 'Objective-C',
  sql: 'SQL',
  plsql: 'PL/SQL',
  'pl/sql': 'PL/SQL',
  tsql: 'T-SQL',
  html: 'HTML',
  html5: 'HTML5',
  css: 'CSS',
  css3: 'CSS3',
  sass: 'Sass',
  scss: 'SCSS',
  less: 'Less',
  bash: 'Bash',
  shell: 'Shell',
  powershell: 'PowerShell',
  matlab: 'MATLAB',
  xml: 'XML',
  json: 'JSON',
  yaml: 'YAML',

  // --- runtimes, frameworks, libraries ---
  node: 'Node.js',
  nodejs: 'Node.js',
  'node.js': 'Node.js',
  react: 'React',
  reactjs: 'React',
  'react.js': 'React',
  'react native': 'React Native',
  'react router': 'React Router',
  'context api': 'Context API',
  jsx: 'JSX',
  hooks: 'Hooks',
  redux: 'Redux',
  angular: 'Angular',
  angularjs: 'AngularJS',
  vue: 'Vue.js',
  vuejs: 'Vue.js',
  'vue.js': 'Vue.js',
  svelte: 'Svelte',
  next: 'Next.js',
  nextjs: 'Next.js',
  'next.js': 'Next.js',
  nuxt: 'Nuxt',
  express: 'Express',
  expressjs: 'Express',
  'express.js': 'Express',
  nestjs: 'NestJS',
  django: 'Django',
  flask: 'Flask',
  fastapi: 'FastAPI',
  spring: 'Spring',
  'spring boot': 'Spring Boot',
  rails: 'Ruby on Rails',
  'ruby on rails': 'Ruby on Rails',
  laravel: 'Laravel',
  '.net': '.NET',
  dotnet: '.NET',
  'asp.net': 'ASP.NET',
  'asp.net core': 'ASP.NET Core',
  'entity framework': 'Entity Framework',
  jquery: 'jQuery',
  bootstrap: 'Bootstrap',
  tailwind: 'Tailwind CSS',
  tailwindcss: 'Tailwind CSS',
  'tailwind css': 'Tailwind CSS',
  webpack: 'Webpack',
  vite: 'Vite',
  babel: 'Babel',
  numpy: 'NumPy',
  pandas: 'pandas',
  'scikit-learn': 'scikit-learn',
  sklearn: 'scikit-learn',
  tensorflow: 'TensorFlow',
  pytorch: 'PyTorch',
  opencv: 'OpenCV',
  ros: 'ROS',
  ros2: 'ROS 2',
  'ros 2': 'ROS 2',

  // --- apis and protocols ---
  api: 'APIs',
  apis: 'APIs',
  "api's": 'APIs',
  "apis'": 'APIs',
  'api development': 'API Development',
  rest: 'REST',
  restful: 'REST',
  'rest api': 'REST APIs',
  'rest apis': 'REST APIs',
  'restful api': 'REST APIs',
  'restful apis': 'REST APIs',
  soap: 'SOAP',
  graphql: 'GraphQL',
  grpc: 'gRPC',
  websocket: 'WebSocket',
  websockets: 'WebSockets',
  oauth: 'OAuth',
  jwt: 'JWT',
  saml: 'SAML',

  // --- data stores ---
  postgres: 'PostgreSQL',
  postgresql: 'PostgreSQL',
  mysql: 'MySQL',
  mariadb: 'MariaDB',
  sqlite: 'SQLite',
  oracle: 'Oracle',
  mssql: 'SQL Server',
  'sql server': 'SQL Server',
  mongodb: 'MongoDB',
  mongo: 'MongoDB',
  redis: 'Redis',
  dynamodb: 'DynamoDB',
  cassandra: 'Cassandra',
  elasticsearch: 'Elasticsearch',
  snowflake: 'Snowflake',
  bigquery: 'BigQuery',
  kafka: 'Apache Kafka',
  'apache kafka': 'Apache Kafka',
  rabbitmq: 'RabbitMQ',

  // --- cloud, infrastructure, delivery ---
  aws: 'AWS',
  'amazon web services': 'AWS',
  ec2: 'EC2',
  s3: 'S3',
  lambda: 'AWS Lambda',
  'aws lambda': 'AWS Lambda',
  rds: 'RDS',
  azure: 'Azure',
  'microsoft azure': 'Microsoft Azure',
  gcp: 'GCP',
  'google cloud': 'Google Cloud',
  docker: 'Docker',
  kubernetes: 'Kubernetes',
  k8s: 'Kubernetes',
  terraform: 'Terraform',
  ansible: 'Ansible',
  jenkins: 'Jenkins',
  git: 'Git',
  github: 'GitHub',
  'github actions': 'GitHub Actions',
  gitlab: 'GitLab',
  'gitlab ci': 'GitLab CI',
  bitbucket: 'Bitbucket',
  circleci: 'CircleCI',
  'ci/cd': 'CI/CD',
  cicd: 'CI/CD',
  'ci cd': 'CI/CD',
  nginx: 'Nginx',
  apache: 'Apache',
  linux: 'Linux',
  unix: 'Unix',

  // --- testing ---
  jest: 'Jest',
  vitest: 'Vitest',
  mocha: 'Mocha',
  chai: 'Chai',
  pytest: 'pytest',
  junit: 'JUnit',
  xunit: 'xUnit',
  nunit: 'NUnit',
  rspec: 'RSpec',
  cypress: 'Cypress',
  playwright: 'Playwright',
  selenium: 'Selenium',
  postman: 'Postman',
  tdd: 'TDD',
  bdd: 'BDD',
  'a/b testing': 'A/B Testing',
  'ab testing': 'A/B Testing',

  // --- observability and tooling ---
  datadog: 'Datadog',
  splunk: 'Splunk',
  sentry: 'Sentry',
  grafana: 'Grafana',
  prometheus: 'Prometheus',
  kibana: 'Kibana',
  jira: 'Jira',
  confluence: 'Confluence',
  figma: 'Figma',
  optimizely: 'Optimizely',
  twilio: 'Twilio',
  salesforce: 'Salesforce',
  iterable: 'Iterable',
  segment: 'Segment',
  'core web vitals': 'Core Web Vitals',

  // --- pega ---
  pega: 'Pega',
  prpc: 'PRPC',
  'pega prpc': 'PRPC',
  'pega platform': 'Pega Platform',
  'case management': 'Case Management',
  'data pages': 'Data Pages',
  'decision rules': 'Decision Rules',
  'flow actions': 'Flow Actions',
  'report definitions': 'Report Definitions',

  // --- methodologies ---
  agile: 'Agile',
  scrum: 'Scrum',
  kanban: 'Kanban',
  safe: 'SAFe',
  'code review': 'Code Review',
  'code reviews': 'Code Review',
  devops: 'DevOps',
  'sre': 'SRE',
  'site reliability engineering': 'Site Reliability Engineering',
}

/** Words kept lowercase inside a title-cased phrase unless they lead it. */
const SMALL_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in',
  'nor', 'of', 'on', 'or', 'per', 'the', 'to', 'via', 'with',
])

/** True when a token carries deliberate internal capitals, e.g. GraphQL, PostgreSQL, CI/CD. */
const hasIntentionalCasing = (value: string): boolean =>
  value.split(/[\s/]+/).some((word) => /[A-Z]/.test(word.slice(1)))

const titleCaseWord = (word: string, isFirst: boolean): string => {
  if (!word) return word
  // Preserve hyphenated compounds part by part: "root-cause" -> "Root-Cause".
  if (word.includes('-')) {
    return word
      .split('-')
      .map((part, i) => titleCaseWord(part, isFirst && i === 0))
      .join('-')
  }
  const lower = word.toLowerCase()
  if (!isFirst && SMALL_WORDS.has(lower)) return lower
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

/**
 * Normalise one skill entry. Order matters: an exact canonical match always wins, then any
 * entry with deliberate internal capitals is left untouched, and only plain lowercase or
 * sentence-case text gets title-cased so a block never mixes styles.
 */
export const canonicalizeSkill = (raw: string): string => {
  const cleaned = (raw ?? '')
    // Fold smart punctuation to ASCII BEFORE the lookup. Models routinely emit a curly
    // apostrophe, so "API<U+2019>s" missed the "api's" key entirely, kept its internal capitals and
    // survived untouched - then resumePdf's own asciiFold rewrote it to a straight quote at
    // render time, making the miss look like a map failure rather than an encoding mismatch.
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/[–—―]/g, '-')
    .replace(/[    ]/g, ' ')
    .replace(/[​﻿]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;.]+|[\s,;.]+$/g, '')
    .trim()
  if (!cleaned) return ''

  const mapped = CANONICAL[cleaned.toLowerCase()]
  if (mapped) return mapped

  if (hasIntentionalCasing(cleaned)) return cleaned

  return cleaned
    .split(' ')
    .map((word, i) => titleCaseWord(word, i === 0))
    .join(' ')
}

/** Canonicalise a list and drop duplicates that collapse onto the same canonical form. */
export const canonicalizeSkillList = (items: string[]): string[] => {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of items ?? []) {
    const value = canonicalizeSkill(item)
    if (!value) continue
    const key = value.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(value)
  }
  return out
}

/**
 * Canonicalise every category. De-duplication is global: once a skill is claimed in one
 * category it will not repeat in another, which is what stopped "API Development" and "APIs"
 * appearing side by side. Categories left empty by that pass are dropped.
 */
export const canonicalizeSkillCategories = (
  categories: Record<string, string[]>,
): Record<string, string[]> => {
  const seen = new Set<string>()
  const out: Record<string, string[]> = {}
  for (const [category, items] of Object.entries(categories ?? {})) {
    if (!Array.isArray(items)) continue
    const kept: string[] = []
    for (const item of items) {
      const value = canonicalizeSkill(item)
      if (!value) continue
      const key = value.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      kept.push(value)
    }
    if (kept.length > 0) out[category] = kept
  }
  return out
}
