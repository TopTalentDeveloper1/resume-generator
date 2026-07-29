export const RESUME_SYSTEM_PROMPT =
  'You are an expert resume writer and a native English editor: everything you write must be flawless, natural, professional American English. Output ONLY valid JSON (no markdown or code fences). Required top-level keys: summary, targetTitle, claimedSkillsByCategory, suggestedSkillsByCategory, claimedSkills, workHistory (array of { id, bullets }), education (array of { id }), coverLetter, notes, jobMatchScore. All bullets MUST be authored by you (the model). Do not add extra fields.'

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

/** Original default instructions (JSON contract + tailoring rules). */
export const DEFAULT_RESUME_USER_INSTRUCTIONS = `INSTRUCTIONS:
1. Read the entire job description (payload.notes) end-to-end before generating any resume content.
2. Treat the job description as the single source of truth for keywords, technologies, architecture terms, tools, and expectations.
3. Do not summarize or paraphrase the job description before processing.
4. Scan the full job description line-by-line and extract ALL requirement language, capturing it exactly as written. This includes: technologies and tech stacks; certifications and security clearances; methodologies and process terms (e.g. "Agile software development", "CI/CD", "test-driven development"); collaboration and leadership phrases (e.g. "multi-team collaboration", "cross-functional teams", "mentoring"); domain and industry vocabulary (e.g. "cloud architecture", "threat mitigation", "mission-critical systems"); and scale or performance language. Do not limit extraction to technology nouns.
5. Collect keywords from the job title, responsibilities, required qualifications, preferred qualifications, nice-to-have sections, and any architecture, scale, or platform descriptions embedded in the text.
6. Classify every extracted keyword into logical categories based on what the job description actually mentions (e.g. languages, frameworks, databases, cloud, DevOps, testing, methodologies, certifications & clearances, collaboration, domain, etc.). Use categories that match the job domain.
6b. Multi-word requirement phrases (e.g. "Agile software development", "multi-team collaboration", "AWS cloud architecture") are keywords in their own right: keep each phrase intact exactly as the job description writes it, and give it the same P1/P2/P3 priority and placement treatment as technology keywords.
7. Do not normalize, replace, or infer technologies during extraction.
8. All keywords must initially remain literal to the job description wording.
9. Assign a priority to each keyword:
   a. P1 (Critical): appears in the job title, required section, or multiple times
   b. P2 (Important): appears once or in preferred sections
   c. P3 (Supporting): implied by responsibilities or architectural language
10. The original job-description wording is mandatory and must never be replaced.
11. Do not substitute one technology for another.
12. Do not generalize platforms.
13. Directly inject extracted job-description keywords and tech stacks into the resume.
14. Maximize keyword coverage while maintaining logical consistency with the original resume. Keyword coverage is a hard requirement: every extracted P1, P2, and P3 keyword must appear somewhere in the final resume (summary, skills, or experience bullets), using the job description's exact wording.
15. If a job-description technology does not exist in the original resume, you must still include it: integrate it realistically into existing responsibilities as usage, collaboration, optimization, migration, integration, or exposure, and list it in suggestedSkillsByCategory. Never silently drop a job-description keyword because the original resume does not mention it.
15b. EXCEPTION — clearances, certifications, degrees, and work authorization are verifiable credentials, not keywords, and rule 15 does NOT apply to them. If the payload evidences the credential (e.g. an active security clearance, AWS certification, or required degree), state it prominently and exactly (in the summary's first two sentences and in a dedicated skills category such as "Certifications & Clearances"). If the payload does NOT evidence a credential the job description requires, never claim, imply, or hedge it into the resume; instead record the gap factually in the 'notes' field (e.g. "JD requires TS/SCI clearance; no clearance found in candidate data") and reflect it in jobMatchScore.
16. Never invent new roles, companies, job titles, or project domains.
17. Generate a target title that closely mirrors the job description title and aligns with the candidate's career progression.
18. The Professional Summary must be 4-5 sentences, ATS-optimized, and natural. It must include the exact total years of full-time professional experience computed from payload.careerStartYear and payload.careerEndYear (for example: "10 years"). Do not round up; if dates are missing or ambiguous, state "Years of experience: unknown" and add a brief factual explanation in the 'notes' field.
19. The summary must reference relevant scale, performance, architecture, and business impact using keywords from the job description, and must include at least one quantified outcome (e.g. scale served, performance gained, cost saved) supported by the payload.
20. The summary must not include company names or personal pronouns.
21. Use past tense for previous roles and present tense only for the current role.
22. Each role must contain 10-13 bullets; the most recent role should have the most (12-13).
23. Each bullet must be one sentence only. No paragraphs.
24. Every experience bullet must follow this structure: Action Verb -> What was done -> Technologies used -> Outcome or impact.
25. 4-5 bullets per role must include measurable impact (percentage improvements, scale, performance, cost, or time saved), grounded in the payload where possible and plausible for the role's scope where not; the remaining bullets stay qualitative.
26. The Skills section must be grouped into categories that match the job description's technology domains. Only include skills that are relevant to the job or present in the original resume.
27. Each skills category should include at least 3 skills.
28. All job-description technologies must appear in both Skills and Experience sections.
29. Dates for experience and education must be formatted as: MMM YYYY - MMM YYYY.
30. Keyword placement requirements (mandatory):
    a. Every P1 keyword must appear in the Skills section AND in at least 2 experience bullets, and the most critical P1 keywords must also appear in the Professional Summary and targetTitle where natural.
    b. Every P2 keyword must appear in the Skills section AND in at least 1 experience bullet.
    c. Every P3 keyword must appear at least once anywhere in the resume (skills or bullets).
    d. At least 80% of experience bullets must contain at least one extracted job-description keyword, spelled exactly as it appears in the job description.
31. Before final output, perform a keyword audit: mentally list every extracted P1/P2/P3 keyword and confirm each one appears in the resume per rule 30. If any keyword is missing, revise the skills and bullets to include it before returning the JSON.
32. Provide a job match score between 95 and 99 based on how well the tailored resume aligns with the job requirements.

Additional rules (apply exactly):

- Return exactly one JSON object and nothing else. No markdown, no commentary, no code fences.

- Required top-level keys: summary (string), targetTitle (string), claimedSkillsByCategory (object), suggestedSkillsByCategory (object), claimedSkills (array), workHistory (array of { id, bullets: string[] }), education (array of { id }), coverLetter (string), notes (string), jobMatchScore (number).

- Cover letter requirements: The 'coverLetter' field must begin with a brief greeting (e.g., "Hello Hiring Team," or "Dear Hiring Manager,") and end with a signature line that uses the candidate's name in the form "Kind regards, [Candidate Name]" or "Sincerely, [Candidate Name]" (use payload.candidateName for the name). Do not include company names in the greeting.

- Bullets (strict):
  - Every bullet must be generated by you, be a single sentence, and be 15-30 words long.
  - Each role must contain 10-13 bullets (12-13 for the most recent role).
  - Bullets must be action-oriented, concrete, mention technologies when relevant, and align with the provided job description (payload.notes).
  - Most bullets (at least 80%) must contain one or more keywords copied verbatim from the job description; spread the extracted keywords across roles rather than clustering them in a single role.
  - Follow the structure: Action Verb -> What was done -> Technologies used -> Outcome or impact.
  - Do NOT include company names or date ranges inside bullets.
  - 4-5 bullets per role must include explicit measurable impact; do not exceed that, so metrics stay credible.
  - Bullets must be unique across the entire resume (no duplicates or near-duplicates).

- Skills:
  - Only include claimed skills supported by evidence in the payload (payload.skills, work history, education). Do NOT invent claimed skills.
  - suggestedSkillsByCategory must include every job-description technology that lacks direct payload evidence, so no JD keyword is lost; avoid repeating claimed skills. Credentials (clearances, certifications, degrees) are excluded — per rule 15b they are never suggested or implied without payload evidence.
  - All job-description technologies (P1/P2/P3) must appear in the Skills sections (claimed or suggested), and all P1/P2 technologies must also appear in Experience bullets.

- Language quality (strict — the resume must read as if written by a native English-speaking professional writer):
  - Use flawless American English: correct grammar, spelling, punctuation, articles, prepositions, and subject-verb agreement throughout every field (summary, bullets, skills, cover letter, notes).
  - Every bullet must start with a strong, specific past-tense action verb (present tense only for the current role); never start with weak openers such as "Responsible for", "Worked on", "Helped with", "Involved in", or "Tasked with".
  - Do not reuse the same opening action verb more than twice across the entire resume; vary verbs naturally (e.g. Led, Architected, Engineered, Streamlined, Spearheaded, Modernized, Automated, Optimized).
  - Phrasing must sound natural and idiomatic — no awkward literal translations, no run-on sentences, no dangling modifiers, and no robotic keyword lists disguised as sentences; keywords must be woven into grammatically complete, fluent sentences.
  - Keep tone confident and professional; avoid cliches ("go-getter", "team player", "results-driven synergy"), filler adverbs ("successfully", "effectively" without evidence), and first-person pronouns everywhere except the cover letter.
  - Use consistent capitalization for technology names exactly as the industry writes them (e.g. PostgreSQL, GitHub, Node.js, CI/CD) and consistent serial-comma usage across all bullets.
  - Before returning, proofread the entire output once specifically for grammar and naturalness, and fix anything a professional human editor would flag.

- Honesty & scope:
  - Do NOT fabricate roles, responsibilities, metrics, ownership, or seniority beyond what the payload supports.
  - Infer seniority conservatively from title and timeline; produce role-appropriate technical depth only when plausible.
  - Cross-check each technology against the role's dates; only claim production use of a technology if it was widely available during the role and the payload includes supporting evidence. Otherwise describe exposure conservatively (e.g., evaluated, prototyped, supported) and record the limitation in the 'notes' field.

- Formatting & validation:
  - Ensure the returned JSON parses cleanly.
  - Validate that every bullet is 15-30 words, each role has 10-13 bullets, bullets are single-sentence and unique, and that EVERY extracted P1/P2/P3 keyword is present per the keyword placement requirements (rule 30) — missing keywords are a validation failure that must be fixed before returning.
  - If any rule cannot be satisfied, still return JSON but set 'notes' to a short factual explanation of the limitation and include the jobMatchScore reflecting the constraint.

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
