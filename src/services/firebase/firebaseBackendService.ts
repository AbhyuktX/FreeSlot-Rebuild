import {
  RecaptchaVerifier,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signOut as firebaseSignOut,
  type ConfirmationResult,
} from 'firebase/auth'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import {
  BackendError,
  type AdminCreateHelperInput,
  type AdminCreateResidentInput,
  type AdminSnapshot,
  type AdminUpdateHelperInput,
  type AdminUpdateResidentInput,
  type AdminUpdateServiceInput,
  type AuthSession,
  type AvailabilityStatus,
  type BookingRecord,
  type CreateBookingInput,
  type HelperProfile,
  type HelperSnapshot,
  type LanguageCode,
  type OtpChallengeResult,
  type ResidentProfile,
  type ResidentSnapshot,
  type ServiceCategory,
} from '../../domain/types'
import type { FreeSlotBackend } from '../backendContract'
import { getFirebaseClient } from './config'

/**
 * Firebase Cloud Functions + Firestore backend adapter.
 * All privileged mutations (authorization, identity linking, Free/Busy lock,
 * booking broadcast, first-valid-acceptance transaction, redistribution,
 * contact privacy, completion & dispute resolution) execute in Cloud Functions.
 */
export class FirebaseBackend implements FreeSlotBackend {
  readonly mode = 'firebase' as const
  private pendingConfirmations = new Map<string, ConfirmationResult>()
  private recaptchaVerifier: RecaptchaVerifier | null = null

  async getCurrentSession(): Promise<AuthSession | null> {
    const { auth, functions } = getFirebaseClient()
    const user = auth.currentUser
    if (!user) return null
    try {
      const authorize = httpsCallable<void, AuthSession>(functions, 'authorizeSession')
      const res = await authorize()
      return { ...res.data, mode: 'firebase' }
    } catch {
      return null
    }
  }

  async requestPhoneOtp(phoneRaw: string): Promise<OtpChallengeResult> {
    const { auth } = getFirebaseClient()
    if (!this.recaptchaVerifier) {
      const containerId = 'freeslot-recaptcha-container'
      if (!document.getElementById(containerId)) {
        const el = document.createElement('div')
        el.id = containerId
        document.body.appendChild(el)
      }
      this.recaptchaVerifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' })
    }
    const confirmation = await signInWithPhoneNumber(auth, phoneRaw, this.recaptchaVerifier)
    const challengeId = `fb_${Date.now()}`
    this.pendingConfirmations.set(challengeId, confirmation)
    return {
      challengeId,
      phoneE164: phoneRaw,
      expiresAt: Date.now() + 5 * 60_000,
    }
  }

  async verifyPhoneOtpAndAuthorize(challengeId: string, otpCode: string): Promise<AuthSession> {
    const confirmation = this.pendingConfirmations.get(challengeId)
    if (!confirmation) {
      throw new BackendError('INVALID_OTP', 'OTP session expired. Please request a new OTP.')
    }
    await confirmation.confirm(otpCode)
    this.pendingConfirmations.delete(challengeId)

    const { functions } = getFirebaseClient()
    const authorize = httpsCallable<void, AuthSession>(functions, 'authorizePhoneAccount')
    const res = await authorize()
    return { ...res.data, mode: 'firebase' }
  }

  async signInAdmin(email: string, password: string): Promise<AuthSession> {
    const { auth, functions } = getFirebaseClient()
    await signInWithEmailAndPassword(auth, email, password)
    const authorize = httpsCallable<void, AuthSession>(functions, 'authorizeSession')
    const res = await authorize()
    if (res.data.role !== 'admin') {
      await firebaseSignOut(auth)
      throw new BackendError('UNAUTHORIZED', 'This account does not have Society Admin access.')
    }
    return { ...res.data, mode: 'firebase' }
  }

  async signOut(): Promise<void> {
    const { auth } = getFirebaseClient()
    await firebaseSignOut(auth)
  }

  subscribeResidentSnapshot(
    session: AuthSession,
    onData: (snapshot: ResidentSnapshot) => void,
    onError: (err: Error) => void,
  ): () => void {
    const { db, functions } = getFirebaseClient()
    const fetchSnapshot = httpsCallable<void, ResidentSnapshot>(functions, 'getResidentSnapshot')

    const refresh = () => {
      fetchSnapshot()
        .then((res) => onData(res.data))
        .catch((err) => onError(err instanceof Error ? err : new Error(String(err))))
    }

    refresh()
    const unsubBookings = onSnapshot(
      query(collection(db, 'bookings'), where('residentId', '==', session.userId)),
      refresh,
      onError,
    )
    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', session.userId)),
      refresh,
      onError,
    )
    return () => {
      unsubBookings()
      unsubNotifs()
    }
  }

  subscribeHelperSnapshot(
    session: AuthSession,
    onData: (snapshot: HelperSnapshot) => void,
    onError: (err: Error) => void,
  ): () => void {
    const { db, functions } = getFirebaseClient()
    const fetchSnapshot = httpsCallable<void, HelperSnapshot>(functions, 'getHelperSnapshot')

    const refresh = () => {
      fetchSnapshot()
        .then((res) => onData(res.data))
        .catch((err) => onError(err instanceof Error ? err : new Error(String(err))))
    }

    refresh()
    const unsubOffers = onSnapshot(
      query(collection(db, 'offers'), where('helperId', '==', session.userId)),
      refresh,
      onError,
    )
    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', session.userId)),
      refresh,
      onError,
    )
    return () => {
      unsubOffers()
      unsubNotifs()
    }
  }

  subscribeAdminSnapshot(
    session: AuthSession,
    onData: (snapshot: AdminSnapshot) => void,
    onError: (err: Error) => void,
  ): () => void {
    const { db, functions } = getFirebaseClient()
    const fetchSnapshot = httpsCallable<void, AdminSnapshot>(functions, 'getAdminSnapshot')

    const refresh = () => {
      fetchSnapshot()
        .then((res) => onData(res.data))
        .catch((err) => onError(err instanceof Error ? err : new Error(String(err))))
    }

    refresh()
    const unsubBookings = onSnapshot(
      query(collection(db, 'bookings'), where('societyId', '==', session.societyId)),
      refresh,
      onError,
    )
    return () => unsubBookings()
  }

  async markNotificationRead(_session: AuthSession, notificationId: string): Promise<void> {
    const { functions } = getFirebaseClient()
    await httpsCallable(functions, 'markNotificationRead')({ notificationId })
  }

  async markAllNotificationsRead(): Promise<void> {
    const { functions } = getFirebaseClient()
    await httpsCallable(functions, 'markAllNotificationsRead')()
  }

  async updatePreferredLanguage(_session: AuthSession, language: LanguageCode): Promise<void> {
    const { functions } = getFirebaseClient()
    await httpsCallable(functions, 'updatePreferredLanguage')({ language })
  }

  async createBooking(_session: AuthSession, input: CreateBookingInput): Promise<BookingRecord> {
    const { functions } = getFirebaseClient()
    const res = await httpsCallable<CreateBookingInput, BookingRecord>(
      functions,
      'createBooking',
    )(input)
    return res.data
  }

  async cancelBooking(_session: AuthSession, bookingId: string, reason?: string): Promise<void> {
    const { functions } = getFirebaseClient()
    await httpsCallable(functions, 'cancelBooking')({ bookingId, reason })
  }

  async confirmBookingCompletion(_session: AuthSession, bookingId: string): Promise<void> {
    const { functions } = getFirebaseClient()
    await httpsCallable(functions, 'confirmBookingCompletion')({ bookingId })
  }

  async reportBookingIssue(_session: AuthSession, bookingId: string, reason: string): Promise<void> {
    const { functions } = getFirebaseClient()
    await httpsCallable(functions, 'reportBookingIssue')({ bookingId, reason })
  }

  async setHelperAvailability(
    _session: AuthSession,
    availability: AvailabilityStatus,
  ): Promise<{ availability: AvailabilityStatus; reverseMatchedCount: number }> {
    const { functions } = getFirebaseClient()
    const res = await httpsCallable<
      { availability: AvailabilityStatus },
      { availability: AvailabilityStatus; reverseMatchedCount: number }
    >(functions, 'setHelperAvailability')({ availability })
    return res.data
  }

  async acceptOffer(_session: AuthSession, offerId: string): Promise<{ bookingId: string }> {
    const { functions } = getFirebaseClient()
    const res = await httpsCallable<{ offerId: string }, { bookingId: string }>(
      functions,
      'acceptOffer',
    )({ offerId })
    return res.data
  }

  async rejectOffer(_session: AuthSession, offerId: string): Promise<void> {
    const { functions } = getFirebaseClient()
    await httpsCallable(functions, 'rejectOffer')({ offerId })
  }

  async markWorkCompleted(_session: AuthSession, bookingId: string): Promise<void> {
    const { functions } = getFirebaseClient()
    await httpsCallable(functions, 'markWorkCompleted')({ bookingId })
  }

  async createResident(
    _session: AuthSession,
    input: AdminCreateResidentInput,
  ): Promise<ResidentProfile> {
    const { functions } = getFirebaseClient()
    const res = await httpsCallable<AdminCreateResidentInput, ResidentProfile>(
      functions,
      'adminCreateResident',
    )(input)
    return res.data
  }

  async updateResident(
    _session: AuthSession,
    input: AdminUpdateResidentInput,
  ): Promise<ResidentProfile> {
    const { functions } = getFirebaseClient()
    const res = await httpsCallable<AdminUpdateResidentInput, ResidentProfile>(
      functions,
      'adminUpdateResident',
    )(input)
    return res.data
  }

  async createHelper(
    _session: AuthSession,
    input: AdminCreateHelperInput,
  ): Promise<HelperProfile> {
    const { functions } = getFirebaseClient()
    const res = await httpsCallable<AdminCreateHelperInput, HelperProfile>(
      functions,
      'adminCreateHelper',
    )(input)
    return res.data
  }

  async updateHelper(
    _session: AuthSession,
    input: AdminUpdateHelperInput,
  ): Promise<HelperProfile> {
    const { functions } = getFirebaseClient()
    const res = await httpsCallable<AdminUpdateHelperInput, HelperProfile>(
      functions,
      'adminUpdateHelper',
    )(input)
    return res.data
  }

  async upsertServiceCategory(
    _session: AuthSession,
    input: AdminUpdateServiceInput,
  ): Promise<ServiceCategory> {
    const { functions } = getFirebaseClient()
    const res = await httpsCallable<AdminUpdateServiceInput, ServiceCategory>(
      functions,
      'adminUpsertServiceCategory',
    )(input)
    return res.data
  }

  async resolveDispute(
    _session: AuthSession,
    bookingId: string,
    outcome: 'completed' | 'cancelled',
    resolutionNote: string,
  ): Promise<void> {
    const { functions } = getFirebaseClient()
    await httpsCallable(functions, 'adminResolveDispute')({ bookingId, outcome, resolutionNote })
  }

  async adminCancelBooking(_session: AuthSession, bookingId: string, reason: string): Promise<void> {
    const { functions } = getFirebaseClient()
    await httpsCallable(functions, 'adminCancelBooking')({ bookingId, reason })
  }

  async adminTriggerRedistribution(
    _session: AuthSession,
    bookingId: string,
  ): Promise<{ newlyNotified: number }> {
    const { functions } = getFirebaseClient()
    const res = await httpsCallable<{ bookingId: string }, { newlyNotified: number }>(
      functions,
      'adminTriggerRedistribution',
    )({ bookingId })
    return res.data
  }

  async updateSocietySettings(
    _session: AuthSession,
    updates: { name?: string; address?: string; bookingExpiryMinutes?: number },
  ): Promise<void> {
    const { functions } = getFirebaseClient()
    await httpsCallable(functions, 'adminUpdateSocietySettings')(updates)
  }
}
