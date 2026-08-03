const math = require('mathjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { getPersonality, pick } = require('./personalities');
const { detectLanguage, detectTopic, getSnippet } = require('./codeTemplates');
const { callGemini } = require('./geminiProvider');

// ---------------------------------------------------------------------------
// WebAi engine. Meta-commands (switching personality, saving a memory fact)
// are always handled deterministically by rules, since those are structural
// controls rather than knowledge questions. Everything else is sent to a
// real AI (Gemini) when GEMINI_API_KEY is configured; if that's not set, or
// the call fails for any reason, we fall back to the rule-based engine below
// so the site always answers something instead of erroring out.
// ---------------------------------------------------------------------------

// Note: JS regex \b only recognizes [A-Za-z0-9_] as "word" chars, so it fails
// after Cyrillic letters. We use a lookahead for whitespace/punctuation/end
// instead of \b to correctly detect boundaries after Cyrillic words.
const GREETING_RE = /^(привет|здравствуй|хай|hello|hi|салем|сәлем|сдравствуйте|прив)(?=[\s!.,?]|$)/i;
const THANKS_RE = /(спасибо|благодарю|спс|thanks|thank you)/i;
const MATH_RE = /^[\s\d+\-*/^().,%√πe]+$/;
const MATH_HINT_RE = /(реши|посчитай|вычисли|сколько будет|solve|calculate)/i;
const CODE_HINT_RE = /(напиши код|напиши программу|код на|функци[юя] на|скрипт на|write code|write a function)/i;
const ERROR_HINT_RE = /(error|exception|ошибка|traceback|undefined is not|cannot read propert|syntaxerror|typeerror|nameerror|nullpointerexception|segmentation fault)/i;
const REMEMBER_RE = /(запомни|запиши,? что|не забывай,? что|remember that)/i;
const PERSONALITY_CHANGE_RE = /(стань|веди себя как|смени характер на|поменяй характер на|будь)\s+(добр|серьёзн|серьезн|учител|программист|смешн|строг|уверенн|саркастичн|высокомерн|груб)/i;

const PERSONALITY_KEYWORDS = {
  'добр': 'friendly', 'серьёзн': 'serious', 'серьезн': 'serious', 'учител': 'teacher',
  'программист': 'programmer', 'смешн': 'funny', 'строг': 'strict', 'уверенн': 'confident',
  'саркастичн': 'sarcastic', 'высокомерн': 'arrogant', 'груб': 'rude',
};

const COMMON_ERRORS = [
  { re: /cannot read propert(y|ies) .* of undefined|of null/i,
    explain: 'Вы пытаетесь обратиться к свойству переменной, которая равна `undefined` или `null` — то есть объект ещё не создан или не был найден.',
    fix: 'Проверьте, что переменная действительно инициализирована перед использованием, и добавьте проверку: `if (obj) { ... }` или используйте опциональную цепочку `obj?.property`.' },
  { re: /syntaxerror/i,
    explain: 'Синтаксическая ошибка — где-то в коде нарушены правила языка: забыта скобка, кавычка, точка с запятой или неправильный порядок символов.',
    fix: 'Внимательно проверьте строку, указанную в ошибке — обычно проблема находится именно там или на строке выше.' },
  { re: /typeerror/i,
    explain: 'Ошибка типа — вы применяете операцию к значению неподходящего типа (например, вызываете как функцию то, что функцией не является).',
    fix: 'Проверьте типы переменных через console.log(typeof x) или type(x) перед использованием.' },
  { re: /nameerror|is not defined|не определен/i,
    explain: 'Используется переменная или функция, которая ещё не была объявлена, либо объявлена в другой области видимости.',
    fix: 'Проверьте правильность написания имени и убедитесь, что переменная объявлена до её использования.' },
  { re: /nullpointerexception/i,
    explain: 'В Java вы пытаетесь использовать объект, который равен null — то есть ссылка ни на что не указывает.',
    fix: 'Добавьте проверку `if (obj != null)` перед обращением к его методам/полям.' },
  { re: /indexerror|index out of range|array index out of bounds/i,
    explain: 'Вы обращаетесь к элементу массива/списка по индексу, которого не существует (например, индекс больше длины массива).',
    fix: 'Проверьте длину массива перед обращением: `if (i < arr.length)`, и помните, что индексация начинается с 0.' },
  { re: /segmentation fault/i,
    explain: 'Программа на C/C++ обратилась к памяти, к которой не имеет доступа — часто из-за указателя на несуществующий объект или переполнения массива.',
    fix: 'Проверьте указатели на null перед разыменованием и границы массивов при обращении по индексу.' },
];

function detectIntent(text) {
  const t = text.trim();
  if (GREETING_RE.test(t)) return 'greeting';
  if (THANKS_RE.test(t)) return 'thanks';
  if (PERSONALITY_CHANGE_RE.test(t)) return 'personality_change';
  if (REMEMBER_RE.test(t)) return 'remember';
  if (ERROR_HINT_RE.test(t)) return 'error_explain';
  if (CODE_HINT_RE.test(t) || detectTopic(t)) return 'code';
  if (MATH_RE.test(t) || MATH_HINT_RE.test(t)) return 'math';
  return 'general';
}

function tryMath(text) {
  const cleaned = text.replace(/сколько будет|реши|посчитай|вычисли|solve|calculate/gi, '').trim();
  try {
    const result = math.evaluate(cleaned);
    if (result === undefined || result === null || typeof result === 'function') return null;
    return math.format(result, { precision: 10 });
  } catch {
    return null;
  }
}

function extractMemoryFact(text) {
  const match = text.match(/(?:запомни|запиши,? что|не забывай,? что|remember that)[,:]?\s*(?:что\s+)?(.+)/i);
  if (!match) return null;
  const value = match[1].trim();
  if (!value) return null;
  // naive key = first few words
  const key = value.split(/[.,!?]/)[0].slice(0, 60);
  return { key, value };
}

function buildCodeReply(text, personality) {
  const lang = detectLanguage(text) || 'javascript';
  const topic = detectTopic(text);
  if (topic) {
    const snippet = getSnippet(topic, lang);
    if (snippet) {
      const p = getPersonality(personality);
      return `${pick(p.ack)}\n\n\`\`\`${snippet.language}\n${snippet.code}\n\`\`\`\n\nЕсли нужно — могу объяснить, как это работает, или переписать под другой язык.`;
    }
  }
  const p = getPersonality(personality);
  return `${pick(p.unsure)} я умею генерировать готовые решения для частых задач (FizzBuzz, факториал, числа Фибоначчи, сортировка, проверка палиндрома/простого числа, TODO-список, калькулятор, REST API, SQL-запросы, центрирование в CSS) на JavaScript/TypeScript, Python, Java, C++, C#, PHP, HTML/CSS и SQL.\n\nОпиши задачу чуть конкретнее (например: "напиши сортировку пузырьком на Python") — и я сразу дам код.`;
}

function buildErrorReply(text, personality) {
  const match = COMMON_ERRORS.find((e) => e.re.test(text));
  const p = getPersonality(personality);
  if (match) {
    return `${pick(p.ack)}\n\n**Что произошло:** ${match.explain}\n\n**Как исправить:** ${match.fix}\n\nЕсли пришлёшь сам код (не только текст ошибки) — смогу указать точное место проблемы.`;
  }
  return `${pick(p.unsure)} пришли, пожалуйста, полный текст ошибки и (если можно) фрагмент кода рядом со строкой, где она возникает — так я смогу разобрать её точнее.`;
}

function buildGeneralReply(text, personality, memoryFacts) {
  const p = getPersonality(personality);
  const lower = text.toLowerCase();

  if (/как дела|как ты/.test(lower)) {
    return `${pick(p.ack)} У меня всё хорошо, я готов помогать! А у тебя как дела?`;
  }
  if (/кто ты|что ты умеешь|что ты такое/.test(lower)) {
    return `Я — WebAi, твой персональный ИИ-помощник. Умею объяснять сложные темы простыми словами, помогать с математикой, писать код на многих языках программирования, разбирать ошибки и просто общаться. Спрашивай что угодно!`;
  }
  if (/помощь|help|что делать/.test(lower) && lower.length < 30) {
    return `Вот что я умею:\n\n— Отвечать на вопросы и объяснять темы простыми словами\n— Решать математические выражения\n— Писать код (JS, TS, Python, Java, C++, C#, PHP, SQL, HTML/CSS)\n— Разбирать сообщения об ошибках\n— Запоминать важное о тебе, если попросишь\n\nПросто напиши, что нужно!`;
  }

  const usedMemory = memoryFacts.length
    ? `\n\n(Кстати, помню: ${memoryFacts.slice(0, 2).map((f) => f.fact_value).join('; ')}.)`
    : '';

  return `${pick(p.unsure)} я всё ещё развиваюсь и лучше всего умею помогать с учёбой, математикой, программированием и объяснением понятий. Попробуй переформулировать вопрос конкретнее, и я постараюсь дать более точный ответ.${usedMemory}`;
}

function ruleBasedReply(text, personality, memoryFacts, intent) {
  const p = getPersonality(personality);
  switch (intent) {
    case 'greeting':
      return pick(p.greetings);
    case 'thanks':
      return personality === 'rude' ? 'Ага.' : personality === 'arrogant' ? 'Естественно.' : 'Всегда пожалуйста! 🙂';
    case 'error_explain':
      return buildErrorReply(text, personality);
    case 'code':
      return buildCodeReply(text, personality);
    case 'math': {
      const result = tryMath(text);
      return result !== null
        ? `${pick(p.ack)} **${result}**`
        : `${pick(p.unsure)} не удалось распознать это как математическое выражение. Проверь запись (например: \`12 * (3 + 4) / 2\`) и попробуй снова.`;
    }
    default:
      return buildGeneralReply(text, personality, memoryFacts);
  }
}

async function generateReply({ text, user, chatHistory }) {
  const personality = user.ai_personality;
  const intent = detectIntent(text);
  const memoryFacts = user.memory_enabled
    ? db.prepare('SELECT * FROM memory_facts WHERE user_id = ? ORDER BY created_at DESC LIMIT 20').all(user.id)
    : [];

  let personalityUpdate = null;
  let memoryFactToSave = null;

  // Meta-commands: always deterministic, never sent to the AI.
  if (intent === 'personality_change') {
    const found = Object.entries(PERSONALITY_KEYWORDS).find(([k]) => text.toLowerCase().includes(k));
    if (found) {
      personalityUpdate = found[1];
      return { reply: `Хорошо, переключаюсь в режим «${getPersonality(found[1]).label}».`, personalityUpdate, memoryFactToSave };
    }
    // Fall through to a normal reply if we couldn't parse which personality was meant.
  }
  if (intent === 'remember') {
    let reply;
    if (!user.memory_enabled) {
      reply = 'Я бы с радостью запомнил, но у тебя отключена долговременная память. Включи её в настройках профиля, и я начну сохранять важное.';
    } else {
      const fact = extractMemoryFact(text);
      if (fact) {
        memoryFactToSave = fact;
        reply = `Запомнил: ${fact.value}`;
      } else {
        reply = 'Скажи, пожалуйста, чуть яснее, что именно запомнить — например: «запомни, что мне нравится Python».';
      }
    }
    return { reply, personalityUpdate, memoryFactToSave };
  }

  // Everything else: try the real AI first, fall back to rules on failure.
  if (process.env.GEMINI_API_KEY) {
    try {
      const reply = await callGemini({ text, user, chatHistory, memoryFacts });
      return { reply, personalityUpdate, memoryFactToSave };
    } catch (err) {
      console.error('Gemini call failed, falling back to rule-based reply:', err.message);
    }
  }

  const reply = ruleBasedReply(text, personality, memoryFacts, intent);
  return { reply, personalityUpdate, memoryFactToSave };
}

function saveMemoryFact(userId, fact) {
  db.prepare('INSERT INTO memory_facts (id, user_id, fact_key, fact_value, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(uuidv4(), userId, fact.key, fact.value, Date.now());
}

module.exports = { generateReply, saveMemoryFact, detectIntent };
