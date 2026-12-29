import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

type ToastTone = 'success' | 'info' | 'warning' | 'error'

interface ToastItem {
  id: number
  title: string
  description?: string
  tone: ToastTone
}

interface ToastContextValue {
  showToast: (title: string, options?: { description?: string; tone?: ToastTone }) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

let nextId = 1

const toneConfig: Record<
  ToastTone,
  { wrap: string; icon: typeof CheckCircle2; iconClass: string }
> = {
  success: {
    wrap: 'bg-white border-emerald-200 text-navy-900',
    icon: CheckCircle2,
    iconClass: 'text-emerald-600',
  },
  info: {
    wrap: 'bg-white border-sky-200 text-navy-900',
    icon: Info,
    iconClass: 'text-sky-600',
  },
  warning: {
    wrap: 'bg-white border-amber-200 text-navy-900',
    icon: AlertTriangle,
    iconClass: 'text-amber-600',
  },
  error: {
    wrap: 'bg-white border-rose-200 text-navy-900',
    icon: XCircle,
    iconClass: 'text-rose-600',
  },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showToast = useCallback(
    (title: string, options?: { description?: string; tone?: ToastTone }) => {
      const id = nextId++
      const item: ToastItem = {
        id,
        title,
        description: options?.description,
        tone: options?.tone ?? 'info',
      }
      setToasts((prev) => [item, ...prev].slice(0, 4))
      window.setTimeout(() => dismiss(id), 4200)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="fixed top-4 right-4 left-4 sm:left-auto sm:w-[380px] z-[60] flex flex-col gap-2.5 pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const cfg = toneConfig[toast.tone]
            const Icon = cfg.icon
            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: -12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.96 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl border shadow-lg ${cfg.wrap}`}
              >
                <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${cfg.iconClass}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-navy-900">{toast.title}</p>
                  {toast.description && (
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {toast.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss notification"
                  className="text-slate-400 hover:text-slate-700 p-0.5 rounded-lg"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
