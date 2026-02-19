#!/bin/bash

# Script pour démarrer le backend
# Usage: ./start-backend.sh

cd "$(dirname "$0")/budget-agent-backend"

if [ ! -d "node_modules" ]; then
    echo "📦 Installation des dépendances..."
    npm install
fi

echo "🚀 Démarrage du backend sur http://localhost:3000"
npm run dev
