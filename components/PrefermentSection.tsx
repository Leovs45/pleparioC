// ============================================================================
// components/PrefermentSection.tsx — Formulario del prefermento
// ============================================================================
//
// Este es un Client Component ('use client') porque necesita interactividad:
// el usuario cambia inputs y queremos actualizar la UI inmediatamente sin
// ir al servidor. Los Server Components no pueden usar useState ni manejar
// eventos del usuario.
//
// Este componente vive DENTRO de RecipeForm.tsx. RecipeForm le pasa el estado
// actual del prefermento y una función para actualizarlo (patrón "lift state up").
// ============================================================================
'use client'

import {
  PREFERMENT_TYPES,
  PREFERMENT_LABELS,
  PREFERMENT_DEFAULTS,
  PrefermentType,
  calcPrefermentSplit,
  getTotalFlourGrams,
} from '@/lib/baker'

// El estado del prefermento que este componente maneja
export type PrefermentState = {
  enabled: boolean
  type: PrefermentType
  flourPct: string   // string porque los inputs HTML trabajan con strings
  hydration: string
  yeastPct: string
  flourIngredientName: string | null  // null = usar total de harinas
}

export const defaultPrefermentState = (): PrefermentState => ({
  enabled: false,
  type: 'POOLISH',
  flourPct: '30',
  hydration: '100',
  yeastPct: '0.1',
  flourIngredientName: null,
})

type Props = {
  state: PrefermentState
  onChange: (state: PrefermentState) => void
  // Ingredientes actuales de la receta, para calcular el preview en vivo
  ingredients: Array<{ name: string; grams: number; isFlour: boolean; category: string }>
}

export default function PrefermentSection({ state, onChange, ingredients }: Props) {
  // Cuando cambia el tipo, cargamos los valores por defecto de ese tipo
  function handleTypeChange(type: PrefermentType) {
    const defaults = PREFERMENT_DEFAULTS[type]
    onChange({
      ...state,
      type,
      flourPct: String(defaults.flourPct),
      hydration: String(defaults.hydration),
      yeastPct: String(defaults.yeastPct),
    })
  }

  const totalFlour = getTotalFlourGrams(ingredients)
  const flourPct = parseFloat(state.flourPct) || 0
  const hydration = parseFloat(state.hydration) || 0
  const yeastPct = parseFloat(state.yeastPct) || 0

  // Lista de harinas de la receta para el selector
  const flourIngredients = ingredients.filter((i) => i.isFlour && i.name.trim())
  const hasMultipleFlours = flourIngredients.length > 1

  // La harina efectiva para el cálculo del preview
  const selectedFlour = state.flourIngredientName
    ? flourIngredients.find((f) => f.name === state.flourIngredientName) ?? null
    : null
  const effectiveFlourGrams = selectedFlour ? selectedFlour.grams : totalFlour

  // Calculamos el preview solo si hay harina en la receta
  const split =
    totalFlour > 0 && flourPct > 0
      ? calcPrefermentSplit(ingredients, {
          type: state.type,
          flourPct,
          hydration,
          yeastPct,
          flourIngredientName: state.flourIngredientName,
        })
      : null

  const isTangzhong = state.type === 'TANGZHONG'
  const isLevain = state.type === 'LEVAIN'

  return (
    <div className="bg-white rounded-lg border border-stone-200 p-5">
      {/* Toggle para habilitar/deshabilitar el prefermento */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="font-semibold text-stone-700">Prefermento / Adición</h2>
          <p className="text-xs text-stone-400 mt-0.5">
            Poolish, Biga, Levain, Tangzhong — opcional
          </p>
        </div>
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <span className="text-sm text-stone-500">{state.enabled ? 'Activado' : 'Desactivado'}</span>
          {/* Toggle switch */}
          <div
            onClick={() => onChange({ ...state, enabled: !state.enabled })}
            className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${
              state.enabled ? 'bg-amber-600' : 'bg-stone-300'
            }`}
          >
            <div
              className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                state.enabled ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </div>
        </label>
      </div>

      {/* El contenido se muestra solo cuando está activado */}
      {state.enabled && (
        <div className="space-y-4">
          {/* Selector de tipo */}
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Tipo</label>
            <div className="flex gap-2 flex-wrap">
              {PREFERMENT_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTypeChange(t)}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium border transition-colors ${
                    state.type === t
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'bg-white text-stone-600 border-stone-300 hover:border-amber-400'
                  }`}
                >
                  {PREFERMENT_LABELS[t]}
                </button>
              ))}
            </div>
          </div>

          {/* Selector de harina — solo aparece si hay 2+ harinas en la receta */}
          {hasMultipleFlours && (
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Harina que va al prefermento
              </label>
              <select
                value={state.flourIngredientName ?? ''}
                onChange={(e) =>
                  onChange({ ...state, flourIngredientName: e.target.value || null })
                }
                className="border border-stone-300 rounded px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <option value="">Harina total (todas juntas)</option>
                {flourIngredients.map((f) => (
                  <option key={f.name} value={f.name}>
                    {f.name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-stone-400 mt-1">
                {state.flourIngredientName
                  ? `El % se calcula sobre ${state.flourIngredientName}. Las demás harinas van íntegras a la masa final.`
                  : 'El % se calcula sobre la suma de todas las harinas.'}
              </p>
            </div>
          )}

          {/* Parámetros numéricos */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                % Harina al prefermento
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={state.flourPct}
                  onChange={(e) => onChange({ ...state, flourPct: e.target.value })}
                  min="1"
                  max="100"
                  step="1"
                  className="w-full border border-stone-300 rounded px-2 py-1.5 text-sm pr-7 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 text-xs">%</span>
              </div>
              <p className="text-xs text-stone-400 mt-1">
                {effectiveFlourGrams > 0 && flourPct > 0
                  ? `= ${Math.round(effectiveFlourGrams * flourPct / 100 * 10) / 10}g de ${state.flourIngredientName ?? 'harina'}`
                  : state.flourIngredientName ? `de ${state.flourIngredientName}` : 'de la harina total'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Hidratación del {isTangzhong ? 'roux' : 'prefermento'}
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={state.hydration}
                  onChange={(e) => onChange({ ...state, hydration: e.target.value })}
                  min="1"
                  step="1"
                  className="w-full border border-stone-300 rounded px-2 py-1.5 text-sm pr-7 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 text-xs">%</span>
              </div>
              <p className="text-xs text-stone-400 mt-1">
                {isTangzhong ? 'Típico: 500% (agua = 5× harina)' : 'agua / harina × 100'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                {isLevain ? 'Levadura (0 = sin levadura comercial)' : isTangzhong ? 'Levadura (no aplica)' : '% Levadura en el prefermento'}
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={state.yeastPct}
                  onChange={(e) => onChange({ ...state, yeastPct: e.target.value })}
                  min="0"
                  step="0.01"
                  disabled={isTangzhong}
                  className="w-full border border-stone-300 rounded px-2 py-1.5 text-sm pr-7 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:bg-stone-50 disabled:text-stone-400"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 text-xs">%</span>
              </div>
              <p className="text-xs text-stone-400 mt-1">
                {isTangzhong
                  ? 'Tangzhong no lleva levadura'
                  : isLevain
                  ? 'Usás starter, no levadura comercial'
                  : 'sobre la harina del prefermento'}
              </p>
            </div>
          </div>

          {/* Preview en vivo del split */}
          {split && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mt-2">
              <h3 className="text-sm font-semibold text-amber-800 mb-3">
                Vista previa — {PREFERMENT_LABELS[state.type]}
              </h3>
              <div className="grid grid-cols-3 gap-4 text-sm">
                {/* Columna prefermento */}
                <div>
                  <p className="text-xs font-semibold text-amber-700 mb-2 uppercase tracking-wide">
                    {PREFERMENT_LABELS[state.type]}
                  </p>
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-stone-600 truncate mr-1">{split.preferment.flourName}</span>
                      <span className="font-mono text-amber-800 font-medium shrink-0">{split.preferment.flour}g</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-600">{isTangzhong ? 'Agua (roux)' : 'Agua'}</span>
                      <span className="font-mono text-amber-800 font-medium">{split.preferment.water}g</span>
                    </div>
                    {split.preferment.yeast > 0 && (
                      <div className="flex justify-between">
                        <span className="text-stone-600">Levadura</span>
                        <span className="font-mono text-amber-800 font-medium">{split.preferment.yeast}g</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Separador */}
                <div className="flex items-center justify-center">
                  <div className="text-2xl text-amber-400">+</div>
                </div>

                {/* Columna masa final */}
                <div>
                  <p className="text-xs font-semibold text-stone-500 mb-2 uppercase tracking-wide">
                    Masa final
                  </p>
                  <div className="space-y-1">
                    {split.mainDough.flours.map((f, i) => (
                      <div key={i} className="flex justify-between">
                        <span className="text-stone-600 truncate mr-1">{f.name}</span>
                        <span className="font-mono text-stone-700 shrink-0">{f.grams}g</span>
                      </div>
                    ))}
                    {split.mainDough.water > 0 && (
                      <div className="flex justify-between">
                        <span className="text-stone-600">Agua</span>
                        <span className="font-mono text-stone-700">{split.mainDough.water}g</span>
                      </div>
                    )}
                    {split.mainDough.yeast > 0 && (
                      <div className="flex justify-between">
                        <span className="text-stone-600">Levadura</span>
                        <span className="font-mono text-stone-700">{split.mainDough.yeast}g</span>
                      </div>
                    )}
                    {split.mainDough.otherIngredients.map((ing, i) => (
                      <div key={i} className="flex justify-between">
                        <span className="text-stone-600 truncate mr-2">{ing.name}</span>
                        <span className="font-mono text-stone-700 shrink-0">{ing.grams}g</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {isTangzhong && (
                <p className="text-xs text-amber-700 mt-3 border-t border-amber-200 pt-2">
                  Cocinar harina + agua del tangzhong a 65°C, revolviendo, hasta que espese.
                  Dejar enfriar antes de incorporar a la masa.
                </p>
              )}
            </div>
          )}

          {totalFlour === 0 && (
            <p className="text-xs text-stone-400 italic">
              Agregá ingredientes marcados como harina (checkbox H) para ver el preview.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
