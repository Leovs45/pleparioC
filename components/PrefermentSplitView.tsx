// ============================================================================
// components/PrefermentSplitView.tsx — Tabla "Asistente" estilo Excel
// ============================================================================
//
// Este componente replica la tabla "Asistente para porcionar harina y líquidos"
// de tu Excel. Muestra cómo dividir los ingredientes entre el prefermento
// y la masa final, con soporte para escalado.
//
// Es un Client Component porque el escalado requiere interactividad.
// ============================================================================
'use client'

import { useState } from 'react'
import {
  PREFERMENT_LABELS,
  PrefermentType,
  PrefermentConfig,
  calcBakerPercentages,
  calcScaleFactorByFlourWeight,
  calcScaleFactorByTotalWeight,
  calcScaledPrefermentSplit,
  getTotalDoughGrams,
  getTotalFlourGrams,
  CATEGORY_LABELS,
  IngredientCategory,
} from '@/lib/baker'

type Ingredient = {
  name: string
  grams: number
  isFlour: boolean
  category: string
}

type PrefermentData = {
  type: string
  flourPct: number
  hydration: number
  yeastPct: number
  flourIngredientName?: string | null
}

type Props = {
  ingredients: Ingredient[]
  preferment: PrefermentData
}

type ScaleBy = 'total' | 'flour'

export default function PrefermentSplitView({ ingredients, preferment }: Props) {
  const [targetGrams, setTargetGrams] = useState('')
  const [scaleBy, setScaleBy] = useState<ScaleBy>('total')

  const totalDough = getTotalDoughGrams(ingredients)
  const totalFlour = getTotalFlourGrams(ingredients)

  const target = parseFloat(targetGrams)
  const scaleFactor =
    target > 0
      ? scaleBy === 'total'
        ? calcScaleFactorByTotalWeight(ingredients, target)
        : calcScaleFactorByFlourWeight(ingredients, target)
      : 1

  const config: PrefermentConfig = {
    type: preferment.type as PrefermentType,
    flourPct: preferment.flourPct,
    hydration: preferment.hydration,
    yeastPct: preferment.yeastPct,
    flourIngredientName: preferment.flourIngredientName,
  }

  const split = calcScaledPrefermentSplit(ingredients, config, scaleFactor)
  const isScaled = target > 0 && scaleFactor !== 1
  const type = preferment.type as PrefermentType
  const label = PREFERMENT_LABELS[type] ?? preferment.type

  // Para la tabla de ingredientes escalados (sin split)
  const scaledIngredients = ingredients.map((i) => ({
    ...i,
    grams: Math.round(i.grams * scaleFactor * 10) / 10,
  }))
  const withPct = calcBakerPercentages(scaledIngredients)

  return (
    <div className="space-y-4">
      {/* ── Controles de escalado ─────────────────────────────────────── */}
      <div className="bg-white rounded-lg border border-stone-200">
        <div className="bg-stone-50 px-5 py-3 border-b border-stone-200 rounded-t-lg">
          <h2 className="font-semibold text-stone-700 mb-3">Calculadora de escalado</h2>
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="block text-xs text-stone-500 mb-1">Peso objetivo (g)</label>
              <input
                type="number"
                value={targetGrams}
                onChange={(e) => setTargetGrams(e.target.value)}
                placeholder={scaleBy === 'total' ? String(totalDough) : String(totalFlour)}
                min="1"
                className="border border-stone-300 rounded px-3 py-1.5 text-sm w-32 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-500 mb-1">Escalar por</label>
              <select
                value={scaleBy}
                onChange={(e) => setScaleBy(e.target.value as ScaleBy)}
                className="border border-stone-300 rounded px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <option value="total">Peso total de masa ({totalDough}g)</option>
                <option value="flour">Peso de harina ({totalFlour}g)</option>
              </select>
            </div>
            {isScaled && (
              <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-1.5">
                Factor: ×{scaleFactor.toFixed(3)}
              </div>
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
        </div>

        {/* ── Tabla de todos los ingredientes ──────────────────────────── */}
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-stone-500 border-b border-stone-100">
              <th className="text-left px-5 py-2 font-medium">Ingrediente</th>
              <th className="text-left px-3 py-2 font-medium">Categoría</th>
              <th className="text-right px-5 py-2 font-medium">
                {isScaled ? 'Original' : 'Gramos'}
              </th>
              {isScaled && (
                <th className="text-right px-5 py-2 font-medium text-amber-700">Escalado</th>
              )}
              <th className="text-right px-5 py-2 font-medium">% Panadero</th>
            </tr>
          </thead>
          <tbody>
            {withPct.map((ing, idx) => (
              <tr key={idx} className={`border-b border-stone-50 ${ing.isFlour ? 'bg-amber-50/40' : ''}`}>
                <td className="px-5 py-2.5">
                  <span className={ing.isFlour ? 'font-medium text-amber-900' : 'text-stone-700'}>
                    {ing.name}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-stone-400 text-xs">
                  {CATEGORY_LABELS[(ing.category as IngredientCategory)] ?? ing.category}
                </td>
                <td className="px-5 py-2.5 text-right font-mono text-stone-600">
                  {ingredients[idx].grams}g
                </td>
                {isScaled && (
                  <td className="px-5 py-2.5 text-right font-mono font-semibold text-amber-700">
                    {ing.grams}g
                  </td>
                )}
                <td className="px-5 py-2.5 text-right font-mono">
                  {ing.bakerPercentage !== null ? (
                    <span className={ing.isFlour ? 'text-amber-700 font-semibold' : 'text-stone-500'}>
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
            <tr className="text-xs font-semibold text-stone-600 border-t border-stone-200 bg-stone-50">
              <td className="px-5 py-2" colSpan={2}>Total</td>
              <td className="px-5 py-2 text-right font-mono">{totalDough}g</td>
              {isScaled && (
                <td className="px-5 py-2 text-right font-mono text-amber-700">
                  {Math.round(scaledIngredients.reduce((s, i) => s + i.grams, 0) * 10) / 10}g
                </td>
              )}
              <td className="px-5 py-2" />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* ── Asistente de porcionar (estilo tu Excel) ──────────────────── */}
      <div className="bg-white rounded-lg border border-amber-200 overflow-hidden">
        <div className="bg-amber-50 px-5 py-3 border-b border-amber-200">
          <h2 className="font-semibold text-amber-800">
            Asistente — porcionar harina y agua para {label}
          </h2>
          <p className="text-xs text-amber-600 mt-0.5">
            {isScaled
              ? `Calculado sobre masa escalada (×${scaleFactor.toFixed(2)})`
              : 'Calculado sobre las cantidades originales de la receta'}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-stone-500 border-b border-stone-100">
                <th className="text-left px-5 py-2 font-medium">Ingrediente</th>
                <th className="text-center px-5 py-2 font-medium text-amber-700 bg-amber-50/60">
                  {label}
                  <div className="text-stone-400 font-normal">{preferment.flourPct}% de {split.preferment.flourName}</div>
                </th>
                <th className="text-center px-5 py-2 font-medium text-stone-600">
                  Masa final
                </th>
              </tr>
            </thead>
            <tbody>
              {/* Una fila por cada harina. La harina del prefermento muestra el split;
                  las demás muestran "—" en la columna del prefermento. */}
              {split.mainDough.flours.map((f, i) => {
                const isPrefermentFlour = f.name === split.preferment.flourName
                return (
                  <tr key={i} className="border-b border-stone-50 bg-amber-50/30">
                    <td className="px-5 py-2.5 font-medium text-amber-900">{f.name}</td>
                    <td className="px-5 py-2.5 text-center font-mono text-amber-700 font-semibold">
                      {isPrefermentFlour ? `${split.preferment.flour}g` : '—'}
                    </td>
                    <td className="px-5 py-2.5 text-center font-mono text-stone-700">
                      {f.grams}g
                    </td>
                  </tr>
                )
              })}
              {/* Agua */}
              <tr className="border-b border-stone-50">
                <td className="px-5 py-2.5 text-stone-700">
                  Agua
                  <span className="text-xs text-stone-400 ml-2">
                    (hidratación {preferment.hydration}%)
                  </span>
                </td>
                <td className="px-5 py-2.5 text-center font-mono text-amber-700 font-semibold">
                  {split.preferment.water}g
                </td>
                <td className="px-5 py-2.5 text-center font-mono text-stone-700">
                  {split.mainDough.water > 0 ? `${split.mainDough.water}g` : '—'}
                </td>
              </tr>
              {/* Levadura (solo si aplica) */}
              {(split.preferment.yeast > 0 || split.mainDough.yeast > 0) && (
                <tr className="border-b border-stone-50">
                  <td className="px-5 py-2.5 text-stone-700">
                    Levadura
                    <span className="text-xs text-stone-400 ml-2">
                      ({preferment.yeastPct}% sobre harina del pref.)
                    </span>
                  </td>
                  <td className="px-5 py-2.5 text-center font-mono text-amber-700 font-semibold">
                    {split.preferment.yeast > 0 ? `${split.preferment.yeast}g` : '—'}
                  </td>
                  <td className="px-5 py-2.5 text-center font-mono text-stone-700">
                    {split.mainDough.yeast > 0 ? `${split.mainDough.yeast}g` : '—'}
                  </td>
                </tr>
              )}
              {/* Resto de ingredientes — van íntegros a la masa final */}
              {split.mainDough.otherIngredients.map((ing, i) => (
                <tr key={i} className="border-b border-stone-50">
                  <td className="px-5 py-2.5 text-stone-600">{ing.name}</td>
                  <td className="px-5 py-2.5 text-center text-stone-300">—</td>
                  <td className="px-5 py-2.5 text-center font-mono text-stone-700">{ing.grams}g</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Nota sobre Tangzhong */}
        {type === 'TANGZHONG' && (
          <div className="px-5 py-3 bg-amber-50 border-t border-amber-100 text-xs text-amber-700">
            Tangzhong: mezclar harina y agua, cocinar a 65 °C revolviendo constantemente hasta
            que espese (se forma un gel). Dejar enfriar a temperatura ambiente antes de incorporar.
          </div>
        )}
        {type === 'LEVAIN' && (
          <div className="px-5 py-3 bg-amber-50 border-t border-amber-100 text-xs text-amber-700">
            Levain: mezclar la harina del prefermento con el agua y tu starter. Fermentar a
            temperatura ambiente hasta que doble. El "starter" se considera aparte de estos gramos.
          </div>
        )}
      </div>
    </div>
  )
}
