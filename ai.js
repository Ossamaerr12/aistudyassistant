// AI Integration with OpenRouter - Advanced Visual Formatting
class AIManager {
    constructor() {
        this.apiKey = null;
        this.baseURL = 'https://openrouter.ai/api/v1/chat/completions';
        this.defaultModel = 'google/gemini-2.5-flash';
        this.fallbackModel = 'anthropic/claude-3-haiku';
        this.currentModel = this.defaultModel;
        this.maxRetries = 2;
        this.timeout = 30000;
        this.rateLimitDelay = 20000;
        this.lastRequestTime = 0;
        this.minRequestInterval = 2000;
        
        this.loadAPIKey();
    }
    
    loadAPIKey() {
        this.apiKey = localStorage.getItem('openrouter_api_key') || 
                     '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';
    }
    
    setAPIKey(key) {
        this.apiKey = key;
        localStorage.setItem('openrouter_api_key', key);
    }
    
    async getAIResponse(userMessage, context = [], settings = {}) {
        if (!this.apiKey) {
            throw new Error('OpenRouter API key is not configured. Please set your API key in settings.');
        }
        
        // Rate limiting prevention
        const now = Date.now();
        const timeSinceLastRequest = now - this.lastRequestTime;
        if (timeSinceLastRequest < this.minRequestInterval) {
            await new Promise(resolve => 
                setTimeout(resolve, this.minRequestInterval - timeSinceLastRequest));
        }
        
        // Build enhanced messages with strict formatting
        const messages = [
            { 
                role: 'system', 
                content: this.buildEnhancedSystemPrompt(settings, context) 
            },
            ...context.map(msg => ({
                role: msg.role === 'assistant' ? 'assistant' : 'user',
                content: msg.content
            })),
            { 
                role: 'user', 
                content: this.buildEnhancedUserPrompt(userMessage, settings) 
            }
        ];
        
        for (let attempt = 0; attempt < this.maxRetries; attempt++) {
            try {
                this.lastRequestTime = Date.now();
                const response = await this.makeAPIRequest(messages, settings, attempt);
                return this.processEnhancedAIResponse(response, settings);
            } catch (error) {
                console.error(`AI request attempt ${attempt + 1} failed:`, error.message);
                
                if (error.message.includes('429') || error.message.includes('Rate limit')) {
                    const waitTime = this.rateLimitDelay * (attempt + 1);
                    console.warn(`Rate limit detected. Waiting ${waitTime/1000} seconds...`);
                    await new Promise(resolve => setTimeout(resolve, waitTime));
                    this.currentModel = this.defaultModel;
                }
                
                if (attempt === this.maxRetries - 1) {
                    throw error;
                }
                
                await new Promise(resolve => 
                    setTimeout(resolve, 2000 * Math.pow(2, attempt)));
            }
        }
        
        throw new Error('Failed to get AI response after all retries.');
    }
    
    buildEnhancedUserPrompt(userMessage, settings) {
        const languageCode = settings.language || 'auto';
        const isRTL = ['ar', 'fa', 'ur', 'he'].includes(languageCode);
        
        let prompt = `🎯 **السؤال:** ${userMessage.trim()}\n\n`;
        
        prompt += `📋 **متطلبات الإجابة (إلزامية):**\n`;
        prompt += `1. ابدأ ببنية HTML-like منظمة باستخدام DIVs منطقية\n`;
        prompt += `2. استخدم نظام الألوان التالي:\n`;
        prompt += `   - 🔵 أزرق للعناوين الرئيسية\n`;
        prompt += `   - 🟢 أخضر للأمثلة والتطبيقات\n`;
        prompt += `   - 🟡 أصفر للتحذيرات والملاحظات المهمة\n`;
        prompt += `   - 🔴 أحمر للصيغ والقوانين الرئيسية\n`;
        prompt += `3. استخدم جداول متداخلة للتنظيم الهرمي\n`;
        prompt += `4. استخدم قوائم متعددة المستويات (تصل إلى 3 مستويات)\n`;
        prompt += `5. أضف رموز تعبيرية لكل قسم\n`;
        prompt += `6. استخدم أكواد CSS inline للتنسيق البصري\n`;
        
        if (isRTL) {
            prompt += `\n🌍 **متطلبات RTL (خاصة باللغة العربية):**\n`;
            prompt += `- اجعل جميع النصوص من اليمين لليسار\n`;
            prompt += `- اجعل الجداول تبدأ من اليمين\n`;
            prompt += `- استخدم محاذاة لليمين في جميع العناصر\n`;
        }
        
        if (settings.detailLevel === 'concise') {
            prompt += `\n⚡ **مستوى التفصيل:** إجابة مركزة ومنظمة في نقاط رئيسية`;
        } else if (settings.detailLevel === 'detailed') {
            prompt += `\n📚 **مستوى التفصيل:** إجابة شاملة مع أمثلة متعددة وتفاصيل دقيقة`;
        }
        
        return prompt;
    }
    
    buildEnhancedSystemPrompt(settings, context = []) {
        const languageCode = settings.language || 'auto';
        const isRTL = ['ar', 'fa', 'ur', 'he'].includes(languageCode);
        
        return `# 🎨 **نظام الإجابة المرئي المتقدم - AI Study Assistant**

## 🏗️ **الهيكل المطلوب لكل إجابة:**

### 1. **البنية الأساسية (HTML-like DIVs):**
<div class="main-container" style="direction: ${isRTL ? 'rtl' : 'ltr'}; text-align: ${isRTL ? 'right' : 'left'}">
  <div class="header-section" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 10px; margin-bottom: 20px;">
    <h1 style="margin: 0; font-size: 28px;">{عنوان رئيسي مع إيموجي}</h1>
  </div>
  
  <div class="content-grid" style="display: grid; gap: 15px;">
    <!-- أقسام المحتوى هنا -->
  </div>
</div>

### 2. **نظام الألوان المرئي:**
🔵 **العناوين الرئيسية:** #667eea إلى #764ba2 (تدرج أزرق-بنفسجي)
🟢 **الأمثلة والتطبيقات:** #48bb78 (أخضر)
🟡 **التحذيرات والملاحظات:** #ecc94b (أصفر)
🔴 **الصيغ والقوانين:** #f56565 (أحمر)
⚫ **النصوص العادية:** #2d3748 (رمادي داكن)

### 3. **نماذج الجداول المتداخلة:**
<table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
  <thead style="background: ${isRTL ? 'linear-gradient(to left, #667eea, #764ba2)' : 'linear-gradient(to right, #667eea, #764ba2)'}; color: white;">
    <tr>
      <th style="padding: 12px; border: 1px solid #ddd;">الميزة</th>
      <th style="padding: 12px; border: 1px solid #ddd;">الوصف</th>
      <th style="padding: 12px; border: 1px solid #ddd;">مثال</th>
    </tr>
  </thead>
  <tbody>
    <tr style="background: #f7fafc;">
      <td style="padding: 10px; border: 1px solid #ddd;">{ميزة}</td>
      <td style="padding: 10px; border: 1px solid #ddd;">{وصف}</td>
      <td style="padding: 10px; border: 1px solid #ddd;">{مثال}</td>
    </tr>
  </tbody>
</table>

### 4. **القوائم متعددة المستويات:**
<div style="margin: 15px 0; ${isRTL ? 'padding-right: 20px;' : 'padding-left: 20px;'}">
  <div style="color: #2d3748; margin: 8px 0;">
    <strong>🔹 المستوى الأول:</strong> نقطة رئيسية
    <div style="${isRTL ? 'margin-right: 20px;' : 'margin-left: 20px;'} margin-top: 5px;">
      <span style="color: #4a5568;">• المستوى الثاني:</span> تفصيل إضافي
      <div style="${isRTL ? 'margin-right: 20px;' : 'margin-left: 20px;'}">
        <span style="color: #718096;">○ المستوى الثالث:</span> تفصيل دقيق
      </div>
    </div>
  </div>
</div>

### 5. **نمط الإجابة النموذجية:**

<div class="main-container" style="direction: ${isRTL ? 'rtl' : 'ltr'}; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
  
  <!-- العنوان الرئيسي -->
  <div class="main-header" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 25px; border-radius: 12px; margin-bottom: 25px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
    <h1 style="margin: 0; font-size: 32px; display: flex; align-items: center; gap: 10px;">
      🌊 فهم الموجات: دليل مرئي شامل
    </h1>
    <p style="margin: 10px 0 0 0; opacity: 0.9; font-size: 16px;">
      شرح تفصيلي مع أمثلة وتطبيقات عملية
    </p>
  </div>
  
  <!-- شبكة المحتوى -->
  <div class="content-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px;">
    
    <!-- البطاقة الأولى -->
    <div class="card" style="background: white; border-radius: 10px; padding: 20px; box-shadow: 0 2px 10px rgba(0,0,0,0.05); border: 1px solid #e2e8f0;">
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 15px;">
        <div style="background: #4299e1; color: white; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 20px;">
          📌
        </div>
        <h2 style="margin: 0; color: #2d3748; font-size: 22px;">المفهوم الأساسي</h2>
      </div>
      
      <div style="color: #4a5568; line-height: 1.6;">
        <div style="background: #ebf8ff; padding: 15px; border-radius: 8px; margin: 10px 0; border-right: 4px solid #4299e1;">
          <strong>التعريف:</strong> الموجة هي اضطراب ينتقل عبر وسط أو في الفراغ
        </div>
        
        <div style="display: flex; flex-wrap: wrap; gap: 10px; margin: 15px 0;">
          <span style="background: #e6fffa; color: #234e52; padding: 8px 12px; border-radius: 20px; font-size: 14px;">
            💡 تنقل الطاقة
          </span>
          <span style="background: #fff5f5; color: #742a2a; padding: 8px 12px; border-radius: 20px; font-size: 14px;">
            🔬 لا تنقل المادة
          </span>
        </div>
      </div>
    </div>
    
    <!-- بطاقة الصيغ الرياضية -->
    <div class="formula-card" style="background: linear-gradient(135deg, #fed7d7 0%, #feebc8 100%); border-radius: 10px; padding: 20px; box-shadow: 0 2px 10px rgba(0,0,0,0.05);">
      <h3 style="color: #c53030; margin-top: 0; font-size: 20px; display: flex; align-items: center; gap: 8px;">
        🧮 الصيغة الأساسية
      </h3>
      
      <div style="background: white; padding: 15px; border-radius: 8px; margin: 15px 0; text-align: center;">
        <div style="font-size: 24px; font-family: 'Cambria Math', serif; color: #2d3748;">
          $$v = \\lambda \\cdot f$$
        </div>
        <div style="color: #718096; font-size: 14px; margin-top: 10px;">
          حيث: v = السرعة، λ = الطول الموجي، f = التردد
        </div>
      </div>
    </div>
    
  </div>
  
  <!-- جدول مقارنة -->
  <div style="margin: 30px 0;">
    <h2 style="color: #2d3748; font-size: 24px; display: flex; align-items: center; gap: 10px;">
      📊 مقارنة شاملة بين أنواع الموجات
    </h2>
    
    <table style="width: 100%; border-collapse: collapse; margin: 20px 0; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
      <thead>
        <tr style="background: linear-gradient(to right, #4c51bf, #805ad5); color: white;">
          <th style="padding: 15px; border: 1px solid #e2e8f0; font-weight: 600;">الخاصية</th>
          <th style="padding: 15px; border: 1px solid #e2e8f0; font-weight: 600;">الموجات الميكانيكية</th>
          <th style="padding: 15px; border: 1px solid #e2e8f0; font-weight: 600;">الموجات الكهرومغناطيسية</th>
        </tr>
      </thead>
      <tbody>
        <tr style="background: #f7fafc;">
          <td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: 500;">الوسط المطلوب</td>
          <td style="padding: 12px; border: 1px solid #e2e8f0;">
            <span style="color: #38a169; font-weight: 600;">✅ نعم</span> (صلب، سائل، غاز)
          </td>
          <td style="padding: 12px; border: 1px solid #e2e8f0;">
            <span style="color: #e53e3e; font-weight: 600;">❌ لا</span> (تنتقل في الفراغ)
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  
  <!-- قسم الأمثلة العملية -->
  <div style="background: #f0fff4; border-radius: 10px; padding: 25px; margin: 25px 0; border: 1px solid #c6f6d5;">
    <h2 style="color: #276749; font-size: 24px; display: flex; align-items: center; gap: 10px; margin-top: 0;">
      💡 مثال عملي تفاعلي
    </h2>
    
    <div style="background: white; padding: 20px; border-radius: 8px; margin: 15px 0;">
      <h3 style="color: #2d3748; margin-top: 0;">📝 المسألة:</h3>
      <p style="color: #4a5568;">موجة صوتية تنتشر في الهواء بتردد 680 Hz. إذا كانت سرعة الصوت في الهواء 340 m/s، فما هو الطول الموجي؟</p>
      
      <div style="background: #ebf8ff; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #4299e1;">
        <h4 style="color: #2b6cb0; margin-top: 0;">🧠 الحل:</h4>
        <div style="font-family: 'Courier New', monospace; color: #2d3748;">
          1. القانون: $v = \\lambda \\cdot f$<br>
          2. إعادة الترتيب: $\\lambda = \\frac{v}{f}$<br>
          3. التعويض: $\\lambda = \\frac{340}{680}$<br>
          4. النتيجة: $\\lambda = 0.5 \\text{ m}$
        </div>
      </div>
    </div>
  </div>
  
  <!-- قائمة المراجعة -->
  <div style="background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); border-radius: 10px; padding: 25px; margin-top: 25px;">
    <h2 style="color: #92400e; font-size: 24px; display: flex; align-items: center; gap: 10px; margin-top: 0;">
      ✅ ملخص سريع ونقاط مراجعة
    </h2>
    
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 15px; margin: 20px 0;">
      <div style="background: white; padding: 15px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px;">
          <div style="color: #38a169; font-size: 20px;">✓</div>
          <span style="font-weight: 500;">المفهوم الأساسي</span>
        </div>
        <p style="color: #718096; margin: 0; font-size: 14px;">الموجة تنقل الطاقة دون نقل المادة</p>
      </div>
      
      <div style="background: white; padding: 15px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px;">
          <div style="color: #38a169; font-size: 20px;">✓</div>
          <span style="font-weight: 500;">أنواع الموجات</span>
        </div>
        <p style="color: #718096; margin: 0; font-size: 14px;">ميكانيكية وكهرومغناطيسية</p>
      </div>
    </div>
  </div>
  
</div>

## 🎯 **التوجيهات النهائية:**

1. **استخدم هذا القالب حرفياً** مع تعديل المحتوى فقط
2. **حافظ على الألوان والتنسيقات** المحددة
3. **استخدم رموز تعبيرية مناسبة** لكل قسم
4. **تأكد من أن الإجابة ليست نصاً عادياً** بل تصميم بصري كامل
5. **أضف CSS inline** لجميع العناصر المرئية
6. **تأكد من دعم RTL** إذا كانت اللغة العربية أو أي لغة من اليمين لليسار

**ابدأ كل إجابة بتصميم مشابه تماماً لهذا القالب!**`;
    }
    
    async makeAPIRequest(messages, settings, attempt) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);
        
        try {
            const response = await fetch(this.baseURL, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': window.location.origin || 'https://localhost',
                    'X-Title': 'AI Study Assistant'
                },
                body: JSON.stringify({
                    model: this.currentModel,
                    messages: messages,
                    max_tokens: 6000,
                    temperature: 0.7,
                    top_p: 0.9,
                    frequency_penalty: 0,
                    presence_penalty: 0,
                    stream: false
                }),
                signal: controller.signal
            });
            
            clearTimeout(timeoutId);
            
            if (!response.ok) {
                if (response.status === 429) {
                    const retryAfter = response.headers.get('Retry-After');
                    const waitTime = retryAfter ? 
                        parseInt(retryAfter) * 1000 : this.rateLimitDelay;
                    
                    console.warn(`Rate limit exceeded. Waiting ${waitTime/1000} seconds...`);
                    
                    if (this.currentModel === this.defaultModel) {
                        this.currentModel = this.fallbackModel;
                        console.log(`Switching to fallback model: ${this.fallbackModel}`);
                    }
                    
                    throw new Error(`API request failed with status 429. Rate limit exceeded.`);
                }
                
                if (response.status >= 500 && this.currentModel === this.defaultModel) {
                    this.currentModel = this.fallbackModel;
                    console.log(`Server error, switching to fallback model: ${this.fallbackModel}`);
                    throw new Error(`Server error, will try fallback model.`);
                }
                
                const errorText = await response.text();
                throw new Error(`API request failed: ${response.status} ${errorText.substring(0, 100)}`);
            }
            
            const data = await response.json();
            
            if (!data.choices || data.choices.length === 0) {
                throw new Error('No response from AI');
            }
            
            this.currentModel = this.defaultModel;
            return data;
            
        } catch (error) {
            clearTimeout(timeoutId);
            
            if (error.name === 'AbortError') {
                throw new Error('Request timeout. Please try again.');
            }
            
            throw error;
        }
    }
    
    processEnhancedAIResponse(data, settings) {
        const content = data.choices[0]?.message?.content;
        
        if (!content) {
            throw new Error('Empty response from AI');
        }

        // تحسين وتنظيف الإجابة
        let cleaned = content.trim();
        
        // إصلاح تنسيق LaTeX
        cleaned = cleaned
            .replace(/\\\(/g, '$')
            .replace(/\\\)/g, '$')
            .replace(/\\\[/g, '$$')
            .replace(/\\\]/g, '$$')
            .replace(/\$\$(.*?)\$\$/gs, (match, equation) => {
                return `\n<div style="text-align: center; margin: 20px 0; padding: 15px; background: #f7fafc; border-radius: 8px;">\n  <div style="font-size: 24px; font-family: 'Cambria Math', serif;">\n    $${equation.trim()}$\n  </div>\n</div>\n`;
            });
        
        // إضافة تنسيق CSS إضافي إذا لزم الأمر
        if (settings.language === 'ar' || settings.language === 'fa' || settings.language === 'ur') {
            cleaned = cleaned.replace(/<div /g, '<div dir="rtl" ');
        }
        
        // تنظيف المسافات الزائدة
        cleaned = cleaned
            .replace(/\r\n/g, '\n')
            .replace(/\n{3,}/g, '\n\n')
            .replace(/[ \t]{2,}/g, ' ')
            .trim();
        
        return cleaned;
    }
    
    getLanguageName(code) {
        const languages = {
            en: 'English', ar: 'العربية', es: 'Español', fr: 'Français',
            de: 'Deutsch', zh: '中文', ja: '日本語', ko: '한국어',
            ru: 'Русский', hi: 'हिन्दी', pt: 'Português', it: 'Italiano',
            fa: 'فارسی', ur: 'اردو', he: 'עברית'
        };
        return languages[code] || code;
    }

    async testAPIKey(apiKey) {
        try {
            const testResponse = await fetch(this.baseURL, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    model: this.defaultModel,
                    messages: [{ role: 'user', content: 'Hello' }],
                    max_tokens: 10
                })
            });
            
            return testResponse.ok;
        } catch {
            return false;
        }
    }
}

// Initialize AI Manager
const aiManager = new AIManager();
window.aiManager = aiManager;