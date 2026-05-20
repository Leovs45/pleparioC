'use client'

import { useTransition } from 'react'
import { deleteRecipe } from '@/app/actions'

export default function DeleteButton({ recipeId }: { recipeId: string }) {
  const [isPending, startTransition] = useTransition()

  function handleDelete() {
    if (!confirm('¿Seguro que querés borrar esta receta? Esta acción no se puede deshacer.')) return
    startTransition(async () => {
      await deleteRecipe(recipeId)
    })
  }

  return (
    <button
      onClick={handleDelete}
      disabled={isPending}
      className="px-4 py-1.5 rounded-md bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 transition-colors text-sm disabled:opacity-50"
    >
      {isPending ? 'Borrando...' : 'Borrar'}
    </button>
  )
}
