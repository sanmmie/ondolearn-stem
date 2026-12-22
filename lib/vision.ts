export interface VisionResult {
  text: string;
  type: 'image' | 'pdf';
}

type Provider = 'openai' | 'gemini';

interface VisionConfig {
  provider: Provider;
  apiKey: string;
  model: string;
  apiUrl: string;
  formatMessages: (messages: any[]) => any;
  parseResponse: (data: any) => string;
}

function getVisionConfig(): VisionConfig {
  const apiKey = process.env.VISION_API_KEY;
  const model = process.env.VISION_MODEL || 'gemini-1.5-flash';
  const apiUrl = process.env.VISION_API_URL;

  // Auto-detect provider based on key format or explicit model
  const isGeminiKey = apiKey?.startsWith('AIza') || model.includes('gemini');
  const provider: Provider = isGeminiKey ? 'gemini' : 'openai';

  if (provider === 'gemini') {
    // Gemini API (via Google AI Studio / Vertex AI)
    // Using the OpenAI-compatible endpoint for Gemini 1.5 Flash
    const geminiApiUrl = apiUrl || 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
    return {
      provider: 'gemini',
      apiKey: apiKey || '',
      model: model.includes('gemini') ? model : 'gemini-1.5-flash',
      apiUrl: geminiApiUrl,
      formatMessages: (messages) => ({
        model,
        messages: messages.map(m => ({
          role: m.role,
          content: Array.isArray(m.content) 
            ? m.content.map((c: any) => {
                if (c.type === 'image_url') {
                  // Convert OpenAI image_url format to Gemini format
                  const url = c.image_url.url;
                  const base64 = url.split(',')[1];
                  const mimeType = url.match(/data:([^;]+);base64/)?.[1] || 'image/png';
                  return {
                    inline_data: {
                      mime_type: mimeType,
                      data: base64,
                    },
                  };
                }
                return c;
              })
            : m.content,
        })),
        generationConfig: {
          maxOutputTokens: 8000,
          temperature: 0.1,
        },
      }),
      parseResponse: (data) => data.choices?.[0]?.message?.content || data.candidates?.[0]?.content?.parts?.[0]?.text || '',
    };
  }

  // OpenAI (default fallback)
  const openaiApiUrl = apiUrl || 'https://api.openai.com/v1/chat/completions';
  return {
    provider: 'openai',
    apiKey: apiKey || '',
    model: model.includes('gpt') ? model : 'gpt-4o',
    apiUrl: openaiApiUrl,
    formatMessages: (messages) => ({
      model: model.includes('gpt') ? model : 'gpt-4o',
      messages,
      max_tokens: 8000,
      temperature: 0.1,
    }),
    parseResponse: (data) => data.choices?.[0]?.message?.content || '',
  };
}

const CONFIG = getVisionConfig();

// Retry configuration
const MAX_VISION_RETRIES = 2;
const VISION_RETRY_DELAY_MS = 1000;

const SYSTEM_PROMPT = `You are a document analysis assistant for a voice-based coding and math tutor. 
Extract and describe the content of the uploaded document clearly and completely.

For images:
- If it's code: transcribe the code exactly, note the language if detectable
- If it's a math problem: transcribe the equation/problem text
- If it's a diagram/screenshot: describe what it shows in detail
- If it's handwritten: do your best to read and transcribe it

For PDFs:
- Extract the text content from each page
- Preserve code blocks, equations, and structure
- Note page numbers for reference

Return a clear, well-structured description that the tutor can reference by voice.

For code snippets found in documents:
- Extract the code exactly as written
- Identify the programming language if possible
- Explain what the code does

For math problems found in documents:
- Extract equations and formulas exactly
- Solve step by step if it's a problem to solve
- Explain the mathematical concepts involved`;

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  retries = 2
): Promise<Response> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, options);
      
      // Don't retry on client errors (4xx) except 429
      if (!response.ok && response.status >= 400 && response.status < 500 && response.status !== 429) {
        return response;
      }
      
      return response;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      
      if (attempt === retries) {
        throw lastError;
      }
      
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  
  throw lastError;
}

function buildImagePart(base64Data: string, mimeType: string) {
  if (CONFIG.provider === 'gemini') {
    return {
      inline_data: {
        mime_type: mimeType,
        data: base64Data,
      },
    };
  }
  // OpenAI format
  return {
    type: 'image_url',
    image_url: {
      url: `data:${mimeType};base64,${base64Data}`,
      detail: 'high',
    },
  };
}

export async function extractDocumentContent(
  base64Data: string,
  mimeType: string,
  fileName: string
): Promise<{ text: string; type: 'image' | 'pdf' }> {
  if (!CONFIG.apiKey) {
    throw new Error('Vision API key not configured. Set VISION_API_KEY in environment variables.');
  }

  const isPdf = mimeType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf');
  const type = isPdf ? 'pdf' : 'image';

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: [
        { type: 'text', text: `Analyze this ${type} document (${fileName}):` },
        buildImagePart(base64Data, mimeType),
      ],
    },
  ];

  const requestBody = CONFIG.formatMessages(messages);

  const response = await fetchWithRetry(CONFIG.apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${CONFIG.apiKey}`,
    },
    body: JSON.stringify(requestBody),
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const msg = error.error?.message || error.message || response.statusText;
    throw new Error(`Vision API error (${CONFIG.provider}): ${response.status} - ${msg}`);
  }

  const data = await response.json();
  const text = CONFIG.parseResponse(data);

  if (!text?.trim()) {
    throw new Error('No content extracted from document');
  }

  return { text, type };
}

export async function extractPdfContent(
  base64Pages: string[],
  mimeType: string,
  fileName: string
): Promise<{ text: string; type: 'image' | 'pdf' }> {
  if (!CONFIG.apiKey) {
    throw new Error('Vision API key not configured. Set VISION_API_KEY in environment variables.');
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: [
        { type: 'text', text: `Analyze this PDF document (${fileName}) with ${base64Pages.length} pages:` },
        ...base64Pages.map(pageData => buildImagePart(pageData, mimeType)),
      ],
    },
  ];

  const requestBody = CONFIG.formatMessages(messages);

  const response = await fetchWithRetry(CONFIG.apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${CONFIG.apiKey}`,
    },
    body: JSON.stringify(requestBody),
    signal: AbortSignal.timeout(40000),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const msg = error.error?.message || error.message || response.statusText;
    throw new Error(`Vision API error (${CONFIG.provider}): ${response.status} - ${msg}`);
  }

  const data = await response.json();
  const text = CONFIG.parseResponse(data);

  if (!text?.trim()) {
    throw new Error('No content extracted from PDF');
  }

  return { text, type: 'pdf' };
}