import type { Conversation } from './types';

const CONVERSATIONS_KEY = 'eaa.conversations.v1';
const ACCESS_CODE_KEY = 'eaa.access_code.v1';

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Conversation => Boolean(item && typeof item === 'object'))
      .map((conv) => ({
        ...conv,
        messages: Array.isArray(conv.messages)
          ? conv.messages.map((msg) =>
              msg.status === 'streaming' ? { ...msg, status: 'stopped' as const } : msg,
            )
          : [],
      }));
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations.slice(0, 60)));
  } catch {
    /* 存储空间不足时忽略 */
  }
}

export function loadAccessCode(): string {
  try {
    return localStorage.getItem(ACCESS_CODE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveAccessCode(code: string): void {
  try {
    if (code) localStorage.setItem(ACCESS_CODE_KEY, code);
    else localStorage.removeItem(ACCESS_CODE_KEY);
  } catch {
    /* ignore */
  }
}
