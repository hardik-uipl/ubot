import { Injectable } from '@angular/core';
import { escapeHtml, generateId } from '../../shared/utils';

@Injectable({
    providedIn: 'root'
})
export class MarkdownService {

    constructor() { }

    /**
     * Convert markdown text to HTML
     * @param content - Raw markdown content
     * @returns HTML formatted content
     */
    parseMarkdown(content: string): string {
        // Ensure content is a string
        if (typeof content !== 'string') {
            content = String(content || '');
        }

        let html = content;

        // Process in order of complexity to avoid conflicts
        html = this.processCodeBlocks(html);
        html = this.processInlineCode(html);
        html = this.processHeaders(html);
        html = this.processLists(html);
        html = this.processTables(html);
        html = this.processBlockquotes(html);
        html = this.processLinks(html);
        html = this.processTextFormatting(html);
        html = this.processLineBreaks(html);
        html = this.processHorizontalRules(html);

        return html;
    }

    /**
     * Process code blocks (```language\ncode\n```)
     */
    private processCodeBlocks(content: string): string {
        // Multi-line code blocks with language
        const codeBlockPattern = /```(\w+)?\n([\s\S]*?)```/g;
        content = content.replace(codeBlockPattern, (match, language, code) => {
            const lang = language || 'text';
            const btnId = `copy-btn-${Math.random().toString(36).substr(2, 9)}`;
            const escapedCode = code.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');
            return `<div class="code-block-container">
        <div class="code-block-header">
          <span class="code-language">${lang}</span>
          <button id="${btnId}" class="copy-code-btn" onclick="window.handleCodeCopy(this, \`${escapedCode}\`)">
            <i class="bi bi-copy"></i> Copy
          </button>
        </div>
        <pre class="code-block"><code class="language-${lang}">${this.escapeHtml(code.trim())}</code></pre>
      </div>`;
        });

        // Simple code blocks without language
        const simpleCodeBlockPattern = /```\n([\s\S]*?)```/g;
        content = content.replace(simpleCodeBlockPattern, (match, code) => {
            const btnId = `copy-btn-${Math.random().toString(36).substr(2, 9)}`;
            const escapedCode = code.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');
            return `<div class="code-block-container">
        <div class="code-block-header">
          <span class="code-language">text</span>
          <button id="${btnId}" class="copy-code-btn" onclick="window.handleCodeCopy(this, \`${escapedCode}\`)">
            <i class="bi bi-copy"></i> Copy
          </button>
        </div>
        <pre class="code-block"><code>${this.escapeHtml(code.trim())}</code></pre>
      </div>`;
        });

        return content;
    }

    /**
     * Process inline code (`code`)
     */
    private processInlineCode(content: string): string {
        return content.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
    }

    /**
     * Process headers (# ## ### #### ##### ######)
     */
    private processHeaders(content: string): string {
        const lines = content.split('\n');
        const processedLines = lines.map(line => {
            const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);
            if (headerMatch) {
                const level = headerMatch[1].length;
                const text = headerMatch[2];
                const id = this.generateHeaderId(text);
                return `<h${level} id="${id}" class="markdown-header markdown-h${level}">${text}</h${level}>`;
            }
            return line;
        });
        return processedLines.join('\n');
    }

    /**
     * Process unordered and ordered lists
     */
    private processLists(content: string): string {
        const lines = content.split('\n');
        let result: string[] = [];
        let inList = false;
        let listType = '';
        let listLevel = 0;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            // Unordered list
            const unorderedMatch = line.match(/^(\s*)[•\-\*]\s+(.+)$/);
            if (unorderedMatch) {
                const indent = unorderedMatch[1].length;
                const text = unorderedMatch[2];

                if (!inList || listType !== 'ul') {
                    if (inList) result.push(`</${listType}>`);
                    result.push('<ul class="markdown-list">');
                    inList = true;
                    listType = 'ul';
                }
                result.push(`<li class="markdown-list-item">${text}</li>`);
                continue;
            }

            // Ordered list
            const orderedMatch = line.match(/^(\s*)\d+\.\s+(.+)$/);
            if (orderedMatch) {
                const indent = orderedMatch[1].length;
                const text = orderedMatch[2];

                if (!inList || listType !== 'ol') {
                    if (inList) result.push(`</${listType}>`);
                    result.push('<ol class="markdown-list markdown-ordered-list">');
                    inList = true;
                    listType = 'ol';
                }
                result.push(`<li class="markdown-list-item">${text}</li>`);
                continue;
            }

            // End list if we're in one and hit a non-list line
            if (inList && line.trim() !== '') {
                result.push(`</${listType}>`);
                inList = false;
                listType = '';
            }

            result.push(line);
        }

        // Close any open list
        if (inList) {
            result.push(`</${listType}>`);
        }

        return result.join('\n');
    }

    /**
     * Process tables
     */
    private processTables(content: string): string {
        const lines = content.split('\n');
        let result: string[] = [];
        let inTable = false;
        let tableHeaders: string[] = [];

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();

            // Check if this looks like a table row
            if (line.includes('|') && line.split('|').length > 2) {
                const cells = line.split('|').map(cell => cell.trim()).filter(cell => cell !== '');

                // Check if next line is a separator (|---|---|)
                const nextLine = i + 1 < lines.length ? lines[i + 1].trim() : '';
                const isSeparator = nextLine.match(/^\|?[\s\-\|:]+\|?$/);

                if (!inTable) {
                    result.push('<div class="table-container"><table class="markdown-table">');
                    inTable = true;
                }

                if (isSeparator) {
                    // This is a header row
                    result.push('<thead><tr>');
                    cells.forEach(cell => {
                        result.push(`<th class="markdown-th">${cell}</th>`);
                    });
                    result.push('</tr></thead><tbody>');
                    tableHeaders = cells;
                    i++; // Skip the separator line
                } else {
                    // This is a data row
                    result.push('<tr>');
                    cells.forEach(cell => {
                        result.push(`<td class="markdown-td">${cell}</td>`);
                    });
                    result.push('</tr>');
                }
                continue;
            }

            // End table if we're in one and hit a non-table line
            if (inTable && !line.includes('|')) {
                result.push('</tbody></table></div>');
                inTable = false;
                tableHeaders = [];
            }

            result.push(lines[i]);
        }

        // Close any open table
        if (inTable) {
            result.push('</tbody></table></div>');
        }

        return result.join('\n');
    }

    /**
     * Process blockquotes (> text)
     */
    private processBlockquotes(content: string): string {
        const lines = content.split('\n');
        let result: string[] = [];
        let inBlockquote = false;

        for (const line of lines) {
            const blockquoteMatch = line.match(/^>\s*(.*)$/);
            if (blockquoteMatch) {
                if (!inBlockquote) {
                    result.push('<blockquote class="markdown-blockquote">');
                    inBlockquote = true;
                }
                result.push(blockquoteMatch[1]);
            } else {
                if (inBlockquote) {
                    result.push('</blockquote>');
                    inBlockquote = false;
                }
                result.push(line);
            }
        }

        // Close any open blockquote
        if (inBlockquote) {
            result.push('</blockquote>');
        }

        return result.join('\n');
    }

    /**
     * Process links [text](url) and auto-links
     */
    private processLinks(content: string): string {
        // Markdown links [text](url)
        content = content.replace(/\[([^\]]+)\]\(([^)]+)\)/g,
            '<a href="$2" class="markdown-link" target="_blank" rel="noopener noreferrer">$1</a>');

        // Auto-links for URLs (but not if already in HTML tags)
        content = content.replace(/(?<!href=["'])(https?:\/\/[^\s<>"']+)(?![^<]*>)/g,
            '<a href="$1" class="markdown-link auto-link" target="_blank" rel="noopener noreferrer">$1</a>');

        return content;
    }

    /**
     * Process text formatting (bold, italic, strikethrough)
     */
    private processTextFormatting(content: string): string {
        // Bold **text** or __text__
        content = content.replace(/\*\*(.*?)\*\*/g, '<strong class="markdown-bold">$1</strong>');
        content = content.replace(/__(.*?)__/g, '<strong class="markdown-bold">$1</strong>');

        // Italic *text* or _text_
        content = content.replace(/\*([^*]+)\*/g, '<em class="markdown-italic">$1</em>');
        content = content.replace(/_([^_]+)_/g, '<em class="markdown-italic">$1</em>');

        // Strikethrough ~~text~~
        content = content.replace(/~~(.*?)~~/g, '<del class="markdown-strikethrough">$1</del>');

        return content;
    }

    /**
     * Process line breaks
     */
    private processLineBreaks(content: string): string {
        // Split content into lines
        const lines = content.split('\n');
        const result: string[] = [];
        let currentParagraph: string[] = [];

        for (const line of lines) {
            const trimmedLine = line.trim();

            // Empty line indicates paragraph break
            if (trimmedLine === '') {
                if (currentParagraph.length > 0) {
                    result.push(`<p class="markdown-paragraph">${currentParagraph.join('<br>')}</p>`);
                    currentParagraph = [];
                }
            } else if (trimmedLine.startsWith('<')) {
                // Already HTML, don't wrap
                if (currentParagraph.length > 0) {
                    result.push(`<p class="markdown-paragraph">${currentParagraph.join('<br>')}</p>`);
                    currentParagraph = [];
                }
                result.push(line);
            } else {
                // Regular text line
                currentParagraph.push(line);
            }
        }

        // Add any remaining paragraph
        if (currentParagraph.length > 0) {
            result.push(`<p class="markdown-paragraph">${currentParagraph.join('<br>')}</p>`);
        }

        return result.join('');
    }

    /**
     * Process horizontal rules (--- or ***)
     */
    private processHorizontalRules(content: string): string {
        return content.replace(/^(---|\*\*\*|___)\s*$/gm, '<hr class="markdown-hr">');
    }

    /**
     * Escape HTML characters
     * Delegates to pure utility function
     */
    private escapeHtml(text: string): string {
        return escapeHtml(text);
    }

    /**
     * Generate ID for headers
     * Delegates to pure utility function
     */
    private generateHeaderId(text: string): string {
        return generateId(text);
    }
}
