import { supabase } from './supabase';

// Web uses a same-origin proxy (/api/claude via Caddy). The Capacitor (iOS) build runs
// from capacitor://localhost, so it needs the absolute API origin (VITE_API_BASE).
const PROXY_URL = (import.meta.env.VITE_API_BASE || '') + '/api/claude';
const MODEL = import.meta.env.VITE_CLAUDE_MODEL || 'claude-sonnet-4-20250514';

async function getAuthToken() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Not authenticated. Please log in to use the AI coach.');
  }
  return session.access_token;
}

export async function sendMessage({ system, messages, maxTokens = 1024, onChunk }) {
  const token = await getAuthToken();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

  const body = {
    model: MODEL,
    max_tokens: maxTokens,
    system,
    messages,
  };

  try {
  if (onChunk) {
    body.stream = true;
    const response = await fetch(PROXY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Claude API error: ${response.status} — ${err}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6);
        if (data === '[DONE]') break;

        try {
          const event = JSON.parse(data);
          if (event.type === 'content_block_delta' && event.delta?.text) {
            fullText += event.delta.text;
            onChunk(event.delta.text, fullText);
          }
        } catch {
          // skip malformed events
        }
      }
    }

    return fullText;
  }

  // Non-streaming
  const response = await fetch(PROXY_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(body),
    signal: controller.signal,
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Claude API error: ${response.status} — ${err}`);
  }

  const result = await response.json();
  return result.content?.[0]?.text || '';
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('Request timed out. Please try again.');
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function analyzeJSON({ system, userMessage, maxTokens = 1024 }) {
  const text = await sendMessage({
    system,
    messages: [{ role: 'user', content: userMessage }],
    maxTokens,
  });

  // Extract JSON from response — find the outermost { ... } with balanced braces
  let depth = 0, start = -1;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '{') { if (depth === 0) start = i; depth++; }
    else if (text[i] === '}') { depth--; if (depth === 0 && start !== -1) {
      return JSON.parse(text.slice(start, i + 1));
    }}
  }
  throw new Error('No JSON found in response');
}
