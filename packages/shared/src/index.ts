// Shared types for AI Chat Tool

export interface User {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Conversation {
  id: string;
  title: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  conversationId: string;
  createdAt: Date;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface CreateConversationDto {
  title?: string;
}

export interface SendMessageDto {
  content: string;
}

export interface UpdateTitleDto {
  title: string;
}

// Ark API Types
export interface ArkMessage {
  role: 'user' | 'assistant' | 'system';
  content: Array<{
    type: 'input_text' | 'input_image' | 'text';
    text?: string;
    image_url?: string;
  }>;
}

export interface ArkRequest {
  model: string;
  input: ArkMessage[];
  stream?: boolean;
}

export interface ArkResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: Array<{
        type: string;
        text?: string;
      }>;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}
