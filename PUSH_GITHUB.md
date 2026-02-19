# Pousser le projet sur GitHub

Le commit a déjà été créé en local. Pour le pousser sur GitHub :

## 1. Créer un nouveau dépôt sur GitHub

- Va sur **https://github.com/new**
- Choisis un nom (ex. `mon-cfo-ai` ou `budget-agent`)
- Ne coche **pas** "Add a README" (le projet en a déjà)
- Clique sur **Create repository**

## 2. Ajouter le remote et pousser

Dans le terminal, depuis la racine du projet (`Projet Test 1 `) :

```bash
cd "/Users/antoine/Desktop/Projet Test 1 "

# Remplace USERNAME par ton pseudo GitHub et REPO par le nom du dépôt
git remote add origin https://github.com/USERNAME/REPO.git

git push -u origin main
```

Exemple si ton pseudo est `antoine` et le dépôt `mon-cfo-ai` :

```bash
git remote add origin https://github.com/antoine/mon-cfo-ai.git
git push -u origin main
```

Si GitHub te demande de t’authentifier, utilise un **Personal Access Token** (Settings → Developer settings → Personal access tokens) comme mot de passe, ou configure SSH.
