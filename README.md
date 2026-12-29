# FreeSlot — Society Service Coordination Platform

FreeSlot is a society-level domestic-help coordination platform built around verified people, live **FREE / BUSY** availability, consent-based same-day bookings, and strict backend authority.

## Architecture

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide React, Motion for React, QR Code generator (`qrcode`).
- **Backend Modes:**
  - **Local Simulation Mode (`VITE_BACKEND_MODE=local`, default):** Runs the complete trusted-backend engine in `src/services/localBackend/` with atomic synchronous transactions, real-time cross-tab synchronization via `BroadcastChannel` + `storage` events, 15-minute expiry sweeps, simultaneous broadcast, first-valid-acceptance wins, superseding, redistribution, reverse-matching, privacy filtering, and honest audit logging. Clearly badged in the UI as **Demo Simulation Mode**.
  - **Firebase Mode (`VITE_BACKEND_MODE=firebase`):** Connects `src/services/firebase/firebaseBackendService.ts` to Firebase Auth, Cloud Firestore (read-only change signals guarded by `firestore.rules`), and trusted Cloud Functions (`functions/src/index.ts`, `asia-south1`). Supports the Firebase Emulator Suite (`VITE_USE_FIREBASE_EMULATOR=true`).

## Key Security & Business Rules Enforced

1. **No open self-registration:** Only Society Admin can create Resident and Helper accounts. Phone OTP verification rejects unknown numbers (`ACCOUNT_NOT_FOUND`) and inactive accounts (`ACCOUNT_INACTIVE`).
2. **Identity linking without silent replacement:** First OTP verification links `authUid` to the pre-provisioned account. Changing a phone number clears `authUid` so re-verification is required.
3. **Privacy by default:** Incoming helper offers NEVER contain resident flat numbers or phone numbers. Contact details are revealed only after backend-confirmed acceptance.
4. **FREE / BUSY control & lock:** Helpers with an active booking or unverified profile cannot switch to `FREE`. After completion or cancellation, the helper remains `BUSY` until they manually toggle back to `FREE`.
5. **Same-day booking & distribution:** Validated against society timezone (`Asia/Kolkata`). Broadcasts simultaneously to eligible verified `FREE` helpers; first valid atomic acceptance wins; competing offers are superseded; winning helper's other pending offers are withdrawn and affected bookings are redistributed (never back to rejecting helpers); reverse-matching triggers when an eligible helper becomes `FREE`.
6. **Completion & disputes:** `Accepted → Completion Pending → Completed` (or `Disputed` for Admin review).

## Local Development

```bash
npm install
npm run dev
```

`vite.config.ts` binds `host: true`, so you can open FreeSlot from an Android phone on the same Wi-Fi using your laptop's LAN IP (e.g. `http://192.168.1.x:5173`). Use the built-in **QR Code Access** button to generate a scannable QR code (no secrets are ever embedded in the QR code).

## Controlled Demo Accounts (Simulation Mode)

OTP code for all simulated phone accounts: **`123456`**

- **Society Admin:** `admin@greenwood.society` / `Admin@123`
- **Residents:** `+919800011001` (Ananya Sharma), `+919800011002` (Rohan Mehta)
- **Helpers:** `+919800022001` (Sunita Devi — Verified, Free), `+919800022002` (Kavita Yadav — Verified, Free), `+919800022003` (Ramesh Verma — Verified, Free), `+919800022004` (Priya Nair — Pending Verification)
- **Rejection tests:** `+919999988888` (Unknown phone), `+919800011099` (Inactive resident)

Open separate browser tabs for Resident, Helper, and Admin to see real-time synchronization during a judge walkthrough.

## Recommended Judge Demonstration Flow

1. Sign in as **Ananya Sharma** (Resident) in Tab 1.
2. Select **Cleaning** (shows live eligible Free helper count), pick a future time today, and send the request.
3. Open **Sunita Devi** (Helper) in Tab 2 and **Kavita Yadav** (Helper) in Tab 3 — both receive the offer simultaneously with **no flat/phone exposed**.
4. Accept on Sunita's tab — Kavita's offer is immediately superseded, Sunita transitions to locked **BUSY**, resident details unlock on Sunita's Active Work, and Ananya sees live confirmation + Sunita's verified badge and phone.
5. Mark work completed as Sunita → confirm completion as Ananya → notice Sunita remains **BUSY** until manually toggling back to **FREE**.
6. Open **Society Admin** (`admin@greenwood.society`) to inspect live metrics, audit logs, helper verification, bookings, and honest reports.

## Build & Verify

```bash
npm run build
npm run lint
```

## Firebase Emulator Setup

Copy `.env.example` to `.env.local`, set `VITE_BACKEND_MODE=firebase` and `VITE_USE_FIREBASE_EMULATOR=true`, install dependencies in `functions/`, and run:

```bash
firebase emulators:start
```
