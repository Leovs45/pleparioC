'use client'

import { useState, useTransition } from 'react'
import { saveRecipeTrial } from '@/app/actions'
import {
  CATEGORY_LABELS, IngredientCategory,
  calcBakerPercentages, getTotalFlourGrams, getTotalDoughGrams,
  calcScaleFactorByTotalWeight, calcScaleFactorByFlourWeight,
  calcPrefermentSplit, PrefermentConfig, PrefermentType,
  PREFERMENT_LABELS, PREFERMENT_DEFAULTS, PREFERMENT_TYPES,
} from '@/lib/baker'

type Ingredient = {
  name: string
  grams: number
  isFlour: boolean
  category: string
  sortOrder: number
}

type SavedPreferment = {
  type: string
  flourPct: number
  hydration: number
  yeastPct: number
  flourIngredientName: string | null
}

type Props = {
  recipeId: string
  isAdmin: boolean
  ingredients: Ingredient[]
  savedPreferment: SavedPreferment | null
}

type Row = {
  name: string
  grams: number
  isFlour: boolean
  category: string
  sortOrder: number
  pctInput: string
}

function round1(n: number) {
  return Math.round(n * 10) / 10
}

function toRows(ingredients: Ingredient[], totalFlour: number): Row[] {
  return ingredients.map((ing) => ({
    ...ing,
    pctInput:
      totalFlour > 0 ? String(Math.round((ing.grams / totalFlour) * 1000) / 10) : '0',
  }))
}

export default function RecipeScratchpad({ recipeId, isAdmin, ingredients, savedPreferment }: Props) {
  const origTotalFlour = getTotalFlourGrams(ingredients)
  const origTotalDough = getTotalDoughGrams(ingredients)
  const origWater = ingredients.filter((i) => i.category === 'WATER').reduce((s, i) => s + i.grams, 0)
  const origHydration = origTotalFlour > 0 ? Math.round((origWater / origTotalFlour) * 100) : null

  const [rows, setRows] = useState<Row[]>(() => toRows(ingredients, origTotalFlour))

  // Preferment state
  const [prefEnabled, setPrefEnabled] = useState(savedPreferment !== null)
  const [prefType, setPrefType] = useState<PrefermentType>(
    (savedPreferment?.type as PrefermentType) ?? 'POOLISH'
  )
  const [prefFlourPct, setPrefFlourPct] = useState(
    String(savedPreferment?.flourPct ?? PREFERMENT_DEFAULTS.POOLISH.flourPct)
  )
  const [prefHydration, setPrefHydration] = useState(
    String(savedPreferment?.hydration ?? PREFERMENT_DEFAULTS.POOLISH.hydration)
  )
  const [prefYeastPct, setPrefYeastPct] = useState(
    String(savedPreferment?.yeastPct ?? PREFERMENT_DEFAULTS.POOLISH.yeastPct)
  )
  const [prefFlourName, setPrefFlourName] = useState<string | null>(
    savedPreferment?.flourIngredientName ?? null
  )

  // Scale state
  const [targetGrams, setTargetGrams] = useState('')
  const [scaleBy, setScaleBy] = useState<'total' | 'flour'>('total')

  // Trial save state
  const [showModal, setShowModal] = useState(false)
  const [trialNote, setTrialNote] = useState('')
  const [isPending, startTransition] = useTransition()
  const [lastSaved, setLastSaved] = useState<string | null>(null)

  // ── Derived values ────────────────────────────────────────────────────────

  const totalFlour = getTotalFlourGrams(rows)
  const totalDough = getTotalDoughGrams(rows)
  const totalWater = rows.filter((r) => r.category === 'WATER').reduce((s, r) => s + r.grams, 0)
  const hydration = totalFlour > 0 ? Math.round((totalWater / totalFlour) * 100) : null

  const target = parseFloat(targetGrams)
  const scaleFactor =
    target > 0
      ? scaleBy === 'total'
        ? calcScaleFactorByTotalWeight(rows, target)
        : calcScaleFactorByFlourWeight(rows, target)
      : 1
  const isScaled = target > 0 && scaleFactor !== 1

  const scaledRows = rows.map((r) => ({ ...r, scaledGrams: round1(r.grams * scaleFactor) }))
  const withPct = calcBakerPercentages(scaledRows.map((r) => ({ grams: r.scaledGrams, isFlour: r.isFlour })))

  const isModified = rows.some((r, i) => r.grams !== (ingredients[i]?.grams ?? r.grams))

  const flourIngredients = rows.filter((r) => r.isFlour)

  const prefConfig: PrefermentConfig = {
    type: prefType,
    flourPct: parseFloat(prefFlourPct) || 0,
    hydration: parseFloat(prefHydration) || 0,
    yeastPct: parseFloat(prefYeastPct) || 0,
    flourIngredientName: prefFlourName,
  }

  const split = prefEnabled
    ? calcPrefermentSplit(
        scaledRows.map((r) => ({
          name: r.name,
          grams: r.scaledGrams,
          isFlour: r.isFlour,
          category: r.category,
        })),
        prefConfig
      )
    : null

  // ── Handlers ─────────────────────────────────────────────────────────────

  function handlePctChange(idx: number, val: string) {
    const parsed = parseFloat(val)
    const newGrams =
      !isNaN(parsed) && parsed >= 0 && totalFlour > 0
        ? round1((parsed / 100) * totalFlour)
        : rows[idx].grams
    setRows((prev) => {
      const updated = [...prev]
      updated[idx] = { ...updated[idx], pctInput: val, grams: newGrams }
      return updated
    })
  }

  function handleReset() {
    setRows(toRows(ingredients, origTotalFlour))
    setPrefEnabled(savedPreferment !== null)
    setPrefType((savedPreferment?.type as PrefermentType) ?? 'POOLISH')
    setPrefFlourPct(String(savedPreferment?.flourPct ?? PREFERMENT_DEFAULTS.POOLISH.flourPct))
    setPrefHydration(String(savedPreferment?.hydration ?? PREFERMENT_DEFAULTS.POOLISH.hydration))
    setPrefYeastPct(String(savedPreferment?.yeastPct ?? PREFERMENT_DEFAULTS.POOLISH.yeastPct))
    setPrefFlourName(savedPreferment?.flourIngredientName ?? null)
    setTargetGrams('')
  }

  function handlePrefTypeChange(t: PrefermentType) {
    setPrefType(t)
    const d = PREFERMENT_DEFAULTS[t]
    setPrefFlourPct(String(d.flourPct))
    setPrefHydration(String(d.hydration))
    setPrefYeastPct(String(d.yeastPct))
  }

  function handleSaveTrial() {
    startTransition(async () => {
      await saveRecipeTrial(recipeId, {
        note: trialNote.trim() || null,
        ingredients: rows.map((r) => ({
          name: r.name,
          grams: r.grams,
          isFlour: r.isFlour,
          category: r.category,
          sortOrder: r.sortOrder,
        })),
      })
      setShowModal(false)
      setTrialNote('')
      setLastSaved(new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }))
    })
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">
      {/* Stats bar — updates live */}
      <div className="flex flex-wrap gap-6 text-sm text-stone-500 bg-stone-50 rounded-lg px-5 py-3 border border-stone-200">
        <div>
          <span className="text-xs text-stone-400 block">Harina base</span>
          <span className={`font-semibold ${totalFlour !== origTotalFlour ? 'text-amber-700' : 'text-stone-700'}`}>
            {totalFlour}g
          </span>
        </div>
        <div>
          <span className="text-xs text-stone-400 block">Masa total</span>
          <span className={`font-semibold ${totalDough !== origTotalDough ? 'text-amber-700' : 'text-stone-700'}`}>
            {totalDough}g
          </span>
        </div>
        {hydration !== null && hydration > 0 && (
          <div>
            <span className="text-xs text-stone-400 block">Hidratación</span>
            <span className={`font-semibold ${hydration !== origHydration ? 'text-amber-700' : 'text-stone-700'}`}>
              {hydration}%
            </span>
          </div>
        )}
        <div>
          <span className="text-xs text-stone-400 block">Ingredientes</span>
          <span className="font-semibold text-stone-700">{ingredients.length}</span>
        </div>
        {isModified && (
          <div className="ml-auto flex items-center gap-3 self-center">
            <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-2 py-0.5">
              Modificado
            </span>
            {lastSaved && (
              <span className="text-xs text-green-600">Prueba guardada {lastSaved}</span>
            )}
          </div>
        )}
      </div>

      {/* Ingredient table */}
      <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
        {/* Controls: scaling + actions */}
        <div className="bg-stone-50 px-5 py-3 border-b border-stone-200">
          <div className="flex flex-wrap gap-3 items-end justify-between">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="block text-xs text-stone-500 mb-1">Peso objetivo (g)</label>
                <input
                  type="number"
                  value={targetGrams}
                  onChange={(e) => setTargetGrams(e.target.value)}
                  placeholder={scaleBy === 'total' ? String(totalDough) : String(totalFlour)}
                  min="1"
                  className="border border-stone-300 rounded px-3 py-1.5 text-sm w-28 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">Escalar por</label>
                <select
                  value={scaleBy}
                  onChange={(e) => setScaleBy(e.target.value as 'total' | 'flour')}
                  className="border border-stone-300 rounded px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <option value="total">Peso total ({totalDough}g)</option>
                  <option value="flour">Harina ({totalFlour}g)</option>
                </select>
              </div>
              {isScaled && (
                <span className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-1.5">
                  ×{scaleFactor.toFixed(3)}
                </span>
              )}
              {targetGrams && (
                <button
                  type="button"
                  onClick={() => setTargetGrams('')}
                  className="text-stone-400 hover:text-stone-600 text-sm"
                >
                  Limpiar
                </button>
              )}
            </div>
            <div className="flex gap-2">
              {isModified && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-sm border border-stone-200 text-stone-500 hover:text-stone-700 hover:border-stone-300 rounded px-3 py-1.5 transition-colors"
                >
                  Resetear
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowModal(true)}
                  className="px-3 py-1.5 rounded-md bg-amber-600 text-white text-sm hover:bg-amber-700 transition-colors font-medium"
                >
                  Guardar prueba
                </button>
              )}
            </div>
          </div>
        </div>

        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-stone-500 border-b border-stone-100">
              <th className="text-left px-5 py-2 font-medium">Ingrediente</th>
              <th className="text-left px-3 py-2 font-medium hidden sm:table-cell">Cat.</th>
              <th className="text-right px-5 py-2 font-medium">{isScaled ? 'Original' : 'Gramos'}</th>
              {isScaled && (
                <th className="text-right px-5 py-2 font-medium text-amber-700">Escalado</th>
              )}
              <th className="text-right px-5 py-2 font-medium">% Panadero</th>
            </tr>
          </thead>
          <tbody>
            {scaledRows.map((row, idx) => {
              const pct = withPct[idx]?.bakerPercentage
              const origGrams = ingredients[idx]?.grams
              const changed = row.grams !== origGrams
              return (
                <tr
                  key={idx}
                  className={`border-b border-stone-50 ${row.isFlour ? 'bg-amber-50/40' : ''}`}
                >
                  <td className="px-5 py-2.5">
                    <span
                      className={
                        row.isFlour ? 'font-medium text-amber-900' : 'text-stone-700'
                      }
                    >
                      {row.name}
                    </span>
                    {changed && !row.isFlour && origGrams !== undefined && (
                      <span className="text-xs text-stone-400 ml-2">era {origGrams}g</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-stone-400 text-xs hidden sm:table-cell">
                    {CATEGORY_LABELS[row.category as IngredientCategory] ?? row.category}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono text-stone-600">
                    {row.grams}g
                  </td>
                  {isScaled && (
                    <td className="px-5 py-2.5 text-right font-mono font-semibold text-amber-700">
                      {row.scaledGrams}g
                    </td>
                  )}
                  <td className="px-5 py-2.5 text-right">
                    {row.isFlour ? (
                      <span className="font-mono font-semibold text-amber-700">
                        {pct !== null ? `${pct}%` : '—'}
                      </span>
                    ) : totalFlour > 0 ? (
                      <div className="flex items-center justify-end gap-0.5">
                        <input
                          type="number"
                          value={row.pctInput}
                          onChange={(e) => handlePctChange(idx, e.target.value)}
                          onBlur={(e) => {
                            const parsed = parseFloat(e.target.value)
                            if (!isNaN(parsed))
                              handlePctChange(idx, String(round1(parsed)))
                          }}
                          min="0"
                          step="0.1"
                          className={`w-16 text-right font-mono border-b focus:outline-none bg-transparent transition-colors ${
                            changed
                              ? 'text-amber-700 border-amber-300 focus:border-amber-500'
                              : 'text-stone-600 border-stone-200 hover:border-stone-300 focus:border-amber-400'
                          }`}
                        />
                        <span className="text-stone-400 text-xs">%</span>
                      </div>
                    ) : (
                      <span className="text-stone-300 font-mono">—</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="text-xs font-semibold text-stone-600 border-t border-stone-200 bg-stone-50">
              <td className="px-5 py-2" colSpan={2}>
                Total
              </td>
              <td className="px-5 py-2 text-right font-mono">{totalDough}g</td>
              {isScaled && (
                <td className="px-5 py-2 text-right font-mono text-amber-700">
                  {round1(scaledRows.reduce((s, r) => s + r.scaledGrams, 0))}g
                </td>
              )}
              <td className="px-5 py-2" />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Preferment section */}
      <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setPrefEnabled((v) => !v)}
          className="w-full px-5 py-3 flex items-center justify-between hover:bg-stone-50 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            {/* Toggle pill */}
            <div
              className={`w-9 h-5 rounded-full transition-colors relative flex-shrink-0 ${
                prefEnabled ? 'bg-amber-500' : 'bg-stone-200'
              }`}
            >
              <div
                className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${
                  prefEnabled ? 'left-4' : 'left-0.5'
                }`}
              />
            </div>
            <span className="font-semibold text-stone-700">Asistente de prefermento</span>
          </div>
          {savedPreferment && (
            <span className="text-xs text-stone-400">
              {PREFERMENT_LABELS[savedPreferment.type as PrefermentType] ?? savedPreferment.type} guardado
            </span>
          )}
        </button>

        {prefEnabled && (
          <div className="border-t border-stone-200">
            {/* Config params */}
            <div className="px-5 py-4 bg-amber-50/40 border-b border-amber-100 flex flex-wrap gap-4 items-end">
              <div>
                <label className="block text-xs text-stone-500 mb-1">Tipo</label>
                <select
                  value={prefType}
                  onChange={(e) => handlePrefTypeChange(e.target.value as PrefermentType)}
                  className="border border-stone-300 rounded px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  {PREFERMENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {PREFERMENT_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">% harina al pref.</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={prefFlourPct}
                    onChange={(e) => setPrefFlourPct(e.target.value)}
                    min="1"
                    max="100"
                    step="1"
                    className="border border-stone-300 rounded px-2 py-1.5 text-sm w-16 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  <span className="text-stone-400 text-sm">%</span>
                </div>
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">Hidratación pref.</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={prefHydration}
                    onChange={(e) => setPrefHydration(e.target.value)}
                    min="1"
                    step="5"
                    className="border border-stone-300 rounded px-2 py-1.5 text-sm w-16 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  <span className="text-stone-400 text-sm">%</span>
                </div>
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">% levadura</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={prefYeastPct}
                    onChange={(e) => setPrefYeastPct(e.target.value)}
                    min="0"
                    step="0.05"
                    className="border border-stone-300 rounded px-2 py-1.5 text-sm w-16 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  <span className="text-stone-400 text-sm">%</span>
                </div>
              </div>
              {flourIngredients.length > 1 && (
                <div>
                  <label className="block text-xs text-stone-500 mb-1">Harina del pref.</label>
                  <select
                    value={prefFlourName ?? ''}
                    onChange={(e) => setPrefFlourName(e.target.value || null)}
                    className="border border-stone-300 rounded px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                  >
                    <option value="">Total (todas)</option>
                    {flourIngredients.map((f) => (
                      <option key={f.name} value={f.name}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Split table */}
            {split && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-stone-500 border-b border-stone-100">
                    <th className="text-left px-5 py-2 font-medium">Ingrediente</th>
                    <th className="text-center px-5 py-2 font-medium text-amber-700 bg-amber-50/60">
                      {PREFERMENT_LABELS[prefType]}
                      <span className="block text-stone-400 font-normal">
                        {prefConfig.flourPct}% de {split.preferment.flourName}
                      </span>
                    </th>
                    <th className="text-center px-5 py-2 font-medium text-stone-600">
                      Masa final
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {split.mainDough.flours.map((f, i) => (
                    <tr key={i} className="border-b border-stone-50 bg-amber-50/30">
                      <td className="px-5 py-2.5 font-medium text-amber-900">{f.name}</td>
                      <td className="px-5 py-2.5 text-center font-mono text-amber-700 font-semibold">
                        {f.name === split.preferment.flourName ? `${split.preferment.flour}g` : '—'}
                      </td>
                      <td className="px-5 py-2.5 text-center font-mono text-stone-700">
                        {f.grams}g
                      </td>
                    </tr>
                  ))}
                  <tr className="border-b border-stone-50">
                    <td className="px-5 py-2.5 text-stone-700">
                      Agua{' '}
                      <span className="text-xs text-stone-400">
                        (hidrat. {prefConfig.hydration}%)
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-center font-mono text-amber-700 font-semibold">
                      {split.preferment.water}g
                    </td>
                    <td className="px-5 py-2.5 text-center font-mono text-stone-700">
                      {split.mainDough.water > 0 ? `${split.mainDough.water}g` : '—'}
                    </td>
                  </tr>
                  {(split.preferment.yeast > 0 || split.mainDough.yeast > 0) && (
                    <tr className="border-b border-stone-50">
                      <td className="px-5 py-2.5 text-stone-700">
                        Levadura{' '}
                        <span className="text-xs text-stone-400">({prefConfig.yeastPct}%)</span>
                      </td>
                      <td className="px-5 py-2.5 text-center font-mono text-amber-700 font-semibold">
                        {split.preferment.yeast > 0 ? `${split.preferment.yeast}g` : '—'}
                      </td>
                      <td className="px-5 py-2.5 text-center font-mono text-stone-700">
                        {split.mainDough.yeast > 0 ? `${split.mainDough.yeast}g` : '—'}
                      </td>
                    </tr>
                  )}
                  {split.mainDough.otherIngredients.map((ing, i) => (
                    <tr key={i} className="border-b border-stone-50">
                      <td className="px-5 py-2.5 text-stone-600">{ing.name}</td>
                      <td className="px-5 py-2.5 text-center text-stone-300">—</td>
                      <td className="px-5 py-2.5 text-center font-mono text-stone-700">
                        {ing.grams}g
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Trial save modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h3 className="font-semibold text-stone-800 text-lg mb-1">Guardar prueba</h3>
            <p className="text-sm text-stone-500 mb-4">
              Se guarda un snapshot de los valores actuales. La receta base no cambia.
            </p>
            <div className="mb-4">
              <label className="block text-sm text-stone-600 mb-1">Nota (opcional)</label>
              <textarea
                value={trialNote}
                onChange={(e) => setTrialNote(e.target.value)}
                rows={3}
                placeholder="Ej: Subí la hidratación a 70%, quedó más abierta la miga..."
                className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
                autoFocus
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowModal(false)
                  setTrialNote('')
                }}
                className="px-4 py-2 text-sm text-stone-600 hover:bg-stone-100 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveTrial}
                disabled={isPending}
                className="px-4 py-2 text-sm bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors disabled:opacity-50 font-medium"
              >
                {isPending ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
