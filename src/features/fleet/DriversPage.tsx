import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, ArrowUpDown, CalendarDays, CheckCircle2, ChevronDown, ChevronUp, Clock3, Eye, IdCard, Mail, Pencil, Phone,
  Plus, Search, Truck, UserPlus, UserRound, Users,
} from 'lucide-react'
import { useApp } from '../../store/AppStore'
import type { DriverDraft } from '../../store/AppStore'
import type { DriverProfile, DriverShift } from '../../types/domain'
import {
  Avatar, Button, DataRow, DemoDataTag, Drawer, EmptyState, Field, InlineNotice, KpiCard, Modal, PageHeader, SearchBox,
  Segmented, StatusChip, cn, humanize,
} from '../../components/ui'
import { fmtDate, fmtDateTime, pluralize, sortBy } from '../../utils/format'
import type { TableSortDirection } from '../../utils/format'

const DAY = '2026-12-26'

const EMPTY_DRAFT: DriverDraft = {
  fullName: '', phone: '', email: '', employeeCode: '', licenceReference: '', affiliation: 'cda', contractorId: null,
  availability: 'available', assignedTruckId: null, homeAreaId: null, notes: '',
}

const EDITABLE_AVAILABILITIES: DriverProfile['availability'][] = ['available', 'off_duty', 'on_leave', 'inactive']

interface ShiftDraft {
  driverId: string
  shiftDate: string
  startTime: string
  endTime: string
  zoneId: string | null
  notes: string
}

const EMPTY_SHIFT: ShiftDraft = { driverId: '', shiftDate: DAY, startTime: '14:00', endTime: '22:00', zoneId: null, notes: '' }

function shiftHours(start: string, end: string) {
  if (!start || !end) return 0
  return (Number(end.slice(0, 2)) * 60 + Number(end.slice(3, 5)) - Number(start.slice(0, 2)) * 60 - Number(start.slice(3, 5))) / 60
}

export default function DriversPage() {
  const { state, can, saveDriver, setDriverAvailability, assignDriverTruck, saveShift, toast, confirm } = useApp()
  const canManage = can('drivers.manage')
  const canRoster = can('drivers.manage') || can('tasks.manage')
  const [tab, setTab] = useState<'register' | 'roster'>('register')

  /* ------------------------------- register tab ------------------------------ */
  const [query, setQuery] = useState('')
  const [affiliationFilter, setAffiliationFilter] = useState('all')
  const [availabilityFilter, setAvailabilityFilter] = useState('all')
  const [sortKey, setSortKey] = useState<'name' | 'code' | 'availability' | 'affiliation'>('name')
  const [sortDir, setSortDir] = useState<TableSortDirection>('asc')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [truckChoice, setTruckChoice] = useState('')
  const [modal, setModal] = useState<{ open: boolean; id?: string }>({ open: false })
  const [draft, setDraft] = useState<DriverDraft>(EMPTY_DRAFT)
  const [errors, setErrors] = useState<Record<string, string>>({})

  /* -------------------------------- roster tab ------------------------------- */
  const [rosterDate, setRosterDate] = useState<string>('all')
  const [shiftModal, setShiftModal] = useState<{ open: boolean; id?: string }>({ open: false })
  const [shiftDraft, setShiftDraft] = useState<ShiftDraft>(EMPTY_SHIFT)
  const [shiftError, setShiftError] = useState('')

  const userById = useMemo(() => new Map(state.users.map((u) => [u.id, u])), [state.users])
  const truckById = useMemo(() => new Map(state.trucks.map((t) => [t.id, t])), [state.trucks])
  const areaById = useMemo(() => new Map(state.areas.map((a) => [a.id, a])), [state.areas])
  const zoneById = useMemo(() => new Map(state.zones.map((z) => [z.id, z])), [state.zones])
  const contractorById = useMemo(() => new Map(state.contractors.map((c) => [c.id, c])), [state.contractors])
  const driverById = useMemo(() => new Map(state.drivers.map((d) => [d.id, d])), [state.drivers])
  const driverOfUser = (userId: string) => state.drivers.find((d) => d.userId === userId)
  const truckOfDriver = (driver: DriverProfile) => (driver.assignedTruckId ? truckById.get(driver.assignedTruckId) ?? null : null)
  const driverName = (driver: DriverProfile) => userById.get(driver.userId)?.fullName ?? 'Unnamed driver'
  const driverEmail = (driver: DriverProfile) => userById.get(driver.userId)?.email ?? '—'

  const selected = selectedId ? driverById.get(selectedId) ?? null : null
  useEffect(() => {
    setTruckChoice(selected?.assignedTruckId ?? '')
  }, [selectedId, selected?.assignedTruckId])

  const affiliations = (driver: DriverProfile) => {
    if (driver.affiliation === 'cda') return 'CDA (authority)'
    const contractor = driver.contractorId ? contractorById.get(driver.contractorId) : null
    return contractor ? contractor.name.replace(' (demo JV)', '').replace(' (demo)', '') : humanize(driver.affiliation)
  }

  const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(key); setSortDir('asc') }
  }
  const sortIcon = (key: typeof sortKey) => sortKey === key ? (sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : <ArrowUpDown size={11} />

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const rows = state.drivers.filter((d) => {
      if (affiliationFilter !== 'all' && d.affiliation !== affiliationFilter) return false
      if (availabilityFilter !== 'all' && d.availability !== availabilityFilter) return false
      if (!q) return true
      const truck = truckOfDriver(d)
      return `${driverName(d)} ${d.employeeCode} ${d.phone} ${driverEmail(d)} ${affiliations(d)} ${truck?.vehicleCode ?? ''}`.toLowerCase().includes(q)
    })
    return sortBy(rows, (d) => {
      switch (sortKey) {
        case 'code': return d.employeeCode
        case 'availability': return d.availability
        case 'affiliation': return d.affiliation
        default: return driverName(d)
      }
    }, sortDir)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.drivers, query, affiliationFilter, availabilityFilter, sortKey, sortDir, userById, truckById, contractorById])

  const openRegister = () => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to register drivers.'); return }
    setDraft(EMPTY_DRAFT)
    setErrors({})
    setModal({ open: true })
  }

  const openEdit = (driver: DriverProfile) => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to edit drivers.'); return }
    const user = userById.get(driver.userId)
    setDraft({
      fullName: user?.fullName ?? '', phone: driver.phone, email: user?.email ?? '', employeeCode: driver.employeeCode,
      licenceReference: driver.licenceReferenceMasked === 'Not recorded' ? '' : driver.licenceReferenceMasked, affiliation: driver.affiliation,
      contractorId: driver.contractorId, availability: driver.availability, assignedTruckId: driver.assignedTruckId,
      homeAreaId: driver.homeAreaId, notes: driver.notes ?? '',
    })
    setErrors({})
    setModal({ open: true, id: driver.id })
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!draft.fullName.trim()) e.fullName = 'Full name is required.'
    if (!draft.phone.trim() || draft.phone.trim().length < 7) e.phone = 'Enter a contact phone number (at least 7 characters).'
    if (!draft.email.trim()) e.email = 'Email is required — it becomes the driver’s demo sign-in identity.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) e.email = 'Enter a valid email address.'
    else if (state.users.some((u) => u.email.toLowerCase() === draft.email.trim().toLowerCase() && driverOfUser(u.id)?.id !== modal.id)) e.email = 'That email is already linked to another user.'
    if (!draft.employeeCode.trim()) e.employeeCode = 'Employee code is required.'
    else if (state.drivers.some((d) => d.employeeCode.toUpperCase() === draft.employeeCode.trim().toUpperCase() && d.id !== modal.id)) e.employeeCode = 'That employee code is already in the register.'
    if (!draft.licenceReference.trim()) e.licenceReference = 'Record the masked licence reference (never the full licence number).'
    if (draft.affiliation !== 'cda' && !draft.contractorId) e.contractorId = 'Choose the contractor for a contractor or joint-venture driver.'
    if (draft.assignedTruckId) {
      const truck = truckById.get(draft.assignedTruckId)
      const holder = state.drivers.find((d) => d.id !== modal.id && d.assignedTruckId === draft.assignedTruckId)
      if (truck && ['maintenance', 'unavailable'].includes(truck.availability)) e.assignedTruckId = `${truck.vehicleCode} is currently ${humanize(truck.availability).toLowerCase()}. Return it to service before linking it to this driver.`
      else if (holder && holder.id !== driverOfUser(state.trucks.find((t) => t.id === draft.assignedTruckId)?.assignedDriverId ?? '')?.id) e.assignedTruckId = `${truck?.vehicleCode ?? 'That truck'} is already linked to ${driverName(holder)}. End that link in the driver drawer first.`
    }
    return e
  }

  const submit = () => {
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) return
    const payload: DriverDraft = {
      ...draft,
      fullName: draft.fullName.trim(), phone: draft.phone.trim(), email: draft.email.trim().toLowerCase(), employeeCode: draft.employeeCode.trim().toUpperCase(),
      licenceReference: draft.licenceReference.trim(), contractorId: draft.affiliation === 'cda' ? null : draft.contractorId, notes: draft.notes.trim(), homeAreaId: draft.homeAreaId || null,
      assignedTruckId: draft.assignedTruckId || null,
    }
    const result = saveDriver(payload, modal.id)
    if (!result.ok) { toast('danger', 'Could not save driver', result.error); return }
    toast('success', modal.id ? 'Driver profile updated' : 'Driver registered', `${payload.fullName} · ${payload.employeeCode} · ${humanize(payload.availability)}.`)
    if (modal.id) setSelectedId(modal.id)
    setModal({ open: false, id: modal.id })
  }

  const changeAvailability = (driver: DriverProfile, availability: DriverProfile['availability']) => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to change driver availability.'); return }
    const apply = () => {
      const result = setDriverAvailability(driver.id, availability)
      if (!result.ok) { toast('danger', 'Could not change availability', result.error); return }
      toast('success', 'Driver availability updated', `${driverName(driver)} → ${humanize(availability)}.`)
    }
    if (availability === 'on_leave' || availability === 'inactive') {
      confirm({
        title: availability === 'inactive' ? `Mark ${driverName(driver)} inactive?` : `Put ${driverName(driver)} on leave?`,
        message: availability === 'inactive'
          ? 'An inactive driver is excluded from new task allocations. History and rosters are kept.'
          : 'Leave status excludes the driver from new allocations until they are set back to available.',
        confirmLabel: availability === 'inactive' ? 'Mark inactive' : 'Record leave', tone: 'danger', onConfirm: apply,
      })
    } else apply()
  }

  const applyTruckLink = (driver: DriverProfile, truckId: string | null) => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to link trucks.'); return }
    if (truckId) {
      const truck = truckById.get(truckId)
      const holder = state.drivers.find((d) => d.id !== driver.id && d.assignedTruckId === truckId)
      if (truck && ['maintenance', 'unavailable'].includes(truck.availability)) { toast('warning', 'Truck not in service', `${truck.vehicleCode} is ${humanize(truck.availability).toLowerCase()}. Pick an in-service truck or return it to available first.`); return }
      if (holder) { toast('warning', 'Truck already linked', `${truck?.vehicleCode ?? 'That truck'} is linked to ${driverName(holder)}. Open that driver and end the link first.`); return }
      if (truck?.availability === 'assigned' && truck.assignedDriverId !== driver.id) { toast('warning', 'Truck on an active assignment', `${truck.vehicleCode} is working an active task. Complete or reassign the task before changing its regular driver link.`); return }
    }
    const run = () => {
      const result = assignDriverTruck(driver.id, truckId)
      if (!result.ok) { toast('danger', 'Could not update truck link', result.error); return }
      toast('success', truckId ? 'Truck link updated' : 'Truck link removed', truckId ? `${driverName(driver)} ↔ ${truckById.get(truckId)?.vehicleCode}.` : `${driverName(driver)} no longer has a regular truck link.`)
    }
    if (!truckId) confirm({ title: `Remove ${driverName(driver)}’s truck link?`, message: 'The driver keeps their record and history. They will show as having no linked truck until one is assigned.', confirmLabel: 'Remove link', tone: 'danger', onConfirm: run })
    else run()
  }

  /* --------------------------------- roster --------------------------------- */

  const shiftDates = useMemo(() => Array.from(new Set(state.driverShifts.map((s) => s.shiftDate))).sort((a, b) => b.localeCompare(a)), [state.driverShifts])

  const rosterRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...state.driverShifts]
      .filter((s) => {
        if (rosterDate !== 'all' && s.shiftDate !== rosterDate) return false
        if (!q) return true
        const driver = driverById.get(s.driverId)
        return `${driver ? driverName(driver) : ''} ${driver?.employeeCode ?? ''} ${s.notes ?? ''} ${s.shiftStatus}`.toLowerCase().includes(q)
      })
      .sort((a, b) => `${b.shiftDate}T${b.startTime}`.localeCompare(`${a.shiftDate}T${a.startTime}`))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.driverShifts, rosterDate, query, driverById, userById])

  const rosterDay = rosterDate === 'all' ? DAY : rosterDate

  const openShift = (shift?: DriverShift) => {
    if (!canRoster) { toast('warning', 'Supervisor or administrator role required', 'Switch to a demo role that can roster shifts.'); return }
    setShiftError('')
    if (shift) {
      setShiftDraft({ driverId: shift.driverId, shiftDate: shift.shiftDate, startTime: shift.startTime, endTime: shift.endTime, zoneId: shift.zoneId, notes: shift.notes ?? '' })
      setShiftModal({ open: true, id: shift.id })
    } else {
      setShiftDraft({ ...EMPTY_SHIFT, driverId: state.drivers.find((d) => d.employmentStatus === 'active')?.id ?? '' })
      setShiftModal({ open: true })
    }
  }

  const shiftPreviewHours = shiftHours(shiftDraft.startTime, shiftDraft.endTime)

  const submitShift = () => {
    setShiftError('')
    if (!shiftDraft.driverId) { setShiftError('Choose a driver for this shift.'); return }
    if (!shiftDraft.shiftDate || !shiftDraft.startTime || !shiftDraft.endTime) { setShiftError('Shift date, start time and end time are required.'); return }
    if (shiftDraft.endTime <= shiftDraft.startTime) { setShiftError('End time must be after start time.'); return }
    if (shiftPreviewHours > state.policy.shiftLimitHours) {
      setShiftError(`This shift is ${shiftPreviewHours.toFixed(1)} hours. The configurable demo policy note is ${state.policy.shiftLimitHours} hours; adjust the roster or policy before saving.`)
      return
    }
    if (rosterDate === 'all') setRosterDate(shiftDraft.shiftDate)
    const result = saveShift({ ...shiftDraft, notes: shiftDraft.notes.trim(), zoneId: shiftDraft.zoneId || null }, shiftModal.id)
    if (!result.ok) { setShiftError(result.error); return }
    toast('success', shiftModal.id ? 'Shift updated' : 'Shift scheduled', `${driverName(driverById.get(shiftDraft.driverId)!)} · ${shiftDraft.shiftDate} ${shiftDraft.startTime}–${shiftDraft.endTime}.`)
    setShiftModal({ open: false })
  }

  /* ------------------------------ derived numbers ---------------------------- */

  const total = state.drivers.length
  const availableCount = state.drivers.filter((d) => d.availability === 'available').length
  const assignedCount = state.drivers.filter((d) => d.availability === 'assigned').length
  const awayCount = state.drivers.filter((d) => ['on_leave', 'off_duty', 'inactive'].includes(d.availability)).length

  const selectedUser = selected ? userById.get(selected.userId) : null
  const selectedTruck = selected ? truckOfDriver(selected) : null
  const selectedHomeArea = selected?.homeAreaId ? areaById.get(selected.homeAreaId) : null
  const selectedAssignment = selected ? state.assignments.find((a) => a.driverId === selected.id && ['assigned', 'active'].includes(a.assignmentStatus)) : undefined
  const selectedTask = selectedAssignment ? state.tasks.find((t) => t.id === selectedAssignment.taskId) : undefined
  const selectedPlan = selectedTask ? [...state.routePlans].reverse().find((r) => r.taskId === selectedTask.id && !['cancelled'].includes(r.routeStatus)) : undefined
  const selectedShifts = selected ? state.driverShifts.filter((s) => s.driverId === selected.id).sort((a, b) => `${b.shiftDate}T${b.startTime}`.localeCompare(`${a.shiftDate}T${a.startTime}`)) : []
  const selectedRuns = selected ? state.assignments.filter((a) => a.driverId === selected.id && a.assignmentStatus === 'completed').map((a) => ({ asg: a, task: state.tasks.find((t) => t.id === a.taskId), truck: truckById.get(a.truckId), records: state.collectionRecords.filter((r) => r.taskId === a.taskId) })).sort((a, b) => (b.asg.assignedAt).localeCompare(a.asg.assignedAt)) : []

  const linkableTrucks = state.trucks.filter((t) => !['maintenance', 'unavailable'].includes(t.availability) || t.id === selected?.assignedTruckId)

  return (
    <>
      <PageHeader
        eyebrow="Module 05 · People & rosters"
        title="Driver Management"
        description="Maintain demo driver profiles, masked licence references, contractor affiliation, availability, truck links and the daily shift roster. Driver availability changes here feed task allocation; route outcomes recorded by the assigned driver show in Collection Monitoring."
        actions={<><DemoDataTag /><Button variant="primary" icon={<UserPlus size={16} />} disabled={!canManage} onClick={openRegister}>Register driver</Button></>}
      />

      {!canManage ? <div className="mb-4"><InlineNotice tone="info" title="Read-only for your demo role">The driver register and roster are visible here. Registering drivers, changing availability, linking trucks or editing shifts requires the Authority / Admin demo role.</InlineNotice></div> : null}

      <div className="kpi-grid">
        <KpiCard label="Drivers in register" value={total} hint="Demo profiles linked to driver users" icon={<Users size={16} />} />
        <KpiCard label="Available" value={availableCount} hint="Can be allocated to a task" tone="teal" icon={<CheckCircle2 size={16} />} />
        <KpiCard label="On assignment" value={assignedCount} hint="Linked to an active or dispatched task" tone="blue" icon={<Truck size={16} />} />
        <KpiCard label="Leave / off duty" value={awayCount} hint="Excluded from new allocations" tone={awayCount ? 'amber' : 'slate'} icon={<CalendarDays size={16} />} />
      </div>

      <div className="filter-bar">
        <Segmented
          value={tab}
          onChange={setTab}
          ariaLabel="Driver management view"
          options={[{ value: 'register', label: 'Driver register', count: state.drivers.length }, { value: 'roster', label: 'Shift roster', count: state.driverShifts.length }]}
        />
        <SearchBox value={query} onChange={setQuery} placeholder={tab === 'register' ? 'Search driver, code, phone, affiliation…' : 'Search roster by driver or status…'} ariaLabel="Search drivers or roster" />
        {tab === 'register' ? (
          <>
            <select value={affiliationFilter} onChange={(e) => setAffiliationFilter(e.target.value)} aria-label="Filter by affiliation">
              <option value="all">All affiliations</option>
              <option value="cda">CDA (authority)</option>
              <option value="contractor">Contractor</option>
              <option value="joint_venture">Joint venture</option>
            </select>
            <select value={availabilityFilter} onChange={(e) => setAvailabilityFilter(e.target.value)} aria-label="Filter by availability">
              <option value="all">All availability</option>
              {['available', 'assigned', 'off_duty', 'on_leave', 'inactive'].map((a) => <option key={a} value={a}>{humanize(a)}</option>)}
            </select>
            <select value={sortKey} onChange={(e) => setSortKey(e.target.value as typeof sortKey)} aria-label="Sort drivers">
              <option value="name">Sort: Driver name</option>
              <option value="code">Sort: Employee code</option>
              <option value="availability">Sort: Availability</option>
              <option value="affiliation">Sort: Affiliation</option>
            </select>
            <button type="button" className="icon-btn" aria-label={sortDir === 'asc' ? 'Sort descending' : 'Sort ascending'} title={sortDir === 'asc' ? 'Ascending' : 'Descending'} onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}><ArrowUpDown size={15} style={sortDir === 'desc' ? { transform: 'scaleY(-1)' } : undefined} /></button>
            <span className="filter-count">{filtered.length} of {total} drivers</span>
          </>
        ) : (
          <>
            <select value={rosterDate} onChange={(e) => setRosterDate(e.target.value)} aria-label="Filter roster by date">
              <option value="all">All roster dates</option>
              <option value={DAY}>Today · 26 Dec 2026</option>
              {shiftDates.filter((d) => d !== DAY).map((d) => <option key={d} value={d}>{fmtDate(d)}</option>)}
            </select>
            <span className="filter-count">{rosterRows.length} shift{rosterRows.length === 1 ? '' : 's'} · policy limit {state.policy.shiftLimitHours} h</span>
            <Button variant="primary" size="sm" icon={<Plus size={15} />} disabled={!canRoster} onClick={() => openShift()}>Schedule shift</Button>
          </>
        )}
      </div>

      {tab === 'register' ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th><button type="button" onClick={() => toggleSort('name')}>Driver {sortIcon('name')}</button></th>
                <th>Contact</th>
                <th><button type="button" onClick={() => toggleSort('affiliation')}>Affiliation {sortIcon('affiliation')}</button></th>
                <th>Truck link</th>
                <th>Home area</th>
                <th><button type="button" onClick={() => toggleSort('availability')}>Availability {sortIcon('availability')}</button></th>
                <th className="cell-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => {
                const truck = truckOfDriver(d)
                return (
                  <tr key={d.id} className={cn('clickable', selectedId === d.id && 'selected')} onClick={() => setSelectedId(d.id)}>
                    <td>
                      <span className="person-cell">
                        <Avatar name={driverName(d)} size="sm" />
                        <span className="cell-strong"><strong>{driverName(d)}</strong><small><span className="mono">{d.employeeCode}</span> · {d.licenceReferenceMasked}</small></span>
                      </span>
                    </td>
                    <td><span className="cell-strong"><strong>{d.phone}</strong><small>{driverEmail(d)}</small></span></td>
                    <td>{affiliations(d)}</td>
                    <td>{truck ? <span className="cell-strong"><strong>{truck.vehicleCode}</strong><small>{humanize(truck.vehicleType)}</small></span> : <span className="muted">No linked truck</span>}</td>
                    <td>{d.homeAreaId ? areaById.get(d.homeAreaId)?.name ?? '—' : <span className="muted">Not set</span>}</td>
                    <td><StatusChip status={d.availability} /></td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="cell-actions">
                        <button type="button" className="icon-btn" aria-label={`View ${driverName(d)}`} title="Open driver profile" onClick={() => setSelectedId(d.id)}><Eye size={15} /></button>
                        <button type="button" className="icon-btn" aria-label={`Edit ${driverName(d)}`} title={canManage ? 'Edit driver' : 'Administrator demo role required'} disabled={!canManage} onClick={() => openEdit(d)}><Pencil size={15} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!filtered.length ? <div className="table-empty"><EmptyState icon={<Users size={22} />} title="No drivers match" message="Adjust the search, affiliation or availability filter — or register a new driver." action={<Button variant="secondary" size="sm" onClick={() => { setQuery(''); setAffiliationFilter('all'); setAvailabilityFilter('all') }}>Clear filters</Button>} /></div> : null}
        </div>
      ) : (
        <>
          <div className="roster-strip" aria-label="Driver roster at a glance">
            {state.drivers.map((d) => {
              const shiftsToday = state.driverShifts.filter((s) => s.driverId === d.id && s.shiftDate === rosterDay && s.shiftStatus !== 'cancelled').sort((a, b) => a.startTime.localeCompare(b.startTime))
              return (
                <button key={d.id} type="button" className={cn('roster-driver', selectedId === d.id && 'selected')} onClick={() => { setSelectedId(d.id); setTab('register') }}>
                  <span className="roster-driver-top">
                    <Avatar name={driverName(d)} size="sm" tone={d.availability === 'available' ? 'teal' : d.availability === 'assigned' ? 'slate' : 'amber'} />
                    <span><strong>{driverName(d)}</strong><small>{d.employeeCode} · {rosterDay === DAY ? 'Today' : fmtDate(rosterDay)}</small></span>
                    <StatusChip status={d.availability} />
                  </span>
                  {shiftsToday.length ? shiftsToday.map((s) => (
                    <span key={s.id} className="roster-driver-shift"><Clock3 size={13} /> {s.startTime}–{s.endTime} <em>{s.shiftStatus === 'leave' ? 'On leave' : `${s.plannedHours} h`}</em><b>{s.zoneId ? zoneById.get(s.zoneId)?.name : 'Any zone'}</b></span>
                  )) : <span className="roster-driver-shift roster-driver-empty">No shift rostered for this day</span>}
                </button>
              )
            })}
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Date</th><th>Driver</th><th>Shift window</th><th>Planned hours</th><th>Zone</th><th>Status</th><th>Notes</th><th className="cell-right">Actions</th></tr>
              </thead>
              <tbody>
                {rosterRows.map((s) => {
                  const driver = driverById.get(s.driverId)
                  return (
                    <tr key={s.id}>
                      <td className="nowrap">{s.shiftDate === DAY ? <strong>Today</strong> : fmtDate(s.shiftDate)}<br /><small className="muted">{s.shiftDate}</small></td>
                      <td>{driver ? <span className="cell-strong"><strong>{driverName(driver)}</strong><small>{driver.employeeCode}</small></span> : <span className="muted">Unknown driver</span>}</td>
                      <td className="mono nowrap">{s.startTime}–{s.endTime}</td>
                      <td>{s.shiftStatus === 'leave' ? <span className="muted">—</span> : `${s.plannedHours} h`}</td>
                      <td>{s.zoneId ? zoneById.get(s.zoneId)?.name ?? '—' : <span className="muted">Any zone</span>}</td>
                      <td>{s.shiftStatus === 'scheduled' ? <StatusChip label="Scheduled" tone="blue" icon={<Clock3 size={13} />} /> : <StatusChip status={s.shiftStatus} />}</td>
                      <td className="cell-wrap">{s.notes ?? <span className="muted">—</span>}</td>
                      <td>
                        <div className="cell-actions">
                          <button type="button" className="icon-btn" aria-label="Edit shift" title={canRoster ? 'Edit shift' : 'Roster permission required'} disabled={!canRoster} onClick={() => openShift(s)}><Pencil size={15} /></button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!rosterRows.length ? <div className="table-empty"><EmptyState icon={<CalendarDays size={22} />} title="No shifts rostered" message="No roster entries match this date or search. Schedule a shift for an active driver." action={<Button variant="primary" size="sm" icon={<Plus size={15} />} disabled={!canRoster} onClick={() => openShift()}>Schedule shift</Button>} /></div> : null}
          </div>
          <p className="helper-text">Roster rule (demo policy): shifts must end after they start and fit within {state.policy.shiftLimitHours} hours; a driver cannot hold overlapping active or scheduled shifts on the same date. Save conflicts are checked again when you save.</p>
        </>
      )}

      {/* ------------------------------- profile drawer ------------------------------ */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        eyebrow="Driver profile"
        title={selected ? `${driverName(selected)} · ${selected.employeeCode}` : ''}
        width="lg"
        footer={selected ? (
          <>
            {selected.availability !== 'assigned' ? EDITABLE_AVAILABILITIES.filter((a) => a !== selected.availability).map((a) => (
              <Button key={a} variant={a === 'available' ? 'primary' : a === 'inactive' ? 'danger' : 'secondary'} disabled={!canManage} onClick={() => changeAvailability(selected, a)}>
                {a === 'available' ? 'Set available' : a === 'off_duty' ? 'Set off duty' : a === 'on_leave' ? 'Put on leave' : 'Mark inactive'}
              </Button>
            )) : null}
            <Button variant="secondary" icon={<Pencil size={15} />} disabled={!canManage} onClick={() => openEdit(selected)}>Edit profile</Button>
          </>
        ) : undefined}
      >
        {selected ? (
          <>
            <div className="drawer-summary">
              <div className="row row-wrap gap-2">
                <StatusChip status={selected.availability} />
                <StatusChip status={selected.employmentStatus} />
                <StatusChip label={selected.affiliation === 'cda' ? 'CDA driver' : selected.affiliation === 'joint_venture' ? 'Joint venture' : 'Contractor'} tone="slate" />
              </div>
              <p>{selected.notes ?? 'No notes recorded for this demo driver.'}</p>
            </div>

            {selected.availability === 'assigned' ? <div className="mb-3"><InlineNotice tone="info">Availability is set to <strong>Assigned</strong> because this driver holds an active task. Complete or release the task before changing availability.</InlineNotice></div> : null}

            <div className="detail-section">
              <h3>Driver record</h3>
              <dl className="data-list">
                <DataRow label="Linked user">{selectedUser ? `${selectedUser.fullName} · ${selectedUser.email}` : 'User record not found'}</DataRow>
                <DataRow label="Phone"><span className="row gap-1"><Phone size={13} /> {selected.phone}</span></DataRow>
                <DataRow label="Sign-in email"><span className="row gap-1"><Mail size={13} /> {driverEmail(selected)}</span></DataRow>
                <DataRow label="Employee code"><span className="mono">{selected.employeeCode}</span></DataRow>
                <DataRow label="Licence reference (masked)"><span className="row gap-1"><IdCard size={13} /> <span className="mono">{selected.licenceReferenceMasked}</span></span></DataRow>
                <DataRow label="Affiliation">{affiliations(selected)}</DataRow>
                <DataRow label="Home area">{selectedHomeArea ? selectedHomeArea.name : 'Not set'}</DataRow>
                <DataRow label="Linked truck">{selectedTruck ? `${selectedTruck.vehicleCode} · ${humanize(selectedTruck.vehicleType)} · ${humanize(selectedTruck.availability)}` : 'No linked truck'}</DataRow>
                <DataRow label="Current task">{selectedTask ? `${selectedTask.taskReference} · ${selectedTask.taskTitle}` : 'None active'}</DataRow>
                <DataRow label="Active route">{selectedPlan ? `Version ${selectedPlan.versionNumber} · ${humanize(selectedPlan.routeStatus)} · ${selectedPlan.stops.length} stops` : 'No route on record'}</DataRow>
                <DataRow label="Profile since">{fmtDate(selected.createdAt)}</DataRow>
              </dl>
            </div>

            <div className="detail-section">
              <h3>Truck link</h3>
              <p className="helper-text">A regular truck link records who normally drives which vehicle. It does not reserve the truck: availability for a task is confirmed during allocation.</p>
              <div className="link-editor">
                <label htmlFor="drv-truck-link">Linked truck</label>
                <select id="drv-truck-link" value={truckChoice} disabled={!canManage} onChange={(e) => setTruckChoice(e.target.value)}>
                  <option value="">No linked truck</option>
                  {linkableTrucks.map((t) => (
                    <option key={t.id} value={t.id}>{t.vehicleCode} · {humanize(t.vehicleType)} · {t.capacityValue === null ? 'capacity not confirmed' : `${t.capacityValue} ${t.capacityUnit === 'm3' ? 'm³' : t.capacityUnit}`} · {humanize(t.availability)}</option>
                  ))}
                </select>
                <Button variant="primary" icon={<Truck size={15} />} disabled={!canManage || truckChoice === (selected.assignedTruckId ?? '')} onClick={() => applyTruckLink(selected, truckChoice || null)}>{truckChoice ? 'Save truck link' : 'Remove truck link'}</Button>
              </div>
              {selectedTruck ? <p className="helper-text">Currently linked to <strong>{selectedTruck.vehicleCode}</strong> ({selectedTruck.registrationNumber}). {selectedTruck.capacityValue === null ? 'This truck has no confirmed payload capacity yet.' : `Own payload capacity: ${selectedTruck.capacityValue} ${selectedTruck.capacityUnit === 'm3' ? 'm³' : selectedTruck.capacityUnit}.`}</p> : <p className="helper-text">This driver has no regular truck. They can still be allocated any compatible available truck during task assignment.</p>}
            </div>

            <div className="detail-section">
              <h3>Shift roster</h3>
              {selectedShifts.length ? (
                <div className="table-wrap">
                  <table className="data-table compact-table">
                    <thead><tr><th>Date</th><th>Window</th><th>Hours</th><th>Status</th><th>Notes</th></tr></thead>
                    <tbody>
                      {selectedShifts.map((s) => (
                        <tr key={s.id}>
                          <td className="nowrap">{s.shiftDate === DAY ? 'Today' : fmtDate(s.shiftDate, false)}</td>
                          <td className="mono nowrap">{s.startTime}–{s.endTime}</td>
                          <td>{s.shiftStatus === 'leave' ? '—' : `${s.plannedHours} h`}</td>
                          <td>{s.shiftStatus === 'scheduled' ? <StatusChip label="Scheduled" tone="blue" icon={<Clock3 size={13} />} /> : <StatusChip status={s.shiftStatus} />}</td>
                          <td className="cell-wrap">{s.notes ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="helper-text">No shifts rostered for this driver yet.</p>}
            </div>

            <div className="detail-section">
              <h3>Run history</h3>
              {selectedRuns.length ? (
                <div className="stack stack-2">
                  {selectedRuns.map(({ asg, task, truck, records }) => {
                    const done = records.filter((r) => r.outcome === 'completed').length
                    const issues = records.length - done
                    return (
                      <div key={asg.id} className="history-row">
                        <div className="row row-between gap-2">
                          <strong>{task?.taskReference ?? 'Task'} · {task?.taskTitle ?? 'Unknown task'}</strong>
                          <span className="muted mono">{fmtDate(asg.assignedAt, false)}</span>
                        </div>
                        <div className="row row-wrap gap-2 mt-1">
                          <StatusChip status="completed" label="Run completed" />
                          {truck ? <StatusChip label={truck.vehicleCode} tone="slate" icon={<Truck size={13} />} /> : null}
                          <span className="muted">{pluralize(records.length, 'stop record')} · {done} completed{issues ? ` · ${issues} with exception` : ''}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : <p className="helper-text">No completed runs are recorded for this demo driver yet. Completed runs appear here once every stop on the task has an outcome.</p>}
            </div>

            <div className="detail-section">
              <h3>Audit trail</h3>
              <div className="timeline">
                {state.auditLogs.filter((a) => a.entityId === selected.id || a.entityId === selected.userId || (a.entityType === 'truck_driver_assignment' && a.details.includes(selected.employeeCode)) || (a.entityType === 'driver_shift' && selectedShifts.some((s) => s.id === a.entityId))).slice(0, 8).map((a) => (
                  <div key={a.id} className="timeline-item"><strong>{a.action}</strong><span>{a.details} · {a.actorName}</span><time>{fmtDateTime(a.createdAt)}</time></div>
                ))}
                {!state.auditLogs.some((a) => a.entityId === selected.id || a.entityId === selected.userId || (a.entityType === 'truck_driver_assignment' && a.details.includes(selected.employeeCode))) && !selectedShifts.some((s) => state.auditLogs.some((a) => a.entityId === s.id)) ? <p className="helper-text">No audit entries for this seeded driver yet.</p> : null}
              </div>
            </div>
          </>
        ) : null}
      </Drawer>

      {/* ------------------------------ register modal ----------------------------- */}
      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        size="lg"
        eyebrow="Driver Management"
        title={modal.id ? `Edit ${draft.fullName || 'driver'}` : 'Register a driver'}
        description="Create the demo driver profile and linked driver user. Only a masked licence reference is stored — never a full licence number."
        footer={<><Button variant="secondary" onClick={() => setModal({ open: false })}>Cancel</Button><Button variant="primary" icon={<CheckCircle2 size={16} />} onClick={submit}>{modal.id ? 'Save driver' : 'Register driver'}</Button></>}
      >
        <div className="form-grid">
          <Field label="Full name" htmlFor="dv-name" error={errors.fullName} required><input id="dv-name" value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} placeholder="e.g. Usman Ghani" /></Field>
          <Field label="Employee code" htmlFor="dv-code" error={errors.employeeCode} hint="Example: EMP-107" required><input id="dv-code" value={draft.employeeCode} onChange={(e) => setDraft({ ...draft, employeeCode: e.target.value.toUpperCase() })} placeholder="EMP-000" /></Field>
          <Field label="Phone" htmlFor="dv-phone" error={errors.phone} required><input id="dv-phone" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="+92 300 0000000" /></Field>
          <Field label="Email (demo sign-in identity)" htmlFor="dv-email" error={errors.email} hint="Used only as a local demo label; no passwords or real accounts are created." required><input id="dv-email" type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} placeholder="driver@demo.local" /></Field>
          <Field label="Masked licence reference" htmlFor="dv-licence" error={errors.licenceReference} hint="Keep the middle digits masked, e.g. ISB-••••-4821." className="span-2" required><input id="dv-licence" value={draft.licenceReference} onChange={(e) => setDraft({ ...draft, licenceReference: e.target.value })} placeholder="ISB-••••-0000" /></Field>
          <Field label="Affiliation" htmlFor="dv-aff" required>
            <select id="dv-aff" value={draft.affiliation} onChange={(e) => { const affiliation = e.target.value as DriverDraft['affiliation']; setDraft({ ...draft, affiliation, contractorId: affiliation === 'cda' ? null : draft.contractorId ?? state.contractors[0]?.id ?? null }) }}>
              <option value="cda">CDA (authority)</option>
              <option value="contractor">Contractor</option>
              <option value="joint_venture">Joint venture</option>
            </select>
          </Field>
          <Field label="Contractor / operator" htmlFor="dv-contractor" error={errors.contractorId} hint={draft.affiliation === 'cda' ? 'Not required for CDA drivers.' : 'Required for contractor and joint-venture drivers.'}>
            <select id="dv-contractor" value={draft.contractorId ?? ''} disabled={draft.affiliation === 'cda'} onChange={(e) => setDraft({ ...draft, contractorId: e.target.value || null })}>
              <option value="">{draft.affiliation === 'cda' ? 'CDA (authority)' : 'Select contractor…'}</option>
              {state.contractors.map((c) => <option key={c.id} value={c.id}>{c.name} · {humanize(c.operatingType)}</option>)}
            </select>
          </Field>
          <Field label="Availability" htmlFor="dv-avail" hint={draft.availability === 'assigned' ? 'Assigned is managed by task allocation; choose another value to release.' : 'Only available drivers can receive a new task.'} required>
            <select id="dv-avail" value={draft.availability} onChange={(e) => setDraft({ ...draft, availability: e.target.value as DriverProfile['availability'] })}>
              {['available', 'off_duty', 'on_leave', 'inactive', ...(draft.availability === 'assigned' ? ['assigned' as const] : [])].map((a) => <option key={a} value={a}>{humanize(a)}</option>)}
            </select>
          </Field>
          <Field label="Linked truck" htmlFor="dv-truck" error={errors.assignedTruckId} hint="Optional regular vehicle link. Trucks in maintenance or unavailable are hidden.">
            <select id="dv-truck" value={draft.assignedTruckId ?? ''} onChange={(e) => setDraft({ ...draft, assignedTruckId: e.target.value || null })}>
              <option value="">No linked truck</option>
              {state.trucks.filter((t) => !['maintenance', 'unavailable'].includes(t.availability) || t.id === draft.assignedTruckId).map((t) => <option key={t.id} value={t.id}>{t.vehicleCode} · {humanize(t.vehicleType)} · {t.capacityValue === null ? 'capacity not confirmed' : `${t.capacityValue} ${t.capacityUnit === 'm3' ? 'm³' : t.capacityUnit}`} · {humanize(t.availability)}</option>)}
            </select>
          </Field>
          <Field label="Home area" htmlFor="dv-area" hint="Used for context only; drivers can serve any zone.">
            <select id="dv-area" value={draft.homeAreaId ?? ''} onChange={(e) => setDraft({ ...draft, homeAreaId: e.target.value || null })}>
              <option value="">Not set</option>
              {state.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
          <Field label="Notes" htmlFor="dv-notes" className="span-2"><textarea id="dv-notes" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Shift preference, duty notes, restrictions…" /></Field>
        </div>
        {draft.availability === 'inactive' ? <div className="mt-3"><InlineNotice tone="warning">An inactive driver is excluded from new task allocations and marked inactive in the register.</InlineNotice></div> : null}
      </Modal>

      {/* -------------------------------- shift modal ------------------------------- */}
      <Modal
        open={shiftModal.open}
        onClose={() => setShiftModal({ open: false })}
        size="md"
        eyebrow="Shift roster"
        title={shiftModal.id ? 'Edit shift' : 'Schedule a shift'}
        description={`Rostered shifts must fit within the configurable demo policy of ${state.policy.shiftLimitHours} hours and must not overlap another active or scheduled shift for the same driver.`}
        footer={<><Button variant="secondary" onClick={() => setShiftModal({ open: false })}>Cancel</Button><Button variant="primary" icon={<CheckCircle2 size={16} />} onClick={submitShift}>{shiftModal.id ? 'Save shift' : 'Schedule shift'}</Button></>}
      >
        {shiftError ? <div className="mb-3"><InlineNotice tone="danger" title="Shift not saved">{shiftError}</InlineNotice></div> : null}
        <div className="form-grid">
          <Field label="Driver" htmlFor="sh-driver" className="span-2" required>
            <select id="sh-driver" value={shiftDraft.driverId} onChange={(e) => setShiftDraft({ ...shiftDraft, driverId: e.target.value })}>
              <option value="">Select driver…</option>
              {state.drivers.map((d) => <option key={d.id} value={d.id}>{driverName(d)} · {d.employeeCode} · {humanize(d.availability)}</option>)}
            </select>
          </Field>
          <Field label="Shift date" htmlFor="sh-date" hint="Demo day is 26 Dec 2026." required><input id="sh-date" type="date" value={shiftDraft.shiftDate} onChange={(e) => setShiftDraft({ ...shiftDraft, shiftDate: e.target.value })} /></Field>
          <Field label="Zone" htmlFor="sh-zone" hint="Optional — shifts can cover any zone.">
            <select id="sh-zone" value={shiftDraft.zoneId ?? ''} onChange={(e) => setShiftDraft({ ...shiftDraft, zoneId: e.target.value || null })}>
              <option value="">Any zone</option>
              {state.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </Field>
          <Field label="Start time" htmlFor="sh-start" required><input id="sh-start" type="time" value={shiftDraft.startTime} onChange={(e) => setShiftDraft({ ...shiftDraft, startTime: e.target.value })} /></Field>
          <Field label="End time" htmlFor="sh-end" hint={shiftPreviewHours > 0 ? `Planned length: ${shiftPreviewHours.toFixed(1)} h of ${state.policy.shiftLimitHours} h policy note.` : 'End time must be after start time.'} required><input id="sh-end" type="time" value={shiftDraft.endTime} onChange={(e) => setShiftDraft({ ...shiftDraft, endTime: e.target.value })} /></Field>
          <Field label="Roster notes" htmlFor="sh-notes" className="span-2"><textarea id="sh-notes" value={shiftDraft.notes} onChange={(e) => setShiftDraft({ ...shiftDraft, notes: e.target.value })} placeholder="e.g. Evening sector rotation; confirm with supervisor before dispatch." /></Field>
        </div>
        {shiftPreviewHours > state.policy.shiftLimitHours ? <div className="mt-3"><InlineNotice tone="warning">This shift is longer than the {state.policy.shiftLimitHours}-hour demo policy note. Shorten it, or change the policy note from the topbar demo settings, before saving.</InlineNotice></div> : null}
        {shiftModal.id ? <div className="mt-3"><InlineNotice tone="neutral">Saving an existing shift updates its date, times, zone and notes. Leave shifts stay marked as leave; scheduled and active statuses are preserved.</InlineNotice></div> : null}
      </Modal>
    </>
  )
}
