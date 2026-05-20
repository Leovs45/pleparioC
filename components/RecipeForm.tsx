// ============================================================================
// components/RecipeForm.tsx — Formulario de creación y edición de recetas
// ============================================================================
//
// 'use client' convierte este componente en un Client Component.
// Los Client Components se ejecutan tanto en el servidor (para el HTML inicial)
// como en el navegador (para la interactividad).
//
// ¿Por qué es Client Component? Porque necesita:
//   - useState: para manejar el estado dinámico (la lista de ingredientes,
//     el prefermento, el valor de los inputs)
//   - Eventos del usuario: onChange, onClick, onSubmit
//   - Cálculos en tiempo real: el % panadero se recalcula con cada tecla
//
// Los Server Components (sin 'use client') son más simples y performantes,
// pero no pueden tener estado interno ni reaccionar a eventos.
// ============================================================================
'use client'

import { useState, useTransition } from 'react'
import { createRecipe, updateRecipe } from '@/app/actions'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  IngredientCategory,
  calcBakerPercentages,
  getTotalDoughGrams,
  getTotalFlourGrams,
} from '@/lib/baker'
import PrefermentSection, {
  PrefermentState,
  defaultPrefermentState,
} from '@/components/PrefermentSection'
import RichTextEditor from '@/components/RichTextEditor'

// ─── TIPOS DEL ESTADO LOCAL ───────────────────────────────────────────────────
type IngredientRow = {
  key: string             // ID temporal solo para React (no va a la DB)
  name: string
  grams: string
  pctInput: string        // % panadero editable; '' = no ingresado por %
  isFlour: boolean
  category: IngredientCategory
}

// Props que el padre le pasa a este componente
type RecipeFormProps = {
  mode: 'create' | 'edit'
  recipeId?: string
  initialName?: string
  initialDescription?: string
  initialNotes?: string
  initialCoverImage?: string | null
  initialSteps?: string | null
  initialIngredients?: {
    name: string
    grams: number
    isFlour: boolean
    category: string
  }[]
  initialPreferment?: {
    type: string
    flourPct: number
    hydration: number
    yeastPct: number
    flourIngredientName?: string | null
  } | null
}

// Contador para generar keys únicas temporales para React
let keyCounter = 0
const newKey = () => String(++keyCounter)

function defaultIngredient(): IngredientRow {
  return { key: newKey(), name: '', grams: '', pctInput: '', isFlour: false, category: 'OTHER' }
}

// ─── COMPONENTE PRINCIPAL ─────────────────────────────────────────────────────
export default function RecipeForm({
  mode,
  recipeId,
  initialName = '',
  initialDescription = '',
  initialNotes = '',
  initialCoverImage = null,
  initialSteps = null,
  initialIngredients = [],
  initialPreferment = null,
}: RecipeFormProps) {
  const [name, setName] = useState(initialName)
  const [description, setDescription] = useState(initialDescription)
  const [notes, setNotes] = useState(initialNotes)
  const [coverImageUrl, setCoverImageUrl] = useState(initialCoverImage ?? '')
  const [coverUploading, setCoverUploading] = useState(false)
  const [steps, setSteps] = useState(initialSteps ?? '')

  const [ingredients, setIngredients] = useState<IngredientRow[]>(
    initialIngredients.length > 0
      ? initialIngredients.map((i) => ({
          key: newKey(),
          name: i.name,
          grams: String(i.grams),
          pctInput: '',   // computed lazily from grams on first render
          isFlour: i.isFlour,
          category: (i.category as IngredientCategory) || 'OTHER',
        }))
      : [defaultIngredient()]
  )

  // Estado del prefermento — inicializado desde la DB si existe
  const [preferment, setPreferment] = useState<PrefermentState>(
    initialPreferment
      ? {
          enabled: true,
          type: initialPreferment.type as PrefermentState['type'],
          flourPct: String(initialPreferment.flourPct),
          hydration: String(initialPreferment.hydration),
          yeastPct: String(initialPreferment.yeastPct),
          flourIngredientName: initialPreferment.flourIngredientName ?? null,
        }
      : defaultPrefermentState()
  )

  const [error, setError] = useState('')

  // useTransition permite ejecutar una acción asíncrona sin bloquear la UI.
  // isPending es true mientras la Server Action está corriendo.
  const [isPending, startTransition] = useTransition()

  // Convertimos los grams de string a number para los cálculos
  const parsedIngredients = ingredients.map((i) => ({
    ...i,
    grams: parseFloat(i.grams) || 0,
  }))

  // Cálculos en vivo — se recalculan en cada re-render (cada vez que el
  // usuario escribe algo). Como son operaciones matemáticas simples, no
  // hay problema de performance.
  const withPercentages = calcBakerPercentages(parsedIngredients)
  const totalFlour = getTotalFlourGrams(parsedIngredients)
  const totalDough = getTotalDoughGrams(parsedIngredients)

  function updateIngredient(key: string, field: keyof IngredientRow, value: string | boolean) {
    setIngredients((prev) => {
      const currentTotalFlour = prev
        .filter((i) => i.isFlour)
        .reduce((s, i) => s + (parseFloat(i.grams) || 0), 0)

      return prev.map((ing) => {
        if (ing.key !== key) return ing
        const updated = { ...ing, [field]: value }

        if (field === 'grams' && !updated.isFlour && currentTotalFlour > 0) {
          // Grams changed → recompute pctInput from new grams
          const g = parseFloat(value as string) || 0
          updated.pctInput = g > 0 ? String(Math.round((g / currentTotalFlour) * 1000) / 10) : ''
        }
        if (field === 'isFlour') {
          // Switching flour/non-flour → clear pctInput to avoid stale values
          updated.pctInput = ''
        }
        return updated
      })
    })
  }

  function updateIngredientPct(key: string, pctStr: string) {
    setIngredients((prev) => {
      const currentTotalFlour = prev
        .filter((i) => i.isFlour)
        .reduce((s, i) => s + (parseFloat(i.grams) || 0), 0)

      return prev.map((ing) => {
        if (ing.key !== key || ing.isFlour) return ing
        const pct = parseFloat(pctStr)
        const newGrams =
          !isNaN(pct) && pct >= 0 && currentTotalFlour > 0
            ? String(Math.round((pct / 100) * currentTotalFlour * 10) / 10)
            : ing.grams
        return { ...ing, pctInput: pctStr, grams: newGrams }
      })
    })
  }

  async function handleCoverPhotoChange(file: File) {
    setCoverUploading(true)
    try {
      const fd = new FormData()
      fd.append('image', file)
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      if (!res.ok) return
      const { url } = (await res.json()) as { url: string }
      setCoverImageUrl(url)
    } finally {
      setCoverUploading(false)
    }
  }

  function addIngredient() {
    setIngredients((prev) => [...prev, defaultIngredient()])
  }

  function removeIngredient(key: string) {
    setIngredients((prev) => prev.filter((i) => i.key !== key))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()   // Previene el comportamiento default del form (recarga de página)
    setError('')

    // Validación manual — en apps más grandes usaríamos una librería como Zod
    if (!name.trim()) {
      setError('El nombre de la receta es obligatorio.')
      return
    }
    const validIngredients = parsedIngredients.filter((i) => i.name.trim() && i.grams > 0)
    if (validIngredients.length === 0) {
      setError('Completá el nombre y los gramos de al menos un ingrediente.')
      return
    }

    const data = {
      name,
      description,
      notes,
      coverImage: coverImageUrl || null,
      steps: steps || null,
      ingredients: validIngredients.map((i, idx) => ({
        name: i.name,
        grams: i.grams,
        isFlour: i.isFlour,
        category: i.category,
        sortOrder: idx,
      })),
      preferment:
        preferment.enabled &&
        parseFloat(preferment.flourPct) > 0
          ? {
              type: preferment.type,
              flourPct: parseFloat(preferment.flourPct),
              hydration: parseFloat(preferment.hydration) || 100,
              yeastPct: parseFloat(preferment.yeastPct) || 0,
              flourIngredientName: preferment.flourIngredientName ?? null,
            }
          : undefined,
    }

    startTransition(async () => {
      try {
        if (mode === 'create') {
          await createRecipe(data)
        } else if (recipeId) {
          await updateRecipe(recipeId, data)
        }
      } catch (err: unknown) {
        // redirect() lanza una excepción especial — no es un error real
        if (err instanceof Error && err.message !== 'NEXT_REDIRECT') {
          setError('Ocurrió un error al guardar. Intentá de nuevo.')
        }
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* ── Información general ─────────────────────────────────────── */}
      <div className="bg-white rounded-lg border border-stone-200 p-5 space-y-4">
        <h2 className="font-semibold text-stone-700">Información general</h2>
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">
            Nombre <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej: Pan de campo, Brioche, Ciabatta..."
            className="w-full border border-stone-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">Descripción</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descripción corta (opcional)"
            className="w-full border border-stone-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">Notas</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Proceso, tiempos de fermentación, temperatura, observaciones..."
            className="w-full border border-stone-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
          />
        </div>

        {/* ── Foto de portada ─────────────────────────────────────────── */}
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">Foto de portada</label>
          {coverImageUrl ? (
            <div className="relative rounded-lg overflow-hidden">
              <img src={coverImageUrl} alt="Portada" className="w-full h-48 object-cover" />
              <button
                type="button"
                onClick={() => setCoverImageUrl('')}
                className="absolute top-2 right-2 bg-white/80 hover:bg-white rounded-full w-7 h-7 flex items-center justify-center text-stone-600 text-lg leading-none"
                title="Quitar foto"
              >
                ×
              </button>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-stone-300 rounded-lg cursor-pointer hover:border-amber-400 transition-colors">
              <span className="text-sm text-stone-400">
                {coverUploading ? 'Subiendo...' : 'Clic para seleccionar foto de portada'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={coverUploading}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleCoverPhotoChange(f)
                }}
              />
            </label>
          )}
        </div>
      </div>

      {/* ── Ingredientes ────────────────────────────────────────────── */}
      <div className="bg-white rounded-lg border border-stone-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-stone-700">Ingredientes</h2>
          <div className="text-xs text-stone-400 space-x-3">
            {totalFlour > 0 && <span>Harina base: {totalFlour}g</span>}
            {totalDough > 0 && <span>Total masa: {totalDough}g</span>}
          </div>
        </div>

        {/* Header de la tabla */}
        <div className="hidden sm:grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 text-xs font-medium text-stone-500 mb-2 px-1">
          <span>Ingrediente</span>
          <span>Gramos</span>
          <span>Categoría</span>
          <span>% Panadero <span className="font-normal text-stone-400">(editable)</span></span>
          <span />
        </div>

        <div className="space-y-2">
          {ingredients.map((ing, idx) => {
            const parsed = parsedIngredients[idx]
            const pct = withPercentages[idx]?.bakerPercentage

            return (
              <div key={ing.key} className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 items-center">
                <input
                  type="text"
                  value={ing.name}
                  onChange={(e) => updateIngredient(ing.key, 'name', e.target.value)}
                  placeholder="Nombre"
                  className="border border-stone-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={ing.grams}
                    onChange={(e) => updateIngredient(ing.key, 'grams', e.target.value)}
                    placeholder="0"
                    min="0"
                    step="any"
                    className="w-full border border-stone-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  {/* Checkbox "H" = es harina base para el % panadero */}
                  <label className="flex items-center gap-1 cursor-pointer" title="Marcar como harina base (100%)">
                    <input
                      type="checkbox"
                      checked={ing.isFlour}
                      onChange={(e) => updateIngredient(ing.key, 'isFlour', e.target.checked)}
                      className="accent-amber-700"
                    />
                    <span className="text-xs text-stone-500 whitespace-nowrap">H</span>
                  </label>
                </div>
                <select
                  value={ing.category}
                  onChange={(e) => updateIngredient(ing.key, 'category', e.target.value)}
                  className="border border-stone-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
                {/* % panadero — editable para no-harinas, calculado para harinas */}
                <div className="text-sm font-mono">
                  {ing.isFlour ? (
                    <span className={`text-center block ${pct !== null && parsed.grams > 0 ? 'text-amber-700 font-semibold' : 'text-stone-300'}`}>
                      {pct !== null && parsed.grams > 0 ? `${pct}%` : '—'}
                    </span>
                  ) : (
                    <div className="flex items-center gap-0.5">
                      <input
                        type="number"
                        value={ing.pctInput}
                        onChange={(e) => updateIngredientPct(ing.key, e.target.value)}
                        placeholder={pct !== null && parsed.grams > 0 ? String(pct) : '—'}
                        min="0"
                        step="0.1"
                        disabled={totalFlour <= 0}
                        className="w-full border border-stone-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:bg-stone-50 disabled:text-stone-300"
                        title={totalFlour <= 0 ? 'Ingresá primero la harina base (H)' : ''}
                      />
                      <span className="text-stone-400 text-xs">%</span>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeIngredient(ing.key)}
                  className="text-stone-300 hover:text-red-400 transition-colors text-lg leading-none"
                  title="Eliminar ingrediente"
                >
                  ×
                </button>
              </div>
            )
          })}
        </div>

        <p className="mt-3 text-xs text-stone-400">
          <span className="font-medium text-stone-500">H</span> = marcar como harina base para el cálculo del % panadero
        </p>

        <button
          type="button"
          onClick={addIngredient}
          className="mt-4 text-sm text-amber-700 hover:text-amber-900 font-medium"
        >
          + Agregar ingrediente
        </button>
      </div>

      {/* ── Preview % Panadero ───────────────────────────────────────── */}
      {withPercentages.some((i) => i.bakerPercentage !== null) && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <h3 className="text-sm font-medium text-amber-800 mb-2">Vista previa — % Panadero</h3>
          <div className="grid grid-cols-2 gap-x-8 gap-y-1">
            {withPercentages
              .filter((i) => i.name.trim() && i.grams > 0 && i.bakerPercentage !== null)
              .map((i, idx) => (
                <div key={idx} className="flex justify-between text-sm">
                  <span className={i.isFlour ? 'font-medium text-amber-900' : 'text-stone-700'}>
                    {i.name || '(sin nombre)'}
                  </span>
                  <span className="font-mono text-stone-600">{i.bakerPercentage}%</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ── Prefermento ─────────────────────────────────────────────── */}
      {/* Pasamos el estado del prefermento y los ingredientes para el preview */}
      <PrefermentSection
        state={preferment}
        onChange={setPreferment}
        ingredients={parsedIngredients}
      />

      {/* ── Proceso (editor de texto rico) ──────────────────────────── */}
      <div className="bg-white rounded-lg border border-stone-200 p-5 space-y-3">
        <h2 className="font-semibold text-stone-700">Proceso</h2>
        <RichTextEditor
          content={steps}
          onChange={setSteps}
          placeholder="Describí el proceso: amasado, fermentación, formado, horneado..."
        />
      </div>

      {error && (
        <p className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="bg-amber-700 text-white px-6 py-2 rounded-md hover:bg-amber-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
        >
          {isPending ? 'Guardando...' : mode === 'create' ? 'Crear receta' : 'Guardar cambios'}
        </button>
        <a
          href={mode === 'edit' && recipeId ? `/recipes/${recipeId}` : '/'}
          className="px-6 py-2 rounded-md border border-stone-300 text-stone-600 hover:bg-stone-100 transition-colors"
        >
          Cancelar
        </a>
      </div>
    </form>
  )
}
