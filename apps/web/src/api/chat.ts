import request from '@/utils/request';
import type { Conversation, SendMessageResponse } from '@/types';

export interface CreateConversationData {
  title?: string;
}

export interface SendMessageData {
  content: string;
}

export interface UpdateTitleData {
  title: string;
}

export const chatApi = {
  getConversations(): Promise<Conversation[]> {
    return request.get('/chat/conversations');
  },

  getConversation(id: string): Promise<Conversation> {
    return request.get(`/chat/conversations/${id}`);
  },

  createConversation(data?: CreateConversationData): Promise<Conversation> {
    return request.post('/chat/conversations', data || {});
  },

  deleteConversation(id: string): Promise<{ success: boolean }> {
    return request.delete(`/chat/conversations/${id}`);
  },

  updateTitle(id: string, data: UpdateTitleData): Promise<Conversation> {
    return request.patch(`/chat/conversations/${id}/title`, data);
  },

  sendMessage(id: string, data: SendMessageData): Promise<SendMessageResponse> {
    return request.post(`/chat/conversations/${id}/messages`, data);
  },

  sendMessageStream(id: string, content: string): EventSource {
    const token = localStorage.getItem('token');
    const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
    // EventSource doesn't support custom headers, use URL with token for now
    const url = `${baseURL}/chat/conversations/${id}/messages/stream?content=${encodeURIComponent(content)}&token=${token}`;
    
    return new EventSource(url);
  },
};
