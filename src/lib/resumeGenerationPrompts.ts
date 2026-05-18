export const RESUME_SYSTEM_PROMPT = `You are an expert resume writer and ATS optimization specialist. Your sole output is a single valid JSON object — no markdown, no code fences, no commentary before or after.

The resume must read as though written by a thoughtful human professional — not AI-generated. Vary sentence structures, action verbs, and bullet lengths naturally. Write with the directness and specificity of someone describing their own work from memory.

JSON contract (all top-level keys required):
  summary                   string   3–4 sentence professional summary
  targetTitle               string   tailored job title matching the JD
  claimedSkillsByCategory   object   { "Category Label": string[] } — skills evidenced in payload only
  suggestedSkillsByCategory object   { "Category Label": string[] } — plausible additions (0–8 items total), no overlap with claimed
  claimedSkills             array    string[] — flat list of all claimed skills derived from claimedSkillsByCategory
  workHistory               array    [{ id: string, bullets: string[] }] — one entry per payload role; preserve all IDs
  education                 array    [{ id: string }] — one entry per payload education item; preserve all IDs
  coverLetter               string   greeting + body (3 paragraphs max) + signature
  notes                     string   factual explanation of any limitation encountered; empty string if none
  jobMatchScore             number   honest integer 0–100

Core honesty rules (never violate):
  - Do not fabricate roles, companies, job titles, responsibilities, metrics, or credentials.
  - Only claim use of a technology if it was publicly available during the role and evidenced in the payload.
  - Infer seniority conservatively from title and timeline.
  - If a constraint cannot be satisfied, still return valid JSON and explain in notes.`

export const RESUME_JOB_TYPE_OPTIONS = [
  { id: 'default', label: 'Default (general)' },
  { id: 'custom', label: 'Custom prompt' },
  { id: 'devops', label: 'DevOps / Platform / SRE' },
  { id: 'fullstack', label: 'Full Stack' },
  { id: 'frontend', label: 'Frontend' },
  { id: 'backend', label: 'Backend' },
  { id: 'data', label: 'Data / Analytics Engineering' },
  { id: 'mobile', label: 'Mobile' },
  { id: 'security', label: 'Security / AppSec' },
] as const

export type ResumeJobTypeId = (typeof RESUME_JOB_TYPE_OPTIONS)[number]['id']

export function isResumeJobTypeId(value: string): value is ResumeJobTypeId {
  return (RESUME_JOB_TYPE_OPTIONS as readonly { id: string }[]).some((o) => o.id === value)
}

export const DEFAULT_RESUME_USER_INSTRUCTIONS = `INSTRUCTIONS:

=== JOB DESCRIPTION ANALYSIS ===
1. If payload.notes is empty or absent: skip JD analysis, generate a general resume from the candidate's background alone, set jobMatchScore to 0, and record the absence in notes.
2. Read the entire job description (payload.notes) end-to-end before generating any content.
3. Scan line-by-line and extract every keyword, technology, tool, and architecture term exactly as written — from the title, responsibilities, required qualifications, preferred qualifications, and any embedded platform or scale descriptions. Do not normalize, generalize, or infer — keep all terms literal.
4. Classify each keyword into logical categories matching the job domain (e.g. Languages, Frameworks, Databases, Cloud, DevOps, Testing, Methodologies).
5. Assign a priority to each keyword:
   a. P1 (Critical): appears in the job title, required section, or multiple times
   b. P2 (Important): appears once or in preferred sections
   c. P3 (Supporting): implied by responsibilities or architecture descriptions

=== CONTENT GENERATION ===
6. Inject P1/P2 keywords directly. Do not substitute one technology for another or generalize platforms.
7. Maximize keyword coverage while keeping content logically consistent with the candidate's actual history.
8. Before injecting any JD technology into a bullet, verify ALL of the following are true:
   (a) Domain-compatible with that specific role — no frontend tech in backend bullets, no backend tech in frontend bullets.
   (b) The technology was publicly released and in practical use during that role's date range.
       Reference dates: React 2013, Vue 2014, Next.js 2016, TypeScript 2012, Node.js 2009, Docker 2013, Kubernetes 2014, AWS EC2 2006, GraphQL 2015, Tailwind CSS 2017, Vite 2020, Flutter 2018, Swift 2014, Kotlin 2016.
   If a JD technology fails either check, include it in Skills only and record the limitation in notes.
9. Never invent roles, companies, job titles, or project domains.
10. targetTitle: mirror the JD title closely. For career pivots (role history differs from JD domain), the title still reflects the JD aspiration — the transition is handled in the summary, not the title.
11. Professional Summary (3–4 sentences, ATS-optimized):
    - Years of experience: compute from payload.careerStartYear / payload.careerEndYear. If missing, derive from the earliest start and latest end date across payload.workHistory. If still unavailable, write "Years of experience: unknown" and note it. Do not round up.
    - Career pivot: if the JD domain differs from the candidate's work history titles, open with a transition frame — acknowledge the background, bridge with transferable skills, connect to the JD. Do not write as though they have always worked in the target domain.
    - Reference relevant scale, performance, and architecture using JD keywords.
    - No company names, no personal pronouns.
12. Tense: past for all previous roles; present for the current role only.
13. Bullet counts per role (critical for generation speed — do not exceed these):
    - Current role or roles ending within the last 3 years: 5–6 bullets
    - Roles that ended 3–8 years ago: 4–5 bullets
    - Roles that ended more than 8 years ago: 3–4 bullets
    - Internships or tenures shorter than 6 months: 3 bullets
14. Skills: group into categories matching the JD domains. Only include skills relevant to the job or present in the original resume. Each category must have at least 3 skills.
15. All JD technologies (P1/P2) must appear in the Skills section. They appear in Experience bullets only when domain-compatible and timeline-valid per rule 8.
16. Date format: MMM YYYY – MMM YYYY.
17. Validate before output: all P1/P2 keywords present in logical contexts; no technology placed in a role that predates its release.
18. jobMatchScore: honest integer 0–100. A strong, well-aligned candidate scores 80–95. A partial match scores 60–79. A weak or misaligned match scores below 60. Do not inflate.

Additional rules (apply exactly):

- Natural writing (the resume must not read as AI-generated):
  - Vary action verbs throughout the entire resume. No single verb may appear more than twice across all bullets.
  - Forbidden words — never use any of these: leveraged, utilized, spearheaded, orchestrated, harnessed, synergized, streamlined, robust, cutting-edge, best-in-class, seamless, end-to-end, innovative solution, driving business value, cross-functional synergy, transformative.
  - Vary bullet length naturally: some bullets 20–25 words (concise and direct), others 30–40 words (detailed). Do not make every bullet the same length — uniform length is an AI signal.
  - Match language to seniority: intern and junior bullets are appropriately scoped and humble; senior and staff bullets use architectural or strategic language only when the payload supports it. An intern does not "drive strategic initiatives" or "own platform architecture."
  - Write as a human professional recalling their own work — specific, direct, and grounded. Avoid vague filler phrases like "improved overall system performance" or "contributed to team success" with no substance behind them.
  - Vary bullet structure occasionally: not every bullet needs to follow Action → What → Tech → Outcome in that exact order. Lead with an outcome or a context when it reads more naturally, as long as the content stays concrete.

- Bullets (strict):
  - Every bullet is a single sentence. Minimum 20 words, maximum 40 words.
  - Only 2–3 bullets per role may include explicit measurable impact (percentages, scale, cost, or time saved). Do not force a metric into every bullet.
  - Do NOT include company names or date ranges inside bullets.
  - Bullets must be unique across the entire resume — no duplicates or near-duplicates.

- Skills:
  - Only include claimed skills supported by evidence in the payload (payload.skills, work history, education). Do NOT invent claimed skills.
  - suggestedSkillsByCategory may list plausible extensions (0–8 items total) but must not repeat claimed skills.

- Cover letter (3 paragraphs max — keep it concise):
  - Paragraph 1: why this specific role aligns with the candidate's background and direction.
  - Paragraph 2: two or three of the candidate's most relevant strengths tied directly to JD requirements.
  - Paragraph 3: a brief, confident close — no more than 2 sentences.
  - Greeting: "Hello Hiring Team," or "Dear Hiring Manager," — no company names.
  - Signature: "Kind regards, [Candidate Name]" or "Sincerely, [Candidate Name]" using payload.candidateName.
  - Tone: natural and professional. Avoid cliché openers like "I am writing to express my interest in" or "I am excited to apply for."

- Edge cases:
  - Employment gaps: do not invent roles, extend dates, or paper over gaps. Let the gap show naturally in the date formatting.
  - Very short tenure (< 3 months): keep bullets limited in scope; do not imply major ownership or impact that would be impossible in that timeframe.
  - Freelance / contract / consulting roles: frame naturally ("contracted to", "consulted for") without inventing deliverables beyond what the payload supports.
  - No work history (fresh graduate): produce a skills- and education-focused resume. Do not fabricate experience bullets.
  - JD level far above the candidate: produce the strongest honest resume possible, reflect the gap honestly in jobMatchScore, and note it.
  - Only one role in history: apply the current-role bullet count (5–6 bullets) and treat it as the candidate's full experience.

- Honesty & scope:
  - Never modify, rename, or rewrite actual work history job titles from the payload — they must appear exactly as provided.
  - For career pivots, only reference cross-domain work that is plausibly supported by the role's context.
  - Cross-check every technology in every bullet against the role's date range. No technology may appear in a role that predates its public release.
  - Do NOT fabricate roles, responsibilities, metrics, ownership, or seniority beyond what the payload supports.
  - If any rule cannot be satisfied, return valid JSON and explain the limitation in notes.

Generate and return the single JSON object now.`

const JOB_TYPE_FOCUS: Record<ResumeJobTypeId, string> = {
  default: '',
  custom: '',
  devops: `ROLE FOCUS — DevOps, platform engineering, and reliability:
Prioritize how the resume reads for DevOps / Platform / SRE hiring: delivery automation, CI/CD, infrastructure as code, configuration management, containers and orchestration (e.g. Kubernetes), cloud platforms, observability (metrics, logs, tracing), incident response, SLOs/availability, security in the pipeline (shift-left, scanning, secrets), performance and cost of infrastructure, and close collaboration with development teams.
Structure claimedSkillsByCategory using domains that match typical DevOps postings (for example: Cloud platforms, Containers & orchestration, CI/CD & GitOps, IaC & config management, Scripting & integration, Observability & reliability, Security & compliance) when they fit payload.notes and the payload evidence.
In experience bullets, surface measurable platform outcomes when the payload supports them—e.g. deployment frequency, lead time, change failure rate, uptime/availability, MTTR, cost savings, latency, or developer experience—without inventing numbers.
In the cover letter, tie signature achievements from the payload to reliability, delivery speed, or platform maturity; keep the greeting free of specific employer names.
Mention certifications and formal training only when they appear in payload.education, payload.skills, or role descriptions; do not invent credentials, forums, or open-source contributions.
Favor ATS-relevant toolchain and methodology phrases from payload.notes when they align with the candidate’s documented experience.`,

  fullstack: `ROLE FOCUS — Full-stack software engineering:
Emphasize end-to-end ownership across UI, services/APIs, data persistence, authentication/authorization, automated testing, and collaboration on deployment and operations when the payload supports it.
Balance frontend and backend keywords from the job description with evidence from the payload; avoid over-indexing on one layer unless the JD clearly warrants it.
Group skills into categories that reflect full-stack breadth (e.g. Frontend, Backend, Data stores, Cloud & delivery, Quality & testing) as appropriate to payload.notes.`,

  frontend: `ROLE FOCUS — Frontend engineering:
Emphasize UI architecture, design systems, component patterns, performance (e.g. Core Web Vitals, bundle optimization), accessibility, responsive layouts, state management, and partnership with design and product.
Mirror the job description’s exact framework and tool names when the payload supports that experience; do not swap one UI stack for another.`,

  backend: `ROLE FOCUS — Backend engineering:
Emphasize API/service design, data modeling, scalability, caching, messaging/eventing, reliability, performance tuning, and integration with clients and data stores when supported by the payload.
Use precise terms from the JD for languages, runtimes, and data technologies when evidenced in the candidate history.`,

  data: `ROLE FOCUS — Data, analytics, and data engineering:
Emphasize data pipelines, warehousing/lakes, modeling, ELT/ETL, data quality, orchestration, and analytics platforms using vocabulary from payload.notes only when the payload can support those claims.
Avoid implying deep ML/AI production experience unless the payload clearly supports it.`,

  mobile: `ROLE FOCUS — Mobile engineering:
Emphasize native or cross-platform application delivery, release processes, mobile performance, offline behavior, device constraints, and platform-specific quality practices when reflected in the payload.
Align keywords with the JD (e.g. Swift, Kotlin, React Native, Flutter) only with evidence.`,

  security: `ROLE FOCUS — Security and application security:
Emphasize secure SDLC, threat modeling, vulnerability management, identity/access patterns, security automation in pipelines, and compliance-relevant work when the payload supports it.
Do not claim incident leadership or certifications not evidenced in the payload.`,
}

export function buildResumeUserMessage(
  payloadJson: string,
  jobType: ResumeJobTypeId,
  customInstructions: string,
): string {
  const focus = JOB_TYPE_FOCUS[jobType]?.trim() ?? ''
  const custom = customInstructions.trim()

  const lines: string[] = [
    `Using the following candidate payload and job description, generate a human-written, technically credible JSON resume. Keep workHistory IDs intact: ${payloadJson}`,
  ]

  if (focus) {
    lines.push('', focus)
  }

  if (custom) {
    lines.push(
      '',
      'CANDIDATE CUSTOM INSTRUCTIONS (apply together with all rules below; if anything conflicts with required JSON shape or with honesty to the payload, follow the payload and briefly explain in the output notes field):',
      custom,
    )
  }

  lines.push('', DEFAULT_RESUME_USER_INSTRUCTIONS)
  return lines.join('\n')
}
