'use client'

import { useActionState } from 'react'
import { login, type LoginState } from '@/app/login/actions'

const initialState: LoginState = { error: null }

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState)

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 border-b border-foreground pb-1.5 text-sm focus-within:border-b-2 focus-within:pb-[5px]">
          <label htmlFor="password" className="shrink-0 text-muted-foreground">
            password:
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            autoFocus
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? 'password-error' : undefined}
            className="h-8 min-w-0 flex-1 bg-transparent text-base caret-foreground outline-none"
          />
        </div>
        {state.error && (
          <p id="password-error" role="alert" className="flex items-center gap-2 text-sm">
            <span className="bg-foreground px-1.5 text-xs font-bold text-background">ERR</span>
            {state.error}
          </p>
        )}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="h-10 bg-foreground text-sm font-bold text-background transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-60"
      >
        {pending ? '[ memeriksa… ]' : '[ masuk ]'}
      </button>
    </form>
  )
}
