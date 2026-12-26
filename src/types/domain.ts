// Logical domain model inferred from the project brief's proposed ERD.
// Frontend-only: these types drive typed demo fixtures and localStorage repositories.

export type UserRole = 'resident' | 'driver' | 'supervisor' | 'municipal_officer' | 'admin'
export type AccountStatus = 'active' | 'pending_verification' | 'suspended' | 'inactive'
export type Coordinates = { latitude: number | null; longitude: number | null }

export interface User extends Coordinates {
  id: string
  fullName: string
  email: string
  phone: string | null
  role: UserRole
  accountStatus: AccountStatus
  createdAt: string
  updatedAt: string
  isDemo: true
}

export interface DriverProfile {
  id: string
  userId: string
  contractorId: string | null
  employeeCode: string
  licenceReferenceMasked: string
  affiliation: 'cda' | 'contractor' | 'joint_venture'
  availability: 'available' | 'assigned' | 'off_duty' | 'on_leave' | 'inactive'
  employmentStatus: 'active' | 'inactive'
  phone: string
  assignedTruckId: string | null
  homeAreaId: string | null
  notes: string | null
  createdAt: string
}

export interface Contractor {
  id: string
  name: string
  operatingType: 'outsourced' | 'joint_venture' | 'other_partner'
  isActive: boolean
  notes: string | null
}

export interface Zone {
  id: string
  zoneCode: string
  name: string
  description: string
  displayColor: string // UI-only colour, not an official CDA colour
  isActive: boolean
}

export interface Area {
  id: string
  zoneId: string | null
  areaCode: string
  name: string
  areaType: 'sector' | 'markaz' | 'neighbourhood' | 'rural_area' | 'other'
  notes: string | null
  isActive: boolean
  mappingConfirmed: boolean
}

export interface Facility extends Coordinates {
  id: string
  areaId: string | null
  name: string
  facilityType: 'depot' | 'transfer_station' | 'landfill' | 'other'
  addressOrReference: string | null
  locationVerified: boolean
  notes: string | null
}

export type ContainerType = 'skip' | 'trolley' | 'wheel_bin' | 'other'
export interface WasteContainer {
  id: string
  pointId: string
  containerType: ContainerType
  capacityValue: number
  capacityUnit: 'm3' | 'litre' | 'other'
  sensorStatus: 'not_installed' | 'planned' | 'connected'
  containerStatus: 'active' | 'damaged' | 'removed' | 'unknown'
  quantity: number
  notes: string | null
}

export type PointType =
  | 'skip'
  | 'trolley'
  | 'wheel_bin'
  | 'door_to_door'
  | 'green_waste'
  | 'open_dumping'
  | 'other'

export interface CollectionPoint extends Coordinates {
  id: string
  areaId: string | null
  zoneId: string | null
  code: string
  name: string
  pointType: PointType
  addressOrLandmark: string
  operationalStatus: 'active' | 'inactive' | 'needs_attention' | 'under_review'
  lastCollectedAt: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  isDemo: true
}

export type VehicleType =
  | 'garbage_compactor'
  | 'skip_lifter'
  | 'dumper'
  | 'basket_bucket_truck'
  | 'mini_dumper'
  | 'mechanical_sweeper'
  | 'other'

export interface Truck extends Coordinates {
  id: string
  contractorId: string | null
  vehicleCode: string
  registrationNumber: string
  vehicleType: VehicleType
  capacityValue: number | null
  capacityUnit: 'm3' | 'tonne' | 'other' | null
  availability: 'available' | 'assigned' | 'unavailable' | 'maintenance'
  operationalStatus: 'active' | 'idle' | 'maintenance' | 'out_of_service'
  isSpare: boolean
  startLocationLabel: string
  currentLatitude: number | null
  currentLongitude: number | null
  speedKmh: number | null
  odometerKm: number | null
  lastTelemetryAt: string | null
  assignedDriverId: string | null
  maintenanceNotes: string | null
  createdAt: string
  updatedAt: string
}

export interface TruckDriverAssignment {
  id: string
  truckId: string
  driverId: string
  assignedFrom: string
  assignedUntil: string | null
  isCurrent: boolean
  assignedBy: string
}

export interface DriverShift {
  id: string
  driverId: string
  shiftDate: string
  startTime: string
  endTime: string
  plannedHours: number
  shiftStatus: 'scheduled' | 'active' | 'completed' | 'cancelled' | 'leave'
  notes: string | null
  zoneId: string | null
}

export type ReportType =
  | 'overflow'
  | 'open_dumping'
  | 'missed_collection'
  | 'damaged_container'
  | 'blocked_access'
  | 'green_waste'
  | 'other'

export interface CitizenReport extends Coordinates {
  id: string
  reference: string
  residentId: string
  collectionPointId: string | null
  reportType: ReportType
  description: string
  photoLabel: string
  photoKind: 'fixture' | 'upload'
  photoDataUrl: string | null
  addressOrLandmark: string
  status: 'submitted' | 'under_review' | 'verified' | 'rejected' | 'needs_manual_review' | 'withdrawn'
  duplicateFlag: boolean
  imageReuseFlag: boolean
  submittedAt: string
  updatedAt: string
  isDemo: true
}

export interface ReportVerification {
  id: string
  reportId: string
  reviewerUserId: string
  decision: 'approved' | 'rejected' | 'manual_review' | 'revoked'
  reason: string
  imageOldOrReusedFlag: boolean
  reviewedAt: string
}

export interface PointsLedgerEntry {
  id: string
  residentId: string
  reportId: string | null
  entryType: 'award' | 'reversal' | 'manual_adjustment'
  pointsDelta: number
  reason: string
  createdAt: string
  createdBy: string | null
}

export type PriorityLevel = 'high' | 'medium' | 'low' | 'insufficient_data'

export interface PriorityFactor {
  label: string
  detail: string
  contribution: number
}

export interface PriorityAssessment {
  id: string
  pointId: string
  priorityScore: number | null
  priorityLevel: PriorityLevel
  daysSinceLastCollection: number | null
  collectionFrequencyIndicator: number | null
  verifiedReportCount: number
  conditionSummary: string
  explanation: string
  factors: PriorityFactor[]
  dataCompleteness: number
  modelName: string
  modelVersion: string
  isDemoEstimate: true
  assessedAt: string
}

export interface CollectionTask {
  id: string
  taskReference: string
  taskTitle: string
  createdBy: string
  areaId: string | null
  zoneId: string | null
  scheduledFor: string
  shiftLabel: string
  taskStatus: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'partially_completed' | 'cancelled'
  priorityLevel: PriorityLevel | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface TaskStop {
  id: string
  taskId: string
  pointId: string
  stopSequence: number | null
  priorityAssessmentId: string | null
  stopStatus: 'pending' | 'in_progress' | 'completed' | 'incomplete' | 'missed'
  expectedLoadValue: number | null
  expectedLoadUnit: 'm3' | 'tonne' | 'other' | null
  delayFlag: boolean
  notes: string | null
}

export interface TaskReportLink {
  id: string
  taskId: string
  reportId: string
  createdAt: string
}

export interface TaskAssignment {
  id: string
  taskId: string
  truckId: string
  driverId: string
  assignedBy: string
  shiftId: string | null
  assignmentStatus: 'assigned' | 'active' | 'completed' | 'cancelled' | 'reassigned'
  assignedAt: string
  releasedAt: string | null
}

export interface RouteStop {
  id: string
  routePlanId: string
  taskStopId: string | null
  facilityId: string | null
  sequenceNumber: number
  stopType: 'collection' | 'transfer_station' | 'landfill'
  label: string
  latitude: number | null
  longitude: number | null
  stopStatus: 'pending' | 'in_progress' | 'completed' | 'incomplete' | 'missed' | 'scheduled'
}

export interface RoutePlan {
  id: string
  assignmentId: string
  taskId: string
  versionNumber: number
  destinationFacilityId: string
  startLocationLabel: string
  startLatitude: number | null
  startLongitude: number | null
  estimatedDistanceKm: number | null
  estimatedDurationMinutes: number | null
  knownLoadValue: number | null
  knownLoadUnit: 'm3' | 'tonne' | 'other' | null
  truckCapacitySnapshot: number | null
  capacityCheckStatus: 'pass' | 'fail' | 'unknown'
  routeStatus: 'draft' | 'proposed' | 'approved' | 'assigned' | 'in_progress' | 'completed' | 'cancelled'
  algorithmLabel: string
  isDemoRoute: true
  generatedAt: string
  approvedAt: string | null
  stops: RouteStop[]
}

export interface CollectionRecord {
  id: string
  taskStopId: string
  taskId: string
  routePlanId: string | null
  pointId: string
  driverId: string
  truckId: string
  outcome: 'completed' | 'incomplete' | 'missed' | 'problem'
  collectedLoadValue: number | null
  collectedLoadUnit: 'm3' | 'tonne' | 'other' | null
  issueType: string | null
  notes: string | null
  proofPhotoLabel: string | null
  recordedAt: string
  isDemo: true
}

export interface VehicleTelemetry {
  id: string
  truckId: string
  latitude: number
  longitude: number
  speedKmh: number | null
  odometerKm: number | null
  source: 'demo' | 'manual' | 'external_telematics'
  isDemo: true
  recordedAt: string
}

export interface AppNotification {
  id: string
  userId: string | null
  title: string
  message: string
  notificationType: 'report' | 'task' | 'route' | 'system' | 'delay'
  readAt: string | null
  createdAt: string
}

export interface AuditLog {
  id: string
  actorUserId: string | null
  actorName: string
  actorRole: UserRole | 'system'
  entityType: string
  entityId: string
  action: string
  details: string
  createdAt: string
}

export interface DemoPolicy {
  awardPoints: number
  dayStartTime: string
  fiveRunTarget: number
  shiftLimitHours: number
  basketLabel: string
  zoneFilter: string
  shiftLabel: string
  previewAllModules: boolean
}

export interface AppState {
  version: number
  users: User[]
  contractors: Contractor[]
  zones: Zone[]
  areas: Area[]
  facilities: Facility[]
  points: CollectionPoint[]
  containers: WasteContainer[]
  trucks: Truck[]
  drivers: DriverProfile[]
  truckDriverAssignments: TruckDriverAssignment[]
  driverShifts: DriverShift[]
  reports: CitizenReport[]
  verifications: ReportVerification[]
  ledger: PointsLedgerEntry[]
  assessments: PriorityAssessment[]
  tasks: CollectionTask[]
  taskStops: TaskStop[]
  taskReportLinks: TaskReportLink[]
  assignments: TaskAssignment[]
  routePlans: RoutePlan[]
  collectionRecords: CollectionRecord[]
  telemetry: VehicleTelemetry[]
  notifications: AppNotification[]
  auditLogs: AuditLog[]
  policy: DemoPolicy
}

export interface Session {
  userId: string
  signedInAt: string
}

export interface ToastMessage {
  id: string
  tone: 'success' | 'info' | 'warning' | 'danger'
  title: string
  message?: string
}
