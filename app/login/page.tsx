'use client'

import { useActionState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { login } from './actions'

function LoginForm() {
  const [error, action, pending] = useActionState(login, null)
  const searchParams = useSearchParams()
  const next = searchParams.get('next') || '/'

  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="bg-white rounded-xl border border-stone-200 p-8 w-full max-w-sm shadow-sm">
        <div className="text-center mb-6">
          <div className="text-4xl mb-2">🍞</div>
          <h1 className="text-xl font-bold text-stone-800">Plepario</h1>
          <p className="text-sm text-stone-500 mt-1">Ingresá tu contraseña para continuar</p>
        </div>

        <form action={action} className="space-y-4">
          <input type="hidden" name="next" value={next} />
          <div>
            <input
              type="password"
              name="password"
              placeholder="Contraseña"
              autoFocus
              required
              className="w-full px-4 py-2.5 rounded-lg border border-stone-300 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
          </div>
          {error && (
            <p className="text-sm text-red-600">{error}</p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="w-full bg-amber-700 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-amber-800 transition-colors disabled:opacity-60"
          >
            {pending ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}
