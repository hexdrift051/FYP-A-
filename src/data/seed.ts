import type {
  AppState,
  Area,
  AuditLog,
  CitizenReport,
  CollectionPoint,
  CollectionRecord,
  CollectionTask,
  DriverProfile,
  DriverShift,
  Facility,
  PointsLedgerEntry,
  ReportVerification,
  RoutePlan,
  RouteStop,
  TaskAssignment,
  TaskReportLink,
  TaskStop,
  Truck,
  TruckDriverAssignment,
  User,
  VehicleTelemetry,
  WasteContainer,
  Zone,
} from '../types/domain'
import { computeAllPriorities } from '../services/priority-demo'

export const DEMO_NOW = '2026-12-26T09:30:00.000Z'
export const DEMO_DATE_LABEL = '26 December 2026'
const D = (day: number, time = '09:00') => `2026-12-${String(day).padStart(2, '0')}T${time}:00.000Z`
const N = (month: number, day: number, time = '09:00') =>
  `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${time}:00.000Z`

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

const users: User[] = [
  { id: 'u-res-ayesha', fullName: 'Ayesha Khan', email: 'ayesha@resident.demo', phone: '+92 300 0000101', role: 'resident', accountStatus: 'active', latitude: 33.706, longitude: 73.049, createdAt: N(9, 12), updatedAt: D(25), isDemo: true },
  { id: 'u-res-bilal', fullName: 'Bilal Ahmed', email: 'bilal@resident.demo', phone: '+92 300 0000102', role: 'resident', accountStatus: 'active', latitude: 33.694, longitude: 73.068, createdAt: N(9, 14), updatedAt: D(25), isDemo: true },
  { id: 'u-res-fatima', fullName: 'Fatima Noor', email: 'fatima@resident.demo', phone: '+92 300 0000103', role: 'resident', accountStatus: 'active', latitude: 33.667, longitude: 73.074, createdAt: N(9, 18), updatedAt: D(25), isDemo: true },
  { id: 'u-res-hamza', fullName: 'Hamza Tariq', email: 'hamza@resident.demo', phone: '+92 300 0000104', role: 'resident', accountStatus: 'active', latitude: 33.695, longitude: 73.018, createdAt: N(10, 2), updatedAt: D(25), isDemo: true },
  { id: 'u-res-zainab', fullName: 'Zainab Ali', email: 'zainab@resident.demo', phone: '+92 300 0000105', role: 'resident', accountStatus: 'active', latitude: 33.729, longitude: 73.075, createdAt: N(10, 8), updatedAt: D(25), isDemo: true },
  { id: 'u-driver-imran', fullName: 'Imran Masih', email: 'imran@driver.demo', phone: '+92 300 0000201', role: 'driver', accountStatus: 'active', latitude: null, longitude: null, createdAt: N(9, 20), updatedAt: D(26), isDemo: true },
  { id: 'u-driver-kashif', fullName: 'Kashif Mehmood', email: 'kashif@driver.demo', phone: '+92 300 0000202', role: 'driver', accountStatus: 'active', latitude: null, longitude: null, createdAt: N(9, 20), updatedAt: D(26), isDemo: true },
  { id: 'u-driver-naveed', fullName: 'Naveed Akhtar', email: 'naveed@driver.demo', phone: '+92 300 0000203', role: 'driver', accountStatus: 'active', latitude: null, longitude: null, createdAt: N(9, 20), updatedAt: D(26), isDemo: true },
  { id: 'u-driver-sajid', fullName: 'Sajid Hussain', email: 'sajid@driver.demo', phone: '+92 300 0000204', role: 'driver', accountStatus: 'active', latitude: null, longitude: null, createdAt: N(9, 20), updatedAt: D(26), isDemo: true },
  { id: 'u-driver-waqas', fullName: 'Waqas Ahmed', email: 'waqas@driver.demo', phone: '+92 300 0000205', role: 'driver', accountStatus: 'active', latitude: null, longitude: null, createdAt: N(9, 20), updatedAt: D(26), isDemo: true },
  { id: 'u-driver-rashid', fullName: 'Rashid Mehmood', email: 'rashid@driver.demo', phone: '+92 300 0000206', role: 'driver', accountStatus: 'active', latitude: null, longitude: null, createdAt: N(9, 20), updatedAt: D(26), isDemo: true },
  { id: 'u-supervisor', fullName: 'Sana Riaz', email: 'sana@supervisor.demo', phone: '+92 300 0000301', role: 'supervisor', accountStatus: 'active', latitude: null, longitude: null, createdAt: N(9, 10), updatedAt: D(26), isDemo: true },
  { id: 'u-officer', fullName: 'Daniyal Qureshi', email: 'daniyal@officer.demo', phone: '+92 300 0000401', role: 'municipal_officer', accountStatus: 'active', latitude: null, longitude: null, createdAt: N(9, 10), updatedAt: D(26), isDemo: true },
  { id: 'u-admin', fullName: 'Mariam Siddiqui', email: 'mariam@admin.demo', phone: '+92 300 0000501', role: 'admin', accountStatus: 'active', latitude: null, longitude: null, createdAt: N(9, 10), updatedAt: D(26), isDemo: true },
]

/* ------------------------------------------------------------------ */
/* Zones, areas, facilities                                            */
/* ------------------------------------------------------------------ */

const zones: Zone[] = [
  { id: 'z1', zoneCode: 'ZONE-1', name: 'Zone 1', description: 'Demo grouping for central sectors. Official boundaries and sector mapping require CDA confirmation.', displayColor: '#0f766e', isActive: true },
  { id: 'z2', zoneCode: 'ZONE-2', name: 'Zone 2 (Industrial Zone)', description: 'Demo grouping for eastern sectors. Official boundaries and sector mapping require CDA confirmation.', displayColor: '#b45309', isActive: true },
  { id: 'z3', zoneCode: 'ZONE-3', name: 'Zone 3', description: 'Demo grouping for western sectors. Official boundaries and sector mapping require CDA confirmation.', displayColor: '#2563eb', isActive: true },
  { id: 'z4', zoneCode: 'ZONE-4', name: 'Zone 4', description: 'Demo grouping for F-8 and adjoining sectors. Official boundaries and sector mapping require CDA confirmation.', displayColor: '#6d28d9', isActive: true },
  { id: 'z5', zoneCode: 'ZONE-5', name: 'Zone 5', description: 'Demo grouping for southern sectors. Official boundaries and sector mapping require CDA confirmation.', displayColor: '#be123c', isActive: true },
]

const A = (
  id: string,
  zoneId: string | null,
  areaCode: string,
  name: string,
  areaType: Area['areaType'],
  notes: string | null = null,
  mappingConfirmed = false,
): Area => ({ id, zoneId, areaCode, name, areaType, notes, isActive: true, mappingConfirmed })

const areas: Area[] = [
  A('a-f6', 'z1', 'F-6', 'F-6', 'sector', 'Demo zone grouping; official mapping to be confirmed.'),
  A('a-f7', 'z1', 'F-7', 'F-7', 'sector', 'Demo zone grouping; official mapping to be confirmed.'),
  A('a-g1', 'z1', 'G-1', 'G-1', 'sector', 'Named as a fixed rotation example in the CDA interview. Demo zone grouping.'),
  A('a-blue', 'z1', 'BLUE', 'Blue Area', 'markaz', 'Commercial area. Demo zone grouping; official mapping to be confirmed.'),
  A('a-g6', 'z2', 'G-6', 'G-6', 'markaz', 'High-density sector reported to fill skips daily. Demo zone grouping.'),
  A('a-g8', 'z2', 'G-8', 'G-8', 'markaz', 'Outsourcing example in the CDA notes. Demo zone grouping.'),
  A('a-g9', 'z2', 'G-9', 'G-9', 'markaz', 'Demo zone grouping; official mapping to be confirmed.'),
  A('a-g14', 'z2', 'G-14', 'G-14', 'sector', 'Mentioned in uncertain shorthand notes; demo grouping only.'),
  A('a-g18', 'z2', 'G-18', 'G-18', 'sector', 'Mentioned in uncertain shorthand notes; demo grouping only.'),
  A('a-f10', 'z3', 'F-10', 'F-10', 'markaz', 'Open dumping reported by CDA officer. Demo zone grouping.'),
  A('a-f8', 'z4', 'F-8', 'F-8', 'markaz', 'Fixed rotation example and high-density skip sector. Demo zone grouping.'),
  A('a-i8', 'z5', 'I-8', 'I-8', 'markaz', 'Open dumping reported at I-8 Markaz. Demo zone grouping.'),
  A('a-tramri', null, 'TRM', 'Tramiri / Tramri', 'other', 'Spelling (Tramiri/Tramri) and zone association need CDA confirmation.', false),
]

const facilities: Facility[] = [
  { id: 'f-landfill', areaId: null, name: 'RWMC Chakbilly Rawat', facilityType: 'landfill', addressOrReference: 'Chak Beli Khan, Rawat — confirm destination details', latitude: 33.493, longitude: 73.193, locationVerified: false, notes: 'Interview reference only. Demo coordinates are approximate and not a CDA-verified facility pin.' },
  { id: 'f-transfer-i14', areaId: null, name: 'Transfer Station I-14/4', facilityType: 'transfer_station', addressOrReference: 'I-14/4 (interview reference)', latitude: 33.633, longitude: 73.083, locationVerified: false, notes: 'Optional intermediate facility; role/coordinates need confirmation.' },
  { id: 'f-transfer-i11', areaId: null, name: 'Transfer Station I-11/4', facilityType: 'transfer_station', addressOrReference: 'I-11/4 (interview reference)', latitude: 33.655, longitude: 73.075, locationVerified: false, notes: 'Optional intermediate facility; coordinates need confirmation.' },
  { id: 'f-depot-i11', areaId: null, name: 'Transport Cell / Depot I-11/1', facilityType: 'depot', addressOrReference: 'I-11/1 / Transport Cell (role needs confirmation)', latitude: 33.661, longitude: 73.067, locationVerified: false, notes: 'Used as a demo truck start location. Unclear notes about this site are not treated as verified facts.' },
]

export const DEMO_CONTAINER_REFERENCE = {
  skip: { label: 'Garbage skip', value: 8, unit: 'm³' as const },
  trolley: { label: 'Garbage trolley', value: 1.1, unit: 'm³' as const },
  wheel_bin: { label: 'Wheel bin', value: 240, unit: 'L' as const },
}

/* ------------------------------------------------------------------ */
/* Collection points + containers                                      */
/* ------------------------------------------------------------------ */

type PointInput = [
  id: string, code: string, name: string, pointType: CollectionPoint['pointType'], areaId: string | null, zoneId: string | null,
  lat: number, lng: number, landmark: string, status: CollectionPoint['operationalStatus'], lastCollectedAt: string | null, notes?: string,
]

const pointRows: PointInput[] = [
  ['p-f6-skip-1', 'CP-F6-01', 'F-6 Main Markaz Skip', 'skip', 'a-f6', 'z1', 33.7298, 73.0742, 'F-6 Markaz, near main market service lane', 'active', D(22, '07:15'), 'Demo pin. High-density sector; skips reported to fill daily.'],
  ['p-f6-bin-2', 'CP-F6-02', 'F-6/3 Wheel Bin Cluster', 'wheel_bin', 'a-f6', 'z1', 33.7265, 73.0705, 'F-6/3 residential street corner', 'needs_attention', D(24, '07:20'), 'Demo pin. Resident reports possible container damage (awaiting verification).'],
  ['p-f7-skip-1', 'CP-F7-01', 'F-7 Markaz Skip', 'skip', 'a-f7', 'z1', 33.7207, 73.0567, 'F-7 Markaz, opposite commercial arcade', 'active', D(26, '06:40'), 'Demo pin.'],
  ['p-f8-skip-1', 'CP-F8-01', 'F-8 Markaz Skip', 'skip', 'a-f8', 'z4', 33.7090, 73.0470, 'F-8 Markaz, main boulevard side', 'active', D(22, '07:10'), 'Demo pin. High-density sector; two verified reports in the current window.'],
  ['p-f8-trolley-1', 'CP-F8-02', 'F-8/2 Trolley Point', 'trolley', 'a-f8', 'z4', 33.7062, 73.0442, 'F-8/2 inner market lane', 'active', D(23, '07:05'), 'Demo pin.'],
  ['p-f10-dump-1', 'CP-F10-01', 'F-10 Markaz Open Dumping Hotspot', 'open_dumping', 'a-f10', 'z3', 33.6938, 73.0148, 'F-10 Markaz, service road behind commercial block', 'needs_attention', D(21, '08:00'), 'Demo pin. Open dumping hotspot; verified report in the current window.'],
  ['p-f10-skip-1', 'CP-F10-02', 'F-10/2 Skip Point', 'skip', 'a-f10', 'z3', 33.6960, 73.0200, 'F-10/2 main road slip lane', 'active', D(25, '09:00'), 'Demo pin.'],
  ['p-g1-skip-1', 'CP-G1-01', 'G-1/2 Skip Point', 'skip', 'a-g1', 'z1', 33.7005, 73.0630, 'G-1/2 market approach road', 'active', D(24, '08:10'), 'Demo pin. G-1 named as a daily rotation example in the interview.'],
  ['p-g6-skip-1', 'CP-G6-01', 'G-6 Markaz Skip', 'skip', 'a-g6', 'z2', 33.7201, 73.0815, 'G-6 Markaz, main chowk service lane', 'active', D(26, '07:30'), 'Demo pin. High-density sector.'],
  ['p-g6-trolley-1', 'CP-G6-02', 'G-6/2 Trolley Bay', 'trolley', 'a-g6', 'z2', 33.7176, 73.0790, 'G-6/2 commercial lane near pharmacy', 'needs_attention', D(23, '08:30'), 'Demo pin. Stop missed this morning due to blocked lane.'],
  ['p-g8-skip-1', 'CP-G8-01', 'G-8 Markaz Skip', 'skip', 'a-g8', 'z2', 33.6948, 73.0700, 'G-8 Markaz, near contractor yard entrance', 'active', D(22, '07:45'), 'Demo pin.'],
  ['p-g8-green-1', 'CP-G8-02', 'G-8/3 Green Waste Point', 'green_waste', 'a-g8', 'z2', 33.6983, 73.0665, 'G-8/3 park edge collection bay', 'active', D(25, '08:30'), 'Demo pin. Green waste may move to a transfer station in a future configured workflow.'],
  ['p-g9-skip-1', 'CP-G9-01', 'G-9 Markaz Skip', 'skip', 'a-g9', 'z2', 33.6925, 73.0350, 'G-9 Markaz, near utility market entrance', 'active', D(25, '06:55'), 'Demo pin.'],
  ['p-g14-skip-1', 'CP-G14-01', 'G-14/3 Skip', 'skip', 'a-g14', 'z2', 33.6900, 73.0780, 'G-14/3 street end bay', 'inactive', D(18, '08:20'), 'Demo pin. Inactive pending area review.'],
  ['p-g18-bin-1', 'CP-G18-01', 'G-18/2 Wheel Bin Cluster', 'wheel_bin', 'a-g18', 'z2', 33.6875, 73.0815, 'G-18/2 neighbourhood park side', 'active', D(25, '10:00'), 'Demo pin.'],
  ['p-i8-dump-1', 'CP-I8-01', 'I-8 Markaz Open Dumping Hotspot', 'open_dumping', 'a-i8', 'z5', 33.6660, 73.0750, 'I-8 Markaz, rear service road near wholesale block', 'needs_attention', D(21, '08:30'), 'Demo pin. Open dumping hotspot described by the CDA officer.'],
  ['p-blue-skip-1', 'CP-BL-01', 'Blue Area Skip', 'skip', 'a-blue', 'z1', 33.7150, 73.0710, 'Blue Area, Jinnah Avenue service lane', 'active', D(25, '07:40'), 'Demo pin.'],
  ['p-tramri-trolley-1', 'CP-TR-01', 'Tramiri / Tramri Trolley Point', 'trolley', 'a-tramri', null, 33.6480, 73.0850, 'Tramri roadside bay (spelling to confirm)', 'under_review', D(23, '09:30'), 'Spelling and zone association need CDA confirmation. Demo pin only.'],
]

const points: CollectionPoint[] = pointRows.map((row) => ({
  id: row[0], code: row[1], name: row[2], pointType: row[3], areaId: row[4], zoneId: row[5],
  latitude: row[6], longitude: row[7], addressOrLandmark: row[8], operationalStatus: row[9],
  lastCollectedAt: row[10], notes: row[11] ?? null, createdAt: N(9, 15), updatedAt: D(25), isDemo: true,
}))

const containerRef: Record<string, { type: WasteContainer['containerType']; value: number; unit: WasteContainer['capacityUnit']; qty: number; sensor?: WasteContainer['sensorStatus']; status?: WasteContainer['containerStatus'] }> = {
  'p-f6-skip-1': { type: 'skip', value: 8, unit: 'm3', qty: 2 },
  'p-f6-bin-2': { type: 'wheel_bin', value: 240, unit: 'litre', qty: 3, status: 'damaged' },
  'p-f7-skip-1': { type: 'skip', value: 8, unit: 'm3', qty: 1 },
  'p-f8-skip-1': { type: 'skip', value: 8, unit: 'm3', qty: 2 },
  'p-f8-trolley-1': { type: 'trolley', value: 1.1, unit: 'm3', qty: 2 },
  'p-f10-dump-1': { type: 'skip', value: 8, unit: 'm3', qty: 1 },
  'p-f10-skip-1': { type: 'skip', value: 8, unit: 'm3', qty: 1 },
  'p-g1-skip-1': { type: 'skip', value: 8, unit: 'm3', qty: 1 },
  'p-g6-skip-1': { type: 'skip', value: 8, unit: 'm3', qty: 2 },
  'p-g6-trolley-1': { type: 'trolley', value: 1.1, unit: 'm3', qty: 2 },
  'p-g8-skip-1': { type: 'skip', value: 8, unit: 'm3', qty: 1 },
  'p-g8-green-1': { type: 'trolley', value: 1.1, unit: 'm3', qty: 2 },
  'p-g9-skip-1': { type: 'skip', value: 8, unit: 'm3', qty: 1 },
  'p-g14-skip-1': { type: 'skip', value: 8, unit: 'm3', qty: 1 },
  'p-g18-bin-1': { type: 'wheel_bin', value: 240, unit: 'litre', qty: 4, sensor: 'planned' },
  'p-i8-dump-1': { type: 'skip', value: 8, unit: 'm3', qty: 1 },
  'p-blue-skip-1': { type: 'skip', value: 8, unit: 'm3', qty: 1 },
  'p-tramri-trolley-1': { type: 'trolley', value: 1.1, unit: 'm3', qty: 1 },
}

const containers: WasteContainer[] = Object.entries(containerRef).map(([pointId, c], i) => ({
  id: `wc-${String(i + 1).padStart(2, '0')}`, pointId, containerType: c.type, capacityValue: c.value, capacityUnit: c.unit,
  sensorStatus: c.sensor ?? 'not_installed', containerStatus: c.status ?? 'active', quantity: c.qty,
  notes: c.sensor === 'planned' ? 'Sensor installation is a future plan; no fill-level data exists.' : null,
}))

/* ------------------------------------------------------------------ */
/* Contractors, trucks, drivers, shifts                                */
/* ------------------------------------------------------------------ */

const contractors = [
  { id: 'c-1', name: 'Rawat Environmental Services (demo JV)', operatingType: 'joint_venture' as const, isActive: true, notes: 'Illustrative joint-venture operator; not a real contract record.' },
  { id: 'c-2', name: 'SectorClean Contractors (demo)', operatingType: 'outsourced' as const, isActive: true, notes: 'Illustrative outsourced operator; spare-fleet policy shown without penalty calculations.' },
]

const T = (
  id: string, code: string, reg: string, type: Truck['vehicleType'], owner: string | null, cap: number | null, unit: Truck['capacityUnit'],
  avail: Truck['availability'], op: Truck['operationalStatus'], spare: boolean, start: string, startLat: number, startLng: number,
  curLat: number | null, curLng: number | null, speed: number | null, odo: number | null, lastTel: string | null, driver: string | null, notes: string | null = null,
): Truck => ({
  id, vehicleCode: code, registrationNumber: reg, vehicleType: type, contractorId: owner, capacityValue: cap, capacityUnit: unit,
  availability: avail, operationalStatus: op, isSpare: spare, startLocationLabel: start, latitude: startLat, longitude: startLng,
  currentLatitude: curLat, currentLongitude: curLng, speedKmh: speed, odometerKm: odo, lastTelemetryAt: lastTel,
  assignedDriverId: driver, maintenanceNotes: notes, createdAt: N(9, 17), updatedAt: D(26),
})

const trucks: Truck[] = [
  T('t-01', 'SWC-01', 'ICT-DEMO-101', 'garbage_compactor', 'c-1', 14, 'm3', 'assigned', 'active', false, 'Transport Cell / Depot I-11/1 (demo start)', 33.661, 73.067, 33.7086, 73.0488, 16, 48230, D(26, '09:25'), 'd-01'),
  T('t-02', 'SWC-02', 'ICT-DEMO-102', 'skip_lifter', 'c-1', 9, 'm3', 'assigned', 'active', false, 'Transport Cell / Depot I-11/1 (demo start)', 33.662, 73.068, 33.7225, 73.0610, 22, 39162, D(26, '09:26'), 'd-02'),
  T('t-03', 'SWC-03', 'ICT-DEMO-103', 'skip_lifter', 'c-2', null, 'm3', 'available', 'active', false, 'G-8 Markaz contractor yard (demo)', 33.691, 73.068, 33.691, 73.068, null, null, null, null, 'Capacity not yet confirmed from the authorised fleet source.'),
  T('t-04', 'SWC-04', 'ICT-DEMO-104', 'dumper', 'c-2', 5, 'm3', 'available', 'idle', false, 'G-8 Markaz contractor yard (demo)', 33.6930, 73.0670, 33.6930, 73.0670, 0, 20450, D(26, '09:20'), 'd-04'),
  T('t-05', 'SWC-05', 'ICT-DEMO-105', 'mini_dumper', 'c-1', 3, 'm3', 'available', 'active', true, 'Transport Cell / Depot I-11/1 (demo start)', 33.662, 73.066, 33.662, 73.066, 0, 9120, D(26, '09:18'), null),
  T('t-06', 'SWC-06', 'ICT-DEMO-106', 'mechanical_sweeper', null, 4, 'm3', 'maintenance', 'maintenance', false, 'CDA Sanitation Workshop (demo)', 33.674, 73.062, 33.674, 73.062, null, 18220, D(25, '16:40'), null, 'Brush hydraulic hose inspection. Demo maintenance note.'),
  T('t-07', 'SWC-07', 'ICT-DEMO-107', 'garbage_compactor', 'c-1', 12, 'm3', 'assigned', 'active', false, 'Transport Cell / Depot I-11/1 (demo start)', 33.663, 73.069, 33.6975, 73.0720, 19, 52118, D(26, '09:24'), 'd-03'),
  T('t-08', 'SWC-08', 'ICT-DEMO-108', 'skip_lifter', 'c-2', 9, 'm3', 'available', 'active', true, 'G-8 Markaz contractor yard (demo)', 33.692, 73.068, 33.692, 73.068, 0, 27800, D(26, '09:10'), null, 'Registered spare; no penalty or payment logic is implemented.'),
  T('t-09', 'SWC-09', 'ICT-DEMO-109', 'basket_bucket_truck', 'c-2', 6, 'm3', 'unavailable', 'out_of_service', false, 'F-10 contractor yard (demo)', 33.695, 73.018, 33.695, 73.018, null, 15400, D(25, '14:05'), null, 'Registration document pending. Vehicle type label is configurable (Basket / Bucket).'),
  T('t-10', 'SWC-10', 'ICT-DEMO-110', 'garbage_compactor', null, 10, 'm3', 'available', 'active', false, 'CDA Sanitation Workshop (demo)', 33.675, 73.064, 33.675, 73.064, 0, 33500, D(26, '09:12'), null),
]

const drivers: DriverProfile[] = [
  { id: 'd-01', userId: 'u-driver-imran', contractorId: 'c-1', employeeCode: 'EMP-101', licenceReferenceMasked: 'LHR-••••-4821', affiliation: 'contractor', availability: 'assigned', employmentStatus: 'active', phone: '+92 300 0000201', assignedTruckId: 't-01', homeAreaId: 'a-g8', notes: 'Morning shift; assigned to TASK-2026-1222.', createdAt: N(9, 20) },
  { id: 'd-02', userId: 'u-driver-kashif', contractorId: 'c-2', employeeCode: 'EMP-102', licenceReferenceMasked: 'ISB-••••-1937', affiliation: 'contractor', availability: 'assigned', employmentStatus: 'active', phone: '+92 300 0000202', assignedTruckId: 't-02', homeAreaId: 'a-f6', notes: 'Morning shift; F-6/F-7 rotation.', createdAt: N(9, 20) },
  { id: 'd-03', userId: 'u-driver-naveed', contractorId: 'c-1', employeeCode: 'EMP-103', licenceReferenceMasked: 'RAW-••••-7740', affiliation: 'contractor', availability: 'assigned', employmentStatus: 'active', phone: '+92 300 0000203', assignedTruckId: 't-07', homeAreaId: 'a-g6', notes: 'Morning shift; G-6/G-8 rotation.', createdAt: N(9, 20) },
  { id: 'd-04', userId: 'u-driver-sajid', contractorId: 'c-2', employeeCode: 'EMP-104', licenceReferenceMasked: 'ISB-••••-5512', affiliation: 'contractor', availability: 'available', employmentStatus: 'active', phone: '+92 300 0000204', assignedTruckId: 't-04', homeAreaId: 'a-g8', notes: 'Dumper duty; available for dynamic dispatch.', createdAt: N(9, 20) },
  { id: 'd-05', userId: 'u-driver-waqas', contractorId: 'c-1', employeeCode: 'EMP-105', licenceReferenceMasked: 'ISB-••••-3308', affiliation: 'contractor', availability: 'available', employmentStatus: 'active', phone: '+92 300 0000205', assignedTruckId: null, homeAreaId: 'a-f8', notes: 'Evening shift scheduled; can support cross-zone work.', createdAt: N(9, 20) },
  { id: 'd-06', userId: 'u-driver-rashid', contractorId: 'c-2', employeeCode: 'EMP-106', licenceReferenceMasked: 'ISB-••••-9026', affiliation: 'contractor', availability: 'on_leave', employmentStatus: 'active', phone: '+92 300 0000206', assignedTruckId: null, homeAreaId: 'a-f10', notes: 'Leave approved for the demo day.', createdAt: N(9, 20) },
]

const truckDriverAssignments: TruckDriverAssignment[] = [
  { id: 'tda-01', truckId: 't-01', driverId: 'd-01', assignedFrom: D(26, '05:30'), assignedUntil: null, isCurrent: true, assignedBy: 'u-supervisor' },
  { id: 'tda-02', truckId: 't-02', driverId: 'd-02', assignedFrom: D(26, '05:30'), assignedUntil: null, isCurrent: true, assignedBy: 'u-supervisor' },
  { id: 'tda-03', truckId: 't-07', driverId: 'd-03', assignedFrom: D(26, '05:30'), assignedUntil: null, isCurrent: true, assignedBy: 'u-supervisor' },
  { id: 'tda-04', truckId: 't-04', driverId: 'd-04', assignedFrom: D(24, '06:00'), assignedUntil: null, isCurrent: true, assignedBy: 'u-supervisor' },
]

const shifts: DriverShift[] = [
  { id: 's-01', driverId: 'd-01', shiftDate: '2026-12-26', startTime: '06:00', endTime: '14:00', plannedHours: 8, shiftStatus: 'active', notes: 'Within configurable 8-hour policy note.', zoneId: 'z4' },
  { id: 's-02', driverId: 'd-02', shiftDate: '2026-12-26', startTime: '06:00', endTime: '14:00', plannedHours: 8, shiftStatus: 'active', notes: 'Within configurable 8-hour policy note.', zoneId: 'z1' },
  { id: 's-03', driverId: 'd-03', shiftDate: '2026-12-26', startTime: '06:00', endTime: '14:00', plannedHours: 8, shiftStatus: 'active', notes: 'Within configurable 8-hour policy note.', zoneId: 'z2' },
  { id: 's-04', driverId: 'd-04', shiftDate: '2026-12-26', startTime: '06:00', endTime: '14:00', plannedHours: 8, shiftStatus: 'active', notes: 'Available for dynamic dumper dispatch.', zoneId: 'z2' },
  { id: 's-05', driverId: 'd-05', shiftDate: '2026-12-26', startTime: '14:00', endTime: '22:00', plannedHours: 8, shiftStatus: 'scheduled', notes: 'Evening roster (pending final supervisor confirmation).', zoneId: 'z4' },
  { id: 's-06', driverId: 'd-06', shiftDate: '2026-12-26', startTime: '14:00', endTime: '22:00', plannedHours: 0, shiftStatus: 'leave', notes: 'Approved leave.', zoneId: null },
]

/* ------------------------------------------------------------------ */
/* Citizen reports, verifications, points ledger                       */
/* ------------------------------------------------------------------ */

const R = (
  id: string, ref: string, residentId: string, pointId: string | null, reportType: CitizenReport['reportType'], description: string,
  landmark: string, lat: number, lng: number, status: CitizenReport['status'], submittedAt: string, updatedAt: string,
  duplicateFlag = false, imageReuseFlag = false, photoLabel = 'demo-report-photo.jpg',
): CitizenReport => ({
  id, reference: ref, residentId, collectionPointId: pointId, reportType, description, photoLabel, photoKind: 'fixture', photoDataUrl: null,
  addressOrLandmark: landmark, latitude: lat, longitude: lng, status, duplicateFlag, imageReuseFlag, submittedAt, updatedAt, isDemo: true,
})

const reports: CitizenReport[] = [
  R('r-01', 'RPT-2612-001', 'u-res-ayesha', 'p-f8-skip-1', 'overflow', 'Skip is full and waste is spilling onto the service lane near the market entrance.', 'F-8 Markaz, main boulevard side', 33.7090, 73.0470, 'verified', D(24, '16:20'), D(24, '18:00'), false, false, 'f8-skip-overflow.jpg'),
  R('r-02', 'RPT-2612-002', 'u-res-bilal', 'p-g6-skip-1', 'overflow', 'Both skips at G-6 Markaz are overflowing; shoppers are adding bags on the road.', 'G-6 Markaz, main chowk', 33.7201, 73.0815, 'verified', D(25, '08:10'), D(25, '11:15'), false, false, 'g6-overflow.jpg'),
  R('r-03', 'RPT-2612-003', 'u-res-fatima', 'p-i8-dump-1', 'open_dumping', 'Large pile of mixed waste dumped behind the wholesale block overnight.', 'I-8 Markaz rear service road', 33.6660, 73.0750, 'verified', D(24, '18:05'), D(25, '09:45'), false, false, 'i8-open-dump.jpg'),
  R('r-04', 'RPT-2612-004', 'u-res-hamza', 'p-f10-dump-1', 'open_dumping', 'Waste pile at F-10 Markaz service road. Photo looks very similar to an earlier report.', 'F-10 Markaz service road', 33.6938, 73.0148, 'needs_manual_review', D(25, '19:40'), D(26, '08:05'), true, true, 'f10-reused-looking.jpg'),
  R('r-05', 'RPT-2612-005', 'u-res-zainab', 'p-f6-skip-1', 'overflow', 'Skip at F-6 Main Markaz is full to the top and bags are stacked beside it.', 'F-6 Markaz service lane', 33.7298, 73.0742, 'submitted', D(26, '08:15'), D(26, '08:15'), false, false, 'f6-overflow.jpg'),
  R('r-06', 'RPT-2612-006', 'u-res-ayesha', 'p-f8-trolley-1', 'missed_collection', 'Trolleys were not cleared on the evening round; waste is accumulating at the corner.', 'F-8/2 inner market lane', 33.7062, 73.0442, 'submitted', D(26, '08:42'), D(26, '08:42'), false, false, 'f8-trolley.jpg'),
  R('r-07', 'RPT-2612-007', 'u-res-bilal', 'p-g8-skip-1', 'overflow', 'G-8 Markaz skip has not been emptied and the lid cannot close.', 'G-8 Markaz contractor yard entrance', 33.6948, 73.0700, 'verified', D(23, '17:30'), D(24, '09:20'), false, false, 'g8-skip.jpg'),
  R('r-08', 'RPT-2612-008', 'u-res-fatima', 'p-f6-bin-2', 'damaged_container', 'One wheel bin is cracked and leaning; waste falls out when it is moved.', 'F-6/3 residential corner', 33.7265, 73.0705, 'submitted', D(26, '09:02'), D(26, '09:02'), false, false, 'f6-damaged-bin.jpg'),
  R('r-09', 'RPT-2612-009', 'u-res-hamza', 'p-g6-trolley-1', 'blocked_access', 'Construction material is blocking the lane to the trolley bay; collection vehicle cannot enter.', 'G-6/2 commercial lane', 33.7176, 73.0790, 'submitted', D(26, '07:55'), D(26, '07:55'), false, false, 'g6-blocked-lane.jpg'),
  R('r-10', 'RPT-2612-010', 'u-res-zainab', 'p-g9-skip-1', 'green_waste', 'Tree cuttings left near the G-9 skip.', 'G-9 Markaz utility market', 33.6925, 73.0350, 'rejected', D(22, '13:20'), D(22, '15:00'), false, false, 'g9-green.jpg'),
  R('r-11', 'RPT-2612-011', 'u-res-ayesha', 'p-f10-skip-1', 'overflow', 'Report said the F-10/2 skip was overflowing and unattended. Later field check found the report outdated and the photo matched another skip.', 'F-10/2 main road slip lane', 33.6960, 73.0200, 'rejected', N(12, 19, '11:30'), D(25, '16:30'), false, false, 'f10-outdated.jpg'),
  R('r-12', 'RPT-2612-012', 'u-res-zainab', 'p-f8-skip-1', 'open_dumping', 'Bags of household waste dumped beside the F-8 Markaz skip after the morning pickup.', 'F-8 Markaz, main boulevard side', 33.7090, 73.0470, 'verified', D(25, '13:05'), D(25, '14:20'), false, false, 'f8-side-dump.jpg'),
  R('r-17', 'RPT-2612-013', 'u-res-ayesha', 'p-f10-dump-1', 'open_dumping', 'Waste from unauthorised pickups is spread across the F-10 Markaz service road.', 'F-10 Markaz service road', 33.6938, 73.0148, 'verified', D(25, '09:10'), D(25, '17:10'), false, false, 'f10-open-dump.jpg'),
  R('r-14', 'RPT-2611-014', 'u-res-ayesha', 'p-g6-skip-1', 'overflow', 'G-6 skip overflowing before the evening round.', 'G-6 Markaz', 33.7201, 73.0815, 'verified', N(11, 17, '17:40'), N(11, 18, '10:05'), false, false, 'g6-nov.jpg'),
  R('r-15', 'RPT-2611-015', 'u-res-bilal', 'p-blue-skip-1', 'missed_collection', 'Blue Area skip was missed on the morning round.', 'Blue Area, Jinnah Avenue', 33.7150, 73.0710, 'verified', N(11, 20, '08:30'), N(11, 20, '12:15'), false, false, 'blue-nov.jpg'),
  R('r-16', 'RPT-2611-016', 'u-res-fatima', 'p-g1-skip-1', 'overflow', 'G-1/2 skip full and bags placed on the road.', 'G-1/2 market approach', 33.7005, 73.0630, 'verified', N(11, 22, '09:00'), N(11, 22, '13:30'), false, false, 'g1-nov.jpg'),
]

const verificationRows: Array<[string, string, string, ReportVerification['decision'], string, string, boolean?]> = [
  ['v-01', 'r-01', 'u-officer', 'approved', 'Photo, location and description confirmed during field review. Award created once.', D(24, '18:00')],
  ['v-02', 'r-02', 'u-officer', 'approved', 'Overflow confirmed at G-6 Markaz. Linked to the collection point.', D(25, '11:15')],
  ['v-03', 'r-03', 'u-officer', 'approved', 'Open dumping confirmed on the rear service road.', D(25, '09:45')],
  ['v-04', 'r-07', 'u-officer', 'approved', 'Skip condition and location verified.', D(24, '09:20')],
  ['v-05', 'r-10', 'u-officer', 'rejected', 'Photo did not show waste at the selected location; green waste is handled through a separate route request.', D(22, '15:00')],
  ['v-06', 'r-11', 'u-officer', 'approved', 'Overflow observed at the time of review. Approval issued as a sample award.', N(12, 20, '10:10')],
  ['v-07', 'r-11', 'u-officer', 'revoked', 'Field check found the report outdated and the photo matched a different skip. Award reversed; original ledger entry retained.', D(25, '16:30'), true],
  ['v-08', 'r-12', 'u-officer', 'approved', 'Side dumping confirmed after the morning pickup.', D(25, '14:20')],
  ['v-09', 'r-17', 'u-officer', 'approved', 'Open dumping confirmed; hotspot linked to verified report.', D(25, '17:10')],
  ['v-10', 'r-14', 'u-officer', 'approved', 'Historic November report verified after field check.', N(11, 18, '10:05')],
  ['v-11', 'r-15', 'u-officer', 'approved', 'Missed pickup confirmed from route record and photo.', N(11, 20, '12:15')],
  ['v-12', 'r-16', 'u-officer', 'approved', 'Overflow verified at G-1/2 skip.', N(11, 22, '13:30')],
  ['v-13', 'r-04', 'u-officer', 'manual_review', 'Possible duplicate/reused image. Send for manual field check; this warning is not proof of fraud.', D(26, '08:05'), true],
]

const verifications: ReportVerification[] = verificationRows.map((row) => ({
  id: row[0], reportId: row[1], reviewerUserId: row[2], decision: row[3], reason: row[4], imageOldOrReusedFlag: row[6] ?? false, reviewedAt: row[5],
}))

const AWARD_POINTS = 25
const ledger: PointsLedgerEntry[] = [
  ...verifications
    .filter((v) => v.decision === 'approved')
    .map((v, i): PointsLedgerEntry => ({
      id: `pl-a-${String(i + 1).padStart(2, '0')}`,
      residentId: reports.find((r) => r.id === v.reportId)!.residentId,
      reportId: v.reportId, entryType: 'award', pointsDelta: AWARD_POINTS,
      reason: 'Verified citizen report (sample award value)', createdAt: v.reviewedAt, createdBy: v.reviewerUserId,
    })),
  ...verifications
    .filter((v) => v.decision === 'revoked')
    .map((v, i): PointsLedgerEntry => ({
      id: `pl-r-${String(i + 1).padStart(2, '0')}`,
      residentId: reports.find((r) => r.id === v.reportId)!.residentId,
      reportId: v.reportId, entryType: 'reversal', pointsDelta: -AWARD_POINTS,
      reason: `Reversal: ${v.reason}`, createdAt: v.reviewedAt, createdBy: v.reviewerUserId,
    })),
]

/* ------------------------------------------------------------------ */
/* Tasks, stops, assignments, routes                                   */
/* ------------------------------------------------------------------ */

const task = (
  id: string, ref: string, title: string, areaId: string | null, zoneId: string | null, scheduledFor: string,
  status: CollectionTask['taskStatus'], priority: CollectionTask['priorityLevel'], notes: string | null = null, shiftLabel = 'Morning · 06:00–14:00',
): CollectionTask => ({
  id, taskReference: ref, taskTitle: title, createdBy: 'u-supervisor', areaId, zoneId, scheduledFor, shiftLabel, taskStatus: status,
  priorityLevel: priority, notes, createdAt: D(25, '18:30'), updatedAt: D(26, '09:00'),
})

const tasks: CollectionTask[] = [
  task('ct-01', 'TASK-2026-1221', 'F-6 / F-7 morning skip rotation', 'a-f6', 'z1', D(26, '06:00'), 'in_progress', 'high', 'Fixed sector rotation example from the CDA interview; demo schedule.'),
  task('ct-02', 'TASK-2026-1222', 'F-8 / F-10 priority collection', 'a-f8', 'z4', D(26, '06:00'), 'in_progress', 'high', 'Built from priority points and verified reports.'),
  task('ct-03', 'TASK-2026-1223', 'G-6 / G-8 midday skip run', 'a-g6', 'z2', D(26, '06:00'), 'in_progress', 'high', 'Cross-zone fleet support is allowed when operational demand changes.'),
  task('ct-04', 'TASK-2026-1224', 'G-8 green waste & G-18 bins', 'a-g8', 'z2', D(26, '14:00'), 'pending', 'medium', 'Next-day/evening dispatch panel item from site-inspector request. No WhatsApp integration.', 'Evening · 14:00–22:00'),
  task('ht-01', 'TASK-2026-1216', 'G-9 / Blue Area skip run', null, 'z2', D(25, '06:00'), 'completed', 'medium', 'Closed demo shift; truck shifted across zones.'),
  task('ht-02', 'TASK-2026-1217', 'F-6 / G-1 container round', 'a-f6', 'z1', D(24, '06:00'), 'completed', 'medium', null),
  task('ht-03', 'TASK-2026-1218', 'F-8 / G-6 rotation', 'a-f8', 'z4', D(23, '06:00'), 'completed', 'medium', null),
  task('ht-04', 'TASK-2026-1219', 'G-8 green waste & G-18 bins', 'a-g8', 'z2', D(25, '06:00'), 'completed', 'low', null),
  task('ht-05', 'TASK-2026-1220', 'F-10 hotspot follow-up', 'a-f10', 'z3', D(25, '08:00'), 'completed', 'high', null),
]

const stop = (
  id: string, taskId: string, pointId: string, seq: number | null, status: TaskStop['stopStatus'], load: number | null,
  delay = false, notes: string | null = null,
): TaskStop => ({
  id, taskId, pointId, stopSequence: seq, priorityAssessmentId: `pa-${pointId}`, stopStatus: status,
  expectedLoadValue: load, expectedLoadUnit: load === null ? null : 'm3', delayFlag: delay, notes,
})

const taskStops: TaskStop[] = [
  stop('ct1-s1', 'ct-01', 'p-f6-skip-1', 1, 'incomplete', 4.5, true, 'Part of load left behind — access blocked by a parked loader.'),
  stop('ct1-s2', 'ct-01', 'p-f7-skip-1', 2, 'completed', 3.5, false, 'Full skip cleared.'),
  stop('ct2-s1', 'ct-02', 'p-f8-skip-1', 1, 'pending', 5.5),
  stop('ct2-s2', 'ct-02', 'p-f8-trolley-1', 2, 'pending', 2.2),
  stop('ct2-s3', 'ct-02', 'p-f10-dump-1', 3, 'pending', 4.0),
  stop('ct3-s1', 'ct-03', 'p-g6-skip-1', 1, 'completed', 4.5, false, 'Both skips emptied.'),
  stop('ct3-s2', 'ct-03', 'p-g6-trolley-1', 2, 'missed', 2.0, true, 'Lane blocked by construction material; no waste collected.'),
  stop('ct3-s3', 'ct-03', 'p-g8-skip-1', 3, 'pending', 4.2),
  stop('ct4-s1', 'ct-04', 'p-g8-green-1', null, 'pending', 1.8),
  stop('ct4-s2', 'ct-04', 'p-g18-bin-1', null, 'pending', 1.4),
  stop('ht1-s1', 'ht-01', 'p-g9-skip-1', 1, 'completed', 3.5),
  stop('ht1-s2', 'ht-01', 'p-blue-skip-1', 2, 'completed', 4.0),
  stop('ht2-s1', 'ht-02', 'p-f6-bin-2', 1, 'completed', 0.72),
  stop('ht2-s2', 'ht-02', 'p-g1-skip-1', 2, 'completed', 3.8),
  stop('ht3-s1', 'ht-03', 'p-f8-trolley-1', 1, 'completed', 2.2),
  stop('ht3-s2', 'ht-03', 'p-g6-skip-1', 2, 'completed', 4.0),
  stop('ht3-s3', 'ht-03', 'p-g6-trolley-1', 3, 'completed', 2.0),
  stop('ht4-s1', 'ht-04', 'p-g8-green-1', 1, 'completed', 1.8),
  stop('ht4-s2', 'ht-04', 'p-g18-bin-1', 2, 'completed', 0.96),
  stop('ht5-s1', 'ht-05', 'p-f10-skip-1', 1, 'completed', 4.2),
]

const taskReportLinks: TaskReportLink[] = [
  { id: 'trl-01', taskId: 'ct-02', reportId: 'r-01', createdAt: D(25, '19:00') },
  { id: 'trl-02', taskId: 'ct-02', reportId: 'r-12', createdAt: D(25, '19:00') },
  { id: 'trl-03', taskId: 'ct-02', reportId: 'r-17', createdAt: D(25, '19:00') },
  { id: 'trl-04', taskId: 'ct-03', reportId: 'r-02', createdAt: D(25, '19:00') },
  { id: 'trl-05', taskId: 'ct-03', reportId: 'r-07', createdAt: D(25, '19:05') },
]

const assignment = (
  id: string, taskId: string, truckId: string, driverId: string, status: TaskAssignment['assignmentStatus'], shiftId: string | null, assignedAt: string,
): TaskAssignment => ({
  id, taskId, truckId, driverId, assignedBy: 'u-supervisor', shiftId, assignmentStatus: status, assignedAt,
  releasedAt: status === 'completed' ? D(26, '05:00') : null,
})

const assignments: TaskAssignment[] = [
  assignment('as-01', 'ct-01', 't-02', 'd-02', 'active', 's-02', D(26, '05:20')),
  assignment('as-02', 'ct-02', 't-01', 'd-01', 'active', 's-01', D(26, '05:25')),
  assignment('as-03', 'ct-03', 't-07', 'd-03', 'active', 's-03', D(26, '05:28')),
  assignment('has-01', 'ht-01', 't-01', 'd-01', 'completed', null, D(25, '05:30')),
  assignment('has-02', 'ht-02', 't-02', 'd-02', 'completed', null, D(24, '05:30')),
  assignment('has-03', 'ht-03', 't-07', 'd-03', 'completed', null, D(23, '05:30')),
  assignment('has-04', 'ht-04', 't-01', 'd-01', 'completed', null, D(25, '05:35')),
  assignment('has-05', 'ht-05', 't-07', 'd-03', 'completed', null, D(25, '07:30')),
]

const rstop = (
  id: string, routePlanId: string, seq: number, type: RouteStop['stopType'], label: string, lat: number | null, lng: number | null,
  status: RouteStop['stopStatus'], taskStopId: string | null = null, facilityId: string | null = null,
): RouteStop => ({ id, routePlanId, taskStopId, facilityId, sequenceNumber: seq, stopType: type, label, latitude: lat, longitude: lng, stopStatus: status })

function route(
  id: string, assignmentId: string, taskId: string, status: RoutePlan['routeStatus'], generatedAt: string, approvedAt: string | null,
  dist: number, mins: number, knownLoad: number, cap: number | null, check: RoutePlan['capacityCheckStatus'], stops: RouteStop[],
): RoutePlan {
  return {
    id, assignmentId, taskId, versionNumber: 1, destinationFacilityId: 'f-landfill', startLocationLabel: 'Truck assigned start location',
    startLatitude: null, startLongitude: null, estimatedDistanceKm: dist, estimatedDurationMinutes: mins, knownLoadValue: knownLoad,
    knownLoadUnit: 'm3', truckCapacitySnapshot: cap, capacityCheckStatus: check, routeStatus: status, algorithmLabel: 'frontend-demo-heuristic',
    isDemoRoute: true, generatedAt, approvedAt, stops,
  }
}

const routePlans: RoutePlan[] = [
  route('rp-01', 'as-01', 'ct-01', 'in_progress', D(26, '05:30'), D(26, '05:45'), 18.4, 94, 8.0, 9, 'pass', [
    rstop('rp01-1', 'rp-01', 1, 'collection', 'F-6 Main Markaz Skip', 33.7298, 73.0742, 'incomplete', 'ct1-s1'),
    rstop('rp01-2', 'rp-01', 2, 'collection', 'F-7 Markaz Skip', 33.7207, 73.0567, 'completed', 'ct1-s2'),
    rstop('rp01-3', 'rp-01', 3, 'landfill', 'RWMC Chakbilly Rawat', 33.493, 73.193, 'scheduled', null, 'f-landfill'),
  ]),
  route('rp-02', 'as-02', 'ct-02', 'in_progress', D(26, '05:35'), D(26, '05:50'), 27.6, 128, 11.7, 14, 'pass', [
    rstop('rp02-1', 'rp-02', 1, 'collection', 'F-8 Markaz Skip', 33.7090, 73.0470, 'pending', 'ct2-s1'),
    rstop('rp02-2', 'rp-02', 2, 'collection', 'F-8/2 Trolley Point', 33.7062, 73.0442, 'pending', 'ct2-s2'),
    rstop('rp02-3', 'rp-02', 3, 'collection', 'F-10 Markaz Open Dumping Hotspot', 33.6938, 73.0148, 'pending', 'ct2-s3'),
    rstop('rp02-4', 'rp-02', 4, 'landfill', 'RWMC Chakbilly Rawat', 33.493, 73.193, 'scheduled', null, 'f-landfill'),
  ]),
  route('rp-03', 'as-03', 'ct-03', 'in_progress', D(26, '05:38'), D(26, '05:55'), 21.3, 104, 10.7, 12, 'pass', [
    rstop('rp03-1', 'rp-03', 1, 'collection', 'G-6 Markaz Skip', 33.7201, 73.0815, 'completed', 'ct3-s1'),
    rstop('rp03-2', 'rp-03', 2, 'collection', 'G-6/2 Trolley Bay', 33.7176, 73.0790, 'missed', 'ct3-s2'),
    rstop('rp03-3', 'rp-03', 3, 'collection', 'G-8 Markaz Skip', 33.6948, 73.0700, 'pending', 'ct3-s3'),
    rstop('rp03-4', 'rp-03', 4, 'landfill', 'RWMC Chakbilly Rawat', 33.493, 73.193, 'scheduled', null, 'f-landfill'),
  ]),
  route('rp-h1', 'has-01', 'ht-01', 'completed', D(25, '05:20'), D(25, '05:35'), 22.8, 99, 7.5, 14, 'pass', [
    rstop('rph1-1', 'rp-h1', 1, 'collection', 'G-9 Markaz Skip', 33.6925, 73.0350, 'completed', 'ht1-s1'),
    rstop('rph1-2', 'rp-h1', 2, 'collection', 'Blue Area Skip', 33.7150, 73.0710, 'completed', 'ht1-s2'),
    rstop('rph1-3', 'rp-h1', 3, 'landfill', 'RWMC Chakbilly Rawat', 33.493, 73.193, 'completed', null, 'f-landfill'),
  ]),
  route('rp-h2', 'has-02', 'ht-02', 'completed', D(24, '05:20'), D(24, '05:35'), 16.2, 82, 4.52, 9, 'pass', [
    rstop('rph2-1', 'rp-h2', 1, 'collection', 'F-6/3 Wheel Bin Cluster', 33.7265, 73.0705, 'completed', 'ht2-s1'),
    rstop('rph2-2', 'rp-h2', 2, 'collection', 'G-1/2 Skip Point', 33.7005, 73.0630, 'completed', 'ht2-s2'),
    rstop('rph2-3', 'rp-h2', 3, 'landfill', 'RWMC Chakbilly Rawat', 33.493, 73.193, 'completed', null, 'f-landfill'),
  ]),
  route('rp-h3', 'has-03', 'ht-03', 'completed', D(23, '05:20'), D(23, '05:35'), 23.9, 112, 8.2, 12, 'pass', [
    rstop('rph3-1', 'rp-h3', 1, 'collection', 'F-8/2 Trolley Point', 33.7062, 73.0442, 'completed', 'ht3-s1'),
    rstop('rph3-2', 'rp-h3', 2, 'collection', 'G-6 Markaz Skip', 33.7201, 73.0815, 'completed', 'ht3-s2'),
    rstop('rph3-3', 'rp-h3', 3, 'collection', 'G-6/2 Trolley Bay', 33.7176, 73.0790, 'completed', 'ht3-s3'),
    rstop('rph3-4', 'rp-h3', 4, 'landfill', 'RWMC Chakbilly Rawat', 33.493, 73.193, 'completed', null, 'f-landfill'),
  ]),
  route('rp-h4', 'has-04', 'ht-04', 'completed', D(25, '05:25'), D(25, '05:40'), 25.1, 108, 2.76, 14, 'pass', [
    rstop('rph4-1', 'rp-h4', 1, 'collection', 'G-8/3 Green Waste Point', 33.6983, 73.0665, 'completed', 'ht4-s1'),
    rstop('rph4-2', 'rp-h4', 2, 'collection', 'G-18/2 Wheel Bin Cluster', 33.6875, 73.0815, 'completed', 'ht4-s2'),
    rstop('rph4-3', 'rp-h4', 3, 'landfill', 'RWMC Chakbilly Rawat', 33.493, 73.193, 'completed', null, 'f-landfill'),
  ]),
  route('rp-h5', 'has-05', 'ht-05', 'completed', D(25, '07:20'), D(25, '07:35'), 25.8, 101, 4.2, 12, 'pass', [
    rstop('rph5-1', 'rp-h5', 1, 'collection', 'F-10/2 Skip Point', 33.6960, 73.0200, 'completed', 'ht5-s1'),
    rstop('rph5-2', 'rp-h5', 2, 'landfill', 'RWMC Chakbilly Rawat', 33.493, 73.193, 'completed', null, 'f-landfill'),
  ]),
]

// Resolve start coordinates/labels now that trucks exist, so route records remain immutable snapshots.
for (const plan of routePlans) {
  const asg = assignments.find((a) => a.id === plan.assignmentId)!
  const truck = trucks.find((t) => t.id === asg.truckId)!
  plan.startLocationLabel = truck.startLocationLabel
  plan.startLatitude = truck.latitude
  plan.startLongitude = truck.longitude
}

/* ------------------------------------------------------------------ */
/* Collection records + telemetry                                      */
/* ------------------------------------------------------------------ */

const rec = (
  id: string, taskStopId: string, taskId: string, routePlanId: string | null, pointId: string, driverId: string, truckId: string,
  outcome: CollectionRecord['outcome'], load: number | null, recordedAt: string, notes: string | null = null,
  issueType: string | null = null, proofPhotoLabel: string | null = null,
): CollectionRecord => ({
  id, taskStopId, taskId, routePlanId, pointId, driverId, truckId, outcome, collectedLoadValue: load,
  collectedLoadUnit: load === null ? null : 'm3', issueType, notes, proofPhotoLabel, recordedAt, isDemo: true,
})

const collectionRecords: CollectionRecord[] = [
  rec('cr-01', 'ct1-s1', 'ct-01', 'rp-01', 'p-f6-skip-1', 'd-02', 't-02', 'incomplete', 1.8, D(26, '08:50'), 'Access blocked by a parked loader. Only part of the waste was collected; follow-up needed.', 'blocked_access', 'f6-skip-after.jpg'),
  rec('cr-02', 'ct1-s2', 'ct-01', 'rp-01', 'p-f7-skip-1', 'd-02', 't-02', 'completed', 3.2, D(26, '06:40'), 'Full skip cleared.', null, 'f7-skip-after.jpg'),
  rec('cr-03', 'ct3-s1', 'ct-03', 'rp-03', 'p-g6-skip-1', 'd-03', 't-07', 'completed', 3.9, D(26, '07:30'), 'Both skips emptied.', null, 'g6-skip-after.jpg'),
  rec('cr-04', 'ct3-s2', 'ct-03', 'rp-03', 'p-g6-trolley-1', 'd-03', 't-07', 'missed', null, D(26, '08:15'), 'Lane blocked by construction material. Nothing collected.', 'blocked_access', 'g6-lane-blocked.jpg'),
  rec('cr-h01', 'ht1-s1', 'ht-01', 'rp-h1', 'p-g9-skip-1', 'd-01', 't-01', 'completed', 3.4, D(25, '06:55')),
  rec('cr-h02', 'ht1-s2', 'ht-01', 'rp-h1', 'p-blue-skip-1', 'd-01', 't-01', 'completed', 3.8, D(25, '07:40')),
  rec('cr-h03', 'ht2-s1', 'ht-02', 'rp-h2', 'p-f6-bin-2', 'd-02', 't-02', 'completed', 0.72, D(24, '07:20')),
  rec('cr-h04', 'ht2-s2', 'ht-02', 'rp-h2', 'p-g1-skip-1', 'd-02', 't-02', 'completed', 3.6, D(24, '08:10')),
  rec('cr-h05', 'ht3-s1', 'ht-03', 'rp-h3', 'p-f8-trolley-1', 'd-03', 't-07', 'completed', 2.1, D(23, '07:05')),
  rec('cr-h06', 'ht3-s2', 'ht-03', 'rp-h3', 'p-g6-skip-1', 'd-03', 't-07', 'completed', 3.8, D(23, '07:55')),
  rec('cr-h07', 'ht3-s3', 'ht-03', 'rp-h3', 'p-g6-trolley-1', 'd-03', 't-07', 'completed', 1.9, D(23, '08:30')),
  rec('cr-h08', 'ht4-s1', 'ht-04', 'rp-h4', 'p-g8-green-1', 'd-01', 't-01', 'completed', 1.7, D(25, '08:30')),
  rec('cr-h09', 'ht4-s2', 'ht-04', 'rp-h4', 'p-g18-bin-1', 'd-01', 't-01', 'completed', 0.9, D(25, '10:00')),
  rec('cr-h10', 'ht5-s1', 'ht-05', 'rp-h5', 'p-f10-skip-1', 'd-03', 't-07', 'completed', 4.0, D(25, '09:00')),
]

const telemetry: VehicleTelemetry[] = [
  ['tel-01', 't-01', 33.7078, 73.0498, 18, 48218, D(26, '09:10')],
  ['tel-02', 't-01', 33.7082, 73.0493, 12, 48222, D(26, '09:15')],
  ['tel-03', 't-01', 33.7084, 73.0490, 20, 48226, D(26, '09:20')],
  ['tel-04', 't-01', 33.7086, 73.0488, 16, 48230, D(26, '09:25')],
  ['tel-05', 't-02', 33.7238, 73.0625, 24, 39150, D(26, '09:11')],
  ['tel-06', 't-02', 33.7232, 73.0618, 18, 39154, D(26, '09:16')],
  ['tel-07', 't-02', 33.7229, 73.0614, 26, 39158, D(26, '09:21')],
  ['tel-08', 't-02', 33.7225, 73.0610, 22, 39162, D(26, '09:26')],
  ['tel-09', 't-07', 33.7010, 73.0745, 21, 52104, D(26, '09:09')],
  ['tel-10', 't-07', 33.6996, 73.0734, 17, 52110, D(26, '09:14')],
  ['tel-11', 't-07', 33.6983, 73.0725, 23, 52114, D(26, '09:19')],
  ['tel-12', 't-07', 33.6975, 73.0720, 19, 52118, D(26, '09:24')],
].map((row, i) => ({
  id: row[0] as string, truckId: row[1] as string, latitude: row[2] as number, longitude: row[3] as number,
  speedKmh: row[4] as number, odometerKm: row[5] as number, source: 'demo' as const, isDemo: true as const, recordedAt: row[6] as string,
  ...(i === -1 ? {} : {}),
}))

/* ------------------------------------------------------------------ */
/* Notifications + audit trail                                         */
/* ------------------------------------------------------------------ */

const notifications = [
  { id: 'n-01', userId: 'u-officer', title: 'Report awaiting verification', message: 'RPT-2612-005 — F-6 Main Markaz Skip. New reports earn zero points until approved.', notificationType: 'report' as const, readAt: null, createdAt: D(26, '08:15') },
  { id: 'n-02', userId: 'u-officer', title: 'Possible reused image flagged', message: 'RPT-2612-004 needs manual field review. A warning is not proof of fraud.', notificationType: 'report' as const, readAt: null, createdAt: D(26, '08:05') },
  { id: 'n-03', userId: 'u-supervisor', title: 'Delayed / incomplete stop', message: 'F-6 Main Markaz Skip was only partly collected. Follow-up remains open.', notificationType: 'delay' as const, readAt: null, createdAt: D(26, '08:50') },
  { id: 'n-04', userId: 'u-supervisor', title: 'Missed stop needs follow-up', message: 'G-6/2 Trolley Bay could not be reached; lane blocked by construction material.', notificationType: 'delay' as const, readAt: null, createdAt: D(26, '08:15') },
  { id: 'n-05', userId: 'u-driver-imran', title: 'Route assigned', message: 'TASK-2026-1222: F-8 / F-10 priority collection. Review your stop list.', notificationType: 'route' as const, readAt: null, createdAt: D(26, '05:50') },
  { id: 'n-06', userId: 'u-driver-kashif', title: 'Route assigned', message: 'TASK-2026-1221: F-6 / F-7 morning skip rotation.', notificationType: 'route' as const, readAt: D(26, '06:00'), createdAt: D(26, '05:45') },
  { id: 'n-07', userId: 'u-admin', title: 'Demo data loaded', message: 'All records are synthetic demonstration data. No CDA system is connected.', notificationType: 'system' as const, readAt: null, createdAt: D(26, '05:00') },
  { id: 'n-08', userId: 'u-supervisor', title: 'Next-day dispatch draft', message: 'TASK-2026-1224 is pending truck and driver allocation for the evening shift.', notificationType: 'task' as const, readAt: null, createdAt: D(25, '18:30') },
]

const auditLogs: AuditLog[] = [
  { id: 'al-01', actorUserId: 'u-officer', actorName: 'Daniyal Qureshi', actorRole: 'municipal_officer', entityType: 'citizen_report', entityId: 'r-04', action: 'Flagged for manual review', details: 'Possible duplicate/reused image; field check requested.', createdAt: D(26, '08:05') },
  { id: 'al-02', actorUserId: 'u-driver-kashif', actorName: 'Kashif Mehmood', actorRole: 'driver', entityType: 'task_stop', entityId: 'ct1-s1', action: 'Recorded stop outcome', details: 'Incomplete — only part of waste collected; access blocked.', createdAt: D(26, '08:50') },
  { id: 'al-03', actorUserId: 'u-driver-kashif', actorName: 'Kashif Mehmood', actorRole: 'driver', entityType: 'task_stop', entityId: 'ct1-s2', action: 'Recorded stop outcome', details: 'Completed — full skip cleared.', createdAt: D(26, '06:40') },
  { id: 'al-04', actorUserId: 'u-driver-naveed', actorName: 'Naveed Akhtar', actorRole: 'driver', entityType: 'task_stop', entityId: 'ct3-s2', action: 'Recorded stop outcome', details: 'Missed — lane blocked; nothing collected.', createdAt: D(26, '08:15') },
  { id: 'al-05', actorUserId: 'u-supervisor', actorName: 'Sana Riaz', actorRole: 'supervisor', entityType: 'route_plan', entityId: 'rp-01', action: 'Approved and dispatched route', details: 'Demo heuristic route; capacity check passed; final destination landfill.', createdAt: D(26, '05:45') },
  { id: 'al-06', actorUserId: 'u-supervisor', actorName: 'Sana Riaz', actorRole: 'supervisor', entityType: 'task_assignment', entityId: 'as-02', action: 'Allocated truck and driver', details: 'SWC-01 + Imran Masih for TASK-2026-1222.', createdAt: D(26, '05:25') },
  { id: 'al-07', actorUserId: 'u-officer', actorName: 'Daniyal Qureshi', actorRole: 'municipal_officer', entityType: 'points_ledger', entityId: 'r-11', action: 'Reversed points award', details: 'Original award retained; negative reversal ledger entry created.', createdAt: D(25, '16:30') },
  { id: 'al-08', actorUserId: 'u-admin', actorName: 'Mariam Siddiqui', actorRole: 'admin', entityType: 'system', entityId: 'demo-seed', action: 'Loaded demo dataset', details: 'Synthetic records, coordinates and telemetry.', createdAt: D(26, '05:00') },
]

const baseState: Omit<AppState, 'assessments'> = {
  version: 1, users, contractors, zones, areas, facilities, points, containers, trucks, drivers,
  truckDriverAssignments, driverShifts: shifts, reports, verifications, ledger, tasks, taskStops,
  taskReportLinks, assignments, routePlans, collectionRecords, telemetry, notifications, auditLogs,
  policy: {
    awardPoints: AWARD_POINTS, dayStartTime: '06:00', fiveRunTarget: 5, shiftLimitHours: 8,
    basketLabel: 'Basket / Bucket Truck', zoneFilter: 'all', shiftLabel: 'Morning · 06:00–14:00', previewAllModules: false,
  },
}

export function createSeedState(): AppState {
  return {
    ...baseState,
    assessments: computeAllPriorities(points, reports, collectionRecords, DEMO_NOW),
  }
}

export const seedState: AppState = createSeedState()

export const DEMO_ACCOUNTS = [
  { role: 'resident' as const, userId: 'u-res-ayesha', label: 'Citizen', name: 'Ayesha Khan', email: 'ayesha@resident.demo', blurb: 'Report waste, track review status and compare verified contribution points.' },
  { role: 'driver' as const, userId: 'u-driver-imran', label: 'Driver', name: 'Imran Masih', email: 'imran@driver.demo', blurb: 'Open the assigned F-8 / F-10 route and record stop outcomes.' },
  { role: 'supervisor' as const, userId: 'u-supervisor', label: 'Supervisor', name: 'Sana Riaz', email: 'sana@supervisor.demo', blurb: 'Review priorities, create tasks, approve routes and monitor progress.' },
  { role: 'admin' as const, userId: 'u-admin', label: 'Authority / Admin', name: 'Mariam Siddiqui', email: 'mariam@admin.demo', blurb: 'Manage points, zones, fleet and drivers; verify reports and configure policy.' },
]
