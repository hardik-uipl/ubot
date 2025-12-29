import {
  Component,
  ViewChild,
  ElementRef,
  AfterViewChecked,
  OnChanges,
  OnInit,
  Input,
  Output,
  EventEmitter,
  SimpleChanges,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ChatMessage } from '../../services/chat.service';
import { HistoryService } from '../../services/history.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ImageHandlerService } from '../../services/image-handler.service';
import { MarkdownService } from '../../../../core/services/markdown.service';
import { StreamingChatService, FileValidationResult } from '../../services/streaming-chat.service';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './chat.component.html',
  styleUrls: ['./chat.component.css'],
})
export class ChatComponent implements OnInit, AfterViewChecked, OnChanges {
  @ViewChild('messagesContainer') private messagesContainer!: ElementRef;
  @ViewChild('messageInput') private messageInput!: ElementRef;

  @Input() messages: ChatMessage[] = [];
  @Input() isLoading: boolean = false;
  @Input() loadingMessage: string = 'AI is thinking...';
  @Input() conversationId: string = '';
  @Input() userId: string = '';
  @Output() sendMessage = new EventEmitter<{ message: string, files?: any[] }>();


  constructor(
    private historyService: HistoryService,
    private toastService: ToastService,
    private imageHandler: ImageHandlerService,
    private markdownService: MarkdownService,
    public streamingChatService: StreamingChatService
  ) { }
  query = '';
  selectedFiles: File[] = [];
  feedbackSubmitted: { [messageId: string]: boolean } = {};
  copyStates: { [key: string]: 'idle' | 'loading' | 'copied' } = {};
  private shouldScroll = false;
  imagePreviewUrl: string | null = null;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['messages']) {
      // Only scroll if it's a new message, not just content update
      const previousMessages = changes['messages'].previousValue || [];
      const currentMessages = changes['messages'].currentValue || [];

      // Scroll only if message count changed or loading state changed
      if (previousMessages.length !== currentMessages.length || changes['isLoading']) {
        this.shouldScroll = true;
      } else {
        // For streaming updates, scroll only if user is near bottom
        this.shouldScroll = this.isNearBottom();
      }

      this.messages.forEach(msg => {
        if (msg.feedback) {
          this.feedbackSubmitted[msg.id] = true;
        }
        // Debug: Log token usage
        if (msg.tokenUsage) {
          console.log('💬 Message has token usage:', msg.id, msg.tokenUsage);
        }
      });
    } else if (changes['isLoading']) {
      this.shouldScroll = true;
    }
  }

  private isNearBottom(): boolean {
    try {
      const container = this.messagesContainer.nativeElement;
      const threshold = 150; // pixels from bottom
      const position = container.scrollTop + container.clientHeight;
      const height = container.scrollHeight;
      return height - position < threshold;
    } catch {
      return true;
    }
  }

  ngOnInit() {
    // Setup global code copy handler
    (window as any).handleCodeCopy = (button: HTMLButtonElement, code: string) => {
      const btnId = button.id;
      this.copyStates[btnId] = 'loading';
      
      // Update button UI
      const icon = button.querySelector('i');
      if (icon) {
        icon.className = 'bi bi-hourglass-split';
      }
      
      navigator.clipboard.writeText(code).then(() => {
        this.copyStates[btnId] = 'copied';
        if (icon) {
          icon.className = 'bi bi-check2-circle';
        }
        this.toastService.show('Code copied to clipboard!', 'success');
        
        // Reset after 3 seconds
        setTimeout(() => {
          this.copyStates[btnId] = 'idle';
          if (icon) {
            icon.className = 'bi bi-copy';
          }
        }, 3000);
      }).catch(() => {
        this.copyStates[btnId] = 'idle';
        if (icon) {
          icon.className = 'bi bi-copy';
        }
        this.toastService.show('Failed to copy code', 'error');
      });
    };
  }

  async onSendMessage() {
    if (!this.query.trim() && this.selectedFiles.length == 0) return;

    let validFiles: any[] = [];

    // Process files if any are selected
    if (this.selectedFiles.length > 0) {
      try {



        const validationResults = await this.streamingChatService.validateAndConvertMultipleFiles(this.selectedFiles);

        // Check for validation errors
        const errors = validationResults.filter(result => !result.isValid);
        if (errors.length > 0) {
          errors.forEach(error => {
            this.toastService.show(`File error: ${error.error}`, 'error');
          });
          return;
        }

        // Extract valid files
        validFiles = validationResults
          .filter(result => result.isValid && result.file)
          .map(result => result.file);

        this.toastService.show(`${validFiles.length} file(s) attached successfully`, 'success');
      } catch (error) {
        this.toastService.show('Error processing files', 'error');
        return;
      }
    }

    // Emit message with files
    this.sendMessage.emit({
      message: this.query,
      files: validFiles.length > 0 ? validFiles : undefined
    });

    this.query = '';
    this.selectedFiles = []; // Clear selected files after sending
    this.shouldScroll = true;
  }
  toggleLike(index: number, questionid: number, sentiment: string) {
    const message = this.messages[index];
    if (!message) return;

    const newSentiment = message.sentiment === 'positive' ? '' : 'positive';


    this.historyService
      .sendsentiment(index, this.conversationId, questionid, newSentiment || sentiment)
      .subscribe({
        next: (response) => {
          console.log(response);
          // Update message sentiment
          message.sentiment = newSentiment;

          if (newSentiment === 'positive') {
            this.toastService.show('Thank you for your positive feedback!', 'success');
          } else {
            this.toastService.show('Feedback removed', 'info');
          }
        },
        error: (error) => {
          console.error('Error sending sentiment:', error);
          this.toastService.show('Failed to send feedback. Please try again.', 'error');
        }
      });
  }

  toggleDislike(index: number, questionid: number, sentiment: string) {
    const message = this.messages[index];
    if (!message) return;

    // Determine new sentiment state
    const newSentiment = message.sentiment === 'negative' ? '' : 'negative';

    // Send to API
    this.historyService
      .sendsentiment(index, this.conversationId, questionid, newSentiment || sentiment)
      .subscribe({
        next: (response) => {
          console.log(response);
          // Update message sentiment
          message.sentiment = newSentiment;

          if (newSentiment === 'negative') {
            this.toastService.show('Thank you for your feedback!', 'success');
          } else {
            this.toastService.show('Feedback removed', 'info');
          }
        },
        error: (error) => {
          console.error('Error sending sentiment:', error);
          this.toastService.show('Failed to send feedback. Please try again.', 'error');
        }
      });
  }

  private formattedCache = new Map<string, string>();

  formatMessage(content: string): string {
    // Ensure content is a string
    if (typeof content !== 'string') {
      content = String(content || '');
    }

    // Check cache first to avoid re-parsing
    const cached = this.formattedCache.get(content);
    if (cached !== undefined) {
      return cached;
    }

    // First process markdown
    let formatted = this.markdownService.parseMarkdown(content);

    // Then process images (this handles markdown images too)
    formatted = this.imageHandler.processImages(formatted);

    // Cache the result (limit cache size to prevent memory issues)
    if (this.formattedCache.size > 100) {
      const firstKey = this.formattedCache.keys().next().value;
      if (firstKey !== undefined) {
        this.formattedCache.delete(firstKey);
      }
    }
    this.formattedCache.set(content, formatted);

    return formatted;
  }



  ngAfterViewChecked() {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  private scrollToBottom(): void {
    try {
      const container = this.messagesContainer.nativeElement;
      // Use smooth scrolling for better UX during streaming
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth'
      });
    } catch (err) { }
  }

  focusInput(): void {
    setTimeout(() => {
      try {
        this.messageInput.nativeElement.focus();
      } catch (err) { }
    }, 100);
  }

  sendSuggestion(suggestion: string) {
    this.sendMessage.emit({ message: suggestion });
  }

  onSubmitFeedback(feedback: string, messageId: string) {
    if (feedback.trim()) {
      const message = this.messages.find(m => m.id === messageId);
      if (!message) return;

      const questionid = message.questionid || 0;

      this.historyService.sendFeedback(questionid, feedback.trim(), this.conversationId, this.userId).subscribe({
        next: (response) => {
          console.log('Feedback sent successfully:', response);
          message.feedback = feedback.trim();
          this.feedbackSubmitted[messageId] = true;
          this.toastService.show('Feedback submitted successfully!', 'success');
        },
        error: (error) => {
          console.error('Error sending feedback:', error);
          this.toastService.show('Failed to submit feedback. Please try again.', 'error');
        }
      });
    } else {
      this.toastService.show('Please enter some feedback before submitting.', 'warning');
    }
  }

  async onFileSelect(event: any) {
    const files = Array.from(event.target.files) as File[];

    if (files.length === 0) return;
    if (this.selectedFiles.length > 0) {
      this.toastService.show(`Only 1 File is supported `, 'error');
      return
    }
    // Only take the first file since we only allow single file upload
    const file = files[0];

    const validationResult = await this.streamingChatService.validateAndConvertFile(file);

    if (validationResult.isValid) {
      // Replace any existing file with the new one (single file only)
      this.selectedFiles = [file];
      this.toastService.show(`${file.name} is uploaded successfully`, 'success');
    } else {
      this.toastService.show(`${file.name}: ${validationResult.error}`, 'error');
    }

    event.target.value = '';
  }

  removeFile(index: number) {
    this.selectedFiles.splice(index, 1);
  }

  isImage(file: File): boolean {
    return file.type.startsWith('image/');
  }

  getFilePreview(file: File): string {
    return URL.createObjectURL(file);
  }

  getFileName(name: string): string {
    return name.length > 8 ? name.substring(0, 8) + '...' : name;
  }

  hasStreamingMessage(): boolean {
    // Check if the last message is an assistant message with empty or partial content
    if (this.messages.length === 0) return false;
    const lastMessage = this.messages[this.messages.length - 1];
    return lastMessage.role === 'Assistant' && this.isLoading;
  }

  getSupportedFileTypesAccept(): string {
    // Convert MIME types to file input accept format
    const types = this.streamingChatService.getSupportedFileTypes();
    const extensions = [
      '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg',
      '.pdf', '.txt', '.csv', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
      '.js', '.ts', '.html', '.css', '.json', '.xml'
    ];
    return [...types, ...extensions].join(',');
  }

  openImagePreview(imageUrl: string) {
    this.imagePreviewUrl = imageUrl;
  }

  closeImagePreview() {
    this.imagePreviewUrl = null;
  }

  copyToClipboard(text: string, messageId: string) {
    const copyKey = `msg-${messageId}`;
    this.copyStates[copyKey] = 'loading';
    
    navigator.clipboard.writeText(text).then(() => {
      this.copyStates[copyKey] = 'copied';
      this.toastService.show('Copied to clipboard!', 'success');
      
      // Reset after 3 seconds
      setTimeout(() => {
        this.copyStates[copyKey] = 'idle';
      }, 3000);
    }).catch(() => {
      this.copyStates[copyKey] = 'idle';
      this.toastService.show('Failed to copy', 'error');
    });
  }

  getCopyIcon(messageId: string): string {
    const copyKey = `msg-${messageId}`;
    const state = this.copyStates[copyKey] || 'idle';
    
    switch (state) {
      case 'loading':
        return 'bi bi-hourglass-split';
      case 'copied':
        return 'bi bi-check2-circle';
      default:
        return 'bi bi-copy';
    }
  }

}
