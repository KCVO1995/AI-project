import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { ArkService } from '../ai/ark.service';

interface CreateConversationDto {
  userId: string;
  title?: string;
}

interface SendMessageDto {
  content: string;
}

export interface ConversationWithMessages {
  id: string;
  title: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  messages: Array<{
    id: string;
    role: string;
    content: string;
    createdAt: Date;
  }>;
}

@Injectable()
export class ChatService {
  constructor(
    private prisma: PrismaService,
    private arkService: ArkService,
  ) {}

  async createConversation(data: CreateConversationDto): Promise<ConversationWithMessages> {
    return this.prisma.conversation.create({
      data: {
        userId: data.userId,
        title: data.title || '新对话',
      },
      include: {
        messages: {
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    });
  }

  async getConversations(userId: string): Promise<ConversationWithMessages[]> {
    return this.prisma.conversation.findMany({
      where: { userId },
      include: {
        messages: {
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });
  }

  async getConversation(id: string, userId: string): Promise<ConversationWithMessages> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id, userId },
      include: {
        messages: {
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation;
  }

  async deleteConversation(id: string, userId: string): Promise<void> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id, userId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    await this.prisma.conversation.delete({
      where: { id },
    });
  }

  async updateConversationTitle(id: string, userId: string, title: string): Promise<ConversationWithMessages> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id, userId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return this.prisma.conversation.update({
      where: { id },
      data: { title },
      include: {
        messages: {
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    });
  }

  async sendMessage(conversationId: string, userId: string, data: SendMessageDto): Promise<{ userMessage: any; assistantMessage: any }> {
    const conversation = await this.getConversation(conversationId, userId);

    // Save user message
    const userMessage = await this.prisma.message.create({
      data: {
        role: 'user',
        content: data.content,
        conversationId,
      },
    });

    // Build message history for AI (filter out empty messages)
    const messages = conversation.messages
      .filter(msg => msg.content && msg.content.trim().length > 0)
      .map(msg => ({
        role: msg.role as 'user' | 'assistant' | 'system',
        content: [{ type: 'input_text' as const, text: msg.content }],
      }));

    // Add current user message
    messages.push({
      role: 'user',
      content: [{ type: 'input_text', text: data.content }],
    });

    // Get AI response
    const aiResponse = await this.arkService.chat(messages);

    // Save assistant message
    const assistantMessage = await this.prisma.message.create({
      data: {
        role: 'assistant',
        content: aiResponse,
        conversationId,
      },
    });

    // Update conversation updatedAt
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    return { userMessage, assistantMessage };
  }

  async *sendMessageStream(conversationId: string, userId: string, data: SendMessageDto): AsyncGenerator<string> {
    const conversation = await this.getConversation(conversationId, userId);

    // Save user message
    await this.prisma.message.create({
      data: {
        role: 'user',
        content: data.content,
        conversationId,
      },
    });

    // Build message history for AI (filter out empty messages)
    const messages = conversation.messages
      .filter(msg => msg.content && msg.content.trim().length > 0)
      .map(msg => ({
        role: msg.role as 'user' | 'assistant' | 'system',
        content: [{ type: 'input_text' as const, text: msg.content }],
      }));

    // Add current user message
    messages.push({
      role: 'user',
      content: [{ type: 'input_text', text: data.content }],
    });

    let fullResponse = '';

    // Stream AI response
    for await (const chunk of this.arkService.chatStream(messages)) {
      fullResponse += chunk;
      yield chunk;
    }

    // Save assistant message
    await this.prisma.message.create({
      data: {
        role: 'assistant',
        content: fullResponse,
        conversationId,
      },
    });

    // Update conversation updatedAt
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
  }
}
