import React, { Component, Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle, ArrowRight, Building2, Camera, CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole, Mail,
  Phone, RotateCcw, ShieldCheck, Sparkles, Truck, UserRound, Users,
} from 'lucide-react'
import { useApp, ROLE_LABELS } from '../../store/AppStore'
import { DEMO_ACCOUNTS } from '../../data/seed'
import type { User, UserRole } from '../../types/domain'
import { BrandMark, landingFor } from '../../components/layout'
import { Avatar, Button, Field, InlineNotice, StatusChip, cn, humanize } from '../../components/ui'

const TruckScene = lazy(() => import('../../components/TruckScene'))

type AuthTab = 'signin' | 'register' | 'forgot'
type Notice = { tone: 'danger' | 'success' | 'warning' | 'info'; text: string } | null

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
  } catch {
    return false
  }
}

class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function SceneFallback({ reason }: { reason: string }) {
  return (
    <div className="auth-scene-fallback">
      <div className="scene-fallback-art" aria-hidden="true">
        <svg viewBox="0 0 320 130" fill="none">
          <path d="M14 96h86l14-6h94l24 10h74" stroke="rgba(126,227,196,0.3)" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 8" />
          <rect x="76" y="42" width="94" height="42" rx="8" fill="#17483f" stroke="#7ee3c4" strokeWidth="1.5" />
          <rect x="170" y="54" width="36" height="30" rx="7" fill="#e8eee9" />
          <rect x="186" y="60" width="14" height="11" rx="3" fill="#173b4d" />
          <rect x="61" y="37" width="110" height="8" rx="4" fill="#0f766e" />
          <circle cx="102" cy="88" r="11" fill="#0b1513" stroke="#f4c76b" strokeWidth="3" />
          <circle cx="187" cy="88" r="11" fill="#0b1513" stroke="#f4c76b" strokeWidth="3" />
          <path d="M110 30c8-10 22-14 34-10" stroke="#7ee3c4" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      <strong>SaafShehr collection run · illustrative scene</strong>
      <span>{reason}</span>
    </div>
  )
}

function OtpInput({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const refs = useRef<Array<HTMLInputElement | null>>([])
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '')
  const setDigit = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '')
    if (!clean) {
      const next = digits.slice()
      next[index] = ''
      onChange(next.join(''))
      return
    }
    if (clean.length > 1) {
      const next = digits.slice()
      clean.slice(0, 6 - index).split('').forEach((d, i) => { next[index + i] = d })
      onChange(next.join('').padEnd(6, ' ').trimEnd())
      refs.current[Math.min(5, index + clean.length)]?.focus()
      return
    }
    const next = digits.slice()
    next[index] = clean
    onChange(next.join('').trimEnd())
    if (index < 5) refs.current[index + 1]?.focus()
  }
  return (
    <div className="otp-boxes" role="group" aria-label="Six digit demo verification code">
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el }}
          className="control"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label={`Code digit ${i + 1}`}
          maxLength={1}
          value={digit}
          disabled={disabled}
          onChange={(e) => setDigit(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus()
            if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus()
            if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus()
          }}
          onPaste={(e) => {
            e.preventDefault()
            setDigit(i, e.clipboardData.getData('text'))
          }}
        />
      ))}
    </div>
  )
}

function passwordScore(value: string) {
  let score = 0
  if (value.length >= 6) score += 1
  if (value.length >= 10) score += 1
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1
  if (/\d/.test(value) && /[^A-Za-z0-9]/.test(value)) score += 1
  return score
}

export default function AuthPage() {
  const { state, currentUser, signIn, signOut, registerResident, toast } = useApp()
  const navigate = useNavigate()
  const [tab, setTab] = useState<AuthTab>('signin')
  const [notice, setNotice] = useState<Notice>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)

  // sign in
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // register
  const [regName, setRegName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regPhone, setRegPhone] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirm, setRegConfirm] = useState('')
  const [consent, setConsent] = useState(false)
  const [regStep, setRegStep] = useState<'form' | 'otp' | 'done'>('form')
  const [otp, setOtp] = useState('')
  const [newResident, setNewResident] = useState<User | null>(null)

  // forgot
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotStep, setForgotStep] = useState<'email' | 'reset' | 'done'>('email')
  const [forgotOtp, setForgotOtp] = useState('')
  const [forgotPassword, setForgotPassword] = useState('')

  // 3D scene
  const [sceneReady, setSceneReady] = useState(false)
  const [webgl, setWebgl] = useState(true)
  const [sceneError, setSceneError] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const resetRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    setWebgl(supportsWebGL())
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(media.matches)
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    media.addEventListener('change', onChange)
    const timer = window.setTimeout(() => setSceneReady(true), 60)
    return () => { media.removeEventListener('change', onChange); window.clearTimeout(timer) }
  }, [])

  const residentCount = useMemo(() => state.users.filter((u) => u.role === 'resident').length, [state.users])
  const officer = state.users.find((u) => u.id === 'u-officer')

  const enterAs = (user: User, message: string) => {
    signIn(user.id)
    toast('success', `Signed in as ${ROLE_LABELS[user.role]}`, message)
    navigate(landingFor(user), { replace: true })
  }

  const quickIn = (userId: string) => {
    const user = state.users.find((u) => u.id === userId)
    if (!user) return
    enterAs(user, `${user.fullName} · demo session started on this device.`)
  }

  const switchTab = (next: AuthTab) => {
    setTab(next)
    setNotice(null)
    setErrors({})
  }

  const handleSignIn = (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!email.trim()) next.email = 'Enter your email address.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.'
    if (!password) next.password = 'Enter your password.'
    else if (password.length < 6) next.password = 'Demo passwords need at least 6 characters.'
    setErrors(next)
    if (Object.keys(next).length) return
    const user = state.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())
    if (!user) {
      setNotice({ tone: 'danger', text: 'No demo account uses that email. Pick a demo role below or create a resident account. This demo does not contact a real authentication server.' })
      return
    }
    if (user.accountStatus !== 'active') {
      setNotice({ tone: 'warning', text: 'This demo account is not active. Use one of the seeded accounts below.' })
      return
    }
    setNotice(null)
    enterAs(user, remember ? 'Demo session saved on this device.' : 'Demo session started for this visit.')
  }

  const validateRegister = () => {
    const next: Record<string, string> = {}
    if (regName.trim().length < 3) next.regName = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) next.regEmail = 'Enter a valid email address.'
    else if (state.users.some((u) => u.email.toLowerCase() === regEmail.trim().toLowerCase())) next.regEmail = 'That email already exists in the demo. Sign in instead.'
    if (regPhone.trim() && !/^[+\d][\d\s-]{8,17}$/.test(regPhone.trim())) next.regPhone = 'Enter a valid phone number or leave it blank.'
    if (regPassword.length < 6) next.regPassword = 'Use at least 6 characters.'
    if (regConfirm !== regPassword) next.regConfirm = 'Passwords do not match.'
    if (!consent) next.consent = 'Please confirm the demo data notice.'
    return next
  }

  const handleRegister = (e: FormEvent) => {
    e.preventDefault()
    const next = validateRegister()
    setErrors(next)
    if (Object.keys(next).length) return
    setNotice(null)
    setOtp('')
    setRegStep('otp')
  }

  const verifyRegistration = (e: FormEvent) => {
    e.preventDefault()
    if (otp.replace(/\s/g, '') !== '123456') {
      setErrors({ otp: 'The demo verification code is 123456.' })
      return
    }
    setErrors({})
    setBusy(true)
    window.setTimeout(() => {
      const user = registerResident({ fullName: regName, email: regEmail, phone: regPhone })
      setNewResident(user)
      setBusy(false)
      setRegStep('done')
      toast('success', 'Resident account created', 'The demo account is stored only in this browser.')
    }, 350)
  }

  const finishRegistration = () => {
    if (!newResident) return
    enterAs(newResident, 'Welcome to SaafShehr. Start by reporting a waste issue near you.')
  }

  const handleForgotStart = (e: FormEvent) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail.trim())) {
      setErrors({ forgotEmail: 'Enter the email linked to your demo account.' })
      return
    }
    const exists = state.users.some((u) => u.email.toLowerCase() === forgotEmail.trim().toLowerCase())
    setErrors({})
    setNotice(exists ? null : { tone: 'warning', text: 'No demo profile matches that email. You can still continue to see the demo verification step; no real message is sent.' })
    setOtp('')
    setForgotOtp('')
    setForgotStep('reset')
  }

  const handleForgotReset = (e: FormEvent) => {
    e.preventDefault()
    if (forgotOtp.replace(/\s/g, '') !== '123456') {
      setErrors({ forgotOtp: 'The demo verification code is 123456.' })
      return
    }
    if (forgotPassword.length < 6) {
      setErrors({ forgotPassword: 'Use at least 6 characters.' })
      return
    }
    setErrors({})
    setForgotStep('done')
  }

  const sceneFallback = <SceneFallback reason={webgl ? 'The 3D scene could not start in this browser; the rest of sign-in works normally.' : 'WebGL is unavailable here, so the 3D scene has been replaced with an illustration.'} />

  return (
    <div className="auth-page">
      <section className="auth-visual" aria-label="SaafShehr introduction">
        <div className="auth-visual-top">
          <div className="auth-brand">
            <BrandMark />
            <div>
              <strong>SaafShehr</strong>
              <small>Smart Waste Collection &amp; Route Planning</small>
            </div>
          </div>
          <span className="auth-demo-pill"><span className="demo-dot" /> FYP demo · Islamabad</span>
        </div>

        <div className="auth-hero">
          <div className="eyebrow">SZABIST University Islamabad · Final Year Project</div>
          <h1>Cleaner streets begin with a <em>smarter</em> collection run.</h1>
          <p>One workspace for citizens, drivers, supervisors and municipal officers — from a photo of an overflowing skip to a capacity-checked route ending at the landfill.</p>
          <div className="auth-flow" aria-label="How the demo flows">
            <span><Camera size={13} /> Citizen report</span>
            <ArrowRight size={13} />
            <span><ShieldCheck size={13} /> Officer verification</span>
            <ArrowRight size={13} />
            <span><Sparkles size={13} /> Priority estimate</span>
            <ArrowRight size={13} />
            <span><Truck size={13} /> Task &amp; route</span>
          </div>
        </div>

        <div className="auth-scene-wrap">
          {webgl && sceneReady ? (
            <SceneBoundary fallback={sceneFallback}>
              <Suspense fallback={<SceneFallback reason="Loading the interactive 3D collection scene…" />}>
                <div className="auth-scene">
                  <TruckScene onResetRef={resetRef} />
                </div>
              </Suspense>
            </SceneBoundary>
          ) : (
            <SceneFallback reason={webgl ? 'Preparing the interactive 3D collection scene…' : 'WebGL is unavailable here, so the 3D scene has been replaced with an illustration.'} />
          )}
          <div className="scene-caption">
            <span>Interactive 3D demo scene · drag to orbit · illustrative only{reducedMotion ? ' · reduced motion on' : ''}</span>
            {webgl && sceneReady ? (
              <Button variant="secondary" size="sm" icon={<RotateCcw size={13} />} onClick={() => resetRef.current?.()} className="scene-reset">Reset view</Button>
            ) : null}
          </div>
        </div>

        <div className="auth-visual-foot">
          <span>Frontend-only demonstration · no backend, live CDA data or real telemetry</span>
          <span>Demo clock · 26 Dec 2026</span>
        </div>
      </section>

      <section className="auth-panel" aria-label="Authentication">
        <div className="auth-card">
          {currentUser ? (
            <div className="auth-return">
              <span><strong>Signed in as {currentUser.fullName}</strong> · {ROLE_LABELS[currentUser.role]}</span>
              <Button variant="soft" size="sm" icon={<ArrowRight size={13} />} onClick={() => navigate(landingFor(currentUser))}>Open dashboard</Button>
            </div>
          ) : null}

          <div className="auth-card-top">
            <span>Module 01 · User Authentication</span>
            <StatusChip label="Demo access" tone="amber" icon={<LockKeyhole size={12} />} />
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Authentication options">
            <button type="button" role="tab" aria-selected={tab === 'signin'} className={tab === 'signin' ? 'active' : ''} onClick={() => switchTab('signin')}>Sign in</button>
            <button type="button" role="tab" aria-selected={tab === 'register'} className={tab === 'register' ? 'active' : ''} onClick={() => switchTab('register')}>Create account</button>
            <button type="button" role="tab" aria-selected={tab === 'forgot'} className={tab === 'forgot' ? 'active' : ''} onClick={() => switchTab('forgot')}>Forgot password</button>
          </div>

          {notice ? (
            <div className="mb-3">
              <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>
            </div>
          ) : null}

          {tab === 'signin' ? (
            <>
              <h2>Welcome back.</h2>
              <p className="auth-lead">Sign in with a demo role to explore the role-specific workspace. Passwords are never stored by this frontend demo.</p>
              <form className="auth-form" onSubmit={handleSignIn} noValidate>
                <Field label="Email address" htmlFor="signin-email" error={errors.email} required>
                  <div className="input-with-icon">
                    <Mail size={16} />
                    <input id="signin-email" type="email" autoComplete="username" placeholder="name@demo.pk" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(errors.email)} />
                  </div>
                </Field>
                <Field label="Password" htmlFor="signin-password" error={errors.password} hint="Any 6+ characters work for seeded demo accounts." required>
                  <div className="input-with-icon">
                    <KeyRound size={16} />
                    <input id="signin-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(errors.password)} />
                    <button type="button" className="input-action" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  </div>
                </Field>
                <div className="auth-form-row">
                  <label className="checkbox-row"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in on this device</label>
                  <button type="button" className="auth-link" onClick={() => switchTab('forgot')}>Forgot password?</button>
                </div>
                <Button type="submit" variant="primary" size="lg" className="btn-block" icon={<ArrowRight size={17} />}>Sign in to workspace</Button>
              </form>
            </>
          ) : null}

          {tab === 'register' ? (
            <>
              <h2>{regStep === 'form' ? 'Create a resident account.' : regStep === 'otp' ? 'Verify your email.' : 'You are all set.'}</h2>
              <p className="auth-lead">
                {regStep === 'form' ? 'Resident accounts can submit waste reports and earn sample points after an officer verifies them. Staff roles are assigned by the authority in a real system.' : regStep === 'otp' ? 'Enter the six-digit demo code to finish creating your resident profile. No email is actually sent.' : 'Your resident profile is ready. New reports start as “Awaiting verification” and earn zero points until approved.'}
              </p>

              {regStep === 'form' ? (
                <form className="auth-form" onSubmit={handleRegister} noValidate>
                  <Field label="Full name" htmlFor="reg-name" error={errors.regName} required>
                    <div className="input-with-icon"><UserRound size={16} /><input id="reg-name" autoComplete="name" placeholder="e.g. Hira Ahmed" value={regName} onChange={(e) => setRegName(e.target.value)} /></div>
                  </Field>
                  <div className="form-grid">
                    <Field label="Email address" htmlFor="reg-email" error={errors.regEmail} required>
                      <div className="input-with-icon"><Mail size={16} /><input id="reg-email" type="email" autoComplete="email" placeholder="you@example.pk" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} /></div>
                    </Field>
                    <Field label="Phone (optional)" htmlFor="reg-phone" error={errors.regPhone}>
                      <div className="input-with-icon"><Phone size={16} /><input id="reg-phone" type="tel" autoComplete="tel" placeholder="+92 300 0000000" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} /></div>
                    </Field>
                  </div>
                  <div className="form-grid">
                    <Field label="Password" htmlFor="reg-password" error={errors.regPassword} required>
                      <div className="input-with-icon">
                        <KeyRound size={16} />
                        <input id="reg-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 6 characters" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} />
                        <button type="button" className="input-action" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                      </div>
                    </Field>
                    <Field label="Confirm password" htmlFor="reg-confirm" error={errors.regConfirm} required>
                      <div className="input-with-icon"><KeyRound size={16} /><input id="reg-confirm" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Repeat password" value={regConfirm} onChange={(e) => setRegConfirm(e.target.value)} /></div>
                    </Field>
                  </div>
                  {regPassword ? (
                    <div className="pw-meter" aria-live="polite">
                      <div className="pw-meter-bars">{[0, 1, 2, 3].map((i) => <span key={i} className={i < passwordScore(regPassword) ? 'filled' : ''} />)}</div>
                      <small>{['Too weak', 'Weak — demo only', 'Fair', 'Good', 'Strong'][passwordScore(regPassword)]}</small>
                    </div>
                  ) : null}
                  <label className="checkbox-row">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    <span>I understand this is a university demo. My profile is stored only in this browser’s local storage; nothing is sent to a server. {errors.consent ? <strong className="danger-text">{errors.consent}</strong> : null}</span>
                  </label>
                  <Button type="submit" variant="primary" size="lg" className="btn-block" icon={<ArrowRight size={17} />}>Continue to verification</Button>
                </form>
              ) : null}

              {regStep === 'otp' ? (
                <form className="auth-form" onSubmit={verifyRegistration} noValidate>
                  <div className="otp-demo-note"><Sparkles size={15} /> Demo verification code: <strong>123456</strong> — no real email or SMS is sent.</div>
                  <Field label="Six-digit verification code" error={errors.otp}>
                    <OtpInput value={otp} onChange={setOtp} />
                  </Field>
                  <Button type="submit" variant="primary" size="lg" className="btn-block" loading={busy} icon={<ShieldCheck size={17} />}>Verify &amp; create account</Button>
                  <Button type="button" variant="ghost" className="btn-block" onClick={() => { setOtp('123456'); setErrors({}) }}>Fill demo code</Button>
                  <button type="button" className="auth-link" onClick={() => { setRegStep('form'); setErrors({}) }}>← Back to details</button>
                </form>
              ) : null}

              {regStep === 'done' ? (
                <div className="auth-success">
                  <div className="auth-success-icon"><CheckCircle2 size={28} /></div>
                  <h2>Welcome, {regName.split(' ')[0]}.</h2>
                  <p>Resident account for <strong>{regEmail}</strong> is active in the demo. You can now report waste issues and follow their verification.</p>
                  <Button variant="primary" size="lg" className="btn-block mt-4" icon={<ArrowRight size={17} />} onClick={finishRegistration}>Enter Citizen Reporting</Button>
                </div>
              ) : null}
            </>
          ) : null}

          {tab === 'forgot' ? (
            <>
              <h2>{forgotStep === 'email' ? 'Reset your password.' : forgotStep === 'reset' ? 'Check the demo code.' : 'Demo reset complete.'}</h2>
              <p className="auth-lead">
                {forgotStep === 'email' ? 'Enter your account email and we will walk through the demo verification step. No real reset email is sent.' : forgotStep === 'reset' ? 'Use the demo code and choose a new password. This demo stores no credentials, so sign-in accepts any 6+ character password for demo accounts.' : 'Nothing was changed on a server. Return to sign in and use any 6+ character password with your demo email.'}
              </p>
              {forgotStep === 'email' ? (
                <form className="auth-form" onSubmit={handleForgotStart} noValidate>
                  <Field label="Account email" htmlFor="forgot-email" error={errors.forgotEmail} required>
                    <div className="input-with-icon"><Mail size={16} /><input id="forgot-email" type="email" autoComplete="email" placeholder="name@demo.pk" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} /></div>
                  </Field>
                  <Button type="submit" variant="primary" size="lg" className="btn-block" icon={<ArrowRight size={17} />}>Send demo code</Button>
                </form>
              ) : null}
              {forgotStep === 'reset' ? (
                <form className="auth-form" onSubmit={handleForgotReset} noValidate>
                  <div className="otp-demo-note"><Sparkles size={15} /> Demo verification code: <strong>123456</strong></div>
                  <Field label="Six-digit code" error={errors.forgotOtp}>
                    <OtpInput value={forgotOtp} onChange={setForgotOtp} />
                  </Field>
                  <Field label="New password" htmlFor="forgot-password" error={errors.forgotPassword} required>
                    <div className="input-with-icon">
                      <KeyRound size={16} />
                      <input id="forgot-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 6 characters" value={forgotPassword} onChange={(e) => setForgotPassword(e.target.value)} />
                      <button type="button" className="input-action" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                    </div>
                  </Field>
                  <Button type="submit" variant="primary" size="lg" className="btn-block" icon={<CheckCircle2 size={17} />}>Verify demo reset</Button>
                  <button type="button" className="auth-link" onClick={() => setForgotStep('email')}>← Use a different email</button>
                </form>
              ) : null}
              {forgotStep === 'done' ? (
                <div className="auth-success">
                  <div className="auth-success-icon"><CheckCircle2 size={28} /></div>
                  <Button variant="primary" size="lg" className="btn-block mt-4" icon={<ArrowRight size={17} />} onClick={() => { setTab('signin'); setForgotStep('email'); setForgotOtp(''); setForgotPassword(''); setEmail(forgotEmail); setNotice(null) }}>Back to sign in</Button>
                </div>
              ) : null}
            </>
          ) : null}

          <div className="demo-access">
            <div className="demo-access-head">
              <strong>Explore with a demo role</strong>
              <span>One click · no password needed</span>
            </div>
            <div className="demo-cards">
              {DEMO_ACCOUNTS.map((account) => {
                const Icon = account.role === 'resident' ? Camera : account.role === 'driver' ? Truck : account.role === 'supervisor' ? Users : Building2
                return (
                  <button key={account.userId} type="button" className="demo-card" onClick={() => quickIn(account.userId)}>
                    <span className={cn('demo-card-icon', `role-${account.role}`)}><Icon size={16} /></span>
                    <span>
                      <strong>{account.label}</strong>
                      <small>{account.name}</small>
                      <em>{account.blurb}</em>
                    </span>
                  </button>
                )
              })}
            </div>
            {officer ? (
              <button type="button" className="auth-officer-link" onClick={() => quickIn(officer.id)}>
                <span><strong>Municipal Officer</strong> · {officer.fullName} — review and verify citizen reports</span>
                <ArrowRight size={14} />
              </button>
            ) : null}
            <div className="auth-disclosure">
              <AlertTriangle size={13} />
              <span>Demonstration only: role selection, OTP and social shortcuts do not represent production authentication. The seeded workspace has {residentCount} resident profiles. {currentUser ? <button type="button" className="auth-link" onClick={() => { signOut(); toast('info', 'Signed out of demo', 'Saved demo data remains on this device.'); setNotice(null) }}>Sign out of current session</button> : null}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
