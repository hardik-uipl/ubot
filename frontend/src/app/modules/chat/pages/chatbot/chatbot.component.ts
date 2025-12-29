import { Component, ViewChild, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { map } from 'rxjs/operators';
import { ChatService, ChatMessage, ChatHistory } from '../../services/chat.service';
import { ChatStateService } from '../../services/chat-state.service';
import { HistoryService } from '../../services/history.service';
import { StreamHandlerService } from '../../services/stream-handler.service';
import { NavbarComponent } from '../../../../core/layouts/navbar/navbar.component';
import { SidebarComponent } from '../../../../core/layouts/sidebar/sidebar.component';
import { ChatComponent } from '../../components/chat/chat.component';
import { ToastComponent } from '../../../../shared/components/toast/toast.component';
import { environment } from '../../../../../environments/environment';

@Component({
  selector: 'app-chatbot',
  standalone: true,
  imports: [CommonModule, SidebarComponent, ChatComponent, ToastComponent, NavbarComponent],
  templateUrl: './chatbot.component.html',
  styleUrls: ['./chatbot.component.css'],
})
export class ChatbotComponent implements OnInit, OnDestroy {
  @ViewChild(ChatComponent) chatComponent!: ChatComponent;

  messages: ChatMessage[] = [];
  isLoading = false;
  loadingMessage = 'AI is thinking...';
  activeChatId = '';
  showMobileSidebar = false;

  username = localStorage.getItem('userId') || '';
  islogin = true;
  isLoadingHistory = false;
  chatHistory: ChatHistory[] = [];
  private subscriptions = new Subscription();

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private chatService: ChatService,
    private chatStateService: ChatStateService,
    private historyService: HistoryService,
    private streamHandler: StreamHandlerService
  ) {}

  ngOnInit() {
    this.subscriptions.add(
      this.chatStateService.chatHistory$.subscribe((history) => {
        this.chatHistory = history;
      })
    );

    this.subscriptions.add(
      this.chatStateService.activeChatId$.subscribe((chatId) => {
        this.activeChatId = chatId;
      })
    );

    this.subscriptions.add(
      this.chatStateService.messages$.subscribe((messages) => {
        this.messages = messages;
      })
    );

    this.subscriptions.add(
      this.chatStateService.loading$.subscribe((loading) => {
        this.isLoadingHistory = loading;
      })
    );

    this.subscriptions.add(
      this.route.params.subscribe((params) => {
        const chatId = params['chatId'];
        if (chatId && chatId !== this.activeChatId) {
          // Only load if it's a different chat
          this.loadChat(chatId);
        } else if (!chatId) {
          this.loadDefaultChat();
        }
      })
    );

    // History is loaded by chat-state service automatically
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }

  private loadDefaultChat() {
    if (this.chatHistory.length > 0) {
      this.chatStateService.loadChat(this.chatHistory[0].id);
    } else {
      this.createNewChat();
    }
  }
  onSendMessage(messageData: { message: string; files?: any[] }) {
    if (!this.activeChatId || this.isLoading) return;

    this.isLoading = true;
    this.loadingMessage = 'Sending query...';

    const isNewChat = this.activeChatId === 'new' || this.messages.length === 0;
    const conversationId = isNewChat ? '' : this.activeChatId;
    const sessionId = this.generateSessionId(conversationId || 'new');
    const timestamp = Date.now();

    const userMessage: ChatMessage = {
      id: `user_${timestamp}`,
      role: 'Human',
      content: messageData.message,
      sessionId,
      questionid: 0,
      attachment: messageData.files?.[0] ? {
        fileName: messageData.files[0].name,
        fileType: messageData.files[0].type,
        fileSize: messageData.files[0].size,
        fileData: messageData.files[0].base64
      } : undefined
    };

    const assistantMessage: ChatMessage = {
      id: `assistant_${timestamp + 1}`,
      role: 'Assistant',
      content: '',
      sessionId,
      questionid: 0
    };

    this.chatStateService.addMessage(this.activeChatId, userMessage);
    this.chatStateService.addMessage(this.activeChatId, assistantMessage);

    const handler = environment.streamingEnabled ? this.handleStreamingResponse : this.handleRegularResponse;
    handler.call(this, messageData.message, sessionId, assistantMessage.id, conversationId, messageData.files);
  }

  private handleStreamingResponse(query: string, sessionId: string, assistantMessageId: string, conversationId: string = '', files?: any[]) {
    let content = '';
    let convId = conversationId;
    let hasReceivedFirstChunk = false;
    let updateTimer: any = null;
    let pendingContent = '';
    const UPDATE_INTERVAL = 50; // Update UI every 50ms for smoother streaming

    // Buffered update function
    const flushPendingContent = () => {
      if (pendingContent) {
        content += pendingContent;
        this.chatStateService.updateMessageContent(this.activeChatId, assistantMessageId, content);
        pendingContent = '';
      }
    };

    this.subscriptions.add(
      this.chatService.sendStreamingMessage(query, sessionId, assistantMessageId, conversationId, files?.[0])
        .subscribe({
          next: (res) => {
            if (res.data?.trim()) {
              // Update loading message when first chunk arrives
              if (!hasReceivedFirstChunk) {
                this.loadingMessage = 'Responding...';
                hasReceivedFirstChunk = true;
              }

              const { metadata, chunks } = this.chatService.parseStreamingChunks(res.data);

              if (metadata?.questionId) {
                this.chatStateService.updateMessageQuestionId(this.activeChatId, assistantMessageId, metadata.questionId);
              }

              if (metadata?.conversationId && !convId) {
                convId = String(metadata.conversationId);
                this.chatStateService.updateChatId(this.activeChatId, convId);
                this.activeChatId = convId;
                this.router.navigate(['/chat', convId], { replaceUrl: true });
              }

              chunks.forEach(c => {
                if (c.response) {
                  // Buffer the content instead of updating immediately
                  pendingContent += c.response;

                  // Schedule a buffered update
                  if (!updateTimer) {
                    updateTimer = setTimeout(() => {
                      flushPendingContent();
                      updateTimer = null;
                    }, UPDATE_INTERVAL);
                  }
                }

                // Update token usage if present
                if (c.tokenUsage) {
                  console.log('🎯 Updating token usage for message:', assistantMessageId, c.tokenUsage);
                  this.chatStateService.updateMessageTokenUsage(this.activeChatId, assistantMessageId, c.tokenUsage);
                }
              });
            }

            if (res.done) {
              // Flush any remaining content
              if (updateTimer) {
                clearTimeout(updateTimer);
                updateTimer = null;
              }
              flushPendingContent();

              this.isLoading = false;
              this.loadingMessage = 'AI is thinking...';
              this.chatComponent?.focusInput();
            }
          },
          error: () => {
            if (updateTimer) {
              clearTimeout(updateTimer);
            }
            this.chatStateService.updateMessageContent(this.activeChatId, assistantMessageId, 'Error: Failed to get response');
            this.isLoading = false;
            this.loadingMessage = 'AI is thinking...';
            this.chatComponent?.focusInput();
          }
        })
    );
  }

  private handleRegularResponse(sessionId: string, query: string, conversationId: string, assistantMessageId: string, files?: any[]) {
    this.historyService.sendQuery(sessionId, query, Date.now().toString(), conversationId).subscribe({
      next: (res: any) => {
        if (!conversationId && res.conversationId) {
          this.chatStateService.updateChatId(this.activeChatId, res.conversationId);
          this.activeChatId = res.conversationId;
          this.router.navigate(['/chat', res.conversationId], { replaceUrl: true });
        }

        this.chatStateService.updateMessageContent(this.activeChatId, assistantMessageId, res.answer || JSON.stringify(res));
        if (res.questionId) {
          this.chatStateService.updateMessageQuestionId(this.activeChatId, assistantMessageId, res.questionId);
        }

        this.isLoading = false;
        this.loadingMessage = 'AI is thinking...';
        this.chatComponent?.focusInput();
      },
      error: () => {
        this.chatStateService.updateMessageContent(this.activeChatId, assistantMessageId, 'Error: Failed to get response');
        this.isLoading = false;
        this.loadingMessage = 'AI is thinking...';
        this.chatComponent?.focusInput();
      }
    });
  }

  private generateSessionId(chatId: string): string {
    return `session_${chatId}_${Date.now()}`;
  }

  createNewChat() {
    this.chatStateService.createNewChat('new');
    this.router.navigate(['/chat/new']);
  }

  loadChat(chatId: string) {
    this.chatStateService.loadChat(chatId);
    // Only navigate if we're not already on this route
    if (this.route.snapshot.params['chatId'] !== chatId) {
      this.router.navigate(['/chat', chatId]);
    }
  }

  loadConversation(conversation: any) {
    this.loadChat(conversation.conversationid);
  }

  onDeleteChat(chatId: string) {
    this.chatStateService.deleteConversationFromApi(chatId);
  }

  logout() {
    localStorage.clear();
    this.router.navigate(['/login']);
  }

  toggleMobileSidebar() {
    this.showMobileSidebar = !this.showMobileSidebar;
  }



  onLogoutClick(event: Event) {
    event.preventDefault();
    this.logout();
  }
}
