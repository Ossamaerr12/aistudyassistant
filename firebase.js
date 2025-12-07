// ===================================
// CONSTANTS
// ===================================
// مفتاح التخزين المحلي الخاص بدردشات وضع الضيف
const LOCAL_STORAGE_KEY = 'ai_study_assistant_chats'; 

// ===================================
// Helper Function: Unique Local ID Generator
// ===================================
// وظيفة مساعدة لتوليد معرّف فريد ومقاوم للتكرار للمحادثات المحلية.
function generateLocalChatId() {
    return 'local_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

// ===================================
// 1. Firebase Manager Class
// (Handles Initialization, Auth, and Firestore I/O)
// ===================================
class FirebaseManager {
    constructor() {
        this.firebaseConfig = {
            apiKey: "AIzaSyCEJBMMHwGUg-HruBmuiYLzYQoyiCrFw1U",
            authDomain: "attendencesystem-9ce04.firebaseapp.com",
            databaseURL: "https://attendencesystem-9ce04-default-rtdb.firebaseio.com",
            projectId: "attendencesystem-9ce04",
            storageBucket: "attendencesystem-9ce04.firebasestorage.app",
            messagingSenderId: "50229536052",
            appId: "1:50229536052:web:b5483b544d2a6efd037161"
        };

        this.app = null;
        this.auth = null;
        this.db = null;
        this.authListeners = [];
        
        // تم إزالة التحقق القديم من typeof firebase === 'undefined'
    }

    async init() {
        try {
            this.app = firebase.initializeApp(this.firebaseConfig);
            this.auth = firebase.auth();
            this.db = firebase.firestore();

            // Enable offline persistence (modern method) - يحل مشكلة التحذير
            await this.enablePersistence();

            console.log('Firebase initialized successfully');
            return true;
        } catch (error) {
            console.error('Firebase initialization error:', error);
            return false;
        }
    }

    async enablePersistence() {
        try {
            await firebase.firestore().enablePersistence({ synchronizeTabs: true });
            console.log('Firestore persistence enabled');
        } catch (err) {
            console.warn('Persistence warning (may occur if running locally or due to browser constraints):', err.message);
        }
    }

    // --- Authentication Methods ---

    async signInWithGoogle() {
        try {
            const provider = new firebase.auth.GoogleAuthProvider();
            provider.addScope('profile');
            provider.addScope('email');
            const result = await this.auth.signInWithPopup(provider);
            return result.user;
        } catch (error) {
            console.error('Google sign in error:', error);
            throw error;
        }
    }

    async signInWithEmail(email, password) {
        try {
            const result = await this.auth.signInWithEmailAndPassword(email, password);
            return result.user;
        } catch (error) {
            console.error('Email sign in error:', error);
            throw error;
        }
    }

    async signUpWithEmail(email, password, displayName = null) {
        try {
            const result = await this.auth.createUserWithEmailAndPassword(email, password);
            if (displayName) await result.user.updateProfile({ displayName });
            await this.createUserDocument(result.user.uid, {
                email, displayName, createdAt: firebase.firestore.FieldValue.serverTimestamp(), settings: {}
            });
            return result.user;
        } catch (error) {
            console.error('Email sign up error:', error);
            throw error;
        }
    }

    async signOut() {
        try {
            await this.auth.signOut();
        } catch (error) {
            console.error('Sign out error:', error);
            throw error;
        }
    }

    onAuthStateChanged(callback) {
        if (this.auth) {
            this.auth.onAuthStateChanged(callback);
            this.authListeners.push(callback);
        } else {
            console.error("Firebase Auth not initialized when calling onAuthStateChanged.");
        }
    }

    // --- Firestore Methods (User Data & Settings) ---

    async createUserDocument(uid, data) {
        try {
            await this.db.collection('users').doc(uid).set(data, { merge: true });
        } catch (error) {
            console.error('Error creating user document:', error);
            throw error;
        }
    }

    async getUserSettings(uid) {
        try {
            const doc = await this.db.collection('users').doc(uid).get();
            return doc.exists ? doc.data().settings || null : null;
        } catch (error) {
            console.error('Error getting user settings:', error);
            return null;
        }
    }

    async saveUserSettings(uid, settings) {
        try {
            await this.db.collection('users').doc(uid).set({
                settings,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        } catch (error) {
            console.error('Error saving user settings:', error);
            throw error;
        }
    }

    // --- Firestore Methods (Saved Messages) ---

    async saveMessage(uid, content) {
        try {
            const messageRef = await this.db.collection('users').doc(uid).collection('saved_messages').add({
                content, createdAt: firebase.firestore.FieldValue.serverTimestamp(), tags: []
            });
            return messageRef.id;
        } catch (error) {
            console.error('Error saving message:', error);
            throw error;
        }
    }

    async getSavedMessages(uid, limit = 50) {
        try {
            const snapshot = await this.db.collection('users').doc(uid)
                .collection('saved_messages').orderBy('createdAt', 'desc').limit(limit).get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            console.error('Error getting saved messages:', error);
            return [];
        }
    }

    async deleteSavedMessage(uid, messageId) {
        try {
            await this.db.collection('users').doc(uid)
                .collection('saved_messages').doc(messageId).delete();
        } catch (error) {
            console.error('Error deleting saved message:', error);
            throw error;
        }
    }
}

// ===================================
// 2. Chat Manager Class
// (Handles Chat Logic, Supports Firestore and Local Storage)
// ===================================
class ChatManager {
    constructor(firebaseManager) {
        this.fb = firebaseManager;
    }

    async createChat(userId, title = 'New Chat') {
        try {
            if (userId) {
                // Online/Registered Mode (Firestore)
                const chatRef = await this.fb.db.collection('chats').add({
                    userId,
                    title,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
                    messageCount: 0, settings: {}
                });
                return chatRef.id;
            } else {
                // Offline/Guest Mode (Local Storage)
                const localChatId = generateLocalChatId();
                // **تعديل: استخدام مفتاح Local Storage الجديد**
                const chats = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || '{}');
                chats[localChatId] = { id: localChatId, title, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), messages: [] };
                // **تعديل: استخدام مفتاح Local Storage الجديد**
                localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(chats));
                return localChatId;
            }
        } catch (error) {
            console.error('Error creating chat:', error);
            return null; 
        }
    }

    async addMessage(chatId, userId, role, content, messageId = null) {
        
        try {
            if (userId) {
                // Online/Registered Mode (Firestore)
                const messageData = { 
                    chatId, 
                    userId, 
                    role, 
                    content, 
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(), 
                    messageId: messageId || 'msg_' + Date.now() 
                };
                await this.fb.db.collection('messages').add(messageData);
                await this.fb.db.collection('chats').doc(chatId).update({
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
                    lastMessage: content.substring(0, 100),
                    messageCount: firebase.firestore.FieldValue.increment(1)
                });
            } else {
                // Offline/Guest Mode (Local Storage)
                const messageData = { 
                    chatId, 
                    userId: null, 
                    role, 
                    content, 
                    createdAt: new Date().toISOString(), // Use ISO string for local storage
                    messageId: messageId || 'msg_' + Date.now().toString(36) 
                };
                this.saveLocalMessage(chatId, messageData);
            }
            return messageId;
        } catch (error) {
            console.error('Error adding message:', error);
            throw error;
        }
    }

    async getChatMessages(chatId, limit = 100) {
        try {
            if (chatId.startsWith('local_')) return this.getLocalMessages(chatId);
            
            // Online/Registered Mode
            const snapshot = await this.fb.db.collection('messages')
                .where('chatId', '==', chatId)
                .orderBy('createdAt', 'asc').limit(limit).get();
            
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            console.error('Error getting chat messages:', error);
            return [];
        }
    }

    async getUserChats(userId, limit = 20) {
        try {
            if (!userId) return this.getLocalChats();
            
            // Online/Registered Mode
            const snapshot = await this.fb.db.collection('chats')
                .where('userId', '==', userId)
                .orderBy('updatedAt', 'desc').limit(limit).get();
            
            // Convert Firestore Timestamp to ISO string for consistent output format
            return snapshot.docs.map(doc => ({ 
                id: doc.id, 
                ...doc.data(), 
                updatedAt: doc.data().updatedAt.toDate().toISOString() 
            }));
        } catch (error) {
            console.error('Error getting user chats:', error);

            // **تعديل: معالجة خطأ الأذونات (Missing or insufficient permissions)**
            if (error.code === 'permission-denied') {
                console.warn('Permission denied to fetch user chats from Firestore. Returning local chats as fallback.');
                return this.getLocalChats(); 
            }

            return [];
        }
    }

    async updateChatTitle(chatId, title) {
        try {
            if (chatId.startsWith('local_')) {
                // **تعديل: استخدام مفتاح Local Storage الجديد**
                const chats = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || '{}');
                if (chats[chatId]) {
                    chats[chatId].title = title;
                    chats[chatId].updatedAt = new Date().toISOString();
                    // **تعديل: استخدام مفتاح Local Storage الجديد**
                    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(chats));
                }
                return;
            }
            await this.fb.db.collection('chats').doc(chatId).update({ title, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
        } catch (error) {
            console.error('Error updating chat title:', error);
            throw error;
        }
    }

    async deleteChat(chatId, userId) {
        try {
            if (userId) {
                // Online/Registered Mode
                await this.fb.db.collection('chats').doc(chatId).delete();
                
                // Delete messages using a batch operation for efficiency
                const messagesSnapshot = await this.fb.db.collection('messages').where('chatId', '==', chatId).get();
                const batch = this.fb.db.batch();
                messagesSnapshot.docs.forEach(doc => batch.delete(doc.ref));
                await batch.commit();
            } else {
                // Offline/Guest Mode
                this.deleteLocalChat(chatId);
            }
        } catch (error) {
            console.error('Error deleting chat:', error);
            throw error;
        }
    }

    async clearUserChats(userId) {
        try {
            if (userId) {
                const chats = await this.getUserChats(userId);
                // Execute deletion concurrently
                await Promise.all(chats.map(chat => this.deleteChat(chat.id, userId)));
            } else {
                // **تعديل: استخدام مفتاح Local Storage الجديد**
                localStorage.removeItem(LOCAL_STORAGE_KEY);
            }
        } catch (error) {
            console.error('Error clearing user chats:', error);
            throw error;
        }
    }

    // --- Local storage helpers ---

    saveLocalMessage(chatId, messageData) {
        // **تعديل: استخدام مفتاح Local Storage الجديد**
        const chats = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || '{}');
        if (!chats[chatId]) {
             // Fallback creation if chat ID somehow doesn't exist (e.g. initial load)
            chats[chatId] = { id: chatId, title: 'Guest Chat', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), messages: [] };
        }
        
        // Ensure message data uses ISO string for local storage consistency
        const messageToSave = { 
            ...messageData, 
            createdAt: new Date().toISOString()
        };
        
        chats[chatId].messages.push(messageToSave);
        chats[chatId].updatedAt = new Date().toISOString();
        // **تعديل: استخدام مفتاح Local Storage الجديد**
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(chats));
    }

    getLocalMessages(chatId) {
        // **تعديل: استخدام مفتاح Local Storage الجديد**
        const chats = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || '{}');
        return chats[chatId]?.messages || [];
    }

    getLocalChats() {
        // **تعديل: استخدام مفتاح Local Storage الجديد**
        const chats = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || '{}');
        // Map and prepare for display/sorting
        return Object.values(chats).map(chat => ({ 
            id: chat.id, 
            title: chat.title, 
            updatedAt: chat.updatedAt, 
            messageCount: chat.messages?.length || 0 
        }))
            // Sort by updatedAt descending (newest chat first)
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    }

    deleteLocalChat(chatId) {
        // **تعديل: استخدام مفتاح Local Storage الجديد**
        const chats = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || '{}');
        delete chats[chatId];
        // **تعديل: استخدام مفتاح Local Storage الجديد**
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(chats));
    }
}

// ===================================
// Initialization and Global Exposure
// ===================================
// إنشاء مثيلات (Instances) للمديرين
const firebaseManager = new FirebaseManager();
const chatManager = new ChatManager(firebaseManager);

// عرض المديرين على الكائن العام (window) لسهولة الوصول إليهما
window.firebaseManager = firebaseManager;
window.chatManager = chatManager;