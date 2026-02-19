# 🔧 Correction du problème de port

## Problème identifié

Le backend essaie de démarrer sur le port **3001** qui est déjà utilisé (probablement par le frontend Next.js).

**Erreur :** `Error: listen EADDRINUSE: address already in use :::3001`

## Solution

Le backend doit utiliser le port **3000** et le frontend le port **3001**.

### Étape 1 : Créer le fichier `.env` dans le backend

Créez un fichier `.env` dans le dossier `budget-agent-backend` avec ce contenu :

```env
PORT=3000
USE_FAKE_DATA=true
```

**Commande :**
```bash
cd "/Users/antoine/Desktop/Projet Test 1/budget-agent-backend"
echo "PORT=3000" > .env
echo "USE_FAKE_DATA=true" >> .env
```

### Étape 2 : Vérifier que le frontend utilise le port 3001

Le frontend Next.js devrait utiliser le port 3001. Vérifiez dans `budget-agent-frontend/package.json` que le script `dev` est :

```json
"dev": "next dev"
```

Si vous voulez forcer le port 3001, modifiez le script :

```json
"dev": "next dev -p 3001"
```

### Étape 3 : Arrêter les processus qui utilisent les ports

**Arrêter le processus sur le port 3001 :**
```bash
lsof -ti:3001 | xargs kill -9
```

**Arrêter le processus sur le port 3000 (si nécessaire) :**
```bash
lsof -ti:3000 | xargs kill -9
```

### Étape 4 : Redémarrer les serveurs

**Terminal 1 - Backend (port 3000) :**
```bash
cd "/Users/antoine/Desktop/Projet Test 1/budget-agent-backend"
npm run dev
```

Vous devriez voir :
```
🚀 Serveur démarré sur http://localhost:3000
```

**Terminal 2 - Frontend (port 3001) :**
```bash
cd "/Users/antoine/Desktop/Projet Test 1/budget-agent-frontend"
npm run dev
```

Vous devriez voir :
```
- Local:        http://localhost:3001
```

### Étape 5 : Vérifier la configuration

Assurez-vous que le fichier `.env.local` existe dans `budget-agent-frontend` :

```env
NEXT_PUBLIC_API_URL=http://localhost:3000
```

## Résumé des ports

- **Backend Express** : Port **3000** (`http://localhost:3000`)
- **Frontend Next.js** : Port **3001** (`http://localhost:3001`)

## Vérification

1. **Backend** : Ouvrez `http://localhost:3000/api/health`
   - Devrait retourner : `{"status":"ok",...}`

2. **Frontend** : Ouvrez `http://localhost:3001`
   - Le dashboard devrait se charger sans erreurs 404
