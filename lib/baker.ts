// ============================================================================
// lib/baker.ts — Lógica de dominio del recetario panadero
// ============================================================================
//
// Este archivo es el corazón matemático de la app. Contiene funciones PURAS:
// funciones que dados los mismos inputs siempre devuelven el mismo output,
// sin efectos secundarios (sin tocar la DB, sin llamadas a la red, etc.).
// Eso las hace muy fáciles de testear y de entender.
//
// PORCENTAJE PANADERO: es un sistema de medición donde la harina siempre
// es el 100%, y todos los demás ingredientes se expresan como porcentaje
// de esa harina. Ejemplo con 1000g harina + 650g agua:
//   Harina: 1000/1000 × 100 = 100%
//   Agua:    650/1000 × 100 =  65%   ← hidratación del pan
// Así podés comparar recetas aunque tengan distinta cantidad total.
// ============================================================================

// ─── CATEGORÍAS DE INGREDIENTES ──────────────────────────────────────────────
// TypeScript permite definir "tipos unión": un string que solo puede ser uno
// de estos valores específicos. Así el compilador nos avisa si usamos uno
// que no existe.
export type IngredientCategory =
  | 'FLOUR'
  | 'WATER'
  | 'YEAST'
  | 'SALT'
  | 'FAT'
  | 'SUGAR'
  | 'DAIRY'
  | 'EGG'
  | 'PREFERMENT'
  | 'OTHER'

// Etiquetas en español para mostrar en la UI
export const CATEGORY_LABELS: Record<IngredientCategory, string> = {
  FLOUR:      'Harina',
  WATER:      'Agua',
  YEAST:      'Levadura',
  SALT:       'Sal',
  FAT:        'Grasa',
  SUGAR:      'Azúcar',
  DAIRY:      'Lácteo',
  EGG:        'Huevo',
  PREFERMENT: 'Prefermento',
  OTHER:      'Otro',
}

// Array del enum para iterar en selects
export const CATEGORIES: IngredientCategory[] = [
  'FLOUR', 'WATER', 'YEAST', 'SALT', 'FAT', 'SUGAR', 'DAIRY', 'EGG', 'PREFERMENT', 'OTHER',
]

// ─── TIPO BASE PARA CÁLCULOS ──────────────────────────────────────────────────
// El genérico <T extends IngredientBase> permite que las funciones acepten
// cualquier objeto que TENGA al menos grams e isFlour, sin importar qué otros
// campos tenga. Así reutilizamos las mismas funciones con ingredientes de la
// DB, con ingredientes del formulario, etc.
export type IngredientBase = {
  grams: number
  isFlour: boolean
}

// ─── FUNCIONES DE TOTALES ─────────────────────────────────────────────────────

export function getTotalFlourGrams(ingredients: IngredientBase[]): number {
  // Sumamos solo los ingredientes marcados como harina base
  return ingredients.filter((i) => i.isFlour).reduce((sum, i) => sum + i.grams, 0)
}

export function getTotalDoughGrams(ingredients: IngredientBase[]): number {
  return ingredients.reduce((sum, i) => sum + i.grams, 0)
}

// ─── PORCENTAJE PANADERO ──────────────────────────────────────────────────────

export function calcBakerPercentage(grams: number, totalFlourGrams: number): number | null {
  if (totalFlourGrams <= 0) return null
  // Redondeamos a 1 decimal: (grams / harina) × 100, con redondeo a 0.1
  return Math.round((grams / totalFlourGrams) * 1000) / 10
}

// Agrega bakerPercentage a cada ingrediente de la lista
// El spread operator {...i, bakerPercentage: ...} crea un nuevo objeto con
// todos los campos de `i` MÁS el campo nuevo. No muta el original.
export function calcBakerPercentages<T extends IngredientBase>(
  ingredients: T[]
): (T & { bakerPercentage: number | null })[] {
  const totalFlour = getTotalFlourGrams(ingredients)
  return ingredients.map((i) => ({
    ...i,
    bakerPercentage: calcBakerPercentage(i.grams, totalFlour),
  }))
}

// ─── ESCALADO DE RECETAS ──────────────────────────────────────────────────────

export function scaleIngredients<T extends IngredientBase>(
  ingredients: T[],
  scaleFactor: number
): (T & { scaledGrams: number })[] {
  return ingredients.map((i) => ({
    ...i,
    scaledGrams: Math.round(i.grams * scaleFactor * 10) / 10,
  }))
}

export function calcScaleFactorByTotalWeight(
  ingredients: IngredientBase[],
  targetTotalGrams: number
): number {
  const current = getTotalDoughGrams(ingredients)
  if (current <= 0) return 1
  return targetTotalGrams / current
}

export function calcScaleFactorByFlourWeight(
  ingredients: IngredientBase[],
  targetFlourGrams: number
): number {
  const current = getTotalFlourGrams(ingredients)
  if (current <= 0) return 1
  return targetFlourGrams / current
}

// ─── PREFERMENTOS ─────────────────────────────────────────────────────────────
//
// Un prefermento (poolish, biga, levain, tangzhong) es una porción de la masa
// que se prepara ANTES del amasado principal. Sirve para desarrollar sabor,
// mejorar la estructura del gluten, etc.
//
// El concepto clave: tomamos un % de la harina total de la receta y la
// usamos en el prefermento, junto con agua calculada según la hidratación
// deseada del prefermento. El resto de los ingredientes va al amasado final.
//
// Tu Excel tiene un "Asistente" que hace exactamente esto. Reproducimos
// esa misma tabla acá.

export type PrefermentType = 'POOLISH' | 'BIGA' | 'LEVAIN' | 'TANGZHONG'

export const PREFERMENT_TYPES: PrefermentType[] = ['POOLISH', 'BIGA', 'LEVAIN', 'TANGZHONG']

export const PREFERMENT_LABELS: Record<PrefermentType, string> = {
  POOLISH:   'Poolish',
  BIGA:      'Biga',
  LEVAIN:    'Levain / Masa Madre',
  TANGZHONG: 'Tangzhong',
}

// Valores por defecto según el tipo. El usuario puede cambiarlos.
export const PREFERMENT_DEFAULTS: Record<
  PrefermentType,
  { flourPct: number; hydration: number; yeastPct: number }
> = {
  // Poolish: hidratación 100% (agua = harina), poca levadura
  POOLISH: { flourPct: 30, hydration: 100, yeastPct: 0.1 },
  // Biga: masa firme, hidratación baja (~50%)
  BIGA: { flourPct: 30, hydration: 50, yeastPct: 0.5 },
  // Levain/Masa madre: no lleva levadura comercial (usa el starter)
  LEVAIN: { flourPct: 20, hydration: 100, yeastPct: 0 },
  // Tangzhong: roux cocinado, agua = 5× harina (500%), sin levadura
  TANGZHONG: { flourPct: 6, hydration: 500, yeastPct: 0 },
}

export type PrefermentConfig = {
  type: PrefermentType
  flourPct: number              // % de la harina seleccionada que va al prefermento (ej: 30)
  hydration: number             // agua relativa a la harina del prefermento × 100 (ej: 100 = igual agua que harina)
  yeastPct: number              // levadura relativa a la harina del prefermento × 100 (ej: 0.1)
  flourIngredientName?: string | null  // nombre del ingrediente harina específico; null = harina total
}

// El resultado del cálculo del prefermento (los gramos de cada ingrediente)
export type PrefermentResult = {
  flourName: string  // nombre de la harina usada ("Harina blanca", "Harina (total)", etc.)
  flour: number      // gramos de harina que van al prefermento
  water: number      // gramos de agua calculados según la hidratación
  yeast: number      // gramos de levadura (puede ser 0)
}

// Resultado de la división completa: prefermento + masa final
export type PrefermentSplit = {
  preferment: PrefermentResult
  mainDough: {
    // Cada harina de la receta con sus gramos restantes para la masa final.
    // Si hay varias harinas, solo la seleccionada se reduce; el resto va íntegro.
    flours: Array<{ name: string; grams: number }>
    water: number         // agua restante (total de la receta - agua del prefermento)
    yeast: number         // levadura restante (total de la receta - levadura del prefermento)
    otherIngredients: Array<{
      name: string
      grams: number
      category: string
    }>
  }
}

// ─── FUNCIÓN PRINCIPAL DE PREFERMENTO ────────────────────────────────────────
//
// Dada la configuración del prefermento y los ingredientes de la receta,
// calcula qué va en el prefermento y qué queda para la masa final.
// Esto replica exactamente lo que hacés en la columna "Asistente" de tu Excel.
//
// Si config.flourIngredientName está definido, el flourPct se aplica SOLO sobre
// esa harina específica. Las demás harinas van íntegras a la masa final.
// Si no está definido, se usa el total de harinas (comportamiento clásico).
export function calcPrefermentSplit(
  ingredients: Array<{ name: string; grams: number; isFlour: boolean; category: string }>,
  config: PrefermentConfig
): PrefermentSplit {
  const allFlours = ingredients.filter((i) => i.isFlour)
  const totalFlour = allFlours.reduce((s, i) => s + i.grams, 0)

  // ── Determinar qué harina va al prefermento ───────────────────────────────
  let prefFlour: number
  let flourName: string
  let mainFlours: Array<{ name: string; grams: number }>

  const selectedFlour = config.flourIngredientName
    ? allFlours.find((f) => f.name === config.flourIngredientName) ?? null
    : null

  if (selectedFlour) {
    // flourPct aplicado sobre la harina seleccionada
    prefFlour = round1(selectedFlour.grams * config.flourPct / 100)
    flourName = selectedFlour.name
    // Cada harina con sus gramos restantes: la seleccionada se reduce, las demás van íntegras
    mainFlours = allFlours.map((f) =>
      f.name === selectedFlour.name
        ? { name: f.name, grams: round1(f.grams - prefFlour) }
        : { name: f.name, grams: f.grams }
    )
  } else if (allFlours.length === 1) {
    // Una sola harina: usamos su nombre directamente
    prefFlour = round1(allFlours[0].grams * config.flourPct / 100)
    flourName = allFlours[0].name
    mainFlours = [{ name: allFlours[0].name, grams: round1(allFlours[0].grams - prefFlour) }]
  } else {
    // Varias harinas sin selección específica: usamos el total
    prefFlour = round1(totalFlour * config.flourPct / 100)
    flourName = 'Harina (total)'
    mainFlours = [{ name: 'Harina (total)', grams: round1(totalFlour - prefFlour) }]
  }

  // ── Calcular agua y levadura del prefermento ──────────────────────────────
  const prefWater = round1(prefFlour * config.hydration / 100)
  // La levadura se redondea a 2 decimales porque son cantidades muy pequeñas
  const prefYeast = config.yeastPct > 0 ? round2(prefFlour * config.yeastPct / 100) : 0

  // ── Calcular masa final ────────────────────────────────────────────────────
  const totalRecipeWater = ingredients
    .filter((i) => i.category === 'WATER')
    .reduce((s, i) => s + i.grams, 0)
  const mainWater = round1(Math.max(0, totalRecipeWater - prefWater))

  const totalRecipeYeast = ingredients
    .filter((i) => i.category === 'YEAST')
    .reduce((s, i) => s + i.grams, 0)
  const mainYeast = round2(Math.max(0, totalRecipeYeast - prefYeast))

  // El resto de ingredientes va íntegro a la masa final (sal, grasa, azúcar, etc.)
  const otherIngredients = ingredients.filter(
    (i) => !i.isFlour && i.category !== 'WATER' && i.category !== 'YEAST'
  )

  return {
    preferment: { flourName, flour: prefFlour, water: prefWater, yeast: prefYeast },
    mainDough: { flours: mainFlours, water: mainWater, yeast: mainYeast, otherIngredients },
  }
}

// Versión escalada del split de prefermento
export function calcScaledPrefermentSplit(
  ingredients: Array<{ name: string; grams: number; isFlour: boolean; category: string }>,
  config: PrefermentConfig,
  scaleFactor: number
): PrefermentSplit {
  // Escalamos los ingredientes primero, luego calculamos el split
  const scaled = ingredients.map((i) => ({ ...i, grams: round1(i.grams * scaleFactor) }))
  return calcPrefermentSplit(scaled, config)
}

// ─── UTILIDADES DE REDONDEO ───────────────────────────────────────────────────
// Separamos las funciones de redondeo para usarlas en cualquier parte del archivo

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}
