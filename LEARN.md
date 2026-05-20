# Plepario — Guía de aprendizaje

Este documento explica cómo está construida la app, qué hace cada archivo y los conceptos técnicos clave. Está pensado para alguien que conoce las piezas sueltas de programación pero quiere entender cómo se conectan en un proyecto real.

---

## ¿Qué hace la app?

Plepario es un recetario de panificados que:
- Guarda recetas con sus ingredientes y gramos
- Calcula automáticamente el **porcentaje panadero** (donde la harina = 100%)
- **Escala** cualquier receta: ingresás el peso objetivo y reajusta todos los ingredientes
- Soporta **prefermentos** (Poolish, Biga, Levain, Tangzhong) con un asistente que muestra cómo dividir harina y agua entre el prefermento y la masa final

---

## Stack tecnológico y por qué

| Herramienta | Rol | Por qué la elegimos |
|---|---|---|
| **Next.js 16** | Framework web (frontend + backend) | Un solo proyecto para todo. No necesitás Django + React separados. |
| **TypeScript** | Lenguaje | El compilador detecta errores antes de correr el código. |
| **Prisma** | ORM (capa de acceso a la DB) | Genera tipos TypeScript desde el schema. Consultas con autocompletado. |
| **SQLite** | Base de datos | Un solo archivo, sin servidor. Perfecto para uso local. |
| **Tailwind CSS** | Estilos | Clases de utilidad directamente en el HTML. Sin archivos `.css` separados. |

### ¿Por qué no Django?

Con Django tendrías dos proyectos: una API (Python) y un frontend (React). Con Next.js, todo convive en un solo proyecto y se comunican directamente. Para un proyecto personal, esto es mucho más simple.

---

## Estructura de archivos

```
plepario/
├── app/                        ← Páginas y rutas de la app (Next.js App Router)
│   ├── layout.tsx              ← Layout global: header, footer, fuente
│   ├── page.tsx                ← Página principal (lista de recetas) — /
│   ├── actions.ts              ← Server Actions: crear, editar, borrar recetas
│   ├── generated/prisma/       ← Cliente Prisma autogenerado (no editar)
│   └── recipes/
│       ├── new/page.tsx        ← Página para crear receta — /recipes/new
│       └── [id]/
│           ├── page.tsx        ← Detalle de una receta — /recipes/abc123
│           └── edit/page.tsx   ← Editar receta — /recipes/abc123/edit
│
├── components/                 ← Componentes React reutilizables
│   ├── RecipeForm.tsx          ← Formulario de crear/editar (con % en tiempo real)
│   ├── PrefermentSection.tsx   ← Sección de prefermento en el formulario
│   ├── PrefermentSplitView.tsx ← Tabla "Asistente" en la vista de detalle
│   ├── RecipeScaler.tsx        ← Calculadora de escalado (sin prefermento)
│   └── DeleteButton.tsx        ← Botón de borrar con confirmación
│
├── lib/                        ← Utilidades y lógica de negocio
│   ├── baker.ts                ← Toda la matemática: % panadero, escalado, prefermento
│   └── prisma.ts               ← Cliente Prisma (singleton)
│
├── prisma/
│   ├── schema.prisma           ← Modelo de datos (fuente de verdad de la DB)
│   ├── dev.db                  ← Base de datos SQLite (archivo binario)
│   └── migrations/             ← Historial de cambios de la DB
│
├── .env                        ← Variables de entorno (DATABASE_URL)
├── next.config.ts              ← Configuración de Next.js
└── LEARN.md                    ← Este archivo
```

---

## Conceptos clave

### 1. Server Components vs Client Components

En Next.js 16, los componentes React tienen dos "modos":

**Server Components** (por defecto):
- Se ejecutan solo en el servidor
- Tienen acceso directo a la base de datos (via Prisma)
- No pueden tener estado (`useState`) ni manejar eventos
- Son más rápidos y seguros (la DB nunca queda expuesta al navegador)

```tsx
// app/page.tsx — Server Component
export default async function HomePage() {
  const recipes = await prisma.recipe.findMany(...)  // ✅ acceso directo a DB
  return <div>{recipes.map(...)}</div>
}
```

**Client Components** (`'use client'` al inicio):
- Se ejecutan en el servidor Y en el navegador
- Pueden tener `useState`, `useEffect`, manejar clicks, etc.
- NO pueden acceder a la DB directamente

```tsx
// components/RecipeForm.tsx — Client Component
'use client'
export default function RecipeForm() {
  const [name, setName] = useState('')  // ✅ estado local
  // ...
}
```

**La regla práctica:** usá Server Components para mostrar datos, Client Components para interactividad.

---

### 2. Server Actions

Son funciones que se ejecutan en el servidor pero que podés llamar desde el cliente como si fueran funciones normales.

```tsx
// app/actions.ts
'use server'
export async function createRecipe(data: RecipeInput) {
  await prisma.recipe.create({ data })   // corre en el servidor
  redirect('/recipes')                   // redirige al usuario
}

// components/RecipeForm.tsx
'use client'
import { createRecipe } from '@/app/actions'

function handleSubmit() {
  await createRecipe({ name: 'Mi pan' })  // Next.js maneja la llamada HTTP
}
```

Next.js genera automáticamente un endpoint HTTP entre el cliente y el servidor. Vos no escribís ese código.

---

### 3. Prisma ORM

Prisma te permite interactuar con la base de datos con TypeScript type-safe. En vez de escribir SQL a mano:

```sql
-- SQL (sin Prisma)
SELECT * FROM Recipe WHERE id = '123' INCLUDE ingredients;
```

```typescript
// Con Prisma — con autocompletado y tipos automáticos
const recipe = await prisma.recipe.findUnique({
  where: { id: '123' },
  include: { ingredients: true },
})
// recipe.name → TypeScript sabe que es string
// recipe.ingredients → TypeScript sabe que es un array de RecipeIngredient
```

El archivo `prisma/schema.prisma` define los modelos. Cuando corrés `npx prisma migrate dev`, Prisma:
1. Genera el SQL para crear/modificar las tablas
2. Ejecuta el SQL en la DB
3. Regenera el cliente TypeScript con los tipos actualizados

---

### 4. El Porcentaje Panadero

En panadería, la harina siempre es el 100%. Todo lo demás se expresa como porcentaje de esa harina:

```
% panadero = (gramos del ingrediente / gramos totales de harina) × 100
```

Ejemplo con 500g harina + 325g agua:
- Harina: 500/500 × 100 = **100%**
- Agua: 325/500 × 100 = **65%** (esta es la hidratación)

La ventaja: si tenés una receta con hidratación 65%, podés escalarla a cualquier tamaño y mantener exactamente las mismas proporciones.

En el código, esto está en `lib/baker.ts`:
```typescript
// La harina es la suma de todos los ingredientes con isFlour = true
const totalFlour = ingredients.filter(i => i.isFlour).reduce((sum, i) => sum + i.grams, 0)
const bakerPercentage = (ingredient.grams / totalFlour) * 100
```

Soportamos múltiples harinas: si tenés harina blanca + harina integral, ambas tienen `isFlour = true` y la suma de las dos es el 100%.

---

### 5. Escalado de Recetas

Si la receta base usa 500g de harina y querés 800g:

```
factor de escala = 800 / 500 = 1.6

cada ingrediente × 1.6:
  Harina: 500 × 1.6 = 800g
  Agua:   325 × 1.6 = 520g
  Sal:     10 × 1.6 = 16g
```

También podés escalar por el peso total de la masa:
```
factor = peso objetivo total / peso actual total
```

---

### 6. Prefermentos

Un prefermento es una porción de la masa que se prepara antes. Tomamos un porcentaje de la harina total y la mezclamos con agua (y a veces levadura), y la dejamos fermentar.

**Parámetros:**
- `flourPct`: % de la harina total que va al prefermento (ej: 30%)
- `hydration`: agua relativa a la harina del prefermento (ej: 100% = mismo peso)
- `yeastPct`: levadura relativa a la harina del prefermento (ej: 0.1%)

**Ejemplo con Poolish 30% sobre 500g harina:**
```
flourPct = 30%   → harina del poolish = 500 × 0.30 = 150g
hydration = 100% → agua del poolish = 150 × 1.00 = 150g
yeastPct = 0.1%  → levadura del poolish = 150 × 0.001 = 0.15g

Masa final:
  Harina = 500 - 150 = 350g
  Agua   = total agua de la receta - 150g
  Resto  = todos los demás ingredientes completos
```

Esto replica exactamente la tabla "Asistente" de tu Excel.

---

## Cómo desarrollar

```bash
# Correr la app en modo desarrollo (con hot reload)
npm run dev
# → http://localhost:3000

# Ver la base de datos en una UI visual
npx prisma studio
# → http://localhost:5555

# Modificar el modelo de datos
# 1. Editar prisma/schema.prisma
# 2. Correr:
npx prisma migrate dev --name nombre-del-cambio
# Esto genera y aplica la migración, y regenera el cliente TypeScript

# Verificar tipos TypeScript sin compilar
npx tsc --noEmit

# Build de producción
npm run build
```

---

## Flujo de datos — ejemplo: crear una receta

```
Usuario completa el formulario
         ↓
RecipeForm.tsx (Client Component)
  • useState maneja el estado del formulario
  • El % panadero se recalcula en tiempo real
  • Al enviar, llama a createRecipe(data)
         ↓
app/actions.ts (Server Action)
  • Se ejecuta en el servidor
  • Valida y guarda en la DB via Prisma
  • Llama a redirect('/recipes/nuevo-id')
         ↓
app/recipes/[id]/page.tsx (Server Component)
  • Lee la receta de la DB
  • Renderiza el HTML con los datos
         ↓
Navegador muestra la receta recién creada
```

---

## Modelo de datos

```
Recipe
  ├── id (string, generado automáticamente)
  ├── name
  ├── description (opcional)
  ├── notes (opcional)
  ├── createdAt / updatedAt
  ├── ingredients: RecipeIngredient[]
  └── preferment: Preferment? (opcional)

RecipeIngredient
  ├── name
  ├── grams
  ├── isFlour (true = suma al 100% panadero)
  └── category (FLOUR, WATER, YEAST, SALT, ...)

Preferment
  ├── type (POOLISH, BIGA, LEVAIN, TANGZHONG)
  ├── flourPct (% de harina al prefermento)
  ├── hydration (agua / harina del prefermento × 100)
  └── yeastPct (levadura / harina del prefermento × 100)
```

---

## Próximos pasos sugeridos

- **Auth / Multi-usuario**: agregar login con NextAuth.js para compartir recetas
- **Secciones de receta**: masa, relleno, almíbar (como tu Excel con la Babka)
- **Imágenes**: subir fotos de las recetas con Cloudflare Images o S3
- **Exportar a PDF**: imprimir recetas con formato bonito
- **Deploy a la nube**: Vercel (gratis) + Supabase (PostgreSQL gratis)
  - Solo necesitás cambiar `DATABASE_URL` en `.env` → Prisma migra sin tocar el código
