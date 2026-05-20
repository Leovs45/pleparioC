'use client'

import { useState } from 'react'
import {
  CATEGORY_LABELS,
  IngredientCategory,
  calcBakerPercentages,
  calcScaleFactorByTotalWeight,
  calcScaleFactorByFlourWeight,
  scaleIngredients,
  getTotalDoughGrams,
  getTotalFlourGrams,
} from '@/lib/baker'

type Ingredient = {
  name: string
  grams: number
  isFlour: boolean
  category: string
}

type ScaleBy = 'total' | 'flour'

export default function RecipeScaler({ ingredients }: { ingredients: Ingredient[] }) {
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

  const scaled = scaleIngredients(ingredients, scaleFactor)
  const withPct = calcBakerPercentages(scaled.map((i) => ({ ...i, grams: i.scaledGrams })))

  const isScaled = target > 0 && scaleFactor !== 1

  return (
    <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
      <div className="bg-stone-50 px-5 py-3 border-b border-stone-200">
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

      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-stone-500 border-b border-stone-100">
            <th className="text-left px-5 py-2 font-medium">Ingrediente</th>
            <th className="text-left px-3 py-2 font-medium">Categoría</th>
            <th className="text-right px-5 py-2 font-medium">
              {isScaled ? 'Original' : 'Gramos'}
            </th>
            {isScaled && <th className="text-right px-5 py-2 font-medium text-amber-700">Escalado</th>}
            <th className="text-right px-5 py-2 font-medium">% Panadero</th>
          </tr>
        </thead>
        <tbody>
          {scaled.map((ing, idx) => {
            const pct = withPct[idx]?.bakerPercentage
            return (
              <tr
                key={idx}
                className={`border-b border-stone-50 ${ing.isFlour ? 'bg-amber-50/40' : ''}`}
              >
                <td className="px-5 py-2.5">
                  <span className={ing.isFlour ? 'font-medium text-amber-900' : 'text-stone-700'}>
                    {ing.name}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-stone-400 text-xs">
                  {CATEGORY_LABELS[(ing.category as IngredientCategory)] ?? ing.category}
                </td>
                <td className="px-5 py-2.5 text-right font-mono text-stone-600">
                  {ing.grams}g
                </td>
                {isScaled && (
                  <td className="px-5 py-2.5 text-right font-mono font-semibold text-amber-700">
                    {ing.scaledGrams}g
                  </td>
                )}
                <td className="px-5 py-2.5 text-right font-mono">
                  {pct !== null ? (
                    <span className={ing.isFlour ? 'text-amber-700 font-semibold' : 'text-stone-500'}>
                      {pct}%
                    </span>
                  ) : (
                    <span className="text-stone-300">—</span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr className="text-xs font-semibold text-stone-600 border-t border-stone-200 bg-stone-50">
            <td className="px-5 py-2" colSpan={isScaled ? 2 : 2}>
              Total
            </td>
            <td className="px-5 py-2 text-right font-mono">{totalDough}g</td>
            {isScaled && (
              <td className="px-5 py-2 text-right font-mono text-amber-700">
                {Math.round(scaled.reduce((s, i) => s + i.scaledGrams, 0) * 10) / 10}g
              </td>
            )}
            <td className="px-5 py-2 text-right font-mono">—</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
