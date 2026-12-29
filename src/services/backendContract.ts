import type {
  AdminCreateHelperInput,
  AdminCreateResidentInput,
  AdminSnapshot,
  AdminUpdateHelperInput,
  AdminUpdateResidentInput,
  AdminUpdateServiceInput,
  AuthSession,
  AvailabilityStatus,
  BackendMode,
  BookingRecord,
  CreateBookingInput,
  HelperProfile,
  HelperSnapshot,
  LanguageCode,
  OtpChallengeResult,
  ResidentProfile,
  ResidentSnapshot,
  ServiceCategory,
} from '../domain/types'

/**
 * Shared typed contract between the Frontend and the Trusted Backend.
 * Both the Local Simulation Backend (with real cross-tab atomic sync) and
 * the Firebase Cloud Functions + Firestore adapter implement this interface.
 */
export interface FreeSlotBackend {
  readonly mode: BackendMode

  // Authentication & identity linking (no open self-registration)
  getCurrentSession(): Promise<AuthSession | null>
  requestPhoneOtp(phoneRaw: string): Promise<OtpChallengeResult>
  verifyPhoneOtpAndAuthorize(challengeId: string, otpCode: string): Promise<AuthSession>
  signInAdmin(email: string, password: string): Promise<AuthSession>
  signOut(): Promise<void>

  // Real-time role-scoped snapshots (return unsubscribe function)
  subscribeResidentSnapshot(
    session: AuthSession,
    onData: (snapshot: ResidentSnapshot) => void,
    onError: (err: Error) => void,
  ): () => void

  subscribeHelperSnapshot(
    session: AuthSession,
    onData: (snapshot: HelperSnapshot) => void,
    onError: (err: Error) => void,
  ): () => void

  subscribeAdminSnapshot(
    session: AuthSession,
    onData: (snapshot: AdminSnapshot) => void,
    onError: (err: Error) => void,
  ): () => void

  // Shared user actions
  markNotificationRead(session: AuthSession, notificationId: string): Promise<void>
  markAllNotificationsRead(session: AuthSession): Promise<void>
  updatePreferredLanguage(session: AuthSession, language: LanguageCode): Promise<void>

  // Resident actions
  createBooking(session: AuthSession, input: CreateBookingInput): Promise<BookingRecord>
  cancelBooking(session: AuthSession, bookingId: string, reason?: string): Promise<void>
  confirmBookingCompletion(session: AuthSession, bookingId: string): Promise<void>
  reportBookingIssue(session: AuthSession, bookingId: string, reason: string): Promise<void>

  // Helper actions
  setHelperAvailability(
    session: AuthSession,
    availability: AvailabilityStatus,
  ): Promise<{ availability: AvailabilityStatus; reverseMatchedCount: number }>
  acceptOffer(session: AuthSession, offerId: string): Promise<{ bookingId: string }>
  rejectOffer(session: AuthSession, offerId: string): Promise<void>
  markWorkCompleted(session: AuthSession, bookingId: string): Promise<void>

  // Admin actions
  createResident(session: AuthSession, input: AdminCreateResidentInput): Promise<ResidentProfile>
  updateResident(session: AuthSession, input: AdminUpdateResidentInput): Promise<ResidentProfile>
  createHelper(session: AuthSession, input: AdminCreateHelperInput): Promise<HelperProfile>
  updateHelper(session: AuthSession, input: AdminUpdateHelperInput): Promise<HelperProfile>
  upsertServiceCategory(
    session: AuthSession,
    input: AdminUpdateServiceInput,
  ): Promise<ServiceCategory>
  resolveDispute(
    session: AuthSession,
    bookingId: string,
    outcome: 'completed' | 'cancelled',
    resolutionNote: string,
  ): Promise<void>
  adminCancelBooking(session: AuthSession, bookingId: string, reason: string): Promise<void>
  adminTriggerRedistribution(session: AuthSession, bookingId: string): Promise<{ newlyNotified: number }>
  updateSocietySettings(
    session: AuthSession,
    updates: { name?: string; address?: string; bookingExpiryMinutes?: number },
  ): Promise<void>

  // Simulation-only helper (throws NOT_SUPPORTED_IN_MODE in Firebase mode)
  resetDemoData?(): Promise<void>
}
