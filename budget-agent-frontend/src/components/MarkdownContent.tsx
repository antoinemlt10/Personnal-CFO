'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownContentProps {
  content: string;
  className?: string;
}

export function MarkdownContent({ content, className = '' }: MarkdownContentProps) {
  return (
    <div className={`markdown-content ${className}`}>
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        // Titres
        h1: ({ children }) => (
          <h1 className="text-lg font-bold text-foreground mt-4 mb-2 first:mt-0">{children}</h1>
        ),
        h2: ({ children }) => (
          <h2 className="text-base font-bold text-foreground mt-3 mb-2 first:mt-0">{children}</h2>
        ),
        h3: ({ children }) => (
          <h3 className="text-sm font-bold text-foreground mt-2 mb-1 first:mt-0">{children}</h3>
        ),

        // Paragraphes avec meilleur espacement pour le format hybride
        p: ({ children }) => {
          // Convertit children en string pour la détection
          const content = React.Children.toArray(children).join('');
          const trimmedContent = content.trim();
          
          // Détecte les lignes avec emojis (highlights ou conseils)
          const isAdvice = /^💡/.test(trimmedContent);
          const isHighlight = /^[💰⚠️🛒📊🎯]/.test(trimmedContent);
          
          if (isAdvice) {
            // Format spécial pour les conseils avec 💡
            const adviceText = trimmedContent.replace(/^💡\s*/, '');
            return (
              <p className="text-sm leading-relaxed text-foreground mb-2.5 last:mb-0 flex items-start gap-2">
                <span className="text-base flex-shrink-0">💡</span>
                <span className="flex-1">{adviceText}</span>
              </p>
            );
          }
          
          if (isHighlight) {
            // Format pour les highlights de données (💰, ⚠️, etc.)
            return (
              <p className="text-sm leading-relaxed text-foreground mb-2 font-medium last:mb-0">
                {children}
              </p>
            );
          }
          
          // Paragraphe normal avec espacement augmenté pour séparer les sections
          return (
            <p className="text-sm leading-relaxed text-foreground mb-3 last:mb-0">{children}</p>
          );
        },

        // Listes - format simplifié sans puces pour le nouveau format
        ul: ({ children }) => (
          <ul className="text-sm text-foreground mb-3 space-y-2 last:mb-0">{children}</ul>
        ),
        ol: ({ children }) => (
          <ol className="text-sm text-foreground mb-3 space-y-2 last:mb-0">{children}</ol>
        ),
        li: ({ children }) => {
          const content = React.Children.toArray(children).join('');
          const trimmedContent = content.trim();
          // Si la ligne commence par 💡, formater comme un conseil
          if (/^💡/.test(trimmedContent)) {
            const adviceText = trimmedContent.replace(/^💡\s*/, '');
            return (
              <li className="leading-relaxed flex items-start gap-2">
                <span className="text-base flex-shrink-0">💡</span>
                <span className="flex-1">{adviceText}</span>
              </li>
            );
          }
          return <li className="leading-relaxed">{children}</li>;
        },

        // Gras et italique
        strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
        em: ({ children }) => <em className="italic">{children}</em>,

        // Code inline
        code: ({ children, className }) => {
          const isBlock = className?.includes('language-');
          if (isBlock) {
            return (
              <code className="block bg-slate-900 dark:bg-slate-950 text-slate-100 dark:text-slate-50 rounded-lg p-3 text-xs font-mono overflow-x-auto my-2">
                {children}
              </code>
            );
          }
          return (
            <code className="bg-muted text-foreground px-1.5 py-0.5 rounded text-xs font-mono">
              {children}
            </code>
          );
        },

        // Bloc de code
        pre: ({ children }) => (
          <pre className="bg-slate-900 dark:bg-slate-950 rounded-lg overflow-hidden my-2">{children}</pre>
        ),

        // Liens
        a: ({ href, children }) => (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline"
          >
            {children}
          </a>
        ),

        // Blockquote
        blockquote: ({ children }) => (
          <blockquote className="border-l-4 border-blue-300 dark:border-blue-700 pl-3 py-1 my-2 bg-blue-50 dark:bg-blue-950/30 rounded-r-lg text-sm text-foreground italic">
            {children}
          </blockquote>
        ),

        // Tableaux
        table: ({ children }) => (
          <div className="overflow-x-auto my-2">
            <table className="min-w-full text-sm border border-border rounded-lg overflow-hidden">
              {children}
            </table>
          </div>
        ),
        thead: ({ children }) => <thead className="bg-secondary">{children}</thead>,
        tbody: ({ children }) => <tbody className="divide-y divide-border">{children}</tbody>,
        tr: ({ children }) => <tr>{children}</tr>,
        th: ({ children }) => (
          <th className="px-3 py-2 text-left text-xs font-semibold text-foreground uppercase">
            {children}
          </th>
        ),
        td: ({ children }) => <td className="px-3 py-2 text-foreground">{children}</td>,

        // Séparateur
        hr: () => <hr className="my-4 border-border" />,
      }}
    >
      {content}
    </ReactMarkdown>
    </div>
  );
}
