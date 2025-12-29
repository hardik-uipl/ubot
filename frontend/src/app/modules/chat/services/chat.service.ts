import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { StreamingChatService, StreamingResponse, ChatStreamChunk } from './streaming-chat.service';

export interface ChatMessage {
  id: string;
  role: 'Human' | 'Assistant';
  content: string;
  sessionId: string;
  questionid: number;
  sentiment?: string;
  feedback?: string;
  file?: any[]
  attachment?: {
    fileName: string;
    fileType: string;
    fileSize: number;
    fileData: string;
  };
  tokenUsage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
}

export interface ChatHistory {
  id: string;
  title: string;
  messages: ChatMessage[];
}

@Injectable({
  providedIn: 'root',
})
export class ChatService {
  private apiUrl = environment.apiUrl;

  constructor(
    private http: HttpClient,
    private streamingChatService: StreamingChatService
  ) { }

  sendMessage(query: string, sessionId: string): Observable<any> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
    });

    const payload = {
      agentId: 'POSKWWNWKQ',
      query: query,
      agentAliasId: 'TSTALIASID',
      sessionId: sessionId,
      role: 'Human',
      file_bytes: '',
      id: Date.now(),
    };

    return this.http.post(this.apiUrl, payload, { headers });
  }

  sendFeedback(feedback: string, messageId: string): Observable<any> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
    });

    const payload = {
      feedback: feedback,
      messageId: messageId,
    };

    return this.http.post(`${this.apiUrl}/feedback`, payload, { headers });
  }




  /**
   * Send a streaming message request
   * @param query - User query
   * @param sessionId - Session ID
   * @param messageId - Message ID (optional)
   * @param conversationId - Conversation ID
   * @param file - Optional file attachment
   * @returns Observable of streaming responses
   */
  sendStreamingMessage(query: string, sessionId: string, messageId?: string, conversationId: string = '', file?: any): Observable<StreamingResponse> {
    const requestBody = this.streamingChatService.createRequestBody(
      sessionId,
      query,
      messageId || Date.now().toString(),
      'Human',
      conversationId,
      file
    );

    return this.streamingChatService.getBotResult(requestBody);
  }

  /**
   * Parse streaming chunks and extract text content
   * @param chunkData - Raw chunk data
   * @returns Object with metadata and parsed chunks
   */
  parseStreamingChunks(chunkData: string): { metadata: any; chunks: ChatStreamChunk[] } {
    return this.streamingChatService.parseStreamChunks(chunkData);
  }

}
