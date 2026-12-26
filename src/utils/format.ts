import { DEMO_NOW } from '../data/seed'

const UTC = 'UTC'

export function fmtDateTime(iso: string | null | undefined, withYear = false) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: UTC }
  if (withYear) opts.year = 'numeric'
  return date.toLocaleString('en-GB', opts).replace(',', ' ·')
}

export function fmtDate(iso: string | null | undefined, withYear = true) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', ...(withYear ? { year: 'numeric' } : {}), timeZone: UTC })
}

export function fmtTime(iso: string | null | undefined) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: UTC })
}

export function relativeToDemo(iso: string | null | undefined, nowIso = DEMO_NOW) {
  if (!iso) return 'No record'
  const ms = new Date(nowIso).getTime() - new Date(iso).getTime()
  if (ms < 0) return 'Just now'
  const mins = Math.floor(ms / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} hr${hrs === 1 ? '' : 's'} ago`
  const days = Math.floor(hrs / 24)
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`
  const months = Math.floor(days / 30)
  return `${months} month${months === 1 ? '' : 's'} ago`
}

export function daysSince(iso: string | null | undefined, nowIso = DEMO_NOW) {
  if (!iso) return null
  return Math.max(0, (new Date(nowIso).getTime() - new Date(iso).getTime()) / 86_400_000)
}

export function fmtNumber(value: number | null | undefined, digits = 0) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return value.toLocaleString('en-GB', { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}

export function fmtCapacity(value: number | null | undefined, unit: string | null | undefined) {
  if (value === null || value === undefined) return 'Not confirmed'
  const unitLabel = unit === 'm3' ? 'm³' : unit === 'litre' ? 'L' : unit === 'tonne' ? 't' : unit ?? ''
  return `${fmtNumber(value, 2)} ${unitLabel}`.trim()
}

export function fmtLoad(value: number | null | undefined, unit: string | null | undefined) {
  if (value === null || value === undefined) return 'Unknown'
  return fmtCapacity(value, unit)
}

export function titleCase(value: string) {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function toLocalInputValue(iso: string) {
  return iso.slice(0, 16)
}

export function initialOf(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2).map((n) => n[0]?.toUpperCase() ?? '').join('')
}

export function pluralize(count: number, singular: string, plural?: string) {
  return `${count} ${count === 1 ? singular : plural ?? singular + 's'}`
}

export type TableSortDirection = 'asc' | 'desc'

export function sortBy<T>(rows: T[], getter: (row: T) => string | number | null | undefined, direction: TableSortDirection) {
  return [...rows].sort((a, b) => {
    const av = getter(a)
    const bv = getter(b)
    if (av === bv) return 0
    if (av === null || av === undefined) return 1
    if (bv === null || bv === undefined) return -1
    const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv))
    return direction === 'asc' ? cmp : -cmp
  })
}
