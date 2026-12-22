'use client';

import { useEffect, useRef } from 'react';
import { TranscriptMessage } from '@/lib/types';

interface TranscriptListProps {
  userTranscripts: TranscriptMessage[];
  agentTranscripts: TranscriptMessage[];
}

export function TranscriptList({ userTranscripts, agentTranscripts }: TranscriptListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [userTranscripts, agentTranscripts]);

  const allMessages = [
    ...agentTranscripts.map((t) => ({ ...t, speaker: 'agent' as const })),
    ...userTranscripts.map((t) => ({ ...t, speaker: 'user' as const })),
  ].sort((a, b) => a.timestamp - b.timestamp);

  if (allMessages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-terminal-muted text-sm font-mono">
        <div className="w-16 h-16 rounded-full bg-terminal-bg border border-terminal-border flex items-center justify-center mb-6">
          <svg className="w-8 h-8 text-terminal-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </div>
        <p className="text-center max-w-xs">Ask a STEM question — try “Explain simultaneous equations” or “What is Ohm’s law?”</p>
      </div>
    );
  }

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-4 pr-2 min-h-0 pb-4">
      {allMessages.map((msg) => {
        const isUser = msg.speaker === 'user';
        const isPartial = isUser && !msg.isFinal;
        const key = `${msg.timestamp}:${msg.text.slice(0, 8)}`;
        return (
          <div
            key={key}
            className={`flex ${isUser ? 'justify-end' : 'justify-start'} animate-fade-in`}
          >
            <div
              className={`max-w-[85%] ${
                isUser
                  ? isPartial
                    ? 'flex justify-end'
                    : 'flex justify-end'
                  : 'flex justify-start'
              }`}
            >
              <div
                className={`max-w-[85%] px-4 py-3 rounded-2xl font-mono text-sm ${
                  isUser
                    ? isPartial
                      ? 'bg-terminal-border text-terminal-muted italic'
                      : 'bg-terminal-accent text-terminal-bg rounded-br-md'
                    : 'bg-terminal-surface text-terminal-text border border-terminal-border rounded-bl-md'
                }`}
              >
                <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                <div className={`flex items-center gap-1.5 mt-1.5 text-xs ${
                  isUser ? 'justify-end text-terminal-muted' : 'justify-start text-terminal-muted/60'
                }`}>
                  <span className="text-[10px] opacity-70">{isUser ? 'You' : 'Tutor'}</span>
                  <span className="text-[10px] opacity-40">
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {isPartial && <span className="text-terminal-accent text-xs">●</span>}
                </div>
              </div>
            </div>
          </div>
        );
      })}
      <div ref={messagesEndRef} />
    </div>
  );
}