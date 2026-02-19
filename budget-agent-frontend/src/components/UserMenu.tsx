'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

interface UserMenuProps {
  displayName?: string | null;
}

// Extrait le prénom de l'email (partie avant @)
function getNameFromEmail(email: string): string {
  const localPart = email.split('@')[0];
  // Capitalise la première lettre
  return localPart.charAt(0).toUpperCase() + localPart.slice(1).toLowerCase();
}

// Génère les initiales (max 2 caractères)
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

// Génère une couleur de fond basée sur le nom
function getAvatarColor(name: string): string {
  const colors = [
    'bg-blue-500',
    'bg-green-500',
    'bg-purple-500',
    'bg-pink-500',
    'bg-indigo-500',
    'bg-teal-500',
  ];
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
}

export function UserMenu({ displayName }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { user, signOut } = useAuth();

  // Ferme le menu si on clique en dehors
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!user) {
    return (
      <Link
        href="/login"
        className="
          flex items-center gap-1.5 px-3 py-1.5
          text-sm text-blue-600
          bg-blue-50 hover:bg-blue-100
          rounded-lg
          transition-all duration-200
        "
      >
        <span>👤</span>
        <span className="hidden sm:inline">Connexion</span>
      </Link>
    );
  }

  // Détermine le nom à afficher
  const name = displayName || getNameFromEmail(user.email || 'User');
  const initials = getInitials(name);
  const avatarColor = getAvatarColor(name);

  return (
    <div className="relative" ref={menuRef}>
      {/* Bouton avatar + nom */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="
          flex items-center gap-2 px-2 py-1.5
          rounded-lg
          hover:bg-gray-100
          transition-all duration-200
          cursor-pointer
        "
      >
        {/* Avatar avec initiales */}
        <div
          className={`
            w-8 h-8 rounded-full
            ${avatarColor}
            flex items-center justify-center
            text-white text-xs font-semibold
          `}
        >
          {initials}
        </div>

        {/* Nom (caché sur mobile) */}
        <span className="hidden sm:inline text-sm text-gray-700 font-medium max-w-[100px] truncate">
          {name}
        </span>

        {/* Chevron */}
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Menu dropdown */}
      {isOpen && (
        <div
          className="
            absolute right-0 top-full mt-2
            w-48 py-1
            bg-white rounded-xl
            shadow-lg border border-gray-200
            z-50
          "
        >
          {/* Email affiché en petit */}
          <div className="px-4 py-2 border-b border-gray-100">
            <p className="text-xs text-gray-400 truncate">{user.email}</p>
          </div>

          {/* Lien Mon profil */}
          <Link
            href="/profile"
            onClick={() => setIsOpen(false)}
            className="
              flex items-center gap-3 px-4 py-2.5
              text-sm text-gray-700
              hover:bg-gray-50
              transition-colors
            "
          >
            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            Mon profil
          </Link>

          {/* Bouton Déconnexion */}
          <button
            onClick={() => {
              setIsOpen(false);
              signOut();
            }}
            className="
              w-full flex items-center gap-3 px-4 py-2.5
              text-sm text-red-600
              hover:bg-red-50
              transition-colors
              cursor-pointer
            "
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}
