import { seeded } from '@/lib/utils'

export type Point = { date: Date; generations: number; edits: number }

/** Deterministic daily activity for the analytics chart. */
export function activitySeries(days: number): Point[] {
  const rand = seeded(42)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const all: Point[] = []
  for (let i = 89; i >= 0; i--) {
    const date = new Date(today.getTime() - i * 86_400_000)
    const weekday = date.getDay()
    const weekend = weekday === 0 || weekday === 6
    const trend = 4 + (89 - i) * 0.09
    const generations = Math.max(0, Math.round(trend * (weekend ? 0.45 : 1) + rand() * 5 - 1.5))
    const edits = Math.max(0, Math.round(generations * (1.4 + rand() * 0.9)))
    all.push({ date, generations, edits })
  }
  return all.slice(-days)
}
