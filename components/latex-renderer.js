// LaTeX Renderer Component
class LaTeXRenderer {
    constructor(options = {}) {
        this.options = {
            delimiters: [
                { left: '$$', right: '$$', display: true },
                { left: '$', right: '$', display: false },
                { left: '\\[', right: '\\]', display: true },
                { left: '\\(', right: '\\)', display: false }
            ],
            ...options
        };
        this.loadMathJax();
    }

    loadMathJax() {
        // Load MathJax library if not already loaded
        if (!window.MathJax) {
            const script = document.createElement('script');
            script.async = true;
            script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js';
            document.head.appendChild(script);
        }
    }

    render(content) {
        // Render LaTeX in the content
        if (window.MathJax) {
            setTimeout(() => {
                window.MathJax.typesetPromise().catch(err => console.log(err));
            }, 100);
        }
        return content;
    }

    renderToElement(content, element) {
        element.innerHTML = this.render(content);
        if (window.MathJax) {
            window.MathJax.typesetPromise([element]).catch(err => console.log(err));
        }
    }

    isLatexContent(text) {
        return /(\$\$|\$|\\[\[\(]).*?(\$\$|\$|\\[\]\)])/.test(text);
    }
}
