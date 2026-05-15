# Asta Archisoft Training Academy

Application React avec backend local Express et base SQLite enregistrée sur disque.

## Base locale

La base SQLite locale est stockée ici :

`data/asta-academy.db`

Le schéma SQL est versionné ici :

`data/schema.sql`

## Commandes

Installer les dépendances :

```bash
npm install
```

Initialiser ou recréer la base locale :

```bash
npm run db:init
```

Démarrer le backend local :

```bash
npm run dev:api
```

Démarrer le frontend Vite :

```bash
npm run dev
```

## API locale

Le backend tourne sur :

`http://127.0.0.1:3001`

Point de santé :

`GET /api/health`

Exemples de routes disponibles :

- `GET /api/accounts`
- `POST /api/accounts`
- `GET /api/pre-registrations`
- `POST /api/pre-registrations`
- `PATCH /api/pre-registrations/:id/status`
- `GET /api/registrations`
- `POST /api/registrations/:studentCode/pay-registration`
- `POST /api/registrations/:studentCode/pay-tuition`
- `GET /api/attendance/staff`
- `GET /api/attendance/students`
- `GET /api/ratings`
- `POST /api/ratings`

## Développement

Le frontend Vite proxifie automatiquement les requêtes `/api` vers le backend local `http://127.0.0.1:3001`.
