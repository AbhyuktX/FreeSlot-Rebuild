import type { FreeSlotBackend } from './backendContract'
import { FirebaseBackend } from './firebase/firebaseBackendService'
import { LocalSimulationBackend } from './localBackend/localBackendService'

const requestedMode = import.meta.env.VITE_BACKEND_MODE === 'firebase' ? 'firebase' : 'local'

export const backend: FreeSlotBackend =
  requestedMode === 'firebase' ? new FirebaseBackend() : new LocalSimulationBackend()

export const isDemoSimulationMode = backend.mode === 'local'
