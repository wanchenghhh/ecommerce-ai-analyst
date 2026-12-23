export type Role = 'user' | 'assistant';

export type ChartType = 'line' | 'bar' | 'pie' | 'other';

export interface ChartSpec {
  id: string;
  title: string;
  type: ChartType;
  option: Record<string, unknown>;
}

export interface Source {
  id: string;
  title: string;
  dataset: string;
  content: string;
  score?: number;
}

export interface WorkflowStep {
  id: string;
  title: string;
  nodeType: string;
  status: 'running' | 'done' | 'error';
}

export type MessageStatus = 'streaming' | 'done' | 'error' | 'stopped';

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  createdAt: number;
  status: MessageStatus;
  mode: 'live' | 'demo';
  charts?: ChartSpec[];
  sources?: Source[];
  steps?: WorkflowStep[];
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  difyConversationId?: string;
}

export interface PublicConfig {
  configured: boolean;
  requiresCode: boolean;
  appName: string;
  mode: 'live' | 'unconfigured';
  maxQueryLength: number;
}
