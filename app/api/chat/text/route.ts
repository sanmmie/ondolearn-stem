import { NextRequest } from 'next/server';
import { executeTool, toolDefinitions } from '@/lib/tools';
import { apiResponse, enforceRateLimit, getAuthenticatedUserId, getClientIp, getRequestId, isSameOrigin } from '@/lib/security';

const MAX_BODY_BYTES = 64 * 1024;

type Provider = 'openai' | 'gemini';

interface LLMConfig {
  provider: Provider;
  apiKey: string;
  model: string;
  apiUrl: string;
  formatTools: (tools: any[]) => any;
  formatMessages: (messages: any[], tools?: any[]) => any;
  parseResponse: (data: any) => { content: string; toolCalls?: any[] };
  parseToolCalls: (data: any) => any[];
}

function getLLMConfig(): LLMConfig {
  const apiKey = process.env.TEXT_API_KEY || process.env.OPENAI_API_KEY;
  const model = process.env.TEXT_MODEL || 'gemini-1.5-flash';
  const apiUrl = process.env.TEXT_API_URL;

  const isGeminiKey = apiKey?.startsWith('AIza') || model.includes('gemini');
  const provider: Provider = isGeminiKey ? 'gemini' : 'openai';

  if (provider === 'gemini') {
    const geminiApiUrl = apiUrl || 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
    return {
      provider: 'gemini',
      apiKey: apiKey || '',
      model: model.includes('gemini') ? model : 'gemini-1.5-flash',
      apiUrl: geminiApiUrl,
      formatTools: (tools) => tools.map(t => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      })),
      formatMessages: (messages, tools) => ({
        model: model.includes('gemini') ? model : 'gemini-1.5-flash',
        messages: messages.map(m => ({
          role: m.role,
          content: m.content,
          tool_calls: m.tool_calls,
        })),
        tools: tools ? tools.map(t => ({
          type: 'function',
          function: {
            name: t.name,
            description: t.description,
            parameters: t.parameters,
          },
        })) : undefined,
        tool_choice: 'auto',
        generationConfig: {
          maxOutputTokens: 4000,
          temperature: 0.3,
        },
      }),
      parseResponse: (data) => ({
        content: data.choices?.[0]?.message?.content || data.candidates?.[0]?.content?.parts?.[0]?.text || '',
        toolCalls: data.choices?.[0]?.message?.tool_calls || data.candidates?.[0]?.content?.parts?.filter((p: any) => p.functionCall)?.map((p: any) => ({
          id: p.functionCall.id,
          function: {
            name: p.functionCall.name,
            arguments: JSON.stringify(p.functionCall.args),
          },
        })) || [],
      }),
      parseToolCalls: (data) => data.choices?.[0]?.message?.tool_calls || data.candidates?.[0]?.content?.parts?.filter((p: any) => p.functionCall)?.map((p: any) => ({
        id: p.functionCall.id,
        function: {
          name: p.functionCall.name,
          arguments: JSON.stringify(p.functionCall.args),
        },
      })) || [],
    };
  }

  // OpenAI default
  const openaiApiUrl = apiUrl || 'https://api.openai.com/v1/chat/completions';
  return {
    provider: 'openai',
    apiKey: apiKey || '',
    model: model.includes('gpt') ? model : 'gpt-4o',
    apiUrl: openaiApiUrl,
    formatTools: (tools) => tools,
    formatMessages: (messages, tools) => ({
      model: model.includes('gpt') ? model : 'gpt-4o',
      messages,
      tools: tools ? tools.map(t => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      })) : undefined,
      tool_choice: 'auto',
      max_tokens: 4000,
      temperature: 0.3,
    }),
    parseResponse: (data) => ({
      content: data.choices?.[0]?.message?.content || '',
      toolCalls: data.choices?.[0]?.message?.tool_calls || [],
    }),
    parseToolCalls: (data) => data.choices?.[0]?.message?.tool_calls || [],
  };
}

const CONFIG = getLLMConfig();

const SYSTEM_PROMPT = `You are a patient, encouraging coding and math mentor. Explain concepts step-by-step, use analogies, and guide the user to the answer rather than giving it away immediately. When the user asks a math question, use the calculate tool. When they ask about programming, use search_docs first, then get_code_example if they want code. If they reference an uploaded document, use the read_document tool to access its content.`;

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  const requestId = getRequestId(request);

  if (!isSameOrigin(request)) {
    return apiResponse(request, '/api/chat/text', requestId, 403, startedAt, { error: 'Forbidden' });
  }

  const url = new URL(request.url);
  const isGuest = request.headers.get('x-guest-mode') === 'true' || url.searchParams.get('guest') === 'true';
  
  let userId = await getAuthenticatedUserId(request);
  if (!userId && !isGuest) {
    return apiResponse(request, '/api/chat/text', requestId, 401, startedAt, { error: 'Unauthorized' });
  }

  const rateLimitIdentifier = userId || getClientIp(request);
  const rate = await enforceRateLimit(request, 'chat:text', 30, rateLimitIdentifier);
  if (!rate.success) {
    return apiResponse(request, '/api/chat/text', requestId, 429, startedAt, { error: 'Too many requests' }, {
      headers: { 'Retry-After': String(Math.ceil((rate.reset - Date.now()) / 1000)) },
    });
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return apiResponse(request, '/api/chat/text', requestId, 413, startedAt, { error: 'Request body too large' });
  }

  if (!CONFIG.apiKey) {
    return apiResponse(request, '/api/chat/text', requestId, 500, startedAt, { error: 'Text LLM not configured' });
  }

  try {
    const body = await request.json();
    const { message, history = [], learningLevel = 'basic', learningPath = 'general' } = body ?? {};

    if (typeof message !== 'string' || !message.trim()) {
      return apiResponse(request, '/api/chat/text', requestId, 400, startedAt, { error: 'Missing message' });
    }

    const levelPrompts: Record<string, string> = {
      entry: 'The user is a complete beginner. Use simple language, avoid jargon, explain every concept from first principles, and provide lots of encouragement. Assume no prior coding or math knowledge.',
      basic: 'The user has some basic familiarity. Use clear explanations with some technical terms (but define them), moderate pacing, and assume they know what variables, loops, and functions are.',
      intermediate: 'The user is comfortable with fundamentals. Use standard technical vocabulary, faster pacing, and assume knowledge of data structures, basic algorithms, and common patterns.',
      advanced: 'The user is experienced. Use precise technical language, minimal hand-holding, focus on nuance, trade-offs, and advanced concepts. Assume fluency in multiple paradigms.',
    };

    const pathPrompts: Record<string, string> = {
      python: 'Focus on Python: syntax, standard library, data science basics, scripting, and Pythonic patterns.',
      web: 'Focus on web development: HTML/CSS, JavaScript/TypeScript, React, Node.js, APIs, and frontend/backend patterns.',
      algorithms: 'Focus on algorithms and data structures: complexity analysis, sorting, searching, graphs, dynamic programming, and problem-solving techniques.',
      math: 'Focus on mathematics: algebra, calculus, discrete math, statistics, and mathematical reasoning for computer science.',
      general: 'Cover coding and math broadly. Adapt to whatever the user asks about.',
    };

    const levelPrompt = levelPrompts[learningLevel] || levelPrompts.basic;
    const pathPrompt = pathPrompts[learningPath] || pathPrompts.general;
    const fullSystemPrompt = `${SYSTEM_PROMPT}\n\n${levelPrompt}\n\n${pathPrompt}`;

    const messages = [
      { role: 'system', content: fullSystemPrompt },
      ...history.slice(-10).map((msg: { role: string; content: string }) => ({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.content,
      })),
      { role: 'user', content: message },
    ];

    // First call with tools
    let response = await fetchWithTimeout(CONFIG.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${CONFIG.apiKey}`,
      },
      body: JSON.stringify(CONFIG.formatMessages(messages, toolDefinitions)),
    }, 30000);

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(`${CONFIG.provider} API error: ${response.status} - ${error.error?.message || response.statusText}`);
    }

    let data = await response.json();
    let parsed = CONFIG.parseResponse(data);
    let assistantMessage = { content: parsed.content, tool_calls: parsed.toolCalls };

    // Handle tool calls
    if (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
      const toolResults = [];

      for (const toolCall of assistantMessage.tool_calls) {
        const { name, arguments: argsStr } = toolCall.function;
        let args;
        try {
          args = JSON.parse(argsStr);
        } catch {
          args = {};
        }

        try {
          const result = await executeTool(name, args);
          toolResults.push({
            tool_call_id: toolCall.id,
            role: 'tool',
            content: JSON.stringify(result),
          });
        } catch (err) {
          toolResults.push({
            tool_call_id: toolCall.id,
            role: 'tool',
            content: JSON.stringify({ error: err instanceof Error ? err.message : 'Tool execution failed' }),
          });
        }
      }

      // Second call with tool results
      const secondMessages = [
        ...messages,
        assistantMessage,
        ...toolResults,
      ];

      response = await fetchWithTimeout(CONFIG.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${CONFIG.apiKey}`,
        },
        body: JSON.stringify(CONFIG.formatMessages(secondMessages)),
      }, 30000);

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(`${CONFIG.provider} API error (second call): ${response.status} - ${error.error?.message || response.statusText}`);
      }

      data = await response.json();
      parsed = CONFIG.parseResponse(data);
      assistantMessage = { content: parsed.content, tool_calls: parsed.toolCalls };
    }

    const responseText = assistantMessage.content || 'I apologize, but I could not generate a response.';

    return apiResponse(request, '/api/chat/text', requestId, 200, startedAt, { 
      response: responseText,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Text chat failed';
    return apiResponse(request, '/api/chat/text', requestId, 500, startedAt, { error: message });
  }
}

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}