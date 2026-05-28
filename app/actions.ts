// ============================================================================
// app/actions.ts — Server Actions (funciones del servidor)
// ============================================================================
//
// Las Server Actions son funciones que se ejecutan en el servidor pero que
// podemos llamar directamente desde componentes del cliente, como si fueran
// funciones normales. Next.js se encarga de crear automáticamente el endpoint
// HTTP entre el cliente y el servidor.
//
// La directiva 'use server' al inicio del archivo marca todo lo que se exporta
// como Server Action. Esto le dice a Next.js que estas funciones NUNCA deben
// ser incluidas en el código que se envía al navegador.
//
// Flujo: usuario completa formulario → llama a createRecipe() → esta función
// corre en el servidor → guarda en la DB → redirige al usuario.
// ============================================================================
'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'

// ─── TIPOS ───────────────────────────────────────────────────────────────────
// Definimos los tipos de datos que aceptan las acciones.
// Esto actúa como validación implícita de la estructura del formulario.

type IngredientInput = {
  name: string
  grams: number
  isFlour: boolean
  category: string
  sortOrder: number
}

// El prefermento es opcional (undefined = sin prefermento)
type PrefermentInput = {
  type: string
  flourPct: number
  hydration: number
  yeastPct: number
  flourIngredientName?: string | null
} | undefined

type RecipeInput = {
  name: string
  description?: string
  notes?: string
  coverImage?: string | null
  steps?: string | null
  ingredients: IngredientInput[]
  preferment?: PrefermentInput
}

// ─── CREAR RECETA ─────────────────────────────────────────────────────────────
export async function createRecipe(data: RecipeInput) {
  await requireAuth()
  const recipe = await prisma.recipe.create({
    data: {
      name: data.name.trim(),
      description: data.description?.trim() || null,
      notes: data.notes?.trim() || null,
      coverImage: data.coverImage ?? null,
      steps: data.steps ?? null,
      // Prisma permite crear relaciones "anidadas" en el mismo create.
      // Esto inserta la receta y todos sus ingredientes en una sola transacción.
      ingredients: {
        create: data.ingredients.map((ing) => ({
          name: ing.name.trim(),
          grams: ing.grams,
          isFlour: ing.isFlour,
          category: ing.category,
          sortOrder: ing.sortOrder,
        })),
      },
      // Si hay prefermento, lo creamos junto con la receta
      preferment: data.preferment
        ? {
            create: {
              type: data.preferment.type,
              flourPct: data.preferment.flourPct,
              hydration: data.preferment.hydration,
              yeastPct: data.preferment.yeastPct,
              flourIngredientName: data.preferment.flourIngredientName ?? null,
            },
          }
        : undefined,
    },
  })

  // revalidatePath le dice a Next.js que descarte el caché de la página raíz,
  // para que la lista de recetas muestre la nueva receta al regresar.
  revalidatePath('/')
  // redirect() lanza una excepción especial que Next.js captura para redirigir.
  // Todo código después de redirect() NO se ejecuta.
  redirect(`/recipes/${recipe.id}`)
}

// ─── ACTUALIZAR RECETA ────────────────────────────────────────────────────────
export async function updateRecipe(id: string, data: RecipeInput) {
  await requireAuth()
  await prisma.recipe.update({
    where: { id },
    data: {
      name: data.name.trim(),
      description: data.description?.trim() || null,
      notes: data.notes?.trim() || null,
      coverImage: data.coverImage ?? null,
      steps: data.steps ?? null,
      // Estrategia simple para actualizar ingredientes:
      // borramos todos los existentes y creamos los nuevos.
      // Para recetarios personales esto es perfectamente válido.
      ingredients: {
        deleteMany: {},
        create: data.ingredients.map((ing) => ({
          name: ing.name.trim(),
          grams: ing.grams,
          isFlour: ing.isFlour,
          category: ing.category,
          sortOrder: ing.sortOrder,
        })),
      },
      // upsert = update si existe, create si no existe
      preferment: data.preferment
        ? {
            upsert: {
              create: {
                type: data.preferment.type,
                flourPct: data.preferment.flourPct,
                hydration: data.preferment.hydration,
                yeastPct: data.preferment.yeastPct,
                flourIngredientName: data.preferment.flourIngredientName ?? null,
              },
              update: {
                type: data.preferment.type,
                flourPct: data.preferment.flourPct,
                hydration: data.preferment.hydration,
                yeastPct: data.preferment.yeastPct,
                flourIngredientName: data.preferment.flourIngredientName ?? null,
              },
            },
          }
        : { delete: true },  // si no hay prefermento, lo borramos si existía
    },
  })

  revalidatePath('/')
  revalidatePath(`/recipes/${id}`)
  redirect(`/recipes/${id}`)
}

// ─── BORRAR RECETA ────────────────────────────────────────────────────────────
export async function deleteRecipe(id: string) {
  await requireAuth()
  // El onDelete: Cascade en el schema se encarga de borrar también
  // los ingredientes y el prefermento asociados automáticamente.
  await prisma.recipe.delete({ where: { id } })
  revalidatePath('/')
  redirect('/')
}

// ─── PRUEBAS (TRIALS) ─────────────────────────────────────────────────────────

type TrialIngredient = {
  name: string
  grams: number
  isFlour: boolean
  category: string
  sortOrder: number
}

export async function saveRecipeTrial(
  recipeId: string,
  data: { note: string | null; ingredients: TrialIngredient[] }
) {
  await requireAuth()
  await prisma.recipeTrial.create({
    data: {
      recipeId,
      note: data.note,
      ingredients: JSON.stringify(data.ingredients),
    },
  })
  revalidatePath(`/recipes/${recipeId}`)
}

export async function deleteRecipeTrial(id: string, recipeId: string) {
  await requireAuth()
  await prisma.recipeTrial.delete({ where: { id } })
  revalidatePath(`/recipes/${recipeId}`)
}
