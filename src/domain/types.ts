export type UserRole = 'resident' | 'helper' | 'admin'

export type AccountStatus = 'active' | 'inactive'

export type AvailabilityStatus = 'free' | 'busy'

export type BookingStatus =
  | 'pending'
  | 'accepted'
  | 'completion_pending'
  | 'completed'
  | 'disputed'
  | 'expired'
  | 'cancelled'

export type OfferStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'superseded'
  | 'withdrawn'
  | 'expired'

export type LanguageCode = 'en' | 'hi'

export type NotificationKind = 'info' | 'success' | 'warning' | 'error'

export type BackendMode = 'local' | 'firebase'

export interface Society {
  id: string
  name: string
  address: string
  timezone: string
  bookingExpiryMinutes: number
  createdAt: number
}

export interface ServiceCategory {
  id: string
  societyId: string
  name: string
  nameHi: string
  description: string
  descriptionHi: string
  icon: 'sparkles' | 'chef-hat' | 'shirt' | 'droplets' | 'home' | 'heart-handshake' | 'wrench'
  defaultDurationMinutes: number
  isActive: boolean
  sortOrder: number
}

export interface BaseUser {
  id: string
  societyId: string
  role: UserRole
  name: string
  phoneE164: string
  email?: string
  status: AccountStatus
  authUid: string | null
  linkedAt: number | null
  preferredLanguage: LanguageCode
  createdAt: number
  updatedAt: number
}

export interface ResidentProfile extends BaseUser {
  role: 'resident'
  flatNumber: string
  block: string
}

export interface HelperProfile extends BaseUser {
  role: 'helper'
  serviceIds: string[]
  isVerified: boolean
  verifiedAt: number | null
  verifiedByAdminId: string | null
  availability: AvailabilityStatus
  activeBookingId: string | null
  availabilityUpdatedAt: number
  experienceYears?: number
}

export interface AdminProfile extends BaseUser {
  role: 'admin'
  email: string
  title: string
}

export type AppUser = ResidentProfile | HelperProfile | AdminProfile

export interface BookingRecord {
  id: string
  societyId: string
  serviceId: string
  serviceNameSnapshot: string
  residentId: string
  residentNameSnapshot: string
  assignedHelperId: string | null
  assignedHelperNameSnapshot: string | null
  assignedHelperVerifiedSnapshot: boolean | null
  status: BookingStatus
  /** Society-local date YYYY-MM-DD */
  serviceDate: string
  /** Requested start time in epoch ms */
  requestedTimeMs: number
  /** Duration in minutes */
  estimatedDurationMinutes: number
  instructions: string
  createdAt: number
  updatedAt: number
  expiresAt: number
  acceptedAt: number | null
  completionRequestedAt: number | null
  completedAt: number | null
  cancelledAt: number | null
  cancelledByRole: UserRole | null
  cancellationReason: string | null
  expiredAt: number | null
  disputedAt: number | null
  disputeReason: string | null
  disputeResolution: string | null
  disputeResolvedAt: number | null
  lastRedistributedAt: number | null
  rejectedHelperIds: string[]
  redistributionCount: number
}

/**
 * Privacy-safe resident view of a booking.
 * Helper contact phone is ONLY present once accepted/completion_pending/completed/disputed.
 */
export interface ResidentBookingView extends BookingRecord {
  eligibleFreeCountAtView: number
  activeOfferCount: number
  helperContactPhone: string | null
}

/**
 * Privacy-safe helper view of an incoming offer.
 * Resident phone and flat number are NEVER included on offers!
 */
export interface HelperOfferView {
  id: string
  bookingId: string
  societyId: string
  helperId: string
  serviceId: string
  serviceName: string
  requestedTimeMs: number
  estimatedDurationMinutes: number
  /** Minimal non-identifying context only (e.g., "Block B • Verified Resident") */
  minimalResidentContext: string
  instructions: string
  status: OfferStatus
  createdAt: number
  expiresAt: number
  respondedAt: number | null
}

/**
 * Authorized helper view of their OWN assigned active/past booking.
 * Resident flat and phone are included ONLY because this helper won the booking.
 */
export interface HelperAssignedBookingView {
  id: string
  societyId: string
  serviceId: string
  serviceNameSnapshot: string
  status: BookingStatus
  serviceDate: string
  requestedTimeMs: number
  estimatedDurationMinutes: number
  instructions: string
  residentName: string
  residentFlatNumber: string
  residentBlock: string
  residentPhone: string
  acceptedAt: number | null
  completionRequestedAt: number | null
  completedAt: number | null
  cancelledAt: number | null
  disputedAt: number | null
  disputeReason: string | null
  createdAt: number
}

/** Admin view enriches booking with offer counts & display metadata */
export interface AdminBookingView extends BookingRecord {
  residentFlatNumber: string
  residentPhone: string
  helperPhone: string | null
  activeOfferCount: number
  totalOfferCount: number
  rejectedOfferCount: number
  supersededOfferCount: number
}

export interface OfferRecord {
  id: string
  bookingId: string
  societyId: string
  helperId: string
  status: OfferStatus
  createdAt: number
  updatedAt: number
  expiresAt: number
  respondedAt: number | null
}

export interface AppNotification {
  id: string
  societyId: string
  userId: string
  title: string
  body: string
  kind: NotificationKind
  bookingId: string | null
  read: boolean
  createdAt: number
}

export interface AuditLogEntry {
  id: string
  societyId: string
  actorId: string
  actorRole: UserRole | 'system'
  action: string
  targetId: string
  summary: string
  createdAt: number
}

export interface ServiceAvailabilitySummary {
  service: ServiceCategory
  eligibleFreeCount: number
  totalActiveVerifiedHelpers: number
}

export interface AdminMetrics {
  totalResidents: number
  activeResidents: number
  totalHelpers: number
  verifiedHelpers: number
  freeHelpers: number
  busyHelpers: number
  activeBookings: number
  pendingRequests: number
  completionPendingBookings: number
  completedBookings: number
  cancelledBookings: number
  expiredBookings: number
  disputedBookings: number
}

export interface AdminReportData {
  metrics: AdminMetrics
  serviceDemand: Array<{
    serviceId: string
    serviceName: string
    totalRequests: number
    completed: number
    pending: number
    cancelled: number
    expired: number
    disputed: number
  }>
  completionRatePercent: number | null
  cancellationRatePercent: number | null
  expiryRatePercent: number | null
  totalBookings: number
  helperUtilization: Array<{
    helperId: string
    helperName: string
    isVerified: boolean
    availability: AvailabilityStatus
    completedCount: number
    activeCount: number
  }>
}

export interface AuthSession {
  userId: string
  role: UserRole
  societyId: string
  authUid: string
  authenticatedAt: number
  mode: BackendMode
}

export interface OtpChallengeResult {
  challengeId: string
  phoneE164: string
  expiresAt: number
  /** Present ONLY in clearly labeled local demonstration simulation mode */
  demoOtpCode?: string
}

export interface CreateBookingInput {
  serviceId: string
  requestedTimeMs: number
  estimatedDurationMinutes: number
  instructions: string
}

export interface AdminCreateResidentInput {
  name: string
  phoneE164: string
  flatNumber: string
  block: string
}

export interface AdminUpdateResidentInput {
  residentId: string
  name?: string
  phoneE164?: string
  flatNumber?: string
  block?: string
  status?: AccountStatus
}

export interface AdminCreateHelperInput {
  name: string
  phoneE164: string
  serviceIds: string[]
  isVerified: boolean
  experienceYears?: number
}

export interface AdminUpdateHelperInput {
  helperId: string
  name?: string
  phoneE164?: string
  serviceIds?: string[]
  isVerified?: boolean
  status?: AccountStatus
  experienceYears?: number
}

export interface AdminUpdateServiceInput {
  id?: string
  name: string
  nameHi: string
  description: string
  descriptionHi: string
  icon: ServiceCategory['icon']
  defaultDurationMinutes: number
  isActive: boolean
}

export type AppErrorCode =
  | 'UNAUTHENTICATED'
  | 'UNAUTHORIZED'
  | 'ACCOUNT_NOT_FOUND'
  | 'ACCOUNT_INACTIVE'
  | 'WRONG_SOCIETY'
  | 'INVALID_PHONE'
  | 'INVALID_OTP'
  | 'OTP_RATE_LIMITED'
  | 'INVALID_CREDENTIALS'
  | 'PHONE_ALREADY_EXISTS'
  | 'INVALID_TIME'
  | 'BOOKING_NOT_FOUND'
  | 'BOOKING_NOT_PENDING'
  | 'BOOKING_EXPIRED'
  | 'BOOKING_ALREADY_ACCEPTED'
  | 'OFFER_NOT_AVAILABLE'
  | 'HELPER_NOT_VERIFIED'
  | 'HELPER_NOT_FREE'
  | 'HELPER_HAS_ACTIVE_BOOKING'
  | 'SERVICE_NOT_PROVIDED'
  | 'INVALID_STATUS_TRANSITION'
  | 'VALIDATION_ERROR'
  | 'NOT_SUPPORTED_IN_MODE'

export class BackendError extends Error {
  readonly code: AppErrorCode

  constructor(code: AppErrorCode, message: string) {
    super(message)
    this.name = 'BackendError'
    this.code = code
  }
}

export interface ResidentSnapshot {
  society: Society
  user: ResidentProfile
  services: ServiceAvailabilitySummary[]
  bookings: ResidentBookingView[]
  notifications: AppNotification[]
  serverTimeMs: number
}

export interface HelperSnapshot {
  society: Society
  user: HelperProfile
  services: ServiceCategory[]
  incomingOffers: HelperOfferView[]
  activeBooking: HelperAssignedBookingView | null
  history: HelperAssignedBookingView[]
  notifications: AppNotification[]
  serverTimeMs: number
}

export interface AdminSnapshot {
  society: Society
  user: AdminProfile
  services: ServiceCategory[]
  residents: ResidentProfile[]
  helpers: HelperProfile[]
  bookings: AdminBookingView[]
  notifications: AppNotification[]
  auditLog: AuditLogEntry[]
  metrics: AdminMetrics
  reports: AdminReportData
  serverTimeMs: number
}
