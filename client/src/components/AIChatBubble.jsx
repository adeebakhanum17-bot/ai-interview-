import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { FaComments, FaRobot, FaTimes } from "react-icons/fa";
import { ServerUrl } from "../App";

function AIChatBubble({ mode = "general", isAuthenticated = true }) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hi! I’m your AI interview assistant. How can I help?" },
  ]);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  const sendMessage = async (event) => {
    event.preventDefault();
    const message = input.trim();
    if (!message || isSending) return;

    const nextMessages = [...messages, { role: "user", content: message }];
    setMessages(nextMessages);
    setInput("");

    if (!isAuthenticated) {
      setMessages([...nextMessages, { role: "assistant", content: "Please sign in first so I can help with your interview preparation." }]);
      return;
    }

    setIsSending(true);

    try {
      const result = await axios.post(
        `${ServerUrl}/api/interview/chat`,
        { message, mode, history: messages },
        { withCredentials: true }
      );
      setMessages([...nextMessages, { role: "assistant", content: result.data.reply }]);
    } catch (error) {
      console.error(error);
      setMessages([...nextMessages, { role: "assistant", content: "I couldn’t respond right now. Please try again." }]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className='relative inline-flex flex-col items-stretch gap-3'>
      {isOpen && (
        <div className='absolute bottom-full right-0 mb-3 w-[min(90vw,360px)] overflow-hidden rounded-2xl border border-gray-200 bg-white text-left shadow-2xl'>
          <div className='flex items-center justify-between bg-slate-950 px-4 py-3 text-white'>
            <div className='flex items-center gap-2 text-sm font-semibold'><FaRobot className='text-emerald-400' /> AI Interview Assistant</div>
            <button type='button' onClick={() => setIsOpen(false)} aria-label='Close chat'><FaTimes /></button>
          </div>
          <div className='max-h-64 space-y-3 overflow-y-auto p-3'>
            {messages.map((item, index) => (
              <div key={`${item.role}-${index}`} className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <p className={`max-w-[85%] rounded-xl px-3 py-2 text-sm leading-relaxed ${item.role === 'user' ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-slate-700'}`}>{item.content}</p>
              </div>
            ))}
            {isSending && <p className='text-xs text-gray-400'>AI is typing...</p>}
            <div ref={messagesEndRef} aria-hidden='true' />
          </div>
          <form onSubmit={sendMessage} className='flex gap-2 border-t border-gray-100 p-3'>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              rows={1}
              placeholder='Ask me anything…'
              className='min-w-0 flex-1 resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-emerald-500'
            />
            <button type='submit' disabled={isSending || !input.trim()} className='rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50'>Send</button>
          </form>
        </div>
      )}
      <button type='button' onClick={() => setIsOpen((open) => !open)} aria-label='Open AI chat' className='inline-flex items-center justify-center gap-2 rounded-full border border-emerald-200 bg-white px-8 py-3 font-semibold text-emerald-600 shadow-sm transition hover:bg-emerald-50'>
        {isOpen ? <FaTimes size={17} /> : <FaComments size={19} />}
        AI Assistant
      </button>
    </div>
  );
}

export default AIChatBubble;
