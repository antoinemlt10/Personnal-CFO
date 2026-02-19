# Configuration de l'API

## Problème résolu

Tous les appels API pointent maintenant vers le backend Express sur le port 3000.

## Configuration requise

1. **Créez un fichier `.env.local`** à la racine du projet `budget-agent-frontend` avec :

```env
NEXT_PUBLIC_API_URL=http://localhost:3000
```

2. **Assurez-vous que le backend est démarré** :

```bash
cd budget-agent-backend
npm run dev
```

Le backend doit tourner sur `http://localhost:3000`.

3. **Redémarrez le serveur Next.js** après avoir créé `.env.local` :

```bash
cd budget-agent-frontend
npm run dev
```

## Routes API disponibles

Toutes les routes suivantes sont disponibles sur le backend Express :

- `GET /api/notifications?userId=...&limit=...`
- `GET /api/conversations?userId=...&limit=...`
- `GET /api/transactions?userId=...&page=...&limit=...`
- `GET /api/user/settings?userId=...`
- `GET /api/summary?userId=...&period=...&currency=...`
- `GET /api/analytics/sparkline?userId=...&days=...`
- `GET /api/analytics/month-comparison?userId=...`
- `GET /api/forecast/month-end?userId=...`
- `POST /api/agent/generate-summary`

## Vérification

Après avoir configuré `.env.local` et redémarré les serveurs, vous devriez voir :

- ✅ Les appels API réussissent (200 OK au lieu de 404)
- ✅ Le résumé du dashboard se charge
- ✅ Les notifications s'affichent
- ✅ Les conversations se chargent
- ✅ Les transactions s'affichent

## Dépannage

Si vous voyez encore des 404 :

1. Vérifiez que le backend tourne : `curl http://localhost:3000/api/health`
2. Vérifiez que `.env.local` existe et contient `NEXT_PUBLIC_API_URL=http://localhost:3000`
3. Redémarrez le serveur Next.js après avoir créé/modifié `.env.local`
4. Vérifiez la console du navigateur pour les erreurs CORS (le backend doit avoir CORS activé)
