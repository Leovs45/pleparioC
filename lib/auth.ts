import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

export async function isAuthenticated(): Promise<boolean> {
  const store = await cookies()
  return store.get('plepario-admin')?.value === process.env.ADMIN_PASSWORD
}

export async function requireAuth(): Promise<void> {
  if (!(await isAuthenticated())) {
    redirect('/login')
  }
}
