export type ResumeStyleId = 'classic' | 'modern' | 'minimal' | 'executive' | 'slate' | 'emerald' | 'rose'

type HexColor = `${string}`

export type ResumeTheme = {
  id: ResumeStyleId
  label: string
  docx: {
    fontFamily: string
    text: HexColor
    mutedText: HexColor
    headingText: HexColor
    divider: HexColor
    accent: HexColor
  }
  pdf: {
    font: 'helvetica' | 'times' | 'courier'
    text: [number, number, number]
    mutedText: [number, number, number]
    headingText: [number, number, number]
    divider: [number, number, number]
    accent: [number, number, number]
  }
}

export const RESUME_THEMES: Record<ResumeStyleId, ResumeTheme> = {
  classic: {
    id: 'classic',
    label: 'Classic (Arial / Navy)',
    docx: {
      fontFamily: 'Arial',
      text: '111111',
      mutedText: '555555',
      headingText: '111111',
      divider: '333333',
      accent: '1f4e79',
    },
    pdf: {
      font: 'helvetica',
      text: [17, 17, 17],
      mutedText: [85, 85, 85],
      headingText: [17, 17, 17],
      divider: [51, 51, 51],
      accent: [31, 78, 121],
    },
  },
  executive: {
    id: 'executive',
    label: 'Executive (Times / Burgundy)',
    docx: {
      fontFamily: 'Times New Roman',
      text: '111111',
      mutedText: '4b5563',
      headingText: '111111',
      divider: '6b7280',
      accent: '7f1d1d',
    },
    pdf: {
      font: 'times',
      text: [17, 17, 17],
      mutedText: [75, 85, 99],
      headingText: [17, 17, 17],
      divider: [107, 114, 128],
      accent: [127, 29, 29],
    },
  },
  modern: {
    id: 'modern',
    label: 'Modern (Inter / Indigo)',
    docx: {
      // Inter may not be installed; DOCX will fallback gracefully in Word.
      fontFamily: 'Inter',
      text: '0f172a',
      mutedText: '475569',
      headingText: '0f172a',
      divider: '334155',
      accent: '4f46e5',
    },
    pdf: {
      // jsPDF standard fonts only; use helvetica but modern colors.
      font: 'helvetica',
      text: [15, 23, 42],
      mutedText: [71, 85, 105],
      headingText: [15, 23, 42],
      divider: [51, 65, 85],
      accent: [79, 70, 229],
    },
  },
  slate: {
    id: 'slate',
    label: 'Slate (Inter / Steel)',
    docx: {
      fontFamily: 'Inter',
      text: '0b1220',
      mutedText: '475569',
      headingText: '0b1220',
      divider: '334155',
      accent: '0f766e',
    },
    pdf: {
      font: 'helvetica',
      text: [11, 18, 32],
      mutedText: [71, 85, 105],
      headingText: [11, 18, 32],
      divider: [51, 65, 85],
      accent: [15, 118, 110],
    },
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald (Calibri / Green)',
    docx: {
      fontFamily: 'Calibri',
      text: '0f172a',
      mutedText: '475569',
      headingText: '0f172a',
      divider: '334155',
      accent: '047857',
    },
    pdf: {
      font: 'helvetica',
      text: [15, 23, 42],
      mutedText: [71, 85, 105],
      headingText: [15, 23, 42],
      divider: [51, 65, 85],
      accent: [4, 120, 87],
    },
  },
  minimal: {
    id: 'minimal',
    label: 'Minimal (Calibri / Gray)',
    docx: {
      fontFamily: 'Calibri',
      text: '111111',
      mutedText: '666666',
      headingText: '111111',
      divider: '999999',
      accent: '111111',
    },
    pdf: {
      font: 'helvetica',
      text: [17, 17, 17],
      mutedText: [102, 102, 102],
      headingText: [17, 17, 17],
      divider: [153, 153, 153],
      accent: [17, 17, 17],
    },
  },
  rose: {
    id: 'rose',
    label: 'Rose (Inter / Rose)',
    docx: {
      fontFamily: 'Inter',
      text: '0f172a',
      mutedText: '475569',
      headingText: '0f172a',
      divider: '334155',
      accent: 'be123c',
    },
    pdf: {
      font: 'helvetica',
      text: [15, 23, 42],
      mutedText: [71, 85, 105],
      headingText: [15, 23, 42],
      divider: [51, 65, 85],
      accent: [190, 18, 60],
    },
  },
}

export const DEFAULT_RESUME_STYLE_ID: ResumeStyleId = 'classic'

export function getResumeTheme(id?: string | null): ResumeTheme {
  const key = (id ?? '').trim() as ResumeStyleId
  return RESUME_THEMES[key] ?? RESUME_THEMES[DEFAULT_RESUME_STYLE_ID]
}

