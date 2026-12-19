// Host half of dsh-worth-knowing.
// Watches a root session's completed turns (text + tool calls/results, never
// private reasoning), asks a bounded independent observer for at most ONE note,
// and exposes it over an exact fetch route.

import { appendFileSync } from 'node:fs';
import z from '@deepseek-ai/schemastery';
import { buildObserverPrompt, normalizeSensitivity } from './prompt.mjs';

export const DEFAULTS = {
  checkEvery: 3,               // completed turns between observer calls (first eligible turn is always checked)
  maxChecksPerHour: 12,        // rolling 60-minute observer budget per session
  maxChars: 8000,              // maximum characters of transcript sent to the observer
  maxTokens: 1536,             // observer output budget; enough for reasoning models to finish JSON
  requestTimeoutMs: 60000,
  sensitivity: 'medium',       // low = quieter, medium = original prompt, high = more proactive
  provider: '',
  model: '',
  debug: false,
};

// Declared as volatile so DSH's plugin settings form can edit these fields live.
// Non-volatile fields would require a plugin reload and are hidden from the form.
export const Config = z.object({
  checkEvery: z.number().min(1).max(100).step(1).default(DEFAULTS.checkEvery).volatile(),
  maxChecksPerHour: z.number().min(1).max(120).step(1).default(DEFAULTS.maxChecksPerHour).volatile(),
  maxChars: z.number().min(1000).max(100000).step(100).default(DEFAULTS.maxChars).volatile(),
  maxTokens: z.number().min(128).max(16384).step(64).default(DEFAULTS.maxTokens).volatile(),
  requestTimeoutMs: z.number().min(1000).max(600000).step(1000).default(DEFAULTS.requestTimeoutMs).volatile(),
  sensitivity: z.string().max(16).default(DEFAULTS.sensitivity).volatile(),
  provider: z.string().max(200).default(DEFAULTS.provider).volatile(),
  model: z.string().max(200).default(DEFAULTS.model).volatile(),
  debug: z.boolean().default(DEFAULTS.debug).volatile(),
});

const MAX_BODY_BYTES = 16 * 1024;
const USER_CHARS = 1600;
const ASSISTANT_CHARS = 2000;
const TOOL_ARGS_CHARS = 400;
const TOOL_RESULT_CHARS = 800;
const MIN_TURN_CHARS = 40; // a completed turn with no tool action and less assistant text is not worth a check

export const inject = ['llm', 'connection'];

export function normalizeLine(line) {
  return String(line).toLowerCase().replace(/\s+/g, ' ').trim().replace(/[\s.!?。！？,，;；:：]+$/u, '');
}

function clip(value, max) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
}

// Pure: text of a message's text blocks joined.
export function messageText(message) {
  const content = message?.content;
  if (!Array.isArray(content)) return '';
  return content.filter((b) => b && b.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('\n').trim();
}

// Pure: which language the user is currently writing in. Latin-only falls back to English.
export function detectLanguage(text) {
  const value = String(text ?? '');
  if (/[\u3040-\u30ff\uac00-\ud7af]/.test(value)) return 'other';
  if (/[\u4e00-\u9fff]/.test(value)) return 'zh';
  if (/[A-Za-z]/.test(value)) return 'en';
  return '';
}

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const UNSAFE_CONTROLS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u;
const PATH_CHAR = /[A-Za-z0-9_.\/\\~@+#%-]/;
const NOTE_KINDS = new Set(['defect', 'requirement_violation', 'consequence', 'tradeoff']);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function readRequestBody(request, maxBytes) {
  const stream = request.body;
  if (stream && typeof stream.getReader === 'function') {
    const reader = stream.getReader();
    const chunks = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
        total += chunk.byteLength;
        if (total > maxBytes) {
          try { await reader.cancel(); } catch { /* already closed */ }
          return null;
        }
        chunks.push(chunk);
      }
    } finally {
      try { reader.releaseLock(); } catch { /* lock already released */ }
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.byteLength; }
    return out;
  }
  if (typeof request.arrayBuffer === 'function') {
    const buffer = new Uint8Array(await request.arrayBuffer());
    return buffer.byteLength > maxBytes ? null : buffer;
  }
  return null;
}

function isFilesystemPath(value) {
  if (/^[A-Za-z]:[\\/]/.test(value)) return true;
  return !/^[A-Za-z][A-Za-z0-9+.-]*:/.test(value);
}

function hasGroundedPath(excerpt, path) {
  for (let from = 0; from <= excerpt.length;) {
    const at = excerpt.indexOf(path, from);
    if (at < 0) return false;
    const before = at > 0 ? excerpt[at - 1] : '';
    const end = at + path.length;
    const after = excerpt[end] ?? '';
    // `path#L42` is an explicit line reference, not part of the path token.
    const right = after === '' || !PATH_CHAR.test(after) || /^#L\d+/.test(excerpt.slice(end));
    let left = before === '' || !PATH_CHAR.test(before);
    if (left && /\s/.test(before)) {
      // "docs/a.js" is a suffix, not the path, in "/tmp/my docs/a.js".
      let i = at - 2;
      while (i >= 0 && !/\s/.test(excerpt[i])) i -= 1;
      const previousToken = excerpt.slice(i + 1, at - 1);
      if (/[\/\\]/.test(previousToken) || /^[A-Za-z]:/.test(previousToken)) left = false;
    }
    if (left && right) return true;
    from = at + 1;
  }
  return false;
}

function hasGroundedLine(excerpt, path, line) {
  for (const marker of [`${path}:${line}`, `${path}#L${line}`]) {
    for (let from = 0; from <= excerpt.length;) {
      const at = excerpt.indexOf(marker, from);
      if (at < 0) break;
      const before = at > 0 ? excerpt[at - 1] : '';
      const after = excerpt[at + marker.length] ?? '';
      let left = before === '' || !PATH_CHAR.test(before);
      if (left && /\s/.test(before)) {
        let i = at - 2;
        while (i >= 0 && !/\s/.test(excerpt[i])) i -= 1;
        const previousToken = excerpt.slice(i + 1, at - 1);
        if (/[\/\\]/.test(previousToken) || /^[A-Za-z]:/.test(previousToken)) left = false;
      }
      const right = after === '' || !/^[A-Za-z0-9%_/.-]/.test(after);
      if (left && right) return true;
      from = at + 1;
    }
  }
  return false;
}

function parseRawVerdict(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return { status: 'invalid' };
  let text = raw.trim();
  const fenced = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) text = fenced[1].trim();
  let payload;
  try { payload = JSON.parse(text); } catch { return { status: 'invalid' }; }
  if (!isPlainObject(payload) || !hasOwn(payload, 'note') || !hasOwn(payload, 'importance')) return { status: 'invalid' };
  if (payload.note === null) return { status: 'silence' };
  return { status: 'notify', payload };
}

// Like parseObserverOutput, but tells a clean silence apart from a malformed reply
// so the caller can retry only real failures and report coverage honestly.
export function parseObserverResult(raw, excerpt = '') {
  const parsed = parseRawVerdict(raw);
  if (parsed.status !== 'notify') return parsed;
  const payload = parsed.payload;
  const { note, importance } = payload;
  if (typeof note !== 'string' || UNSAFE_CONTROLS.test(note) || !note.trim()) return { status: 'invalid' };
  if (importance !== 'high' && importance !== 'critical') return { status: 'invalid' };
  const source = typeof excerpt === 'string' ? excerpt : '';
  const verdict = { note: note.trim().slice(0, 600), importance };
  if (hasOwn(payload, 'action') && typeof payload.action === 'string' && !UNSAFE_CONTROLS.test(payload.action)) {
    const action = payload.action.trim();
    if (action) verdict.action = action.slice(0, 600);
  }
  if (hasOwn(payload, 'explain') && typeof payload.explain === 'string' && !UNSAFE_CONTROLS.test(payload.explain)) {
    const explain = payload.explain.trim().replace(/\s+/g, ' ');
    if (explain) verdict.explain = explain.slice(0, 1200);
  }
  if (hasOwn(payload, 'source')) {
    const item = payload.source;
    if (isPlainObject(item) && typeof item.path === 'string' && !UNSAFE_CONTROLS.test(item.path)) {
      const path = item.path.trim();
      if (path && path.length <= 400 && isFilesystemPath(path) && source && hasGroundedPath(source, path)) {
        verdict.source = { path };
        if (Number.isInteger(item.line) && item.line >= 1 && item.line <= 1000000 && hasGroundedLine(source, path, item.line)) {
          verdict.source.line = item.line;
        }
      }
    }
  }
  if (hasOwn(payload, 'kind')) {
    const kind = typeof payload.kind === 'string' ? payload.kind.trim() : '';
    verdict.kind = NOTE_KINDS.has(kind) ? kind : 'unclassified';
  }
  if (verdict.kind === 'consequence' || verdict.kind === 'tradeoff') {
    const because = typeof payload.because === 'string' && !UNSAFE_CONTROLS.test(payload.because)
      ? payload.because.trim()
      : '';
    const substantive = because.replace(/\s/g, '').length >= 4 && (because.match(/[\p{L}\p{N}]/gu) || []).length >= 4;
    const oneLineQuote = substantive && source.split('\n').some((line) => line.includes(because));
    if (because && because.length <= 240 && oneLineQuote) {
      verdict.because = because;
    } else {
      // Keep a useful warning, but never present an unverified quote as verbatim evidence.
      verdict.kind = 'unclassified';
    }
  }
  return { status: 'notify', verdict };
}

// Pure: parse the observer's JSON verdict. Core fields (note, importance) are
// strict; optional metadata that fails validation or grounding is omitted instead
// of throwing away a useful warning. Malformed JSON / silence returns null.
export function parseObserverOutput(raw, excerpt = '') {
  const result = parseObserverResult(raw, excerpt);
  return result.status === 'notify' ? result.verdict : null;
}

export function buildExcerpt(transcript) {
  return transcript.map((e) => {
    if (e.role === 'user') return `User: ${e.text}`;
    if (e.role === 'assistant') return `Assistant: ${e.text}`;
    if (e.role === 'context') return `Context (automated, not the user): ${e.text}`;
    return e.text; // tool lines are already formatted as "Tool call: ..." / "Tool result ..."
  }).join('\n\n');
}

// DSH currently emits task-tree / goal notices with source.kind 'user' and no
// dedicated marker. Recognise those fixed templates so they stay context and
// never become the user's language or authorization.
export function isAutomatedUserNotice(message) {
  const source = message?.source ?? {};
  if (source.kind !== 'user') return false;
  if (source.form === 'notice' || source.form === 'relay' || source.form === 'recall') return true;
  const text = messageText(message);
  return /^(?:Continue task tree "|User removed task tree "|Reference attachments for the goal objective\.)/.test(text);
}

export function buildSystemPrompt(language = '', hasHumanMessage = true, sensitivity = 'medium') {
  return buildObserverPrompt(language, hasHumanMessage, sensitivity);
}

export function buildUserPrompt(excerpt) {
  return String(excerpt ?? '');
}

export function apply(ctx, rawConfig = {}) {
  const int = (value, fallback, min = 1) => {
    const n = Number(value);
    return Number.isFinite(n) && n >= min ? Math.floor(n) : fallback;
  };
  // The Loader passes Volatile<T> wrappers for the fields declared in Config;
  // read through .get() on every use so form edits apply without a reload.
  const readRaw = (key) => {
    const source = rawConfig && typeof rawConfig === 'object' ? rawConfig[key] : undefined;
    const value = source && typeof source === 'object' && typeof source.get === 'function' ? source.get() : source;
    return value === undefined || value === null ? DEFAULTS[key] : value;
  };
  const readInt = (key, min) => int(readRaw(key), DEFAULTS[key], min);
  const readText = (key) => (typeof readRaw(key) === 'string' ? readRaw(key).trim() : '');
  const readSensitivity = () => normalizeSensitivity(readRaw('sensitivity'));
  const readDebug = () => readRaw('debug') === true;
  const sessions = new Map();
  // Exact notes the user explicitly marked as known. Shared within this run so
  // another session does not repeat a topic the user already understood.
  const knownTopics = new Set();
  const rememberKnown = (key) => {
    if (!key) return;
    knownTopics.delete(key);
    knownTopics.add(key);
    if (knownTopics.size > 200) knownTopics.delete(knownTopics.values().next().value);
  };
  const controllers = new Set();
  let disposed = false;
  const debugLog = (line) => {
    if (!readDebug()) return;
    try { appendFileSync(new URL('./debug.log', import.meta.url), `${new Date().toISOString()} ${line}\n`); } catch { /* diagnostics must never disturb the plugin */ }
  };
  debugLog(`apply checkEvery=${readInt('checkEvery', 1)} maxChars=${readInt('maxChars', 1000)} maxTokens=${readInt('maxTokens', 128)} sensitivity=${readSensitivity()} provider=${readText('provider') || '(session)'} model=${readText('model') || '(session)'}`);

  const get = (id) => {
    let s = sessions.get(id);
    if (!s) {
      s = {
        view: null, busy: false, model: null, lang: '', hasHuman: false,
        transcript: [], size: 0, turn: null, lastEndedTurn: null, lastCheckTurn: null,
        checkTimes: [],
        offered: new Set(), callNames: new Map(),
        controllers: new Set(),
        stats: { checks: 0, notes: 0, silent: 0, duplicates: 0, invalid: 0, errors: 0, retries: 0, budgetSkipped: 0 },
        turnStats: { turn: null, assistantChars: 0, toolActions: 0 },
      };
      sessions.set(id, s);
    }
    return s;
  };

  const ensureTurn = (s, turn) => {
    if (turn !== undefined && turn !== null && s.turnStats.turn !== turn) {
      s.turnStats = { turn, assistantChars: 0, toolActions: 0 };
    }
    if (turn !== undefined && turn !== null) s.turn = turn;
    return s.turnStats;
  };

  const push = (s, role, text) => {
    const maxChars = readInt('maxChars', 1000);
    const limit = role === 'user' ? Math.min(USER_CHARS, maxChars)
      : role === 'assistant' ? Math.min(ASSISTANT_CHARS, maxChars)
        : Math.min(TOOL_ARGS_CHARS + TOOL_RESULT_CHARS + 100, maxChars);
    const clean = clip(text, limit);
    if (!clean) return;
    s.transcript.push({ role, text: clean });
    s.size += role.length + clean.length + 4;
    while (s.size > maxChars && s.transcript.length > 1) {
      const old = s.transcript.shift();
      s.size -= old.role.length + old.text.length + 4;
    }
  };

  const formatArgs = (args) => {
    if (typeof args === 'string') return clip(args, TOOL_ARGS_CHARS);
    if (args === undefined || args === null) return '';
    try { return clip(JSON.stringify(args), TOOL_ARGS_CHARS); } catch { return ''; }
  };

  const toolTextOfContent = (content) => {
    if (typeof content === 'string') return content.trim();
    if (!Array.isArray(content)) return '';
    return content.map((b) => {
      if (typeof b === 'string') return b;
      if (b && typeof b.text === 'string') return b.text;
      if (b && typeof b.content === 'string') return b.content;
      return '';
    }).filter(Boolean).join('\n').trim();
  };

  const toolText = (msg) => messageText(msg) || toolTextOfContent(msg?.content);

  const resultCallId = (data) => String(
    data?.message?.toolCallId ?? data?.message?.source?.callId ?? data?.callId ?? data?.subCallId ?? '',
  );

  const recordToolCall = (s, turn, name, args, id, nested = false) => {
    const stats = ensureTurn(s, turn);
    const label = clip(name || 'tool', 80) || 'tool';
    push(s, 'tool', `Tool call${nested ? ' (nested)' : ''}: ${label}(${formatArgs(args)})`);
    stats.toolActions += 1;
    if (id) s.callNames.set(String(id), label);
  };

  const recordToolResult = (s, data, nested = false) => {
    const msg = isPlainObject(data?.message) ? data.message : {};
    const content = data?.content !== undefined ? data.content : msg?.content;
    const error = data?.error ?? msg?.error;
    const isError = data?.isError === true || msg?.isError === true || (error !== undefined && error !== null && error !== false);
    const key = resultCallId(data);
    const name = data?.name || msg?.name || s.callNames.get(key) || '';
    const label = clip(name, 80);
    const body = clip(toolTextOfContent(content), TOOL_RESULT_CHARS);
    const err = error && typeof error === 'object'
      ? clip(error.message || error.reason || error.code || error.name || '', 200)
      : error ? clip(error, 200) : '';
    const line = `Tool result${nested ? ' (nested)' : ''}${label ? ` (${label})` : ''}${isError ? ' [error]' : ''}: ${body || err || (isError ? 'failed' : '(empty)')}`;
    push(s, 'tool', line);
  };

  // An override is a provider+model pair. A partial pair (for example after an
  // older hand-edited config) falls back to the session pair, never a mix of both.
  const resolveModel = (s) => {
    const provider = readText('provider');
    const model = readText('model');
    return provider && model ? { provider, model } : s.model;
  };

  async function runCheck(sessionId, s, turn) {
    const activeModel = resolveModel(s);
    const provider = activeModel?.provider;
    const model = activeModel?.model;
    const maxTokens = readInt('maxTokens', 128);
    const requestTimeoutMs = readInt('requestTimeoutMs', 1000);
    const sensitivity = readSensitivity();
    const excerpt = buildExcerpt(s.transcript);
    const lang = s.lang || detectLanguage(excerpt) || 'en';
    if (!provider || !model || !excerpt) { s.busy = false; return; }
    debugLog(`check start session=${sessionId} provider=${provider} model=${model} lang=${lang} sensitivity=${sensitivity} excerptLen=${excerpt.length} turn=${turn}`);
    try {
      const maxAttempts = 2; // at most one bounded retry for a failed or malformed observer reply
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        if (disposed || sessions.get(sessionId) !== s) return;
        const controller = new AbortController();
        controllers.add(controller);
        s.controllers.add(controller);
        const timer = setTimeout(() => controller.abort(), requestTimeoutMs);
        let deltas = '';
        let blocks = '';
        let usage = null;
        let finishKind = '';
        let retry = false;
        let outcome = 'error';
        let finished = false;
        try {
          const options = {
            provider,
            model,
            system: buildSystemPrompt(lang, s.hasHuman, sensitivity),
            messages: [{
              role: 'user',
              content: [{ type: 'text', text: buildUserPrompt(excerpt) }],
            }],
            maxTokens,
            temperature: 0,
            purpose: 'dsh-worth-knowing',
            signal: controller.signal,
          };
          for await (const chunk of ctx.llm.stream(options)) {
            if (disposed || sessions.get(sessionId) !== s) { controller.abort(); return; }
            if (!chunk || typeof chunk !== 'object') continue;
            if (chunk.type === 'text-delta') deltas += chunk.text ?? '';
            else if (chunk.type === 'block-end' && chunk.block?.type === 'text') blocks += chunk.block.text ?? '';
            else if (chunk.type === 'usage') usage = chunk.usage ?? usage;
            else if (chunk.type === 'finish') {
              finishKind = chunk.reason?.kind ?? '';
              if (finishKind === 'error' || finishKind === 'aborted') {
                break;
              }
            }
          }
          if (disposed || sessions.get(sessionId) !== s) return;
          if (finishKind === 'error' || finishKind === 'aborted') {
            s.stats.errors += 1;
            debugLog(`check outcome=error finish=${finishKind} attempt=${attempt}`);
            retry = true;
            outcome = 'error';
          } else {
            const raw = deltas || blocks;
            debugLog(`check finish kind=${finishKind} outputChars=${raw.length} usage=${JSON.stringify(usage)} attempt=${attempt}`);
            const parsed = parseObserverResult(raw, excerpt);
            if (parsed.status === 'silence') {
              s.stats.silent += 1;
              outcome = 'no_note';
              finished = true;
            } else if (parsed.status === 'invalid') {
              s.stats.invalid += 1;
              debugLog(`check outcome=invalid_output attempt=${attempt} chars=${raw.length}`);
              retry = true;
              outcome = 'invalid';
            } else {
              const proposal = parsed.verdict;
              const key = normalizeLine(proposal.note);
              if (!key || s.offered.has(key) || knownTopics.has(key)) {
                s.stats.duplicates += 1;
                outcome = 'duplicate';
                finished = true;
              } else if (!s.view) {
                s.offered.add(key);
                s.view = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, ...proposal, lang, turn, createdAt: Date.now() };
                s.stats.notes += 1;
                outcome = 'note';
                finished = true;
                debugLog(`check view set id=${s.view.id} kind=${proposal.kind ?? '-'} importance=${proposal.importance} attempt=${attempt}`);
              } else {
                finished = true;
              }
            }
          }
        } catch (error) {
          if (disposed || sessions.get(sessionId) !== s) return;
          // A failed observer call is silent for the conversation; status stays observable.
          s.stats.errors += 1;
          debugLog(`check error attempt=${attempt} ${error?.stack || error}`);
          retry = true;
          outcome = 'error';
        } finally {
          clearTimeout(timer);
          controllers.delete(controller);
          s.controllers.delete(controller);
        }
        if (finished) {
          debugLog(`check outcome=${outcome} attempts=${attempt}`);
          return;
        }
        if (retry && attempt < maxAttempts) {
          s.stats.retries += 1;
          debugLog(`check retry attempt=${attempt + 1} reason=${outcome}`);
          continue;
        }
        debugLog(`check outcome=${outcome} attempts=${attempt}`);
        return;
      }
    } finally {
      s.busy = false;
    }
  }

  const isRootSession = (session) => {
    const origin = session?.header?.origin;
    return !origin || origin === 'root' || origin === 'rewind';
  };

  const maybeCheck = (id, s, turn) => {
    if (disposed || s.busy || s.view) return;
    const activeModel = resolveModel(s);
    const provider = activeModel?.provider;
    const model = activeModel?.model;
    const checkEvery = readInt('checkEvery', 1);
    if (!provider || !model) return;
    if (s.lastCheckTurn !== null && turn - s.lastCheckTurn < checkEvery) return;
    const maxChecksPerHour = readInt('maxChecksPerHour', 1);
    const now = Date.now();
    while (s.checkTimes.length > 0 && now - s.checkTimes[0] >= 3600000) s.checkTimes.shift();
    if (s.checkTimes.length >= maxChecksPerHour) {
      s.stats.budgetSkipped += 1;
      debugLog(`check skipped reason=hour_budget turn=${turn} budget=${maxChecksPerHour}`);
      return;
    }
    s.lastCheckTurn = turn;
    s.checkTimes.push(now);
    s.stats.checks += 1;
    s.busy = true;
    debugLog(`check schedule turn=${turn} provider=${provider} model=${model}`);
    runCheck(id, s, turn).catch((error) => {
      s.busy = false;
      debugLog(`check rejected ${error?.stack || error}`);
    });
  };

  // Observer bookkeeping must never be able to break the main conversation:
  // every handler below swallows (and, with debug on, logs) its own errors.
  ctx.on('session/event', (session, event) => {
    try {
      if (disposed || !session || !event || !isRootSession(session)) return;
      const id = session.id;
      const data = event.data ?? {};
      if (event.type === 'user/message') {
        const msg = data.message ?? data;
        const sourceKind = msg?.source?.kind ?? data.source?.kind;
        if (sourceKind === 'user') {
          const s = get(id);
          const text = messageText(msg);
          if (isAutomatedUserNotice(msg)) {
            push(s, 'context', text);
            return;
          }
          push(s, 'user', text);
          if (text) {
            s.hasHuman = true;
            const lang = detectLanguage(text);
            if (lang) s.lang = lang;
          }
        }
        return;
      }
      if (event.type === 'assistant/message') {
        const text = messageText(data.message);
        if (!text) return;
        const s = get(id);
        push(s, 'assistant', text);
        const stats = ensureTurn(s, data.turn);
        stats.assistantChars += text.length;
        return;
      }
      if (event.type === 'tool/call') {
        const s = get(id);
        recordToolCall(s, data.turn, data.name, data.arguments, data.callId);
        return;
      }
      if (event.type === 'tool/result') {
        const s = get(id);
        recordToolResult(s, data);
        const key = resultCallId(data);
        if (key) s.callNames.delete(key);
        return;
      }
      if (event.type === 'tool/ptc-dispatch-start') {
        const s = get(id);
        recordToolCall(s, data.turn, data.name, data.arguments, data.subCallId ?? data.callId, true);
        return;
      }
      if (event.type === 'tool/ptc-dispatch') {
        const s = get(id);
        const key = String(data.subCallId ?? data.callId ?? '');
        if (data.name && data.arguments !== undefined && (!key || !s.callNames.has(key))) {
          recordToolCall(s, data.turn, data.name, data.arguments, key, true);
        }
        if (Array.isArray(data.content) || typeof data.content === 'string' || typeof data.isError === 'boolean' || data.message || data.error) {
          recordToolResult(s, data, true);
        }
        if (key) s.callNames.delete(key);
        return;
      }
      if (event.type === 'turn/end') {
        const s = get(id);
        const turn = data.turn ?? s.turn;
        if (turn === null || turn === undefined || turn === s.lastEndedTurn) return;
        s.lastEndedTurn = turn;
        if (data.reason?.kind !== 'completed') return;
        const stats = s.turnStats.turn === turn ? s.turnStats : null;
        if (!stats) return;
        if (stats.toolActions === 0 && stats.assistantChars < MIN_TURN_CHARS) return;
        maybeCheck(id, s, turn);
      }
    } catch (error) {
      debugLog(`event handler error ${error?.stack || error}`);
    }
  });

  // Main-loop requests carry sessionId; our own observer call carries purpose and no sessionId.
  ctx.on('llm/stream', (options, next) => {
    try {
      if (options?.sessionId && options.provider && options.model && !options.task && !options.purpose) {
        const s = get(options.sessionId);
        s.model = { provider: options.provider, model: options.model };
      }
    } catch (error) {
      debugLog(`llm/stream handler error ${error?.stack || error}`);
    }
    return next();
  });

  ctx.on('session/disposed', (session) => {
    const id = session?.id;
    if (!id) return;
    const s = sessions.get(id);
    if (s) {
      for (const controller of s.controllers) controller.abort();
      s.controllers.clear();
      sessions.delete(id);
    }
  });

  ctx.effect(() => () => {
    disposed = true;
    for (const c of controllers) c.abort();
    controllers.clear();
  });

  const noStore = { 'cache-control': 'no-store' };
  const reply = (payload, status = 200) => Response.json(payload, { status, headers: noStore });

  ctx.effect(() => ctx.connection.fetch.register({
    path: '/api/dsh-worth-knowing',
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      const type = request.headers.get('content-type') || '';
      const mime = type.split(';', 1)[0].trim().toLowerCase();
      if (request.method !== 'POST' || mime !== 'application/json') return reply({ error: 'unsupported_media_type' }, 415);
      const length = Number(request.headers.get('content-length') || 0);
      if (Number.isFinite(length) && length > MAX_BODY_BYTES) return reply({ error: 'payload_too_large' }, 413);
      let bytes;
      try { bytes = await readRequestBody(request, MAX_BODY_BYTES); } catch { return reply({ error: 'bad_request' }, 400); }
      if (bytes === null) return reply({ error: 'payload_too_large' }, 413);
      let body;
      try { body = JSON.parse(new TextDecoder().decode(bytes)); } catch { return reply({ error: 'bad_json' }, 400); }
      if (!isPlainObject(body)) return reply({ error: 'bad_request' }, 400);
      const sessionId = typeof body.sessionId === 'string' && body.sessionId.length > 0 && body.sessionId.length <= 200 ? body.sessionId : null;
      if (!sessionId) return reply({ error: 'bad_request' }, 400);
      if (body.action !== undefined && body.action !== 'ack' && body.action !== 'dismiss' && body.action !== 'status') {
        return reply({ error: 'unknown_action' }, 400);
      }
      if ((body.action === 'ack' || body.action === 'dismiss') && (typeof body.viewId !== 'string' || body.viewId.length === 0)) {
        return reply({ error: 'bad_request' }, 400);
      }
      const s = sessions.get(sessionId);
      if (!s) return reply({ view: null });
      if (body.action === 'ack' || body.action === 'dismiss') {
        if (!s.view) return reply({ view: null });
        if (s.view.id !== body.viewId) return reply({ error: 'view_changed', view: s.view }, 409);
        if (body.action === 'ack') rememberKnown(normalizeLine(s.view.note));
        s.view = null;
        return reply({ view: null });
      }
      if (body.action === 'status') return reply({ view: s.view ?? null, stats: { ...s.stats } });
      return reply({ view: s.view ?? null });
    },
  }));

}
