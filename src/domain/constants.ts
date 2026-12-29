import type { BookingStatus } from './types'

export const BOOKING_EXPIRY_MINUTES = 15
export const BOOKING_EXPIRY_MS = BOOKING_EXPIRY_MINUTES * 60 * 1000

export const DURATION_OPTIONS_MINUTES = [30, 60, 90, 120, 180] as const

export const ACTIVE_BOOKING_STATUSES: ReadonlyArray<BookingStatus> = [
  'accepted',
  'completion_pending',
  'disputed',
]

export const OPEN_BOOKING_STATUSES: ReadonlyArray<BookingStatus> = [
  'pending',
  'accepted',
  'completion_pending',
  'disputed',
]

export const TERMINAL_BOOKING_STATUSES: ReadonlyArray<BookingStatus> = [
  'completed',
  'expired',
  'cancelled',
]

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  {
    label: string
    labelHi: string
    description: string
    badgeClasses: string
    dotClass: string
  }
> = {
  pending: {
    label: 'Pending',
    labelHi: 'प्रतीक्षा में',
    description: 'Waiting for an eligible helper to accept.',
    badgeClasses: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  accepted: {
    label: 'Accepted',
    labelHi: 'स्वीकृत',
    description: 'A verified helper has accepted this request.',
    badgeClasses: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  completion_pending: {
    label: 'Completion Pending',
    labelHi: 'पूर्ण होने की पुष्टि बाकी',
    description: 'Helper has marked work complete. Awaiting resident confirmation.',
    badgeClasses: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-500',
  },
  completed: {
    label: 'Completed',
    labelHi: 'पूर्ण',
    description: 'Resident confirmed completion.',
    badgeClasses: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-500',
  },
  disputed: {
    label: 'Disputed',
    labelHi: 'विवादित',
    description: 'An issue was reported and is pending admin review.',
    badgeClasses: 'bg-rose-50 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-500',
  },
  expired: {
    label: 'Expired',
    labelHi: 'समाप्त',
    description: 'No helper accepted before the 15-minute expiry window.',
    badgeClasses: 'bg-slate-100 text-slate-600 border-slate-200',
    dotClass: 'bg-slate-400',
  },
  cancelled: {
    label: 'Cancelled',
    labelHi: 'रद्द',
    description: 'This request was cancelled.',
    badgeClasses: 'bg-slate-100 text-slate-600 border-slate-200',
    dotClass: 'bg-slate-400',
  },
}

export const DEMO_ACCOUNTS = {
  admin: {
    email: 'admin@greenwood.society',
    password: 'Admin@123',
    label: 'Meera Kulkarni (Society Admin)',
  },
  residents: [
    { phone: '+919800011001', label: 'Ananya Sharma — Flat A-402' },
    { phone: '+919800011002', label: 'Rohan Mehta — Flat B-1104' },
  ],
  helpers: [
    { phone: '+919800022001', label: 'Sunita Devi — Cleaning, Dishwashing, Laundry (Verified, Free)' },
    { phone: '+919800022002', label: 'Kavita Yadav — Cleaning, Cooking (Verified, Free)' },
    { phone: '+919800022003', label: 'Ramesh Verma — Household Assistance, Cleaning (Verified, Free)' },
    { phone: '+919800022004', label: 'Priya Nair — Cooking, Dishwashing (Pending Verification)' },
  ],
  unknownPhone: '+919999988888',
  inactivePhone: '+919800011099',
  demoOtpCode: '123456',
} as const
