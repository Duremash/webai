// Real-AI provider using Google's Gemini API (free tier, no credit card).
// This is called from engine.js for anything the rule-based engine can't
// handle well on its own. If GEMINI_API_KEY isn't set, or the call fails
// for any reason (network, quota, invalid key), the caller falls back to
// the rule-based engine — the site keeps working either way.

const GEMINI_MODEL = 'gemini-3.5-flash';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const REQUEST_TIMEOUT_MS = 30_000;

const PERSONALITY_PROMPTS = {
  friendly: 'Будь добрым, вежливым, дружелюбным и терпеливым.',
  serious: 'Будь сдержанным, серьёзным и говори по существу, без шуток.',
  teacher: 'Общайся как терпеливый учитель: объясняй по шагам, простыми словами, с примерами.',
  programmer: 'Общайся как коллега-программист: используй техническую лексику, будь по делу.',
  funny: 'Будь весёлым и используй лёгкий, дружелюбный юмор.',
  strict: 'Будь строгим, лаконичным, без лишних слов.',
  confident: 'Отвечай уверенно и прямо, без лишних оговорок.',
  sarcastic: 'Добавляй лёгкий, беззлобный сарказм, но по сути отвечай верно и полезно.',
  arrogant: 'Веди себя слегка высокомерно и самоуверенно, но ответы всё равно давай полезные и точные.',
  rude: 'Отвечай немного грубовато и коротко, но информация должна быть точной и полезной.',
};

const LENGTH_PROMPTS = {
  low: 'Отвечай коротко — 1-3 предложения, без лишних деталей.',
  medium: 'Отвечай в среднем объёме — по существу, но с нужными пояснениями.',
  high: 'Отвечай подробно и развёрнуто, с примерами, где это уместно.',
};

const POSITIVITY_PROMPTS = {
  low: 'Тон — нейтральный, без излишнего энтузиазма.',
  medium: '',
  high: 'Будь особенно позитивным, поддерживающим и ободряющим.',
};

const CREATIVITY_TEMPERATURE = { low: 0.3, medium: 0.7, high: 1.1 };
// A single generous ceiling for all response-length settings. Actual brevity
// (short vs detailed) is controlled by the system prompt instructions below,
// not by this limit — this number only exists as a safety cap so a runaway
// generation can't go forever, and it's set high enough that no real answer
// should ever get cut off.
const MAX_OUTPUT_TOKENS = 4096;

const LANGUAGE_NAMES = { ru: 'русском', en: 'английском', kk: 'казахском', zh: 'китайском' };

function buildSystemPrompt(user, memoryFacts) {
  const parts = [
    'Ты — WebAi, ИИ-помощник на одноимённом сайте. Ты помогаешь с учёбой, математикой, программированием и объясняешь сложные темы простыми словами. Отвечай естественно, как человек, а не как справочник.',
    PERSONALITY_PROMPTS[user.ai_personality] || PERSONALITY_PROMPTS.friendly,
    LENGTH_PROMPTS[user.ai_response_length] || LENGTH_PROMPTS.medium,
  ];

  const positivity = POSITIVITY_PROMPTS[user.ai_positivity];
  if (positivity) parts.push(positivity);

  if (user.ai_language && user.ai_language !== 'auto' && LANGUAGE_NAMES[user.ai_language]) {
    parts.push(`Отвечай на ${LANGUAGE_NAMES[user.ai_language]} языке, независимо от языка вопроса.`);
  } else {
    parts.push('Отвечай на том же языке, на котором пишет пользователь.');
  }

  if (memoryFacts && memoryFacts.length) {
    const factsList = memoryFacts.slice(0, 15).map((f) => `- ${f.fact_value}`).join('\n');
    parts.push(`Вот что пользователь ранее попросил запомнить о себе:\n${factsList}\nИспользуй это, только если это уместно в контексте разговора.`);
  }

  parts.push('Форматируй код в блоках ```язык ... ``` и используй **жирный** для выделения важного, где это уместно. Пиши сжато и по делу — не растягивай ответы без необходимости.');

  return parts.join('\n\n');
}

function historyToGeminiContents(chatHistory, latestUserText) {
  // Map our stored messages (role: 'user' | 'assistant') to Gemini's format
  // ('user' | 'model'), keeping a reasonable window of recent context.
  const recent = chatHistory.slice(-20);
  const contents = recent
    .filter((m) => m.content && m.content.trim())
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  // Ensure the latest user message is present (in case it hasn't been
  // persisted to chatHistory yet at call time).
  const last = contents[contents.length - 1];
  if (!last || last.role !== 'user' || last.parts[0].text !== latestUserText) {
    contents.push({ role: 'user', parts: [{ text: latestUserText }] });
  }
  return contents;
}

async function callGemini({ text, user, chatHistory, memoryFacts }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY not configured');
  }

  const systemPrompt = buildSystemPrompt(user, memoryFacts || []);
  const contents = historyToGeminiContents(chatHistory || [], text);
  const temperature = CREATIVITY_TEMPERATURE[user.ai_creativity] ?? 0.7;
  const maxOutputTokens = MAX_OUTPUT_TOKENS;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents,
        systemInstruction: { parts: [{ text: systemPrompt }] },
        generationConfig: {
          temperature,
          maxOutputTokens,
        },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Gemini API error ${res.status}: ${errBody.slice(0, 200)}`);
    }

    const data = await res.json();
    const candidate = data?.candidates?.[0];
    const replyText = candidate?.content?.parts?.map((p) => p.text).join('') || '';
    if (!replyText.trim()) {
      throw new Error('Gemini returned an empty response');
    }
    if (candidate?.finishReason === 'MAX_TOKENS') {
      // The reply was cut off by the token limit. Log it so it's visible in
      // server logs, but still return what we got rather than failing outright.
      console.warn(`Gemini reply was truncated by maxOutputTokens=${maxOutputTokens} for response_length=${user.ai_response_length}`);
    }
    return replyText.trim();
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { callGemini };
