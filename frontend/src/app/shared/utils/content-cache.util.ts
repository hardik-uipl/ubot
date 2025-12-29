/**
 * Reusable Content Cache Utility
 * 
 * LRU (Least Recently Used) cache for expensive operations
 * like markdown parsing, image processing, etc.
 * 
 * @example
 * const cache = new ContentCache<string>(100);
 * 
 * const result = cache.getOrCompute('key', () => {
 *   return expensiveOperation();
 * });
 */
export class ContentCache<T> {
    private cache = new Map<string, T>();
    private accessOrder: string[] = [];

    constructor(private maxSize: number = 100) { }

    /**
     * Get value from cache or compute it
     * @param key - Cache key
     * @param compute - Function to compute value if not cached
     * @returns Cached or computed value
     */
    getOrCompute(key: string, compute: () => T): T {
        // Check cache
        if (this.cache.has(key)) {
            this.updateAccessOrder(key);
            return this.cache.get(key)!;
        }

        // Compute and cache
        const value = compute();
        this.set(key, value);
        return value;
    }

    /**
     * Get value from cache
     * @param key - Cache key
     * @returns Cached value or undefined
     */
    get(key: string): T | undefined {
        if (this.cache.has(key)) {
            this.updateAccessOrder(key);
            return this.cache.get(key);
        }
        return undefined;
    }

    /**
     * Set value in cache
     * @param key - Cache key
     * @param value - Value to cache
     */
    set(key: string, value: T): void {
        // Remove oldest if at capacity
        if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
            const oldestKey = this.accessOrder.shift();
            if (oldestKey) {
                this.cache.delete(oldestKey);
            }
        }

        this.cache.set(key, value);
        this.updateAccessOrder(key);
    }

    /**
     * Check if key exists in cache
     * @param key - Cache key
     * @returns true if key exists
     */
    has(key: string): boolean {
        return this.cache.has(key);
    }

    /**
     * Clear entire cache
     */
    clear(): void {
        this.cache.clear();
        this.accessOrder = [];
    }

    /**
     * Get cache size
     */
    size(): number {
        return this.cache.size;
    }

    /**
     * Delete specific key
     * @param key - Cache key to delete
     */
    delete(key: string): boolean {
        const index = this.accessOrder.indexOf(key);
        if (index > -1) {
            this.accessOrder.splice(index, 1);
        }
        return this.cache.delete(key);
    }

    /**
     * Update access order for LRU
     * @param key - Cache key
     */
    private updateAccessOrder(key: string): void {
        const index = this.accessOrder.indexOf(key);
        if (index > -1) {
            this.accessOrder.splice(index, 1);
        }
        this.accessOrder.push(key);
    }

    /**
     * Get cache statistics
     */
    getStats(): { size: number; maxSize: number; utilization: number } {
        return {
            size: this.cache.size,
            maxSize: this.maxSize,
            utilization: (this.cache.size / this.maxSize) * 100
        };
    }
}
