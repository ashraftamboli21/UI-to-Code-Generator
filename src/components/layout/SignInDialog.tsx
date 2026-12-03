import { CircleExclamationPoint, Eye, EyeOff, LockKeyhole, UserPlus } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/misc'
import { loginAccount, registerAccount } from '@/lib/backendApi'
import { openUI, signIn, useStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import { LogoMark } from './Logo'

type Mode = 'login' | 'register'

export function SignInDialog() {
  const open = useStore((s) => s.ui.signIn)
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; form?: string }>({})

  useEffect(() => {
    if (!open) {
      setErrors({})
      setLoading(false)
      setPassword('')
    }
  }, [open])

  const switchMode = (next: Mode) => {
    setMode(next)
    setErrors({})
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (mode === 'register' && name.trim().length < 2) next.name = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) next.email = 'Enter a valid email address.'
    if (password.length < 8) next.password = 'Password must be at least 8 characters.'
    setErrors(next)
    if (Object.keys(next).length) return

    setLoading(true)
    setErrors({})
    try {
      const res =
        mode === 'register'
          ? await registerAccount(name.trim(), email.trim(), password)
          : await loginAccount(email.trim(), password)
      signIn({ name: res.user.name, email: res.user.email }, res.token)
      openUI('signIn', false)
      toast.success(mode === 'register' ? `Account created, ${res.user.name.split(' ')[0]}` : `Welcome back, ${res.user.name.split(' ')[0]}`, {
        description: 'You are now signed in to Frameshift.',
      })
    } catch (err) {
      setErrors({ form: (err as Error).message || 'Authentication failed. Please try again.' })
    } finally {
      setLoading(false)
    }
  }

  const field = 'h-10 w-full rounded-xl border bg-surface-2/50 px-3 text-sm outline-none transition-colors placeholder:text-subtle focus:border-accent/60 focus:bg-surface'

  return (
    <Modal open={open} onOpenChange={(o) => openUI('signIn', o)} title={mode === 'login' ? 'Sign in' : 'Create account'} hideHeader className="max-w-[25rem]">
      <div className="px-6 pt-8 pb-6">
        <div className="flex flex-col items-center text-center">
          <LogoMark className="size-10" />
          <h2 className="mt-4 text-xl font-semibold tracking-tight">{mode === 'login' ? 'Sign in to Frameshift' : 'Create your account'}</h2>
          <p className="mt-1 text-sm text-muted">
            {mode === 'login' ? 'Enter your credentials to access your workspace.' : 'Get started with your personal Frameshift account.'}
          </p>
        </div>

        <form onSubmit={submit} noValidate className="mt-6 space-y-3.5">
          {errors.form && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-danger">
              <CircleExclamationPoint className="mt-0.5 size-4 shrink-0" />
              <span>{errors.form}</span>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label htmlFor="signin-name" className="mb-1.5 block text-xs font-medium text-muted">
                Full name
              </label>
              <input
                id="signin-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                aria-invalid={!!errors.name}
                className={cn(field, errors.name ? 'border-danger/60' : 'border-line')}
              />
              {errors.name && <p className="mt-1 text-xs text-danger">{errors.name}</p>}
            </div>
          )}

          <div>
            <label htmlFor="signin-email" className="mb-1.5 block text-xs font-medium text-muted">
              Email address
            </label>
            <input
              id="signin-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              aria-invalid={!!errors.email}
              className={cn(field, errors.email ? 'border-danger/60' : 'border-line')}
            />
            {errors.email && <p className="mt-1 text-xs text-danger">{errors.email}</p>}
          </div>

          <div>
            <label htmlFor="signin-password" className="mb-1.5 block text-xs font-medium text-muted">
              Password
            </label>
            <div className="relative">
              <input
                id="signin-password"
                type={show ? 'text' : 'password'}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                aria-invalid={!!errors.password}
                className={cn(field, 'pr-10', errors.password ? 'border-danger/60' : 'border-line')}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-subtle hover:text-fg"
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs text-danger">{errors.password}</p>}
          </div>

          <Button type="submit" variant="primary" className="mt-2 w-full" disabled={loading}>
            {loading ? <Spinner /> : mode === 'register' ? <UserPlus className="size-4" /> : <LockKeyhole className="size-4" />}
            {mode === 'register' ? 'Create account' : 'Sign in'}
          </Button>
        </form>

        <div className="mt-5 border-t border-line pt-4 text-center text-xs text-muted">
          {mode === 'login' ? (
            <>
              Don’t have an account?{' '}
              <button type="button" onClick={() => switchMode('register')} className="font-medium text-accent hover:underline">
                Create one
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button type="button" onClick={() => switchMode('login')} className="font-medium text-accent hover:underline">
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
