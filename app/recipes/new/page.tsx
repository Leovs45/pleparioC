import RecipeForm from '@/components/RecipeForm'

export default function NewRecipePage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-stone-800 mb-6">Nueva receta</h1>
      <RecipeForm mode="create" />
    </div>
  )
}
