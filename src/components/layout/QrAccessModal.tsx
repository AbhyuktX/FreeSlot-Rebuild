import QRCode from 'qrcode'
import { Check, Copy, ExternalLink, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '../ui/Button'
import { Input } from '../ui/FormFields'
import { Modal } from '../ui/Modal'

export function QrAccessModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const defaultUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://freeslot.app'
  const [url, setUrl] = useState(defaultUrl)
  const [dataUrl, setDataUrl] = useState<string>('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    let active = true
    QRCode.toDataURL(url.trim() || defaultUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((img) => {
        if (active) setDataUrl(img)
      })
      .catch(() => {
        if (active) setDataUrl('')
      })
    return () => {
      active = false
    }
  }, [open, url, defaultUrl])

  const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(url)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="QR Code Access"
      subtitle="Scan from a mobile phone to open FreeSlot."
      maxWidth="sm"
    >
      <div className="space-y-4">
        <div className="flex flex-col items-center justify-center rounded-2xl bg-slate-50 border border-slate-200 p-5">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt="QR code to open FreeSlot"
              className="w-48 h-48 rounded-xl bg-white p-2 shadow-xs border border-slate-100"
            />
          ) : (
            <div className="w-48 h-48 rounded-xl bg-slate-200 animate-pulse" />
          )}
          <p className="text-xs font-medium text-slate-600 mt-3 text-center">
            Scan → Open FreeSlot → Enter mobile number → Verify OTP
          </p>
        </div>

        <Input
          label="Application URL"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          hint={
            isLocalhost
              ? 'Tip: For phone testing on local Wi-Fi, replace localhost with your laptop IP (e.g. http://192.168.1.x:5173). For judging, use your deployed HTTPS URL.'
              : 'Share this public URL via QR code on society noticeboards.'
          }
        />

        <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-xs text-emerald-900">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
          <span>
            No passwords, OTPs, or authentication secrets are ever embedded in this QR code.
          </span>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            fullWidth
            leftIcon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            onClick={handleCopy}
          >
            {copied ? 'Copied URL' : 'Copy URL'}
          </Button>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl bg-navy-800 text-white text-sm font-semibold hover:bg-navy-700 transition-colors"
          >
            <ExternalLink className="h-4 w-4" />
            Open
          </a>
        </div>
      </div>
    </Modal>
  )
}
