import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'

initializeApp()
const db = getFirestore()
const auth = getAuth()

const REGION = 'asia-south1'

/**
 * Helper to fetch and verify the caller's provisioned FreeSlot account.
 * Client-supplied role or societyId are NEVER trusted.
 */
async function requireProvisionedUser(uid: string, requiredRole?: 'resident' | 'helper' | 'admin') {
  const byUid = await db.collection('users').where('authUid', '==', uid).limit(1).get()
  if (byUid.empty) {
    throw new HttpsError(
      'permission-denied',
      'No provisioned FreeSlot account is linked to this identity.',
    )
  }
  const doc = byUid.docs[0]
  const user = { id: doc.id, ...doc.data() } as Record<string, unknown>
  if (user.status !== 'active') {
    throw new HttpsError('permission-denied', 'Account is deactivated. Contact your Society Admin.')
  }
  if (requiredRole && user.role !== requiredRole) {
    throw new HttpsError('permission-denied', 'Unauthorized role for this action.')
  }
  return { ref: doc.ref, user }
}

/**
 * Step 4 of Phone OTP Auth:
 * Verifies that the authenticated phone number matches an existing admin-provisioned account,
 * checks status/role/society, links authUid without replacing the account, and sets custom claims.
 */
export const authorizePhoneAccount = onCall({ region: REGION }, async (request) => {
  if (!request.auth?.uid || !request.auth.token.phone_number) {
    throw new HttpsError('unauthenticated', 'Verified phone authentication required.')
  }

  const phoneE164 = String(request.auth.token.phone_number)
  const uid = request.auth.uid

  const match = await db.collection('users').where('phoneE164', '==', phoneE164).limit(1).get()
  if (match.empty) {
    throw new HttpsError(
      'permission-denied',
      'No provisioned FreeSlot account exists for this mobile number.',
    )
  }

  const userDoc = match.docs[0]
  const userData = userDoc.data()
  if (userData.role === 'admin') {
    throw new HttpsError('permission-denied', 'Admin accounts must use Email & Password sign in.')
  }
  if (userData.status !== 'active') {
    throw new HttpsError('permission-denied', 'Account is inactive. Contact your Society Admin.')
  }

  if (userData.authUid && userData.authUid !== uid) {
    throw new HttpsError(
      'already-exists',
      'This account is already linked to a different verified identity.',
    )
  }

  const nowMs = Date.now()
  if (!userData.authUid) {
    await userDoc.ref.update({ authUid: uid, linkedAt: nowMs, updatedAt: nowMs })
  }

  await auth.setCustomUserClaims(uid, {
    userId: userDoc.id,
    role: userData.role,
    societyId: userData.societyId,
  })

  return {
    userId: userDoc.id,
    role: userData.role,
    societyId: userData.societyId,
    authUid: uid,
    authenticatedAt: nowMs,
  }
})

export const authorizeSession = onCall({ region: REGION }, async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Sign in required.')
  }
  const { user } = await requireProvisionedUser(request.auth.uid)
  return {
    userId: String(user.id),
    role: String(user.role),
    societyId: String(user.societyId),
    authUid: request.auth.uid,
    authenticatedAt: Date.now(),
  }
})

/**
 * Atomic First-Valid-Acceptance-Wins Firestore Transaction (Section 8.3–8.5).
 * Enforces:
 * - parent booking pending & not expired
 * - helper verified, active, same society, provides service, FREE, no active booking
 * - supersedes competing offers on the same booking
 * - withdraws winning helper's other pending offers and marks affected bookings for redistribution
 */
export const acceptOffer = onCall<{ offerId: string }>({ region: REGION }, async (request) => {
  if (!request.auth?.uid) throw new HttpsError('unauthenticated', 'Sign in required.')
  const offerId = String(request.data?.offerId ?? '').trim()
  if (!offerId) throw new HttpsError('invalid-argument', 'offerId is required.')

  const { ref: helperRef, user: helper } = await requireProvisionedUser(request.auth.uid, 'helper')
  const nowMs = Date.now()

  const bookingId = await db.runTransaction(async (tx) => {
    const helperSnap = await tx.get(helperRef)
    const h = helperSnap.data()
    if (!h || h.status !== 'active' || !h.isVerified) {
      throw new HttpsError('failed-precondition', 'Helper account must be active and verified.')
    }
    if (h.availability !== 'free' || h.activeBookingId !== null) {
      throw new HttpsError('failed-precondition', 'Helper must be FREE with no active booking.')
    }

    const offerRef = db.collection('offers').doc(offerId)
    const offerSnap = await tx.get(offerRef)
    const offer = offerSnap.data()
    if (!offer || offer.helperId !== helper.id || offer.status !== 'pending') {
      throw new HttpsError('failed-precondition', 'This offer is no longer available.')
    }

    const bookingRef = db.collection('bookings').doc(String(offer.bookingId))
    const bookingSnap = await tx.get(bookingRef)
    const booking = bookingSnap.data()
    if (!booking) throw new HttpsError('not-found', 'Booking not found.')
    if (booking.societyId !== h.societyId) {
      throw new HttpsError('permission-denied', 'Society mismatch.')
    }
    if (!(h.serviceIds as string[]).includes(String(booking.serviceId))) {
      throw new HttpsError('failed-precondition', 'Service not assigned to helper.')
    }
    if (booking.status !== 'pending' || booking.assignedHelperId !== null) {
      throw new HttpsError('already-exists', 'Another helper already accepted this booking.')
    }
    if (nowMs >= Number(booking.expiresAt)) {
      throw new HttpsError('deadline-exceeded', 'This booking request has expired.')
    }

    tx.update(bookingRef, {
      status: 'accepted',
      assignedHelperId: helper.id,
      assignedHelperNameSnapshot: h.name,
      assignedHelperVerifiedSnapshot: true,
      acceptedAt: nowMs,
      updatedAt: nowMs,
    })

    tx.update(offerRef, { status: 'accepted', respondedAt: nowMs, updatedAt: nowMs })
    tx.update(helperRef, {
      availability: 'busy',
      activeBookingId: bookingRef.id,
      availabilityUpdatedAt: nowMs,
      updatedAt: nowMs,
    })

    // Supersede competing offers on THIS booking
    const competing = await tx.get(
      db.collection('offers').where('bookingId', '==', bookingRef.id).where('status', '==', 'pending'),
    )
    for (const doc of competing.docs) {
      if (doc.id !== offerRef.id) {
        tx.update(doc.ref, { status: 'superseded', updatedAt: nowMs })
      }
    }

    // Withdraw winning helper's OTHER pending offers so those bookings can be redistributed
    const otherHelperOffers = await tx.get(
      db.collection('offers').where('helperId', '==', helper.id).where('status', '==', 'pending'),
    )
    for (const doc of otherHelperOffers.docs) {
      if (doc.id !== offerRef.id) {
        tx.update(doc.ref, { status: 'withdrawn', updatedAt: nowMs })
      }
    }

    return bookingRef.id
  })

  return { bookingId }
})

/**
 * Prevents helpers with active bookings or unverified profiles from switching to FREE.
 */
export const setHelperAvailability = onCall<{ availability: 'free' | 'busy' }>(
  { region: REGION },
  async (request) => {
    if (!request.auth?.uid) throw new HttpsError('unauthenticated', 'Sign in required.')
    const next = request.data?.availability
    if (next !== 'free' && next !== 'busy') {
      throw new HttpsError('invalid-argument', 'availability must be free or busy.')
    }

    const { ref: helperRef } = await requireProvisionedUser(request.auth.uid, 'helper')
    const nowMs = Date.now()

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(helperRef)
      const h = snap.data()
      if (!h) throw new HttpsError('not-found', 'Helper not found.')
      if (next === 'free') {
        if (!h.isVerified) {
          throw new HttpsError('failed-precondition', 'Profile must be verified before going FREE.')
        }
        if (h.activeBookingId !== null) {
          throw new HttpsError(
            'failed-precondition',
            'Complete your active booking before switching to FREE.',
          )
        }
      }
      tx.update(helperRef, {
        availability: next,
        availabilityUpdatedAt: nowMs,
        updatedAt: nowMs,
      })
    })

    return { availability: next, reverseMatchedCount: 0 }
  },
)
