// Supabase Edge Function "ai": turns a quick entry (typed or spoken) into form fields,
// or splits a sentence into several todos for the ToDo list.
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

const TODOS_SCHEMA = {
  type: 'object',
  properties: {
    items: { type: 'array', items: { type: 'string' }, description: 'One short todo per entry' },
  },
  required: ['items'],
  additionalProperties: false,
};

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
    durationMinutes: {
      type: 'integer',
      description: 'Length in minutes if the note gives an end time or a length, otherwise 0',
    },
    category: {
      type: 'string',
      enum: ['work', 'private', 'health', 'shopping', 'birthday', 'sport', 'other', 'none'],
      description: 'Kind of entry',
    },
  },
  required: ['title', 'comment', 'date', 'time', 'reminders', 'repeat', 'durationMinutes', 'category'],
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
        `durationMinutes: only when the note gives an end time or a length ("von 18 bis 19 Uhr" = start 18:00, 60; "2 Stunden" = 120), otherwise 0. ` +
        `category: work (job, meetings, office), private (family, friends, home, appointments not covered elsewhere), ` +
        `health (doctor, dentist, therapy, pharmacy), shopping (buying things, groceries), birthday (birthdays, anniversaries), ` +
        `sport (training, gym, running, matches), other (fits nothing else), none (unclear). ` +
        `Write title and comment in ${lang}. Keep the title short; put any extra details into comment.`,
      user: text,
      schema: PARSE_SCHEMA,
    };
  }
  if (body.action === 'todos') {
    const text = String(body.text ?? '').slice(0, 2000);
    return {
      system:
        `You split a note from a to-do list app into separate, short to-do items. ` +
        `Each item is one task in ${lang}, starting with a capital letter, without dates or numbering. ` +
        `Example: "Milch, Brot und Batterien kaufen, Oma anrufen" -> ["Milch kaufen", "Brot kaufen", "Batterien kaufen", "Oma anrufen"]. ` +
        `If the note is a single task, return just that one item.`,
      user: text,
      schema: TODOS_SCHEMA,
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

async function runGemini(task: Task): Promise<unknown> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-flash-lite-latest';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      // A responseSchema made Gemini hang or take very long, so the schema goes into the prompt.
      systemInstruction: {
        parts: [{ text: `${task.system}\nAnswer with one JSON object only, matching this JSON schema:\n${JSON.stringify(task.schema)}` }],
      },
      contents: [{ role: 'user', parts: [{ text: task.user }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        maxOutputTokens: 2048,
      },
    }),
    signal: AbortSignal.timeout(30000),
  }).catch((e) => {
    if (e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError')) {
      throw new Error('Gemini hat nicht rechtzeitig geantwortet.');
    }
    throw e;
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
  return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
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
