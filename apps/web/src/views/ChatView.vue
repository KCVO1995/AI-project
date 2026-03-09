<template>
  <div class="chat-layout">
    <!-- Sidebar -->
    <div class="sidebar" :class="{ collapsed: sidebarCollapsed }">
      <div class="sidebar-header">
        <n-button type="primary" block @click="createNewConversation">
          <template #icon>
            <n-icon><add-outline /></n-icon>
          </template>
          新建对话
        </n-button>
      </div>

      <div class="conversation-list">
        <n-scrollbar>
          <div
            v-for="conv in chatStore.sortedConversations"
            :key="conv.id"
            class="conversation-item"
            :class="{ active: chatStore.currentConversation?.id === conv.id }"
            @click="selectConversation(conv)"
          >
            <n-icon class="conversation-icon">
              <chatbubble-outline />
            </n-icon>
            <span class="conversation-title">{{ conv.title }}</span>
            <n-dropdown
              :options="conversationOptions"
              trigger="click"
              @select="(key: string) => handleConversationAction(key, conv)"
            >
              <n-button text class="conversation-action">
                <n-icon><ellipsis-horizontal-outline /></n-icon>
              </n-button>
            </n-dropdown>
          </div>
        </n-scrollbar>
      </div>

      <div class="sidebar-footer">
        <n-button text block @click="handleLogout">
          <template #icon>
            <n-icon><log-out-outline /></n-icon>
          </template>
          退出登录
        </n-button>
      </div>
    </div>

    <!-- Main Content -->
    <div class="main-content">
      <!-- Header -->
      <div class="chat-header">
        <n-button text class="sidebar-toggle" @click="sidebarCollapsed = !sidebarCollapsed">
          <n-icon size="24">
            <menu-outline />
          </n-icon>
        </n-button>
        <h2 class="chat-title">
          {{ chatStore.currentConversation?.title || 'AI 对话' }}
        </h2>
      </div>

      <!-- Messages -->
      <div class="messages-container" ref="messagesContainer">
        <template v-if="chatStore.currentConversation">
          <div
            v-for="message in chatStore.currentConversation.messages"
            :key="message.id"
            class="message"
            :class="message.role"
          >
            <div class="message-avatar">
              <n-avatar v-if="message.role === 'user'" :size="40">
                {{ authStore.user?.name?.[0] || 'U' }}
              </n-avatar>
              <n-avatar v-else :size="40" style="background: #10a37f">
                AI
              </n-avatar>
            </div>
            <div class="message-content">
              <div class="message-text">{{ message.content }}</div>
              <div class="message-time">
                {{ formatTime(message.createdAt) }}
              </div>
            </div>
          </div>

          <!-- Streaming message -->
          <div v-if="chatStore.streaming" class="message assistant">
            <div class="message-avatar">
              <n-avatar :size="40" style="background: #10a37f">
                AI
              </n-avatar>
            </div>
            <div class="message-content">
              <div class="message-text">{{ chatStore.streamContent }}</div>
              <n-spin size="small" />
            </div>
          </div>
        </template>

        <div v-else class="empty-state">
          <n-empty description="选择一个对话或创建新对话">
            <template #extra>
              <n-button type="primary" @click="createNewConversation">
                新建对话
              </n-button>
            </template>
          </n-empty>
        </div>
      </div>

      <!-- Input Area -->
      <div v-if="chatStore.currentConversation" class="input-area">
        <n-input
          v-model:value="inputMessage"
          type="textarea"
          :rows="3"
          placeholder="输入消息..."
          :disabled="chatStore.sending || chatStore.streaming"
          @keyup.enter.prevent="handleSend"
        />
        <n-button
          type="primary"
          size="large"
          :loading="chatStore.sending || chatStore.streaming"
          :disabled="!inputMessage.trim()"
          @click="handleSend"
        >
          <template #icon>
            <n-icon><send-outline /></n-icon>
          </template>
          发送
        </n-button>
      </div>
    </div>
  </div>

  <!-- Rename Modal -->
  <n-modal v-model:show="showRenameModal" title="重命名对话" preset="dialog">
    <n-input v-model:value="renameTitle" placeholder="输入新标题" />
    <template #action>
      <n-button @click="showRenameModal = false">取消</n-button>
      <n-button type="primary" @click="confirmRename">确定</n-button>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage, type DropdownOption } from 'naive-ui';
import {
  AddOutline,
  ChatbubbleOutline,
  EllipsisHorizontalOutline,
  LogOutOutline,
  MenuOutline,
  SendOutline,
} from '@vicons/ionicons5';
import { useAuthStore } from '@/stores/auth';
import { useChatStore } from '@/stores/chat';
import type { Conversation } from '@/types';

const router = useRouter();
const message = useMessage();
const authStore = useAuthStore();
const chatStore = useChatStore();

const sidebarCollapsed = ref(false);
const inputMessage = ref('');
const messagesContainer = ref<HTMLElement>();
const showRenameModal = ref(false);
const renameTitle = ref('');
const currentRenameConv = ref<Conversation | null>(null);

const conversationOptions: DropdownOption[] = [
  { label: '重命名', key: 'rename' },
  { label: '删除', key: 'delete' },
];

onMounted(async () => {
  await authStore.fetchUser();
  if (!authStore.isLoggedIn) {
    router.push('/login');
    return;
  }
  await chatStore.fetchConversations();
});

watch(
  () => chatStore.currentConversation?.messages,
  () => {
    nextTick(() => {
      scrollToBottom();
    });
  },
  { deep: true }
);

const scrollToBottom = () => {
  if (messagesContainer.value) {
    messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
  }
};

const createNewConversation = async () => {
  try {
    await chatStore.createConversation();
    message.success('创建成功');
  } catch (error: any) {
    message.error(error.message || '创建失败');
  }
};

const selectConversation = (conv: Conversation) => {
  chatStore.setCurrentConversation(conv);
};

const handleConversationAction = async (key: string, conv: Conversation) => {
  if (key === 'rename') {
    currentRenameConv.value = conv;
    renameTitle.value = conv.title;
    showRenameModal.value = true;
  } else if (key === 'delete') {
    try {
      await chatStore.deleteConversation(conv.id);
      message.success('删除成功');
    } catch (error: any) {
      message.error(error.message || '删除失败');
    }
  }
};

const confirmRename = async () => {
  if (!currentRenameConv.value || !renameTitle.value.trim()) return;
  
  try {
    await chatStore.updateTitle(currentRenameConv.value.id, renameTitle.value.trim());
    showRenameModal.value = false;
    message.success('重命名成功');
  } catch (error: any) {
    message.error(error.message || '重命名失败');
  }
};

const handleSend = async () => {
  if (!inputMessage.value.trim()) return;
  
  const content = inputMessage.value.trim();
  inputMessage.value = '';

  try {
    await chatStore.sendMessageStream(content);
  } catch (error: any) {
    message.error(error.message || '发送失败');
  }
};

const handleLogout = () => {
  authStore.logout();
  router.push('/login');
};

const formatTime = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};
</script>

<style scoped>
.chat-layout {
  display: flex;
  height: 100vh;
  overflow: hidden;
}

.sidebar {
  width: 260px;
  background: #f5f5f5;
  border-right: 1px solid #e0e0e0;
  display: flex;
  flex-direction: column;
  transition: width 0.3s;
}

.sidebar.collapsed {
  width: 0;
  overflow: hidden;
}

.sidebar-header {
  padding: 16px;
  border-bottom: 1px solid #e0e0e0;
}

.conversation-list {
  flex: 1;
  overflow: hidden;
}

.conversation-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  cursor: pointer;
  transition: background 0.2s;
}

.conversation-item:hover {
  background: #e8e8e8;
}

.conversation-item.active {
  background: #e0e0e0;
}

.conversation-icon {
  margin-right: 12px;
  color: #666;
}

.conversation-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
}

.conversation-action {
  opacity: 0;
  transition: opacity 0.2s;
}

.conversation-item:hover .conversation-action {
  opacity: 1;
}

.sidebar-footer {
  padding: 16px;
  border-top: 1px solid #e0e0e0;
}

.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #fff;
}

.chat-header {
  display: flex;
  align-items: center;
  padding: 12px 20px;
  border-bottom: 1px solid #e0e0e0;
}

.sidebar-toggle {
  margin-right: 12px;
}

.chat-title {
  margin: 0;
  font-size: 18px;
  font-weight: 500;
}

.messages-container {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.empty-state {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.message {
  display: flex;
  margin-bottom: 20px;
  gap: 12px;
}

.message.user {
  flex-direction: row-reverse;
}

.message-content {
  max-width: 70%;
  padding: 12px 16px;
  border-radius: 12px;
  background: #f5f5f5;
}

.message.user .message-content {
  background: #10a37f;
  color: white;
}

.message-text {
  line-height: 1.6;
  white-space: pre-wrap;
}

.message-time {
  font-size: 12px;
  color: #999;
  margin-top: 4px;
}

.message.user .message-time {
  color: rgba(255, 255, 255, 0.7);
}

.input-area {
  display: flex;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid #e0e0e0;
  background: #fff;
}

.input-area .n-input {
  flex: 1;
}
</style>
