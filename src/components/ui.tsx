import React, { useEffect } from 'react'
import {
  AlertTriangle, Archive, Check, CheckCircle2, ChevronDown, Circle, CircleDashed, CircleX, Clock3, CloudOff, FileText,
  Flag, Info, LoaderCircle, MapPin, Minus, OctagonX, PauseCircle, PlayCircle, Search, ShieldAlert, Sparkles, Truck,
  UserRound, Wrench, X, XCircle,
} from 'lucide-react'
import type { CitizenReport, ToastMessage } from '../types/domain'
import { DEMO_NOW } from '../data/seed'

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}

export function Avatar({ name, size = 'md', tone = 'teal' }: { name: string; size?: 'xs' | 'sm' | 'md' | 'lg'; tone?: 'teal' | 'slate' | 'amber' | 'dark' }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
  return <span className={cn('avatar', `avatar-${size}`, `avatar-${tone}`)} aria-hidden="true">{initials}</span>
}

/* ---------------------------------- buttons -------------------------------- */

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark' | 'soft'
  size?: 'sm' | 'md' | 'lg' | 'icon'
  icon?: React.ReactNode
  loading?: boolean
}

export function Button({ variant = 'secondary', size = 'md', icon, loading, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button className={cn('btn', `btn-${variant}`, size !== 'md' && `btn-${size}`, className)} disabled={disabled || loading} {...rest}>
      {loading ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  )
}

/* ---------------------------------- layout --------------------------------- */

export function Card({ children, className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('card', className)} {...rest}>{children}</div>
}

export function PageHeader({ eyebrow, title, description, actions, badge }: { eyebrow: string; title: string; description: string; actions?: React.ReactNode; badge?: React.ReactNode }) {
  return (
    <header className="page-header">
      <div className="page-header-copy">
        <div className="eyebrow">{eyebrow}</div>
        <div className="page-title-row">
          <h1>{title}</h1>
          {badge}
        </div>
        <p>{description}</p>
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  )
}

export function SectionTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="section-title">
      <div>
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function KpiCard({ label, value, hint, icon, tone = 'teal', trend }: { label: string; value: React.ReactNode; hint?: string; icon?: React.ReactNode; tone?: 'teal' | 'amber' | 'red' | 'blue' | 'slate' | 'violet'; trend?: string }) {
  return (
    <div className={cn('kpi-card', `kpi-${tone}`)}>
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {icon ? <span className="kpi-icon" aria-hidden="true">{icon}</span> : null}
      </div>
      <div className="kpi-value">{value}</div>
      {hint ? <div className="kpi-hint">{hint}</div> : null}
      {trend ? <div className="kpi-trend">{trend}</div> : null}
    </div>
  )
}

export function EmptyState({ icon, title, message, action }: { icon?: React.ReactNode; title: string; message: string; action?: React.ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">{icon ?? <FileText size={22} />}</div>
      <h3>{title}</h3>
      <p>{message}</p>
      {action}
    </div>
  )
}

export function LoadingState({ label = 'Loading demo records…' }: { label?: string }) {
  return <div className="loading-state"><LoaderCircle size={20} className="spin" aria-hidden="true" /> {label}</div>
}

/* ---------------------------------- chips ---------------------------------- */

export type Tone = 'green' | 'teal' | 'amber' | 'red' | 'blue' | 'slate' | 'violet' | 'cyan' | 'dark'

const STATUS_META: Record<string, { label: string; tone: Tone; icon: React.ReactNode }> = {
  active: { label: 'Active', tone: 'green', icon: <CheckCircle2 size={13} /> },
  inactive: { label: 'Inactive', tone: 'slate', icon: <PauseCircle size={13} /> },
  archived: { label: 'Archived', tone: 'slate', icon: <Archive size={13} /> },
  available: { label: 'Available', tone: 'green', icon: <CheckCircle2 size={13} /> },
  assigned: { label: 'Assigned', tone: 'blue', icon: <Flag size={13} /> },
  maintenance: { label: 'Maintenance', tone: 'amber', icon: <Wrench size={13} /> },
  unavailable: { label: 'Unavailable', tone: 'red', icon: <OctagonX size={13} /> },
  out_of_service: { label: 'Out of service', tone: 'red', icon: <OctagonX size={13} /> },
  idle: { label: 'Idle', tone: 'slate', icon: <Circle size={13} /> },
  off_duty: { label: 'Off duty', tone: 'slate', icon: <CircleDashed size={13} /> },
  on_leave: { label: 'On leave', tone: 'amber', icon: <PauseCircle size={13} /> },
  needs_attention: { label: 'Needs attention', tone: 'amber', icon: <AlertTriangle size={13} /> },
  under_review: { label: 'Under review', tone: 'violet', icon: <Info size={13} /> },
  pending: { label: 'Pending', tone: 'amber', icon: <Clock3 size={13} /> },
  scheduled: { label: 'Scheduled', tone: 'slate', icon: <Clock3 size={13} /> },
  in_progress: { label: 'In progress', tone: 'blue', icon: <PlayCircle size={13} /> },
  completed: { label: 'Completed', tone: 'green', icon: <CheckCircle2 size={13} /> },
  incomplete: { label: 'Incomplete', tone: 'amber', icon: <AlertTriangle size={13} /> },
  missed: { label: 'Missed', tone: 'red', icon: <XCircle size={13} /> },
  partially_completed: { label: 'Partially completed', tone: 'amber', icon: <AlertTriangle size={13} /> },
  cancelled: { label: 'Cancelled', tone: 'slate', icon: <CircleX size={13} /> },
  submitted: { label: 'Awaiting verification', tone: 'amber', icon: <Clock3 size={13} /> },
  verified: { label: 'Verified', tone: 'green', icon: <ShieldCheckIcon /> },
  rejected: { label: 'Rejected', tone: 'red', icon: <XCircle size={13} /> },
  needs_manual_review: { label: 'Manual review', tone: 'violet', icon: <ShieldAlert size={13} /> },
  withdrawn: { label: 'Withdrawn', tone: 'slate', icon: <CircleX size={13} /> },
  approved: { label: 'Approved', tone: 'green', icon: <CheckCircle2 size={13} /> },
  manual_review: { label: 'Manual review', tone: 'violet', icon: <ShieldAlert size={13} /> },
  revoked: { label: 'Approval revoked', tone: 'red', icon: <XCircle size={13} /> },
  high: { label: 'High', tone: 'red', icon: <AlertTriangle size={13} /> },
  medium: { label: 'Medium', tone: 'amber', icon: <Minus size={13} /> },
  low: { label: 'Low', tone: 'green', icon: <Check size={13} /> },
  insufficient_data: { label: 'Insufficient data', tone: 'slate', icon: <CircleDashed size={13} /> },
  pass: { label: 'Capacity OK', tone: 'green', icon: <CheckCircle2 size={13} /> },
  fail: { label: 'Capacity exceeded', tone: 'red', icon: <OctagonX size={13} /> },
  unknown: { label: 'Capacity data missing', tone: 'amber', icon: <AlertTriangle size={13} /> },
  proposed: { label: 'Proposed', tone: 'amber', icon: <Clock3 size={13} /> },
  draft: { label: 'Draft', tone: 'slate', icon: <FileText size={13} /> },
  not_installed: { label: 'Not installed', tone: 'slate', icon: <CircleDashed size={13} /> },
  planned: { label: 'Planned', tone: 'amber', icon: <Clock3 size={13} /> },
  connected: { label: 'Connected', tone: 'blue', icon: <Circle size={13} /> },
  scheduled_shift: { label: 'Scheduled', tone: 'blue', icon: <Clock3 size={13} /> },
  leave: { label: 'Leave', tone: 'amber', icon: <PauseCircle size={13} /> },
  skip: { label: 'Skip', tone: 'teal', icon: <Archive size={13} /> },
  trolley: { label: 'Garbage trolley', tone: 'blue', icon: <Archive size={13} /> },
  wheel_bin: { label: 'Wheel bin', tone: 'violet', icon: <Archive size={13} /> },
  open_dumping: { label: 'Open dumping', tone: 'red', icon: <AlertTriangle size={13} /> },
  green_waste: { label: 'Green waste', tone: 'green', icon: <Sparkles size={13} /> },
  door_to_door: { label: 'Door-to-door', tone: 'blue', icon: <Truck size={13} /> },
  other: { label: 'Other', tone: 'slate', icon: <Circle size={13} /> },
}

function ShieldCheckIcon() {
  return <CheckCircle2 size={13} />
}

export function statusMeta(value: string) {
  return STATUS_META[value] ?? { label: humanize(value), tone: 'slate' as Tone, icon: <Circle size={13} /> }
}

export function StatusChip({ status, label, tone, icon, className }: { status?: string; label?: string; tone?: Tone; icon?: React.ReactNode; className?: string }) {
  const meta = status ? statusMeta(status) : { label: label ?? '', tone: tone ?? 'slate', icon: icon ?? <Circle size={13} /> }
  return (
    <span className={cn('chip', `chip-${tone ?? meta.tone}`, className)}>
      <span className="chip-icon" aria-hidden="true">{icon ?? meta.icon}</span>
      {label ?? meta.label}
    </span>
  )
}

export function humanize(value: string) {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function DemoDataTag({ children = 'Demo data' }: { children?: React.ReactNode }) {
  return <span className="demo-tag"><span className="demo-dot" aria-hidden="true" />{children}</span>
}

export function SimulatedTag({ children }: { children: React.ReactNode }) {
  return <span className="sim-tag"><Sparkles size={12} aria-hidden="true" />{children}</span>
}

/* ---------------------------------- inputs --------------------------------- */

export function Field({ label, htmlFor, hint, error, required, children, className }: { label: string; htmlFor?: string; hint?: string; error?: string; required?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('field', error && 'field-error', className)}>
      <label htmlFor={htmlFor}>{label}{required ? <span className="req" aria-hidden="true"> *</span> : null}</label>
      {children}
      {error ? <div className="field-msg error" role="alert"><AlertTriangle size={13} aria-hidden="true" />{error}</div> : hint ? <div className="field-msg">{hint}</div> : null}
    </div>
  )
}

export function SearchBox({ value, onChange, placeholder, ariaLabel, className }: { value: string; onChange: (v: string) => void; placeholder?: string; ariaLabel: string; className?: string }) {
  return (
    <div className={cn('search-box', className)}>
      <Search size={16} aria-hidden="true" />
      <input type="search" aria-label={ariaLabel} placeholder={placeholder ?? 'Search'} value={value} onChange={(e) => onChange(e.target.value)} />
      {value ? <button type="button" aria-label="Clear search" onClick={() => onChange('')}><X size={14} /></button> : null}
    </div>
  )
}

export function Segmented<T extends string>({ options, value, onChange, ariaLabel, size = 'md' }: { options: Array<{ value: T; label: string; count?: number }>; value: T; onChange: (v: T) => void; ariaLabel: string; size?: 'sm' | 'md' }) {
  return (
    <div className={cn('segmented', size === 'sm' && 'segmented-sm')} role="tablist" aria-label={ariaLabel}>
      {options.map((option) => (
        <button key={option.value} type="button" role="tab" aria-selected={value === option.value} className={value === option.value ? 'active' : ''} onClick={() => onChange(option.value)}>
          {option.label}{typeof option.count === 'number' ? <span className="seg-count">{option.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

/* --------------------------------- overlays -------------------------------- */

export function Modal({ open, onClose, title, description, children, footer, size = 'md', eyebrow }: { open: boolean; onClose: () => void; title: string; description?: string; children: React.ReactNode; footer?: React.ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl'; eyebrow?: string }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={cn('modal', `modal-${size}`)} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-head">
          <div>
            {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
            <h2 id="modal-title">{title}</h2>
            {description ? <p>{description}</p> : null}
          </div>
          <button type="button" className="icon-btn" aria-label="Close dialog" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-actions">{footer}</div> : null}
      </div>
    </div>
  )
}

export function Drawer({ open, onClose, title, eyebrow, children, footer, width = 'md' }: { open: boolean; onClose: () => void; title: string; eyebrow?: string; children: React.ReactNode; footer?: React.ReactNode; width?: 'sm' | 'md' | 'lg' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="drawer-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <aside className={cn('drawer', `drawer-${width}`)} role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <div className="drawer-head">
          <div>
            {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
            <h2 id="drawer-title">{title}</h2>
          </div>
          <button type="button" className="icon-btn" aria-label="Close panel" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer ? <div className="drawer-footer">{footer}</div> : null}
      </aside>
    </div>
  )
}

export function Toasts({ toasts, onDismiss }: { toasts: ToastMessage[]; onDismiss: (id: string) => void }) {
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const Icon = toast.tone === 'success' ? CheckCircle2 : toast.tone === 'danger' ? XCircle : toast.tone === 'warning' ? AlertTriangle : Info
        return (
          <div key={toast.id} className={cn('toast', `toast-${toast.tone}`)} role="status">
            <Icon size={18} aria-hidden="true" />
            <div><strong>{toast.title}</strong>{toast.message ? <p>{toast.message}</p> : null}</div>
            <button type="button" aria-label="Dismiss notification" onClick={() => onDismiss(toast.id)}><X size={15} /></button>
          </div>
        )
      })}
    </div>
  )
}

export function InlineNotice({ tone = 'info', title, children }: { tone?: 'info' | 'warning' | 'danger' | 'success' | 'neutral'; title?: string; children: React.ReactNode }) {
  const Icon = tone === 'warning' ? AlertTriangle : tone === 'danger' ? XCircle : tone === 'success' ? CheckCircle2 : tone === 'neutral' ? Info : Info
  return (
    <div className={cn('notice', `notice-${tone}`)} role={tone === 'danger' || tone === 'warning' ? 'alert' : undefined}>
      <Icon size={17} aria-hidden="true" />
      <div>{title ? <strong>{title}</strong> : null}<div>{children}</div></div>
    </div>
  )
}

export function MapUnavailable({ children }: { children?: React.ReactNode }) {
  return (
    <div className="map-offline">
      <CloudOff size={16} aria-hidden="true" />
      <span>{children ?? 'Map tiles unavailable — schematic demo map with markers and routes remains usable.'}</span>
    </div>
  )
}

export function DataRow({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="data-row"><dt>{label}</dt><dd>{children}</dd></div>
}

export function ProgressBar({ value, tone = 'teal', label }: { value: number; tone?: 'teal' | 'amber' | 'red' | 'blue'; label?: string }) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div className="progress-wrap" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)} aria-label={label ?? 'Progress'}>
      <div className={cn('progress', `progress-${tone}`)}><span style={{ width: `${clamped}%` }} /></div>
    </div>
  )
}

/* ------------------------------- demo photo -------------------------------- */

const TYPE_PALETTE: Record<string, [string, string, string]> = {
  overflow: ['#cfd9d3', '#f0d79a', '#0f5f57'],
  open_dumping: ['#d9d1c3', '#e8b86d', '#7c2d12'],
  missed_collection: ['#cfd8e3', '#a8b9cd', '#1e3a5f'],
  damaged_container: ['#d6d8dc', '#e9c46a', '#334155'],
  blocked_access: ['#d9d6cf', '#c7b299', '#7c2d12'],
  green_waste: ['#cfe0d0', '#7fb685', '#14532d'],
  other: ['#d7dce0', '#cbd5e1', '#334155'],
}

export function DemoPhoto({ report, className, compact }: { report: Pick<CitizenReport, 'reportType' | 'photoLabel' | 'photoDataUrl'>; className?: string; compact?: boolean }) {
  if (report.photoDataUrl) {
    return (
      <div className={cn('demo-photo', className)}>
        <img src={report.photoDataUrl} alt={`Resident photo: ${report.photoLabel}`} />
        <span className="photo-stamp">Resident upload · local preview</span>
      </div>
    )
  }
  const [sky, waste, bin] = TYPE_PALETTE[report.reportType] ?? TYPE_PALETTE.other
  const isDump = report.reportType === 'open_dumping' || report.reportType === 'missed_collection'
  return (
    <div className={cn('demo-photo', className)} role="img" aria-label={`Demo illustration for ${humanize(report.reportType)}: ${report.photoLabel}`}>
      <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id={`sky-${report.reportType}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={sky} /><stop offset="100%" stopColor="#eef1e7" />
          </linearGradient>
          <linearGradient id={`road-${report.reportType}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5b6661" /><stop offset="100%" stopColor="#2d3835" />
          </linearGradient>
        </defs>
        <rect width="800" height="500" fill={`url(#sky-${report.reportType})`} />
        <circle cx="655" cy="92" r="52" fill="#f7e5b5" opacity="0.9" />
        <rect x="0" y="210" width="125" height="170" fill="#9aa9a3" /><rect x="135" y="155" width="150" height="225" fill="#879892" />
        <rect x="300" y="195" width="100" height="185" fill="#a5b2ad" /><rect x="415" y="135" width="170" height="245" fill="#7b8c86" />
        <rect x="600" y="190" width="200" height="190" fill="#93a39d" />
        {Array.from({ length: 7 }).map((_, i) => <rect key={`wa-${i}`} x={152 + (i % 4) * 30} y={182 + Math.floor(i / 4) * 52} width="18" height="26" fill="#d7e0d7" opacity="0.75" />)}
        {Array.from({ length: 8 }).map((_, i) => <rect key={`wb-${i}`} x={435 + (i % 4) * 34} y={165 + Math.floor(i / 4) * 62} width="20" height="30" fill="#d7e0d7" opacity="0.72" />)}
        <rect x="0" y="378" width="800" height="122" fill={`url(#road-${report.reportType})`} />
        <rect x="0" y="374" width="800" height="10" fill="#d7d4c8" />
        <rect x="58" y="432" width="110" height="8" rx="4" fill="#e8d9a8" opacity="0.75" /><rect x="245" y="432" width="110" height="8" rx="4" fill="#e8d9a8" opacity="0.75" /><rect x="432" y="432" width="110" height="8" rx="4" fill="#e8d9a8" opacity="0.75" /><rect x="620" y="432" width="110" height="8" rx="4" fill="#e8d9a8" opacity="0.75" />
        {!isDump ? (
          <g transform="translate(268 180)">
            <path d="M22 96 L30 42 H222 L230 96 Z" fill={bin} />
            <rect x="14" y="32" width="224" height="16" rx="6" fill="#0b2420" />
            <rect x="62" y="88" width="126" height="10" rx="5" fill="#f2e6c2" opacity="0.85" />
            <circle cx="55" cy="108" r="15" fill="#111827" /><circle cx="197" cy="108" r="15" fill="#111827" />
            <circle cx="55" cy="108" r="5" fill="#64748b" /><circle cx="197" cy="108" r="5" fill="#64748b" />
          </g>
        ) : (
          <g>
            <rect x="290" y="296" width="212" height="78" rx="12" fill={bin} />
            <rect x="275" y="284" width="242" height="18" rx="8" fill="#0b2420" />
            <circle cx="320" cy="374" r="15" fill="#111827" /><circle cx="472" cy="374" r="15" fill="#111827" />
          </g>
        )}
        {Array.from({ length: isDump ? 15 : 9 }).map((_, i) => {
          const x = (isDump ? 190 : 300) + ((i * 67) % 360)
          const y = (isDump ? 352 : 260) + ((i * 23) % 36) - (i % 3 === 0 ? 14 : 0)
          return <ellipse key={`bag-${i}`} cx={x} cy={y} rx={18 + (i % 4) * 5} ry={14 + (i % 3) * 5} fill={i % 3 === 0 ? '#4b5563' : waste} stroke="#2f3a36" strokeWidth="2" transform={`rotate(${(i * 37) % 50 - 25} ${x} ${y})`} />
        })}
        {Array.from({ length: 10 }).map((_, i) => <rect key={`lit-${i}`} x={190 + ((i * 53) % 470)} y={392 + ((i * 19) % 82)} width="12" height="7" rx="2" fill="#f1e8d0" opacity="0.75" transform={`rotate(${(i * 29) % 70 - 35} ${190 + ((i * 53) % 470)} ${392 + ((i * 19) % 82)})`} />)}
      </svg>
      {!compact ? <span className="photo-stamp">Demo photo fixture · not a real report image</span> : null}
    </div>
  )
}

export function DemoClockNote() {
  return <span className="clock-note"><Clock3 size={13} aria-hidden="true" /> Demo clock: 26 Dec 2026, 09:30 UTC</span>
}

export { DEMO_NOW }
