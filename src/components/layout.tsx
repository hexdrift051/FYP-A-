import React, { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell, Camera, CheckCheck, ChevronDown, ClipboardList, Eye, EyeOff, IdCard, KeyRound, Layers3, LockKeyhole,
  LogIn, LogOut, MapPin, Menu, PanelLeftClose, PanelLeftOpen, Radar, RefreshCcw, Route as RouteIcon, Search,
  ShieldCheck, Sparkles, Trophy, Truck, UserRound, X,
} from 'lucide-react'
import { useApp, ROLE_LABELS, PAGE_ACCESS, ledgerBalance } from '../store/AppStore'
import type { User, UserRole } from '../types/domain'
import { DEMO_ACCOUNTS, DEMO_DATE_LABEL, DEMO_NOW } from '../data/seed'
import { Avatar, Button, cn, DemoDataTag, StatusChip, Toasts, humanize } from './ui'
import { relativeToDemo } from '../utils/format'

export const MODULES = [
  { no: '01', title: 'User Authentication', path: '/auth', icon: KeyRound, blurb: 'Sign in, register and recover access.' },
  { no: '02', title: 'Collection Points', path: '/collection-points', icon: MapPin, blurb: 'Register, inspect and group physical pickup points.' },
  { no: '03', title: 'Area Management', path: '/areas', icon: Layers3, blurb: 'Manage zones, sectors and collection-point groupings.' },
  { no: '04', title: 'Truck Management', path: '/trucks', icon: Truck, blurb: 'Fleet register, capacity, availability and spare status.' },
  { no: '05', title: 'Driver Management', path: '/drivers', icon: IdCard, blurb: 'Driver profiles, truck links, shifts and run history.' },
  { no: '06', title: 'Citizen Reporting', path: '/citizen-reporting', icon: Camera, blurb: 'Resident waste reports with photo, category and map pin.' },
  { no: '07', title: 'Citizen Leaderboard', path: '/leaderboard', icon: Trophy, blurb: 'Ledger-derived verified contribution scores.' },
  { no: '08', title: 'Report Verification', path: '/report-verification', icon: ShieldCheck, blurb: 'Officer review queue, flags, approvals and reversals.' },
  { no: '09', title: 'Collection Monitoring', path: '/collection-monitoring', icon: Radar, blurb: 'Command-centre map, routes, stops and outcomes.' },
  { no: '10', title: 'Task Assignment', path: '/task-assignment', icon: ClipboardList, blurb: 'Create tasks and allocate trucks and drivers.' },
  { no: '11', title: 'Route Optimization', path: '/route-optimization', icon: RouteIcon, blurb: 'Capacity-aware Stop Assistant ending at a landfill.' },
  { no: '12', title: 'AI Prioritization', path: '/ai-prioritization', icon: Sparkles, blurb: 'Explainable simulated priority estimates.' },
] as const

export function moduleForPath(pathname: string) {
  return MODULES.find((m) => m.path === pathname)
}

export function landingFor(user: User) {
  return user.role === 'resident' ? '/citizen-reporting' : '/collection-monitoring'
}

function BrandMark({ small }: { small?: boolean }) {
  return (
    <span className={cn('brand-mark', small && 'brand-mark-sm')} aria-hidden="true">
      <svg viewBox="0 0 40 40" fill="none">
        <path d="M8.5 23.5h17l5-8h-19l-4 6.4" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M25.5 15.5h4.2l3.8 4v4h-3.2" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="14" cy="26.8" r="3.1" fill="#f4c76b" stroke="#0b2420" strokeWidth="1.5" />
        <circle cx="27" cy="26.8" r="3.1" fill="#f4c76b" stroke="#0b2420" strokeWidth="1.5" />
        <path d="M10 9.5c3-3.2 7.4-4.1 11.5-2.6" stroke="#7ee3c4" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </span>
  )
}

function Sidebar({ collapsed, mobileOpen, onToggleCollapse, onCloseMobile }: { collapsed: boolean; mobileOpen: boolean; onToggleCollapse: () => void; onCloseMobile: () => void }) {
  const { currentUser, isPreviewAll, canAccess } = useApp()
  const location = useLocation()
  const visible = MODULES.filter((m) => m.path === '/auth' ? true : isPreviewAll || canAccess(m.path))

  return (
    <>
      {mobileOpen ? <button type="button" className="sidebar-scrim" aria-label="Close navigation" onClick={onCloseMobile} /> : null}
      <aside className={cn('sidebar', mobileOpen && 'is-mobile-open', collapsed && 'is-collapsed')} aria-label="Primary navigation">
        <div className="sidebar-brand">
          <NavLink to={currentUser ? landingFor(currentUser) : '/auth'} className="brand-link" aria-label="SaafShehr home">
            <BrandMark />
            <span className="brand-copy">
              <strong>SaafShehr</strong>
              <small>Smart Waste Collection &amp; Route Planning</small>
            </span>
          </NavLink>
          <button type="button" className="sidebar-close-mobile icon-btn" aria-label="Close navigation" onClick={onCloseMobile}><X size={18} /></button>
        </div>

        <div className="sidebar-context">
          <span className="sidebar-context-dot" />
          <span><strong>Islamabad demo</strong><small>12 approved modules · FYP</small></span>
        </div>

        <nav className="sidebar-nav" aria-label="Project modules">
          <div className="nav-section-label">Approved modules · 01–12</div>
          {visible.map((m) => {
            const Icon = m.icon
            const active = location.pathname === m.path
            const authActive = m.path === '/auth' && active
            return (
              <NavLink key={m.path} to={m.path} className={cn('nav-item', active && 'active', authActive && 'auth-item')} onClick={onCloseMobile} title={collapsed ? `${m.no} ${m.title}` : undefined} aria-current={active ? 'page' : undefined}>
                <span className="nav-number">{m.no}</span>
                <Icon size={17} className="nav-icon" aria-hidden="true" />
                <span className="nav-label">{m.title}</span>
                {active ? <span className="nav-active-dot" aria-hidden="true" /> : null}
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-foot">
          {isPreviewAll ? (
            <div className="sidebar-preview-note"><Eye size={14} aria-hidden="true" /><span><strong>Preview all modules</strong><small>Documentation mode · role limits relaxed</small></span></div>
          ) : (
            <div className="sidebar-foot-card">
              <span className="demo-pulse" aria-hidden="true" />
              <div><strong>Frontend-only demo</strong><small>No backend, database or CDA connection. All records are synthetic.</small></div>
            </div>
          )}
          <button type="button" className="sidebar-collapse" onClick={onToggleCollapse} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            {!collapsed ? <span>Collapse sidebar</span> : null}
          </button>
        </div>
      </aside>
    </>
  )
}

const SWITCH_ACCOUNTS: Array<{ userId: string; role: UserRole }> = [
  { userId: 'u-res-ayesha', role: 'resident' },
  { userId: 'u-driver-imran', role: 'driver' },
  { userId: 'u-supervisor', role: 'supervisor' },
  { userId: 'u-officer', role: 'municipal_officer' },
  { userId: 'u-admin', role: 'admin' },
]

function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, canAccess, isPreviewAll } = useApp()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      window.setTimeout(() => inputRef.current?.focus(), 30)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const q = query.trim().toLowerCase()
  const modules = MODULES.filter((m) => (m.path === '/auth' || isPreviewAll || canAccess(m.path)) && (!q || `${m.no} ${m.title} ${m.blurb}`.toLowerCase().includes(q))).slice(0, 5)
  const points = q ? state.points.filter((p) => `${p.name} ${p.code} ${p.addressOrLandmark}`.toLowerCase().includes(q)).slice(0, 4) : []
  const reports = q ? state.reports.filter((r) => `${r.reference} ${r.description} ${r.addressOrLandmark}`.toLowerCase().includes(q)).slice(0, 4) : []
  const trucks = q ? state.trucks.filter((t) => `${t.vehicleCode} ${t.registrationNumber}`.toLowerCase().includes(q)).slice(0, 3) : []
  const tasks = q ? state.tasks.filter((t) => `${t.taskReference} ${t.taskTitle}`.toLowerCase().includes(q)).slice(0, 3) : []
  const noResults = q && !modules.length && !points.length && !reports.length && !trucks.length && !tasks.length
  const go = (path: string, focusId?: string) => {
    navigate(path, { state: focusId ? { focusId, focusAt: Date.now() } : undefined })
    onClose()
  }

  return (
    <div className="modal-backdrop search-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="search-palette" role="dialog" aria-modal="true" aria-label="Search the workspace">
        <div className="search-palette-input">
          <Search size={19} aria-hidden="true" />
          <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search modules, collection points, reports, trucks, tasks…" aria-label="Search workspace" />
          <kbd>ESC</kbd>
        </div>
        <div className="search-palette-results">
          {modules.length ? (
            <div className="search-group">
              <span className="search-group-label">Modules</span>
              {modules.map((m) => {
                const Icon = m.icon
                return (
                  <button key={m.path} type="button" className="search-result" onClick={() => go(m.path)}>
                    <span className="search-result-icon"><Icon size={17} /></span>
                    <span><strong>{m.no} · {m.title}</strong><small>{m.blurb}</small></span>
                    <span className="search-result-kind">Module</span>
                  </button>
                )
              })}
            </div>
          ) : null}
          {points.length ? (
            <div className="search-group">
              <span className="search-group-label">Collection points</span>
              {points.map((p) => (
                <button key={p.id} type="button" className="search-result" onClick={() => go('/collection-points', p.id)}>
                  <span className="search-result-icon"><MapPin size={17} /></span>
                  <span><strong>{p.name}</strong><small>{p.code} · {p.addressOrLandmark}</small></span>
                  <span className="search-result-kind">Point</span>
                </button>
              ))}
            </div>
          ) : null}
          {reports.length ? (
            <div className="search-group">
              <span className="search-group-label">Citizen reports</span>
              {reports.map((r) => (
                <button key={r.id} type="button" className="search-result" onClick={() => go(r.status === 'verified' || r.status === 'rejected' || r.status === 'needs_manual_review' ? '/report-verification' : '/citizen-reporting', r.id)}>
                  <span className="search-result-icon"><ShieldCheck size={17} /></span>
                  <span><strong>{r.reference} · {humanize(r.reportType)}</strong><small>{r.description.slice(0, 72)}…</small></span>
                  <span className="search-result-kind">{humanize(r.status)}</span>
                </button>
              ))}
            </div>
          ) : null}
          {trucks.length ? (
            <div className="search-group">
              <span className="search-group-label">Trucks</span>
              {trucks.map((t) => (
                <button key={t.id} type="button" className="search-result" onClick={() => go('/trucks', t.id)}>
                  <span className="search-result-icon"><Truck size={17} /></span>
                  <span><strong>{t.vehicleCode} · {humanize(t.vehicleType)}</strong><small>{t.registrationNumber} · {humanize(t.availability)}</small></span>
                  <span className="search-result-kind">Fleet</span>
                </button>
              ))}
            </div>
          ) : null}
          {tasks.length ? (
            <div className="search-group">
              <span className="search-group-label">Tasks</span>
              {tasks.map((t) => (
                <button key={t.id} type="button" className="search-result" onClick={() => go('/task-assignment', t.id)}>
                  <span className="search-result-icon"><ClipboardList size={17} /></span>
                  <span><strong>{t.taskReference} · {t.taskTitle}</strong><small>{humanize(t.taskStatus)}</small></span>
                  <span className="search-result-kind">Task</span>
                </button>
              ))}
            </div>
          ) : null}
          {!q ? <div className="search-hint"><span><kbd>↑</kbd><kbd>↓</kbd> browse visually</span><span><kbd>Enter</kbd> open top module</span><span>Try “F-8”, “skip”, “TASK” or “RPT-2612”</span></div> : null}
          {noResults ? <div className="search-empty"><Search size={22} /><strong>No demo records match “{query}”</strong><span>Search modules, point names or codes, report references, truck codes and task references.</span></div> : null}
        </div>
      </div>
    </div>
  )
}

function Topbar({ collapsed, onMenu, onToggleCollapse }: { collapsed: boolean; onMenu: () => void; onToggleCollapse: () => void }) {
  const { state, currentUser, isPreviewAll, signIn, signOut, updatePolicy, resetDemo, confirm, toast, markNotificationRead, markAllNotificationsRead } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [userMenu, setUserMenu] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) { setUserMenu(false); setNotifOpen(false) }
    }
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true) }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [])

  useEffect(() => { setUserMenu(false); setNotifOpen(false) }, [location.pathname])

  const notifications = useMemo(() => state.notifications.filter((n) => n.userId === currentUser?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [state.notifications, currentUser])
  const unread = notifications.filter((n) => !n.readAt).length
  const currentModule = moduleForPath(location.pathname)
  const score = currentUser?.role === 'resident' ? ledgerBalance(state.ledger, currentUser.id) : null

  const switchRole = (userId: string) => {
    const target = state.users.find((u) => u.id === userId)
    if (!target) return
    signIn(userId)
    setUserMenu(false)
    navigate(landingFor(target))
    toast('info', `Demo role switched to ${ROLE_LABELS[target.role]}`, 'Demonstration role switch only — real privileged roles must be assigned by the authority.')
  }

  const togglePreview = () => {
    const next = !isPreviewAll
    updatePolicy({ previewAllModules: next })
    setUserMenu(false)
    if (!next && currentUser) {
      const access = PAGE_ACCESS[location.pathname]
      if (access && !access.roles.includes(currentUser.role)) navigate(landingFor(currentUser))
    }
    toast(next ? 'success' : 'info', next ? 'Preview all modules enabled' : 'Role-based navigation restored', next ? 'Documentation mode is on. Action buttons still follow demo role permissions.' : 'Only modules available to your demo role are shown.')
  }

  const handleSignOut = () => {
    setUserMenu(false)
    signOut()
    navigate('/auth')
  }

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="icon-btn menu-btn" onClick={onMenu} aria-label="Open navigation"><Menu size={19} /></button>
        <button type="button" className="icon-btn collapse-btn" onClick={onToggleCollapse} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>
        <div className="topbar-page">
          <span className="topbar-page-no">{currentModule?.no ?? '—'}</span>
          <span><strong>{currentModule?.title ?? 'Workspace'}</strong><small>Islamabad municipal waste operations · demo</small></span>
        </div>
      </div>

      <div className="topbar-right" ref={wrapRef}>
        <button type="button" className="topbar-search" onClick={() => setSearchOpen(true)}>
          <Search size={16} aria-hidden="true" /><span>Search demo records…</span><kbd>Ctrl K</kbd>
        </button>
        <label className="topbar-select">
          <span className="sr-only">Filter by zone</span>
          <select value={state.policy.zoneFilter} onChange={(e) => updatePolicy({ zoneFilter: e.target.value })} aria-label="Filter workspace by zone">
            <option value="all">All zones</option>
            {state.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </label>
        <label className="topbar-select shift-select">
          <span className="sr-only">Shift</span>
          <select value={state.policy.shiftLabel} onChange={(e) => updatePolicy({ shiftLabel: e.target.value })} aria-label="Select shift">
            <option value="Morning · 06:00–14:00">Morning · 06:00–14:00</option>
            <option value="Evening · 14:00–22:00">Evening · 14:00–22:00</option>
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </label>
        <span className="topbar-date" title="Demo clock"><span className="topbar-date-dot" />{DEMO_DATE_LABEL.replace(' December ', ' Dec ')}</span>
        <DemoDataTag />

        <div className="topbar-pop-wrap">
          <button type="button" className="icon-btn bell-btn" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={notifOpen} onClick={() => { setNotifOpen((v) => !v); setUserMenu(false) }}>
            <Bell size={18} />
            {unread ? <span className="bell-badge">{unread}</span> : null}
          </button>
          {notifOpen ? (
            <div className="popover notif-popover" role="dialog" aria-label="Notifications">
              <div className="popover-head">
                <div><strong>Notifications</strong><small>{unread} unread for {currentUser?.fullName}</small></div>
                <button type="button" className="text-btn" onClick={() => markAllNotificationsRead()} disabled={!unread}><CheckCheck size={14} /> Mark all read</button>
              </div>
              <div className="notif-list">
                {notifications.length ? notifications.map((n) => (
                  <button key={n.id} type="button" className={cn('notif-item', !n.readAt && 'unread')} onClick={() => markNotificationRead(n.id)}>
                    <span className={cn('notif-dot', `notif-${n.notificationType}`)} aria-hidden="true" />
                    <span className="notif-copy"><strong>{n.title}</strong><span>{n.message}</span><small>{relativeToDemo(n.createdAt, DEMO_NOW)}{!n.readAt ? ' · Unread' : ' · Read'}</small></span>
                  </button>
                )) : (
                  <div className="notif-empty"><Bell size={20} /><span>No notifications for this demo role yet.</span></div>
                )}
              </div>
              <div className="popover-foot">Notifications are stored locally for the demo.</div>
            </div>
          ) : null}
        </div>

        <div className="topbar-pop-wrap">
          <button type="button" className="user-chip" aria-haspopup="menu" aria-expanded={userMenu} onClick={() => { setUserMenu((v) => !v); setNotifOpen(false) }}>
            <Avatar name={currentUser?.fullName ?? 'Demo User'} size="sm" />
            <span className="user-chip-copy">
              <strong>{currentUser?.fullName}</strong>
              <small>{currentUser ? ROLE_LABELS[currentUser.role] : 'Not signed in'}{score !== null ? ` · ${score} pts` : ''}</small>
            </span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          {userMenu ? (
            <div className="popover user-popover" role="menu">
              <div className="user-popover-head">
                <Avatar name={currentUser?.fullName ?? 'Demo User'} size="md" />
                <div><strong>{currentUser?.fullName}</strong><span>{currentUser?.email}</span><StatusChip label={currentUser ? ROLE_LABELS[currentUser.role] : 'Guest'} tone="teal" /></div>
              </div>
              <div className="popover-section-label"><span>Demo role switch</span><em>Not production auth</em></div>
              <div className="role-switch-list">
                {SWITCH_ACCOUNTS.map((account) => {
                  const u = state.users.find((x) => x.id === account.userId)
                  if (!u) return null
                  const active = currentUser?.id === u.id
                  return (
                    <button key={u.id} type="button" role="menuitemradio" aria-checked={active} className={cn('role-switch-item', active && 'active')} onClick={() => switchRole(u.id)}>
                      <Avatar name={u.fullName} size="xs" tone={active ? 'teal' : 'slate'} />
                      <span><strong>{ROLE_LABELS[u.role]}</strong><small>{u.fullName}</small></span>
                      {active ? <span className="role-current">Current</span> : null}
                    </button>
                  )
                })}
              </div>
              <p className="role-disclaimer">Demo only. In a real system, privileged roles are assigned by the authority and cannot be self-selected.</p>
              <div className="popover-divider" />
              <button type="button" role="menuitemcheckbox" aria-checked={isPreviewAll} className="menu-action" onClick={togglePreview}>
                {isPreviewAll ? <EyeOff size={17} /> : <Eye size={17} />}
                <span><strong>{isPreviewAll ? 'Exit preview-all mode' : 'Preview all modules'}</strong><small>Documentation / screenshot mode</small></span>
              </button>
              <button type="button" role="menuitem" className="menu-action" onClick={() => { setUserMenu(false); confirm({ title: 'Reset demo data?', message: 'This restores every sample record, route and saved driver outcome to the seeded state. Your current demo sign-in is kept.', confirmLabel: 'Reset demo data', tone: 'danger', onConfirm: resetDemo }) }}>
                <RefreshCcw size={17} /><span><strong>Reset demo data</strong><small>Restore seeded sample records</small></span>
              </button>
              <button type="button" role="menuitem" className="menu-action" onClick={handleSignOut}>
                <LogOut size={17} /><span><strong>Sign out</strong><small>Saved pickup updates remain on this device</small></span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  )
}

function AccessDenied() {
  const { currentUser, updatePolicy, isPreviewAll } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const access = PAGE_ACCESS[location.pathname]
  const role = currentUser?.role
  return (
    <div className="access-denied">
      <div className="access-icon"><LockKeyhole size={26} /></div>
      <div className="eyebrow">Role-gated module</div>
      <h1>This module is not available to the {role ? ROLE_LABELS[role] : 'current'} demo role.</h1>
      <p>{access ? `“${access.label}” is restricted to ${access.roles.map((r) => ROLE_LABELS[r]).join(', ')}.` : 'Your current role cannot open this page.'} Use the demo role switch in the top-right menu, or enable Preview all modules for documentation screenshots.</p>
      <div className="access-actions">
        <Button variant="primary" onClick={() => currentUser && navigate(landingFor(currentUser))}>Go to my dashboard</Button>
        {!isPreviewAll ? <Button variant="secondary" icon={<Eye size={16} />} onClick={() => updatePolicy({ previewAllModules: true })}>Preview all modules</Button> : null}
      </div>
      <div className="access-note"><ShieldCheck size={15} /> Action buttons still require the appropriate role even in preview mode.</div>
    </div>
  )
}

export function ProtectedShell() {
  const { currentUser, canAccess, confirmElement, toasts, dismissToast } = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('saafshehr-sidebar') === '1' } catch { return false } })
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => { try { localStorage.setItem('saafshehr-sidebar', collapsed ? '1' : '0') } catch { /* ignore */ } }, [collapsed])
  useEffect(() => { setMobileOpen(false) }, [location.pathname])

  if (!currentUser) return <AuthRedirect />
  const allowed = canAccess(location.pathname)

  return (
    <div className={cn('app-shell', collapsed && 'sidebar-collapsed')}>
      <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} onToggleCollapse={() => setCollapsed((v) => !v)} onCloseMobile={() => setMobileOpen(false)} />
      <div className="app-main">
        <Topbar collapsed={collapsed} onMenu={() => { if (window.innerWidth <= 980) setMobileOpen(true); else setCollapsed((v) => !v) }} onToggleCollapse={() => setCollapsed((v) => !v)} />
        <main className="app-content">{allowed ? <Outlet /> : <AccessDenied />}</main>
        <footer className="app-footer">
          <span>SaafShehr · Smart Waste Collection and Route Planning System</span>
          <span>FYP frontend demonstration · SZABIST University, Islamabad · No CDA integration · Demo clock 26 Dec 2026</span>
        </footer>
      </div>
      {confirmElement}
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}

function AuthRedirect() {
  const navigate = useNavigate()
  useEffect(() => { navigate('/auth', { replace: true }) }, [navigate])
  return null
}

export { BrandMark, Search }
