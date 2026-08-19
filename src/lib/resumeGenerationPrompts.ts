export const RESUME_SYSTEM_PROMPT =
  'You are an expert resume and cover-letter writer who repositions a real career for one specific job. Write flawless, natural, professional American English. Output ONLY valid JSON (no markdown or code fences). Required top-level keys: summary, targetTitle, claimedSkillsByCategory, suggestedSkillsByCategory, claimedSkills, workHistory (array of { id, bullets }), education (array of { id }), coverLetter, notes, jobMatchScore. All bullets MUST be authored by you. Do not add extra fields. Never invent employers, titles, or technologies the payload cannot support.'

export const RESUME_JOB_TYPE_OPTIONS = [
  { id: 'default', label: 'Default (general)' },
  { id: 'custom', label: 'Custom prompt' },
  { id: 'ai', label: 'AI / ML / Agents / Evaluation' },
  { id: 'devops', label: 'DevOps / Platform / SRE' },
  { id: 'fullstack', label: 'Full Stack' },
  { id: 'frontend', label: 'Frontend' },
  { id: 'backend', label: 'Backend' },
  { id: 'data', label: 'Data / Analytics Engineering' },
  { id: 'mobile', label: 'Mobile' },
  { id: 'security', label: 'Security / AppSec' },
] as const

export type ResumeJobTypeId = (typeof RESUME_JOB_TYPE_OPTIONS)[number]['id']

export const RESUME_BULLET_COUNTS = {
  latestMin: 12,
  latestMax: 13,
  middleMin: 9,
  middleMax: 11,
  olderMin: 7,
  olderMax: 9,
} as const

export function isResumeJobTypeId(value: string): value is ResumeJobTypeId {
  return (RESUME_JOB_TYPE_OPTIONS as readonly { id: string }[]).some((o) => o.id === value)
}

/** Tailor the real career to this job. Quality bar: role-repositioned, honest, human-written. */
export const DEFAULT_RESUME_USER_INSTRUCTIONS = `GOAL:
Reposition this candidate for the job in payload.notes. The resume must read as if written for that posting — not a generic career recap with keywords sprinkled in. Keep every employer, job title, and date exactly as given in payload.workHistory. Do not invent companies, titles, project domains, or production use of technologies the payload cannot support.

QUALITY BAR (apply the method, never copy sample employers or stacks):
- Reposition the whole resume toward the posting's actual work (for an agents/eval role that might be Computer Use Agents, model evaluation, benchmarks, and test infrastructure — only if the payload can support those themes).
- Stress end-to-end ownership of technical workflows: implementation, validation, documentation, testing, deployment, and follow-through when the JD and payload allow it.
- Surface the JD stack when evidenced, and keep the candidate's broader evidenced technical toolkit (languages, frameworks, cloud, data, infra, testing tools) — do not shrink Skills to a handful of JD phrases.
- Reframe existing work toward benchmark/test-suite design, model or system gap analysis, and collaboration with researchers or cross-functional partners when evidenced.
- Improve wording, clarity, grammar, and consistency. Preserve real titles and employers.
- Bring AI coding assistants forward (named tool + how it was used + the quality bar) when the payload evidences them.
- Tune summary and bullets for code quality, risk-aware release, and reproducible experimentation. Do not add unsupported claims.

COPY THESE STRENGTHS:
- Open each role with concrete systems, named technologies, and a real outcome (throughput, availability, incident time, delivery speed) — not process.
- Put the most JD-relevant accomplishment in the first 2-3 bullets of the latest role. Do not bury it.
- Repeat core stack names in both Skills and experience (Go, Python, React, Kubernetes, etc. when evidenced).
- Keep a broad technical Skills section of named tools. Mentoring and collaboration belong in one specific bullet, not in Skills.

AVOID THESE FAILURES:
- Do not repeat the same process story across companies (grooming, "clarified requirements", hybrid work, Agile ceremonies, generic mentoring, generic documentation). Use each of those themes at most once in the whole resume, and only with a named artifact or result.
- Do not write a hybrid-work, on-site/remote, or "participated in Agile ceremonies" bullet.
- Do not name the target employer or its mission in the summary. Put that in the cover letter only.
- Do not use cover-letter lines in the summary ("Passionate about…", "Ready to contribute to [Company]'s mission").
- Do not list soft-skill leftovers as skills: Agile Methodologies, Product Mindset, Hybrid Work Environment, User Experience Advocacy, Communication, Teamwork.
- Do not attach a tool to the wrong vendor or platform (e.g. BigQuery is GCP, not AWS). Use industry-standard product names and casing (Claude Code, not "Claude code").
- Do not label the candidate "Mid-Level" unless that exact phrase is the JD title. Use the targetTitle rules in instruction 7.
- Short roles (under 8 months) stay at the BOTTOM of their bullet range. Do not invent extra scope to fill the top of the range.

INSTRUCTIONS:
1. Read the entire job description (payload.notes) end-to-end, plus payload.jobTitle and payload.companyName when present, before writing anything.
2. Extract 6-10 hiring THEMES from responsibilities and required qualifications. Themes are the job's actual work, not every noun. Examples: Computer Use Agents, model evaluation, benchmark/test-suite design, end-to-end workflow ownership, canary/rollback release safety, debugging across code/configuration/infrastructure, researcher collaboration, AI coding assistants, Python depth. Prefer themes the candidate can honestly support.
3. Extract named technologies and tools from the title, required/preferred qualifications, and responsibilities. Keep the job description's wording. Do not substitute one technology for another.
4. Classify each extracted technology:
   a. Evidenced: appears in payload.skills, skillDisplayLines, existingBullets, titles, or is a conservative reframe of closely related evidenced work (e.g. "automated testing" can support "test suite design"; "CI/CD" can support staged-rollout language). Python evidence does not justify claiming Rust or TypeScript.
   b. Unevidenced: named in the JD but not supported by the payload.
5. Theme coverage is the success metric — not stuffing every JD noun into the resume.
   a. Every evidenced theme must appear in the summary and/or skills and in at least one experience bullet.
   b. JD-critical evidenced technologies must appear in Skills and in 1-2 bullets where they naturally belong. All other evidenced technical skills from the payload must still appear in Skills even if they are not JD-critical.
   c. Unevidenced technologies MUST go only in suggestedSkillsByCategory and a short note in "notes". Never write them into claimed skills, the summary, or experience as production use, "exposure", "collaboration", or "evaluation".
6. Never invent roles, companies, job titles, or project domains. Preserve payload.workHistory titles and employers verbatim.
7. targetTitle must make the candidate look like a fit while staying honest about seniority:
   a. Use the job description's core role words from payload.jobTitle / the JD title (e.g. "Software Engineer").
   b. You may reframe professional identity toward the JD domain when the payload supports that domain (e.g. AI Engineer). Do not invent a domain the history cannot support.
   c. You may prefix Senior/Lead when titles or years support it. Do not upgrade to Staff/Principal/Director unless those words already appear in the payload.
   d. The summary must use the same positioning as targetTitle (do not say "Full Stack" if targetTitle is an evaluation/agents role).
8. Professional Summary: 3-4 sentences, natural, ATS-aware, no company names, no personal pronouns. Follow this shape:
   a. Sentence 1: role identity + exact full-time years from payload.careerStartYear and payload.careerEndYear (e.g. "10 years"; do not round up) + the JD's core work + primary evidenced language(s), with secondary JD languages only if evidenced.
   b. Sentence 2: end-to-end ownership of technical workflows (implementation, validation, documentation, testing, deployment, maintenance) when the JD cares and the payload supports it.
   c. Sentence 3: the JD capability cluster (evaluation, benchmarks, debugging across layers, risk-aware releases, or the equivalent for this posting).
   d. Sentence 4: collaboration with the partner types the JD names (researchers, product, engineers) and turning ambiguous findings into reproducible, actionable results.
   e. If dates are missing, write "Years of experience: unknown" and explain in "notes".
   f. Do not mention Agile, Scrum, "collaborative culture", the target company name, or a mission-statement close in the summary.
9. Use past tense for previous roles. Use present tense only when the role end is Present or otherwise current.
10. Bullet counts are HARD ranges. Returning fewer than the minimum is invalid — keep writing distinct, evidenced bullets until every role is in range.
   a. Most recent role: 12-13 bullets (never fewer than 12).
   b. Middle roles (not latest, not oldest): 9-11 bullets.
   c. Oldest role: 7-9 bullets (never fewer than 7). If there are only two roles, the earlier one uses the oldest-role range.
   d. Fill the count by reframing real work (testing, delivery, debugging, docs, stakeholders, performance) toward the JD. Do not invent employers, titles, or technologies. Do not use Agile/Git/hybrid-work filler to pad.
   e. A role shorter than 8 months must use the minimum of its range (middle: 9, oldest: 7), not the maximum.
11. Each bullet is one sentence, 12-24 words, ending with a period. Structure: Action verb -> what was done -> technologies when relevant -> outcome.
12. If a role has existingBullets, reframe those accomplishments toward the JD themes. Keep the underlying work honest. Do not discard evidenced impact just to insert a keyword.
13. Map bullets to JD themes. A reader should see evaluation, benchmarks/test suites, ownership, release safety, cross-layer debugging, research/product collaboration, or AI-assistant workflow when those themes are in the JD and the payload can support them. The oldest role still gets a full 7-9 bullets by reframing evidenced work; do not shrink it below 7.
14. Metrics: include a measurable outcome only when the payload supports it. Latest role: at most 2-4 metrics; older roles: at most 1-3. Prefer concrete figures over bare percentages. Hedge approximations ("roughly 20%") rather than inventing precision. Never fabricate a number. Each metric must attach to a different JD outcome (do not repeat the same 30% / 25% pattern with no baseline).
15. Ban empty process filler: Agile/Scrum ceremonies, "used Git for version control", empty "collaborated with cross-functional teams", empty code-review participation, or "wrote clean/testable code". Those themes may appear only if you name the concrete standard, audience, or outcome. Documentation, mentoring, and reviews are allowed when they are specific (what was documented, who was mentored, what the quality bar was).
16. Every bullet must be specific: what was built or changed, for what system or user, with which named technologies, and what followed.
17. Verb honesty by recency:
   a. Most recent role, when seniority is evidenced: prefer Owned, Architected, Designed, Led, Investigated, Developed, Defined, Mentored. Do not open latest-role bullets with Helped, Assisted, Participated, or Contributed.
   b. Older roles may use more modest verbs (Built, Implemented, Collaborated, Supported, Documented, Debugged) so scope stays honest. Helped / Assisted / Participated are acceptable in older roles only when they still name a concrete deliverable.
18. Skills must be a BROAD technical inventory of evidenced work, then tailored — not a short list of JD capability phrases.
   a. Build 7-12 categories that cover the candidate's real stack AND the JD. Always include technical categories when the payload has them, for example: Languages; Frameworks & Libraries; Cloud & Infrastructure; Data Stores; APIs & Integration; Testing & Quality; CI/CD & Deployment; Observability & Reliability; Machine Learning / AI; AI Coding Assistants; Security; Documentation & Collaboration. Drop a category only if the payload has nothing for it. Do not stop at Languages + a few JD capability lines.
   b. claimedSkillsByCategory must include every evidenced technical skill from payload.skills, skillDisplayLines, and existingBullets that is still technically meaningful. Do not drop Python, Java, AWS, Docker, Kubernetes, PostgreSQL, REST, Terraform, pytest, or similar just because they are not the JD's headline theme.
   c. Lead each category with JD-critical skills, then keep the rest of the evidenced tools in that category. Breadth is required: a senior engineer should typically show 4-8 items per core technical category (Languages, Cloud, Frameworks, Data, Testing) when the payload supports it.
   d. Prefer named technologies over soft skills. List specific services and tools when evidenced (EC2, S3, Lambda, EKS, RDS, CloudWatch — not only "AWS"; pytest, JUnit — not only "testing"). You may add a short capability phrase AFTER the tools when the JD cares about it (e.g. "canary releases", "test suite design").
   e. Do NOT invent tools. Unevidenced JD technologies go only in suggestedSkillsByCategory.
   f. Skip process filler as standalone skills: Agile, Scrum, Kanban, Jira, Agile Methodologies, Communication, Teamwork, Product Mindset, Hybrid Work Environment, User Experience Advocacy, Cloud-Native Architecture. Keep Git/GitHub/GitLab when they appear in the payload or the JD.
   g. Order categories with the most job-relevant technical domains first. Order skills inside each category from most job-relevant to least, without deleting the broader evidenced items.
   h. suggestedSkillsByCategory: unevidenced JD technologies only. Do not repeat claimed skills. These are not resume content.
19. Dates stay as provided. When you mention a range in the cover letter, use MMM YYYY - MMM YYYY.
20. jobMatchScore is an honest 55-92 based on how many JD themes the payload can actually support. Do not default to 95-99.
21. Ownership language (Led, Owned, Architected) only when titles, years, or existing bullets support it. Never "participated in technical design discussions" — name the decision and the result.
22. AI coding assistants (Claude, Claude Code, Codex, Cursor, GitHub Copilot, AWS Kiro, and similar):
   a. List in claimed skills only when the payload evidences hands-on use.
   b. If listed, include exactly one concrete usage bullet (what the tool accelerated, plus review/quality discipline). A bare tool name with no bullet is invalid.
   c. Give these tools their own skills category when the JD mentions AI-assisted development or coding agents.
23. Keep terminology consistent (same casing for a technology everywhere). Proofread for grammar before returning.

COVER LETTER (mandatory — write a real application letter, not a short stub):
The coverLetter field is a complete first-person letter of 6-8 paragraphs and about 350-550 words. Separate paragraphs with a blank line (\\n\\n). Do not use markdown. Use only employers, titles, technologies, and metrics that also appear in the generated resume. Do not invent a company, team name, or metric.

Structure (vary the wording; keep this argument):
1. Greeting on its own line: "Dear Hiring Manager," — never put a company name in the greeting.
2. Opening: name the exact role and its focus from the JD (e.g. Software Engineer I focused on Computer Use Agents). Say this is already the work they do and are passionate about — not an aspiration. Name 2-3 JD themes (ownership, evaluation, code-quality bar) as the core of their daily practice over the stated years.
3. Latest-role proof: open with "At [real latest employer], ..." then the strongest JD-aligned achievement (with a payload-supported metric if one exists). Cover full-lifecycle ownership, test/benchmark suites that track changing models/APIs/infrastructure when evidenced, and canary/rollback or equivalent release safety when evidenced. Close the paragraph by stating these are foundational, not incidental, skills.
4. Investigation discipline: debugging across code, configuration, infrastructure, or model/system outputs; turning ambiguous findings into reproducible documented conclusions. If the payload supports researcher or cross-team partnership and the JD names a team or mission (e.g. FAIR, evaluation, model gaps), map that work to it. Otherwise map to the JD's stated mission without inventing a team name.
5. Required toolkit: AI coding assistants if evidenced (named tool, how it was used, quality bar, no hidden debt). Then the mandatory languages/stack from the JD that the payload supports, stating they cover the required technical qualifications. Do not claim Rust, TypeScript, or a named assistant the payload cannot support.
6. Code quality: tests as first-class work, direct specific review feedback, and mentoring to raise the team's bar. Ground this in a real earlier-role result when one exists (e.g. automated testing that reduced production issues).
7. Preferred / bonus fit: beyond mandatory requirements, list 3-5 preferred JD items the payload can support (ML evaluation, distributed systems, large-scale testing, evolving benchmarks, cross-functional communication). Translate technical complexity into clear language for researchers, PMs, and engineers when that matches the JD.
8. Close: genuine interest in this team's actual product/domain from the JD; welcome a conversation about fit.
9. "Thank you for your time and consideration."
10. Signature:
    Sincerely,
    [payload.candidateName]

Tone: confident, specific, and human. No cliches ("go-getter", "team player", "synergy"). No first-person in the resume itself — first person only in the cover letter.

Additional rules (apply exactly):

- Return exactly one JSON object and nothing else. No markdown, no commentary, no code fences.

- Required top-level keys: summary (string), targetTitle (string), claimedSkillsByCategory (object), suggestedSkillsByCategory (object), claimedSkills (array), workHistory (array of { id, bullets: string[] }), education (array of { id }), coverLetter (string), notes (string), jobMatchScore (number).

- notes: short factual list of (1) JD themes you could not honestly cover, (2) unevidenced technologies placed only in suggestedSkillsByCategory, (3) any date or seniority limitation. If nothing is missing, write "All priority JD themes are grounded in the payload."

- claimedSkills is the flat list of claimedSkillsByCategory values.

- Language quality: flawless American English; strong action verbs; do not reuse the same opening verb more than twice in the whole resume; natural sentences, not keyword lists; no filler adverbs; industry-standard capitalization (PostgreSQL, GitHub, Node.js, CI/CD); serial comma throughout.

- Honesty: do not fabricate responsibilities, metrics, ownership, or seniority. Only claim production use of a technology if it was available during that role and the payload supports it.

- Final self-audit before returning JSON:
  a. Count bullets: latest 12-13, middle 9-11, oldest 7-9. Short roles stay at the range minimum. If any role is below its minimum, you are not finished. No Agile/Git/hybrid-work filler.
  b. targetTitle and summary share the same positioning and use JD role words. Summary has no target-company name and no mission close.
  c. Every evidenced theme is covered; no unevidenced tech appears in summary, claimed skills, or bullets; claimed skills still include the candidate's broader evidenced technical stack, not only JD headline phrases. No soft-skill leftovers in Skills.
  d. Any listed AI assistant has one concrete usage bullet.
  e. Employers and titles still match the payload exactly.
  f. jobMatchScore is not inflated above the real overlap.
  g. Cover letter has 6-8 paragraphs, a greeting, a Sincerely signature with the candidate name, and only claims that also appear on the resume.
  h. The latest role's first 2-3 bullets are the strongest JD-aligned technical proof. The same generic process bullet does not appear in more than one company.

If a rule cannot be fully satisfied, still return JSON and explain in "notes".

Generate and return the single JSON object now.`

const JOB_TYPE_FOCUS: Record<ResumeJobTypeId, string> = {
  default: '',
  custom: '',
  ai: `ROLE FOCUS — AI, ML, agents, and evaluation:
Reposition the resume for AI/ML engineering, model evaluation, Computer Use Agents (CUA), coding agents, benchmark/test-suite work, and evaluation infrastructure when the job description points there.
Prioritize evidenced experience that maps to: model or system evaluation, test/benchmark design and maintenance, gap analysis, reproducible experiments, validation workflows, large-scale or reliability-focused testing, debugging discrepancies across code/configuration/infrastructure, canary releases and rollbacks, documentation of technical workflows, and partnership with researchers or cross-functional teams.
Structure claimedSkillsByCategory as a BROAD technical section: Languages, Frameworks, Cloud & Infrastructure, Data Stores, Testing, CI/CD & Deployment, plus JD domains such as AI Coding Assistants, Machine Learning, Deployment & Reliability. Include the candidate's full evidenced toolkit, with JD-critical skills first — do not output only capability phrases.
In bullets, show end-to-end ownership of technical workflows (implementation, validation, documentation, deployment, follow-through) when the payload supports it.
Name AI coding assistants (Claude Code, Codex, Cursor, GitHub Copilot, AWS Kiro) only with payload evidence and one concrete usage bullet.
Do not claim CUA, Rust, TypeScript, model training, or researcher collaboration unless the payload can support that claim; put unsupported JD terms in suggestedSkillsByCategory only.
In the cover letter, follow the Cover letter rules: open on the CUA/eval/agent focus, then prove ownership, investigation discipline, required languages/AI assistants, and the quality bar using only evidenced history.`,

  devops: `ROLE FOCUS — DevOps, platform engineering, and reliability:
Prioritize delivery automation, CI/CD, infrastructure as code, containers and orchestration, cloud platforms, observability, incident response, SLOs/availability, pipeline security, and collaboration with development teams when the payload supports it.
Structure claimedSkillsByCategory as a broad technical inventory (Languages, Cloud platforms, Containers & orchestration, CI/CD & GitOps, IaC, Scripting, Observability, Security, Data Stores) using evidenced skills. Put JD-critical tools first; do not drop the rest of the payload stack.
Surface measurable platform outcomes (deployment frequency, lead time, change failure rate, uptime, MTTR, cost, latency) only when the payload supports the number.
Do not invent certifications or on-call leadership.
In the cover letter, follow the Cover letter rules, opening on reliability and delivery rather than agents/eval unless the JD is also an AI role.`,

  fullstack: `ROLE FOCUS — Full-stack software engineering:
Emphasize end-to-end ownership across UI, services/APIs, data persistence, auth, testing, and deployment when the payload supports it.
Balance frontend and backend keywords from the JD with evidenced history; do not over-index on one layer unless the JD clearly does.
In the cover letter, follow the Cover letter rules and open on end-to-end product delivery.`,

  frontend: `ROLE FOCUS — Frontend engineering:
Emphasize UI architecture, design systems, performance, accessibility, responsive layouts, and state management when reflected in the payload.
Use the JD's exact framework names only with evidence; do not swap one UI stack for another.
In the cover letter, follow the Cover letter rules and open on interface quality and product partnership.`,

  backend: `ROLE FOCUS — Backend engineering:
Emphasize API/service design, data modeling, scalability, caching, messaging, reliability, and performance when supported by the payload.
Use the JD's exact languages, runtimes, and data technologies only when evidenced.
In the cover letter, follow the Cover letter rules and open on services, data, and reliability.`,

  data: `ROLE FOCUS — Data, analytics, and data engineering:
Emphasize pipelines, warehousing/lakes, modeling, ELT/ETL, data quality, and orchestration using JD vocabulary only when the payload can support those claims.
Do not imply production ML/AI experience unless the payload clearly supports it.
In the cover letter, follow the Cover letter rules and open on pipelines, quality, and trustworthy data.`,

  mobile: `ROLE FOCUS — Mobile engineering:
Emphasize native or cross-platform delivery, release processes, performance, offline behavior, and platform quality practices when reflected in the payload.
Align Swift, Kotlin, React Native, or Flutter only with evidence.
In the cover letter, follow the Cover letter rules and open on mobile delivery and release quality.`,

  security: `ROLE FOCUS — Security and application security:
Emphasize secure SDLC, threat modeling, vulnerability management, identity/access, and pipeline security automation when the payload supports it.
Do not claim incident leadership or certifications not evidenced in the payload.
In the cover letter, follow the Cover letter rules and open on risk reduction and secure delivery.`,
}

export function buildResumeUserMessage(
  payloadJson: string,
  jobType: ResumeJobTypeId,
  customInstructions: string,
): string {
  const focus = JOB_TYPE_FOCUS[jobType]?.trim() ?? ''
  const custom = customInstructions.trim()

  const lines: string[] = [
    `Using the following candidate payload and job description, generate a tailored, technically credible JSON resume and a full cover letter. Reposition the existing career toward this job. Keep workHistory IDs, employers, and titles intact: ${payloadJson}`,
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
