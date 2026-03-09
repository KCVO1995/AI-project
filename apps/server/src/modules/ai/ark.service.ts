import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface ArkContent {
  type: 'input_text' | 'input_image' | 'text';
  text?: string;
  image_url?: string;
}

interface ArkMessage {
  role: 'user' | 'assistant' | 'system';
  content: ArkContent[];
}

interface ArkRequest {
  model: string;
  input: ArkMessage[];
  stream?: boolean;
}

interface ArkResponse {
  id: string;
  object: string;
  created_at: number;
  model: string;
  output: Array<{
    id?: string;
    type: 'reasoning' | 'message';
    role?: string;
    content?: Array<{
      type: string;
      text?: string;
    }>;
    summary?: Array<{
      type: string;
      text?: string;
    }>;
    status?: string;
  }>;
  usage: {
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
  };
}

@Injectable()
export class ArkService {
  private readonly logger = new Logger(ArkService.name);
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly model: string;

  constructor(private configService: ConfigService) {
    this.baseUrl = this.configService.get<string>('ark.baseUrl')!;
    this.apiKey = this.configService.get<string>('ark.apiKey')!;
    this.model = this.configService.get<string>('ark.model')!;

    if (!this.apiKey) {
      this.logger.warn('ARK_API_KEY is not set');
    }
  }

  async chat(messages: ArkMessage[]): Promise<string> {
    const requestBody = {
      model: this.model,
      input: messages,
    };
    this.logger.debug(`Sending to Ark API: ${JSON.stringify(requestBody)}`);
    
    const response = await fetch(`${this.baseUrl}/responses`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const error = await response.text();
      this.logger.error(`Ark API error: ${error}`);
      throw new Error(`Ark API error: ${response.status}`);
    }

    const data = await response.json() as ArkResponse;
    
    // Find the message output (not reasoning)
    const messageOutput = data.output.find(o => o.type === 'message');
    if (messageOutput?.content && messageOutput.content.length > 0) {
      return messageOutput.content.map(c => c.text || '').join('');
    }

    return '';
  }

  async *chatStream(messages: ArkMessage[]): AsyncGenerator<string> {
    const response = await fetch(`${this.baseUrl}/responses`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        input: messages,
        stream: true,
      } as ArkRequest),
    });

    if (!response.ok) {
      const error = await response.text();
      this.logger.error(`Ark API error: ${error}`);
      throw new Error(`Ark API error: ${response.status}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No response body');
    }

    const decoder = new TextDecoder();
    
    try {
      let currentEvent: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('event: ')) {
            currentEvent = line.slice(7).trim();
          } else if (line.startsWith('data: ')) {
            const data = line.slice(6);

            try {
              const parsed = JSON.parse(data);

              // Handle Ark API response.output_text.delta event
              if (currentEvent === 'response.output_text.delta' && parsed.delta) {
                yield parsed.delta;
              }
            } catch {
              // Ignore parse errors for incomplete chunks
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}
