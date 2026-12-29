import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

interface FieldBaseProps {
  label?: string
  hint?: string
  error?: string
}

export function Input({
  label,
  hint,
  error,
  id,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & FieldBaseProps) {
  const inputId = id ?? props.name
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-semibold text-navy-900">
          {label}
        </label>
      )}
      <input
        id={inputId}
        {...props}
        className={`w-full h-11 px-3.5 rounded-xl bg-white border text-sm text-navy-900 placeholder:text-slate-400 transition-colors ${
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100'
            : 'border-slate-300 focus:border-navy-700 focus:ring-2 focus:ring-navy-100'
        } disabled:bg-slate-50 disabled:text-slate-500 ${className}`}
      />
      {error ? (
        <p className="text-xs font-medium text-rose-700">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  )
}

export function Textarea({
  label,
  hint,
  error,
  id,
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldBaseProps) {
  const inputId = id ?? props.name
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-semibold text-navy-900">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        {...props}
        className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-sm text-navy-900 placeholder:text-slate-400 transition-colors resize-none ${
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100'
            : 'border-slate-300 focus:border-navy-700 focus:ring-2 focus:ring-navy-100'
        } ${className}`}
      />
      {error ? (
        <p className="text-xs font-medium text-rose-700">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  )
}

export function Select({
  label,
  hint,
  error,
  id,
  className = '',
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & FieldBaseProps) {
  const inputId = id ?? props.name
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-semibold text-navy-900">
          {label}
        </label>
      )}
      <select
        id={inputId}
        {...props}
        className={`w-full h-11 px-3 rounded-xl bg-white border text-sm text-navy-900 transition-colors ${
          error
            ? 'border-rose-400 focus:border-rose-500'
            : 'border-slate-300 focus:border-navy-700 focus:ring-2 focus:ring-navy-100'
        } ${className}`}
      >
        {children}
      </select>
      {error ? (
        <p className="text-xs font-medium text-rose-700">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  )
}
