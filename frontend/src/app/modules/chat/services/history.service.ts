import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, delay } from 'rxjs';
import { environment } from '../../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class HistoryService {
  private historyUrlnew = environment.apiUrl + 'get-conversations';
  private historyUrl = environment.apiUrl + 'get-chat-history';
  private conversationMessagesUrl = environment.apiUrl + 'get-messages';
  private deleteConversationUrl = environment.apiUrl + 'delete-conversation';
  private queryUrl = environment.apiUrl + 'query-bedrock-agent';
  private sentimenturl = environment.apiUrl + 'chatbot-storesentiment';
  private feedbackUrl = environment.apiUrl + 'store-feedback';

  constructor(private http: HttpClient) { }

  getHistory(userId: string): Observable<any> {
    // Always send user_id: "1" to API
    const payload = { user_id: '1' };
    // Don't switch to local mode - keep using API for queries
    return this.http.post(this.historyUrl, payload);
  }

  sendsentiment(

    _index: number,
    conversation_id: string,
    questionid: number,
    sentiment: string
  ): Observable<any> {
    console.log('question', questionid);

    // Always use API for sentiment
    return this.http.post(this.sentimenturl, {
      user_id: '123',
      conversation_id_question_id: `${conversation_id}_${questionid}`,
      sentiment,
    });
  }

  sendQuery(
    sessionId: string,
    query: string,
    id: string,
    conversationId: string = ''
  ): Observable<any> {
    // Always use API for queries
    return this.http.post(this.queryUrl, {
      sessionId,
      query,
      id,
      role: 'Human',
      conversationId,
    });
  }

  sendFeedback(
    questionid: number,
    feedback: string,
    conversation_id: string,
    user_id: string
  ): Observable<any> {
    const payload = {
      feedback,
      user_id: '123',
      conversation_id_question_id: `${conversation_id}_${questionid}`,
    };

    return this.http.post(this.feedbackUrl, payload, {
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }
  getConversationList(
    userId: string,
    conversationId?: string
  ): Observable<any> {
    const payload: any = { user_id: userId };
    if (conversationId) {
      payload.conversation_id = conversationId;
    }
    return this.http.post(this.historyUrlnew, payload);
  }

  getConversationMessages(
    userId: string,
    conversationId: string
  ): Observable<any> {
    return this.http.post(this.conversationMessagesUrl, {
      user_id: '123',
      conversation_id: conversationId,
    });
  }

  deleteConversation(userId: string, conversationId: string): Observable<any> {
    return this.http.post(this.deleteConversationUrl, {
      user_id: '123',
      conversation_id: conversationId
    });
  }
}
