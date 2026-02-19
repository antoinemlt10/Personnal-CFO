/**
 * Gestion de la persistance des conversations en localStorage
 * Utilisé en mode FAKE_DATA quand le backend n'a pas de DB
 */

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

export interface ConversationWithMessages extends Conversation {
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;
}

const STORAGE_KEY = 'cfo-conversations';

/**
 * Génère un titre à partir du premier message utilisateur
 */
export function generateTitleFromMessage(message: string): string {
  const trimmed = message.trim();
  if (!trimmed) return 'Nouvelle conversation';
  
  // Prend les 8 premiers mots, max 50 caractères
  const words = trimmed.split(/\s+/).slice(0, 8).join(' ');
  const title = words.length > 50 ? words.substring(0, 47) + '...' : words;
  
  return title || 'Nouvelle conversation';
}

/**
 * Récupère toutes les conversations d'un utilisateur depuis localStorage
 */
export function getConversations(userId: string): Conversation[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    
    const allConversations: Conversation[] = JSON.parse(stored);
    return allConversations
      .filter((conv) => conv.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch (error) {
    console.error('Erreur lecture conversations localStorage:', error);
    return [];
  }
}

/**
 * Sauvegarde une conversation dans localStorage
 */
export function saveConversation(conversation: Conversation): void {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const allConversations: Conversation[] = stored ? JSON.parse(stored) : [];
    
    // Trouve l'index de la conversation existante
    const index = allConversations.findIndex((c) => c.id === conversation.id);
    
    if (index >= 0) {
      // Met à jour la conversation existante
      allConversations[index] = conversation;
    } else {
      // Ajoute une nouvelle conversation
      allConversations.push(conversation);
    }
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(allConversations));
  } catch (error) {
    console.error('Erreur sauvegarde conversation localStorage:', error);
  }
}

/**
 * Met à jour le titre d'une conversation
 */
export function updateConversationTitle(conversationId: string, title: string): void {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return;
    
    const allConversations: Conversation[] = JSON.parse(stored);
    const index = allConversations.findIndex((c) => c.id === conversationId);
    
    if (index >= 0) {
      allConversations[index].title = title;
      allConversations[index].updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(allConversations));
    }
  } catch (error) {
    console.error('Erreur mise à jour titre conversation:', error);
  }
}

/**
 * Incrémente le compteur de messages d'une conversation
 */
export function incrementMessageCount(conversationId: string): void {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return;
    
    const allConversations: Conversation[] = JSON.parse(stored);
    const index = allConversations.findIndex((c) => c.id === conversationId);
    
    if (index >= 0) {
      allConversations[index].messageCount = (allConversations[index].messageCount || 0) + 1;
      allConversations[index].updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(allConversations));
    }
  } catch (error) {
    console.error('Erreur incrément compteur messages:', error);
  }
}

/**
 * Supprime une conversation
 */
export function deleteConversation(conversationId: string): void {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return;
    
    const allConversations: Conversation[] = JSON.parse(stored);
    const filtered = allConversations.filter((c) => c.id !== conversationId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    
    // Supprime aussi les messages associés
    const messagesKey = `${STORAGE_KEY}-messages-${conversationId}`;
    localStorage.removeItem(messagesKey);
  } catch (error) {
    console.error('Erreur suppression conversation:', error);
  }
}

/**
 * Sauvegarde les messages d'une conversation
 */
export function saveMessages(conversationId: string, messages: Array<{ role: 'user' | 'assistant'; content: string }>): void {
  try {
    const messagesKey = `${STORAGE_KEY}-messages-${conversationId}`;
    localStorage.setItem(messagesKey, JSON.stringify(messages));
  } catch (error) {
    console.error('Erreur sauvegarde messages:', error);
  }
}

/**
 * Récupère les messages d'une conversation
 */
export function getMessages(conversationId: string): Array<{ role: 'user' | 'assistant'; content: string }> {
  try {
    const messagesKey = `${STORAGE_KEY}-messages-${conversationId}`;
    const stored = localStorage.getItem(messagesKey);
    if (!stored) return [];
    return JSON.parse(stored);
  } catch (error) {
    console.error('Erreur récupération messages:', error);
    return [];
  }
}

/**
 * Récupère une conversation avec ses messages
 */
export function getConversationWithMessages(conversationId: string, userId: string): ConversationWithMessages | null {
  try {
    const conversations = getConversations(userId);
    const conversation = conversations.find((c) => c.id === conversationId);
    if (!conversation) return null;
    
    const messages = getMessages(conversationId);
    return {
      ...conversation,
      messages,
    };
  } catch (error) {
    console.error('Erreur récupération conversation avec messages:', error);
    return null;
  }
}
