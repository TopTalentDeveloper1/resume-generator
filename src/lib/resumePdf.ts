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
export function buildResumePdfBlob(input: ResumePdfInput): Blob {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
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
    addSectionDivider('SUMMARY')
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
    addSectionDivider('TECHNICAL SKILLS')
    doc.setFontSize(bodyFontTight)
    doc.setTextColor(...theme.text)
    for (const skillLine of input.displaySkills) {
      const lines = doc.splitTextToSize(`• ${skillLine}`, maxW - 12)
      for (let i = 0; i < lines.length; i++) {
        y = ensureY(doc, y, lh(bodyFontTight), M, foot)
        doc.text(lines[i] ?? '', x + (i === 0 ? 0 : 12), y)
        y += lh(bodyFontTight)
      }
    }
    y += 12
  }

  const renderExperience = (x: number, maxW: number) => {
    addSectionDivider('EXPERIENCE')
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
      for (const bullet of job.bullets) {
        const trimmed = bullet.trim()
        if (!trimmed) continue
        const wrapped = doc.splitTextToSize(trimmed, maxW - 18)
        for (let i = 0; i < wrapped.length; i++) {
          y = ensureY(doc, y, lh(bodyFontTight), M, foot)
          doc.setFont(theme.font, 'normal')
          doc.setFontSize(bodyFontTight)
          if (i === 0) doc.text('•', x + 6, y)
          doc.text(wrapped[i] ?? '', x + 16, y)
          y += lh(bodyFontTight)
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
    // Left: name + title; Right: location + contact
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
    }

    // Right column starts at top (same first line y - lh(22))
    const yTop = M
    let yR = yTop
    doc.setFont(theme.font, 'normal')
    doc.setFontSize(10.5)
    doc.setTextColor(...theme.mutedText)
    const rightMaxW = Math.max(140, Math.round(bodyW * 0.45))
    const rightX = w - M
    const rightLines: string[] = []
    if (input.locationLine) rightLines.push(...doc.splitTextToSize(input.locationLine, rightMaxW))
    if (input.contactLine) rightLines.push(...doc.splitTextToSize(input.contactLine, rightMaxW))
    for (const line of rightLines) {
      doc.text(line, rightX, yR, { align: 'right' })
      yR += lh(10.5)
    }

    // Ensure y advances past whichever column is taller
    y = Math.max(y, yR)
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
