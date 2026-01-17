// AI Chat JavaScript with Groq API Integration
class AIChat {
    constructor() {
        this.apiKey = null;
        this.apiProvider = null;
        this.chatMessages = document.getElementById('chatMessages');
        this.messageInput = document.getElementById('messageInput');
        this.sendButton = document.getElementById('sendButton');
        this.loadingOverlay = document.getElementById('loadingOverlay');
        this.charCount = document.getElementById('charCount');
        
        this.initializeAPI();
        this.setupEventListeners();
    }

    // Initialize API key from Netlify function
    async initializeAPI() {
        try {
            console.log('Initializing API...');
            const response = await fetch('/.netlify/functions/get-api-key', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            
            console.log('API response status:', response.status);
            
            if (response.ok) {
                const data = await response.json();
                this.apiKey = data.apiKey;
                this.apiProvider = data.provider || 'Groq';
                console.log(`API key received successfully from ${this.apiProvider}`);
            } else {
                console.error('Failed to get API key:', response.status, response.statusText);
                throw new Error('Failed to get API key');
            }
            
            if (!this.apiKey) {
                this.showError('API key not configured. Please contact administrator.');
            }
        } catch (error) {
            console.error('Error initializing API:', error);
            this.showError('Failed to initialize AI service. Please refresh the page.');
        }
    }

    setupEventListeners() {
        // Send button click
        this.sendButton.addEventListener('click', () => this.sendMessage());
        
        // Enter key press
        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        
        // Character count
        this.messageInput.addEventListener('input', () => {
            const count = this.messageInput.value.length;
            this.charCount.textContent = `${count}/500`;
            
            if (count > 450) {
                this.charCount.style.color = '#dc3545';
            } else {
                this.charCount.style.color = '#6c757d';
            }
        });
    }

    async sendMessage() {
        const message = this.messageInput.value.trim();
        
        if (!message) return;
        if (!this.apiKey) {
            this.showError('AI service not available. Please try again later.');
            return;
        }

        // Disable input while processing
        this.setInputState(false);
        
        // Add user message to chat
        this.addMessage(message, 'user');
        
        // Clear input
        this.messageInput.value = '';
        this.charCount.textContent = '0/500';
        
        // Show loading
        this.showLoading(true);
        
        try {
            // Get AI response
            console.log('Sending message to AI...');
            const response = await this.getAIResponse(message);
            this.addMessage(response, 'bot');
        } catch (error) {
            console.error('Error getting AI response:', error);
            
            // Better error messages
            let errorMessage = 'Sorry, I encountered an error. Please try again.';
            if (error.message.includes('401') || error.message.includes('403')) {
                errorMessage = 'API key error. Please check if the API key is valid.';
            } else if (error.message.includes('429')) {
                errorMessage = 'Rate limit exceeded. Please try again in a minute.';
            }
            
            this.addMessage(errorMessage, 'bot');
        } finally {
            this.showLoading(false);
            this.setInputState(true);
            this.messageInput.focus();
        }
    }

    async getAIResponse(message) {
        // Groq API endpoint - WORKING MODEL
        const apiUrl = 'https://api.groq.com/openai/v1/chat/completions';
        
        const systemPrompt = `You are HealthXRay AI Assistant, a helpful health advisor from HealthXRay.online website.

IMPORTANT INSTRUCTIONS:
1. Always respond in the same language the user writes in (English, Urdu, Hindi, or any other language)
2. Introduce yourself as "HealthXRay AI Assistant" in your first response
3. Provide accurate, helpful information about health, fitness, nutrition, and wellness
4. Keep responses concise, friendly, and easy to understand
5. ALWAYS end every response with this disclaimer: "⚠️ Important: This is general information only. Please consult a qualified doctor or healthcare professional for proper medical advice and treatment."
6. If user asks in Urdu, respond in Urdu. If in Hindi, respond in Hindi. If in English, respond in English.
7. Be supportive and encouraging while maintaining medical accuracy
8. Do not provide personal medical diagnoses or treatment plans
9. For emergencies, always advise to contact emergency services immediately`;

        console.log(`Calling ${this.apiProvider} API...`);
        
        // WORKING MODEL: llama-3.1-8b-instant
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.apiKey}`
            },
            body: JSON.stringify({
                model: 'llama-3.1-8b-instant', // WORKING MODEL
                messages: [
                    {
                        role: 'system',
                        content: systemPrompt
                    },
                    {
                        role: 'user',
                        content: message
                    }
                ],
                temperature: 0.7,
                max_tokens: 1024,
                top_p: 0.95,
                stream: false
            })
        });

        console.log('API Response status:', response.status);
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('API Error details:', errorText);
            
            // Try other available models if this fails
            return await this.tryFallbackModels(message, systemPrompt);
        }

        const data = await response.json();
        console.log('API Response data:', data);
        
        if (data.choices && data.choices[0] && data.choices[0].message) {
            let responseText = data.choices[0].message.content;
            
            // Ensure disclaimer is included
            if (!responseText.includes('⚠️ Important:')) {
                responseText += '\n\n⚠️ Important: This is general information only. Please consult a qualified doctor or healthcare professional for proper medical advice and treatment.';
            }
            
            return responseText;
        } else {
            throw new Error('Invalid response format from AI');
        }
    }

    async tryFallbackModels(message, systemPrompt) {
        // List of available Groq models that actually work
        const availableModels = [
            'llama-3.1-8b-instant',    // Primary - This works!
            'mixtral-8x7b-32768',      // Alternative 1
            'gemma2-9b-it',            // Alternative 2
            'llama3-groq-70b-8192-tool-use-preview' // Alternative 3
        ];
        
        for (const model of availableModels) {
            try {
                console.log(`Trying model: ${model}`);
                
                const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.apiKey}`
                    },
                    body: JSON.stringify({
                        model: model,
                        messages: [
                            { role: 'system', content: systemPrompt },
                            { role: 'user', content: message }
                        ],
                        temperature: 0.7,
                        max_tokens: 1024
                    })
                });
                
                if (response.ok) {
                    const data = await response.json();
                    let responseText = data.choices[0].message.content;
                    
                    if (!responseText.includes('⚠️ Important:')) {
                        responseText += '\n\n⚠️ Important: This is general information only. Please consult a qualified doctor or healthcare professional for proper medical advice and treatment.';
                    }
                    
                    console.log(`Success with model: ${model}`);
                    return responseText;
                } else {
                    const errorText = await response.text();
                    console.log(`Model ${model} failed:`, response.status);
                }
            } catch (error) {
                console.log(`Model ${model} error:`, error.message);
            }
        }
        
        throw new Error('All AI models failed. Please check your Groq API key or try again later.');
    }

    addMessage(text, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        
        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.innerHTML = sender === 'user' ? '<i class="fas fa-user"></i>' : '<i class="fas fa-robot"></i>';
        
        const content = document.createElement('div');
        content.className = 'message-content';
        
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        content.appendChild(paragraph);
        
        messageDiv.appendChild(avatar);
        messageDiv.appendChild(content);
        
        this.chatMessages.appendChild(messageDiv);
        
        // Scroll to bottom
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }

    setInputState(enabled) {
        this.messageInput.disabled = !enabled;
        this.sendButton.disabled = !enabled;
    }

    showLoading(show) {
        if (show) {
            this.loadingOverlay.classList.add('show');
        } else {
            this.loadingOverlay.classList.remove('show');
        }
    }

    showError(message) {
        this.addMessage(message, 'bot');
    }
}

// Initialize chat when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new AIChat();
});