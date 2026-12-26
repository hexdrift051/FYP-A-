import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  createSeedState, DEMO_NOW, seedState,
} from '../data/seed'
import type {
  AppState, Area, AuditLog, CitizenReport, CollectionPoint, CollectionRecord, CollectionTask, DemoPolicy,
  DriverProfile, DriverShift, PointsLedgerEntry, PriorityAssessment, ReportVerification, RoutePlan, RouteStop,
  Session, TaskAssignment, TaskStop, ToastMessage, Truck, TruckDriverAssignment, User, UserRole, WasteContainer, Zone,
} from '../types/domain'
import { computeAllPriorities } from '../services/priority-demo'

const STATE_KEY = 'saafshehr-demo-state-v1'
const SESSION_KEY = 'saafshehr-demo-session-v1'

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function nowIso() {
  const d = new Date()
  // The demo dataset lives on 26 Dec 2026. Keep new actions on the same demo day
  // so time-based priority calculations remain coherent during a demonstration.
  const demoDay = DEMO_NOW.slice(0, 10)
  return `${demoDay}T${d.toISOString().slice(11)}`
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (!raw) return createSeedState()
    const parsed = JSON.parse(raw) as AppState
    if (!parsed || parsed.version !== seedState.version || !Array.isArray(parsed.users)) return createSeedState()
    return { ...createSeedState(), ...parsed, policy: { ...createSeedState().policy, ...parsed.policy } }
  } catch {
    return createSeedState()
  }
}

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export type RoleActionResult = { ok: true } | { ok: false; error: string }

export interface PointDraft {
  code: string
  name: string
  pointType: CollectionPoint['pointType']
  areaId: string | null
  zoneId: string | null
  addressOrLandmark: string
  latitude: number
  longitude: number
  operationalStatus: CollectionPoint['operationalStatus']
  notes: string
}

export interface ContainerDraft {
  containerType: WasteContainer['containerType']
  capacityValue: number
  capacityUnit: WasteContainer['capacityUnit']
  quantity: number
  sensorStatus: WasteContainer['sensorStatus']
  containerStatus: WasteContainer['containerStatus']
}

export interface TruckDraft {
  vehicleCode: string
  registrationNumber: string
  vehicleType: Truck['vehicleType']
  contractorId: string | null
  capacityValue: number | null
  capacityUnit: Truck['capacityUnit']
  availability: Truck['availability']
  operationalStatus: Truck['operationalStatus']
  isSpare: boolean
  startLocationLabel: string
  latitude: number
  longitude: number
  maintenanceNotes: string
}

export interface DriverDraft {
  fullName: string
  phone: string
  email: string
  employeeCode: string
  licenceReference: string
  affiliation: DriverProfile['affiliation']
  contractorId: string | null
  availability: DriverProfile['availability']
  assignedTruckId: string | null
  homeAreaId: string | null
  notes: string
}

export interface ReportDraft {
  reportType: CitizenReport['reportType']
  description: string
  addressOrLandmark: string
  latitude: number
  longitude: number
  collectionPointId: string | null
  photoLabel: string
  photoDataUrl: string | null
}

export interface TaskDraft {
  taskTitle: string
  zoneId: string | null
  areaId: string | null
  scheduledFor: string
  shiftLabel: string
  priorityLevel: CollectionTask['priorityLevel']
  notes: string
  pointIds: string[]
  reportIds: string[]
  loads: Record<string, number | null>
}

export interface RouteGenerateInput {
  taskId: string
  truckId: string
  driverId: string
  usePriority: boolean
  includeTransferStation: boolean
}

export interface AppContextValue {
  state: AppState
  currentUser: User | null
  session: Session | null
  isPreviewAll: boolean
  can: (permission: Permission) => boolean
  canAccess: (path: string) => boolean
  signIn: (userId: string) => void
  signOut: () => void
  registerResident: (input: { fullName: string; email: string; phone: string }) => User
  updatePolicy: (patch: Partial<DemoPolicy>) => void
  resetDemo: () => void
  toasts: ToastMessage[]
  toast: (tone: ToastMessage['tone'], title: string, message?: string) => void
  dismissToast: (id: string) => void
  confirm: (options: { title: string; message: string; confirmLabel?: string; tone?: 'danger' | 'primary'; onConfirm: () => void }) => void
  confirmElement: React.ReactNode
  // collection points + areas
  savePoint: (draft: PointDraft, containers: ContainerDraft[], id?: string) => RoleActionResult
  archivePoint: (id: string) => RoleActionResult
  saveZone: (draft: Omit<Zone, 'id'>, id?: string) => RoleActionResult
  saveArea: (draft: Omit<Area, 'id'>, id?: string) => RoleActionResult
  assignPoint: (pointId: string, areaId: string | null, zoneId: string | null) => RoleActionResult
  // fleet + people
  saveTruck: (draft: TruckDraft, id?: string) => RoleActionResult
  setTruckAvailability: (id: string, availability: Truck['availability'], operationalStatus?: Truck['operationalStatus']) => RoleActionResult
  saveDriver: (draft: DriverDraft, id?: string) => RoleActionResult
  setDriverAvailability: (id: string, availability: DriverProfile['availability']) => RoleActionResult
  assignDriverTruck: (driverId: string, truckId: string | null) => RoleActionResult
  saveShift: (input: { driverId: string; shiftDate: string; startTime: string; endTime: string; zoneId: string | null; notes: string }, id?: string) => RoleActionResult
  // reports + points
  submitReport: (draft: ReportDraft) => { ok: true; reportId: string } | { ok: false; error: string }
  verifyReport: (reportId: string, decision: 'approved' | 'rejected' | 'manual_review', reason: string) => RoleActionResult
  revokeReport: (reportId: string, reason: string) => RoleActionResult
  // tasks + routes
  createTask: (draft: TaskDraft) => { ok: true; taskId: string } | { ok: false; error: string }
  assignTask: (taskId: string, truckId: string, driverId: string) => RoleActionResult
  generateRoute: (input: RouteGenerateInput) => { ok: true; routeId: string } | { ok: false; error: string }
  reorderRoute: (routeId: string, orderedTaskStopIds: string[]) => RoleActionResult
  confirmRoute: (routeId: string) => RoleActionResult
  dispatchRoute: (routeId: string) => RoleActionResult
  startRoute: (routeId: string) => RoleActionResult
  recordStopOutcome: (stopId: string, outcome: 'completed' | 'incomplete' | 'missed', notes: string, proofLabel: string | null) => RoleActionResult
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
}

export type Permission =
  | 'points.manage' | 'areas.manage' | 'trucks.manage' | 'drivers.manage'
  | 'reports.submit' | 'reports.verify' | 'reports.revoke' | 'points.view'
  | 'tasks.manage' | 'routes.manage' | 'routes.drive' | 'monitor.view' | 'priorities.review'

export const PAGE_ACCESS: Record<string, { label: string; roles: UserRole[] }> = {
  '/collection-points': { label: 'Collection Points', roles: ['admin', 'supervisor', 'municipal_officer'] },
  '/areas': { label: 'Area Management', roles: ['admin', 'supervisor', 'municipal_officer'] },
  '/trucks': { label: 'Truck Management', roles: ['admin', 'supervisor'] },
  '/drivers': { label: 'Driver Management', roles: ['admin', 'supervisor'] },
  '/citizen-reporting': { label: 'Citizen Reporting', roles: ['resident', 'admin'] },
  '/leaderboard': { label: 'Citizen Leaderboard', roles: ['resident', 'supervisor', 'municipal_officer', 'admin'] },
  '/report-verification': { label: 'Report Verification', roles: ['municipal_officer', 'admin'] },
  '/collection-monitoring': { label: 'Collection Monitoring', roles: ['driver', 'supervisor', 'municipal_officer', 'admin'] },
  '/task-assignment': { label: 'Task Assignment', roles: ['supervisor', 'admin'] },
  '/route-optimization': { label: 'Route Optimization', roles: ['supervisor', 'admin', 'driver'] },
  '/ai-prioritization': { label: 'AI Prioritization', roles: ['supervisor', 'admin', 'municipal_officer'] },
}

export const ROLE_LABELS: Record<UserRole, string> = {
  resident: 'Resident', driver: 'Driver', supervisor: 'Supervisor', municipal_officer: 'Municipal Officer', admin: 'Administrator',
}

const PAGE_PERMISSIONS: Record<string, Permission[]> = {
  '/collection-points': ['points.manage'], '/areas': ['areas.manage'], '/trucks': ['trucks.manage'], '/drivers': ['drivers.manage'],
  '/citizen-reporting': ['reports.submit'], '/leaderboard': ['points.view'], '/report-verification': ['reports.verify'],
  '/collection-monitoring': ['monitor.view'], '/task-assignment': ['tasks.manage'], '/route-optimization': ['routes.manage'],
  '/ai-prioritization': ['priorities.review'],
}

const AppContext = createContext<AppContextValue | null>(null)

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const toRad = (v: number) => (v * Math.PI) / 180
  const R = 6371
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

function makeAudit(actor: User | null, entityType: string, entityId: string, action: string, details: string): AuditLog {
  return {
    id: uid('al'), actorUserId: actor?.id ?? null, actorName: actor?.fullName ?? 'System',
    actorRole: actor?.role ?? 'system', entityType, entityId, action, details, createdAt: nowIso(),
  }
}

function ledgerBalance(ledger: PointsLedgerEntry[], residentId: string) {
  return ledger.filter((entry) => entry.residentId === residentId).reduce((sum, entry) => sum + entry.pointsDelta, 0)
}

function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return aStart < bEnd && bStart < aEnd
}

function driverShiftConflict(state: AppState, driverId: string, date: string, start: string, end: string, ignoreShiftId?: string) {
  return state.driverShifts.some((shift) => {
    if (shift.driverId !== driverId || shift.shiftDate !== date || shift.id === ignoreShiftId) return false
    if (!['scheduled', 'active'].includes(shift.shiftStatus)) return false
    return overlaps(start, end, shift.startTime, shift.endTime)
  })
}

function taskActiveConflict(state: AppState, driverId: string, truckId: string, exceptTaskId: string) {
  return state.assignments.some((assignment) => {
    if (!['assigned', 'active'].includes(assignment.assignmentStatus)) return false
    if (assignment.taskId === exceptTaskId) return false
    const task = state.tasks.find((t) => t.id === assignment.taskId)
    if (!task || ['completed', 'cancelled', 'partially_completed'].includes(task.taskStatus)) return false
    return assignment.driverId === driverId || assignment.truckId === truckId
  })
}

function activeAssignmentForTask(state: AppState, taskId: string) {
  return state.assignments.find((a) => a.taskId === taskId && ['assigned', 'active'].includes(a.assignmentStatus))
}

function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(loadState)
  const [session, setSession] = useState<Session | null>(loadSession)
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const [confirmState, setConfirmState] = useState<{ title: string; message: string; confirmLabel?: string; tone?: 'danger' | 'primary'; onConfirm: () => void } | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state))
    } catch {
      // Storage can be full or blocked; the in-memory app remains usable.
    }
  }, [state])

  useEffect(() => {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
      else localStorage.removeItem(SESSION_KEY)
    } catch {
      // Ignore storage failures for the session marker.
    }
  }, [session])

  const currentUser = useMemo(() => state.users.find((u) => u.id === session?.userId) ?? null, [state.users, session])
  const isPreviewAll = state.policy.previewAllModules

  const toast = useCallback((tone: ToastMessage['tone'], title: string, message?: string) => {
    const id = uid('toast')
    setToasts((prev) => [...prev.slice(-3), { id, tone, title, message }])
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 5200)
  }, [])

  const dismissToast = useCallback((id: string) => setToasts((prev) => prev.filter((t) => t.id !== id)), [])

  const confirm = useCallback((options: { title: string; message: string; confirmLabel?: string; tone?: 'danger' | 'primary'; onConfirm: () => void }) => {
    setConfirmState(options)
  }, [])

  const can = useCallback((permission: Permission) => {
    if (isPreviewAll) return true
    const role = currentUser?.role
    if (!role) return false
    switch (permission) {
      case 'points.manage': case 'areas.manage': case 'trucks.manage': case 'drivers.manage': return role === 'admin'
      case 'reports.submit': return role === 'resident' || role === 'admin'
      case 'reports.verify': case 'reports.revoke': return role === 'municipal_officer' || role === 'admin'
      case 'points.view': return ['resident', 'supervisor', 'municipal_officer', 'admin'].includes(role)
      case 'tasks.manage': case 'routes.manage': return role === 'supervisor' || role === 'admin'
      case 'routes.drive': case 'monitor.view': return ['driver', 'supervisor', 'municipal_officer', 'admin'].includes(role)
      case 'priorities.review': return ['supervisor', 'admin', 'municipal_officer'].includes(role)
      default: return false
    }
  }, [currentUser, isPreviewAll])

  const canAccess = useCallback((path: string) => {
    if (!currentUser) return false
    if (isPreviewAll) return path !== '/auth'
    const access = PAGE_ACCESS[path]
    if (!access) return true
    return access.roles.includes(currentUser.role)
  }, [currentUser, isPreviewAll])

  const signIn = useCallback((userId: string) => {
    setSession({ userId, signedInAt: nowIso() })
    setState((prev) => ({ ...prev, policy: { ...prev.policy, previewAllModules: false } }))
  }, [])

  const signOut = useCallback(() => {
    setSession(null)
  }, [])

  const registerResident: AppContextValue['registerResident'] = useCallback((input) => {
    const now = nowIso()
    const user: User = {
      id: uid('u-res'), fullName: input.fullName.trim(), email: input.email.trim().toLowerCase(), phone: input.phone.trim() || null,
      role: 'resident', accountStatus: 'active', latitude: null, longitude: null, createdAt: now, updatedAt: now, isDemo: true,
    }
    setState((prev) => ({
      ...prev,
      users: [...prev.users, user],
      auditLogs: [makeAudit(user, 'user', user.id, 'Registered resident account', 'Demo registration after OTP verification state.'), ...prev.auditLogs],
    }))
    return user
  }, [])

  const updatePolicy: AppContextValue['updatePolicy'] = useCallback((patch) => {
    setState((prev) => ({ ...prev, policy: { ...prev.policy, ...patch } }))
  }, [])

  const resetDemo = useCallback(() => {
    const fresh = createSeedState()
    setState(fresh)
    setToasts([{ id: uid('toast'), tone: 'info', title: 'Demo data reset', message: 'Sample records, routes and driver outcomes were restored.' }])
  }, [])

  /* ---------------------------- collection points --------------------------- */

  const savePoint: AppContextValue['savePoint'] = useCallback((draft, containerDrafts, id) => {
    if (!can('points.manage')) return { ok: false, error: 'Only an administrator can add or edit collection points.' }
    const now = nowIso()
    let resultId = id ?? ''
    setState((prev) => {
      const pointId = id ?? uid('p')
      resultId = pointId
      const existing = prev.points.find((p) => p.id === id)
      const point: CollectionPoint = {
        id: pointId, ...draft, code: draft.code.trim().toUpperCase(), name: draft.name.trim(),
        lastCollectedAt: existing?.lastCollectedAt ?? null, createdAt: existing?.createdAt ?? now, updatedAt: now, isDemo: true,
      }
      const oldContainers = prev.containers.filter((c) => c.pointId !== pointId)
      const newContainers: WasteContainer[] = containerDrafts.map((c, i) => ({ ...c, id: `${pointId}-wc-${i + 1}`, pointId, notes: null }))
      return {
        ...prev,
        points: existing ? prev.points.map((p) => (p.id === id ? point : p)) : [point, ...prev.points],
        containers: [...oldContainers, ...newContainers],
        assessments: computeAllPriorities(
          existing ? prev.points.map((p) => (p.id === id ? point : p)) : [point, ...prev.points],
          prev.reports, prev.collectionRecords, now,
        ),
        auditLogs: [makeAudit(currentUser, 'collection_point', pointId, existing ? 'Updated collection point' : 'Created collection point', `${point.code} — ${point.name}`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  const archivePoint: AppContextValue['archivePoint'] = useCallback((id) => {
    if (!can('points.manage')) return { ok: false, error: 'Only an administrator can archive collection points.' }
    setState((prev) => ({
      ...prev,
      points: prev.points.map((p) => (p.id === id ? { ...p, operationalStatus: 'inactive', updatedAt: nowIso() } : p)),
      auditLogs: [makeAudit(currentUser, 'collection_point', id, 'Archived collection point', 'Marked inactive; history retained.'), ...prev.auditLogs],
    }))
    return { ok: true }
  }, [can, currentUser])

  const saveZone: AppContextValue['saveZone'] = useCallback((draft, id) => {
    if (!can('areas.manage')) return { ok: false, error: 'Only an administrator can manage zones.' }
    setState((prev) => {
      const zone: Zone = { ...draft, id: id ?? uid('z') }
      return {
        ...prev,
        zones: id ? prev.zones.map((z) => (z.id === id ? zone : z)) : [...prev.zones, zone],
        auditLogs: [makeAudit(currentUser, 'zone', zone.id, id ? 'Updated zone' : 'Created zone', `${zone.zoneCode} — ${zone.name}`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  const saveArea: AppContextValue['saveArea'] = useCallback((draft, id) => {
    if (!can('areas.manage')) return { ok: false, error: 'Only an administrator can manage areas.' }
    setState((prev) => {
      const area: Area = { ...draft, id: id ?? uid('a'), name: draft.name.trim() }
      const areasNext = id ? prev.areas.map((a) => (a.id === id ? area : a)) : [...prev.areas, area]
      return {
        ...prev,
        areas: areasNext,
        points: id ? prev.points.map((p) => (p.areaId === id ? { ...p, zoneId: area.zoneId, updatedAt: nowIso() } : p)) : prev.points,
        auditLogs: [makeAudit(currentUser, 'area', area.id, id ? 'Updated area' : 'Created area', `${area.name} → ${area.zoneId ?? 'Unassigned zone'}`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  const assignPoint: AppContextValue['assignPoint'] = useCallback((pointId, areaId, zoneId) => {
    if (!can('areas.manage')) return { ok: false, error: 'Only an administrator can re-group collection points.' }
    setState((prev) => {
      const pointsNext = prev.points.map((p) => (p.id === pointId ? { ...p, areaId, zoneId, updatedAt: nowIso() } : p))
      return {
        ...prev,
        points: pointsNext,
        assessments: computeAllPriorities(pointsNext, prev.reports, prev.collectionRecords, nowIso()),
        auditLogs: [makeAudit(currentUser, 'collection_point', pointId, 'Re-grouped collection point', `Area: ${areaId ?? 'none'}; zone: ${zoneId ?? 'unassigned'}`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  /* ------------------------------- fleet + people --------------------------- */

  const saveTruck: AppContextValue['saveTruck'] = useCallback((draft, id) => {
    if (!can('trucks.manage')) return { ok: false, error: 'Only an administrator can register or edit trucks.' }
    setState((prev) => {
      const now = nowIso()
      const existing = prev.trucks.find((t) => t.id === id)
      const truck: Truck = {
        ...draft, id: id ?? uid('t'), vehicleCode: draft.vehicleCode.trim().toUpperCase(), registrationNumber: draft.registrationNumber.trim().toUpperCase(),
        latitude: draft.latitude, longitude: draft.longitude, currentLatitude: existing?.currentLatitude ?? draft.latitude,
        currentLongitude: existing?.currentLongitude ?? draft.longitude, speedKmh: existing?.speedKmh ?? null, odometerKm: existing?.odometerKm ?? null,
        lastTelemetryAt: existing?.lastTelemetryAt ?? null, assignedDriverId: existing?.assignedDriverId ?? null,
        maintenanceNotes: draft.maintenanceNotes.trim() || null, createdAt: existing?.createdAt ?? now, updatedAt: now,
      }
      return {
        ...prev,
        trucks: existing ? prev.trucks.map((t) => (t.id === id ? truck : t)) : [truck, ...prev.trucks],
        auditLogs: [makeAudit(currentUser, 'truck', truck.id, existing ? 'Updated truck' : 'Registered truck', `${truck.vehicleCode} — ${truck.vehicleType}; capacity ${truck.capacityValue ?? 'not recorded'}`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  const setTruckAvailability: AppContextValue['setTruckAvailability'] = useCallback((id, availability, operationalStatus) => {
    if (!can('trucks.manage')) return { ok: false, error: 'Only an administrator can change truck availability.' }
    setState((prev) => {
      const truck = prev.trucks.find((t) => t.id === id)
      if (!truck) return prev
      const nextOp = operationalStatus ?? (availability === 'maintenance' ? 'maintenance' : availability === 'unavailable' ? 'out_of_service' : truck.operationalStatus === 'maintenance' || truck.operationalStatus === 'out_of_service' ? 'active' : truck.operationalStatus)
      return {
        ...prev,
        trucks: prev.trucks.map((t) => (t.id === id ? { ...t, availability, operationalStatus: nextOp, updatedAt: nowIso() } : t)),
        auditLogs: [makeAudit(currentUser, 'truck', id, 'Changed truck availability', `${truck.vehicleCode} → ${availability} / ${nextOp}`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  const saveDriver: AppContextValue['saveDriver'] = useCallback((draft, id) => {
    if (!can('drivers.manage')) return { ok: false, error: 'Only an administrator can register or edit drivers.' }
    let error = ''
    setState((prev) => {
      const now = nowIso()
      const email = draft.email.trim().toLowerCase()
      const duplicateEmail = prev.users.some((u) => u.email.toLowerCase() === email && prev.drivers.find((d) => d.userId === u.id)?.id !== id)
      if (duplicateEmail) { error = 'That email is already linked to another user.'; return prev }
      if (!draft.fullName.trim() || !draft.phone.trim() || !draft.email.trim() || !draft.employeeCode.trim()) { error = 'Name, phone, email and employee code are required.'; return prev }
      const existing = prev.drivers.find((d) => d.id === id)
      const driverId = id ?? uid('d')
      const userId = existing?.userId ?? uid('u-driver')
      const user: User = {
        id: userId, fullName: draft.fullName.trim(), email, phone: draft.phone.trim(), role: 'driver', accountStatus: 'active',
        latitude: null, longitude: null, createdAt: existing ? prev.users.find((u) => u.id === userId)?.createdAt ?? now : now, updatedAt: now, isDemo: true,
      }
      const driver: DriverProfile = {
        id: driverId, userId, contractorId: draft.affiliation === 'cda' ? null : draft.contractorId, employeeCode: draft.employeeCode.trim(),
        licenceReferenceMasked: draft.licenceReference.trim() || 'Not recorded', affiliation: draft.affiliation, availability: draft.availability,
        employmentStatus: draft.availability === 'inactive' ? 'inactive' : 'active', phone: draft.phone.trim(), assignedTruckId: draft.assignedTruckId,
        homeAreaId: draft.homeAreaId, notes: draft.notes.trim() || null, createdAt: existing?.createdAt ?? now,
      }
      let assignmentsNext = prev.truckDriverAssignments
      let tdasNext = prev.truckDriverAssignments
      if (draft.assignedTruckId !== (existing?.assignedTruckId ?? null)) {
        const changed = draft.assignedTruckId
        assignmentsNext = prev.truckDriverAssignments.map((a) => {
          if (!a.isCurrent) return a
          if (a.driverId === driverId || (changed && a.truckId === changed)) return { ...a, isCurrent: false, assignedUntil: now }
          return a
        })
        tdasNext = changed ? [...assignmentsNext, { id: uid('tda'), truckId: changed, driverId, assignedFrom: now, assignedUntil: null, isCurrent: true, assignedBy: currentUser?.id ?? 'system' }] : assignmentsNext
      }
      const oldDriver = prev.drivers.find((d) => d.id === id)
      const trucksNext = prev.trucks.map((t) => {
        if (oldDriver?.assignedTruckId === t.id && oldDriver.assignedTruckId !== draft.assignedTruckId) return { ...t, assignedDriverId: null, updatedAt: now }
        if (draft.assignedTruckId === t.id) return { ...t, assignedDriverId: driverId, updatedAt: now }
        return t
      })
      return {
        ...prev, users: prev.users.some((u) => u.id === userId) ? prev.users.map((u) => (u.id === userId ? user : u)) : [...prev.users, user],
        drivers: existing ? prev.drivers.map((d) => (d.id === id ? driver : d)) : [driver, ...prev.drivers], trucks: trucksNext,
        truckDriverAssignments: tdasNext, assignments: tdasNext.length ? prev.assignments : assignmentsNext,
        auditLogs: [makeAudit(currentUser, 'driver_profile', driverId, existing ? 'Updated driver profile' : 'Registered driver', `${driver.employeeCode} — ${user.fullName}`), ...prev.auditLogs],
      }
    })
    return error ? { ok: false, error } : { ok: true }
  }, [can, currentUser])

  const setDriverAvailability: AppContextValue['setDriverAvailability'] = useCallback((id, availability) => {
    if (!can('drivers.manage')) return { ok: false, error: 'Only an administrator can change driver availability.' }
    setState((prev) => {
      const driver = prev.drivers.find((d) => d.id === id)
      if (!driver) return prev
      return {
        ...prev,
        drivers: prev.drivers.map((d) => (d.id === id ? { ...d, availability, employmentStatus: availability === 'inactive' ? 'inactive' : d.employmentStatus } : d)),
        auditLogs: [makeAudit(currentUser, 'driver_profile', id, 'Changed driver availability', `${driver.employeeCode} → ${availability}`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  const assignDriverTruck: AppContextValue['assignDriverTruck'] = useCallback((driverId, truckId) => {
    if (!can('drivers.manage') && !can('tasks.manage')) return { ok: false, error: 'You do not have permission to assign trucks.' }
    setState((prev) => {
      const now = nowIso()
      const driver = prev.drivers.find((d) => d.id === driverId)
      if (!driver) return prev
      const released = prev.truckDriverAssignments.map((a) => {
        if (!a.isCurrent) return a
        if (a.driverId === driverId || (truckId && a.truckId === truckId)) return { ...a, isCurrent: false, assignedUntil: now }
        return a
      })
      const nextTdas = truckId ? [...released, { id: uid('tda'), truckId, driverId, assignedFrom: now, assignedUntil: null, isCurrent: true, assignedBy: currentUser?.id ?? 'system' }] : released
      const oldTruckId = driver.assignedTruckId
      return {
        ...prev,
        truckDriverAssignments: nextTdas,
        drivers: prev.drivers.map((d) => (d.id === driverId ? { ...d, assignedTruckId: truckId } : d)),
        trucks: prev.trucks.map((t) => {
          if (oldTruckId === t.id && oldTruckId !== truckId) return { ...t, assignedDriverId: null, updatedAt: now }
          if (truckId === t.id) return { ...t, assignedDriverId: driverId, updatedAt: now }
          return t
        }),
        auditLogs: [makeAudit(currentUser, 'truck_driver_assignment', driverId, truckId ? 'Assigned truck to driver' : 'Removed driver truck link', truckId ? `${driver.employeeCode} ↔ ${prev.trucks.find((t) => t.id === truckId)?.vehicleCode ?? truckId}` : driver.employeeCode), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  const saveShift: AppContextValue['saveShift'] = useCallback((input, id) => {
    if (!can('drivers.manage') && !can('tasks.manage')) return { ok: false, error: 'You do not have permission to roster shifts.' }
    if (!input.shiftDate || !input.startTime || !input.endTime) return { ok: false, error: 'Shift date, start time and end time are required.' }
    if (input.endTime <= input.startTime) return { ok: false, error: 'End time must be after start time.' }
    const hours = (Number(input.endTime.slice(0, 2)) * 60 + Number(input.endTime.slice(3, 5)) - Number(input.startTime.slice(0, 2)) * 60 - Number(input.startTime.slice(3, 5))) / 60
    if (hours > state.policy.shiftLimitHours) return { ok: false, error: `This shift is ${hours.toFixed(1)} hours. The configurable demo policy note is ${state.policy.shiftLimitHours} hours; adjust the roster or policy before saving.` }
    if (driverShiftConflict(state, input.driverId, input.shiftDate, input.startTime, input.endTime, id)) return { ok: false, error: 'This driver already has an overlapping active or scheduled shift on that date.' }
    setState((prev) => {
      const shift: DriverShift = { ...input, id: id ?? uid('s'), plannedHours: hours, shiftStatus: 'scheduled', notes: input.notes.trim() || null }
      return {
        ...prev, driverShifts: id ? prev.driverShifts.map((s) => (s.id === id ? { ...s, ...shift, shiftStatus: s.shiftStatus } : s)) : [...prev.driverShifts, shift],
        auditLogs: [makeAudit(currentUser, 'driver_shift', shift.id, id ? 'Updated driver shift' : 'Scheduled driver shift', `${input.shiftDate} ${input.startTime}–${input.endTime}`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser, state])

  /* ----------------------------- reports + points --------------------------- */

  const submitReport: AppContextValue['submitReport'] = useCallback((draft) => {
    const user = stateRef.current.users.find((u) => u.id === session?.userId)
    if (!user || !(user.role === 'resident' || user.role === 'admin')) return { ok: false, error: 'Sign in as a resident to submit a waste report.' }
    if (!draft.description.trim()) return { ok: false, error: 'Add a short description of what you can see.' }
    if (!draft.addressOrLandmark.trim()) return { ok: false, error: 'Add a landmark or address to help the officer find the spot.' }
    if (!Number.isFinite(draft.latitude) || !Number.isFinite(draft.longitude)) return { ok: false, error: 'Choose a location on the map.' }
    if (!draft.photoLabel) return { ok: false, error: 'Add a photo so the officer can review the issue.' }
    const now = nowIso()
    const id = uid('r')
    setState((prev) => {
      const reference = `RPT-2612-${String(prev.reports.filter((r) => r.reference.startsWith('RPT-2612-')).length + 1).padStart(3, '0')}`
      const report: CitizenReport = {
        id, reference, residentId: user.id, collectionPointId: draft.collectionPointId, reportType: draft.reportType,
        description: draft.description.trim(), photoLabel: draft.photoLabel, photoKind: draft.photoDataUrl ? 'upload' : 'fixture',
        photoDataUrl: draft.photoDataUrl, addressOrLandmark: draft.addressOrLandmark.trim(), latitude: draft.latitude, longitude: draft.longitude,
        status: 'submitted', duplicateFlag: false, imageReuseFlag: false, submittedAt: now, updatedAt: now, isDemo: true,
      }
      return {
        ...prev, reports: [report, ...prev.reports],
        notifications: [{ id: uid('n'), userId: 'u-officer', title: 'New report awaiting verification', message: `${reference} — new reports earn zero points and do not affect priority.`, notificationType: 'report', readAt: null, createdAt: now }, ...prev.notifications],
        auditLogs: [makeAudit(user, 'citizen_report', id, 'Submitted citizen report', `${reference}; Awaiting verification; points delta 0.`), ...prev.auditLogs],
      }
    })
    return { ok: true, reportId: id }
  }, [session])

  const recomputeAssessments = (prev: AppState, reportsNext: CitizenReport[], recordsNext: CollectionRecord[]) =>
    computeAllPriorities(prev.points, reportsNext, recordsNext, nowIso())

  const verifyReport: AppContextValue['verifyReport'] = useCallback((reportId, decision, reason) => {
    if (!can('reports.verify')) return { ok: false, error: 'Only an authorised municipal officer or administrator can review reports.' }
    const trimmed = reason.trim()
    if ((decision === 'rejected' || decision === 'manual_review') && !trimmed) {
      return { ok: false, error: decision === 'rejected' ? 'A rejection reason is required.' : 'Add a note explaining why manual review is needed.' }
    }
    const snapshot = stateRef.current
    const report = snapshot.reports.find((r) => r.id === reportId)
    if (!report) return { ok: false, error: 'Report not found.' }
    if (decision === 'approved' && !['submitted', 'under_review', 'needs_manual_review'].includes(report.status)) {
      return { ok: false, error: report.status === 'verified' ? 'This report is already verified. An award cannot be created twice.' : 'This report is closed and cannot be approved. Submit a fresh report if the issue persists.' }
    }
    if (decision === 'rejected' && !['submitted', 'under_review', 'needs_manual_review'].includes(report.status)) {
      return { ok: false, error: 'This report is already closed. Use Revoke approval for a previously verified report.' }
    }
    setState((prev) => {
      const now = nowIso()
      const target = prev.reports.find((r) => r.id === reportId)
      if (!target) return prev
      const nextStatus = decision === 'approved' ? 'verified' : decision === 'rejected' ? 'rejected' : 'needs_manual_review'
      const reportsNext = prev.reports.map((r) => (r.id === reportId ? { ...r, status: nextStatus as CitizenReport['status'], updatedAt: now } : r))
      const verification: ReportVerification = {
        id: uid('v'), reportId, reviewerUserId: currentUser!.id, decision, reason: trimmed || 'Approved after review of photo, location and description.',
        imageOldOrReusedFlag: target.imageReuseFlag, reviewedAt: now,
      }
      let ledgerNext = prev.ledger
      let awardNote = ''
      if (decision === 'approved') {
        const alreadyAwarded = prev.ledger.some((entry) => entry.reportId === reportId && entry.entryType === 'award')
        if (!alreadyAwarded) {
          ledgerNext = [...prev.ledger, { id: uid('pl'), residentId: target.residentId, reportId, entryType: 'award', pointsDelta: prev.policy.awardPoints, reason: `Verified citizen report (sample award value: ${prev.policy.awardPoints} pts)`, createdAt: now, createdBy: currentUser!.id }]
          awardNote = ` +${prev.policy.awardPoints} sample points awarded once.`
        } else {
          awardNote = ' Existing award retained; no duplicate award created.'
        }
      }
      return {
        ...prev, reports: reportsNext, ledger: ledgerNext, verifications: [...prev.verifications, verification],
        assessments: recomputeAssessments(prev, reportsNext, prev.collectionRecords),
        notifications: [{ id: uid('n'), userId: target.residentId, title: decision === 'approved' ? 'Report verified' : decision === 'rejected' ? 'Report rejected' : 'Report needs manual review', message: `${target.reference}: ${trimmed || (decision === 'approved' ? 'Approved after review.' : 'Decision recorded.')}`, notificationType: 'report', readAt: null, createdAt: now }, ...prev.notifications],
        auditLogs: [makeAudit(currentUser, 'citizen_report', reportId, decision === 'approved' ? 'Approved report' : decision === 'rejected' ? 'Rejected report' : 'Flagged report for manual review', `${target.reference}: ${trimmed || 'Approved'}${awardNote}`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  const revokeReport: AppContextValue['revokeReport'] = useCallback((reportId, reason) => {
    if (!can('reports.revoke')) return { ok: false, error: 'Only an authorised municipal officer or administrator can revoke an approval.' }
    const trimmed = reason.trim()
    if (!trimmed) return { ok: false, error: 'A revocation reason is required.' }
    const snapshot = stateRef.current
    const report = snapshot.reports.find((r) => r.id === reportId)
    if (!report || report.status !== 'verified') return { ok: false, error: 'Only a currently verified report can be revoked.' }
    const priorEntries = snapshot.ledger.filter((entry) => entry.reportId === reportId)
    const reversible = priorEntries.reduce((sum, entry) => sum + entry.pointsDelta, 0)
    if (reversible <= 0) return { ok: false, error: 'No remaining award is available to reverse for this report.' }
    setState((prev) => {
      const now = nowIso()
      const target = prev.reports.find((r) => r.id === reportId)
      if (!target) return prev
      const reportsNext = prev.reports.map((r) => (r.id === reportId ? { ...r, status: 'rejected' as const, updatedAt: now } : r))
      const entries = prev.ledger.filter((entry) => entry.reportId === reportId)
      const reversibleNow = entries.reduce((sum, entry) => sum + entry.pointsDelta, 0)
      if (reversibleNow <= 0) return prev
      const ledgerEntry: PointsLedgerEntry = {
        id: uid('pl'), residentId: target.residentId, reportId, entryType: 'reversal', pointsDelta: -reversibleNow,
        reason: `Reversal of verified report: ${trimmed}`, createdAt: now, createdBy: currentUser!.id,
      }
      const verification: ReportVerification = { id: uid('v'), reportId, reviewerUserId: currentUser!.id, decision: 'revoked', reason: trimmed, imageOldOrReusedFlag: target.imageReuseFlag, reviewedAt: now }
      return {
        ...prev, reports: reportsNext, ledger: [...prev.ledger, ledgerEntry], verifications: [...prev.verifications, verification],
        assessments: recomputeAssessments(prev, reportsNext, prev.collectionRecords),
        notifications: [{ id: uid('n'), userId: target.residentId, title: 'Points reversed after review', message: `${target.reference}: ${trimmed}. The original award entry remains visible in your history.`, notificationType: 'report', readAt: null, createdAt: now }, ...prev.notifications],
        auditLogs: [makeAudit(currentUser, 'points_ledger', reportId, 'Revoked approval and reversed points', `${target.reference}: -${reversibleNow} points. ${trimmed}`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  /* --------------------------------- tasks --------------------------------- */

  const createTask: AppContextValue['createTask'] = useCallback((draft) => {
    if (!can('tasks.manage')) return { ok: false, error: 'Only a supervisor or administrator can create collection tasks.' }
    if (!draft.taskTitle.trim()) return { ok: false, error: 'Task title is required.' }
    if (!draft.scheduledFor) return { ok: false, error: 'Choose a task date and time.' }
    if (!draft.pointIds.length) return { ok: false, error: 'Select at least one collection point.' }
    const stateNow = stateRef.current
    if (draft.reportIds.some((id) => stateNow.reports.find((r) => r.id === id)?.status !== 'verified')) {
      return { ok: false, error: 'Only verified resident reports can be linked to a collection task.' }
    }
    if (draft.pointIds.some((id) => draft.loads[id] !== null && draft.loads[id] !== undefined && !(Number(draft.loads[id]) > 0))) {
      return { ok: false, error: 'Expected load must be a positive number or left unknown.' }
    }
    const id = uid('ct')
    setState((prev) => {
      const now = nowIso()
      const nextNumber = String(1225 + prev.tasks.filter((t) => t.id.startsWith('ct-') && Number(t.taskReference.split('-').pop()) >= 1225).length).padStart(4, '0')
      const newTask: CollectionTask = {
        id, taskReference: `TASK-2026-${nextNumber}`, taskTitle: draft.taskTitle.trim(), createdBy: currentUser!.id, areaId: draft.areaId, zoneId: draft.zoneId,
        scheduledFor: draft.scheduledFor, shiftLabel: draft.shiftLabel, taskStatus: 'pending', priorityLevel: draft.priorityLevel,
        notes: draft.notes.trim() || null, createdAt: now, updatedAt: now,
      }
      const stops: TaskStop[] = draft.pointIds.map((pointId) => ({
        id: uid('ts'), taskId: id, pointId, stopSequence: null, priorityAssessmentId: `pa-${pointId}`, stopStatus: 'pending',
        expectedLoadValue: draft.loads[pointId] ?? null, expectedLoadUnit: (draft.loads[pointId] ?? null) === null ? null : 'm3', delayFlag: false, notes: null,
      }))
      const links = draft.reportIds.map((reportId) => ({ id: uid('trl'), taskId: id, reportId, createdAt: now }))
      return {
        ...prev, tasks: [newTask, ...prev.tasks], taskStops: [...prev.taskStops, ...stops], taskReportLinks: [...prev.taskReportLinks, ...links],
        auditLogs: [makeAudit(currentUser, 'collection_task', id, 'Created collection task', `${newTask.taskReference} — ${newTask.taskTitle}; ${stops.length} stop(s); status pending.`), ...prev.auditLogs],
      }
    })
    return { ok: true, taskId: id }
  }, [can, currentUser])

  const assignTask: AppContextValue['assignTask'] = useCallback((taskId, truckId, driverId) => {
    if (!can('tasks.manage')) return { ok: false, error: 'Only a supervisor or administrator can allocate trucks and drivers.' }
    if (!truckId || !driverId) return { ok: false, error: 'Select both a truck and a driver.' }
    const snapshot = stateRef.current
    const task = snapshot.tasks.find((t) => t.id === taskId)
    if (!task) return { ok: false, error: 'Task not found.' }
    if (task.taskStatus !== 'pending') return { ok: false, error: 'Only a pending task can receive a new allocation.' }
    const truck = snapshot.trucks.find((t) => t.id === truckId)
    const driver = snapshot.drivers.find((d) => d.id === driverId)
    if (!truck || !driver) return { ok: false, error: 'Truck or driver record not found.' }
    if (truck.capacityValue === null) return { ok: false, error: `${truck.vehicleCode} has no confirmed capacity. Record its own payload capacity before allocating it.` }
    if (['maintenance', 'unavailable'].includes(truck.availability)) return { ok: false, error: `${truck.vehicleCode} is not available (${truck.availability}).` }
    if (['off_duty', 'on_leave', 'inactive'].includes(driver.availability) || driver.employmentStatus !== 'active') return { ok: false, error: `${driver.employeeCode} is not available for allocation (${driver.availability}).` }
    if (taskActiveConflict(snapshot, driverId, truckId, taskId)) return { ok: false, error: 'That truck or driver already has another active assignment. Reassign or complete it first.' }
    setState((prev) => {
      const now = nowIso()
      const freshTask = prev.tasks.find((t) => t.id === taskId)
      const freshTruck = prev.trucks.find((t) => t.id === truckId)
      const freshDriver = prev.drivers.find((d) => d.id === driverId)
      if (!freshTask || !freshTruck || !freshDriver || freshTask.taskStatus !== 'pending') return prev
      const currentShift = prev.driverShifts.find((s) => s.driverId === driverId && ['scheduled', 'active'].includes(s.shiftStatus) && s.shiftDate === freshTask.scheduledFor.slice(0, 10))
      const released = prev.truckDriverAssignments.map((a) => (a.isCurrent && (a.driverId === driverId || a.truckId === truckId) ? { ...a, isCurrent: false, assignedUntil: now } : a))
      const tdasNext: TruckDriverAssignment[] = [...released, { id: uid('tda'), truckId, driverId, assignedFrom: now, assignedUntil: null, isCurrent: true, assignedBy: currentUser!.id }]
      const newAssignment: TaskAssignment = { id: uid('as'), taskId, truckId, driverId, assignedBy: currentUser!.id, shiftId: currentShift?.id ?? null, assignmentStatus: 'assigned', assignedAt: now, releasedAt: null }
      const driverUser = prev.users.find((u) => u.id === freshDriver.userId)
      return {
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, taskStatus: 'assigned', updatedAt: now } : t)),
        assignments: [...prev.assignments, newAssignment],
        trucks: prev.trucks.map((t) => (t.id === truckId ? { ...t, availability: 'assigned', operationalStatus: 'active', assignedDriverId: driverId, updatedAt: now } : t.assignedDriverId === driverId ? { ...t, assignedDriverId: null, updatedAt: now } : t)),
        drivers: prev.drivers.map((d) => (d.id === driverId ? { ...d, availability: 'assigned', assignedTruckId: truckId } : d.assignedTruckId === truckId ? { ...d, assignedTruckId: null } : d)),
        truckDriverAssignments: tdasNext,
        notifications: [{ id: uid('n'), userId: driverUser?.id ?? null, title: 'New task assigned', message: `${freshTask.taskReference}: ${freshTask.taskTitle}. Truck ${freshTruck.vehicleCode}.`, notificationType: 'task', readAt: null, createdAt: now }, ...prev.notifications],
        auditLogs: [makeAudit(currentUser, 'task_assignment', newAssignment.id, 'Allocated truck and driver', `${freshTask.taskReference}: ${freshTruck.vehicleCode} + ${freshDriver.employeeCode}; cross-zone allocation allowed.`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  /* --------------------------------- routes -------------------------------- */

  const generateRoute: AppContextValue['generateRoute'] = useCallback((input) => {
    if (!can('routes.manage')) return { ok: false, error: 'Only a supervisor or administrator can prepare routes.' }
    const snapshot = stateRef.current
    const task = snapshot.tasks.find((t) => t.id === input.taskId)
    const truck = snapshot.trucks.find((t) => t.id === input.truckId)
    const driver = snapshot.drivers.find((d) => d.id === input.driverId)
    const destination = snapshot.facilities.find((f) => f.id === 'f-landfill')
    if (!task || !truck || !driver || !destination) return { ok: false, error: 'Select a task, truck, driver and landfill destination.' }
    if (destination.facilityType !== 'landfill') return { ok: false, error: 'The final destination must be a facility typed landfill.' }
    if (['in_progress', 'completed', 'partially_completed', 'cancelled'].includes(task.taskStatus)) return { ok: false, error: 'This task is already in progress or closed; its approved route is locked. Choose a pending task to plan a new route.' }
    const stops = snapshot.taskStops.filter((s) => s.taskId === task.id)
    if (!stops.length) return { ok: false, error: 'This task has no collection stops.' }
    if (stops.some((s) => s.stopStatus !== 'pending')) return { ok: false, error: 'This task already has recorded stop outcomes and cannot be replanned.' }
    if (truck.latitude === null || truck.longitude === null) return { ok: false, error: 'The selected truck has no starting location. Set a start location first.' }
    const existingAsg = activeAssignmentForTask(snapshot, task.id)
    if (!existingAsg) {
      if (['maintenance', 'unavailable'].includes(truck.availability)) return { ok: false, error: `${truck.vehicleCode} is not available (${truck.availability}).` }
      if (['off_duty', 'on_leave', 'inactive'].includes(driver.availability) || driver.employmentStatus !== 'active') return { ok: false, error: `${driver.employeeCode} is not available (${driver.availability}).` }
      if (taskActiveConflict(snapshot, driver.id, truck.id, task.id)) return { ok: false, error: 'That truck or driver already has another active assignment.' }
    }
    const routeId = uid('rp')
    setState((prev) => {
      const now = nowIso()
      const freshTask = prev.tasks.find((t) => t.id === input.taskId)!
      const freshTruck = prev.trucks.find((t) => t.id === input.truckId)!
      const freshDriver = prev.drivers.find((d) => d.id === input.driverId)!
      const freshStops = prev.taskStops.filter((s) => s.taskId === task.id)
      const pointOf = (stop: TaskStop) => prev.points.find((p) => p.id === stop.pointId)!
      const assessmentOf = (stop: TaskStop) => prev.assessments.find((a) => a.pointId === stop.pointId)
      const priorityWeight = (stop: TaskStop) => {
        if (!input.usePriority) return 0
        const a = assessmentOf(stop)
        if (!a || a.priorityLevel === 'insufficient_data') return 1.2
        return a.priorityLevel === 'high' ? -1.6 : a.priorityLevel === 'medium' ? -0.4 : 0.8
      }
      const remaining = [...freshStops]
      const ordered: TaskStop[] = []
      let curLat = freshTruck.latitude!
      let curLng = freshTruck.longitude!
      while (remaining.length) {
        let bestIndex = 0
        let bestCost = Number.POSITIVE_INFINITY
        remaining.forEach((candidate, i) => {
          const p = pointOf(candidate)
          const dist = haversineKm(curLat, curLng, p.latitude ?? curLat, p.longitude ?? curLng)
          const score = assessmentOf(candidate)?.priorityScore ?? 0
          const cost = dist + priorityWeight(candidate) - score * 0.012
          if (cost < bestCost) { bestCost = cost; bestIndex = i }
        })
        const chosen = remaining.splice(bestIndex, 1)[0]
        const p = pointOf(chosen)
        ordered.push(chosen)
        curLat = p.latitude ?? curLat
        curLng = p.longitude ?? curLng
      }
      const transfer = input.includeTransferStation ? prev.facilities.find((f) => f.id === 'f-transfer-i14') : null
      const allM3 = freshStops.every((s) => s.expectedLoadValue !== null && s.expectedLoadUnit === 'm3')
      const capacityKnown = freshTruck.capacityValue !== null && freshTruck.capacityUnit === 'm3'
      const knownLoad = allM3 ? Number(freshStops.reduce((sum, s) => sum + (s.expectedLoadValue ?? 0), 0).toFixed(2)) : null
      const capacityCheck: RoutePlan['capacityCheckStatus'] = !allM3 || !capacityKnown || knownLoad === null
        ? 'unknown' : knownLoad > (freshTruck.capacityValue as number) ? 'fail' : 'pass'
      let dist = 0
      let prevLat = freshTruck.latitude!
      let prevLng = freshTruck.longitude!
      for (const stop of ordered) {
        const p = pointOf(stop)
        dist += haversineKm(prevLat, prevLng, p.latitude!, p.longitude!)
        prevLat = p.latitude!; prevLng = p.longitude!
      }
      if (transfer) {
        dist += haversineKm(prevLat, prevLng, transfer.latitude!, transfer.longitude!)
        prevLat = transfer.latitude!; prevLng = transfer.longitude!
      }
      dist += haversineKm(prevLat, prevLng, destination.latitude!, destination.longitude!)
      const distanceKm = Number((dist * 1.28).toFixed(1))
      const duration = Math.round((distanceKm / 22) * 60 + ordered.length * 4 + (transfer ? 8 : 0))
      const prevVersions = prev.routePlans.filter((r) => r.taskId === task.id)
      const newStops: RouteStop[] = []
      ordered.forEach((stop, i) => {
        const p = pointOf(stop)
        newStops.push({ id: uid('rs'), routePlanId: routeId, taskStopId: stop.id, facilityId: null, sequenceNumber: i + 1, stopType: 'collection', label: p.name, latitude: p.latitude, longitude: p.longitude, stopStatus: 'pending' })
      })
      let seq = newStops.length + 1
      if (transfer) {
        newStops.push({ id: uid('rs'), routePlanId: routeId, taskStopId: null, facilityId: transfer.id, sequenceNumber: seq++, stopType: 'transfer_station', label: transfer.name, latitude: transfer.latitude, longitude: transfer.longitude, stopStatus: 'scheduled' })
      }
      newStops.push({ id: uid('rs'), routePlanId: routeId, taskStopId: null, facilityId: destination.id, sequenceNumber: seq, stopType: 'landfill', label: destination.name, latitude: destination.latitude, longitude: destination.longitude, stopStatus: 'scheduled' })

      let assignmentsNext = prev.assignments
      let tasksNext = prev.tasks
      let trucksNext = prev.trucks
      let driversNext = prev.drivers
      let tdasNext = prev.truckDriverAssignments
      let assignmentId = existingAsg?.id ?? ''
      if (!existingAsg) {
        const newAssignment: TaskAssignment = { id: uid('as'), taskId: task.id, truckId: freshTruck.id, driverId: freshDriver.id, assignedBy: currentUser!.id, shiftId: prev.driverShifts.find((s) => s.driverId === freshDriver.id && s.shiftDate === freshTask.scheduledFor.slice(0, 10) && ['scheduled', 'active'].includes(s.shiftStatus))?.id ?? null, assignmentStatus: 'assigned', assignedAt: now, releasedAt: null }
        assignmentId = newAssignment.id
        assignmentsNext = [...prev.assignments, newAssignment]
        tasksNext = prev.tasks.map((t) => (t.id === task.id ? { ...t, taskStatus: 'assigned', updatedAt: now } : t))
        trucksNext = prev.trucks.map((t) => (t.id === freshTruck.id ? { ...t, availability: 'assigned', operationalStatus: 'active', assignedDriverId: freshDriver.id, updatedAt: now } : t))
        driversNext = prev.drivers.map((d) => (d.id === freshDriver.id ? { ...d, availability: 'assigned' } : d))
        tdasNext = [...prev.truckDriverAssignments.map((a) => (a.isCurrent && (a.driverId === freshDriver.id || a.truckId === freshTruck.id) ? { ...a, isCurrent: false, assignedUntil: now } : a)), { id: uid('tda'), truckId: freshTruck.id, driverId: freshDriver.id, assignedFrom: now, assignedUntil: null, isCurrent: true, assignedBy: currentUser!.id }]
      }
      const newPlan: RoutePlan = {
        id: routeId, assignmentId, taskId: task.id, versionNumber: prevVersions.length + 1, destinationFacilityId: destination.id,
        startLocationLabel: freshTruck.startLocationLabel, startLatitude: freshTruck.latitude, startLongitude: freshTruck.longitude,
        estimatedDistanceKm: distanceKm, estimatedDurationMinutes: duration, knownLoadValue: knownLoad, knownLoadUnit: allM3 ? 'm3' : null,
        truckCapacitySnapshot: freshTruck.capacityValue, capacityCheckStatus: capacityCheck, routeStatus: 'proposed',
        algorithmLabel: input.usePriority ? 'frontend-demo-heuristic (priority + distance)' : 'frontend-demo-heuristic (distance)', isDemoRoute: true,
        generatedAt: now, approvedAt: null, stops: newStops,
      }
      const orderMap = new Map(ordered.map((s, i) => [s.id, i + 1]))
      const stopsNext = prev.taskStops.map((s) => orderMap.has(s.id) ? { ...s, stopSequence: orderMap.get(s.id)! } : s)
      return {
        ...prev, routePlans: [...prev.routePlans, newPlan], taskStops: stopsNext, assignments: assignmentsNext, tasks: tasksNext, trucks: trucksNext, drivers: driversNext, truckDriverAssignments: tdasNext,
        auditLogs: [makeAudit(currentUser, 'route_plan', routeId, 'Generated illustrative demo route', `${freshTask.taskReference}: ${ordered.length} pickup stop(s) → ${destination.name}; capacity check ${capacityCheck}.`), ...prev.auditLogs],
      }
    })
    return { ok: true, routeId }
  }, [can, currentUser])

  const reorderRoute: AppContextValue['reorderRoute'] = useCallback((routeId, orderedTaskStopIds) => {
    if (!can('routes.manage')) return { ok: false, error: 'Only a supervisor or administrator can reorder route stops.' }
    const snapshot = stateRef.current
    const plan = snapshot.routePlans.find((r) => r.id === routeId)
    if (!plan) return { ok: false, error: 'Route not found.' }
    if (!['draft', 'proposed'].includes(plan.routeStatus)) return { ok: false, error: 'Only a proposed route can be reordered. Approved or active routes are locked.' }
    if (plan.capacityCheckStatus === 'fail') return { ok: false, error: 'Resolve the capacity failure before reordering or confirming this route.' }
    setState((prev) => {
      const currentPlan = prev.routePlans.find((r) => r.id === routeId)
      if (!currentPlan) return prev
      const collectionStops = currentPlan.stops.filter((s) => s.stopType === 'collection').sort((a, b) => a.sequenceNumber - b.sequenceNumber)
      const byTaskStop = new Map(collectionStops.map((s) => [s.taskStopId, s]))
      const ordered = orderedTaskStopIds.map((id) => byTaskStop.get(id)).filter((s): s is RouteStop => Boolean(s))
      if (ordered.length !== collectionStops.length) return prev
      const trailing = currentPlan.stops.filter((s) => s.stopType !== 'collection')
      const rebuilt = [...ordered, ...trailing].map((s, i) => ({ ...s, sequenceNumber: i + 1 }))
      let dist = 0
      let lat = currentPlan.startLatitude!
      let lng = currentPlan.startLongitude!
      for (const s of rebuilt) {
        if (s.latitude !== null && s.longitude !== null) dist += haversineKm(lat, lng, s.latitude, s.longitude)
        lat = s.latitude ?? lat; lng = s.longitude ?? lng
      }
      const distanceKm = Number((dist * 1.28).toFixed(1))
      const duration = Math.round((distanceKm / 22) * 60 + collectionStops.length * 4 + (rebuilt.some((s) => s.stopType === 'transfer_station') ? 8 : 0))
      const orderMap = new Map(ordered.map((s, i) => [s.taskStopId, i + 1]))
      return {
        ...prev,
        routePlans: prev.routePlans.map((r) => (r.id === routeId ? { ...r, stops: rebuilt, estimatedDistanceKm: distanceKm, estimatedDurationMinutes: duration } : r)),
        taskStops: prev.taskStops.map((s) => orderMap.has(s.id) ? { ...s, stopSequence: orderMap.get(s.id)! } : s),
        auditLogs: [makeAudit(currentUser, 'route_plan', routeId, 'Reordered proposed stops', `New illustrative distance ${distanceKm} km.`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  const confirmRoute: AppContextValue['confirmRoute'] = useCallback((routeId) => {
    if (!can('routes.manage')) return { ok: false, error: 'Only a supervisor or administrator can confirm routes.' }
    const snapshot = stateRef.current
    const plan = snapshot.routePlans.find((r) => r.id === routeId)
    if (!plan) return { ok: false, error: 'Route not found.' }
    if (plan.routeStatus !== 'proposed' && plan.routeStatus !== 'draft') return { ok: false, error: 'Only a proposed route can be confirmed.' }
    if (plan.capacityCheckStatus === 'fail') return { ok: false, error: `Capacity failure: known load ${plan.knownLoadValue} m³ exceeds the truck capacity of ${plan.truckCapacitySnapshot} m³. Route confirmation and dispatch are blocked.` }
    if (plan.capacityCheckStatus === 'unknown') return { ok: false, error: 'Capacity data missing / check required. Route confirmation is blocked until load and truck capacity are both known in the same unit.' }
    const lastStop = [...plan.stops].sort((a, b) => b.sequenceNumber - a.sequenceNumber)[0]
    const destination = snapshot.facilities.find((f) => f.id === lastStop?.facilityId)
    if (!lastStop || lastStop.stopType !== 'landfill' || destination?.facilityType !== 'landfill') return { ok: false, error: 'The final route stop must be a facility typed landfill.' }
    setState((prev) => ({
      ...prev,
      routePlans: prev.routePlans.map((r) => (r.id === routeId ? { ...r, routeStatus: 'approved', approvedAt: nowIso() } : r)),
      auditLogs: [makeAudit(currentUser, 'route_plan', routeId, 'Confirmed route', `Capacity check passed. Final destination: ${destination.name} (landfill).`), ...prev.auditLogs],
    }))
    return { ok: true }
  }, [can, currentUser])

  const dispatchRoute: AppContextValue['dispatchRoute'] = useCallback((routeId) => {
    if (!can('routes.manage')) return { ok: false, error: 'Only a supervisor or administrator can dispatch routes.' }
    const snapshot = stateRef.current
    const plan = snapshot.routePlans.find((r) => r.id === routeId)
    if (!plan) return { ok: false, error: 'Route not found.' }
    if (plan.routeStatus !== 'approved') return { ok: false, error: 'Confirm the route before sending it to the driver.' }
    if (plan.capacityCheckStatus !== 'pass') return { ok: false, error: 'Capacity check must pass before dispatch.' }
    setState((prev) => {
      const now = nowIso()
      const currentPlan = prev.routePlans.find((r) => r.id === routeId)!
      const asg = prev.assignments.find((a) => a.id === currentPlan.assignmentId)
      const driver = prev.drivers.find((d) => d.id === asg?.driverId)
      const driverUser = prev.users.find((u) => u.id === driver?.userId)
      const freshTask = prev.tasks.find((t) => t.id === currentPlan.taskId)
      return {
        ...prev,
        routePlans: prev.routePlans.map((r) => (r.id === routeId ? { ...r, routeStatus: 'assigned' } : r)),
        notifications: [{ id: uid('n'), userId: driverUser?.id ?? null, title: 'Route sent to driver', message: `${freshTask?.taskReference}: ${currentPlan.stops.length} route stops, ending at ${prev.facilities.find((f) => f.id === currentPlan.destinationFacilityId)?.name}.`, notificationType: 'route', readAt: null, createdAt: now }, ...prev.notifications],
        auditLogs: [makeAudit(currentUser, 'route_plan', routeId, 'Dispatched route to driver', `Version ${currentPlan.versionNumber}; assignment ${currentPlan.assignmentId}.`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser])

  const startRoute: AppContextValue['startRoute'] = useCallback((routeId) => {
    const snapshot = stateRef.current
    const plan = snapshot.routePlans.find((r) => r.id === routeId)
    if (!plan) return { ok: false, error: 'Route not found.' }
    if (plan.routeStatus !== 'assigned') return { ok: false, error: 'Only an assigned route can be started.' }
    const asg = snapshot.assignments.find((a) => a.id === plan.assignmentId)
    const driverProfile = snapshot.drivers.find((d) => d.userId === currentUser?.id)
    if (!(isPreviewAll && can('routes.manage')) && driverProfile?.id !== asg?.driverId) return { ok: false, error: 'Only the assigned driver can start this route.' }
    setState((prev) => {
      const now = nowIso()
      const current = prev.routePlans.find((r) => r.id === routeId)
      if (!current || current.routeStatus !== 'assigned') return prev
      return {
        ...prev,
        routePlans: prev.routePlans.map((r) => (r.id === routeId ? { ...r, routeStatus: 'in_progress' } : r)),
        tasks: prev.tasks.map((t) => (t.id === current.taskId ? { ...t, taskStatus: 'in_progress', updatedAt: now } : t)),
        assignments: prev.assignments.map((a) => (a.id === current.assignmentId ? { ...a, assignmentStatus: 'active' } : a)),
        auditLogs: [makeAudit(currentUser, 'route_plan', routeId, 'Started route', `Driver started route version ${current.versionNumber}.`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [can, currentUser, isPreviewAll])

  const recordStopOutcome: AppContextValue['recordStopOutcome'] = useCallback((stopId, outcome, notes, proofLabel) => {
    const snapshot = stateRef.current
    const targetStop = snapshot.taskStops.find((s) => s.id === stopId)
    if (!targetStop) return { ok: false, error: 'Stop not found.' }
    const targetTask = snapshot.tasks.find((t) => t.id === targetStop.taskId)
    const targetAsg = snapshot.assignments.find((a) => a.taskId === targetStop.taskId && ['assigned', 'active'].includes(a.assignmentStatus))
    if (!targetTask || !targetAsg) return { ok: false, error: 'This stop has no active assignment.' }
    const driverProfile = snapshot.drivers.find((d) => d.userId === currentUser?.id)
    const isAssignedDriver = driverProfile?.id === targetAsg.driverId
    if (!isAssignedDriver) return { ok: false, error: 'Only the driver assigned to this route can record stop outcomes. Switch to the assigned demo driver.' }
    if (['completed', 'partially_completed', 'cancelled'].includes(targetTask.taskStatus)) return { ok: false, error: 'This task is already closed and cannot be updated.' }
    const activePlan = [...snapshot.routePlans].reverse().find((r) => r.taskId === targetTask.id && ['assigned', 'in_progress'].includes(r.routeStatus))
    if (!activePlan) return { ok: false, error: 'This task does not have a dispatched route yet.' }
    if (activePlan.routeStatus === 'assigned') return { ok: false, error: 'Start the route before recording stop outcomes.' }
    if (outcome === 'incomplete' && !notes.trim()) return { ok: false, error: 'Add a short note explaining what was left behind for an incomplete collection.' }
    if (outcome === 'missed' && !notes.trim()) return { ok: false, error: 'Add a short note explaining why the stop was missed.' }

    setState((prev) => {
      const now = nowIso()
      const stop = prev.taskStops.find((s) => s.id === stopId)
      const task = prev.tasks.find((t) => t.id === targetStop.taskId)
      const asg = prev.assignments.find((a) => a.taskId === targetStop.taskId && ['assigned', 'active'].includes(a.assignmentStatus))
      if (!stop || !task || !asg) return prev
      const plan = [...prev.routePlans].reverse().find((r) => r.taskId === task.id && ['assigned', 'in_progress'].includes(r.routeStatus))
      if (!plan) return prev
      const point = prev.points.find((p) => p.id === stop.pointId)
      const derivedLoad = outcome === 'completed' ? stop.expectedLoadValue : null
      const record: CollectionRecord = {
        id: uid('cr'), taskStopId: stopId, taskId: task.id, routePlanId: plan.id, pointId: stop.pointId,
        driverId: asg.driverId, truckId: asg.truckId, outcome, collectedLoadValue: derivedLoad, collectedLoadUnit: derivedLoad === null ? null : stop.expectedLoadUnit,
        issueType: outcome === 'incomplete' ? 'partial_collection' : outcome === 'missed' ? 'missed_stop' : null, notes: notes.trim() || null,
        proofPhotoLabel: proofLabel, recordedAt: now, isDemo: true,
      }
      const stopsNext = prev.taskStops.map((s) => (s.id === stopId ? { ...s, stopStatus: outcome, delayFlag: outcome !== 'completed', notes: notes.trim() || s.notes } : s))
      const taskStopSet = stopsNext.filter((s) => s.taskId === task.id)
      const allRecorded = taskStopSet.every((s) => s.stopStatus !== 'pending')
      const allCompleted = taskStopSet.every((s) => s.stopStatus === 'completed')
      const nextTaskStatus: CollectionTask['taskStatus'] = allCompleted ? 'completed' : allRecorded ? 'partially_completed' : 'in_progress'
      const nextAssignmentStatus: TaskAssignment['assignmentStatus'] = allRecorded ? 'completed' : 'active'
      const nextTruckStatus: Truck['availability'] = allRecorded ? 'available' : 'assigned'
      const nextDriverStatus: DriverProfile['availability'] = allRecorded ? 'available' : 'assigned'
      const routeStopsNext = plan.stops.map((rs) => {
        if (rs.taskStopId === stopId) return { ...rs, stopStatus: outcome }
        if (allRecorded && rs.stopType === 'landfill') return { ...rs, stopStatus: 'completed' as const }
        return rs
      })
      const planStatus: RoutePlan['routeStatus'] = allRecorded ? 'completed' : 'in_progress'
      const proofPath = point ? `/collection-points` : ''
      return {
        ...prev,
        taskStops: stopsNext,
        tasks: prev.tasks.map((t) => (t.id === task.id ? { ...t, taskStatus: nextTaskStatus, updatedAt: now } : t)),
        routePlans: prev.routePlans.map((r) => (r.id === plan.id ? { ...r, stops: routeStopsNext, routeStatus: planStatus } : r)),
        assignments: prev.assignments.map((a) => (a.id === asg.id ? { ...a, assignmentStatus: nextAssignmentStatus, releasedAt: allRecorded ? now : null } : a)),
        trucks: prev.trucks.map((t) => (t.id === asg.truckId ? { ...t, availability: nextTruckStatus, updatedAt: now, ...(allRecorded ? { speedKmh: 0 } : {}) } : t)),
        drivers: prev.drivers.map((d) => (d.id === asg.driverId ? { ...d, availability: nextDriverStatus } : d)),
        truckDriverAssignments: allRecorded ? prev.truckDriverAssignments.map((a) => (a.isCurrent && a.driverId === asg.driverId && a.truckId === asg.truckId ? { ...a, assignedUntil: now } : a)) : prev.truckDriverAssignments,
        collectionRecords: [...prev.collectionRecords, record],
        points: prev.points.map((p) => (p.id === stop.pointId && outcome === 'completed' ? { ...p, lastCollectedAt: now, updatedAt: now, operationalStatus: p.operationalStatus === 'needs_attention' ? 'active' : p.operationalStatus } : p)),
        notifications: [{ id: uid('n'), userId: 'u-supervisor', title: outcome === 'completed' ? 'Stop completed' : outcome === 'incomplete' ? 'Incomplete collection flagged' : 'Missed stop flagged', message: `${point?.name ?? 'Stop'}: ${notes.trim() || outcome}`, notificationType: outcome === 'completed' ? 'task' : 'delay', readAt: null, createdAt: now }, ...prev.notifications],
        auditLogs: [makeAudit(currentUser, 'task_stop', stopId, 'Recorded stop outcome', `${point?.name ?? stop.pointId}: ${outcome}. ${notes.trim() || ''}${proofPath}`), ...prev.auditLogs],
      }
    })
    return { ok: true }
  }, [currentUser])

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({ ...prev, notifications: prev.notifications.map((n) => (n.id === id ? { ...n, readAt: nowIso() } : n)) }))
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    const now = nowIso()
    setState((prev) => ({ ...prev, notifications: prev.notifications.map((n) => (n.userId === currentUser?.id ? { ...n, readAt: n.readAt ?? now } : n)) }))
  }, [currentUser])

  const confirmElement = confirmState ? (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirmState(null) }}>
      <div className="modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <h3 id="confirm-title">{confirmState.title}</h3>
        <p>{confirmState.message}</p>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={() => setConfirmState(null)}>Cancel</button>
          <button className={`btn ${confirmState.tone === 'danger' ? 'btn-danger' : 'btn-primary'}`} onClick={() => { const fn = confirmState.onConfirm; setConfirmState(null); fn() }}>{confirmState.confirmLabel ?? 'Confirm'}</button>
        </div>
      </div>
    </div>
  ) : null

  const value: AppContextValue = {
    state, currentUser, session, isPreviewAll, can, canAccess, signIn, signOut, registerResident, updatePolicy, resetDemo,
    toasts, toast, dismissToast, confirm, confirmElement,
    savePoint, archivePoint, saveZone, saveArea, assignPoint, saveTruck, setTruckAvailability, saveDriver, setDriverAvailability, assignDriverTruck, saveShift,
    submitReport, verifyReport, revokeReport, createTask, assignTask, generateRoute, reorderRoute, confirmRoute, dispatchRoute, startRoute, recordStopOutcome,
    markNotificationRead, markAllNotificationsRead,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export { AppProvider, ledgerBalance, PAGE_PERMISSIONS }
