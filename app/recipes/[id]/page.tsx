export const dynamic = 'force-dynamic'

import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { calcBakerPercentages, getTotalFlourGrams } from '@/lib/baker'
import RecipeScratchpad from '@/components/RecipeScratchpad'
import DeleteButton from '@/components/DeleteButton'
import { deleteRecipeTrial } from '@/app/actions'
import { isAuthenticated } from '@/lib/auth'

export default async function RecipePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const admin = await isAuthenticated()

  const recipe = await prisma.recipe.findUnique({
    where: { id },
    include: {
      ingredients: { orderBy: { sortOrder: 'asc' } },
      preferment: true,
      trials: { orderBy: { createdAt: 'desc' } },
    },
  })

  if (!recipe) notFound()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-stone-400 mb-1">
            <Link href="/" className="hover:text-amber-700 transition-colors">
              Mis recetas
            </Link>
            <span>/</span>
            <span>{recipe.name}</span>
          </div>
          <h1 className="text-3xl font-bold text-stone-900">{recipe.name}</h1>
          {recipe.description && (
            <p className="text-stone-500 mt-1">{recipe.description}</p>
          )}
        </div>
        {admin && (
          <div className="flex gap-2 shrink-0">
            <Link
              href={`/recipes/${id}/edit`}
              className="px-4 py-1.5 rounded-md border border-stone-300 text-stone-600 hover:bg-stone-100 transition-colors text-sm"
            >
              Editar
            </Link>
            <DeleteButton recipeId={id} />
          </div>
        )}
      </div>

      {/* Cover image */}
      {recipe.coverImage && (
        <div className="rounded-xl overflow-hidden border border-stone-200">
          <img
            src={recipe.coverImage}
            alt={recipe.name}
            className="w-full max-h-80 object-cover"
          />
        </div>
      )}

      {/* Interactive scratchpad — stats bar + ingredient table + preferment toggle */}
      {recipe.ingredients.length > 0 && (
        <RecipeScratchpad
          recipeId={id}
          isAdmin={admin}
          ingredients={recipe.ingredients}
          savedPreferment={
            recipe.preferment
              ? {
                  type: recipe.preferment.type,
                  flourPct: recipe.preferment.flourPct,
                  hydration: recipe.preferment.hydration,
                  yeastPct: recipe.preferment.yeastPct,
                  flourIngredientName: recipe.preferment.flourIngredientName,
                }
              : null
          }
        />
      )}

      {/* Notes */}
      {recipe.notes && (
        <div className="bg-white rounded-lg border border-stone-200 p-5">
          <h2 className="font-semibold text-stone-700 mb-2">Notas</h2>
          <p className="text-stone-600 whitespace-pre-wrap text-sm leading-relaxed">
            {recipe.notes}
          </p>
        </div>
      )}

      {/* Steps */}
      {recipe.steps && (
        <div className="bg-white rounded-lg border border-stone-200 p-5">
          <h2 className="font-semibold text-stone-700 mb-3">Proceso</h2>
          <div
            className="rich-content text-sm"
            dangerouslySetInnerHTML={{ __html: recipe.steps }}
          />
        </div>
      )}

      {/* Trials */}
      {recipe.trials.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold text-stone-700">
            Pruebas guardadas ({recipe.trials.length})
          </h2>
          {recipe.trials.map((trial) => {
            const trialIngredients: Array<{
              name: string
              grams: number
              isFlour: boolean
              category: string
              sortOrder: number
            }> = JSON.parse(trial.ingredients as string)

            const totalFlour = getTotalFlourGrams(trialIngredients)
            const withPct = calcBakerPercentages(trialIngredients)
            const totalDough = trialIngredients.reduce((s, i) => s + i.grams, 0)

            const deleteTrial = deleteRecipeTrial.bind(null, trial.id, id)

            return (
              <details key={trial.id} className="bg-white rounded-lg border border-stone-200 group">
                <summary className="px-5 py-3 flex items-center gap-3 cursor-pointer hover:bg-stone-50 transition-colors list-none">
                  <span className="text-stone-400 text-sm group-open:rotate-90 transition-transform inline-block flex-shrink-0">
                    ▶
                  </span>
                  <div>
                    <span className="text-sm font-medium text-stone-700">
                      {new Date(trial.createdAt).toLocaleDateString('es-AR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {trial.note && (
                      <span className="text-sm text-stone-500 ml-2">— {trial.note}</span>
                    )}
                  </div>
                </summary>

                <div className="border-t border-stone-100">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-stone-400 border-b border-stone-100 bg-stone-50">
                        <th className="text-left px-5 py-2 font-medium">Ingrediente</th>
                        <th className="text-right px-5 py-2 font-medium">Gramos</th>
                        <th className="text-right px-5 py-2 font-medium">% Panadero</th>
                      </tr>
                    </thead>
                    <tbody>
                      {withPct.map((ing, i) => (
                        <tr
                          key={i}
                          className={`border-b border-stone-50 ${ing.isFlour ? 'bg-amber-50/30' : ''}`}
                        >
                          <td
                            className={`px-5 py-2 ${ing.isFlour ? 'font-medium text-amber-900' : 'text-stone-600'}`}
                          >
                            {ing.name}
                          </td>
                          <td className="px-5 py-2 text-right font-mono text-stone-600">
                            {ing.grams}g
                          </td>
                          <td className="px-5 py-2 text-right font-mono">
                            {ing.bakerPercentage !== null ? (
                              <span
                                className={
                                  ing.isFlour ? 'text-amber-700 font-semibold' : 'text-stone-500'
                                }
                              >
                                {ing.bakerPercentage}%
                              </span>
                            ) : (
                              <span className="text-stone-300">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="text-xs font-semibold text-stone-500 border-t border-stone-200 bg-stone-50">
                        <td className="px-5 py-2">Total</td>
                        <td className="px-5 py-2 text-right font-mono">{totalDough}g</td>
                        <td className="px-5 py-2" />
                      </tr>
                    </tfoot>
                  </table>
                  {totalFlour > 0 && (
                    <p className="px-5 py-2 text-xs text-stone-400 border-t border-stone-50">
                      Harina base: {totalFlour}g
                    </p>
                  )}
                  {admin && (
                    <div className="px-5 py-3 border-t border-stone-100 flex justify-end">
                      <form action={deleteTrial}>
                        <button
                          type="submit"
                          className="text-xs text-stone-400 hover:text-red-500 transition-colors"
                        >
                          Eliminar prueba
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              </details>
            )
          })}
        </div>
      )}
    </div>
  )
}
