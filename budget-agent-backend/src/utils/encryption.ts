/**
 * Utilitaire de chiffrement AES-256-GCM pour les tokens sensibles (Plaid access_tokens)
 *
 * IMPORTANT: Ne jamais stocker les access_tokens en clair dans la base de données.
 * Ce module utilise AES-256-GCM qui fournit à la fois le chiffrement et l'authentification.
 */

import crypto from 'crypto';

// Algorithme de chiffrement
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16; // 128 bits
const AUTH_TAG_LENGTH = 16; // 128 bits

/**
 * Récupère la clé de chiffrement depuis les variables d'environnement
 * La clé doit être une chaîne hexadécimale de 64 caractères (32 bytes)
 */
function getEncryptionKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;

  if (!key) {
    throw new Error('ENCRYPTION_KEY non définie. Ajoutez-la dans votre fichier .env');
  }

  // Si la clé est en hexadécimal (64 caractères pour 32 bytes)
  if (key.length === 64 && /^[0-9a-fA-F]+$/.test(key)) {
    return Buffer.from(key, 'hex');
  }

  // Si la clé est en base64 ou texte brut
  if (key.length >= 32) {
    return crypto.scryptSync(key, 'salt', 32);
  }

  throw new Error('ENCRYPTION_KEY doit faire au moins 32 caractères ou être une clé hex de 64 caractères');
}

/**
 * Chiffre une chaîne de caractères avec AES-256-GCM
 * @param plaintext - Le texte à chiffrer
 * @returns Le texte chiffré au format: iv:authTag:ciphertext (en base64)
 */
export function encrypt(plaintext: string): string {
  const key = getEncryptionKey();

  // Génère un IV aléatoire pour chaque chiffrement
  const iv = crypto.randomBytes(IV_LENGTH);

  // Crée le cipher
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  // Chiffre le texte
  let encrypted = cipher.update(plaintext, 'utf8', 'base64');
  encrypted += cipher.final('base64');

  // Récupère le tag d'authentification
  const authTag = cipher.getAuthTag();

  // Retourne iv:authTag:ciphertext en base64
  return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted}`;
}

/**
 * Déchiffre une chaîne chiffrée avec AES-256-GCM
 * @param encryptedData - Le texte chiffré au format iv:authTag:ciphertext
 * @returns Le texte déchiffré
 */
export function decrypt(encryptedData: string): string {
  const key = getEncryptionKey();

  // Parse les composants
  const parts = encryptedData.split(':');
  if (parts.length !== 3) {
    throw new Error('Format de données chiffrées invalide');
  }

  const iv = Buffer.from(parts[0], 'base64');
  const authTag = Buffer.from(parts[1], 'base64');
  const ciphertext = parts[2];

  // Crée le decipher
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  // Déchiffre
  let decrypted = decipher.update(ciphertext, 'base64', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

/**
 * Génère une clé de chiffrement aléatoire (pour initialisation)
 * @returns Une clé hexadécimale de 64 caractères
 */
export function generateEncryptionKey(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Vérifie si une chaîne est chiffrée avec notre format
 * @param data - La chaîne à vérifier
 * @returns true si la chaîne semble être chiffrée
 */
export function isEncrypted(data: string): boolean {
  const parts = data.split(':');
  if (parts.length !== 3) return false;

  try {
    // Vérifie que les parties sont du base64 valide
    Buffer.from(parts[0], 'base64');
    Buffer.from(parts[1], 'base64');
    Buffer.from(parts[2], 'base64');
    return true;
  } catch {
    return false;
  }
}
