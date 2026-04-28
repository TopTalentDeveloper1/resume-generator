export type PositionedEvent<T> = T & {
  dayKey: string
  top: number
  height: number
  col: number
  colSpan: number
}

/**
 * Layout events for a single day into non-overlapping columns (Google Calendar-like).
 * Width is computed per overlap cluster, not across the whole day.
 */
export function layoutDayEvents<T extends { starts_at: string; ends_at: string }>(
  dayEvents: T[],
  dayStart: Date,
  pxPerMin: number,
): PositionedEvent<T>[] {
  const withTimes = dayEvents
    .map((ev) => {
      const s = new Date(ev.starts_at)
      const e = new Date(ev.ends_at)
      const startMin = (s.getTime() - dayStart.getTime()) / 60000
      const endMin = (e.getTime() - dayStart.getTime()) / 60000
      const top = Math.max(0, startMin) * pxPerMin
      const height = Math.max(16, (Math.max(startMin + 1, endMin) - Math.max(0, startMin)) * pxPerMin)
      return { ev, s, e, top, height }
    })
    .sort((a, b) => a.s.getTime() - b.s.getTime())

  const out: PositionedEvent<T>[] = []

  // Split into overlap clusters (connected components in time).
  const clusters: Array<typeof withTimes> = []
  let current: typeof withTimes = []
  let clusterEnd: Date | null = null
  for (const item of withTimes) {
    if (current.length === 0) {
      current = [item]
      clusterEnd = item.e
      continue
    }
    if (clusterEnd && item.s < clusterEnd) {
      current.push(item)
      if (item.e > clusterEnd) clusterEnd = item.e
    } else {
      clusters.push(current)
      current = [item]
      clusterEnd = item.e
    }
  }
  if (current.length) clusters.push(current)

  for (const cluster of clusters) {
    // Greedy column assignment within the cluster.
    const colsEnd: Date[] = []
    const placed: Array<{ ev: T; top: number; height: number; col: number }> = []
    for (const item of cluster) {
      let col = colsEnd.findIndex((end) => end <= item.s)
      if (col === -1) {
        col = colsEnd.length
        colsEnd.push(item.e)
      } else {
        colsEnd[col] = item.e
      }
      placed.push({ ev: item.ev, top: item.top, height: item.height, col })
    }

    const totalCols = Math.max(1, colsEnd.length)
    for (const p of placed) {
      out.push({
        ...p.ev,
        dayKey: dayStart.toDateString(),
        top: p.top,
        height: p.height,
        col: p.col,
        colSpan: totalCols,
      })
    }
  }

  return out
}

