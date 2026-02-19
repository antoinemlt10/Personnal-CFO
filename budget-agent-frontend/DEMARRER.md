# Démarrer le frontend

Ton dossier projet s’appelle **« Projet Test 1 »** avec un **espace à la fin**. Il faut en tenir compte dans les commandes.

## Option 1 : Depuis Cursor (dossier ouvert = projet)

Dans le terminal intégré, va dans le frontend puis lance le dev :

```bash
cd budget-agent-frontend
npm run dev
```

## Option 2 : Depuis le Terminal macOS (n’importe où)

Utilise le chemin complet **avec l’espace final** :

```bash
cd "/Users/antoine/Desktop/Projet Test 1 /budget-agent-frontend"
npm run dev
```

Ou avec des antislashs :

```bash
cd ~/Desktop/Projet\ Test\ 1\ /budget-agent-frontend
npm run dev
```

Le frontend tourne ensuite sur **http://localhost:3000**.

---

*Le fichier `.babelrc` permet à Next.js de tourner sans le binaire SWC (Mac ARM64). Tu peux ignorer l’erreur SWC.*
