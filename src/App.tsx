/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Send, 
  Bot, 
  User, 
  MessageSquare, 
  X, 
  Minus, 
  Maximize2,
  Trash2,
  ExternalLink,
  ChevronRight,
  Info,
  Settings,
  Copy,
  Check,
  Smartphone
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { cn } from "@/src/lib/utils";
import { GoogleGenAI } from "@google/genai";

interface Message {
  role: "user" | "bot";
  content: string;
  id: string;
  timestamp: number;
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const [knowledgeBase, setKnowledgeBase] = useState("");
  const [showDashboard, setShowDashboard] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [config, setConfig] = useState({
    WHATSAPP_ACCESS_TOKEN: "",
    WHATSAPP_PHONE_ID: "",
    WHATSAPP_VERIFY_TOKEN: "",
  });
  const chatEndRef = useRef<HTMLDivElement>(null);

  const webhookUrl = typeof window !== 'undefined' ? `${window.location.origin}/api/whatsapp/webhook` : "";

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Load initial data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [kRes, cRes] = await Promise.all([
          fetch("/api/knowledge"),
          fetch("/api/config")
        ]);
        const kData = await kRes.json();
        const cData = await cRes.json();
        if (kData.content) setKnowledgeBase(kData.content);
        if (Object.keys(cData).length > 0) setConfig(cData);
      } catch (err) {
        console.error("Failed to fetch initial data", err);
      }
    };
    fetchData();

    const savedMessages = localStorage.getItem("chat_history");
    if (savedMessages) {
      try {
        setMessages(JSON.parse(savedMessages));
      } catch (e) {
        console.error("Failed to parse chat history", e);
      }
    } else {
      // Initial greeting
      const welcome: Message = {
        role: "bot",
        content: "Hello! I'm the **AI Knowledge Bot**. I can help you with questions about our services, pricing, and company info based on our official documentation. How can I assist you today?",
        id: "initial-greeting",
        timestamp: Date.now(),
      };
      setMessages([welcome]);
    }
  }, []);

  const handleSaveAll = async () => {
    setIsSaving(true);
    try {
      await Promise.all([
        fetch("/api/knowledge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: knowledgeBase }),
        }),
        fetch("/api/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(config),
        })
      ]);
      alert("Settings saved successfully!");
    } catch (err) {
      alert("Failed to save settings.");
    } finally {
      setIsSaving(false);
    }
  };

  // Save messages to local storage
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem("chat_history", JSON.stringify(messages));
    }
  }, [messages]);

  // Scroll to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      role: "user",
      content: input,
      id: Date.now().toString(),
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const systemInstruction = `
        You are a helpful customer support AI for "AI Knowledge Bot" company. 
        Use the following Knowledge Base to answer customer questions accurately.
        If the information is not in the Knowledge Base, politely inform the customer that you don't have that specific information but can help with other queries related to the services listed.
        
        KNOWLEDGE BASE:
        ${knowledgeBase}

        Guidelines:
        - Be professional, friendly, and concise.
        - Use simple language.
        - If the customer asks for contact details, provide them from the knowledge base.
        - Persist the persona of a helpful human-like assistant.
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          ...messages.map((m) => ({
            role: m.role === 'user' ? 'user' as const : 'model' as const,
            parts: [{ text: m.content }]
          })),
          { role: 'user', parts: [{ text: input }] }
        ],
        config: {
          systemInstruction,
          temperature: 0.7,
        }
      });

      const reply = response.text || "I'm sorry, I couldn't generate a response.";

      const botMessage: Message = {
        role: "bot",
        content: reply,
        id: (Date.now() + 1).toString(),
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, botMessage]);
    } catch (error) {
      const errorMessage: Message = {
        role: "bot",
        content: "I'm having trouble connecting to my brain right now. Please try again later.",
        id: "error-" + Date.now(),
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearChat = () => {
    const welcome: Message = {
      role: "bot",
      content: "Chat history cleared. How else can I help?",
      id: "clear-" + Date.now(),
      timestamp: Date.now(),
    };
    setMessages([welcome]);
    localStorage.removeItem("chat_history");
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] font-sans text-[#1A1A1A] selection:bg-[#5A5A40] selection:text-white">
      {/* Hero Section */}
      <div className="max-w-6xl mx-auto px-6 py-20">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="space-y-6"
        >
          <div className="flex items-center gap-2 text-[#5A5A40] uppercase tracking-widest text-xs font-semibold">
            <Info size={14} />
            <span>AI Knowledge Infrastructure</span>
          </div>
          <h1 className="text-6xl md:text-8xl font-serif italic tracking-tight leading-[0.9]">
            The intelligent <br />
            <span className="text-[#5A5A40]">bridge</span> between <br />
            data & answers.
          </h1>
          <p className="max-w-xl text-lg text-[#1A1A1A]/70 leading-relaxed">
            Automate your customer support with our advanced AI Chatbots. Trained directly on your company's data, providing instant, accurate, and 24/7 human-like responses.
          </p>
          <div className="flex gap-4 pt-4">
            <button className="bg-[#1A1A1A] text-white px-8 py-4 rounded-full font-medium hover:scale-105 transition-transform flex items-center gap-2">
              Get Started <ChevronRight size={18} />
            </button>
            <button className="border border-[#1A1A1A]/20 px-8 py-4 rounded-full font-medium hover:bg-white transition-colors">
              View Documentation
            </button>
          </div>
        </motion.div>

        {/* Feature Grid */}
        <div className="grid md:grid-cols-3 gap-8 mt-32">
          {[
            { title: "Zero Latency", desc: "Instant responses processed in milliseconds using high-performance servers." },
            { title: "Knowledge Focused", desc: "Our bots strictly follow your provided data.txt guidelines for zero hallucination." },
            { title: "Deep Memory", desc: "Local-first architecture ensures session persistence without tracking." }
          ].map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.1 }}
              className="p-8 bg-white border border-[#1A1A1A]/5 rounded-3xl"
            >
              <h3 className="font-serif italic text-2xl mb-2">{feature.title}</h3>
              <p className="text-[#1A1A1A]/60 leading-relaxed">{feature.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Floating Chat Widget */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ 
                opacity: 1, 
                scale: 1, 
                y: 0,
                height: isMinimized ? "64px" : "600px",
                width: isMinimized ? "280px" : "400px"
              }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className={cn(
                "bg-white rounded-[2rem] shadow-2xl border border-[#1A1A1A]/10 overflow-hidden flex flex-col transition-all duration-300",
                isMinimized && "cursor-pointer"
              )}
              onClick={() => isMinimized && setIsMinimized(false)}
            >
              {/* Header */}
              <div className="p-4 bg-[#1A1A1A] text-white flex items-center justify-between">
                  <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#5A5A40] flex items-center justify-center">
                    <Bot size={20} className="text-[#F5F5F0]" />
                  </div>
                  <div>
                    <h3 className="font-medium text-sm">
                      {showDashboard ? "Admin Dashboard" : "Knowledge Bot"}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                      <span className="text-[10px] opacity-70 uppercase tracking-widest font-bold">Online</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button 
                    onClick={(e) => { e.stopPropagation(); setShowDashboard(!showDashboard); }} 
                    className={cn(
                      "p-2 hover:bg-white/10 rounded-full transition-colors",
                      showDashboard && "bg-white/20"
                    )}
                    title="Management Dashboard"
                  >
                    <Settings size={16} />
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); setIsMinimized(!isMinimized); }} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                    {isMinimized ? <Maximize2 size={16} /> : <Minus size={16} />}
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); setIsOpen(false); }} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                    <X size={16} />
                  </button>
                </div>
              </div>

              {!isMinimized && (
                <>
                  {showDashboard ? (
                    /* Dashboard View */
                    <div className="flex-1 overflow-y-auto p-6 bg-[#F9F9F7] space-y-8">
                      {/* Section: Knowledge Base */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold uppercase tracking-widest text-[#1A1A1A]/40">1. Knowledge Base</h4>
                          <span className="text-[10px] text-[#5A5A40] bg-[#5A5A40]/5 px-2 py-0.5 rounded-full font-bold italic">data.txt</span>
                        </div>
                        <p className="text-[11px] text-[#1A1A1A]/60">Write anything here, and the AI will use it to answer questions.</p>
                        <textarea
                          value={knowledgeBase}
                          onChange={(e) => setKnowledgeBase(e.target.value)}
                          className="w-full h-40 bg-white border border-[#1A1A1A]/10 rounded-xl p-3 text-xs leading-relaxed focus:outline-none focus:border-[#5A5A40]/30 transition-all font-mono"
                          placeholder="# About Us..."
                        />
                      </div>

                      {/* Section: WhatsApp Config */}
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold uppercase tracking-widest text-[#1A1A1A]/40">2. WhatsApp Integration</h4>
                          <div className="w-6 h-6 bg-[#25D366]/10 text-[#25D366] rounded-lg flex items-center justify-center">
                            <Smartphone size={14} />
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div className="p-4 bg-white border border-[#1A1A1A]/10 rounded-2xl">
                            <p className="text-[10px] font-bold text-[#1A1A1A]/40 mb-2 uppercase">Webhook URL</p>
                            <div className="flex items-center gap-2">
                              <code className="text-[10px] bg-[#F5F5F0] p-2 rounded-lg flex-1 truncate">{webhookUrl}</code>
                              <button 
                                onClick={() => copyToClipboard(webhookUrl)}
                                className="p-2 hover:bg-[#F5F5F0] rounded-lg transition-colors text-[#5A5A40]"
                              >
                                {copied ? <Check size={16} /> : <Copy size={16} />}
                              </button>
                            </div>
                          </div>

                          <div className="grid gap-3">
                             <div className="space-y-1">
                              <label className="text-[10px] font-bold text-[#1A1A1A]/40 uppercase ml-1">Access Token</label>
                              <input
                                type="password"
                                value={config.WHATSAPP_ACCESS_TOKEN}
                                onChange={(e) => setConfig({...config, WHATSAPP_ACCESS_TOKEN: e.target.value})}
                                className="w-full bg-white border border-[#1A1A1A]/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#5A5A40]/30"
                                placeholder="EAA..."
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-[#1A1A1A]/40 uppercase ml-1">Phone ID</label>
                              <input
                                type="text"
                                value={config.WHATSAPP_PHONE_ID}
                                onChange={(e) => setConfig({...config, WHATSAPP_PHONE_ID: e.target.value})}
                                className="w-full bg-white border border-[#1A1A1A]/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#5A5A40]/30"
                                placeholder="100..."
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-[#1A1A1A]/40 uppercase ml-1">Verify Token</label>
                              <input
                                type="text"
                                value={config.WHATSAPP_VERIFY_TOKEN}
                                onChange={(e) => setConfig({...config, WHATSAPP_VERIFY_TOKEN: e.target.value})}
                                className="w-full bg-white border border-[#1A1A1A]/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#5A5A40]/30"
                                placeholder="Any string..."
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2">
                        <button 
                          onClick={handleSaveAll}
                          disabled={isSaving}
                          className="w-full bg-[#1A1A1A] text-white py-4 rounded-2xl text-sm font-bold shadow-xl shadow-[#1A1A1A]/10 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                        >
                          {isSaving ? "Saving Configuration..." : "Save All Settings"}
                        </button>
                        <button 
                          onClick={() => setShowDashboard(false)}
                          className="w-full text-[10px] font-bold uppercase tracking-widest text-[#1A1A1A]/30 mt-4 hover:text-[#1A1A1A]/50 transition-colors"
                        >
                          Cancel & Exit
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Messages View */}
                      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F9F9F7]">
                    {messages.map((m) => (
                      <motion.div
                        key={m.id}
                        initial={{ opacity: 0, x: m.role === "user" ? 20 : -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className={cn(
                          "flex flex-col max-w-[85%]",
                          m.role === "user" ? "ml-auto items-end" : "mr-auto items-start"
                        )}
                      >
                        <div className="flex items-center gap-2 mb-1 opacity-40 text-[10px] font-bold uppercase tracking-wider">
                          {m.role === "bot" ? <Bot size={10} /> : <User size={10} />}
                          {m.role === "bot" ? "AI ASSISTANT" : "YOU"}
                        </div>
                        <div
                          className={cn(
                            "px-4 py-3 rounded-2xl text-sm leading-relaxed",
                            m.role === "user" 
                              ? "bg-[#1A1A1A] text-white rounded-tr-none" 
                              : "bg-white border border-[#1A1A1A]/5 text-[#1A1A1A] rounded-tl-none shadow-sm shadow-[#5A5A40]/5"
                          )}
                        >
                          <div className={cn("markdown-body", "prose prose-sm max-w-none")}>
                            <ReactMarkdown>
                              {m.content}
                            </ReactMarkdown>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                    {isLoading && (
                      <div className="flex flex-col items-start mr-auto max-w-[85%]">
                        <div className="flex items-center gap-2 mb-1 opacity-40 text-[10px] font-bold uppercase tracking-wider">
                          <Bot size={10} />
                          AI ASSISTANT
                        </div>
                        <div className="bg-white border border-[#1A1A1A]/5 p-4 rounded-2xl rounded-tl-none flex gap-1">
                          <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1 }} className="w-1.5 h-1.5 rounded-full bg-[#1A1A1A]/50" />
                          <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 rounded-full bg-[#1A1A1A]/50" />
                          <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 rounded-full bg-[#1A1A1A]/50" />
                        </div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Input */}
                  <div className="p-4 bg-white border-t border-[#1A1A1A]/5">
                    <form onSubmit={handleSend} className="relative flex items-center gap-2">
                       <button 
                        type="button"
                        onClick={clearChat}
                        className="p-3 text-[#1A1A1A]/40 hover:text-red-500 hover:bg-red-50 transition-colors rounded-xl"
                        title="Clear history"
                      >
                        <Trash2 size={18} />
                      </button>
                      <input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Ask me anything..."
                        className="flex-1 bg-[#F9F9F7] text-sm px-4 py-3 rounded-2xl border border-transparent focus:border-[#5A5A40]/20 focus:outline-none transition-all placeholder:text-[#1A1A1A]/30"
                      />
                      <button
                        type="submit"
                        disabled={!input.trim() || isLoading}
                        className="p-3 bg-[#1A1A1A] text-white rounded-xl hover:scale-105 active:scale-95 disabled:opacity-50 disabled:scale-100 transition-all shadow-lg shadow-[#1A1A1A]/10"
                      >
                        <Send size={18} />
                      </button>
                    </form>
                    <p className="mt-3 text-[10px] text-center text-[#1A1A1A]/30 font-medium">
                      Powered by Gemini 3 Flash & Local Memory
                    </p>
                  </div>
                </>
              )}
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>

        <AnimatePresence>
          {!isOpen && (
            <motion.button
              initial={{ scale: 0, rotate: -45 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, rotate: 45 }}
              onClick={() => setIsOpen(true)}
              className="w-16 h-16 bg-[#1A1A1A] text-white rounded-full shadow-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all group"
            >
              <MessageSquare size={24} className="group-hover:rotate-12 transition-transform" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Footer Decoration */}
      <footer className="max-w-6xl mx-auto px-6 py-20 border-t border-[#1A1A1A]/5 mt-20 flex flex-col md:flex-row justify-between items-center gap-8 opacity-50 text-xs font-bold uppercase tracking-widest">
        <span>© 2026 AI Knowledge Bot Inc.</span>
        <div className="flex gap-8">
          <a href="#" className="hover:text-[#5A5A40]">Privacy</a>
          <a href="#" className="hover:text-[#5A5A40]">Terms</a>
          <a href="#" className="hover:text-[#5A5A40]">Status</a>
        </div>
        <div className="flex items-center gap-2">
          <span>Infrastructure Active</span>
          <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
        </div>
      </footer>
    </div>
  );
}
