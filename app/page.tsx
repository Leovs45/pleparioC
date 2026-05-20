export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getTotalFlourGrams, getTotalDoughGrams } from '@/lib/baker'

export default async function HomePage() {
  const recipes = await prisma.recipe.findMany({
    select: { id: true, name: true, description: true, coverImage: true, updatedAt: true, ingredients: true },
    orderBy: { updatedAt: 'desc' },
  })

  if (recipes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="text-6xl mb-4">🍞</div>
        <h2 className="text-2xl font-semibold text-stone-700 mb-2">No tenés recetas aún</h2>
        <p className="text-stone-500 mb-6">Empezá cargando tu primera receta de panificados</p>
        <Link
          href="/recipes/new"
          className="bg-amber-700 text-white px-6 py-2 rounded-md hover:bg-amber-800 transition-colors"
        >
          Crear primera receta
        </Link>
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-stone-800 mb-6">Mis recetas</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {recipes.map((recipe) => {
          const flourGrams = getTotalFlourGrams(recipe.ingredients)
          const totalGrams = getTotalDoughGrams(recipe.ingredients)
          const hydration =
            flourGrams > 0
              ? Math.round(
                  (recipe.ingredients
                    .filter((i) => i.category === 'WATER')
                    .reduce((s, i) => s + i.grams, 0) /
                    flourGrams) *
                    100
                )
              : null

          return (
            <Link
              key={recipe.id}
              href={`/recipes/${recipe.id}`}
              className="bg-white rounded-lg border border-stone-200 overflow-hidden hover:border-amber-400 hover:shadow-sm transition-all group"
            >
              {recipe.coverImage ? (
                <div className="h-40 overflow-hidden">
                  <img
                    src={recipe.coverImage}
                    alt={recipe.name}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
              ) : null}
              <div className="p-4">
                <h2 className="font-semibold text-stone-800 group-hover:text-amber-800 mb-1 truncate">
                  {recipe.name}
                </h2>
                {recipe.description && (
                  <p className="text-sm text-stone-500 mb-3 line-clamp-2">{recipe.description}</p>
                )}
                <div className="flex gap-3 text-xs text-stone-400">
                  <span>{recipe.ingredients.length} ingredientes</span>
                  {totalGrams > 0 && <span>{totalGrams}g total</span>}
                  {hydration !== null && hydration > 0 && <span>Hidratación {hydration}%</span>}
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
