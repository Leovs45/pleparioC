export const dynamic = 'force-dynamic'

import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import RecipeForm from '@/components/RecipeForm'

export default async function EditRecipePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const recipe = await prisma.recipe.findUnique({
    where: { id },
    include: {
      ingredients: { orderBy: { sortOrder: 'asc' } },
      preferment: true,
    },
  })

  if (!recipe) notFound()

  return (
    <div>
      <h1 className="text-2xl font-bold text-stone-800 mb-6">Editar: {recipe.name}</h1>
      <RecipeForm
        mode="edit"
        recipeId={recipe.id}
        initialName={recipe.name}
        initialDescription={recipe.description ?? ''}
        initialNotes={recipe.notes ?? ''}
        initialCoverImage={recipe.coverImage}
        initialSteps={recipe.steps}
        initialIngredients={recipe.ingredients.map((i) => ({
          name: i.name,
          grams: i.grams,
          isFlour: i.isFlour,
          category: i.category,
        }))}
        initialPreferment={recipe.preferment}
      />
    </div>
  )
}
