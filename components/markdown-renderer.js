// Markdown Renderer Component
class MarkdownRenderer {
    constructor(options = {}) {
        this.options = {
            breaks: true,
            gfm: true,
            ...options
        };
    }

    render(markdown) {
        let html = markdown;

        // Convert headers
        html = html.replace(/^### (.*?)$/gm, '<h3>$1</h3>');
        html = html.replace(/^## (.*?)$/gm, '<h2>$1</h2>');
        html = html.replace(/^# (.*?)$/gm, '<h1>$1</h1>');

        // Convert bold
        html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        html = html.replace(/__([^_]*?)__/g, '<strong>$1</strong>');

        // Convert italic
        html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
        html = html.replace(/_([^_]*?)_/g, '<em>$1</em>');

        // Convert code blocks
        html = html.replace(/```(.*?)```/gs, '<pre><code>$1</code></pre>');

        // Convert inline code
        html = html.replace(/`([^`]*?)`/g, '<code>$1</code>');

        // Convert links
        html = html.replace(/\[([^\]]*?)\]\(([^)]*?)\)/g, '<a href="$2">$1</a>');

        // Convert line breaks
        if (this.options.breaks) {
            html = html.replace(/\n\n/g, '</p><p>');
            html = '<p>' + html + '</p>';
        }

        return html;
    }

    renderToElement(markdown, element) {
        element.innerHTML = this.render(markdown);
    }
}
