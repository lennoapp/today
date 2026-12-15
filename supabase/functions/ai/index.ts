// Supabase Edge Function "ai": quick entry parsing and the smart day summary.
// The API keys live here as secrets, never in the app.
//
// Secrets (supabase secrets set ...):
//   GEMINI_API_KEY     free key from https://aistudio.google.com/apikey
//   ANTHROPIC_API_KEY  optional, for Claude (https://console.anthropic.com)
//   GEMINI_MODEL       optional, default "gemini-flash-lite-latest" (fast; has its own free daily quota)
//   CLAUDE_MODEL       optional, default "claude-opus-5-5" (cheaper: "claude-haiku-5-5")

import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type Provider = 'claude' | 'gemini';

interface Task {
  system: string;
  user: string;
  schema: Record<string, unknown>;
}

const PARSE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Short title of the entry' },
    comment: { type: 'string', description: 'Extra details, or empty string' },
    date: { type: 'string', description: 'Date as YYYY-MM-DD' },
    time: { type: ['string', 'null'], description: 'Time as HH:MM (24h); no time for a todo without a time.' },
    reminders: {
      type: 'array',
      items: { type: 'string', enum: ['dayBefore', 'h3', 'h1', 'min30'] },
    },
    repeat: { type: 'string', enum: ['none', 'daily', 'weekly', 'monthly', 'yearly'] },
  },
  required: ['title', 'comment', 'date', 'time', 'reminders', 'repeat'],
  additionalProperties: false,
};

const SUMMARY_SCHEMA = {
  type: 'object',
  properties: { summary: { type: 'string' } },
  required: ['summary'],
  additionalProperties: false,
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

function buildTask(body: Record<string, unknown>): Task {
  const lang = body.lang === 'en' ? 'English' : 'German';
  const context = `Today is ${body.weekday}, ${body.today}. The current time is ${body.now}.`;
  if (body.action === 'parse') {
    const text = String(body.text ?? '').slice(0, 2000);
    return {
      system:
        `You turn one short note from a day-planner user into a calendar entry. ${context}\n` +
        `Rules: resolve relative dates ("morgen", "next Friday") to YYYY-MM-DD. ` +
        `If no time is mentioned, leave time empty (a general todo). Times are 24h HH:MM. ` +
        `reminders only when the user asks for one: dayBefore = "a day before", h3 = 3 hours, h1 = 1 hour, min30 = 30 minutes. ` +
        `repeat only when the note says it repeats (e.g. "jeden Montag" = weekly starting next Monday). ` +
        `Write title and comment in ${lang}. Keep the title short; put any extra details into comment.`,
      user: text,
      schema: PARSE_SCHEMA,
    };
  }
  if (body.action === 'summary') {
    const entries = Array.isArray(body.entries) ? body.entries.slice(0, 100) : [];
    return {
      system:
        `You write a short, friendly overview of one day for a personal day planner. ${context}\n` +
        `Write 2 to 4 sentences in ${lang}, plain text without markdown. Mention what is important, ` +
        `point out free time slots where the todos without a time could fit, and note what is already done. ` +
        `Do not invent entries.`,
      user: `Day: ${body.date}\nEntries (time null = todo without time):\n${JSON.stringify(entries)}`,
      schema: SUMMARY_SCHEMA,
    };
  }
  throw new Error('Unknown action');
}

async function runClaude(task: Task): Promise<unknown> {
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set');
  const model = Deno.env.get('CLAUDE_MODEL') ?? 'claude-opus-5-5';
  const client = new Anthropic({ apiKey });
  // Server-side fallback on refusals is supported for the Opus/Sonnet models, not for Haiku.
  const withFallback = !model.startsWith('claude-haiku');
  const params: Anthropic.Beta.MessageCreateParamsNonStreaming = {
    model,
    max_tokens: 2000,
    system: task.system,
    messages: [{ role: 'user', content: task.user }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: task.schema } },
    ...(withFallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
  };
  const response = await client.beta.messages.create(params);
  if (response.stop_reason === 'refusal') throw new Error('The model declined this request');
  const text = response.content.find((b) => b.type === 'text');
  if (!text || text.type !== 'text') throw new Error('Empty response');
  return JSON.parse(text.text);
}

/**
 * Gemini's schema dialect has no type arrays. Nullable fields made the model
 * hang, so they become plain strings; an empty string means "none".
 */
function toGeminiSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(schema)) {
    if (k === 'additionalProperties') continue;
    if (k === 'type' && Array.isArray(v)) {
      out.type = v.find((t) => t !== 'null');
      if (v.includes('null') && typeof schema.description === 'string') {
        out.description = `${schema.description} Use an empty string for none.`;
      }
    } else if (k === 'properties' && v && typeof v === 'object') {
      out.properties = Object.fromEntries(Object.entries(v as Record<string, Record<string, unknown>>).map(([p, s]) => [p, toGeminiSchema(s)]));
    } else if (k === 'items' && v && typeof v === 'object') {
      out.items = toGeminiSchema(v as Record<string, unknown>);
    } else if (k === 'description' && Array.isArray(schema.type)) {
      continue; // already handled together with the type
    } else {
      out[k] = v;
    }
  }
  return out;
}

async function runGemini(task: Task): Promise<unknown> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-flash-lite-latest';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: task.system }] },
      contents: [{ role: 'user', parts: [{ text: task.user }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: toGeminiSchema(task.schema),
        maxOutputTokens: 2048,
      },
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) {
    if (res.status === 429) {
      throw new Error('Gemini: Das kostenlose Tageslimit ist erreicht. Morgen geht es wieder (oder anderes Modell bzw. Claude wählen).');
    }
    let message = await res.text();
    try {
      message = JSON.parse(message)?.error?.message ?? message;
    } catch {
      // keep the raw text
    }
    throw new Error(`Gemini error ${res.status}: ${String(message).slice(0, 300)}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('');
  if (!text) throw new Error('Empty response');
  return JSON.parse(text);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  // Only signed-in users of this app may use the AI (protects your API quota).
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Not signed in' }, 401);
  const key =
    Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, key, { auth: { persistSession: false } });
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) return json({ error: 'Not signed in' }, 401);

  try {
    const body = await req.json();
    const task = buildTask(body);
    const provider: Provider = body.provider === 'claude' ? 'claude' : 'gemini';
    const result = provider === 'claude' ? await runClaude(task) : await runGemini(task);
    return json(result);
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
