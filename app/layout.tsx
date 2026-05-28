import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import Link from 'next/link'
import { isAuthenticated } from '@/lib/auth'
import { logout } from '@/app/login/actions'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' })

export const metadata: Metadata = {
  title: 'Plepario',
  description: 'Recetario de panificados con porcentaje panadero',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const admin = await isAuthenticated()

  return (
    <html lang="es" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-stone-50 text-stone-900">
        <header className="bg-amber-800 text-amber-50 shadow-md">
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
            <Link href="/" className="text-xl font-bold tracking-tight hover:text-amber-200 transition-colors">
              🍞 Plepario
            </Link>
            <div className="flex items-center gap-3">
              {admin ? (
                <>
                  <Link
                    href="/recipes/new"
                    className="bg-amber-50 text-amber-900 px-4 py-1.5 rounded-md text-sm font-medium hover:bg-amber-100 transition-colors"
                  >
                    + Nueva receta
                  </Link>
                  <form action={logout}>
                    <button
                      type="submit"
                      className="text-amber-200 hover:text-white text-sm transition-colors"
                    >
                      Salir
                    </button>
                  </form>
                </>
              ) : (
                <Link
                  href="/login"
                  className="text-amber-200 hover:text-white text-sm transition-colors"
                >
                  Admin
                </Link>
              )}
            </div>
          </div>
        </header>
        <main className="flex-1 max-w-4xl mx-auto w-full px-4 py-8">{children}</main>
        <footer className="text-center text-stone-400 text-xs py-4">
          Plepario — recetario panadero
        </footer>
      </body>
    </html>
  )
}
