import { jsPDF } from 'jspdf'

export type ResumePdfWorkEntry = {
  title: string
  dateRange: string
  company: string
  companyMeta: string
  bullets: string[]
}

export type ResumePdfEducationEntry = {
  headline: string
  meta: string
}

export type ResumePdfInput = {
  fullName: string
  titleLine: string
  locationLine: string
  contactLine: string
  summary: string
  displaySkills: string[]
  workHistory: ResumePdfWorkEntry[]
  education: ResumePdfEducationEntry[]
  headerLayout?: 'centered' | 'left' | 'right' | 'split'
  theme?: {
    font?: 'helvetica' | 'times' | 'courier'
    text?: [number, number, number]
    mutedText?: [number, number, number]
    headingText?: [number, number, number]
    divider?: [number, number, number]
    accent?: [number, number, number]
  }
}

const PT = (doc: jsPDF) => ({
  w: doc.internal.pageSize.getWidth(),
  h: doc.internal.pageSize.getHeight(),
})

/**
 * ASCII hyphen rather than U+2022. jsPDF writes standard-font text as raw UTF-8 rather than
 * WinAnsi, so a real bullet glyph extracts as U+FFFD — every bullet line then starts with a
 * garbage character in the text an ATS actually reads. Verified with `pdftotext`.
 */
const BULLET = '- '

/**
 * Leading used between wrapped lines *within* one bullet or skill line, as opposed to the
 * looser `lh()` gap that separates entries. Text extractors infer paragraph boundaries from
 * relative line spacing, so uniform leading made every wrapped line read as its own
 * paragraph and split single sentences in the parsed output. Verified against `pdftotext`:
 * 1.15x still split, 1.1x holds the sentence together.
 */
const WRAP_LH = (size: number) => Math.round(size * 1.1)

/**
 * jsPDF's built-in fonts are WinAnsi-encoded, so characters outside that set extract
 * unreliably. Model output routinely contains curly quotes, en/em dashes and ellipses;
 * folding them to ASCII keeps extracted text byte-identical to what a reader sees.
 */
const asciiFold = (value: string): string =>
  (value ?? '')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/[–—―]/g, '-')
    .replace(/…/g, '...')
    .replace(/[\u00A0\u2007\u2009\u202F]/g, ' ')
    .replace(/[•‣◦⁃]/g, '-')
    .replace(/[\u200B\uFEFF]/g, '')

function ensureY(doc: jsPDF, y: number, need: number, margin: number, foot: number): number {
  const { h } = PT(doc)
  if (y + need > h - foot) {
    doc.addPage()
    return margin
  }
  return y
}

/**
 * One-page–friendly resume PDF (mirrors DOCX section order: summary, skills, experience, education).
 */
export function buildResumePdfBlob(raw: ResumePdfInput): Blob {
  const input: ResumePdfInput = {
    ...raw,
    fullName: asciiFold(raw.fullName),
    titleLine: asciiFold(raw.titleLine),
    locationLine: asciiFold(raw.locationLine),
    contactLine: asciiFold(raw.contactLine),
    summary: asciiFold(raw.summary),
    displaySkills: raw.displaySkills.map(asciiFold),
    workHistory: raw.workHistory.map((job) => ({
      ...job,
      title: asciiFold(job.title),
      dateRange: asciiFold(job.dateRange),
      company: asciiFold(job.company),
      companyMeta: asciiFold(job.companyMeta),
      bullets: job.bullets.map(asciiFold),
    })),
    education: raw.education.map((edu) => ({
      headline: asciiFold(edu.headline),
      meta: asciiFold(edu.meta),
    })),
  }

  const doc = new jsPDF({ unit: 'pt', format: 'letter' })

  // Document properties: several ATS checkers read these, and a PDF with no title is
  // reported as an untitled/unstructured document.
  doc.setProperties({
    title: [input.fullName, input.titleLine].filter(Boolean).join(' - ') || 'Resume',
    author: input.fullName || 'Candidate',
    subject: input.titleLine || 'Resume',
    // Skill lines arrive as "Category: a, b, c" — keep the values, drop the category label.
    keywords: input.displaySkills
      .map((line) => (line.includes(':') ? line.slice(line.indexOf(':') + 1) : line).trim())
      .filter(Boolean)
      .join(', ')
      .slice(0, 900),
    creator: 'Resume Generator',
  })
  doc.setLanguage('en-US')

  const { w } = PT(doc)
  const M = 48
  const foot = 44
  let y = M
  const bodyW = w - M * 2
  const lh = (size: number) => Math.round(size * 1.35)
  const theme = {
    font: input.theme?.font ?? 'helvetica',
    text: input.theme?.text ?? ([17, 17, 17] as [number, number, number]),
    mutedText: input.theme?.mutedText ?? ([85, 85, 85] as [number, number, number]),
    headingText: input.theme?.headingText ?? ([17, 17, 17] as [number, number, number]),
    divider: input.theme?.divider ?? ([51, 51, 51] as [number, number, number]),
    accent: input.theme?.accent ?? ([31, 78, 121] as [number, number, number]),
  }

  const hFont = 11
  const bodyFont = 10.5
  const bodyFontTight = 10
  const dividerPadAfter = 18
  const sectionPadAfter = 10

  const addSectionDivider = (label: string) => {
    y = ensureY(doc, y, 36, M, foot)
    doc.setFont(theme.font, 'bold')
    doc.setFontSize(hFont)
    doc.setTextColor(...theme.headingText)
    doc.text(label, M, y)
    y += 8
    doc.setDrawColor(...theme.divider)
    doc.line(M, y, w - M, y)
    y += dividerPadAfter
  }

  const renderSummary = (x: number, maxW: number) => {
    addSectionDivider('PROFESSIONAL SUMMARY')
    doc.setFont(theme.font, 'normal')
    doc.setFontSize(bodyFont)
    doc.setTextColor(...theme.text)
    if (input.summary.trim()) {
      const summaryLines = doc.splitTextToSize(input.summary.trim(), maxW)
      for (const line of summaryLines) {
        y = ensureY(doc, y, lh(bodyFont), M, foot)
        doc.text(line, x, y)
        y += lh(bodyFont)
      }
    }
    y += sectionPadAfter
  }

  const renderSkills = (x: number, maxW: number) => {
    // An empty list previously still drew the heading and its divider, producing a section
    // that reads as a rendering failure. Emit nothing at all when there is nothing to list.
    if (input.displaySkills.every((line) => !line.trim())) return
    addSectionDivider('TECHNICAL SKILLS')
    doc.setFont(theme.font, 'normal')
    doc.setFontSize(bodyFontTight)
    doc.setTextColor(...theme.text)
    const markerW = doc.getTextWidth(BULLET)
    for (const skillLine of input.displaySkills) {
      const lines = doc.splitTextToSize(skillLine, maxW - 12 - markerW)
      for (let i = 0; i < lines.length; i++) {
        y = ensureY(doc, y, lh(bodyFontTight), M, foot)
        if (i === 0) doc.text(`${BULLET}${lines[0] ?? ''}`, x, y)
        else doc.text(lines[i] ?? '', x + markerW, y)
        // Same intra-entry tightening as experience bullets — see renderExperience.
        y += i === lines.length - 1 ? lh(bodyFontTight) : WRAP_LH(bodyFontTight)
      }
    }
    y += 12
  }

  const renderExperience = (x: number, maxW: number) => {
    addSectionDivider('WORK EXPERIENCE')
    for (const job of input.workHistory) {
      y = ensureY(doc, y, lh(11) * 3, M, foot)
      doc.setFont(theme.font, 'bold')
      doc.setFontSize(bodyFont)
      doc.setTextColor(...theme.text)
      doc.text(job.title, x, y)
      doc.setFont(theme.font, 'normal')
      doc.setFontSize(bodyFontTight)
      doc.setTextColor(...theme.mutedText)
      doc.text(job.dateRange, x + maxW, y, { align: 'right' })
      y += lh(bodyFont)

      doc.setFont(theme.font, 'bold')
      doc.setFontSize(bodyFont)
      doc.setTextColor(...theme.accent)
      doc.text(job.company, x, y)
      if (job.companyMeta) {
        doc.setFont(theme.font, 'normal')
        doc.setFontSize(bodyFontTight)
        doc.setTextColor(...theme.mutedText)
        doc.text(job.companyMeta, x + maxW, y, { align: 'right' })
      }
      y += lh(bodyFont)

      doc.setTextColor(...theme.text)
      doc.setFont(theme.font, 'normal')
      doc.setFontSize(bodyFontTight)
      const markerW = doc.getTextWidth(BULLET)
      for (const bullet of job.bullets) {
        const trimmed = bullet.trim()
        if (!trimmed) continue
        const wrapped = doc.splitTextToSize(trimmed, maxW - 18 - markerW)
        for (let i = 0; i < wrapped.length; i++) {
          y = ensureY(doc, y, lh(bodyFontTight), M, foot)
          doc.setFont(theme.font, 'normal')
          doc.setFontSize(bodyFontTight)
          // The marker is drawn as part of the first line's own string rather than as a
          // separately positioned glyph, and every wrapped line shares one left edge at
          // `x + 6 + markerW`. A changing left edge mid-bullet reads to text extractors as a
          // new paragraph, which split single sentences across blank lines.
          if (i === 0) doc.text(`${BULLET}${wrapped[0] ?? ''}`, x + 6, y)
          else doc.text(wrapped[i] ?? '', x + 6 + markerW, y)
          // Continuation lines sit tighter than the gap between bullets. Extractors infer
          // paragraph breaks from leading, so uniform spacing made every wrapped line read
          // as its own paragraph and split single sentences in the parsed text.
          y += i === wrapped.length - 1 ? lh(bodyFontTight) : WRAP_LH(bodyFontTight)
        }
      }
      y += 8
    }
  }

  const renderEducation = (x: number, maxW: number) => {
    addSectionDivider('EDUCATION')
    for (const edu of input.education) {
      y = ensureY(doc, y, lh(11) * 2, M, foot)
      doc.setFont(theme.font, 'bold')
      doc.setFontSize(bodyFont)
      doc.setTextColor(...theme.text)
      doc.text(edu.headline, x, y)
      y += lh(bodyFont)
      doc.setFont(theme.font, 'normal')
      doc.setFontSize(bodyFontTight)
      doc.setTextColor(...theme.mutedText)
      const metaLines = doc.splitTextToSize(edu.meta, maxW)
      for (const line of metaLines) {
        y = ensureY(doc, y, lh(bodyFontTight), M, foot)
        doc.text(line, x, y)
        y += lh(bodyFontTight)
      }
      y += 6
    }
  }

  // — Header —
  const headerLayout = input.headerLayout ?? 'centered'
  const safeName = input.fullName || 'Candidate'

  if (headerLayout === 'split') {
    // Asymmetric header: name/title flush left, location/contact flush right — but each on
    // its own baseline rather than in a parallel right-hand column. Two text blocks sharing
    // a vertical band is what makes a PDF extract as two columns, which interleaves the
    // contact details into the name and loses them.
    doc.setFont(theme.font, 'bold')
    doc.setFontSize(22)
    doc.setTextColor(...theme.text)
    doc.text(safeName, M, y)
    y += lh(22)

    if (input.titleLine) {
      doc.setFont(theme.font, 'normal')
      doc.setFontSize(11.5)
      doc.setTextColor(...theme.mutedText)
      doc.text(input.titleLine, M, y)
      y += lh(11.5)
    }

    doc.setFont(theme.font, 'normal')
    doc.setFontSize(10.5)
    doc.setTextColor(...theme.mutedText)
    const rightX = w - M
    if (input.locationLine) {
      y = ensureY(doc, y, lh(10.5), M, foot)
      doc.text(input.locationLine, rightX, y, { align: 'right' })
      y += lh(10.5)
    }
    if (input.contactLine) {
      // Kept on one line so an email or phone number is never split across a wrap point.
      y = ensureY(doc, y, lh(10.5), M, foot)
      doc.text(input.contactLine, rightX, y, { align: 'right' })
      y += lh(10.5)
    }
  } else {
    const align: 'center' | 'left' | 'right' =
      headerLayout === 'left' ? 'left' : headerLayout === 'right' ? 'right' : 'center'
    const x = align === 'left' ? M : align === 'right' ? w - M : w / 2

    doc.setFont(theme.font, 'bold')
    doc.setFontSize(22)
    doc.setTextColor(...theme.text)
    doc.text(safeName, x, y, { align })
    y += lh(22)

    if (input.titleLine) {
      doc.setFontSize(12)
      doc.setTextColor(...theme.mutedText)
      doc.text(input.titleLine, x, y, { align })
      y += lh(12)
    }
    if (input.locationLine) {
      doc.setFont(theme.font, 'normal')
      doc.setFontSize(10.5)
      doc.setTextColor(...theme.mutedText)
      doc.text(input.locationLine, x, y, { align })
      y += lh(10.5)
    }
    if (input.contactLine) {
      doc.setFontSize(10)
      const lines = doc.splitTextToSize(input.contactLine, bodyW)
      for (const line of lines) {
        y = ensureY(doc, y, lh(10), M, foot)
        doc.text(line, x, y, { align })
        y += lh(10)
      }
    }
  }

  y += 8
  doc.setDrawColor(0, 0, 0)
  doc.line(M, y, w - M, y)
  y += 22

  // Default single-column order
  renderSummary(M, bodyW)
  renderSkills(M, bodyW)
  renderExperience(M, bodyW)
  renderEducation(M, bodyW)

  return doc.output('blob')
}
