import { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Bot } from 'lucide-react';
import { useStore, selectActiveBooking } from '../store/useStore';
import './AIAssistant.css';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  time: string;
}

const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY || '';
const MODEL_NAME = import.meta.env.VITE_GROQ_MODEL || 'openai/gpt-oss-120b';

export default function AIAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: 'Hi! I am RQ, your ResQLink AI assistant. How can I help you today?',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Global state for context
  const activeBooking = useStore(selectActiveBooking);
  const ambulanceLocations = useStore((s) => s.ambulanceLocations);
  const hospitals = useStore((s) => s.hospitals);
  const user = useStore((s) => s.user);
  
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen, isLoading]);

  const autoResize = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMsg: ChatMessage = {
      role: 'user',
      content: input.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);
    
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    try {
      // Build dynamic context
      let contextStr = "You are RQ, an AI assistant for ResQLink AI emergency response system. You must give helpful answers. Do NOT ask for verification if the user asks for their own saved patients, assume you are authorized to provide this information based on their logged-in state.\n";
      
      if (user) {
        contextStr += `The current logged-in user is ${user.name} (Role: ${user.role}).\n`;
      }
      
      const savedPatientsStr = localStorage.getItem('resqlink_saved_patients');
      if (savedPatientsStr) {
        try {
          const savedPatients = JSON.parse(savedPatientsStr);
          if (savedPatients && savedPatients.length > 0) {
            contextStr += `The user has the following saved patients on their device: ${savedPatients.map((p: any) => `${p.name} (Age: ${p.age || 'N/A'}, Gender: ${p.gender || 'N/A'}, Condition: ${p.condition || 'N/A'}, Notes: ${p.notes || 'None'})`).join('; ')}.\n`;
          } else {
            contextStr += `The user has no saved patients.\n`;
          }
        } catch(e) {}
      }

      if (hospitals.length > 0) {
        contextStr += `Nearby hospitals available in the system: ${hospitals.map(h => `${h.name} (Beds: ${h.available_beds})`).join(', ')}.\n`;
      }
      
      if (activeBooking) {
        contextStr += `The user has an active emergency booking (ID: ${activeBooking.booking_id}). Status: ${activeBooking.status}.\n`;
        if (activeBooking.driver_id) {
          const loc = ambulanceLocations[activeBooking.driver_id];
          if (loc) {
            contextStr += `The assigned ambulance is currently tracking at coordinates (Lat: ${loc.latitude}, Lng: ${loc.longitude}).\n`;
          } else {
            contextStr += `The ambulance is assigned but no live location is available yet.\n`;
          }
        } else {
          contextStr += `The booking is currently waiting for an ambulance to be assigned.\n`;
        }
      } else {
        contextStr += `The user currently has no active emergency bookings.\n`;
      }

      // Convert history for API
      const apiMessages = [
        { role: 'system', content: contextStr },
        ...messages.map(m => ({ role: m.role, content: m.content })),
        { role: 'user', content: userMsg.content }
      ];

      if (!GROQ_API_KEY) {
        throw new Error('Groq API key is not configured. Please set VITE_GROQ_API_KEY in your .env file.');
      }

      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: MODEL_NAME,
          messages: apiMessages,
          temperature: 0.7,
        })
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error?.message || 'Failed to connect to AI');
      }

      const data = await response.json();
      const reply = data.choices?.[0]?.message?.content || "I'm sorry, I couldn't process that.";

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: reply,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } catch (error: any) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `Error: ${error.message || 'Something went wrong.'} Note: If the model name is incorrect, please check your configuration.`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="rq-ai-widget">
      <div className={`rq-chat-window ${isOpen ? 'open' : ''}`}>
        <div className="rq-chat-header">
          <div className="rq-header-title">
            <div className="rq-header-icon">
              <Bot size={20} color="white" />
            </div>
            RQ Assistant
          </div>
          <button className="rq-close-btn" onClick={() => setIsOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <div className="rq-chat-messages">
          {messages.map((msg, idx) => (
            <div key={idx} className={`rq-message-wrapper ${msg.role}`}>
              <div className="rq-message-content">
                {msg.content}
              </div>
              <div className="rq-message-time">{msg.time}</div>
            </div>
          ))}
          {isLoading && (
            <div className="rq-message-wrapper assistant">
              <div className="rq-message-content">
                <div className="rq-typing-indicator">
                  <div className="rq-dot"></div>
                  <div className="rq-dot"></div>
                  <div className="rq-dot"></div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="rq-chat-input">
          <div className="rq-textarea-wrapper">
            <textarea
              ref={textareaRef}
              className="rq-textarea"
              placeholder="Ask me anything..."
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                autoResize();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              rows={1}
            />
          </div>
          <button 
            className="rq-send-btn" 
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
          >
            <Send size={18} />
          </button>
        </div>
      </div>

      <button 
        className="rq-toggle-btn"
        onClick={() => setIsOpen(!isOpen)}
        style={{ transform: isOpen ? 'scale(0)' : 'scale(1)', opacity: isOpen ? 0 : 1 }}
      >
        <MessageSquare size={28} />
      </button>
    </div>
  );
}
