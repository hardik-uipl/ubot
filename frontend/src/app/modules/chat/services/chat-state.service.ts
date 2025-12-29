import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { map } from 'rxjs/operators';
import { ChatMessage, ChatHistory } from './chat.service';
import { HistoryService } from './history.service';
import { ToastService } from '../../../core/services/toast.service';

interface ChatState {
  conversations: ChatHistory[];
  activeId: string;
  messages: ChatMessage[];
  loading: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class ChatStateService {
  private state$ = new BehaviorSubject<ChatState>({
    conversations: [],
    activeId: '',
    messages: [],
    loading: false
  });

  chatHistory$ = this.state$.pipe(map(s => s.conversations));
  activeChatId$ = this.state$.pipe(map(s => s.activeId));
  messages$ = this.state$.pipe(map(s => s.messages));
  loading$ = this.state$.pipe(map(s => s.loading));

  private chatSessions = new Map<string, ChatMessage[]>();
  private loadingConversations = new Set<string>();

  constructor(
    private historyService: HistoryService,
    private toastService: ToastService
  ) {
    this.initializeDefaultChats();
  }

  private initializeDefaultChats() {
    this.loadApiHistory();
  }

  private updateState(updates: Partial<ChatState>) {
    this.state$.next({ ...this.state$.value, ...updates });
  }

  ensureChatExists(chatId: string): boolean {
    const { conversations } = this.state$.value;
    if (conversations.find(c => c.id === chatId)) return false;

    this.chatSessions.set(chatId, []);
    this.updateState({
      conversations: [{ id: chatId, title: 'New Chat', messages: [] }, ...conversations]
    });
    return true;
  }

  private loadApiHistory(): void {
    this.updateState({ loading: true });

    this.historyService.getConversationList('123').subscribe({
      next: (response) => {
        const convs = response[0]?.conversations || response?.conversations || response || [];
        const conversations = convs.map((c: any) => ({
          id: c.conversation_id,
          title: c.Title || 'Conversation',
          messages: []
        }));
        this.updateState({ conversations, loading: false });
      },
      error: () => this.updateState({ loading: false })
    });
  }

  private loadConversationMessages(conversationId: string): void {
    if (this.loadingConversations.has(conversationId)) return;

    this.loadingConversations.add(conversationId);
    this.updateState({ loading: true });

    this.historyService.getConversationMessages('123', conversationId).subscribe({
      next: (response) => {
        const apiMsgs = response[0]?.messages || response?.messages || [];
        const messages: ChatMessage[] = [];

        apiMsgs.forEach((msg: any, i: number) => {
          const sessionId = `session_${conversationId}`;
          if (msg.question) {
            messages.push({
              id: `human_${conversationId}_${i}`,
              role: 'Human',
              content: msg.question,
              sessionId,
              questionid: 0
            });
          }
          if (msg.answer) {
            messages.push({
              id: `assistant_${conversationId}_${i}`,
              role: 'Assistant',
              content: msg.answer,
              sessionId,
              questionid: parseInt(msg.questionid) || 0,
              sentiment: msg.sentiment?.toLowerCase() || '',
              feedback: msg.feedback || ''
            });
          }
        });

        this.chatSessions.set(conversationId, messages);
        const { conversations } = this.state$.value;
        this.updateState({
          conversations: conversations.map(c => c.id === conversationId ? { ...c, messages } : c),
          messages,
          loading: false
        });
        this.loadingConversations.delete(conversationId);
      },
      error: () => {
        this.loadingConversations.delete(conversationId);
        this.updateState({ loading: false });
      }
    });
  }

  createNewChat(chatId: string): void {
    this.chatSessions.set(chatId, []);
    this.updateState({ activeId: chatId, messages: [] });
  }

  loadChat(chatId: string): void {
    if (chatId === 'new') {
      this.updateState({ activeId: chatId, messages: this.chatSessions.get(chatId) || [] });
    } else {
      this.ensureChatExists(chatId);
      this.updateState({ activeId: chatId });
      this.loadConversationMessages(chatId);
    }
  }

  addMessage(chatId: string, message: ChatMessage): void {
    const { activeId, messages, conversations } = this.state$.value;
    if (chatId !== activeId) return;

    const updatedMessages = [...messages, message];
    this.chatSessions.set(chatId, updatedMessages);

    const firstUserMsg = updatedMessages.find(m => m.role === 'Human');
    const updatedConvs = conversations.map(c => {
      if (c.id === chatId) {
        const title = firstUserMsg && c.title === 'New Chat'
          ? firstUserMsg.content.substring(0, 30) + '...'
          : c.title;
        return { ...c, messages: updatedMessages, title };
      }
      return c;
    });

    this.updateState({ messages: updatedMessages, conversations: updatedConvs });
  }

  deleteChat(chatId: string): void {
    this.updateState({ loading: true });
    const { conversations, activeId } = this.state$.value;
    if (conversations.length <= 1) return;

    const updated = conversations.filter(c => c.id !== chatId);
    this.chatSessions.delete(chatId);
    this.updateState({ conversations: updated });

    if (activeId === chatId && updated.length > 0) {
      this.loadChat(updated[0].id);
    }
    this.updateState({ loading: false });

  }

  updateChatId(oldChatId: string, newChatId: string): void {
    const messages = this.chatSessions.get(oldChatId) || [];
    this.chatSessions.set(newChatId, messages);
    this.chatSessions.delete(oldChatId);

    const { conversations } = this.state$.value;
    const existing = conversations.find(c => c.id === oldChatId);

    const updated = existing
      ? conversations.map(c => c.id === oldChatId ? { ...c, id: newChatId } : c)
      : [{
        id: newChatId,
        title: messages.find(m => m.role === 'Human')?.content.substring(0, 30) + '...' || 'New Chat',
        messages
      }, ...conversations];

    this.updateState({ conversations: updated, activeId: newChatId });
  }

  updateMessageContent(chatId: string, messageId: string, content: string): void {
    this.updateMessage(chatId, messageId, { content });
  }

  updateMessageQuestionId(chatId: string, messageId: string, questionid: number): void {
    this.updateMessage(chatId, messageId, { questionid });
  }

  updateMessageTokenUsage(chatId: string, messageId: string, tokenUsage: { inputTokens: number; outputTokens: number; totalTokens: number }): void {
    this.updateMessage(chatId, messageId, { tokenUsage });
  }

  private updateMessage(chatId: string, messageId: string, updates: Partial<ChatMessage>): void {
    const { activeId, messages, conversations } = this.state$.value;
    if (chatId !== activeId) return;

    const updatedMessages = messages.map(m => m.id === messageId ? { ...m, ...updates } : m);
    this.chatSessions.set(chatId, updatedMessages);

    const updatedConvs = conversations.map(c => c.id === chatId ? { ...c, messages: updatedMessages } : c);
    this.updateState({ messages: updatedMessages, conversations: updatedConvs });
  }

  deleteConversationFromApi(chatId: string): void {
    this.historyService.deleteConversation('123', chatId).subscribe({
      next: () => {
        this.deleteChat(chatId);
        this.toastService.show('Conversation deleted successfully', 'success');
      },
      error: () => this.toastService.show('Failed to delete conversation', 'error')
    });
  }
}
