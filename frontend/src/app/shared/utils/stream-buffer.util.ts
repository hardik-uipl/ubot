/**
 * Reusable Stream Buffer Utility
 * 
 * Buffers rapid updates and flushes them at specified intervals
 * for smooth streaming performance.
 * 
 * @example
 * const buffer = new StreamBuffer(50, (content) => {
 *   this.updateUI(content);
 * });
 * 
 * // Add chunks
 * buffer.add('Hello');
 * buffer.add(' world');
 * 
 * // Flush remaining content
 * buffer.flush();
 * buffer.destroy();
 */
export class StreamBuffer {
    private pendingContent = '';
    private updateTimer: any = null;
    private accumulatedContent = '';

    constructor(
        private updateInterval: number = 50,
        private onFlush: (content: string) => void
    ) { }

    /**
     * Add content to buffer
     * @param chunk - Content chunk to add
     */
    add(chunk: string): void {
        this.pendingContent += chunk;

        if (!this.updateTimer) {
            this.updateTimer = setTimeout(() => {
                this.flush();
            }, this.updateInterval);
        }
    }

    /**
     * Flush pending content immediately
     */
    flush(): void {
        if (this.pendingContent) {
            this.accumulatedContent += this.pendingContent;
            this.onFlush(this.accumulatedContent);
            this.pendingContent = '';
        }

        if (this.updateTimer) {
            clearTimeout(this.updateTimer);
            this.updateTimer = null;
        }
    }

    /**
     * Get current accumulated content
     */
    getContent(): string {
        return this.accumulatedContent + this.pendingContent;
    }

    /**
     * Reset buffer
     */
    reset(): void {
        this.flush();
        this.accumulatedContent = '';
        this.pendingContent = '';
    }

    /**
     * Clean up resources
     */
    destroy(): void {
        if (this.updateTimer) {
            clearTimeout(this.updateTimer);
            this.updateTimer = null;
        }
        this.pendingContent = '';
        this.accumulatedContent = '';
    }
}
