import {
  ACTIVE_BOOKING_STATUSES,
  DEMO_ACCOUNTS,
  OPEN_BOOKING_STATUSES,
} from '../../domain/constants'
import {
  getLocalDateString,
  isValidPhoneE164,
  isValidSameDayFutureTime,
  normalizePhoneE164,
} from '../../domain/time'
import {
  BackendError,
  type AdminBookingView,
  type AdminCreateHelperInput,
  type AdminCreateResidentInput,
  type AdminMetrics,
  type AdminProfile,
  type AdminReportData,
  type AdminSnapshot,
  type AdminUpdateHelperInput,
  type AdminUpdateResidentInput,
  type AdminUpdateServiceInput,
  type AppNotification,
  type AppUser,
  type AuthSession,
  type AvailabilityStatus,
  type BookingRecord,
  type CreateBookingInput,
  type HelperAssignedBookingView,
  type HelperOfferView,
  type HelperProfile,
  type HelperSnapshot,
  type LanguageCode,
  type NotificationKind,
  type OtpChallengeResult,
  type ResidentBookingView,
  type ResidentProfile,
  type ResidentSnapshot,
  type ServiceCategory,
  type UserRole,
} from '../../domain/types'
import type { FreeSlotBackend } from '../backendContract'
import type { LocalDatabaseState } from './seed'
import { localStore } from './store'

function uid(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}_${Date.now().toString(36)}_${rand}`
}

function addNotification(
  db: LocalDatabaseState,
  userId: string,
  title: string,
  body: string,
  kind: NotificationKind,
  bookingId: string | null,
  nowMs: number,
): void {
  const ntf: AppNotification = {
    id: uid('ntf'),
    societyId: db.society.id,
    userId,
    title,
    body,
    kind,
    bookingId,
    read: false,
    createdAt: nowMs,
  }
  db.notifications.unshift(ntf)
  if (db.notifications.length > 200) {
    db.notifications.length = 200
  }
}

function addAudit(
  db: LocalDatabaseState,
  actorId: string,
  actorRole: UserRole | 'system',
  action: string,
  targetId: string,
  summary: string,
  nowMs: number,
): void {
  db.auditLog.unshift({
    id: uid('aud'),
    societyId: db.society.id,
    actorId,
    actorRole,
    action,
    targetId,
    summary,
    createdAt: nowMs,
  })
  if (db.auditLog.length > 200) {
    db.auditLog.length = 200
  }
}

function isHelperEligibleForService(
  helper: HelperProfile,
  serviceId: string,
  societyId: string,
): boolean {
  return (
    helper.societyId === societyId &&
    helper.status === 'active' &&
    helper.isVerified &&
    helper.availability === 'free' &&
    helper.activeBookingId === null &&
    helper.serviceIds.includes(serviceId)
  )
}

function getAllUsers(db: LocalDatabaseState): AppUser[] {
  return [...db.residents, ...db.helpers, ...db.admins]
}

function findUserByPhone(db: LocalDatabaseState, phoneE164: string): AppUser | undefined {
  return (
    db.residents.find((r) => r.phoneE164 === phoneE164) ??
    db.helpers.find((h) => h.phoneE164 === phoneE164) ??
    db.admins.find((a) => a.phoneE164 === phoneE164)
  )
}

function assertAuthorizedSession(
  db: LocalDatabaseState,
  session: AuthSession | null,
  requiredRole?: UserRole,
): AppUser {
  if (!session) {
    throw new BackendError('UNAUTHENTICATED', 'Please sign in to continue.')
  }
  const user = getAllUsers(db).find((u) => u.id === session.userId)
  if (!user) {
    throw new BackendError('ACCOUNT_NOT_FOUND', 'Your account could not be found.')
  }
  if (user.status !== 'active') {
    throw new BackendError(
      'ACCOUNT_INACTIVE',
      'This account is inactive. Please contact your Society Admin.',
    )
  }
  if (user.societyId !== db.society.id || session.societyId !== db.society.id) {
    throw new BackendError('WRONG_SOCIETY', 'Unauthorized society access.')
  }
  if (requiredRole && user.role !== requiredRole) {
    throw new BackendError('UNAUTHORIZED', 'You do not have permission for this action.')
  }
  return user
}

/**
 * Expires any pending bookings past expiresAt and marks their pending offers expired.
 */
function sweepExpiredBookings(db: LocalDatabaseState, nowMs: number): boolean {
  let changed = false
  for (const booking of db.bookings) {
    if (booking.status === 'pending' && nowMs >= booking.expiresAt) {
      booking.status = 'expired'
      booking.expiredAt = nowMs
      booking.updatedAt = nowMs
      changed = true

      for (const offer of db.offers) {
        if (offer.bookingId === booking.id && offer.status === 'pending') {
          offer.status = 'expired'
          offer.updatedAt = nowMs
        }
      }

      addNotification(
        db,
        booking.residentId,
        'Booking request expired',
        `No helper accepted your ${booking.serviceNameSnapshot} request within ${db.society.bookingExpiryMinutes} minutes.`,
        'warning',
        booking.id,
        nowMs,
      )
      addAudit(
        db,
        'system',
        'system',
        'BOOKING_EXPIRED',
        booking.id,
        `${booking.serviceNameSnapshot} request expired with no acceptance.`,
        nowMs,
      )
    }
  }
  return changed
}

/**
 * Broadcasts or redistributes a pending booking to newly eligible Free helpers.
 * Never duplicates pending offers and never re-sends to rejecting helpers.
 */
function distributeBookingToEligibleHelpers(
  db: LocalDatabaseState,
  booking: BookingRecord,
  nowMs: number,
  isRedistribution: boolean,
): number {
  if (booking.status !== 'pending' || nowMs >= booking.expiresAt) return 0

  const eligibleHelpers = db.helpers.filter(
    (h) =>
      isHelperEligibleForService(h, booking.serviceId, booking.societyId) &&
      !booking.rejectedHelperIds.includes(h.id),
  )

  let newlyNotified = 0
  for (const helper of eligibleHelpers) {
    const existingPending = db.offers.find(
      (o) => o.bookingId === booking.id && o.helperId === helper.id && o.status === 'pending',
    )
    if (existingPending) continue

    db.offers.unshift({
      id: uid('off'),
      bookingId: booking.id,
      societyId: booking.societyId,
      helperId: helper.id,
      status: 'pending',
      createdAt: nowMs,
      updatedAt: nowMs,
      expiresAt: booking.expiresAt,
      respondedAt: null,
    })

    // Privacy rule: NO flat number or resident phone in offer notifications!
    addNotification(
      db,
      helper.id,
      `New ${booking.serviceNameSnapshot} request`,
      `A ${booking.estimatedDurationMinutes}-min request is available. Tap to view and respond.`,
      'info',
      booking.id,
      nowMs,
    )
    newlyNotified += 1
  }

  if (isRedistribution && newlyNotified > 0) {
    booking.lastRedistributedAt = nowMs
    booking.redistributionCount += 1
    booking.updatedAt = nowMs
    addAudit(
      db,
      'system',
      'system',
      'BOOKING_REDISTRIBUTED',
      booking.id,
      `Redistributed ${booking.serviceNameSnapshot} request to ${newlyNotified} newly eligible helper(s).`,
      nowMs,
    )
  }

  return newlyNotified
}

function buildMetrics(db: LocalDatabaseState): AdminMetrics {
  const activeResidents = db.residents.filter((r) => r.status === 'active').length
  const activeHelpers = db.helpers.filter((h) => h.status === 'active')
  const verifiedHelpers = activeHelpers.filter((h) => h.isVerified).length
  const freeHelpers = activeHelpers.filter((h) => h.isVerified && h.availability === 'free').length
  const busyHelpers = activeHelpers.filter((h) => h.availability === 'busy').length

  return {
    totalResidents: db.residents.length,
    activeResidents,
    totalHelpers: db.helpers.length,
    verifiedHelpers,
    freeHelpers,
    busyHelpers,
    activeBookings: db.bookings.filter((b) => ACTIVE_BOOKING_STATUSES.includes(b.status)).length,
    pendingRequests: db.bookings.filter((b) => b.status === 'pending').length,
    completionPendingBookings: db.bookings.filter((b) => b.status === 'completion_pending').length,
    completedBookings: db.bookings.filter((b) => b.status === 'completed').length,
    cancelledBookings: db.bookings.filter((b) => b.status === 'cancelled').length,
    expiredBookings: db.bookings.filter((b) => b.status === 'expired').length,
    disputedBookings: db.bookings.filter((b) => b.status === 'disputed').length,
  }
}

function buildReports(db: LocalDatabaseState): AdminReportData {
  const metrics = buildMetrics(db)
  const totalBookings = db.bookings.length

  const serviceDemand = db.services.map((svc) => {
    const related = db.bookings.filter((b) => b.serviceId === svc.id)
    return {
      serviceId: svc.id,
      serviceName: svc.name,
      totalRequests: related.length,
      completed: related.filter((b) => b.status === 'completed').length,
      pending: related.filter((b) => b.status === 'pending').length,
      cancelled: related.filter((b) => b.status === 'cancelled').length,
      expired: related.filter((b) => b.status === 'expired').length,
      disputed: related.filter((b) => b.status === 'disputed').length,
    }
  })

  const helperUtilization = db.helpers.map((h) => ({
    helperId: h.id,
    helperName: h.name,
    isVerified: h.isVerified,
    availability: h.availability,
    completedCount: db.bookings.filter(
      (b) => b.assignedHelperId === h.id && b.status === 'completed',
    ).length,
    activeCount: db.bookings.filter(
      (b) => b.assignedHelperId === h.id && ACTIVE_BOOKING_STATUSES.includes(b.status),
    ).length,
  }))

  const pct = (part: number, whole: number) =>
    whole > 0 ? Math.round((part / whole) * 100) : null

  return {
    metrics,
    serviceDemand,
    completionRatePercent: pct(metrics.completedBookings, totalBookings),
    cancellationRatePercent: pct(metrics.cancelledBookings, totalBookings),
    expiryRatePercent: pct(metrics.expiredBookings, totalBookings),
    totalBookings,
    helperUtilization,
  }
}

function toResidentSnapshot(db: LocalDatabaseState, user: ResidentProfile, nowMs: number): ResidentSnapshot {
  const activeServices = [...db.services]
    .filter((s) => s.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)

  const services = activeServices.map((service) => {
    const eligibleFreeCount = db.helpers.filter((h) =>
      isHelperEligibleForService(h, service.id, db.society.id),
    ).length
    const totalActiveVerifiedHelpers = db.helpers.filter(
      (h) =>
        h.societyId === db.society.id &&
        h.status === 'active' &&
        h.isVerified &&
        h.serviceIds.includes(service.id),
    ).length
    return { service, eligibleFreeCount, totalActiveVerifiedHelpers }
  })

  const bookings: ResidentBookingView[] = db.bookings
    .filter((b) => b.residentId === user.id && b.societyId === db.society.id)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((booking) => {
      const canSeeHelperContact =
        booking.assignedHelperId !== null &&
        (booking.status === 'accepted' ||
          booking.status === 'completion_pending' ||
          booking.status === 'completed' ||
          booking.status === 'disputed')
      const assignedHelper = canSeeHelperContact
        ? db.helpers.find((h) => h.id === booking.assignedHelperId)
        : undefined
      const eligibleFreeCountAtView = db.helpers.filter(
        (h) =>
          isHelperEligibleForService(h, booking.serviceId, db.society.id) &&
          !booking.rejectedHelperIds.includes(h.id),
      ).length
      const activeOfferCount = db.offers.filter(
        (o) => o.bookingId === booking.id && o.status === 'pending',
      ).length

      return {
        ...booking,
        eligibleFreeCountAtView,
        activeOfferCount,
        helperContactPhone: assignedHelper?.phoneE164 ?? null,
      }
    })

  const notifications = db.notifications
    .filter((n) => n.userId === user.id)
    .sort((a, b) => b.createdAt - a.createdAt)

  return {
    society: db.society,
    user,
    services,
    bookings,
    notifications,
    serverTimeMs: nowMs,
  }
}

function toHelperSnapshot(db: LocalDatabaseState, user: HelperProfile, nowMs: number): HelperSnapshot {
  const incomingOffers: HelperOfferView[] = db.offers
    .filter((o) => o.helperId === user.id && o.status === 'pending')
    .map((offer) => {
      const booking = db.bookings.find((b) => b.id === offer.bookingId)
      if (!booking || booking.status !== 'pending' || nowMs >= booking.expiresAt) return null
      const resident = db.residents.find((r) => r.id === booking.residentId)
      // Strict privacy: never reveal flatNumber or phoneE164 on offers!
      const minimalResidentContext = resident
        ? `${resident.block} • Verified Resident`
        : 'Verified Society Resident'

      return {
        id: offer.id,
        bookingId: booking.id,
        societyId: booking.societyId,
        helperId: offer.helperId,
        serviceId: booking.serviceId,
        serviceName: booking.serviceNameSnapshot,
        requestedTimeMs: booking.requestedTimeMs,
        estimatedDurationMinutes: booking.estimatedDurationMinutes,
        minimalResidentContext,
        instructions: booking.instructions,
        status: offer.status,
        createdAt: offer.createdAt,
        expiresAt: booking.expiresAt,
        respondedAt: offer.respondedAt,
      } satisfies HelperOfferView
    })
    .filter((x): x is HelperOfferView => x !== null)
    .sort((a, b) => a.expiresAt - b.expiresAt)

  const toAssignedView = (booking: BookingRecord): HelperAssignedBookingView => {
    const resident = db.residents.find((r) => r.id === booking.residentId)
    return {
      id: booking.id,
      societyId: booking.societyId,
      serviceId: booking.serviceId,
      serviceNameSnapshot: booking.serviceNameSnapshot,
      status: booking.status,
      serviceDate: booking.serviceDate,
      requestedTimeMs: booking.requestedTimeMs,
      estimatedDurationMinutes: booking.estimatedDurationMinutes,
      instructions: booking.instructions,
      residentName: resident?.name ?? booking.residentNameSnapshot,
      residentFlatNumber: resident?.flatNumber ?? '—',
      residentBlock: resident?.block ?? '—',
      residentPhone: resident?.phoneE164 ?? '',
      acceptedAt: booking.acceptedAt,
      completionRequestedAt: booking.completionRequestedAt,
      completedAt: booking.completedAt,
      cancelledAt: booking.cancelledAt,
      disputedAt: booking.disputedAt,
      disputeReason: booking.disputeReason,
      createdAt: booking.createdAt,
    }
  }

  const assignedBookings = db.bookings
    .filter((b) => b.assignedHelperId === user.id && b.societyId === db.society.id)
    .sort((a, b) => b.createdAt - a.createdAt)

  const activeBookingRecord = assignedBookings.find((b) =>
    ACTIVE_BOOKING_STATUSES.includes(b.status),
  )
  const historyRecords = assignedBookings.filter((b) => !ACTIVE_BOOKING_STATUSES.includes(b.status))

  const notifications = db.notifications
    .filter((n) => n.userId === user.id)
    .sort((a, b) => b.createdAt - a.createdAt)

  return {
    society: db.society,
    user,
    services: [...db.services].sort((a, b) => a.sortOrder - b.sortOrder),
    incomingOffers,
    activeBooking: activeBookingRecord ? toAssignedView(activeBookingRecord) : null,
    history: historyRecords.map(toAssignedView),
    notifications,
    serverTimeMs: nowMs,
  }
}

function toAdminSnapshot(db: LocalDatabaseState, user: AdminProfile, nowMs: number): AdminSnapshot {
  const bookings: AdminBookingView[] = [...db.bookings]
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((booking) => {
      const resident = db.residents.find((r) => r.id === booking.residentId)
      const helper = booking.assignedHelperId
        ? db.helpers.find((h) => h.id === booking.assignedHelperId)
        : undefined
      const bookingOffers = db.offers.filter((o) => o.bookingId === booking.id)

      return {
        ...booking,
        residentFlatNumber: resident?.flatNumber ?? '—',
        residentPhone: resident?.phoneE164 ?? '',
        helperPhone: helper?.phoneE164 ?? null,
        activeOfferCount: bookingOffers.filter((o) => o.status === 'pending').length,
        totalOfferCount: bookingOffers.length,
        rejectedOfferCount: bookingOffers.filter((o) => o.status === 'rejected').length,
        supersededOfferCount: bookingOffers.filter((o) => o.status === 'superseded').length,
      }
    })

  return {
    society: db.society,
    user,
    services: [...db.services].sort((a, b) => a.sortOrder - b.sortOrder),
    residents: [...db.residents].sort((a, b) => a.name.localeCompare(b.name)),
    helpers: [...db.helpers].sort((a, b) => a.name.localeCompare(b.name)),
    bookings,
    notifications: db.notifications
      .filter((n) => n.userId === user.id)
      .sort((a, b) => b.createdAt - a.createdAt),
    auditLog: [...db.auditLog].sort((a, b) => b.createdAt - a.createdAt).slice(0, 60),
    metrics: buildMetrics(db),
    reports: buildReports(db),
    serverTimeMs: nowMs,
  }
}

// Gentle realistic latency so loading feedback & backend-first transitions feel honest
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export class LocalSimulationBackend implements FreeSlotBackend {
  readonly mode = 'local' as const

  async getCurrentSession(): Promise<AuthSession | null> {
    const session = localStore.readSession<AuthSession>()
    if (!session) return null
    const db = localStore.read()
    const user = getAllUsers(db).find((u) => u.id === session.userId)
    if (!user || user.status !== 'active' || user.societyId !== db.society.id) {
      localStore.writeSession(null)
      return null
    }
    return session
  }

  async requestPhoneOtp(phoneRaw: string): Promise<OtpChallengeResult> {
    await delay(280)
    const phoneE164 = normalizePhoneE164(phoneRaw)
    if (!isValidPhoneE164(phoneE164)) {
      throw new BackendError(
        'INVALID_PHONE',
        'Enter a valid mobile number (e.g. 9800011001 or +919800011001).',
      )
    }

    const nowMs = Date.now()
    return localStore.transaction((db) => {
      // Rate limiting protection (Section 3.5)
      const windowMs = 2 * 60_000
      const recent = (db.otpRateLimits[phoneE164] ?? []).filter((ts) => nowMs - ts < windowMs)
      if (recent.length >= 6) {
        throw new BackendError(
          'OTP_RATE_LIMITED',
          'Too many OTP requests for this number. Please wait a couple of minutes.',
        )
      }
      recent.push(nowMs)
      db.otpRateLimits[phoneE164] = recent

      const challengeId = uid('otp')
      const expiresAt = nowMs + 5 * 60_000
      db.otpChallenges = db.otpChallenges.filter((c) => c.expiresAt > nowMs)
      db.otpChallenges.push({
        id: challengeId,
        phoneE164,
        code: DEMO_ACCOUNTS.demoOtpCode,
        createdAt: nowMs,
        expiresAt,
        attempts: 0,
      })

      return {
        result: {
          challengeId,
          phoneE164,
          expiresAt,
          demoOtpCode: DEMO_ACCOUNTS.demoOtpCode,
        },
        changed: true,
      }
    })
  }

  async verifyPhoneOtpAndAuthorize(challengeId: string, otpCode: string): Promise<AuthSession> {
    await delay(320)
    const nowMs = Date.now()
    const cleanOtp = otpCode.trim()

    return localStore.transaction((db) => {
      const challenge = db.otpChallenges.find((c) => c.id === challengeId)
      if (!challenge || nowMs > challenge.expiresAt) {
        throw new BackendError('INVALID_OTP', 'OTP has expired. Please request a new code.')
      }
      if (challenge.attempts >= 5) {
        throw new BackendError('OTP_RATE_LIMITED', 'Maximum OTP attempts reached. Request a new code.')
      }
      challenge.attempts += 1

      if (challenge.code !== cleanOtp) {
        return (() => {
          localStore.write(db, false)
          throw new BackendError('INVALID_OTP', 'Incorrect OTP code. Please try again.')
        })()
      }

      // Remove used challenge
      db.otpChallenges = db.otpChallenges.filter((c) => c.id !== challengeId)

      // CRITICAL SECURITY CHECK (Section 3.3):
      // Phone OTP verification does NOT allow open registration.
      const user = findUserByPhone(db, challenge.phoneE164)
      if (!user) {
        throw new BackendError(
          'ACCOUNT_NOT_FOUND',
          'No provisioned FreeSlot account was found for this mobile number. Only your Society Admin can create Resident and Helper accounts.',
        )
      }
      if (user.role === 'admin') {
        throw new BackendError(
          'UNAUTHORIZED',
          'Society Admin accounts must sign in using Email & Password.',
        )
      }
      if (user.status !== 'active') {
        throw new BackendError(
          'ACCOUNT_INACTIVE',
          'Your account is currently deactivated. Please contact your Society Admin.',
        )
      }
      if (user.societyId !== db.society.id) {
        throw new BackendError(
          'WRONG_SOCIETY',
          'This account does not belong to the authorized society.',
        )
      }

      // Controlled onboarding link (Section 3.4): link identity to existing account without replacing it
      if (!user.authUid) {
        user.authUid = `sim_uid_${user.id}`
        user.linkedAt = nowMs
        user.updatedAt = nowMs
        addAudit(
          db,
          user.id,
          user.role,
          'IDENTITY_LINKED',
          user.id,
          `Linked verified phone identity (${user.phoneE164}) to provisioned ${user.role} account.`,
          nowMs,
        )
      }

      const session: AuthSession = {
        userId: user.id,
        role: user.role,
        societyId: user.societyId,
        authUid: user.authUid,
        authenticatedAt: nowMs,
        mode: 'local',
      }
      localStore.writeSession(session)

      return { result: session, changed: true }
    })
  }

  async signInAdmin(email: string, password: string): Promise<AuthSession> {
    await delay(280)
    const normalizedEmail = email.trim().toLowerCase()
    const nowMs = Date.now()

    return localStore.transaction((db) => {
      const expectedPassword = db.adminCredentials[normalizedEmail]
      const admin = db.admins.find((a) => a.email.toLowerCase() === normalizedEmail)

      if (!admin || !expectedPassword || expectedPassword !== password) {
        throw new BackendError('INVALID_CREDENTIALS', 'Invalid admin email or password.')
      }
      if (admin.status !== 'active') {
        throw new BackendError('ACCOUNT_INACTIVE', 'This admin account is inactive.')
      }

      const session: AuthSession = {
        userId: admin.id,
        role: 'admin',
        societyId: admin.societyId,
        authUid: admin.authUid ?? `sim_uid_${admin.id}`,
        authenticatedAt: nowMs,
        mode: 'local',
      }
      localStore.writeSession(session)
      return { result: session, changed: false }
    })
  }

  async signOut(): Promise<void> {
    localStore.writeSession(null)
  }

  subscribeResidentSnapshot(
    session: AuthSession,
    onData: (snapshot: ResidentSnapshot) => void,
    onError: (err: Error) => void,
  ): () => void {
    const emit = () => {
      try {
        const nowMs = Date.now()
        const snapshot = localStore.transaction((db) => {
          const changed = sweepExpiredBookings(db, nowMs)
          const user = assertAuthorizedSession(db, session, 'resident') as ResidentProfile
          return { result: toResidentSnapshot(db, user, nowMs), changed }
        })
        onData(snapshot)
      } catch (err) {
        onError(err instanceof Error ? err : new Error(String(err)))
      }
    }

    emit()
    const unsubStore = localStore.subscribe(emit)
    const interval = window.setInterval(emit, 15_000)
    return () => {
      unsubStore()
      window.clearInterval(interval)
    }
  }

  subscribeHelperSnapshot(
    session: AuthSession,
    onData: (snapshot: HelperSnapshot) => void,
    onError: (err: Error) => void,
  ): () => void {
    const emit = () => {
      try {
        const nowMs = Date.now()
        const snapshot = localStore.transaction((db) => {
          const changed = sweepExpiredBookings(db, nowMs)
          const user = assertAuthorizedSession(db, session, 'helper') as HelperProfile
          return { result: toHelperSnapshot(db, user, nowMs), changed }
        })
        onData(snapshot)
      } catch (err) {
        onError(err instanceof Error ? err : new Error(String(err)))
      }
    }

    emit()
    const unsubStore = localStore.subscribe(emit)
    const interval = window.setInterval(emit, 15_000)
    return () => {
      unsubStore()
      window.clearInterval(interval)
    }
  }

  subscribeAdminSnapshot(
    session: AuthSession,
    onData: (snapshot: AdminSnapshot) => void,
    onError: (err: Error) => void,
  ): () => void {
    const emit = () => {
      try {
        const nowMs = Date.now()
        const snapshot = localStore.transaction((db) => {
          const changed = sweepExpiredBookings(db, nowMs)
          const user = assertAuthorizedSession(db, session, 'admin') as AdminSnapshot['user']
          return { result: toAdminSnapshot(db, user, nowMs), changed }
        })
        onData(snapshot)
      } catch (err) {
        onError(err instanceof Error ? err : new Error(String(err)))
      }
    }

    emit()
    const unsubStore = localStore.subscribe(emit)
    const interval = window.setInterval(emit, 15_000)
    return () => {
      unsubStore()
      window.clearInterval(interval)
    }
  }

  async markNotificationRead(session: AuthSession, notificationId: string): Promise<void> {
    localStore.transaction((db) => {
      const user = assertAuthorizedSession(db, session)
      const ntf = db.notifications.find((n) => n.id === notificationId && n.userId === user.id)
      if (!ntf || ntf.read) return { result: undefined, changed: false }
      ntf.read = true
      return { result: undefined, changed: true }
    })
  }

  async markAllNotificationsRead(session: AuthSession): Promise<void> {
    localStore.transaction((db) => {
      const user = assertAuthorizedSession(db, session)
      let changed = false
      for (const ntf of db.notifications) {
        if (ntf.userId === user.id && !ntf.read) {
          ntf.read = true
          changed = true
        }
      }
      return { result: undefined, changed }
    })
  }

  async updatePreferredLanguage(session: AuthSession, language: LanguageCode): Promise<void> {
    localStore.transaction((db) => {
      const user = assertAuthorizedSession(db, session)
      user.preferredLanguage = language
      user.updatedAt = Date.now()
      return { result: undefined, changed: true }
    })
  }

  async createBooking(session: AuthSession, input: CreateBookingInput): Promise<BookingRecord> {
    await delay(280)
    const nowMs = Date.now()

    return localStore.transaction((db) => {
      sweepExpiredBookings(db, nowMs)
      const resident = assertAuthorizedSession(db, session, 'resident') as ResidentProfile
      const service = db.services.find((s) => s.id === input.serviceId && s.isActive)
      if (!service) {
        throw new BackendError('VALIDATION_ERROR', 'Selected service is unavailable.')
      }

      const timeCheck = isValidSameDayFutureTime(input.requestedTimeMs, nowMs, db.society.timezone)
      if (!timeCheck.valid) {
        throw new BackendError('INVALID_TIME', timeCheck.reason ?? 'Invalid booking time.')
      }

      if (
        !Number.isFinite(input.estimatedDurationMinutes) ||
        input.estimatedDurationMinutes < 15 ||
        input.estimatedDurationMinutes > 360
      ) {
        throw new BackendError('VALIDATION_ERROR', 'Choose a valid estimated duration.')
      }

      const expiresAt = nowMs + db.society.bookingExpiryMinutes * 60_000
      const booking: BookingRecord = {
        id: uid('bkg'),
        societyId: db.society.id,
        serviceId: service.id,
        serviceNameSnapshot: service.name,
        residentId: resident.id,
        residentNameSnapshot: resident.name,
        assignedHelperId: null,
        assignedHelperNameSnapshot: null,
        assignedHelperVerifiedSnapshot: null,
        status: 'pending',
        serviceDate: getLocalDateString(input.requestedTimeMs, db.society.timezone),
        requestedTimeMs: input.requestedTimeMs,
        estimatedDurationMinutes: input.estimatedDurationMinutes,
        instructions: input.instructions.trim().slice(0, 300),
        createdAt: nowMs,
        updatedAt: nowMs,
        expiresAt,
        acceptedAt: null,
        completionRequestedAt: null,
        completedAt: null,
        cancelledAt: null,
        cancelledByRole: null,
        cancellationReason: null,
        expiredAt: null,
        disputedAt: null,
        disputeReason: null,
        disputeResolution: null,
        disputeResolvedAt: null,
        lastRedistributedAt: null,
        rejectedHelperIds: [],
        redistributionCount: 0,
      }

      db.bookings.unshift(booking)
      const notifiedCount = distributeBookingToEligibleHelpers(db, booking, nowMs, false)

      addNotification(
        db,
        resident.id,
        `${service.name} request sent`,
        notifiedCount > 0
          ? `Sent simultaneously to ${notifiedCount} eligible Free helper${notifiedCount === 1 ? '' : 's'}. Expires in ${db.society.bookingExpiryMinutes} minutes.`
          : `No eligible Free helpers right now. Your request stays pending for ${db.society.bookingExpiryMinutes} minutes and will notify helpers who become Free.`,
        notifiedCount > 0 ? 'info' : 'warning',
        booking.id,
        nowMs,
      )

      addAudit(
        db,
        resident.id,
        'resident',
        'BOOKING_CREATED',
        booking.id,
        `Created same-day ${service.name} request; notified ${notifiedCount} eligible Free helper(s).`,
        nowMs,
      )

      return { result: structuredClone(booking), changed: true }
    })
  }

  async cancelBooking(session: AuthSession, bookingId: string, reason = ''): Promise<void> {
    await delay(240)
    const nowMs = Date.now()

    localStore.transaction((db) => {
      sweepExpiredBookings(db, nowMs)
      const resident = assertAuthorizedSession(db, session, 'resident') as ResidentProfile
      const booking = db.bookings.find(
        (b) => b.id === bookingId && b.residentId === resident.id,
      )
      if (!booking) {
        throw new BackendError('BOOKING_NOT_FOUND', 'Booking not found.')
      }
      if (booking.status !== 'pending' && booking.status !== 'accepted') {
        throw new BackendError(
          'INVALID_STATUS_TRANSITION',
          'Only pending or accepted bookings can be cancelled.',
        )
      }

      booking.status = 'cancelled'
      booking.cancelledAt = nowMs
      booking.cancelledByRole = 'resident'
      booking.cancellationReason = reason.trim() || 'Cancelled by resident'
      booking.updatedAt = nowMs

      for (const offer of db.offers) {
        if (offer.bookingId === booking.id && offer.status === 'pending') {
          offer.status = 'withdrawn'
          offer.updatedAt = nowMs
        }
      }

      // IMPORTANT RULE (Section 6.2): Helper remains BUSY after cancellation;
      // active booking lock is cleared so they can manually switch to FREE.
      if (booking.assignedHelperId) {
        const helper = db.helpers.find((h) => h.id === booking.assignedHelperId)
        if (helper && helper.activeBookingId === booking.id) {
          helper.activeBookingId = null
          helper.updatedAt = nowMs
          addNotification(
            db,
            helper.id,
            'Booking cancelled by resident',
            `Your ${booking.serviceNameSnapshot} booking was cancelled. You remain BUSY until you manually switch back to FREE.`,
            'warning',
            booking.id,
            nowMs,
          )
        }
      }

      addAudit(
        db,
        resident.id,
        'resident',
        'BOOKING_CANCELLED',
        booking.id,
        `Resident cancelled ${booking.serviceNameSnapshot} booking.`,
        nowMs,
      )

      return { result: undefined, changed: true }
    })
  }

  async confirmBookingCompletion(session: AuthSession, bookingId: string): Promise<void> {
    await delay(260)
    const nowMs = Date.now()

    localStore.transaction((db) => {
      const resident = assertAuthorizedSession(db, session, 'resident') as ResidentProfile
      const booking = db.bookings.find(
        (b) => b.id === bookingId && b.residentId === resident.id,
      )
      if (!booking) {
        throw new BackendError('BOOKING_NOT_FOUND', 'Booking not found.')
      }
      if (booking.status !== 'completion_pending') {
        throw new BackendError(
          'INVALID_STATUS_TRANSITION',
          'Completion can only be confirmed after the helper marks work completed.',
        )
      }

      booking.status = 'completed'
      booking.completedAt = nowMs
      booking.updatedAt = nowMs

      // Helper remains BUSY after completion; lock cleared so they manually toggle Free.
      if (booking.assignedHelperId) {
        const helper = db.helpers.find((h) => h.id === booking.assignedHelperId)
        if (helper && helper.activeBookingId === booking.id) {
          helper.activeBookingId = null
          helper.updatedAt = nowMs
          addNotification(
            db,
            helper.id,
            'Booking completed',
            `${resident.name} confirmed completion for ${booking.serviceNameSnapshot}. You remain BUSY until you switch to FREE.`,
            'success',
            booking.id,
            nowMs,
          )
        }
      }

      addAudit(
        db,
        resident.id,
        'resident',
        'BOOKING_COMPLETED',
        booking.id,
        `Resident confirmed completion of ${booking.serviceNameSnapshot}.`,
        nowMs,
      )

      return { result: undefined, changed: true }
    })
  }

  async reportBookingIssue(session: AuthSession, bookingId: string, reason: string): Promise<void> {
    await delay(260)
    const nowMs = Date.now()
    const trimmed = reason.trim()
    if (!trimmed) {
      throw new BackendError('VALIDATION_ERROR', 'Please describe the issue before submitting.')
    }

    localStore.transaction((db) => {
      const resident = assertAuthorizedSession(db, session, 'resident') as ResidentProfile
      const booking = db.bookings.find(
        (b) => b.id === bookingId && b.residentId === resident.id,
      )
      if (!booking) {
        throw new BackendError('BOOKING_NOT_FOUND', 'Booking not found.')
      }
      if (booking.status !== 'completion_pending' && booking.status !== 'accepted') {
        throw new BackendError(
          'INVALID_STATUS_TRANSITION',
          'Issues can only be reported on accepted or completion-pending bookings.',
        )
      }

      booking.status = 'disputed'
      booking.disputedAt = nowMs
      booking.disputeReason = trimmed.slice(0, 400)
      booking.updatedAt = nowMs

      for (const admin of db.admins) {
        addNotification(
          db,
          admin.id,
          'Issue reported on booking',
          `${resident.name} reported an issue on ${booking.serviceNameSnapshot} (${booking.id}).`,
          'error',
          booking.id,
          nowMs,
        )
      }

      if (booking.assignedHelperId) {
        addNotification(
          db,
          booking.assignedHelperId,
          'Issue reported — Admin reviewing',
          `An issue was reported on your ${booking.serviceNameSnapshot} booking. Society Admin will review it.`,
          'warning',
          booking.id,
          nowMs,
        )
      }

      addAudit(
        db,
        resident.id,
        'resident',
        'BOOKING_DISPUTED',
        booking.id,
        `Resident reported issue: ${trimmed.slice(0, 120)}`,
        nowMs,
      )

      return { result: undefined, changed: true }
    })
  }

  async setHelperAvailability(
    session: AuthSession,
    availability: AvailabilityStatus,
  ): Promise<{ availability: AvailabilityStatus; reverseMatchedCount: number }> {
    await delay(320)
    const nowMs = Date.now()

    return localStore.transaction((db) => {
      sweepExpiredBookings(db, nowMs)
      const helper = assertAuthorizedSession(db, session, 'helper') as HelperProfile

      if (availability === 'free') {
        if (!helper.isVerified) {
          throw new BackendError(
            'HELPER_NOT_VERIFIED',
            'Your profile must be verified by the Society Admin before marking yourself FREE.',
          )
        }
        if (helper.activeBookingId !== null) {
          throw new BackendError(
            'HELPER_HAS_ACTIVE_BOOKING',
            'Complete your active booking first before switching to FREE.',
          )
        }
      }

      const previous = helper.availability
      helper.availability = availability
      helper.availabilityUpdatedAt = nowMs
      helper.updatedAt = nowMs

      let reverseMatchedCount = 0
      // Reverse-matching (Section 8.6): when helper becomes FREE, match existing pending requests
      if (availability === 'free' && previous !== 'free') {
        const pendingBookings = db.bookings.filter(
          (b) =>
            b.status === 'pending' &&
            b.societyId === helper.societyId &&
            nowMs < b.expiresAt &&
            helper.serviceIds.includes(b.serviceId) &&
            !b.rejectedHelperIds.includes(helper.id),
        )
        for (const booking of pendingBookings) {
          reverseMatchedCount += distributeBookingToEligibleHelpers(db, booking, nowMs, true)
        }
      }

      addAudit(
        db,
        helper.id,
        'helper',
        'AVAILABILITY_CHANGED',
        helper.id,
        `${helper.name} switched availability to ${availability.toUpperCase()}${reverseMatchedCount > 0 ? ` (reverse-matched ${reverseMatchedCount} pending request(s))` : ''}.`,
        nowMs,
      )

      return {
        result: { availability: helper.availability, reverseMatchedCount },
        changed: true,
      }
    })
  }

  async acceptOffer(session: AuthSession, offerId: string): Promise<{ bookingId: string }> {
    await delay(320)
    const nowMs = Date.now()

    return localStore.transaction((db) => {
      sweepExpiredBookings(db, nowMs)
      const helper = assertAuthorizedSession(db, session, 'helper') as HelperProfile

      const offer = db.offers.find((o) => o.id === offerId && o.helperId === helper.id)
      if (!offer) {
        throw new BackendError('OFFER_NOT_AVAILABLE', 'This offer is no longer available.')
      }
      if (offer.status === 'superseded') {
        throw new BackendError(
          'BOOKING_ALREADY_ACCEPTED',
          'Another helper has already accepted this request.',
        )
      }
      if (offer.status !== 'pending') {
        throw new BackendError('OFFER_NOT_AVAILABLE', 'This offer can no longer be accepted.')
      }

      const booking = db.bookings.find((b) => b.id === offer.bookingId)
      if (!booking) {
        throw new BackendError('BOOKING_NOT_FOUND', 'Booking not found.')
      }
      if (booking.status === 'expired' || nowMs >= booking.expiresAt) {
        throw new BackendError('BOOKING_EXPIRED', 'This request has expired.')
      }
      if (booking.status === 'accepted' || booking.assignedHelperId !== null) {
        throw new BackendError(
          'BOOKING_ALREADY_ACCEPTED',
          'Another helper already accepted this booking.',
        )
      }
      if (booking.status !== 'pending') {
        throw new BackendError('BOOKING_NOT_PENDING', 'This booking is no longer open.')
      }
      if (!helper.isVerified) {
        throw new BackendError('HELPER_NOT_VERIFIED', 'Your profile must be verified to accept.')
      }
      if (helper.societyId !== booking.societyId) {
        throw new BackendError('WRONG_SOCIETY', 'Society mismatch.')
      }
      if (!helper.serviceIds.includes(booking.serviceId)) {
        throw new BackendError('SERVICE_NOT_PROVIDED', 'You are not assigned to this service.')
      }
      if (helper.availability !== 'free') {
        throw new BackendError('HELPER_NOT_FREE', 'Switch your status to FREE before accepting.')
      }
      if (helper.activeBookingId !== null) {
        throw new BackendError(
          'HELPER_HAS_ACTIVE_BOOKING',
          'You already have an active booking.',
        )
      }

      // ATOMIC WIN: update booking, helper, winning offer, and supersede competing offers
      booking.status = 'accepted'
      booking.assignedHelperId = helper.id
      booking.assignedHelperNameSnapshot = helper.name
      booking.assignedHelperVerifiedSnapshot = helper.isVerified
      booking.acceptedAt = nowMs
      booking.updatedAt = nowMs

      offer.status = 'accepted'
      offer.respondedAt = nowMs
      offer.updatedAt = nowMs

      helper.availability = 'busy'
      helper.activeBookingId = booking.id
      helper.availabilityUpdatedAt = nowMs
      helper.updatedAt = nowMs

      // Supersede other offers on THIS booking (Section 8.4)
      for (const other of db.offers) {
        if (other.bookingId === booking.id && other.id !== offer.id && other.status === 'pending') {
          other.status = 'superseded'
          other.updatedAt = nowMs
          addNotification(
            db,
            other.helperId,
            'Request already accepted',
            `Another helper accepted the ${booking.serviceNameSnapshot} request.`,
            'info',
            booking.id,
            nowMs,
          )
        }
      }

      // Withdraw winning helper's OTHER pending offers and redistribute those bookings (Section 8.5)
      const affectedBookingIds: string[] = []
      for (const helperOffer of db.offers) {
        if (
          helperOffer.helperId === helper.id &&
          helperOffer.id !== offer.id &&
          helperOffer.status === 'pending'
        ) {
          helperOffer.status = 'withdrawn'
          helperOffer.updatedAt = nowMs
          if (!affectedBookingIds.includes(helperOffer.bookingId)) {
            affectedBookingIds.push(helperOffer.bookingId)
          }
        }
      }

      for (const affectedId of affectedBookingIds) {
        const affected = db.bookings.find((b) => b.id === affectedId)
        if (affected && affected.status === 'pending' && nowMs < affected.expiresAt) {
          distributeBookingToEligibleHelpers(db, affected, nowMs, true)
        }
      }

      addNotification(
        db,
        booking.residentId,
        `${helper.name} accepted your request`,
        `Verified helper ${helper.name} accepted your ${booking.serviceNameSnapshot} booking. Contact details are now unlocked.`,
        'success',
        booking.id,
        nowMs,
      )

      addAudit(
        db,
        helper.id,
        'helper',
        'BOOKING_ACCEPTED',
        booking.id,
        `${helper.name} accepted ${booking.serviceNameSnapshot} booking; ${affectedBookingIds.length} competing offer(s) withdrawn & checked for redistribution.`,
        nowMs,
      )

      return { result: { bookingId: booking.id }, changed: true }
    })
  }

  async rejectOffer(session: AuthSession, offerId: string): Promise<void> {
    await delay(200)
    const nowMs = Date.now()

    localStore.transaction((db) => {
      const helper = assertAuthorizedSession(db, session, 'helper') as HelperProfile
      const offer = db.offers.find((o) => o.id === offerId && o.helperId === helper.id)
      if (!offer || offer.status !== 'pending') {
        throw new BackendError('OFFER_NOT_AVAILABLE', 'This offer is no longer pending.')
      }

      offer.status = 'rejected'
      offer.respondedAt = nowMs
      offer.updatedAt = nowMs

      const booking = db.bookings.find((b) => b.id === offer.bookingId)
      if (booking && !booking.rejectedHelperIds.includes(helper.id)) {
        booking.rejectedHelperIds.push(helper.id)
        booking.updatedAt = nowMs
      }

      addAudit(
        db,
        helper.id,
        'helper',
        'OFFER_REJECTED',
        offer.bookingId,
        `${helper.name} declined offer; excluded from future redistribution for this booking.`,
        nowMs,
      )

      return { result: undefined, changed: true }
    })
  }

  async markWorkCompleted(session: AuthSession, bookingId: string): Promise<void> {
    await delay(260)
    const nowMs = Date.now()

    localStore.transaction((db) => {
      const helper = assertAuthorizedSession(db, session, 'helper') as HelperProfile
      const booking = db.bookings.find(
        (b) => b.id === bookingId && b.assignedHelperId === helper.id,
      )
      if (!booking) {
        throw new BackendError('BOOKING_NOT_FOUND', 'Assigned booking not found.')
      }
      if (booking.status !== 'accepted') {
        throw new BackendError(
          'INVALID_STATUS_TRANSITION',
          'Only accepted bookings can be marked as completed.',
        )
      }

      booking.status = 'completion_pending'
      booking.completionRequestedAt = nowMs
      booking.updatedAt = nowMs

      addNotification(
        db,
        booking.residentId,
        'Please confirm completion',
        `${helper.name} marked your ${booking.serviceNameSnapshot} work as completed. Confirm completion or report an issue.`,
        'info',
        booking.id,
        nowMs,
      )

      addAudit(
        db,
        helper.id,
        'helper',
        'COMPLETION_REQUESTED',
        booking.id,
        `${helper.name} marked ${booking.serviceNameSnapshot} work as complete; awaiting resident confirmation.`,
        nowMs,
      )

      return { result: undefined, changed: true }
    })
  }

  async createResident(
    session: AuthSession,
    input: AdminCreateResidentInput,
  ): Promise<ResidentProfile> {
    await delay(240)
    const nowMs = Date.now()
    const phoneE164 = normalizePhoneE164(input.phoneE164)
    if (!input.name.trim() || !input.flatNumber.trim() || !input.block.trim()) {
      throw new BackendError('VALIDATION_ERROR', 'Name, block, and flat number are required.')
    }
    if (!isValidPhoneE164(phoneE164)) {
      throw new BackendError('INVALID_PHONE', 'Enter a valid mobile number.')
    }

    return localStore.transaction((db) => {
      const admin = assertAuthorizedSession(db, session, 'admin')
      if (findUserByPhone(db, phoneE164)) {
        throw new BackendError(
          'PHONE_ALREADY_EXISTS',
          'An account with this mobile number already exists.',
        )
      }

      const resident: ResidentProfile = {
        id: uid('res'),
        societyId: db.society.id,
        role: 'resident',
        name: input.name.trim(),
        phoneE164,
        flatNumber: input.flatNumber.trim().toUpperCase(),
        block: input.block.trim(),
        status: 'active',
        authUid: null,
        linkedAt: null,
        preferredLanguage: 'en',
        createdAt: nowMs,
        updatedAt: nowMs,
      }
      db.residents.unshift(resident)

      addAudit(
        db,
        admin.id,
        'admin',
        'RESIDENT_CREATED',
        resident.id,
        `Provisioned resident ${resident.name} (${resident.flatNumber}, ${resident.phoneE164}).`,
        nowMs,
      )

      return { result: structuredClone(resident), changed: true }
    })
  }

  async updateResident(
    session: AuthSession,
    input: AdminUpdateResidentInput,
  ): Promise<ResidentProfile> {
    await delay(220)
    const nowMs = Date.now()

    return localStore.transaction((db) => {
      const admin = assertAuthorizedSession(db, session, 'admin')
      const resident = db.residents.find((r) => r.id === input.residentId)
      if (!resident) {
        throw new BackendError('ACCOUNT_NOT_FOUND', 'Resident account not found.')
      }

      if (input.phoneE164 !== undefined) {
        const nextPhone = normalizePhoneE164(input.phoneE164)
        if (!isValidPhoneE164(nextPhone)) {
          throw new BackendError('INVALID_PHONE', 'Enter a valid mobile number.')
        }
        const conflict = findUserByPhone(db, nextPhone)
        if (conflict && conflict.id !== resident.id) {
          throw new BackendError('PHONE_ALREADY_EXISTS', 'That phone number is already in use.')
        }
        if (resident.phoneE164 !== nextPhone) {
          resident.phoneE164 = nextPhone
          // Force re-linking on phone number change (Section 3.3 security)
          resident.authUid = null
          resident.linkedAt = null
        }
      }

      if (input.name !== undefined && input.name.trim()) resident.name = input.name.trim()
      if (input.flatNumber !== undefined && input.flatNumber.trim()) {
        resident.flatNumber = input.flatNumber.trim().toUpperCase()
      }
      if (input.block !== undefined && input.block.trim()) resident.block = input.block.trim()
      if (input.status !== undefined) resident.status = input.status
      resident.updatedAt = nowMs

      addAudit(
        db,
        admin.id,
        'admin',
        'RESIDENT_UPDATED',
        resident.id,
        `Updated resident ${resident.name} (status: ${resident.status}).`,
        nowMs,
      )

      return { result: structuredClone(resident), changed: true }
    })
  }

  async createHelper(
    session: AuthSession,
    input: AdminCreateHelperInput,
  ): Promise<HelperProfile> {
    await delay(240)
    const nowMs = Date.now()
    const phoneE164 = normalizePhoneE164(input.phoneE164)
    if (!input.name.trim()) {
      throw new BackendError('VALIDATION_ERROR', 'Helper name is required.')
    }
    if (!isValidPhoneE164(phoneE164)) {
      throw new BackendError('INVALID_PHONE', 'Enter a valid mobile number.')
    }
    if (input.serviceIds.length === 0) {
      throw new BackendError('VALIDATION_ERROR', 'Assign at least one service category.')
    }

    return localStore.transaction((db) => {
      const admin = assertAuthorizedSession(db, session, 'admin')
      if (findUserByPhone(db, phoneE164)) {
        throw new BackendError(
          'PHONE_ALREADY_EXISTS',
          'An account with this mobile number already exists.',
        )
      }

      const helper: HelperProfile = {
        id: uid('hlp'),
        societyId: db.society.id,
        role: 'helper',
        name: input.name.trim(),
        phoneE164,
        serviceIds: [...new Set(input.serviceIds)],
        isVerified: input.isVerified,
        verifiedAt: input.isVerified ? nowMs : null,
        verifiedByAdminId: input.isVerified ? admin.id : null,
        availability: 'busy',
        activeBookingId: null,
        availabilityUpdatedAt: nowMs,
        experienceYears: input.experienceYears,
        status: 'active',
        authUid: null,
        linkedAt: null,
        preferredLanguage: 'en',
        createdAt: nowMs,
        updatedAt: nowMs,
      }
      db.helpers.unshift(helper)

      addAudit(
        db,
        admin.id,
        'admin',
        'HELPER_CREATED',
        helper.id,
        `Provisioned helper ${helper.name} (${helper.isVerified ? 'verified' : 'pending verification'}).`,
        nowMs,
      )

      return { result: structuredClone(helper), changed: true }
    })
  }

  async updateHelper(
    session: AuthSession,
    input: AdminUpdateHelperInput,
  ): Promise<HelperProfile> {
    await delay(220)
    const nowMs = Date.now()

    return localStore.transaction((db) => {
      const admin = assertAuthorizedSession(db, session, 'admin')
      const helper = db.helpers.find((h) => h.id === input.helperId)
      if (!helper) {
        throw new BackendError('ACCOUNT_NOT_FOUND', 'Helper account not found.')
      }

      if (input.phoneE164 !== undefined) {
        const nextPhone = normalizePhoneE164(input.phoneE164)
        if (!isValidPhoneE164(nextPhone)) {
          throw new BackendError('INVALID_PHONE', 'Enter a valid mobile number.')
        }
        const conflict = findUserByPhone(db, nextPhone)
        if (conflict && conflict.id !== helper.id) {
          throw new BackendError('PHONE_ALREADY_EXISTS', 'That phone number is already in use.')
        }
        if (helper.phoneE164 !== nextPhone) {
          helper.phoneE164 = nextPhone
          helper.authUid = null
          helper.linkedAt = null
        }
      }

      if (input.name !== undefined && input.name.trim()) helper.name = input.name.trim()
      if (input.serviceIds !== undefined) {
        if (input.serviceIds.length === 0) {
          throw new BackendError('VALIDATION_ERROR', 'Assign at least one service category.')
        }
        helper.serviceIds = [...new Set(input.serviceIds)]
      }
      if (input.isVerified !== undefined && input.isVerified !== helper.isVerified) {
        helper.isVerified = input.isVerified
        helper.verifiedAt = input.isVerified ? nowMs : null
        helper.verifiedByAdminId = input.isVerified ? admin.id : null
        if (!input.isVerified) {
          helper.availability = 'busy'
        }
      }
      if (input.status !== undefined) {
        helper.status = input.status
        if (input.status === 'inactive') {
          helper.availability = 'busy'
        }
      }
      if (input.experienceYears !== undefined) {
        helper.experienceYears = input.experienceYears
      }
      helper.updatedAt = nowMs

      addAudit(
        db,
        admin.id,
        'admin',
        'HELPER_UPDATED',
        helper.id,
        `Updated helper ${helper.name} (verified: ${helper.isVerified}, status: ${helper.status}).`,
        nowMs,
      )

      return { result: structuredClone(helper), changed: true }
    })
  }

  async upsertServiceCategory(
    session: AuthSession,
    input: AdminUpdateServiceInput,
  ): Promise<ServiceCategory> {
    await delay(200)
    const nowMs = Date.now()
    if (!input.name.trim()) {
      throw new BackendError('VALIDATION_ERROR', 'Service name is required.')
    }

    return localStore.transaction((db) => {
      const admin = assertAuthorizedSession(db, session, 'admin')
      let service: ServiceCategory
      if (input.id) {
        const existing = db.services.find((s) => s.id === input.id)
        if (!existing) {
          throw new BackendError('VALIDATION_ERROR', 'Service category not found.')
        }
        existing.name = input.name.trim()
        existing.nameHi = input.nameHi.trim() || input.name.trim()
        existing.description = input.description.trim()
        existing.descriptionHi = input.descriptionHi.trim() || input.description.trim()
        existing.icon = input.icon
        existing.defaultDurationMinutes = input.defaultDurationMinutes
        existing.isActive = input.isActive
        service = existing
      } else {
        service = {
          id: uid('svc'),
          societyId: db.society.id,
          name: input.name.trim(),
          nameHi: input.nameHi.trim() || input.name.trim(),
          description: input.description.trim(),
          descriptionHi: input.descriptionHi.trim() || input.description.trim(),
          icon: input.icon,
          defaultDurationMinutes: input.defaultDurationMinutes,
          isActive: input.isActive,
          sortOrder: db.services.length + 1,
        }
        db.services.push(service)
      }

      addAudit(
        db,
        admin.id,
        'admin',
        input.id ? 'SERVICE_UPDATED' : 'SERVICE_CREATED',
        service.id,
        `${input.id ? 'Updated' : 'Created'} service category: ${service.name}.`,
        nowMs,
      )

      return { result: structuredClone(service), changed: true }
    })
  }

  async resolveDispute(
    session: AuthSession,
    bookingId: string,
    outcome: 'completed' | 'cancelled',
    resolutionNote: string,
  ): Promise<void> {
    await delay(260)
    const nowMs = Date.now()
    if (!resolutionNote.trim()) {
      throw new BackendError('VALIDATION_ERROR', 'Add a resolution note for the audit record.')
    }

    localStore.transaction((db) => {
      const admin = assertAuthorizedSession(db, session, 'admin')
      const booking = db.bookings.find((b) => b.id === bookingId)
      if (!booking || booking.status !== 'disputed') {
        throw new BackendError('INVALID_STATUS_TRANSITION', 'Booking is not currently disputed.')
      }

      booking.status = outcome
      booking.disputeResolution = resolutionNote.trim()
      booking.disputeResolvedAt = nowMs
      booking.updatedAt = nowMs
      if (outcome === 'completed') booking.completedAt = nowMs
      if (outcome === 'cancelled') {
        booking.cancelledAt = nowMs
        booking.cancelledByRole = 'admin'
        booking.cancellationReason = resolutionNote.trim()
      }

      if (booking.assignedHelperId) {
        const helper = db.helpers.find((h) => h.id === booking.assignedHelperId)
        if (helper && helper.activeBookingId === booking.id) {
          helper.activeBookingId = null
          helper.updatedAt = nowMs
          addNotification(
            db,
            helper.id,
            `Dispute resolved (${outcome})`,
            `Society Admin resolved the dispute on ${booking.serviceNameSnapshot}: ${resolutionNote.trim()}`,
            'info',
            booking.id,
            nowMs,
          )
        }
      }

      addNotification(
        db,
        booking.residentId,
        `Dispute resolved (${outcome})`,
        `Society Admin resolved your issue on ${booking.serviceNameSnapshot}: ${resolutionNote.trim()}`,
        'info',
        booking.id,
        nowMs,
      )

      addAudit(
        db,
        admin.id,
        'admin',
        'DISPUTE_RESOLVED',
        booking.id,
        `Resolved dispute as ${outcome.toUpperCase()}: ${resolutionNote.trim().slice(0, 120)}`,
        nowMs,
      )

      return { result: undefined, changed: true }
    })
  }

  async adminCancelBooking(session: AuthSession, bookingId: string, reason: string): Promise<void> {
    await delay(240)
    const nowMs = Date.now()

    localStore.transaction((db) => {
      const admin = assertAuthorizedSession(db, session, 'admin')
      const booking = db.bookings.find((b) => b.id === bookingId)
      if (!booking || !OPEN_BOOKING_STATUSES.includes(booking.status)) {
        throw new BackendError('INVALID_STATUS_TRANSITION', 'This booking cannot be cancelled.')
      }

      booking.status = 'cancelled'
      booking.cancelledAt = nowMs
      booking.cancelledByRole = 'admin'
      booking.cancellationReason = reason.trim() || 'Cancelled by Society Admin'
      booking.updatedAt = nowMs

      for (const offer of db.offers) {
        if (offer.bookingId === booking.id && offer.status === 'pending') {
          offer.status = 'withdrawn'
          offer.updatedAt = nowMs
        }
      }

      if (booking.assignedHelperId) {
        const helper = db.helpers.find((h) => h.id === booking.assignedHelperId)
        if (helper && helper.activeBookingId === booking.id) {
          helper.activeBookingId = null
          helper.updatedAt = nowMs
          addNotification(
            db,
            helper.id,
            'Booking cancelled by Admin',
            `Your ${booking.serviceNameSnapshot} booking was cancelled by Society Admin. You remain BUSY until you switch to FREE.`,
            'warning',
            booking.id,
            nowMs,
          )
        }
      }

      addNotification(
        db,
        booking.residentId,
        'Booking cancelled by Admin',
        `Your ${booking.serviceNameSnapshot} booking was cancelled: ${booking.cancellationReason}`,
        'warning',
        booking.id,
        nowMs,
      )

      addAudit(
        db,
        admin.id,
        'admin',
        'ADMIN_CANCELLED_BOOKING',
        booking.id,
        `Admin cancelled booking: ${booking.cancellationReason}`,
        nowMs,
      )

      return { result: undefined, changed: true }
    })
  }

  async adminTriggerRedistribution(
    session: AuthSession,
    bookingId: string,
  ): Promise<{ newlyNotified: number }> {
    await delay(200)
    const nowMs = Date.now()

    return localStore.transaction((db) => {
      sweepExpiredBookings(db, nowMs)
      const admin = assertAuthorizedSession(db, session, 'admin')
      const booking = db.bookings.find((b) => b.id === bookingId)
      if (!booking || booking.status !== 'pending') {
        throw new BackendError('BOOKING_NOT_PENDING', 'Only pending bookings can be redistributed.')
      }
      const newlyNotified = distributeBookingToEligibleHelpers(db, booking, nowMs, true)
      addAudit(
        db,
        admin.id,
        'admin',
        'MANUAL_REDISTRIBUTION',
        booking.id,
        `Admin triggered redistribution check (${newlyNotified} newly eligible helper(s) notified).`,
        nowMs,
      )
      return { result: { newlyNotified }, changed: true }
    })
  }

  async updateSocietySettings(
    session: AuthSession,
    updates: { name?: string; address?: string; bookingExpiryMinutes?: number },
  ): Promise<void> {
    await delay(200)
    const nowMs = Date.now()

    localStore.transaction((db) => {
      const admin = assertAuthorizedSession(db, session, 'admin')
      if (updates.name?.trim()) db.society.name = updates.name.trim()
      if (updates.address?.trim()) db.society.address = updates.address.trim()
      if (
        updates.bookingExpiryMinutes !== undefined &&
        updates.bookingExpiryMinutes >= 5 &&
        updates.bookingExpiryMinutes <= 60
      ) {
        db.society.bookingExpiryMinutes = Math.round(updates.bookingExpiryMinutes)
      }
      addAudit(
        db,
        admin.id,
        'admin',
        'SOCIETY_UPDATED',
        db.society.id,
        `Updated society settings (${db.society.name}, expiry: ${db.society.bookingExpiryMinutes}m).`,
        nowMs,
      )
      return { result: undefined, changed: true }
    })
  }

  async resetDemoData(): Promise<void> {
    localStore.reset()
  }
}
