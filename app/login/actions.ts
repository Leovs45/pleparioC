'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

export async function login(_: string | null, formData: FormData): Promise<string | null> {
  const password = formData.get('password') as string
  const next = (formData.get('next') as string) || '/'

  if (!password || password !== process.env.ADMIN_PASSWORD) {
    return 'Contraseña incorrecta'
  }

  const store = await cookies()
  store.set('plepario-admin', password, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 30,
    path: '/',
  })

  redirect(next)
}

export async function logout() {
  const store = await cookies()
  store.delete('plepario-admin')
  redirect('/')
}
