import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { StreamBuffer } from '../../../shared/utils/stream-buffer.util';

/**
 * Reusable Stream Handler Service
 * 
 * Manages streaming responses with buffering and state updates
 * Can be used for any streaming scenario in the application
 * 
 * @example
 * this.streamHandler.handleStream(
 *   observable$,
 *   (content) => this.updateUI(content),
 *   { bufferInterval: 50 }
 * );
 */

export interface StreamHandlerOptions {
    bufferInterval?: number;
    onChunk?: (chunk: string) => void;
    onMetadata?: (metadata: any) => void;
    onComplete?: () => void;
    onError?: (error: any) => void;
}

export interface StreamChunk {
    content: string;
    metadata?: any;
    done: boolean;
}

@Injectable({
    providedIn: 'root'
})
export class StreamHandlerService {
    private activeStreams = new Map<string, StreamBuffer>();

    constructor() { }

    /**
     * Handle a streaming observable with buffering
     * @param streamId - Unique identifier for this stream
     * @param stream$ - Observable stream
     * @param onUpdate - Callback for content updates
     * @param options - Stream handler options
     * @returns Cleanup function
     */
    handleStream(
        streamId: string,
        stream$: Observable<any>,
        onUpdate: (content: string) => void,
        options: StreamHandlerOptions = {}
    ): () => void {
        const {
            bufferInterval = 50,
            onChunk,
            onMetadata,
            onComplete,
            onError
        } = options;

        // Create buffer for this stream
        const buffer = new StreamBuffer(bufferInterval, onUpdate);
        this.activeStreams.set(streamId, buffer);

        // Subscribe to stream
        const subscription = stream$.subscribe({
            next: (chunk: StreamChunk) => {
                if (chunk.metadata && onMetadata) {
                    onMetadata(chunk.metadata);
                }

                if (chunk.content) {
                    buffer.add(chunk.content);
                    if (onChunk) {
                        onChunk(chunk.content);
                    }
                }

                if (chunk.done) {
                    buffer.flush();
                    if (onComplete) {
                        onComplete();
                    }
                    this.cleanupStream(streamId);
                }
            },
            error: (error) => {
                buffer.flush();
                if (onError) {
                    onError(error);
                }
                this.cleanupStream(streamId);
            },
            complete: () => {
                buffer.flush();
                if (onComplete) {
                    onComplete();
                }
                this.cleanupStream(streamId);
            }
        });

        // Return cleanup function
        return () => {
            subscription.unsubscribe();
            this.cleanupStream(streamId);
        };
    }

    /**
     * Manually flush a stream's buffer
     * @param streamId - Stream identifier
     */
    flushStream(streamId: string): void {
        const buffer = this.activeStreams.get(streamId);
        if (buffer) {
            buffer.flush();
        }
    }

    /**
     * Get current content of a stream
     * @param streamId - Stream identifier
     * @returns Current accumulated content
     */
    getStreamContent(streamId: string): string {
        const buffer = this.activeStreams.get(streamId);
        return buffer ? buffer.getContent() : '';
    }

    /**
     * Cancel a stream
     * @param streamId - Stream identifier
     */
    cancelStream(streamId: string): void {
        this.cleanupStream(streamId);
    }

    /**
     * Cancel all active streams
     */
    cancelAllStreams(): void {
        this.activeStreams.forEach((_, streamId) => {
            this.cleanupStream(streamId);
        });
    }

    /**
     * Get number of active streams
     */
    getActiveStreamCount(): number {
        return this.activeStreams.size;
    }

    /**
     * Check if stream is active
     * @param streamId - Stream identifier
     */
    isStreamActive(streamId: string): boolean {
        return this.activeStreams.has(streamId);
    }

    /**
     * Clean up stream resources
     * @param streamId - Stream identifier
     */
    private cleanupStream(streamId: string): void {
        const buffer = this.activeStreams.get(streamId);
        if (buffer) {
            buffer.destroy();
            this.activeStreams.delete(streamId);
        }
    }
}
