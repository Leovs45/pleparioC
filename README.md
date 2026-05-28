# Plepario 🍞

Recetario personal, principalmente de panificación. Permite guardar recetas con ingredientes en gramos y porcentaje panadero, fotos, pasos y notas, y el escalado de cualquier receta al peso deseado.

**Live:** https://plepario-656157652493.us-east1.run.app

---

## Funcionalidades

- Crear, editar y eliminar recetas con ingredientes, pasoscon editor de texto enriquecido y foto de portada
- Cálculo automático de porcentaje panadero
- Escalado interactivo de recetas por peso total o por harina
- Asistente de prefermento (Poolish, Biga, Levain) y tangzhong
- Guardar "pruebas" — snapshots de una receta con modificaciones y notas
- Panel de administración protegido por contraseña; las recetas son públicas y de solo lectura para visitantes, con la funcionalidad de escalado a disposición

---

## Stack

| Capa | Tecnología |
|---|---|
| Framework | Next.js 16 (App Router) |
| Lenguaje | TypeScript |
| Estilos | Tailwind CSS 4 |
| Editor de texto | TipTap |
| ORM | Prisma 6 |
| Base de datos | PostgreSQL (AWS RDS) |
| Almacenamiento de imágenes | AWS S3 |
| Deploy | GCP Cloud Run (contenedor Docker) |
| Registro de imágenes | GCP Artifact Registry |

---

## Desarrollo local

1. Clonar el repositorio
2. Instalar dependencias:
   ```bash
   npm install
   ```
3. Copiar `.env.example` a `.env` y completar las variables
4. Crear las tablas en la base de datos:
   ```bash
   npx prisma db push
   ```
5. Correr el servidor de desarrollo:
   ```bash
   npm run dev
   ```

---

## Deploy

La app corre en un contenedor Docker en GCP Cloud Run. Para deployar cambios:

```bash
docker build -t plepario .
docker tag plepario:latest us-east1-docker.pkg.dev/plepario-app/plepario/plepario:latest
docker push us-east1-docker.pkg.dev/plepario-app/plepario/plepario:latest
gcloud run deploy plepario --image us-east1-docker.pkg.dev/plepario-app/plepario/plepario:latest --region us-east1
```

---

## Notas

Este es mi primer deploy a producción. Aprendí cosas de Docker, GCP Cloud Run, AWS RDS y S3 construyendo este proyecto.
