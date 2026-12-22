'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useVoiceAgent } from '@/hooks/useVoiceAgent';
import { AuthPanel } from './AuthPanel';
import { VoiceVisualizer } from './VoiceVisualizer';
import { Controls } from './Controls';
import { StatusBar } from './StatusBar';
import { TranscriptList } from './TranscriptList';
import { ToolCallCard } from './ToolCallCard';
import { Logo } from './Logo';
import { Sidebar } from './Sidebar';
import { PDFViewer } from './PDFViewer';
import { LandingPage } from './LandingPage';
import { TextInput } from './TextInput';
import { DocumentUpload } from './DocumentUpload';
import { ExportPanel } from './ExportPanel';
import { useTheme } from '@/components/ThemeProvider';

// Theme toggle icons - defined at module level to avoid re-creation on render
function SunIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1m-16 0h-1m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707-.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  );
}

function MoonIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
    </svg>
  );
}

export function VoiceTutor() {
  const [user, setUser] = useState<{ email: string; id: string } | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [userId, setUserId] = useState<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showSignInModal, setShowSignInModal] = useState(false);
  const [learningLevel, setLearningLevel] = useState<'entry' | 'basic' | 'intermediate' | 'advanced'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('ondoLearn_learning_level') as 'entry' | 'basic' | 'intermediate' | 'advanced') || 'basic';
    }
    return 'basic';
  });
  const [learningPath, setLearningPath] = useState<'python' | 'web' | 'algorithms' | 'math' | 'general'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('ondoLearn_learning_path') as 'python' | 'web' | 'algorithms' | 'math' | 'general') || 'general';
    }
    return 'general';
  });
  const [pdfViewer, setPdfViewer] = useState<{ src: string; fileName: string } | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<string>('');
  const pendingPromptRef = useRef<string>('');
  const pendingPromptSentRef = useRef(false);

  const { state, startSession, disconnect, setTranscripts, isConnected, isRecording, sendText, showTextInput, setShowTextInput, showDocumentUpload, setShowDocumentUpload, closeToolActivity, sendTextToVoiceAPI } = useVoiceAgent({
    learningLevel,
    learningPath,
    isGuest,
  });

  const { theme, toggleTheme } = useTheme();

  const saveDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const hasInitializedChatRef = useRef(false);
  const authCheckedRef = useRef(false);

  // Check auth status in background (non-blocking)
  useEffect(() => {
    if (authCheckedRef.current || isGuest) return;
    authCheckedRef.current = true;

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);

    fetch('/api/auth/me', { signal: controller.signal })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => {
        const authenticatedUser = data?.user || null;
        if (authenticatedUser) {
          setUser(authenticatedUser);
          const parsedId = parseInt(authenticatedUser.id, 10);
          if (!isNaN(parsedId)) {
            setUserId(parsedId);
          }
        }
      })
      .catch(() => {
        // Silently fail - user stays as guest
      })
      .finally(() => {
        window.clearTimeout(timeout);
      });

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [isGuest]);

  const createNewChat = useCallback(async () => {
    if (!userId) return;
    try {
      const response = await fetch('/api/chats/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New conversation', language: 'python' }),
      });
      if (response.ok) {
        const data = await response.json();
        setCurrentChatId(data.chat.id);
      }
    } catch {
      // Graceful degradation - continue without persistence
    }
  }, [userId]);

  // Initialize chat for authenticated users
  useEffect(() => {
    if (user && userId !== null && !hasInitializedChatRef.current) {
      hasInitializedChatRef.current = true;
      createNewChat();
    }
  }, [user, userId, createNewChat]);

  // Send pending prompt when session connects
  useEffect(() => {
    const prompt = pendingPromptRef.current;
    if (prompt && (isConnected || isRecording) && !pendingPromptSentRef.current) {
      pendingPromptSentRef.current = true;
      sendTextToVoiceAPI(prompt);
      pendingPromptRef.current = '';
      setPendingPrompt('');
    }
  }, [isConnected, isRecording, sendTextToVoiceAPI]);

  // Derive sessionEnded from state.status - no need for separate state
  const sessionEnded = state.status === 'disconnected' || state.status === 'error';

  const saveCurrentChat = useCallback(async () => {
    if (!currentChatId || !userId) return;
    if (state.userTranscripts.length === 0 && state.agentTranscripts.length === 0) return;

    const messages = [
      ...state.userTranscripts.map((t) => ({ role: 'user' as const, text: t.text, ts: t.timestamp })),
      ...state.agentTranscripts.map((t) => ({ role: 'agent' as const, text: t.text, ts: t.timestamp })),
    ].sort((a, b) => a.ts - b.ts);

    if (messages.length === 0) return;

    const firstUserMessage = messages.find((m) => m.role === 'user');
    const title = firstUserMessage
      ? firstUserMessage.text.slice(0, 50) + (firstUserMessage.text.length > 50 ? '…' : '')
      : 'New conversation';

    try {
      await fetch('/api/chats/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: currentChatId,
          title,
          messages,
          language: 'python',
          updatedAt: Date.now(),
        }),
      });
    } catch {
      // Graceful degradation
    }
  }, [currentChatId, userId, state.userTranscripts, state.agentTranscripts]);

  useEffect(() => {
    if (saveDebounceRef.current) {
      clearTimeout(saveDebounceRef.current);
    }
    if (currentChatId && (state.userTranscripts.length > 0 || state.agentTranscripts.length > 0)) {
      saveDebounceRef.current = setTimeout(() => {
        saveCurrentChat();
      }, 2000);
    }
    return () => {
      if (saveDebounceRef.current) {
        clearTimeout(saveDebounceRef.current);
      }
    };
  }, [state.userTranscripts, state.agentTranscripts, currentChatId, saveCurrentChat]);

  useEffect(() => {
    return () => {
      if (currentChatId && (state.userTranscripts.length > 0 || state.agentTranscripts.length > 0)) {
        saveCurrentChat();
      }
    };
  }, [currentChatId, state.userTranscripts, state.agentTranscripts, saveCurrentChat]);

  const handleSelectChat = useCallback(async (chatId: string) => {
    if (!userId) return;
    try {
      const response = await fetch(`/api/chats/get?id=${chatId}`);
      if (!response.ok) throw new Error('Failed to load chat');
      const data = await response.json();
      const chat = data.chat;

      const userMessages = chat.messages
        .filter((m: { role: string }) => m.role === 'user')
        .map((m: { text: string; ts: number }) => ({
          type: 'transcript.user' as const,
          text: m.text,
          timestamp: m.ts,
          isFinal: true,
        }));
      const agentMessages = chat.messages
        .filter((m: { role: string }) => m.role === 'agent')
        .map((m: { text: string; ts: number }) => ({
          type: 'transcript.agent' as const,
          text: m.text,
          timestamp: m.ts,
          isFinal: true,
        }));

      setTranscripts(userMessages, agentMessages);
      setCurrentChatId(chatId);
      disconnect();
      await startSession();
    } catch {
      // Graceful degradation
    }
  }, [userId, disconnect, startSession, setTranscripts]);

  const handleNewChat = useCallback(async () => {
    if (!userId) return;
    try {
      const response = await fetch('/api/chats/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New conversation', language: 'python' }),
      });
      if (response.ok) {
        const data = await response.json();
        setCurrentChatId(data.chat.id);
        disconnect();
        await startSession();
      }
    } catch {
      setCurrentChatId(null);
      disconnect();
      await startSession();
    }
  }, [userId, disconnect, startSession]);

  const handleLevelChange = useCallback((level: 'entry' | 'basic' | 'intermediate' | 'advanced') => {
    setLearningLevel(level);
  }, []);

  const handlePathChange = useCallback((path: 'python' | 'web' | 'algorithms' | 'math' | 'general') => {
    setLearningPath(path);
  }, []);

  const handleDocumentReady = useCallback((name: string, type: 'image' | 'pdf') => {
    // Handled by DocumentUpload/PDFViewer
  }, []);

  const openPdfViewer = useCallback((src: string, fileName: string) => {
    setPdfViewer({ src, fileName });
  }, []);

  const startGuestSession = useCallback((prompt?: string) => {
    setIsGuest(true);
    if (prompt) {
      pendingPromptRef.current = prompt;
      setPendingPrompt(prompt); // Also update state for UI consistency
    }
    // NOTE: Do NOT call startSession here - let user explicitly click "Start" in the chat UI
  }, []);

  const handleStart = () => {
    startSession(isGuest ? { guest: true } : undefined);
  };

  const handleStop = () => {
    disconnect();
  };

  const handleSignIn = async (authenticatedUser: { email: string; id: string; createdAt: string }) => {
    setShowSignInModal(false);
    setIsGuest(false);
    setUser(authenticatedUser);
    const parsedId = parseInt(authenticatedUser.id, 10);
    if (!isNaN(parsedId)) {
      setUserId(parsedId);
    }
  };

  const handleSignOut = async () => {
    disconnect();
    await fetch('/api/auth/logout', { method: 'POST' });
    setIsGuest(false);
    setUser(null);
    setUserId(null);
    setCurrentChatId(null);
    hasInitializedChatRef.current = false;
    authCheckedRef.current = false;
  };

  // Show landing page if not guest and not authenticated (first visit)
  if (!user && !isGuest) {
    return (
      <LandingPage
        onGuestSession={startGuestSession}
        onAuthenticated={handleSignIn}
      />
    );
  }

  return (
    <div className="relative flex h-full min-h-screen bg-terminal-bg">
      {/* Sidebar - only for authenticated users */}
      {user && (
        <Sidebar
          userId={userId || 0}
          currentChatId={currentChatId}
          onSelectChat={handleSelectChat}
          onNewChat={handleNewChat}
          onClose={() => setSidebarOpen(false)}
          learningLevel={learningLevel}
          learningPath={learningPath}
          onLevelChange={handleLevelChange}
          onPathChange={handlePathChange}
          onDocumentReady={handleDocumentReady}
          onOpenPdfViewer={openPdfViewer}
          isGuest={false}
          isOpen={sidebarOpen}
          userTranscripts={state.userTranscripts}
          agentTranscripts={state.agentTranscripts}
        />
      )}

      {/* Main Content */}
      <main className={`flex-1 flex flex-col min-w-0 ${user ? 'lg:pl-[20rem]' : 'lg:pl-[20rem]'}`}>
        {/* Mobile sidebar toggle */}
        {user && (
          <div className="lg:hidden p-3 border-b border-terminal-border bg-terminal-surface">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="flex items-center justify-center w-11 h-11 rounded-lg text-terminal-muted hover:text-terminal-accent hover:bg-terminal-bg transition-colors focus-visible:ring-2 focus-visible:ring-terminal-accent"
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
              aria-expanded={sidebarOpen}
            >
              {sidebarOpen ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        )}

        {/* Header */}
        <header className="flex items-center justify-between gap-3 p-3 sm:p-4 border-b border-terminal-border bg-terminal-surface/50 sticky top-0 z-10">
          <div className="flex items-center gap-2 min-w-0">
            <Logo size={32} />
            <span className="text-xs text-terminal-muted hidden sm:inline">OndoLearn STEM Voice Tutor</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {user && (
              <span className="hidden md:inline text-xs text-terminal-muted truncate max-w-[200px]" title={user.email}>
                {user.email}
              </span>
            )}
            <StatusBar status={state.status} error={state.error} sessionId={state.sessionId} />
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-terminal-muted hover:text-terminal-accent hover:bg-terminal-bg transition-colors focus-visible:ring-2 focus-visible:ring-terminal-accent"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-3 py-2 rounded-lg text-xs font-mono text-terminal-muted hover:text-terminal-accent hover:bg-terminal-bg transition-colors focus-visible:ring-2 focus-visible:ring-terminal-accent"
            >
              {isGuest ? 'Exit guest' : 'Sign out'}
            </button>
          </div>
        </header>

        <nav className="flex gap-2 overflow-x-auto px-3 py-2 border-b border-terminal-border bg-terminal-surface/30" aria-label="STEM subject">
          {[
            ['Mathematics', 'math'],
            ['Physics', 'general'],
            ['Chemistry', 'general'],
            ['Biology', 'general'],
            ['Computing', 'python'],
            ['Engineering', 'algorithms'],
          ].map(([label, path]) => {
            const active = learningPath === path;
            return (
              <button
                key={label}
                type="button"
                onClick={() => handlePathChange(path as 'python' | 'web' | 'algorithms' | 'math' | 'general')}
                aria-pressed={active}
                className={`min-h-11 whitespace-nowrap rounded-full border px-4 py-2 text-sm ${active ? 'border-terminal-accent bg-terminal-accent text-terminal-bg' : 'border-terminal-border text-terminal-muted hover:border-terminal-accent'}`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col overflow-hidden p-3 sm:p-4 space-y-4 min-h-0">
          {/* Guest banner - Sign in to save */}
          {isGuest && (
            <div className="mx-3 mb-2 p-3 rounded-xl border border-delta-blue-500/30 bg-delta-blue-500/5 animate-slide-down">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-delta-blue-300 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 7V4m0 0L8 12l8 8 8-8-8-8zm0 4v10" />
                  </svg>
                  <span className="text-xs font-mono text-delta-blue-200 truncate">
                    Guest session — conversations are not saved.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSignInModal(true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-mono text-delta-blue-300 bg-delta-blue-500/10 border border-delta-blue-500/30 hover:bg-delta-blue-500/20 hover:border-delta-blue-400 transition-colors focus-visible:ring-2 focus-visible:ring-delta-blue-400 whitespace-nowrap"
                >
                  Sign in to save
                </button>
              </div>
            </div>
          )}

          {/* Chat Area - ChatGPT style */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Chat Messages Area */}
            <div className="flex-1 min-h-0 bg-terminal-surface/30 rounded-2xl border border-terminal-border flex flex-col overflow-hidden">
              {/* Messages List */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4" role="log" aria-live="polite" aria-label="Conversation">
                {state.userTranscripts.length === 0 && state.agentTranscripts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-terminal-muted text-sm font-mono">
                    <div className="w-16 h-16 rounded-full bg-terminal-bg border border-terminal-border flex items-center justify-center mb-6">
                      <svg className="w-8 h-8 text-terminal-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                      </svg>
                    </div>
                    <p className="text-center max-w-xs">Ask a STEM question — try “Explain photosynthesis” or “Solve a quadratic equation”.</p>
                  </div>
                ) : (
                  <>
                    {/* User and Agent Messages */}
                    <TranscriptList
                      userTranscripts={state.userTranscripts}
                      agentTranscripts={state.agentTranscripts}
                    />
                  </>
                )}
              </div>
              
              {/* Auto-scroll anchor */}
              <div id="messages-end" />
            </div>

            {/* Controls - Start/Stop Session */}
            <div className="flex-shrink-0 p-4 border-t border-terminal-border bg-terminal-surface/50">
              <div className="max-w-3xl mx-auto">
                <Controls
                  isConnected={isConnected}
                  isRecording={isRecording}
                  onStart={handleStart}
                  onStop={handleStop}
                  status={state.status}
                />
              </div>
            </div>

{/* Input Area - ChatGPT style */}
            <div className="flex-shrink-0 p-4 border-t border-terminal-border bg-terminal-surface/50">
              <div className="max-w-3xl mx-auto">
                {/* Text Input - Only show when showTextInput is true or as fallback for regular chat */}
                {showTextInput && (
                  <div className="w-full max-w-3xl mx-auto px-4 mb-4">
                    <TextInput
                      onSendText={sendText}
                      isConnected={isConnected}
                      isRecording={isRecording}
                      placeholder="Type your response..."
                    />
                  </div>
                )}

                {/* Tool Activity - Show when there are tool calls OR document upload is requested */}
              {(state.toolCalls.length > 0 || showDocumentUpload) && (
                <section aria-label="Tool activity" className="space-y-2 pt-4 border-t border-terminal-border">
                  <div className="flex items-center justify-between mb-2">
                    <h2 className="text-sm font-mono text-terminal-muted flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 4a2 2 0 114 0v4a2 2 0 01-2 2H7a2 2 0 01-2-2V4a2 2 0 114 0v2h2V4z"/>
                      </svg>
                      Tool Activity
                    </h2>
                    <button
                      type="button"
                      onClick={() => closeToolActivity()}
                      className="p-1 text-terminal-muted hover:text-terminal-accent transition-colors rounded"
                      aria-label="Close tool activity"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>

                  {/* Document Upload - Show when upload_document tool is called */}
                  {showDocumentUpload && (
                    <div className="w-full max-w-3xl mx-auto px-4 mb-4">
                      <DocumentUpload
                        onDocumentReady={handleDocumentReady}
                        onOpenPdfViewer={openPdfViewer}
                        isGuest={isGuest}
                        onComplete={() => setShowDocumentUpload(false)}
                      />
                    </div>
                  )}

                  {/* Tool Calls Display */}
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {state.toolCalls.map((call) => (
                      <ToolCallCard key={call.call_id} call={call} />
                    ))}
                  </div>
                </section>
              )}
                
                {/* Export Panel - for both guest and authenticated users */}
                <div className="w-full max-w-3xl mx-auto px-4 pt-4">
                  <ExportPanel
                    userTranscripts={state.userTranscripts}
                    agentTranscripts={state.agentTranscripts}
                    learningLevel={learningLevel}
                    learningPath={learningPath}
                    isGuest={isGuest}
                    isSessionEnded={sessionEnded}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sign in modal for guest users */}
        {showSignInModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="w-full max-w-md animate-slide-up">
              <AuthPanel
                onAuthenticated={handleSignIn}
                onGuest={() => {}}
              />
            </div>
          </div>
        )}
      </main>

      {/* PDF Viewer Modal */}
      {pdfViewer && (
        <PDFViewer
          src={pdfViewer.src}
          fileName={pdfViewer.fileName}
          onClose={() => setPdfViewer(null)}
          onProcessComplete={() => setPdfViewer(null)}
          isGuest={isGuest}
        />
      )}
    </div>
  );
}