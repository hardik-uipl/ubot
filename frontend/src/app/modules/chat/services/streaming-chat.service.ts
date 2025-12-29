import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface StreamingResponse {
  data: string;
  done: boolean;
}

export interface ChatStreamChunk {
  response: string;
  id: number;
  responseTime: string;
  sessionId?: number;
  tokenUsage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
}

export interface StreamMetadata {
  user_id: number;
  questionId: number;
  conversationId: string | number;
}

export interface FileUpload {
  name: string;
  type: string;
  size: number;
  base64: string;
}

export interface FileValidationResult {
  isValid: boolean;
  error?: string;
  file?: FileUpload;
}

@Injectable({
  providedIn: 'root',
})
export class StreamingChatService {
  private baseUrl = environment.baseUrlAI;

  constructor() {}

  /**
   * Send a streaming chat request using POST method
   * @param requestBody - Request body with sessionId, query, id, role
   * @returns Observable of streaming responses
   */
  getBotResult(requestBody: any): Observable<StreamingResponse> {
    console.group();
    console.log('🚀 Streaming request start');

    const token = this.getAuthToken();
    const headers: any = {
      'Content-Type': 'application/json',
    };

    // if (token) {
    //   headers['Authorization'] = `Bearer ${token}`;
    // }

    console.log('📋 Request body:', requestBody);

    // Determine endpoint based on whether filedata is present
    const endpoint = this.baseUrl;

    let observable = new Observable<StreamingResponse>((subscriber) => {
      console.log('🔄 Starting POST request to:', endpoint);

      fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
      })
        .then((response) => {
          console.group();
          console.log('📡 Response received, status:', response.status);

          if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
          }

          const stream = response.body;
          if (!stream) {
            throw new Error('No response body stream available');
          }

          const reader = stream.getReader();
          if (!reader) {
            console.log('❌ Failed to get reader from response body');
            throw new Error('Failed to get reader from response body');
          }

          console.log('✅ Successfully got stream reader');

          // Function to read each chunk
          const readChunk = () => {
            reader
              .read()
              .then((resp) => {
                const { value, done } = resp;
                console.log('📥 Received chunk from fetch:', {
                  hasValue: !!value,
                  done,
                  valueLength: value ? value.length : 0,
                });

                // Decode the chunk
                const chunkString = new TextDecoder().decode(value);

                if (done) {
                  console.log('✅ Stream finished:', {
                    data: chunkString,
                    done: true,
                  });
                  subscriber.next({ data: chunkString, done: true });
                  subscriber.complete();
                  return;
                }

                console.log('📨 Processing chunk:', {
                  data:
                    chunkString.substring(0, 100) +
                    (chunkString.length > 100 ? '...' : ''),
                  done: false,
                });
                subscriber.next({ data: chunkString, done: false });

                // Read the next chunk
                readChunk();
              })
              .catch((error) => {
                console.error('❌ Error reading chunk:', error);
                subscriber.error(error);
              });
          };

          // Start reading the first chunk
          readChunk();
          console.groupEnd();
        })
        .catch((error) => {
          console.error('❌ Fetch error:', error);
          subscriber.error(error);
        });
    });

    // Remove pairwise to prevent duplicate responses
    // Return the observable directly without transformation

    console.groupEnd();
    return observable;
  }

  /**
   * Parse streaming JSON chunks from the response
   * @param chunkData - Raw chunk data from stream
   * @returns Object with metadata and parsed chunks
   */
  parseStreamChunks(chunkData: string): {
    metadata: StreamMetadata | null;
    chunks: ChatStreamChunk[];
  } {
    const chunks: ChatStreamChunk[] = [];
    let metadata: StreamMetadata | null = null;

    if (!chunkData.trim()) {
      return { metadata, chunks };
    }

    // Split by newlines AND try to extract multiple JSON objects from concatenated strings
    const lines = chunkData.split('\n').filter((line) => line.trim());

    for (let line of lines) {
      let remaining = line.trim();

      // Process all JSON objects in this line
      while (remaining.length > 0) {
        try {
          // Try to parse the entire remaining string first
          const parsed = JSON.parse(remaining);

          if (parsed.meta) {
            metadata = parsed.meta as StreamMetadata;
            console.log('📋 Extracted metadata:', metadata);
          } else if (parsed.response !== undefined) {
            // Include tokenUsage if present, even if response is empty
            const chunk: ChatStreamChunk = {
              response: parsed.response,
              id: parsed.id,
              responseTime: parsed.responseTime,
              sessionId: parsed.sessionId,
            };

            if (parsed.tokenUsage) {
              chunk.tokenUsage = parsed.tokenUsage;
              console.log('📊 Token usage found:', parsed.tokenUsage);
            }

            // Only add chunk if it has content OR token usage
            if (parsed.response || parsed.tokenUsage) {
              // Skip metadata chunks in response text
              if (!parsed.response || !this.isMetadataChunk(parsed.response)) {
                chunks.push(chunk);
              }
            }
          }
          break; // Successfully parsed, move to next line
        } catch (error) {
          // Failed to parse entire string, try to extract first complete JSON object
          let foundJson = false;
          let braceCount = 0;
          let inString = false;
          let escapeNext = false;
          let jsonEnd = -1;

          // Find the end of the first complete JSON object
          for (let i = 0; i < remaining.length; i++) {
            const char = remaining[i];

            if (escapeNext) {
              escapeNext = false;
              continue;
            }

            if (char === '\\') {
              escapeNext = true;
              continue;
            }

            if (char === '"' && !escapeNext) {
              inString = !inString;
              continue;
            }

            if (!inString) {
              if (char === '{') {
                braceCount++;
              } else if (char === '}') {
                braceCount--;
                if (braceCount === 0) {
                  jsonEnd = i + 1;
                  foundJson = true;
                  break;
                }
              }
            }
          }

          if (foundJson && jsonEnd > 0) {
            const jsonStr = remaining.substring(0, jsonEnd);
            try {
              const parsed = JSON.parse(jsonStr);

              if (parsed.meta) {
                metadata = parsed.meta as StreamMetadata;
                console.log('📋 Extracted metadata:', metadata);
              } else if (parsed.response !== undefined) {
                const chunk: ChatStreamChunk = {
                  response: parsed.response,
                  id: parsed.id,
                  responseTime: parsed.responseTime,
                  sessionId: parsed.sessionId,
                };

                if (parsed.tokenUsage) {
                  chunk.tokenUsage = parsed.tokenUsage;
                  console.log('📊 Token usage found:', parsed.tokenUsage);
                }

                // Only add chunk if it has content OR token usage
                if (parsed.response || parsed.tokenUsage) {
                  // Skip metadata chunks in response text
                  if (
                    !parsed.response ||
                    !this.isMetadataChunk(parsed.response)
                  ) {
                    chunks.push(chunk);
                  }
                }
              }

              // Move to the next JSON object
              remaining = remaining.substring(jsonEnd).trim();
            } catch (parseError) {
              console.error('Failed to parse extracted JSON:', jsonStr);
              break;
            }
          } else {
            // No valid JSON found, skip this line
            break;
          }
        }
      }
    }

    return { metadata, chunks };
  }

  /**
   * Check if a response chunk contains metadata that should be filtered out
   * @param response - The response content to check
   * @returns true if it's metadata, false if it's actual content
   */
  private isMetadataChunk(response: string): boolean {
    const metadataPatterns = [
      /Time To First Token\s*:/i,
      /Response Time\s*:/i,
      /Session ID\s*:/i,
      /Processing Time\s*:/i,
      /^[\d\.]+ seconds$/i,
      /^\s*\d+\s*$/, // Just numbers
      /^[\d\-T:Z\s]+$/, // Just timestamps
    ];

    return metadataPatterns.some((pattern) => pattern.test(response.trim()));
  }

  /**
   * Validate file size (max 4MB) and convert to base64
   * @param file - File to validate and convert
   * @returns Promise with validation result
   */
  async validateAndConvertFile(file: File): Promise<FileValidationResult> {
    const MAX_SIZE = 4.5 * 1024 * 1024; // 4MB in bytes
    const ALLOWED_TYPES = [
      // Images
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/svg+xml',
      // Documents
      'application/pdf',
      'text/plain',
      'text/csv',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      // Code files
      'text/javascript',
      'text/typescript',
      'text/html',
      'text/css',
      'application/json',
      'text/xml',
      'application/xml',
    ];

    // Validate file size
    if (file.size > MAX_SIZE) {
      return {
        isValid: false,
        error: `File size (${(file.size / 1024 / 1024).toFixed(
          2
        )}MB) exceeds the 4.5MB limit`,
      };
    }

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type) && file.type !== '') {
      return {
        isValid: false,
        error: `File type "${file.type}" is not supported. Please upload images, documents, or text files.`,
      };
    }

    // Validate file name
    if (file.name.length > 255) {
      return {
        isValid: false,
        error: `File name is too long (max 255 characters)`,
      };
    }

    // Check for potentially dangerous file extensions
    const dangerousExtensions = [
      '.exe',
      '.bat',
      '.cmd',
      '.scr',
      '.pif',
      '.com',
      '.jar',
    ];
    const fileExtension = file.name
      .toLowerCase()
      .substring(file.name.lastIndexOf('.'));
    if (dangerousExtensions.includes(fileExtension)) {
      return {
        isValid: false,
        error: `File type "${fileExtension}" is not allowed for security reasons`,
      };
    }

    try {
      const base64 = await this.convertFileToBase64(file);

      return {
        isValid: true,
        file: {
          name: file.name,
          type: file.type,
          size: file.size,
          base64: base64,
        },
      };
    } catch (error) {
      return {
        isValid: false,
        error: `Failed to convert file to base64: ${error}`,
      };
    }
  }

  /**
   * Convert file to base64 string
   * @param file - File to convert
   * @returns Promise with base64 string
   */
  private convertFileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        const result = reader.result as string;
        // Remove data URL prefix (e.g., "data:image/jpeg;base64,")
        const base64 = result.split(',')[1];
        resolve(base64);
      };

      reader.onerror = () => {
        reject(new Error('Failed to read file'));
      };

      reader.readAsDataURL(file);
    });
  }

  /**
   * Create request body for streaming chat with optional file attachment
   * @param sessionId - Session ID
   * @param query - User query
   * @param messageId - Message ID (optional)
   * @param role - Role (default: "Human")
   * @param conversationId - Conversation ID
   * @param file - Optional file attachment
   * @returns Request body object
   */
  createRequestBody(
    sessionId: string,
    query: string,
    messageId?: string,
    role: string = 'Human',
    conversationId: string = '',
    file?: FileUpload
  ) {
    const requestBody: any = {
      sessionId: sessionId,
      query: query,
      id: messageId || Date.now().toString(),
      role: role,
      conversationId: conversationId,
    };

    // Add file data as top-level property if provided
    if (file) {
      requestBody.filedata = file.base64;
    }

    return requestBody;
  }

  /**
   * Validate multiple files and convert to base64
   * @param files - FileList or File array to validate
   * @returns Promise with validation results for each file
   */
  async validateAndConvertMultipleFiles(
    files: FileList | File[]
  ): Promise<FileValidationResult[]> {
    const fileArray = Array.from(files);
    const results: FileValidationResult[] = [];

    for (const file of fileArray) {
      const result = await this.validateAndConvertFile(file);
      results.push(result);
    }

    return results;
  }

  /**
   * Format file size in human readable format
   * @param bytes - File size in bytes
   * @returns Formatted file size string
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Check if file type is supported (optional validation)
   * @param file - File to check
   * @param allowedTypes - Array of allowed MIME types
   * @returns true if file type is allowed
   */
  isFileTypeAllowed(file: File, allowedTypes: string[] = []): boolean {
    if (allowedTypes.length === 0) return true; // Allow all types if no restrictions
    return allowedTypes.includes(file.type);
  }

  /**
   * Get list of supported file types
   * @returns Array of supported MIME types
   */
  getSupportedFileTypes(): string[] {
    return [
      // Images
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/svg+xml',
      // Documents
      'application/pdf',
      'text/plain',
      'text/csv',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      // Code files
      'text/javascript',
      'text/typescript',
      'text/html',
      'text/css',
      'application/json',
      'text/xml',
      'application/xml',
    ];
  }

  /**
   * Get human-readable description of supported file types
   * @returns String describing supported file types
   */
  getSupportedFileTypesDescription(): string {
    return 'Images (JPEG, PNG, GIF, WebP, SVG), Documents (PDF, Word, Excel, PowerPoint), Text files (TXT, CSV), and Code files (JS, TS, HTML, CSS, JSON, XML)';
  }

  /**
   * Get authentication token from localStorage
   * @returns Authentication token or null
   */
  private getAuthToken(): string | null {
    // Adjust this based on how your app stores the auth token
    return localStorage.getItem('authToken') || localStorage.getItem('token');
  }
}
