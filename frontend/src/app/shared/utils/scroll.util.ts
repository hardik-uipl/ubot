/**
 * Reusable Scroll Utilities
 * 
 * Helper functions for smart scrolling behavior
 */

export interface ScrollOptions {
    behavior?: ScrollBehavior;
    threshold?: number;
}

export class ScrollUtil {
    /**
     * Check if element is near bottom
     * @param element - Scrollable element
     * @param threshold - Distance from bottom in pixels (default: 150)
     * @returns true if near bottom
     */
    static isNearBottom(element: HTMLElement, threshold: number = 150): boolean {
        try {
            const position = element.scrollTop + element.clientHeight;
            const height = element.scrollHeight;
            return height - position < threshold;
        } catch {
            return true;
        }
    }

    /**
     * Check if element is at top
     * @param element - Scrollable element
     * @param threshold - Distance from top in pixels (default: 50)
     * @returns true if at top
     */
    static isAtTop(element: HTMLElement, threshold: number = 50): boolean {
        try {
            return element.scrollTop < threshold;
        } catch {
            return false;
        }
    }

    /**
     * Scroll element to bottom
     * @param element - Scrollable element
     * @param options - Scroll options
     */
    static scrollToBottom(element: HTMLElement, options: ScrollOptions = {}): void {
        try {
            element.scrollTo({
                top: element.scrollHeight,
                behavior: options.behavior || 'smooth'
            });
        } catch {
            // Fallback for older browsers
            element.scrollTop = element.scrollHeight;
        }
    }

    /**
     * Scroll element to top
     * @param element - Scrollable element
     * @param options - Scroll options
     */
    static scrollToTop(element: HTMLElement, options: ScrollOptions = {}): void {
        try {
            element.scrollTo({
                top: 0,
                behavior: options.behavior || 'smooth'
            });
        } catch {
            element.scrollTop = 0;
        }
    }

    /**
     * Scroll to specific element
     * @param container - Scrollable container
     * @param target - Target element to scroll to
     * @param options - Scroll options
     */
    static scrollToElement(
        container: HTMLElement,
        target: HTMLElement,
        options: ScrollOptions = {}
    ): void {
        try {
            const targetPosition = target.offsetTop;
            container.scrollTo({
                top: targetPosition,
                behavior: options.behavior || 'smooth'
            });
        } catch {
            container.scrollTop = target.offsetTop;
        }
    }

    /**
     * Get scroll percentage
     * @param element - Scrollable element
     * @returns Scroll percentage (0-100)
     */
    static getScrollPercentage(element: HTMLElement): number {
        try {
            const scrollTop = element.scrollTop;
            const scrollHeight = element.scrollHeight - element.clientHeight;
            return scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
        } catch {
            return 0;
        }
    }

    /**
     * Smooth scroll with callback when complete
     * @param element - Scrollable element
     * @param targetPosition - Target scroll position
     * @param onComplete - Callback when scroll completes
     */
    static smoothScrollTo(
        element: HTMLElement,
        targetPosition: number,
        onComplete?: () => void
    ): void {
        const start = element.scrollTop;
        const distance = targetPosition - start;
        const duration = 300; // ms
        let startTime: number | null = null;

        const animation = (currentTime: number) => {
            if (startTime === null) startTime = currentTime;
            const timeElapsed = currentTime - startTime;
            const progress = Math.min(timeElapsed / duration, 1);

            // Easing function (ease-in-out)
            const easing = progress < 0.5
                ? 2 * progress * progress
                : 1 - Math.pow(-2 * progress + 2, 2) / 2;

            element.scrollTop = start + distance * easing;

            if (timeElapsed < duration) {
                requestAnimationFrame(animation);
            } else if (onComplete) {
                onComplete();
            }
        };

        requestAnimationFrame(animation);
    }
}
