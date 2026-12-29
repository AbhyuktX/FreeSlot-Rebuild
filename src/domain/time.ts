/**
 * Society-local date and time helpers.
 * All same-day booking validation is enforced against the society's timezone.
 */

export function getLocalDateString(epochMs: number, timezone: string): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  return formatter.format(new Date(epochMs))
}

export function getLocalTimeParts(
  epochMs: number,
  timezone: string,
): { hour: number; minute: number; dateString: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(epochMs))

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]))
  return {
    hour: Number(map.hour ?? 0),
    minute: Number(map.minute ?? 0),
    dateString: `${map.year}-${map.month}-${map.day}`,
  }
}

/**
 * Converts a YYYY-MM-DD + HH:mm wall-clock time in the given IANA timezone to epoch ms.
 * Uses iterative offset correction so DST/half-hour offsets (like Asia/Kolkata +05:30) are exact.
 */
export function zonedWallTimeToEpochMs(
  dateString: string,
  timeString: string,
  timezone: string,
): number {
  const [year, month, day] = dateString.split('-').map(Number)
  const [hour, minute] = timeString.split(':').map(Number)
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0)

  const parts = getLocalTimeParts(utcGuess, timezone)
  const [pYear, pMonth, pDay] = parts.dateString.split('-').map(Number)
  const representedUtc = Date.UTC(pYear, pMonth - 1, pDay, parts.hour, parts.minute, 0, 0)
  const offsetMs = representedUtc - utcGuess
  return utcGuess - offsetMs
}

export function isValidSameDayFutureTime(
  requestedTimeMs: number,
  nowMs: number,
  timezone: string,
): { valid: boolean; reason?: string } {
  if (!Number.isFinite(requestedTimeMs)) {
    return { valid: false, reason: 'Please choose a valid time.' }
  }
  const todayLocal = getLocalDateString(nowMs, timezone)
  const requestedLocal = getLocalDateString(requestedTimeMs, timezone)
  if (requestedLocal !== todayLocal) {
    return {
      valid: false,
      reason: 'FreeSlot supports same-day bookings only. Choose a time today.',
    }
  }
  // Allow at least 1 minute in the future (avoiding immediate clock-skew rejection)
  if (requestedTimeMs < nowMs + 60_000) {
    return {
      valid: false,
      reason: 'Requested time must be in the future on today’s date.',
    }
  }
  return { valid: true }
}

export function formatTime(epochMs: number, timezone: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(epochMs))
}

export function formatDateTime(epochMs: number, timezone: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: timezone,
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(epochMs))
}

export function formatDateLabel(dateString: string): string {
  const [year, month, day] = dateString.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(year, month - 1, day))
}

export function formatRelativeCountdown(expiresAt: number, nowMs: number): string {
  const remainingMs = Math.max(0, expiresAt - nowMs)
  const totalSeconds = Math.ceil(remainingMs / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function getSuggestedTimeInputValue(nowMs: number, timezone: string, addMinutes = 30): string {
  const roundedMs = Math.ceil((nowMs + addMinutes * 60_000) / (5 * 60_000)) * (5 * 60_000)
  const todayLocal = getLocalDateString(nowMs, timezone)
  const candidateLocal = getLocalDateString(roundedMs, timezone)
  const finalMs = candidateLocal === todayLocal ? roundedMs : nowMs + 5 * 60_000
  const parts = getLocalTimeParts(finalMs, timezone)
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`
}

export function normalizePhoneE164(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '')
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned
  }
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`
  }
  return cleaned
}

export function isValidPhoneE164(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone)
}
