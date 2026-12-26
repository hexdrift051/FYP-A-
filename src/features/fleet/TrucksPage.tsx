import React, { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  AlertTriangle, ArrowUpDown, CheckCircle2, ChevronDown, ChevronUp, Eye, Gauge, LayoutGrid, MapPin, Navigation,
  Pencil, Plus, Search, Table2, Truck, Wrench,
} from 'lucide-react'
import { useApp } from '../../store/AppStore'
import type { TruckDraft } from '../../store/AppStore'
import type { Contractor, Truck as TruckEntity, VehicleType } from '../../types/domain'
import { DEMO_NOW } from '../../data/seed'
import { MapCanvas } from '../../components/maps'
import type { MapMarker } from '../../components/maps'
import {
  Button, Card, DataRow, DemoDataTag, Drawer, EmptyState, Field, InlineNotice, KpiCard, Modal, PageHeader,
  SearchBox, Segmented, StatusChip, cn, humanize,
} from '../../components/ui'
import { fmtCapacity, fmtDateTime, fmtNumber, relativeToDemo, sortBy } from '../../utils/format'
import type { TableSortDirection } from '../../utils/format'

const VEHICLE_TYPES: VehicleType[] = ['garbage_compactor', 'skip_lifter', 'dumper', 'basket_bucket_truck', 'mini_dumper', 'mechanical_sweeper', 'other']
const AVAILABILITIES: TruckEntity['availability'][] = ['available', 'assigned', 'maintenance', 'unavailable']
const OP_STATUSES: TruckEntity['operationalStatus'][] = ['active', 'idle', 'maintenance', 'out_of_service']

function vehicleLabel(type: VehicleType, basketLabel: string) {
  return type === 'basket_bucket_truck' ? basketLabel : humanize(type)
}

function ownershipLabel(truck: TruckEntity, contractors: Contractor[]) {
  if (!truck.contractorId) return 'CDA (authority-owned)'
  const contractor = contractors.find((c) => c.id === truck.contractorId)
  return contractor ? contractor.name : 'Contractor (not found)'
}

function ownershipKind(truck: TruckEntity, contractors: Contractor[]): 'cda' | 'contractor' | 'joint_venture' {
  if (!truck.contractorId) return 'cda'
  return contractors.find((c) => c.id === truck.contractorId)?.operatingType === 'joint_venture' ? 'joint_venture' : 'contractor'
}

const EMPTY_DRAFT: TruckDraft = {
  vehicleCode: '', registrationNumber: '', vehicleType: 'skip_lifter', contractorId: null, capacityValue: 8, capacityUnit: 'm3',
  availability: 'available', operationalStatus: 'active', isSpare: false, startLocationLabel: '', latitude: 33.67, longitude: 73.06, maintenanceNotes: '',
}

export default function TrucksPage() {
  const { state, can, saveTruck, setTruckAvailability, toast, confirm } = useApp()
  const location = useLocation()
  const canManage = can('trucks.manage')
  const globalZone = state.policy.zoneFilter
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [availabilityFilter, setAvailabilityFilter] = useState('all')
  const [sortKey, setSortKey] = useState<'code' | 'capacity' | 'type' | 'availability'>('code')
  const [sortDir, setSortDir] = useState<TableSortDirection>('asc')
  const [view, setView] = useState<'table' | 'cards'>('table')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [modal, setModal] = useState<{ open: boolean; id?: string }>({ open: false })
  const [draft, setDraft] = useState<TruckDraft>(EMPTY_DRAFT)
  const [capacityKnown, setCapacityKnown] = useState(true)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const truckById = useMemo(() => new Map(state.trucks.map((t) => [t.id, t])), [state.trucks])
  const driverByTruck = useMemo(() => new Map(state.drivers.filter((d) => d.assignedTruckId).map((d) => [d.assignedTruckId as string, d])), [state.drivers])
  const userById = useMemo(() => new Map(state.users.map((u) => [u.id, u])), [state.users])
  const pickupLabel = state.policy.basketLabel

  useEffect(() => {
    const focusId = (location.state as { focusId?: string } | null)?.focusId
    if (focusId && truckById.has(focusId)) setSelectedId(focusId)
  }, [location.state, truckById])

  const activeAssignmentForTruck = (truckId: string) => {
    const asg = state.assignments.find((a) => a.truckId === truckId && ['assigned', 'active'].includes(a.assignmentStatus))
    if (!asg) return null
    const task = state.tasks.find((t) => t.id === asg.taskId)
    const plan = [...state.routePlans].reverse().find((r) => r.taskId === asg.taskId && !['cancelled', 'completed'].includes(r.routeStatus))
    return { asg, task, plan }
  }

  const zoneTaskIds = useMemo(() => new Set(state.tasks.filter((t) => t.zoneId === globalZone).map((t) => t.id)), [state.tasks, globalZone])
  const scoped = useMemo(() => state.trucks.filter((truck) => {
    if (globalZone === 'all') return true
    const asg = state.assignments.find((a) => a.truckId === truck.id && ['assigned', 'active'].includes(a.assignmentStatus))
    if (asg) return zoneTaskIds.has(asg.taskId)
    return truck.availability === 'available'
  }), [state.trucks, state.assignments, globalZone, zoneTaskIds])

  const selected = selectedId ? truckById.get(selectedId) ?? null : null
  const selectedAssignment = selected ? activeAssignmentForTruck(selected.id) : null
  const selectedDriver = selected?.assignedDriverId ? state.drivers.find((d) => d.id === selected.assignedDriverId) : null
  const selectedTelemetry = selected ? state.telemetry.filter((t) => t.truckId === selected.id).sort((a, b) => a.recordedAt.localeCompare(b.recordedAt)) : []

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const rows = scoped.filter((t) => {
      if (typeFilter !== 'all' && t.vehicleType !== typeFilter) return false
      if (availabilityFilter !== 'all' && t.availability !== availabilityFilter) return false
      if (!q) return true
      const driver = driverByTruck.get(t.id)
      const driverName = driver ? userById.get(driver.userId)?.fullName ?? '' : ''
      return `${t.vehicleCode} ${t.registrationNumber} ${t.startLocationLabel} ${vehicleLabel(t.vehicleType, pickupLabel)} ${driverName} ${ownershipLabel(t, state.contractors)}`.toLowerCase().includes(q)
    })
    return sortBy(rows, (t) => {
      switch (sortKey) {
        case 'capacity': return t.capacityValue ?? Number.MAX_SAFE_INTEGER
        case 'type': return t.vehicleType
        case 'availability': return t.availability
        default: return t.vehicleCode
      }
    }, sortDir)
  }, [scoped, query, typeFilter, availabilityFilter, sortKey, sortDir, driverByTruck, userById, pickupLabel, state.contractors])

  const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(key); setSortDir('asc') }
  }
  const sortIcon = (key: typeof sortKey) => sortKey === key ? (sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : <ArrowUpDown size={11} />

  const openRegister = () => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to register trucks.'); return }
    setDraft(EMPTY_DRAFT)
    setCapacityKnown(true)
    setErrors({})
    setModal({ open: true })
  }

  const openEdit = (truck: TruckEntity) => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to edit trucks.'); return }
    setDraft({
      vehicleCode: truck.vehicleCode, registrationNumber: truck.registrationNumber, vehicleType: truck.vehicleType, contractorId: truck.contractorId,
      capacityValue: truck.capacityValue, capacityUnit: truck.capacityUnit ?? 'm3', availability: truck.availability, operationalStatus: truck.operationalStatus,
      isSpare: truck.isSpare, startLocationLabel: truck.startLocationLabel, latitude: truck.latitude ?? 33.67, longitude: truck.longitude ?? 73.06, maintenanceNotes: truck.maintenanceNotes ?? '',
    })
    setCapacityKnown(truck.capacityValue !== null)
    setErrors({})
    setModal({ open: true, id: truck.id })
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!draft.vehicleCode.trim()) e.vehicleCode = 'Fleet code is required.'
    else if (state.trucks.some((t) => t.vehicleCode.toUpperCase() === draft.vehicleCode.trim().toUpperCase() && t.id !== modal.id)) e.vehicleCode = 'That fleet code is already registered.'
    if (!draft.registrationNumber.trim()) e.registrationNumber = 'Registration number is required.'
    else if (state.trucks.some((t) => t.registrationNumber.toUpperCase() === draft.registrationNumber.trim().toUpperCase() && t.id !== modal.id)) e.registrationNumber = 'That registration number is already in the fleet register.'
    if (capacityKnown && !(Number(draft.capacityValue) > 0)) e.capacityValue = 'Enter a payload capacity greater than zero, or tick “Capacity not yet confirmed”.'
    if (!draft.capacityUnit) e.capacityUnit = 'Choose the unit for this truck’s own capacity.'
    if (!draft.startLocationLabel.trim()) e.startLocationLabel = 'Every truck needs an assigned start location.'
    if (!Number.isFinite(draft.latitude) || draft.latitude < 33.3 || draft.latitude > 34.0) e.latitude = 'Use a demo latitude between 33.3 and 34.0.'
    if (!Number.isFinite(draft.longitude) || draft.longitude < 72.7 || draft.longitude > 73.5) e.longitude = 'Use a demo longitude between 72.7 and 73.5.'
    if (['maintenance', 'unavailable'].includes(draft.availability) && !draft.maintenanceNotes.trim()) e.maintenanceNotes = 'Add a short reason for the maintenance or unavailable status.'
    return e
  }

  const submit = () => {
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) return
    const payload: TruckDraft = {
      ...draft,
      vehicleCode: draft.vehicleCode.trim().toUpperCase(), registrationNumber: draft.registrationNumber.trim().toUpperCase(),
      capacityValue: capacityKnown ? Number(draft.capacityValue) : null, capacityUnit: draft.capacityUnit, startLocationLabel: draft.startLocationLabel.trim(),
      contractorId: draft.contractorId || null, maintenanceNotes: draft.maintenanceNotes.trim(),
    }
    const result = saveTruck(payload, modal.id)
    if (!result.ok) { toast('danger', 'Could not save truck', result.error); return }
    toast('success', modal.id ? 'Truck updated' : 'Truck registered', `${payload.vehicleCode} · ${vehicleLabel(payload.vehicleType, pickupLabel)} · capacity ${payload.capacityValue === null ? 'not confirmed' : fmtCapacity(payload.capacityValue, payload.capacityUnit)}.`)
    setModal({ open: false })
    if (modal.id) setSelectedId(modal.id)
  }

  const changeAvailability = (truck: TruckEntity, availability: TruckEntity['availability']) => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to change fleet availability.'); return }
    if (truck.availability === 'assigned' && availability !== 'available') {
      toast('warning', 'Truck is on an active assignment', `${truck.vehicleCode} is linked to a live task. Complete or release the assignment before changing its availability.`)
      return
    }
    const apply = () => {
      const result = setTruckAvailability(truck.id, availability)
      if (!result.ok) { toast('danger', 'Could not change availability', result.error); return }
      toast('success', 'Truck availability updated', `${truck.vehicleCode} → ${humanize(availability)}.`)
    }
    if (availability === 'maintenance' || availability === 'unavailable') {
      confirm({ title: `Mark ${truck.vehicleCode} as ${availability === 'maintenance' ? 'in maintenance' : 'unavailable'}?`, message: 'It will be excluded from new task allocations and route planning until returned to service. Historical records are unchanged.', confirmLabel: availability === 'maintenance' ? 'Send to maintenance' : 'Mark unavailable', tone: 'danger', onConfirm: apply })
    } else apply()
  }

  const mapMarkers: MapMarker[] = useMemo(() => {
    if (!selected) return []
    const list: MapMarker[] = []
    if (selected.currentLatitude !== null && selected.currentLongitude !== null) {
      list.push({ id: `cur-${selected.id}`, lat: selected.currentLatitude, lng: selected.currentLongitude, kind: 'truck', tone: 'dark', label: `${selected.vehicleCode} last demo position`, sublabel: 'DEMO TELEMETRY · illustrative position only', statusLabel: selected.speedKmh !== null ? `${selected.speedKmh} km/h (demo)` : 'No live speed', glyph: 'T' })
    }
    if (selected.latitude !== null && selected.longitude !== null) {
      list.push({ id: `start-${selected.id}`, lat: selected.latitude, lng: selected.longitude, kind: 'start', tone: 'teal', label: 'Assigned start location', sublabel: selected.startLocationLabel, glyph: 'S' })
    }
    return list
  }, [selected])

  const availableCount = scoped.filter((t) => t.availability === 'available').length
  const assignedCount = scoped.filter((t) => t.availability === 'assigned').length
  const downCount = scoped.filter((t) => ['maintenance', 'unavailable'].includes(t.availability)).length
  const spareCount = scoped.filter((t) => t.isSpare).length

  return (
    <>
      <PageHeader
        eyebrow="Module 04 · Fleet register"
        title="Truck Management"
        description="Maintain the demo fleet register: ownership, vehicle type, availability, spare status, start location and each truck’s own payload capacity. Truck capacity is recorded here independently and is never inferred from skip, trolley or wheel-bin capacities."
        actions={<><DemoDataTag /><Button variant="primary" icon={<Plus size={16} />} disabled={!canManage} onClick={openRegister}>Register truck</Button></>}
      />

      {!canManage ? <div className="mb-4"><InlineNotice tone="info" title="Read-only for your demo role">The fleet register, maps and demo telemetry are visible here. Registering trucks or changing availability requires the Authority / Admin demo role.</InlineNotice></div> : null}
      {globalZone !== 'all' ? <div className="mb-4"><InlineNotice tone="neutral">Zone filter active: showing trucks assigned to tasks in {state.zones.find((z) => z.id === globalZone)?.name ?? 'this zone'} plus available cross-zone candidates. Assigned trucks working other zones are hidden.</InlineNotice></div> : null}

      <div className="kpi-grid">
        <KpiCard label="Trucks in view" value={scoped.length} hint={`${spareCount} registered as spare · ${state.trucks.length} total fleet records`} icon={<Truck size={16} />} />
        <KpiCard label="Available now" value={availableCount} hint="Ready for task allocation or route planning" tone="teal" icon={<CheckCircle2 size={16} />} />
        <KpiCard label="On assignment" value={assignedCount} hint="Linked to an active or dispatched task" tone="blue" icon={<Navigation size={16} />} />
        <KpiCard label="Maintenance / unavailable" value={downCount} hint="Excluded from new allocations until returned to service" tone={downCount ? 'amber' : 'slate'} icon={<Wrench size={16} />} />
      </div>

      <div className="filter-bar">
        <SearchBox value={query} onChange={setQuery} placeholder="Search fleet code, registration, type or driver…" ariaLabel="Search trucks" />
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter by vehicle type">
          <option value="all">All vehicle types</option>
          {VEHICLE_TYPES.map((t) => <option key={t} value={t}>{vehicleLabel(t, pickupLabel)}</option>)}
        </select>
        <select value={availabilityFilter} onChange={(e) => setAvailabilityFilter(e.target.value)} aria-label="Filter by availability">
          <option value="all">All availability</option>
          {AVAILABILITIES.map((a) => <option key={a} value={a}>{humanize(a)}</option>)}
        </select>
        <select value={sortKey} onChange={(e) => setSortKey(e.target.value as typeof sortKey)} aria-label="Sort trucks">
          <option value="code">Sort: Fleet code</option>
          <option value="capacity">Sort: Capacity</option>
          <option value="type">Sort: Vehicle type</option>
          <option value="availability">Sort: Availability</option>
        </select>
        <button type="button" className="icon-btn" aria-label={sortDir === 'asc' ? 'Sort descending' : 'Sort ascending'} title={sortDir === 'asc' ? 'Ascending' : 'Descending'} onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}>{sortDir === 'asc' ? <ArrowUpDown size={15} /> : <ArrowUpDown size={15} style={{ transform: 'scaleY(-1)' }} />}</button>
        <Segmented value={view} onChange={setView} ariaLabel="Truck layout" options={[{ value: 'table', label: 'Table' }, { value: 'cards', label: 'Cards' }]} />
        <span className="filter-count">{filtered.length} of {scoped.length} trucks</span>
      </div>

      {view === 'table' ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th><button type="button" onClick={() => toggleSort('code')}>Truck {sortIcon('code')}</button></th>
                <th><button type="button" onClick={() => toggleSort('type')}>Vehicle type {sortIcon('type')}</button></th>
                <th>Ownership</th>
                <th><button type="button" onClick={() => toggleSort('capacity')}>Truck capacity {sortIcon('capacity')}</button></th>
                <th>Start location</th>
                <th>Linked driver</th>
                <th><button type="button" onClick={() => toggleSort('availability')}>Availability {sortIcon('availability')}</button></th>
                <th className="cell-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
                const driver = driverByTruck.get(t.id)
                const driverName = driver ? userById.get(driver.userId)?.fullName : null
                return (
                  <tr key={t.id} className={cn('clickable', selectedId === t.id && 'selected')} onClick={() => setSelectedId(t.id)}>
                    <td><span className="cell-strong"><strong>{t.vehicleCode}</strong><small><span className="mono">{t.registrationNumber}</span>{t.isSpare ? ' · Spare' : ''}</small></span></td>
                    <td>{vehicleLabel(t.vehicleType, pickupLabel)}</td>
                    <td><span className="cell-strong"><strong>{ownershipLabel(t, state.contractors).replace(' (demo JV)', '').replace(' (demo)', '')}</strong><small>{humanize(ownershipKind(t, state.contractors))}</small></span></td>
                    <td>{t.capacityValue === null ? <StatusChip label="Not confirmed" tone="amber" /> : <strong>{fmtCapacity(t.capacityValue, t.capacityUnit)}</strong>}</td>
                    <td><span className="cell-strong"><strong>{t.startLocationLabel.replace(' (demo start)', '').replace(' (demo)', '')}</strong><small>{t.latitude?.toFixed(3)}, {t.longitude?.toFixed(3)} · demo pin</small></span></td>
                    <td>{driverName ? <span className="cell-strong"><strong>{driverName}</strong><small>{driver?.employeeCode}</small></span> : <span className="muted">No linked driver</span>}</td>
                    <td><span className="stack stack-1"><StatusChip status={t.availability} />{t.isSpare ? <StatusChip label="Spare vehicle" tone="cyan" /> : null}</span></td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="cell-actions">
                        <button type="button" className="icon-btn" aria-label={`View ${t.vehicleCode}`} title="Open truck record" onClick={() => setSelectedId(t.id)}><Eye size={15} /></button>
                        <button type="button" className="icon-btn" aria-label={`Edit ${t.vehicleCode}`} title={canManage ? 'Edit truck' : 'Administrator demo role required'} disabled={!canManage} onClick={() => openEdit(t)}><Pencil size={15} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!filtered.length ? <div className="table-empty"><EmptyState icon={<Truck size={22} />} title="No trucks match" message="Adjust the search, type, availability or zone filter — or register a new truck." action={<Button variant="secondary" size="sm" onClick={() => { setQuery(''); setTypeFilter('all'); setAvailabilityFilter('all') }}>Clear filters</Button>} /></div> : null}
        </div>
      ) : (
        <div className="truck-card-grid">
          {filtered.map((t) => {
            const driver = driverByTruck.get(t.id)
            const driverName = driver ? userById.get(driver.userId)?.fullName : null
            return (
              <button key={t.id} type="button" className={cn('truck-card', selectedId === t.id && 'selected')} onClick={() => setSelectedId(t.id)}>
                <span className="truck-card-top">
                  <span className="truck-card-icon"><Truck size={20} /></span>
                  <span className="truck-card-title"><strong>{t.vehicleCode}</strong><small>{vehicleLabel(t.vehicleType, pickupLabel)}</small></span>
                  <StatusChip status={t.availability} />
                </span>
                <span className="truck-card-cap">
                  <small>OWN PAYLOAD CAPACITY</small>
                  <strong>{t.capacityValue === null ? 'Not confirmed' : fmtCapacity(t.capacityValue, t.capacityUnit)}</strong>
                  <em>{t.capacityValue === null ? 'Excluded from route capacity checks until recorded' : 'Recorded from fleet source · not inferred from containers'}</em>
                </span>
                <span className="truck-card-meta">
                  <span><b>Registration</b>{t.registrationNumber}</span>
                  <span><b>Ownership</b>{ownershipKind(t, state.contractors) === 'cda' ? 'CDA authority' : ownershipKind(t, state.contractors) === 'joint_venture' ? 'Joint venture' : 'Contractor'}</span>
                  <span><b>Driver</b>{driverName ?? 'Not linked'}</span>
                  <span><b>Start point</b>{t.startLocationLabel.replace(' (demo start)', '').replace(' (demo)', '')}</span>
                </span>
                <span className="truck-card-foot">
                  {t.isSpare ? <StatusChip label="Spare" tone="cyan" /> : <span className="muted">Primary fleet</span>}
                  <span className="truck-card-link">Open record <Eye size={14} /></span>
                </span>
              </button>
            )
          })}
          {!filtered.length ? <div className="full"><EmptyState icon={<Truck size={22} />} title="No trucks match" message="Adjust the filters or register a new truck." /></div> : null}
        </div>
      )}

      <div className="capacity-policy-note mt-4">
        <InlineNotice tone="neutral" title="Two different capacity concepts"><strong>Container capacities</strong> (skip 8 m³, garbage trolley 1.1 m³, wheel bin 240 L) describe what is placed at a collection point. <strong>Truck payload capacity</strong> is recorded per vehicle above in m³, tonnes or another unit. The demo never converts one into the other automatically.</InlineNotice>
      </div>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        eyebrow={selected ? `Fleet record · ${vehicleLabel(selected.vehicleType, pickupLabel)}` : undefined}
        title={selected ? `${selected.vehicleCode} · ${selected.registrationNumber}` : ''}
        width="lg"
        footer={selected ? (
          <>
            {selected.availability !== 'assigned' ? (
              <>
                {selected.availability !== 'available' ? <Button variant="primary" icon={<CheckCircle2 size={15} />} disabled={!canManage} onClick={() => changeAvailability(selected, 'available')}>Return to available</Button> : null}
                {selected.availability !== 'maintenance' ? <Button variant="secondary" icon={<Wrench size={15} />} disabled={!canManage} onClick={() => changeAvailability(selected, 'maintenance')}>Send to maintenance</Button> : null}
                {selected.availability !== 'unavailable' ? <Button variant="danger" icon={<AlertTriangle size={15} />} disabled={!canManage} onClick={() => changeAvailability(selected, 'unavailable')}>Mark unavailable</Button> : null}
              </>
            ) : null}
            <Button variant="secondary" icon={<Pencil size={15} />} disabled={!canManage} onClick={() => openEdit(selected)}>Edit truck</Button>
          </>
        ) : undefined}
      >
        {selected ? (
          <>
            <div className="drawer-summary">
              <div className="row row-wrap gap-2"><StatusChip status={selected.availability} /><StatusChip status={selected.operationalStatus} />{selected.isSpare ? <StatusChip label="Spare vehicle" tone="cyan" /> : null}</div>
              <p>{selected.maintenanceNotes ?? 'No maintenance notes recorded for this demo truck.'}</p>
            </div>

            {selected.availability === 'assigned' ? <div className="mb-3"><InlineNotice tone="info">This truck is on an active assignment ({selectedAssignment?.task?.taskReference ?? 'task'}). Complete or release the task before marking it maintenance or unavailable.</InlineNotice></div> : null}

            <div className="detail-section">
              <h3>Truck record</h3>
              <dl className="data-list">
                <DataRow label="Vehicle type">{vehicleLabel(selected.vehicleType, pickupLabel)}</DataRow>
                <DataRow label="Ownership">{ownershipLabel(selected, state.contractors)} <span className="muted">· {humanize(ownershipKind(selected, state.contractors))}</span></DataRow>
                <DataRow label="Own payload capacity">{selected.capacityValue === null ? <StatusChip label="Not confirmed — capacity data missing" tone="amber" /> : fmtCapacity(selected.capacityValue, selected.capacityUnit)}</DataRow>
                <DataRow label="Assigned start location">{selected.startLocationLabel}{selected.latitude !== null ? <span className="muted"> · {selected.latitude.toFixed(4)}, {selected.longitude?.toFixed(4)}</span> : null}</DataRow>
                <DataRow label="Linked driver">{selectedDriver ? `${userById.get(selectedDriver.userId)?.fullName ?? 'Driver'} (${selectedDriver.employeeCode})` : 'No driver linked'}</DataRow>
                <DataRow label="Current assignment">{selectedAssignment?.task ? `${selectedAssignment.task.taskReference} · ${humanize(selectedAssignment.task.taskStatus)}` : 'None active'}</DataRow>
                <DataRow label="Active route">{selectedAssignment?.plan ? `Version ${selectedAssignment.plan.versionNumber} · ${humanize(selectedAssignment.plan.routeStatus)} · ${selectedAssignment.plan.stops.length} stops · ${selectedAssignment.plan.estimatedDistanceKm ?? '—'} km` : 'No active route'}</DataRow>
                <DataRow label="Record updated">{fmtDateTime(selected.updatedAt)}</DataRow>
              </dl>
            </div>

            <div className="detail-section">
              <h3>Start point &amp; last demo position</h3>
              <MapCanvas markers={mapMarkers} fitKey={`truck-${selected.id}`} height={240} ariaLabel={`Map showing start location and demo position for ${selected.vehicleCode}`} />
              <p className="helper-text">Map pins are demonstration coordinates. No GPS device or live telematics feed is connected.</p>
            </div>

            <div className="detail-section">
              <div className="row row-between gap-2 mb-2">
                <h3 style={{ margin: 0 }}>Telemetry trail</h3>
                <span className="telemetry-tag">DEMO TELEMETRY</span>
              </div>
              <dl className="data-list">
                <DataRow label="Latest demo speed">{selected.speedKmh === null ? 'No reading' : `${fmtNumber(selected.speedKmh)} km/h`}</DataRow>
                <DataRow label="Demo odometer">{selected.odometerKm === null ? 'No reading' : `${fmtNumber(selected.odometerKm)} km`}</DataRow>
                <DataRow label="Last demo reading">{selected.lastTelemetryAt ? `${fmtDateTime(selected.lastTelemetryAt)} · ${relativeToDemo(selected.lastTelemetryAt, DEMO_NOW)}` : 'No telemetry recorded'}</DataRow>
              </dl>
              {selectedTelemetry.length ? (
                <div className="table-wrap mt-2">
                  <table className="data-table">
                    <thead><tr><th>Reading time</th><th>Speed</th><th>Odometer</th><th>Source</th></tr></thead>
                    <tbody>
                      {[...selectedTelemetry].reverse().slice(0, 5).map((t) => (
                        <tr key={t.id}><td>{fmtDateTime(t.recordedAt)}</td><td>{t.speedKmh ?? '—'} km/h</td><td>{fmtNumber(t.odometerKm)} km</td><td><span className="telemetry-tag telemetry-tag-sm">DEMO</span></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="helper-text">No demo telemetry points are seeded for this truck.</p>}
            </div>

            <div className="detail-section">
              <h3>Audit trail</h3>
              <div className="timeline">
                {state.auditLogs.filter((a) => a.entityId === selected.id).slice(0, 6).map((a) => (
                  <div key={a.id} className="timeline-item"><strong>{a.action}</strong><span>{a.details} · {a.actorName}</span><time>{fmtDateTime(a.createdAt)}</time></div>
                ))}
                {!state.auditLogs.some((a) => a.entityId === selected.id) ? <p className="helper-text">No audit entries for this seeded truck yet.</p> : null}
              </div>
            </div>
          </>
        ) : null}
      </Drawer>

      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        size="lg"
        eyebrow="Truck Management"
        title={modal.id ? `Edit ${draft.vehicleCode || 'truck'}` : 'Register a truck'}
        description="Record the truck’s own capacity, unit, ownership and start location from an authorised fleet source. Do not copy container capacities into these fields."
        footer={<><Button variant="secondary" onClick={() => setModal({ open: false })}>Cancel</Button><Button variant="primary" icon={<CheckCircle2 size={16} />} onClick={submit}>{modal.id ? 'Save truck' : 'Register truck'}</Button></>}
      >
        <div className="form-grid">
          <Field label="Fleet code" htmlFor="tr-code" error={errors.vehicleCode} hint="Example: SWC-11" required><input id="tr-code" value={draft.vehicleCode} onChange={(e) => setDraft({ ...draft, vehicleCode: e.target.value.toUpperCase() })} placeholder="SWC-00" /></Field>
          <Field label="Registration number" htmlFor="tr-reg" error={errors.registrationNumber} hint="Demo registration only" required><input id="tr-reg" value={draft.registrationNumber} onChange={(e) => setDraft({ ...draft, registrationNumber: e.target.value.toUpperCase() })} placeholder="ICT-DEMO-000" /></Field>
          <Field label="Vehicle type" htmlFor="tr-type" required>
            <select id="tr-type" value={draft.vehicleType} onChange={(e) => setDraft({ ...draft, vehicleType: e.target.value as VehicleType })}>
              {VEHICLE_TYPES.map((t) => <option key={t} value={t}>{vehicleLabel(t, pickupLabel)}</option>)}
            </select>
          </Field>
          <Field label="Ownership" htmlFor="tr-owner" hint="CDA-owned, contractor-owned or joint venture." required>
            <select id="tr-owner" value={draft.contractorId ?? ''} onChange={(e) => setDraft({ ...draft, contractorId: e.target.value || null })}>
              <option value="">CDA (authority-owned)</option>
              {state.contractors.map((c) => <option key={c.id} value={c.id}>{c.name} · {humanize(c.operatingType)}</option>)}
            </select>
          </Field>
        </div>

        <div className="capacity-editor mt-3">
          <div className="capacity-editor-head">
            <div><strong>Truck payload capacity</strong><small>This is the vehicle’s own carrying capacity. It is separate from container capacities at collection points.</small></div>
            <label className="checkbox-row"><input type="checkbox" checked={!capacityKnown} onChange={(e) => { setCapacityKnown(!e.target.checked); if (e.target.checked) setDraft({ ...draft, capacityValue: null }) }} /> Capacity not yet confirmed</label>
          </div>
          {capacityKnown ? (
            <div className="form-grid">
              <Field label="Capacity value" htmlFor="tr-cap" error={errors.capacityValue} required><input id="tr-cap" type="number" min={0} step="0.1" value={draft.capacityValue ?? ''} onChange={(e) => setDraft({ ...draft, capacityValue: e.target.value === '' ? null : Number(e.target.value) })} placeholder="e.g. 9" /></Field>
              <Field label="Capacity unit" htmlFor="tr-unit" error={errors.capacityUnit} required>
                <select id="tr-unit" value={draft.capacityUnit ?? 'm3'} onChange={(e) => setDraft({ ...draft, capacityUnit: e.target.value as TruckDraft['capacityUnit'] })}>
                  <option value="m3">Cubic metres (m³)</option><option value="tonne">Tonnes (t)</option><option value="other">Other unit</option>
                </select>
              </Field>
            </div>
          ) : <InlineNotice tone="warning">The truck will be saved with no capacity. Route planning will show “Capacity data missing / check required” and block confirmation until a capacity is recorded in the same unit as the load.</InlineNotice>}
        </div>

        <div className="form-grid mt-3">
          <Field label="Availability" htmlFor="tr-avail" required>
            <select id="tr-avail" value={draft.availability} onChange={(e) => setDraft({ ...draft, availability: e.target.value as TruckEntity['availability'] })}>
              {AVAILABILITIES.map((a) => <option key={a} value={a}>{humanize(a)}</option>)}
            </select>
          </Field>
          <Field label="Operational status" htmlFor="tr-op" required>
            <select id="tr-op" value={draft.operationalStatus} onChange={(e) => setDraft({ ...draft, operationalStatus: e.target.value as TruckEntity['operationalStatus'] })}>
              {OP_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
            </select>
          </Field>
          <Field label="Assigned start location" htmlFor="tr-start" error={errors.startLocationLabel} className="span-2" hint="Routes begin here. Example: Transport Cell / Depot I-11/1 (demo start)." required><input id="tr-start" value={draft.startLocationLabel} onChange={(e) => setDraft({ ...draft, startLocationLabel: e.target.value })} placeholder="Depot or yard name and reference" /></Field>
          <Field label="Start latitude" htmlFor="tr-lat" error={errors.latitude} required><input id="tr-lat" type="number" step="0.0001" value={draft.latitude} onChange={(e) => setDraft({ ...draft, latitude: Number(e.target.value) })} /></Field>
          <Field label="Start longitude" htmlFor="tr-lng" error={errors.longitude} required><input id="tr-lng" type="number" step="0.0001" value={draft.longitude} onChange={(e) => setDraft({ ...draft, longitude: Number(e.target.value) })} /></Field>
          <label className="checkbox-row span-2"><input type="checkbox" checked={draft.isSpare} onChange={(e) => setDraft({ ...draft, isSpare: e.target.checked })} /> Register as a spare vehicle <span className="muted">— spare status is recorded for visibility; no penalty or payment calculation is applied.</span></label>
          <Field label="Maintenance / availability notes" htmlFor="tr-notes" error={errors.maintenanceNotes} className="span-2" hint="Required when availability is maintenance or unavailable."><textarea id="tr-notes" value={draft.maintenanceNotes} onChange={(e) => setDraft({ ...draft, maintenanceNotes: e.target.value })} placeholder="Workshop job, document pending, reason for unavailability…" /></Field>
        </div>
      </Modal>
    </>
  )
}
