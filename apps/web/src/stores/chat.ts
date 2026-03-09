import { ref, computed } from 'vue';
import { defineStore } from 'pinia';
import { chatApi } from '@/api/chat';
import type { Conversation, Message } from '@/types';

export const useChatStore = defineStore('chat', () => {
  // State
  const conversations = ref<Conversation[]>([]);
  const currentConversation = ref<Conversation | null>(null);
  const loading = ref(false);
  const sending = ref(false);
  const streaming = ref(false);
  const streamContent = ref('');

  // Getters
  const sortedConversations = computed(() => {
    return [...conversations.value].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  });

  // Actions
  async function fetchConversations() {
    loading.value = true;
    try {
      const data = await chatApi.getConversations();
      conversations.value = data;
      return data;
    } finally {
      loading.value = false;
    }
  }

  async function fetchConversation(id: string) {
    loading.value = true;
    try {
      const data = await chatApi.getConversation(id);
      currentConversation.value = data;
      return data;
    } finally {
      loading.value = false;
    }
  }

  async function createConversation(title?: string) {
    const data = await chatApi.createConversation({ title });
    conversations.value.unshift(data);
    currentConversation.value = data;
    return data;
  }

  async function deleteConversation(id: string) {
    await chatApi.deleteConversation(id);
    conversations.value = conversations.value.filter((c) => c.id !== id);
    if (currentConversation.value?.id === id) {
      currentConversation.value = null;
    }
  }

  async function updateTitle(id: string, title: string) {
    const data = await chatApi.updateTitle(id, { title });
    const index = conversations.value.findIndex((c) => c.id === id);
    if (index !== -1) {
      conversations.value[index] = data;
    }
    if (currentConversation.value?.id === id) {
      currentConversation.value = data;
    }
    return data;
  }

  async function sendMessage(content: string) {
    if (!currentConversation.value) return;

    sending.value = true;
    try {
      const response = await chatApi.sendMessage(currentConversation.value.id, { content });
      
      // Update current conversation with new messages
      if (currentConversation.value) {
        currentConversation.value.messages.push(
          response.userMessage,
          response.assistantMessage
        );
      }

      return response;
    } finally {
      sending.value = false;
    }
  }

  async function sendMessageStream(content: string) {
    if (!currentConversation.value) return;

    streaming.value = true;
    streamContent.value = '';

    try {
      const eventSource = chatApi.sendMessageStream(currentConversation.value.id, content);

      // Add user message immediately
      const userMessage: Message = {
        id: Date.now().toString(),
        role: 'user',
        content,
        createdAt: new Date().toISOString(),
      };
      currentConversation.value?.messages.push(userMessage);

      return new Promise<Message>((resolve, reject) => {
        let assistantContent = '';

        eventSource.onmessage = (event) => {
          const data = JSON.parse(event.data);
          assistantContent += data;
          streamContent.value = assistantContent;
        };

        eventSource.onerror = () => {
          eventSource.close();
          streaming.value = false;

          // Add assistant message
          const assistantMessage: Message = {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: assistantContent,
            createdAt: new Date().toISOString(),
          };
          currentConversation.value?.messages.push(assistantMessage);

          resolve(assistantMessage);
        };

        eventSource.addEventListener('close', () => {
          eventSource.close();
          streaming.value = false;

          // Add assistant message
          const assistantMessage: Message = {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: assistantContent,
            createdAt: new Date().toISOString(),
          };
          currentConversation.value?.messages.push(assistantMessage);

          resolve(assistantMessage);
        });
      });
    } catch (error) {
      streaming.value = false;
      throw error;
    }
  }

  function setCurrentConversation(conversation: Conversation | null) {
    currentConversation.value = conversation;
  }

  return {
    conversations,
    currentConversation,
    loading,
    sending,
    streaming,
    streamContent,
    sortedConversations,
    fetchConversations,
    fetchConversation,
    createConversation,
    deleteConversation,
    updateTitle,
    sendMessage,
    sendMessageStream,
    setCurrentConversation,
  };
});
