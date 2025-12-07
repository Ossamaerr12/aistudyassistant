// ===========================================
// StudyAssistantApp - Main Application Controller
// ===========================================
class StudyAssistantApp {
    constructor() {
        this.currentUser = null;
        this.currentChatId = null;
        this.chats = new Map();
        this.settings = this.loadSettings();
        this.isProcessing = false;
        this.deferredPrompt = null;

        this.init();
    }

    // ============ التهيئة ============
    async init() {
        this.initUI();
        
        try {
            await firebaseManager.init();
            firebaseManager.onAuthStateChanged((user) => {
                this.onAuthStateChanged(user);
            });
        } catch (error) {
            console.error("Firebase Initialization Error:", error);
            this.showToast('Failed to initialize server connection. Running offline.', 'error');
            this.onAuthStateChanged(null);
        }
        
        this.applySettings();
        this.checkForUpdates();
        this.initMathJax();
        this.setupPWAInstall();
    }

    // ============ واجهة المستخدم ============
    initUI() {
        this.elements = {
            app: document.getElementById('app'),
            loadingScreen: document.getElementById('loading-screen'),
            authModal: document.getElementById('auth-modal'),
            chatContainer: document.getElementById('chat-container'),
            messageInput: document.getElementById('message-input'),
            sendBtn: document.getElementById('send-btn'),
            menuToggle: document.getElementById('menu-toggle'),
            sidebar: document.getElementById('sidebar'),
            newChatBtn: document.getElementById('new-chat'),
            clearHistoryBtn: document.getElementById('clear-history'),
            themeToggle: document.getElementById('theme-toggle'),
            userMenuBtn: document.getElementById('user-menu'),
            userDropdown: document.getElementById('user-dropdown'),
            settingsModal: document.getElementById('settings-modal'),
            closeSettingsBtn: document.getElementById('close-settings'),
            saveSettingsBtn: document.getElementById('save-settings'),
            resetSettingsBtn: document.getElementById('reset-settings'),
            signOutBtn: document.getElementById('signout-btn'),
            googleSignInBtn: document.getElementById('google-signin'),
            emailSignInBtn: document.getElementById('email-signin'),
            skipAuthBtn: document.getElementById('skip-auth'),
            emailForm: document.getElementById('email-form'),
            signinEmailBtn: document.getElementById('signin-email'),
            signupEmailBtn: document.getElementById('signup-email'),
            cancelEmailBtn: document.getElementById('cancel-email'),
            emailInput: document.getElementById('email-input'),
            passwordInput: document.getElementById('password-input'),
            promptButtons: document.querySelectorAll('.prompt-btn'),
            attachBtn: document.getElementById('attach-btn')
        };
        
        this.setupEventListeners();
        this.setupAutoResize();
    }
    
    setupEventListeners() {
        // إرسال الرسائل
        this.elements.sendBtn?.addEventListener('click', () => this.sendMessage());
        this.elements.messageInput?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        
        // التحكم بالواجهة
        this.elements.menuToggle?.addEventListener('click', () => this.toggleSidebar());
        this.elements.newChatBtn?.addEventListener('click', () => this.startNewChat());
        this.elements.clearHistoryBtn?.addEventListener('click', () => this.clearChatHistory());
        this.elements.themeToggle?.addEventListener('click', () => this.toggleTheme());
        this.elements.userMenuBtn?.addEventListener('click', () => this.toggleUserDropdown());
        document.addEventListener('click', (e) => this.handleOutsideClick(e));
        
        // المصادقة
        this.elements.googleSignInBtn?.addEventListener('click', () => firebaseManager.signInWithGoogle());
        this.elements.emailSignInBtn?.addEventListener('click', () => this.showEmailForm());
        this.elements.skipAuthBtn?.addEventListener('click', () => this.hideAuthModal());
        this.elements.signinEmailBtn?.addEventListener('click', () => this.signInWithEmail());
        this.elements.signupEmailBtn?.addEventListener('click', () => this.signUpWithEmail());
        this.elements.cancelEmailBtn?.addEventListener('click', () => this.hideEmailForm());
        this.elements.signOutBtn?.addEventListener('click', () => firebaseManager.signOut());
        
        // الإعدادات
        this.elements.saveSettingsBtn?.addEventListener('click', () => this.saveSettings());
        this.elements.resetSettingsBtn?.addEventListener('click', () => this.resetSettings());
        this.elements.closeSettingsBtn?.addEventListener('click', () => this.hideSettingsModal());
        
        // الأوامر السريعة
        this.elements.promptButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const prompt = e.target.dataset.prompt;
                this.elements.messageInput.value = prompt;
                this.sendMessage();
            });
        });
        
        // زر المرفقات
        this.elements.attachBtn?.addEventListener('click', () => {
            this.showToast('File attachment feature coming soon!', 'info');
        });
        
        // فتح الإعدادات
        document.getElementById('settings-btn')?.addEventListener('click', () => this.showSettingsModal());
    }
    
    setupAutoResize() {
        const textarea = this.elements.messageInput;
        if (!textarea) return;
        textarea.addEventListener('input', () => {
            textarea.style.height = 'auto';
            textarea.style.height = Math.min(textarea.scrollHeight, 150) + 'px';
        });
    }

    // ============ إرسال الرسائل ============
    async sendMessage() {
        let message = this.elements.messageInput.value.trim();
        
        // تنظيف الرسالة من المسافات الزائدة
        message = message.replace(/\s+/g, ' ').trim();
        
        if (!message || this.isProcessing) return;
        
        this.isProcessing = true;
        
        // تنظيف حقل الإدخال
        this.elements.messageInput.value = '';
        this.elements.messageInput.style.height = 'auto';
        
        // إنشاء محادثة جديدة إذا لزم الأمر
        const userId = this.currentUser?.uid || null;
        if (!this.currentChatId) {
            this.currentChatId = await chatManager.createChat(userId, message.substring(0, 50));
        }
        
        // إضافة رسالة المستخدم
        const userMsgId = this.addMessageToUI(message, 'user');
        
        // عرض مؤشر الكتابة
        this.showTypingIndicator();
        
        try {
            // الحصول على رد الذكاء الاصطناعي
            const aiResponse = await aiManager.getAIResponse(
                message,
                this.buildContext(),
                this.settings
            );
            
            // إزالة مؤشر الكتابة
            this.removeTypingIndicator();
            
            // إضافة رد الذكاء الاصطناعي
            const aiMsgId = this.addMessageToUI(aiResponse, 'ai');
            
            // حفظ الرسائل
            await chatManager.addMessage(this.currentChatId, userId, 'user', message, userMsgId);
            await chatManager.addMessage(this.currentChatId, userId, 'ai', aiResponse, aiMsgId);
            
            // تحديث سجل المحادثات
            await this.loadChatHistory(!!this.currentUser);
            
        } catch (error) {
            console.error('Error sending message:', error);
            this.removeTypingIndicator();
            this.addMessageToUI(
                'Sorry, I encountered an error: ' + error.message,
                'ai',
                true
            );
            this.showToast('Error sending message. Check your connection or API key.', 'error');
        }
        
        this.isProcessing = false;
    }
    
    buildContext() {
        const recentMessages = [];
        const messageElements = this.elements.chatContainer?.querySelectorAll('.message');
        if (!messageElements) return [];
        
        // الحصول على آخر 10 رسائل للسياق
        Array.from(messageElements).slice(-10).forEach(msg => {
            const isUser = msg.classList.contains('message-user');
            const content = msg.dataset.originalContent || msg.querySelector('.message-content')?.textContent || '';
            if (content && content !== 'Thinking...') {
                recentMessages.push({
                    role: isUser ? 'user' : 'assistant',
                    content: content.trim()
                });
            }
        });
        
        return recentMessages;
    }
    
    addMessageToUI(content, type, isError = false) {
        if (!this.elements.chatContainer) return null;
        
        const messageId = 'msg_' + Date.now();
        const messageElement = document.createElement('div');
        messageElement.id = messageId;
        messageElement.className = `message message-${type}`;
        
        // تنظيف المحتوى من المسافات الزائدة
        const cleanContent = content.replace(/\s+/g, ' ').trim();
        messageElement.dataset.originalContent = cleanContent;
        
        const isAI = type === 'ai';
        const avatar = isAI ? '<i class="fa-solid fa-robot"></i>' : '<i class="fa-solid fa-user"></i>';
        const name = isAI ? 'AI Assistant' : 'You';
        
        messageElement.innerHTML = `
            <div class="message-header">
                <div class="avatar">${avatar}</div>
                <strong>${name}</strong>
                <small>${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
            </div>
            <div class="message-content">
                ${isError ? cleanContent : this.formatMessage(cleanContent)}
            </div>
            ${isAI && !isError ? `
                <div class="message-actions">
                    <button class="btn-text" onclick="app.copyMessage('${messageId}')"><i class="fa-solid fa-copy"></i> Copy</button>
                    <button class="btn-text" onclick="app.saveMessage('${messageId}')"><i class="fa-solid fa-floppy-disk"></i> Save</button>
                    <button class="btn-text" onclick="app.regenerateMessage('${messageId}')"><i class="fa-solid fa-arrow-rotate-right"></i> Regenerate</button>
                </div>
            ` : ''}
        `;
        
        const typingIndicator = this.elements.chatContainer.querySelector('.typing-indicator');
        if (typingIndicator) {
            typingIndicator.before(messageElement);
        } else {
            this.elements.chatContainer.appendChild(messageElement);
        }
        
        this.scrollToBottom();
        
        if (isAI && !isError && window.MathJax?.typesetPromise) {
            window.MathJax.typesetPromise([messageElement]).catch(err => console.error('MathJax error:', err));
        }
        
        return messageId;
    }
    
    formatMessage(content) {
        // تحويل الماركداون إلى HTML
        let html = marked.parse(content, {
            breaks: true,
            gfm: true,
            tables: true,
            smartLists: true
        });
        
        // تنظيف HTML
        html = DOMPurify.sanitize(html, {
            ALLOWED_TAGS: [
                'p', 'br', 'b', 'i', 'em', 'strong', 'a', 'code', 'pre',
                'ul', 'ol', 'li', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
                'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'span', 'div'
            ],
            ALLOWED_ATTR: ['href', 'target', 'rel', 'class', 'id']
        });
        
        return html;
    }
    
    showTypingIndicator() {
        if (!this.elements.chatContainer) return;
        
        const indicator = document.createElement('div');
        indicator.className = 'message message-ai typing-indicator';
        
        indicator.innerHTML = `
            <div class="message-header">
                <div class="avatar"><i class="fa-solid fa-robot"></i></div>
                <strong>AI Assistant</strong>
            </div>
            <div class="message-content typing-dots-wrapper">
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
            </div>
        `;
        
        this.elements.chatContainer.appendChild(indicator);
        this.scrollToBottom();
    }
    
    removeTypingIndicator() {
        this.elements.chatContainer?.querySelector('.typing-indicator')?.remove();
    }
    
    scrollToBottom() {
        this.elements.chatContainer.scrollTop = this.elements.chatContainer.scrollHeight;
    }
    
    // ============ المصادقة وحالة المستخدم ============
    async onAuthStateChanged(user) {
        this.currentUser = user;
        const isAuthenticated = !!user;
        
        // عرض نافذة المصادقة أولاً إذا لم يكن المستخدم مسجل الدخول
        if (!isAuthenticated) {
            this.showAuthModal();
        } else {
            this.updateUserUI(user);
            this.hideAuthModal();
            await this.loadUserSettings();
        }
        
        this.clearChatUI();
        await this.loadChatHistory(isAuthenticated);
        
        this.elements.loadingScreen.style.display = 'none';
        this.elements.app.classList.remove('hidden');
    }
    
    updateUserUI(user) {
        const avatar = document.getElementById('user-avatar');
        const dropdownAvatar = document.getElementById('dropdown-avatar');
        const dropdownName = document.getElementById('dropdown-name');
        const dropdownEmail = document.getElementById('dropdown-email');
        
        if (user) {
            avatar.src = user.photoURL || 'assets/icons/icon-72x72.png';
            dropdownAvatar.src = user.photoURL || 'assets/icons/icon-72x72.png';
            dropdownName.textContent = user.displayName || 'User';
            dropdownEmail.textContent = user.email;
        } else {
            avatar.src = 'assets/icons/icon-72x72.png';
            dropdownAvatar.src = 'assets/icons/icon-72x72.png';
            dropdownName.textContent = 'Guest';
            dropdownEmail.textContent = 'Not signed in';
        }
    }

    showAuthModal() {
        this.elements.authModal.style.display = 'flex';
    }
    
    hideAuthModal() {
        this.elements.authModal.style.display = 'none';
        this.elements.emailForm.classList.add('hidden');
    }
    
    showEmailForm() {
        this.elements.emailForm.classList.remove('hidden');
        this.elements.emailInput.focus();
    }
    
    hideEmailForm() {
        this.elements.emailForm.classList.add('hidden');
        this.elements.emailInput.value = '';
        this.elements.passwordInput.value = '';
    }
    
    async signInWithEmail() {
        const email = this.elements.emailInput.value.trim();
        const password = this.elements.passwordInput.value;
        
        if (!email || !password) {
            this.showToast('Please enter both email and password', 'warning');
            return;
        }
        
        try {
            await firebaseManager.signInWithEmail(email, password);
            this.hideEmailForm();
            this.showToast('Signed in successfully', 'success');
        } catch (error) {
            console.error('Sign in error:', error);
            this.showToast(error.message, 'error');
        }
    }
    
    async signUpWithEmail() {
        const email = this.elements.emailInput.value.trim();
        const password = this.elements.passwordInput.value;
        
        if (!email || !password) {
            this.showToast('Please enter both email and password', 'warning');
            return;
        }
        if (password.length < 6) {
            this.showToast('Password must be at least 6 characters', 'warning');
            return;
        }
        
        try {
            await firebaseManager.signUpWithEmail(email, password);
            this.hideEmailForm();
            this.showToast('Account created successfully', 'success');
        } catch (error) {
            console.error('Sign up error:', error);
            this.showToast(error.message, 'error');
        }
    }
    
    // ============ إدارة سجل المحادثات ============
    async loadChatHistory(isAuthenticated) {
        try {
            const userId = isAuthenticated ? this.currentUser.uid : null;
            const chats = await chatManager.getUserChats(userId);
            this.updateChatHistoryUI(chats);
            
            if (chats.length > 0) {
                if (!this.currentChatId) {
                    await this.loadChat(chats[0].id);
                } else {
                    await this.loadChat(this.currentChatId);
                }
            } else {
                this.startNewChat();
            }
        } catch (error) {
            console.error('Error loading chat history:', error);
            this.showToast('Could not load chat history.', 'error');
        }
    }
    
    updateChatHistoryUI(chats) {
        const container = document.getElementById('chat-history');
        if (!container) return;
        container.innerHTML = '';
        
        chats.forEach(chat => {
            const chatElement = document.createElement('div');
            chatElement.className = `chat-item ${chat.id === this.currentChatId ? 'active' : ''}`;
            chatElement.dataset.chatId = chat.id;
            
            chatElement.innerHTML = `
                <div class="chat-item-title">${chat.title}</div>
                <div class="chat-item-date">${new Date(chat.updatedAt).toLocaleDateString()}</div>
            `;
            
            chatElement.addEventListener('click', () => this.loadChat(chat.id));
            container.appendChild(chatElement);
        });
    }
    
    async loadChat(chatId) {
        try {
            this.currentChatId = chatId;
            const messages = await chatManager.getChatMessages(chatId);
            
            this.clearChatUI();
            
            messages.forEach(msg => {
                this.addMessageToUI(msg.content, msg.role);
            });
            
            document.querySelectorAll('.chat-item').forEach(item => {
                item.classList.toggle('active', item.dataset.chatId === chatId);
            });
            
            if (window.innerWidth < 768) {
                this.toggleSidebar(false);
            }
            
        } catch (error) {
            console.error('Error loading chat:', error);
            this.showToast('Error loading chat', 'error');
        }
    }
    
    clearChatUI() {
        this.elements.chatContainer.innerHTML = '';
    }
    
    async startNewChat() {
        this.currentChatId = null;
        this.clearChatUI();
        document.querySelectorAll('.chat-item').forEach(item => {
            item.classList.remove('active');
        });
        if (window.innerWidth < 768) {
            this.toggleSidebar(false);
        }
        this.elements.messageInput.focus();
    }
    
    async clearChatHistory() {
        if (!confirm('Are you sure you want to clear all chat history? This cannot be undone.')) {
            return;
        }
        
        try {
            await chatManager.clearUserChats(this.currentUser?.uid || null);
            this.startNewChat();
            this.showToast('Chat history cleared', 'success');
        } catch (error) {
            console.error('Error clearing chat history:', error);
            this.showToast('Error clearing history', 'error');
        }
    }

    // ============ الإعدادات ============
    showSettingsModal() {
        this.loadSettingsIntoUI();
        this.elements.settingsModal.classList.remove('hidden');
        this.elements.userDropdown.classList.add('hidden');
    }
    
    hideSettingsModal() {
        this.elements.settingsModal.classList.add('hidden');
    }
    
    loadSettingsIntoUI() {
        document.getElementById('theme-select').value = this.settings.theme;
        document.getElementById('font-size-select').value = this.settings.fontSize;
        document.getElementById('language-select').value = this.settings.language;
        document.getElementById('detail-level').value = this.settings.detailLevel;
        document.getElementById('auto-render-math').checked = this.settings.autoRenderMath;
        document.getElementById('math-format').value = this.settings.mathFormat;
        document.getElementById('save-history').checked = this.settings.saveHistory;
        document.getElementById('auto-sync').checked = this.settings.autoSync;
    }
    
    loadSettings() {
        const defaultSettings = {
            theme: 'auto',
            fontSize: 'medium',
            language: 'auto',
            detailLevel: 'balanced',
            autoRenderMath: true,
            mathFormat: 'svg',
            saveHistory: true,
            autoSync: true
        };
        
        const saved = localStorage.getItem('app_settings');
        return saved ? {...defaultSettings, ...JSON.parse(saved)} : defaultSettings;
    }
    
    saveSettings() {
        const settings = {
            theme: document.getElementById('theme-select').value,
            fontSize: document.getElementById('font-size-select').value,
            language: document.getElementById('language-select').value,
            detailLevel: document.getElementById('detail-level').value,
            autoRenderMath: document.getElementById('auto-render-math').checked,
            mathFormat: document.getElementById('math-format').value,
            saveHistory: document.getElementById('save-history').checked,
            autoSync: document.getElementById('auto-sync').checked
        };
        
        this.settings = settings;
        localStorage.setItem('app_settings', JSON.stringify(settings));
        
        this.applySettings();
        
        if (this.currentUser) {
            firebaseManager.saveUserSettings(this.currentUser.uid, settings);
        }
        
        this.hideSettingsModal();
        this.showToast('Settings saved', 'success');
    }
    
    resetSettings() {
        if (confirm('Reset all settings to default values?')) {
            localStorage.removeItem('app_settings');
            this.settings = this.loadSettings();
            this.applySettings();
            this.loadSettingsIntoUI();
            this.showToast('Settings reset to defaults', 'info');
        }
    }
    
    applySettings() {
        // تطبيق السمة
        const theme = this.settings.theme;
        let currentTheme;
        if (theme === 'auto') {
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            currentTheme = prefersDark ? 'dark' : 'light';
        } else {
            currentTheme = theme;
        }
        document.documentElement.setAttribute('data-theme', currentTheme);
        
        // تطبيق حجم الخط
        const fontSizeMap = {small: '14px', medium: '16px', large: '18px'};
        document.documentElement.style.fontSize = fontSizeMap[this.settings.fontSize] || '16px';
        
        // تحديث أيقونات السمة
        const sunIcon = document.getElementById('sun-icon');
        const moonIcon = document.getElementById('moon-icon');
        
        if (sunIcon && moonIcon) {
            if (currentTheme === 'dark') {
                sunIcon.classList.add('hidden');
                moonIcon.classList.remove('hidden');
            } else {
                sunIcon.classList.remove('hidden');
                moonIcon.classList.add('hidden');
            }
        }
    }
    
    async loadUserSettings() {
        if (!this.currentUser) return;
        
        try {
            const userSettings = await firebaseManager.getUserSettings(this.currentUser.uid);
            if (userSettings) {
                this.settings = {...this.settings, ...userSettings};
                localStorage.setItem('app_settings', JSON.stringify(this.settings));
                this.applySettings();
            }
        } catch (error) {
            console.error('Error loading user settings:', error);
        }
    }
    
    initMathJax() {
        if (window.MathJax) {
            window.MathJax.typesetPromise();
        }
    }

    // ============ عناصر التحكم والمساعدات ============
    toggleSidebar(force) {
        const isOpen = this.elements.sidebar.classList.contains('open');
        const shouldOpen = force !== undefined ? force : !isOpen;
        
        if (shouldOpen) {
            this.elements.sidebar.classList.add('open');
        } else {
            this.elements.sidebar.classList.remove('open');
        }
    }
    
    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        this.settings.theme = newTheme;
        localStorage.setItem('app_settings', JSON.stringify(this.settings));
        this.applySettings();
        
        this.showToast(`Switched to ${newTheme} theme`, 'info');
    }
    
    toggleUserDropdown() {
        const isVisible = !this.elements.userDropdown.classList.contains('hidden');
        this.elements.userDropdown.classList.toggle('hidden', isVisible);
    }
    
    handleOutsideClick(event) {
        // إغلاق القائمة المنسدلة للنقر خارجها
        if (this.elements.userDropdown && !this.elements.userDropdown.classList.contains('hidden') &&
            !this.elements.userDropdown.contains(event.target) &&
            !this.elements.userMenuBtn.contains(event.target)) {
            this.elements.userDropdown.classList.add('hidden');
        }
        
        // إغلاق الشريط الجانبي على الأجهزة المحمولة
        if (window.innerWidth < 768 && this.elements.sidebar &&
            this.elements.sidebar.classList.contains('open') &&
            !this.elements.sidebar.contains(event.target) &&
            !this.elements.menuToggle.contains(event.target)) {
            this.toggleSidebar(false);
        }
    }

    showToast(message, type = 'info') {
        const existingToast = document.querySelector('.toast');
        if (existingToast) existingToast.remove();
        
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        toast.style.cssText = `
            position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%);
            background: ${type === 'error' ? '#ef4444' : type === 'success' ? '#10b981' : type === 'warning' ? '#f59e0b' : '#3b82f6'};
            color: white; padding: 12px 24px; border-radius: 8px; z-index: 10000;
            animation: toastSlideIn 0.3s ease-out;
        `;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'toastSlideOut 0.3s ease-out';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    // ============ إجراءات الرسائل ============
    async copyMessage(messageId) {
        const messageElement = document.getElementById(messageId);
        const content = messageElement.dataset.originalContent;
        
        try {
            await navigator.clipboard.writeText(content);
            this.showToast('Message copied to clipboard', 'success');
        } catch (err) {
            console.error('Failed to copy:', err);
            this.showToast('Failed to copy message', 'error');
        }
    }
    
    async saveMessage(messageId) {
        if (!this.currentUser) {
            this.showToast('Please sign in to save messages', 'warning');
            return;
        }
        
        const messageElement = document.getElementById(messageId);
        const content = messageElement.querySelector('.message-content').innerHTML;
        
        try {
            await firebaseManager.saveMessage(this.currentUser.uid, content);
            this.showToast('Message saved to your collection', 'success');
        } catch (error) {
            console.error('Error saving message:', error);
            this.showToast('Failed to save message', 'error');
        }
    }
    
    async regenerateMessage(messageId) {
        const messageElement = document.getElementById(messageId);
        const messages = Array.from(this.elements.chatContainer.querySelectorAll('.message'));
        const currentIndex = messages.indexOf(messageElement);
        
        if (currentIndex > 0) {
            const userMessage = messages[currentIndex - 1];
            const userContent = userMessage.dataset.originalContent;
            
            messageElement.remove();
            
            this.elements.messageInput.value = userContent;
            this.sendMessage();
        }
    }

    // ============ تطبيق الويب التقدمي ============
    setupPWAInstall() {
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            this.deferredPrompt = e;
            setTimeout(() => {
                if (this.deferredPrompt) {
                    this.showInstallPrompt();
                }
            }, 5000);
        });
        
        window.addEventListener('appinstalled', () => {
            this.deferredPrompt = null;
            this.showToast('App installed successfully!', 'success');
        });
    }
    
    showInstallPrompt() {
        if (confirm('Install AI Study Assistant as an app for better experience?')) {
            this.installPWA();
        }
    }
    
    async installPWA() {
        if (this.deferredPrompt) {
            this.deferredPrompt.prompt();
            const {outcome} = await this.deferredPrompt.userChoice;
            console.log(`User response to the install prompt: ${outcome}`);
            this.deferredPrompt = null;
        }
    }
    
    checkForUpdates() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready.then(registration => {
                registration.update();
            });
        }
    }
}

// تهيئة التطبيق عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', () => {
    window.app = new StudyAssistantApp();
});