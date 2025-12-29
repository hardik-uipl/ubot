import { Injectable } from '@angular/core';

export interface ImageMetadata {
    url: string;
    altText: string;
    isValid: boolean;
    type: 's3' | 'general' | 'markdown';
}

@Injectable({
    providedIn: 'root'
})
export class ImageHandlerService {

    constructor() { }

    /**
     * Process content and extract image information
     * @param content - Raw content string
     * @returns Processed content with images converted to HTML
     */
    processImages(content: string): string {
        let processed = content;

        // Process in order: markdown -> S3 -> general images
        processed = this.processMarkdownImages(processed);
        processed = this.processS3Images(processed);
        processed = this.processGeneralImages(processed);

        return processed;
    }

    /**
     * Extract all image URLs from content
     * @param content - Content to analyze
     * @returns Array of image metadata
     */
    extractImageUrls(content: string): ImageMetadata[] {
        const images: ImageMetadata[] = [];

        // Markdown images
        const markdownPattern = /!\[([^\]]*)\]\(([^)]+)\)/gi;
        let match;
        while ((match = markdownPattern.exec(content)) !== null) {
            images.push({
                url: match[2],
                altText: match[1] || 'Markdown Image',
                isValid: this.isValidImageUrl(match[2]),
                type: 'markdown'
            });
        }

        // S3 URLs
        const s3Pattern = /(https:\/\/[^\/\s]+\.s3[^\/\s]*\.amazonaws\.com\/[^\s<>"']+(?:\?[^\s<>"']*)?)/gi;
        while ((match = s3Pattern.exec(content)) !== null) {
            images.push({
                url: match[1],
                altText: 'S3 Generated Content',
                isValid: this.isValidImageUrl(match[1]),
                type: 's3'
            });
        }

        // General image URLs
        const imagePattern = /(https?:\/\/[^\s<>"']+\.(?:jpg|jpeg|png|gif|svg|webp|bmp)(?:\?[^\s<>"']*)?)/gi;
        while ((match = imagePattern.exec(content)) !== null) {
            images.push({
                url: match[1],
                altText: 'Generated Image',
                isValid: this.isValidImageUrl(match[1]),
                type: 'general'
            });
        }

        return images;
    }

    private processMarkdownImages(content: string): string {
        const markdownPattern = /!\[([^\]]*)\]\(([^)]+)\)/gi;
        return content.replace(markdownPattern, (match, alt, url) => {
            return this.createImageHtml(url, alt || 'Markdown Image');
        });
    }

    private processS3Images(content: string): string {
        const s3Pattern = /(https:\/\/[^\/\s]+\.s3[^\/\s]*\.amazonaws\.com\/[^\s<>"']+(?:\?[^\s<>"']*)?)/gi;
        return content.replace(s3Pattern, (match, url) => {
            return this.createImageHtml(url, 'Generated Chart/Graph');
        });
    }

    private processGeneralImages(content: string): string {
        const imagePattern = /(https?:\/\/[^\s<>"']+\.(?:jpg|jpeg|png|gif|svg|webp|bmp)(?:\?[^\s<>"']*)?)/gi;
        return content.replace(imagePattern, (match, url) => {
            return this.createImageHtml(url, 'Generated Image');
        });
    }

    private createImageHtml(url: string, altText: string): string {
        if (!this.isValidImageUrl(url)) {
            return `<span class="text-muted">[Invalid image URL]</span>`;
        }

        const imageId = this.generateImageId();

        return `
      <div class="image-container my-3" data-image-id="${imageId}">
        <div class="image-loading" id="loading-${imageId}" style="
          display: block;
          padding: 20px;
          text-align: center;
          background: var(--surface-variant);
          border-radius: 8px;
          color: var(--on-surface-variant);
        ">
          <i class="bi bi-hourglass-split"></i> Loading image...
        </div>
        <img 
          id="img-${imageId}"
          src="${url}" 
          alt="${altText}"
          class="chat-image"
          style="
            display: none;
            max-width: 100%; 
            height: auto; 
            border-radius: 8px; 
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            cursor: pointer;
            transition: all 0.3s ease;
          "
          onload="
            document.getElementById('loading-${imageId}').style.display='none';
            this.style.display='block';
            this.style.opacity='1';
          "
          onerror="
            document.getElementById('loading-${imageId}').style.display='none';
            document.getElementById('error-${imageId}').style.display='block';
          "
          onclick="this.requestFullscreen ? this.requestFullscreen() : this.webkitRequestFullscreen()"
        />
        <div id="error-${imageId}" class="image-error text-muted" style="
          display: none; 
          padding: 15px; 
          border: 1px dashed var(--outline); 
          border-radius: 8px;
          background: var(--surface-variant);
          color: var(--on-surface-variant);
        ">
          <i class="bi bi-exclamation-triangle"></i> Failed to load image: ${altText}
          <br><small>URL: ${url}</small>
        </div>
        <div class="image-caption text-muted mt-2" style="
          font-size: 12px; 
          font-style: italic;
          text-align: center;
          color: var(--on-surface-variant);
        ">
          ${altText} • Click to view fullscreen
        </div>
      </div>
    `;
    }

    private isValidImageUrl(url: string): boolean {
        try {
            const urlObj = new URL(url);

            // Only allow HTTPS for security
            if (urlObj.protocol !== 'https:') {
                return false;
            }

            // Trusted domains
            const trustedDomains = [
                '.amazonaws.com',
                '.s3.amazonaws.com',
                'imgur.com',
                'cloudinary.com',
                'unsplash.com',
                'pexels.com',
                'github.com',
                'githubusercontent.com'
            ];

            const isTrustedDomain = trustedDomains.some(domain =>
                urlObj.hostname.includes(domain)
            );

            // Check for image file extensions
            const hasImageExtension = /\.(jpg|jpeg|png|gif|svg|webp|bmp)(\?.*)?$/i.test(urlObj.pathname);

            // S3 URLs are always allowed
            const isS3Url = urlObj.hostname.includes('.s3') && urlObj.hostname.includes('.amazonaws.com');

            return isTrustedDomain || hasImageExtension || isS3Url;
        } catch {
            return false;
        }
    }

    private generateImageId(): string {
        return Math.random().toString(36).substring(2, 15);
    }

    /**
     * Preload an image to check if it's valid
     * @param url - Image URL to preload
     * @returns Promise that resolves when image loads or rejects on error
     */
    preloadImage(url: string): Promise<boolean> {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(true);
            img.onerror = () => reject(false);
            img.src = url;
        });
    }
}