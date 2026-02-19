# Guide de démarrage des serveurs

## Structure des dossiers

```
Projet Test 1/
├── budget-agent-backend/    (Backend Express - Port 3000)
└── budget-agent-frontend/   (Frontend Next.js - Port 3001)
```

## Commandes pour démarrer les serveurs

### Option 1 : Dans deux terminaux séparés (recommandé)

**Terminal 1 - Backend :**
```bash
cd "/Users/antoine/Desktop/Projet Test 1/budget-agent-backend"
npm run dev
```
Le backend démarrera sur `http://localhost:3000`

**Terminal 2 - Frontend :**
```bash
cd "/Users/antoine/Desktop/Projet Test 1/budget-agent-frontend"
npm run dev
```
Le frontend démarrera sur `http://localhost:3001`

### Option 2 : Depuis le répertoire parent

Si vous êtes dans `budget-agent-frontend` et voulez aller au backend :

```bash
cd ..                    # Remonte d'un niveau
cd budget-agent-backend  # Entre dans le backend
npm run dev              # Lance le backend
```

### Option 3 : Chemins absolus

```bash
# Backend
cd "/Users/antoine/Desktop/Projet Test 1/budget-agent-backend" && npm run dev

# Frontend  
cd "/Users/antoine/Desktop/Projet Test 1/budget-agent-frontend" && npm run dev
```

## Vérification

1. **Backend** : Ouvrez `http://localhost:3000/api/health` dans votre navigateur
   - Vous devriez voir : `{"status":"ok","timestamp":"...","service":"budget-agent-backend"}`

2. **Frontend** : Ouvrez `http://localhost:3001`
   - Le dashboard devrait se charger avec les données

## Configuration requise

Assurez-vous d'avoir créé le fichier `.env.local` dans `budget-agent-frontend` :

```env
NEXT_PUBLIC_API_URL=http://localhost:3000
```

## Dépannage

Si le backend ne démarre pas :
- Vérifiez que vous êtes dans le bon répertoire
- Vérifiez que `node_modules` est installé : `npm install`
- Vérifiez les logs d'erreur dans le terminal
