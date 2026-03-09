import {
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  Res,
  Sse,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Response } from 'express';
import { Observable, from } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';
import { ChatService, type ConversationWithMessages } from './chat.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

class CreateConversationDto {
  @IsOptional()
  @IsString()
  title?: string;
}

class SendMessageDto {
  @IsString()
  content!: string;
}

class UpdateTitleDto {
  @IsString()
  title!: string;
}

@ApiTags('chat')
@Controller('chat')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@UsePipes(new ValidationPipe({ transform: true }))
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('conversations')
  @ApiOperation({ summary: 'Create new conversation' })
  async createConversation(
    @CurrentUser() user: { userId: string },
    @Body() data: CreateConversationDto,
  ): Promise<ConversationWithMessages> {
    return this.chatService.createConversation({
      userId: user.userId,
      title: data.title,
    });
  }

  @Get('conversations')
  @ApiOperation({ summary: 'Get all conversations' })
  async getConversations(@CurrentUser() user: { userId: string }): Promise<ConversationWithMessages[]> {
    return this.chatService.getConversations(user.userId);
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'Get conversation by ID' })
  async getConversation(
    @Param('id') id: string,
    @CurrentUser() user: { userId: string },
  ): Promise<ConversationWithMessages> {
    return this.chatService.getConversation(id, user.userId);
  }

  @Delete('conversations/:id')
  @ApiOperation({ summary: 'Delete conversation' })
  async deleteConversation(
    @Param('id') id: string,
    @CurrentUser() user: { userId: string },
  ) {
    await this.chatService.deleteConversation(id, user.userId);
    return { success: true };
  }

  @Patch('conversations/:id/title')
  @ApiOperation({ summary: 'Update conversation title' })
  async updateTitle(
    @Param('id') id: string,
    @CurrentUser() user: { userId: string },
    @Body() data: UpdateTitleDto,
  ): Promise<ConversationWithMessages> {
    return this.chatService.updateConversationTitle(id, user.userId, data.title);
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Send message' })
  async sendMessage(
    @Param('id') id: string,
    @CurrentUser() user: { userId: string },
    @Body() data: SendMessageDto,
  ) {
    return this.chatService.sendMessage(id, user.userId, data);
  }

  @Sse('conversations/:id/messages/stream')
  @ApiOperation({ summary: 'Send message with streaming response' })
  sendMessageStream(
    @Param('id') id: string,
    @CurrentUser() user: { userId: string },
    @Query('content') content: string,
  ): Observable<{ data: string }> {
    const stream = this.chatService.sendMessageStream(id, user.userId, { content });
    return from(this.streamToAsyncIterator(stream)).pipe(
      map(chunk => ({ data: JSON.stringify(chunk) })),
    );
  }

  private async *streamToAsyncIterator(stream: AsyncGenerator<string>): AsyncGenerator<string> {
    for await (const chunk of stream) {
      yield chunk;
    }
  }
}
