import React, { useState, useRef, useEffect } from 'react';
import { X, Send, Bot, User, Sparkles, Lightbulb } from 'lucide-react';
import { ChatMessage, Employee } from '../types';
import { chatWithData } from '../services/geminiService';

interface ChatSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  data: Employee[];
  currency: string;
}

const ChatSidebar: React.FC<ChatSidebarProps> = ({ isOpen, onClose, data, currency }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { 
      id: 'welcome', 
      role: 'model', 
      text: `Hello! I'm your payroll assistant. \n\nI have access to ${data.length} employee records. You can ask me to analyze costs, find specific employees, or suggest budget optimizations.` 
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const suggestions = [
    "Summarize total payroll",
    "Who is the highest earner?",
    "Breakdown by department",
    "Identify outliers in salary"
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  const handleSend = async (textOverride?: string) => {
    const textToSend = typeof textOverride === 'string' ? textOverride : input;
    if (!textToSend.trim() || isTyping) return;

    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: textToSend };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      // Prepare history for API
      // Filter out the welcome message (id: 'welcome') as it's a UI artifact
      const apiHistory = messages
        .filter(m => m.id !== 'welcome')
        .map(m => ({
          role: m.role,
          parts: [{ text: m.text }]
        }));

      const stream = await chatWithData(apiHistory, userMsg.text, data, currency);
      
      const botMsgId = (Date.now() + 1).toString();
      setMessages(prev => [...prev, { id: botMsgId, role: 'model', text: '', isLoading: true }]);

      let fullText = '';
      
      for await (const chunk of stream) {
        const text = chunk.text || '';
        fullText += text;
        
        setMessages(prev => prev.map(msg => 
          msg.id === botMsgId 
            ? { ...msg, text: fullText, isLoading: false } 
            : msg
        ));
      }

    } catch (error) {
      console.error("Chat error:", error);
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'model', text: "Sorry, I encountered an error connecting to the server." }]);
    } finally {
      setIsTyping(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-white shadow-2xl border-l border-gray-200 z-50 flex flex-col transform transition-transform duration-300 ease-in-out">
      {/* Header */}
      <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-blue-600 text-white shadow-sm">
        <div className="flex items-center gap-2">
          <div className="bg-white/20 p-1.5 rounded-lg">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-semibold text-sm">Mine Office AI</h2>
            <p className="text-xs text-blue-100 opacity-90">Payroll Assistant</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-blue-700 rounded-full transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 bg-gray-50/50">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`flex max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'} gap-2 items-end`}>
              
              {/* Avatar */}
              <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                msg.role === 'user' ? 'bg-blue-600' : 'bg-emerald-500'
              }`}>
                {msg.role === 'user' ? <User className="w-3 h-3 text-white" /> : <Sparkles className="w-3 h-3 text-white" />}
              </div>

              {/* Bubble */}
              <div className={`rounded-2xl p-3 shadow-sm text-sm leading-relaxed ${
                msg.role === 'user' 
                  ? 'bg-blue-600 text-white rounded-br-none' 
                  : 'bg-white text-gray-800 border border-gray-200 rounded-bl-none'
              }`}>
                <p className="whitespace-pre-wrap">
                  {msg.text}
                  {msg.isLoading && <span className="inline-block w-1.5 h-3 ml-1 bg-current opacity-70 animate-pulse" />}
                </p>
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggestions & Input */}
      <div className="bg-white border-t border-gray-200">
        
        {/* Quick Actions / Suggestions */}
        {!isTyping && (
          <div className="px-4 pt-3 pb-1 overflow-x-auto whitespace-nowrap scrollbar-hide flex gap-2 mask-linear-fade">
             <div className="flex items-center gap-1 text-xs font-semibold text-gray-400 mr-1">
               <Lightbulb className="w-3 h-3" /> Try:
             </div>
             {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => handleSend(s)}
                className="inline-flex items-center px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs rounded-full border border-blue-100 transition-colors"
              >
                {s}
              </button>
             ))}
          </div>
        )}

        <div className="p-4">
          <div className="flex items-center gap-2 bg-gray-100 p-2 rounded-xl focus-within:ring-2 focus-within:ring-blue-500 focus-within:bg-white transition-all border border-transparent focus-within:border-blue-200">
            <input
              type="text"
              className="flex-1 bg-transparent border-none outline-none text-sm px-2 text-gray-700 placeholder-gray-400"
              placeholder="Type a message..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              disabled={isTyping}
            />
            <button 
              onClick={() => handleSend()}
              disabled={isTyping || !input.trim()}
              className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:hover:bg-blue-600 transition shadow-sm"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-2 text-center">
            <p className="text-[10px] text-gray-400">AI can make mistakes. Verify important financial data.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatSidebar;