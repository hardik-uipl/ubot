import { Component, Input, Output, EventEmitter, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HistoryService } from '../../../modules/chat/services/history.service';
import { ChatStateService } from '../../../modules/chat/services/chat-state.service';
import { ChatHistory } from '../../../modules/chat/services/chat.service';
import { Subscription } from 'rxjs';

interface Message {
  sentiment: string;
  createdat: string;
  questionid: string;
  question: string;
  answer: string;
  imageurl: string;
  userid: string;
  feedback: string;
}

interface Conversation {
  conversationid: string;
  conversationtitle: string;
  messages: Message[];
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css']
})
export class SidebarComponent implements OnInit, OnDestroy {
  conversations: Conversation[] = [];
  chatHistory: ChatHistory[] = [];
  isLoading = false;
  private subscriptions = new Subscription();
  searchQuery: string = '';

  @Input() activeConversationId: string = '';
  @Output() newChat = new EventEmitter<void>();
  @Output() loadConversation = new EventEmitter<Conversation>();
  @Output() deleteChat = new EventEmitter<string>();
  @Output() logout = new EventEmitter<void>();

  constructor(
    private chatStateService: ChatStateService
  ) { }

  ngOnInit() {
    // Subscribe to chat history from the state service
    this.subscriptions.add(
      this.chatStateService.chatHistory$.subscribe((history) => {
        this.chatHistory = history;
        // Convert to the format expected by the template
        this.conversations = this.convertToConversationFormat(history);
      })
    );

    // Subscribe to loading state
    this.subscriptions.add(
      this.chatStateService.loading$.subscribe((loading) => {
        this.isLoading = loading;
      })
    );
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }

  private convertToConversationFormat(chatHistory: ChatHistory[]): Conversation[] {
    return chatHistory.map(chat => ({
      conversationid: chat.id,
      conversationtitle: chat.title,
      messages: this.convertMessagesToApiFormat(chat.messages)
    }));
  }

  private convertMessagesToApiFormat(messages: any[]): Message[] {
    const apiMessages: Message[] = [];

    for (let i = 0; i < messages.length; i += 2) {
      const humanMsg = messages[i];
      const assistantMsg = messages[i + 1];

      if (humanMsg && assistantMsg) {
        apiMessages.push({
          sentiment: assistantMsg.sentiment || 'neutral',
          createdat: new Date().toISOString(),
          questionid: assistantMsg.questionid?.toString() || '0',
          question: humanMsg.content,
          answer: assistantMsg.content,
          imageurl: '',
          userid: localStorage.getItem('userId') || '1',
          feedback: ''
        });
      }
    }

    return apiMessages;
  }

  onNewChat() {
    this.newChat.emit();
  }

  onLoadConversation(conversation: Conversation) {
    this.loadConversation.emit(conversation);
  }

  onDeleteChat(chatId: string, event: Event) {
    event.stopPropagation();
    this.deleteChat.emit(chatId);
  }

  onLogout() {
    this.logout.emit();
  }

  filterConversations(): Conversation[] {
    if (!this.searchQuery.trim()) {
      return this.conversations;
    }
    const query = this.searchQuery.toLowerCase();
    return this.conversations.filter(conv => 
      conv.conversationtitle.toLowerCase().includes(query)
    );
  }
}