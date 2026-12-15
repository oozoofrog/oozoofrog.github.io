#!/usr/bin/env node
// Layer 1 voice linter for Korean blog prose. Standard: voice-style/voice-pairs.md
// Usage: node scripts/lint-voice.mjs [files-or-dir...] [--strict] [--json] [--profile blog|book|sns|shorts|ja]
// Default target: src/content/blog. Exit 0 when errors === 0 (with --strict: errors + warnings === 0), else 1.
// Pure Node ESM; no npm dependencies.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_TARGET = join(ROOT, 'src/content/blog');
export const PROFILES = ['blog', 'book', 'sns', 'shorts', 'ja'];

const HANGUL = /[가-힣]/;
const CODE_MARK = 'ⓒ'; // placeholder for inline code (not Hangul, not punctuation)
const QUOTE_MARK = 'ｑ'; // placeholder for masked quotations

// ---------- masking helpers (keep length and newlines so offsets map to source lines) ----------
const blank = (s) => s.replace(/[^\n]/g, ' ');
const blankRange = (text, start, end) => text.slice(0, start) + blank(text.slice(start, end)) + text.slice(end);
const replaceKeep = (text, re, fn = blank) => text.replace(re, (m, ...rest) => fn(m, ...rest));

function stripFrontmatter(text) {
  const m = /^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?=\r?\n|$)/.exec(text);
  return m ? blank(m[0]) + text.slice(m[0].length) : text;
}

function stripFences(text) {
  const lines = text.split('\n');
  let fence = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (fence) {
      const close = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line);
      if (close && close[1][0] === fence[0] && close[1].length >= fence.length) fence = null;
      lines[i] = blank(line);
      continue;
    }
    const open = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    if (open) { fence = open[1]; lines[i] = blank(line); }
  }
  return lines.join('\n');
}

// <!-- voice-ignore --> masks its line; <!-- voice-ignore-start --> ... <!-- voice-ignore-end --> masks a block.
function stripIgnored(text) {
  text = replaceKeep(text, /<!--\s*voice-ignore-start\s*-->[\s\S]*?(?:<!--\s*voice-ignore-end\s*-->|$)/g);
  return text.split('\n').map((l) => (/<!--\s*voice-ignore\s*-->/.test(l) ? blank(l) : l)).join('\n');
}

const stripBlocks = (text, tags) =>
  tags.reduce((t, tag) => replaceKeep(t, new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?</${tag}\\s*>`, 'gi')), text);

/** Returns prose-only text with the same length and line layout as the input. */
export function extractProse(source) {
  let t = source.replace(/\r\n?/g, '\n');
  t = stripFrontmatter(t);
  t = stripFences(t);
  t = stripIgnored(t);
  t = replaceKeep(t, /<!--[\s\S]*?(?:-->|$)/g); // HTML comments
  t = replaceKeep(t, /\$\$[\s\S]*?\$\$/g); // display math
  t = replaceKeep(t, /(`+)(?!`)[\s\S]*?[^`]\1(?!`)|``/g, (m) => CODE_MARK + blank(m.slice(1))); // inline code
  t = stripBlocks(t, ['svg', 'figure', 'script', 'style', 'pre', 'code', 'math', 'table']);
  t = replaceKeep(t, /<\/?[A-Za-z][^>]*>/g); // remaining tags; keep inner text
  t = t.split('\n').map((l) => (/^\s*>/.test(l) ? blank(l) : l)).join('\n'); // blockquotes
  t = t.split('\n').map((l) => (/^\s{0,3}\[[^\]]+\]:\s*\S+/.test(l) ? blank(l) : l)).join('\n'); // link refs
  t = replaceKeep(t, /!\[[^\]\n]*\]\([^)\n]*\)/g); // images
  t = replaceKeep(t, /(\[[^\]\n]*\])(\([^)\n]*\))/g, (m, label, url) => label.replace(/[[\]]/g, ' ') + blank(url)); // links
  t = replaceKeep(t, /\b(?:https?|ftp):\/\/[^\s)>\]]+|\bwww\.[^\s)>\]]+/g); // bare URLs
  return t;
}

/** Masks double/typographic quotations and 「」『』 inside a line with QUOTE_MARK. */
export function maskQuotes(text) {
  const mask = (m) => QUOTE_MARK + blank(m.slice(1));
  text = replaceKeep(text, /"[^"\n]*"/g, mask);
  text = replaceKeep(text, /“[^”\n]*”/g, mask);
  text = replaceKeep(text, /‘[^’\n]*’/g, mask);
  text = replaceKeep(text, /「[^」\n]*」|『[^』\n]*』/g, mask);
  return text;
}

// Table rows are exempt from VOICE-REGISTER (cells are fragments, not sentences).
const isTableRow = (line) => /^\s*\|.*\|\s*$/.test(line) || /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);

// ---------- sentence segmentation ----------
function lineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  return starts;
}
function lineOf(starts, offset) {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= offset) lo = mid; else hi = mid - 1; }
  return lo + 1;
}

/** Splits prose into sentences: blank lines, headings, list items and table rows start new blocks. */
export function sentences(prose) {
  const out = [];
  const blockStart = /^\s*(?:#{1,6}\s|[-*+]\s|\d+[.)]\s|\|)/;
  const lines = prose.split('\n');
  let offset = 0;
  let block = null;
  const flush = () => {
    if (!block) return;
    let m;
    const text = block.text;
    let last = 0;
    // Split on sentence terminators followed by whitespace/closing marks.
    const parts = [];
    const term = /[.!?。]+(?=[\s)\]"'”’*_~]*(?:\s|$))/g;
    while ((m = term.exec(text))) {
      const end = m.index + m[0].length;
      parts.push([last, end]);
      last = end;
    }
    if (last < text.length) parts.push([last, text.length]);
    for (const [s, e] of parts) {
      const raw = text.slice(s, e);
      const lead = raw.length - raw.trimStart().length;
      const trimmed = raw.trim();
      if (trimmed) out.push({ text: trimmed, offset: block.offset + s + lead });
    }
    block = null;
  };
  for (const line of lines) {
    if (!line.trim()) flush();
    else {
      if (blockStart.test(line)) flush();
      if (!block) block = { text: line, offset };
      else block.text += '\n' + line;
      if (/^\s*\|/.test(line) || /^\s*#{1,6}\s/.test(line)) flush();
    }
    offset += line.length + 1;
  }
  flush();
  return out;
}

// ---------- rules ----------
const jong = (ch) => {
  const c = ch.charCodeAt(0) - 0xac00;
  return c >= 0 && c < 11172 ? c % 28 : -1;
};
const JONG_B = 17; // ㅂ final: 합/습/입/됩/옵/봅/갑/줍/냅 ...

// Nouns that end in 다/요 and can close a fragment without being a verb ending.
const DA_NOUNS = ['바다', '람다', '판다', '캐나다', '우간다', '아젠다', '어젠다', '베란다', '프로파간다', '소다'];
const YO_NOUNS = ['필요', '불필요', '중요', '개요', '수요', '주요', '강요', '소요', '요요'];

function lastWord(text, end) {
  let s = end;
  while (s > 0 && HANGUL.test(text[s - 1])) s--;
  return text.slice(s, end);
}

/**
 * Classifies a sentence ending. Returns null (ok) or 'handa' | 'haeyo'.
 * Terminators: . 。 ? ! ？ ！ (so ~까요? / ~죠? / ~다! / ~요! are caught too).
 * Questions only: plain-form ~까? / ~는가? / ~하나? are 한다체; ~ㅂ니까? / ~습니까? pass.
 */
export function registerOf(sentence) {
  const m = /([가-힣])([.。?!？！]+)[)\]"'”’*_~\s]*$/.exec(sentence);
  if (!m) return null;
  const end = m.index; // index of final Hangul syllable
  const ch = m[1];
  const question = /[?？]/.test(m[2]);
  const word = lastWord(sentence, end + 1);
  const prev = sentence[end - 1];
  const prev2 = sentence[end - 2];
  const hapnida = (prev === '니' || prev === '시') && prev2 && jong(prev2) === JONG_B; // ~ㅂ니다 / ~습니다 / ~ㅂ시다 / ~ㅂ니까
  if (question) {
    if (ch === '까') return hapnida ? null : 'handa'; // ~습니까? ok; ~할까? / ~했을까? plain
    if (ch === '가' && /(?:는|인|은|던)가$/.test(word)) return 'handa'; // ~하는가? / ~인가?
    if (ch === '나' && /[하있없되았었했겠]나$/.test(word)) return 'handa'; // ~하나? / ~있나?
  }
  if (ch === '다') {
    if (hapnida) return null;
    if (word === '다') return null; // standalone adverb 다 "all" (둘 다!)
    if (DA_NOUNS.some((n) => word === n || word.endsWith(n))) return null;
    return 'handa';
  }
  if (ch === '요' || ch === '죠') {
    if (ch === '요' && YO_NOUNS.includes(word)) return null;
    return 'haeyo';
  }
  return null;
}

const LIVES_SUBJECT = '코드|소스|데이터|메모리|버퍼|파일|모듈|타입|변수|객체|오브젝트|인스턴스|값|포인터|문자열|리소스|구조체|메서드|프로퍼티|설정|상태|로직|함수|클래스|패키지|프로세스|스레드|구현|에셋|이미지';
const LIVES_LOCATION = '메모리|힙|스택|버퍼|파일|모듈|폴더|디렉터리|디렉토리|레지스터|캐시|디스크|저장소|리포지토리|레포|패키지|타깃|타겟|번들|프로세스|스레드|클래스|네임스페이스|스코프|객체|구조체|타입|변수|배열|컨테이너|데이터베이스|램|섹션|세그먼트|프레임워크|라이브러리|서버|클라우드|DB|RAM|' + CODE_MARK;
const LIVES_VERB = '(?:산다|삽니다|살고|살아|사는|살며|살죠|살지|살게|살았)';
const HUMAN_PLACE = /(?:집|동네|도시|시골|마을|아파트|나라|세상|시대|서울|부산|한국|미국|일본|도쿄|해외|지방|곳)$/;
const PRICE = /(?:\d|원|달러|엔|불|유로|가격|값싸게|헐값)$/;

function livesIn(sentence) {
  const re = new RegExp(`([^\\s,.]+?)\\s*에\\s*${LIVES_VERB}`, 'g');
  let m;
  while ((m = re.exec(sentence))) {
    const loc = m[1];
    if (HUMAN_PLACE.test(loc) || PRICE.test(loc)) continue;
    const before = sentence.slice(0, m.index);
    const locIsCode = new RegExp(`(?:${LIVES_LOCATION})$`).test(loc) || loc.includes(CODE_MARK) || /[A-Za-z]/.test(loc);
    const subjIsCode = new RegExp(`(?:${LIVES_SUBJECT})(?:[은는이가도]|들[은는이가])(?=\\s|$)`).test(before);
    if (locIsCode || subjIsCode) return m;
  }
  return null;
}

const ALONG_WITH = /(?:와|과)\s+함께\s+(?:남깁니다|기록합니다|정리합니다|공유합니다|살펴봅니다|제공합니다)/;
const PARALLEL = /[가-힣]+에는\s+[^,.!?。]*?[가-힣]고\s*,\s*[^,.!?。]*?[가-힣]+(?<!에)[은는](?=\s)/; // second topic is X는/은, not another X에는
const ESSAY_TIME = /(?:년|개월|달|주)\s+가까이\s+지난\s+지금/;
const CLICHE = /함께\s*살펴보겠습니다|우연이\s*아닙니다|토대를\s*닦|질문을\s*던졌|본래\s*뜻을\s*되찾|답글이\s*쏟아졌|가장\s*먼저\s*내려놓은\s*건/;
const REDUNDANT_APPROX = /약\s*\d[\d,]*\s*여\s*개|\d[\d,]*\s*여\s*개\s*남짓/;
const CALQUE = /심리스|확장\s*메모리\s*상한|코드\s*조각/;
// Figurative "leaning on" for technical subjects (에 기댄 코드). Physical posture nouns are exempt; 기대하다 "expect" never matches.
const LEAN = /([^\s,.]+?)에\s+(?:기댄|기대어|기대는|기대고|기댔)(?![가-힣])/g;
const LEAN_PHYSICAL = /(?:책상|벽|의자|소파|침대|난간|창문|창틀|문|기둥|나무|등받이|쿠션|어깨|팔걸이|탁자|테이블|바위|담|울타리|지팡이|손|몸)$/;
// Habitual AI figurative/emotional phrasing on technical prose.
const FIGURATIVE = /녹여\s*내|녹여낸|녹아\s*들|발목을\s*잡|어깨를\s*나란히|숨결|민낯|의\s+함정|함정(?:이|은|을|에|으로|까지|도)|함정\s*\d+|(?:구조|코드|설계|아키텍처|시스템|클래스|함수|모듈|구현|API|프레임워크|라이브러리|ⓒ)[^.!?\n]{0,24}품고\s*있(?:습니다|는)/;
function leansOn(sentence) {
  LEAN.lastIndex = 0;
  let m;
  while ((m = LEAN.exec(sentence))) if (!LEAN_PHYSICAL.test(m[1])) return m;
  return null;
}
// Dramatic-trailer calque ("The day I ..."): `<verb clause> 날, <object>까지 ...`. A clause ending in an adnominal
// (ㄴ/ㄹ final: 뺀/한/하는/하던/할 ...) + 날 + comma is only flagged when a non-time 까지 follows in the same sentence.
// Exempt: determiner-only heads (같은 날,), a bare clause with no argument before it (추운 날,), 그날/이날/어느 날/다음 날
// (no adnominal verb), time or range 까지 (밤 12시까지, 끝까지, A에서 B까지).
const DAY_CLAUSE = /([가-힣]+)[ \t]+날[ \t]*,[ \t]*/g;
const DAY_DETERMINER = /^(?:같은|다른|그런|이런|저런|어떤|모든|온갖|이른|늦은)$/;
const TIME_UNTIL = /(?:\d[\d.,]*\s*(?:시|시간|분|초|일|월|년|주|개월|분기)|끝|마지막|여기|거기|저기|지금|그때|이때|오늘|어제|내일|모레|아침|저녁|밤|새벽|낮|오전|오후|주말|월말|연말|언제|어디|여태|아직|이제|현재|최근|당일)$/;
const RANGE_FROM = /(?:에서|부터|로부터)\s/;
function temporalDayClause(sentence) {
  DAY_CLAUSE.lastIndex = 0;
  let m;
  while ((m = DAY_CLAUSE.exec(sentence))) {
    const head = m[1];
    if (![4, 8].includes(jong(head[head.length - 1])) || DAY_DETERMINER.test(head)) continue;
    const prev = sentence.slice(0, m.index).replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trimEnd();
    const argument = prev.slice(prev.lastIndexOf(',') + 1).trim();
    if (!argument) continue; // 추운 날, 쉬는 날, — the clause is a bare adjective/verb, not a described event
    const start = m.index + m[0].length;
    const rest = sentence.slice(start);
    const until = /까지/g;
    let u;
    while ((u = until.exec(rest))) {
      const chunk = rest.slice(0, u.index).split(',').pop();
      if (TIME_UNTIL.test(chunk.trimEnd()) || RANGE_FROM.test(chunk)) continue;
      return { index: m.index, text: sentence.slice(m.index, start + u.index + u[0].length) };
    }
  }
  return null;
}
const TOPIC_COMMA = /(?:^|\s)(?:저|나|우리|이것|그것|이건|그건|결론|문제|핵심|요점)[은는],\s/;

/**
 * Rule table. level is the default; profiles may override. koOnly rules are skipped by profile 'ja'.
 */
export const RULES = [
  { id: 'VOICE-REGISTER', level: 'error', koOnly: true },
  { id: 'VOICE-LIVES-IN', level: 'error', koOnly: true },
  { id: 'VOICE-CLICHE', level: 'error', koOnly: true },
  { id: 'VOICE-REDUNDANT-APPROX', level: 'error', koOnly: true },
  { id: 'VOICE-CALQUE', level: 'error', koOnly: true },
  { id: 'VOICE-METAPHOR', level: 'error', koOnly: true },
  { id: 'VOICE-FIGURATIVE', level: 'warning', koOnly: true },
  { id: 'VOICE-ALONG-WITH', level: 'warning', koOnly: true },
  { id: 'VOICE-PARALLEL-ANTITHESIS', level: 'warning', koOnly: true },
  { id: 'VOICE-ESSAY-TIME', level: 'warning', koOnly: true },
  { id: 'VOICE-TOPIC-COMMA', level: 'warning', koOnly: true },
  { id: 'VOICE-TEMPORAL-CLAUSE', level: 'warning', koOnly: true },
];

function levelFor(rule, profile) {
  if (profile === 'ja' && rule.koOnly) return null;
  // High-context figurative language is allowed in SNS hooks and Shorts scripts (titles are exempt via frontmatter).
  if ((profile === 'sns' || profile === 'shorts') && rule.id === 'VOICE-FIGURATIVE') return null;
  if (profile === 'sns' && rule.id === 'VOICE-REGISTER') return 'warning';
  // Shorts scripts use spoken register.
  if (profile === 'shorts' && rule.id === 'VOICE-REGISTER') return null;
  return rule.level;
}

/**
 * Lints Markdown/plain text. Returns [{ rule, level, line, message, excerpt }].
 * options.profile: 'blog' (default) | 'book' | 'sns' | 'shorts' | 'ja'
 */
export function lintText(source, { profile = 'blog' } = {}) {
  if (!PROFILES.includes(profile)) throw new Error(`unknown profile "${profile}" (use ${PROFILES.join('|')})`);
  const prose = maskQuotes(extractProse(source));
  if (!HANGUL.test(prose)) return [];
  const starts = lineStarts(prose);
  const proseLines = prose.split('\n');
  const issues = [];
  const levels = Object.fromEntries(RULES.map((r) => [r.id, levelFor(r, profile)]));
  const add = (rule, offset, message, excerpt) => {
    const level = levels[rule];
    if (!level) return;
    issues.push({ rule, level, line: lineOf(starts, offset), message, excerpt: excerpt.replace(/\s+/g, ' ').trim().slice(0, 120) });
  };

  for (const s of sentences(prose)) {
    if (!HANGUL.test(s.text)) continue;
    const line = proseLines[lineOf(starts, s.offset) - 1] ?? '';
    const lastLine = proseLines[lineOf(starts, s.offset + s.text.length - 1) - 1] ?? '';
    if (!isTableRow(line) && !isTableRow(lastLine)) {
      const reg = registerOf(s.text);
      if (reg === 'handa') add('VOICE-REGISTER', s.offset, '한다체 ending (~다. / ~다! / ~까?); use 합니다체 (~합니다./~습니다./~입니다./~습니까?)', s.text);
      if (reg === 'haeyo') add('VOICE-REGISTER', s.offset, '해요체 ending (~요. / ~요? / ~죠?); use 합니다체 (~합니다./~습니다./~입니다./~습니까?)', s.text);
    }
    const lv = livesIn(s.text);
    if (lv) add('VOICE-LIVES-IN', s.offset + lv.index, '"lives in" calque (…에 산다/살고 있다); use 놓입니다/들어 있습니다/저장됩니다/위치합니다', lv[0]);
    const ln = leansOn(s.text);
    if (ln) add('VOICE-METAPHOR', s.offset + ln.index, 'figurative "에 기댄/기대어" on a technical subject; use 의존한/전제한 (wrap in <!-- voice-ignore --> if intentional)', ln[0]);
    const td = temporalDayClause(s.text);
    if (td) add('VOICE-TEMPORAL-CLAUSE', s.offset + td.index, '"~한 날, ~까지 ~했습니다" trailer calque ("The day I ..."); join the actions with Korean verbs (A하고, B한 과정까지 …했습니다)', td.text);
    const checks = [
      ['VOICE-FIGURATIVE', FIGURATIVE, 'habitual figurative/emotional phrasing (녹여내다, 발목을 잡다, 숨결, 민낯, 품고 있다, 함정); use a plain engineering verb (포함한, 반영한, 제약이 된)'],
      ['VOICE-CLICHE', CLICHE, 'AI cliché phrase; say the concrete thing instead'],
      ['VOICE-REDUNDANT-APPROX', REDUNDANT_APPROX, 'redundant approximation (약 N여 개 / N여 개 남짓); use one: 약 N개 or N여 개'],
      ['VOICE-CALQUE', CALQUE, 'English calque (심리스 / 확장 메모리 상한 / 코드 조각); use plain Korean (예제 코드, 아래 코드, 발췌 코드, 코드 블록, 코드)'],
      ['VOICE-ALONG-WITH', ALONG_WITH, '"along with" calque (~와 함께 남깁니다); prefer a sequential verb (수정해서 기록하겠습니다)'],
      ['VOICE-PARALLEL-ANTITHESIS', PARALLEL, 'mechanical symmetric parallelism (X에는 A하고, Y는 B); write one plain sequence'],
      ['VOICE-ESSAY-TIME', ESSAY_TIME, 'essay/press-release time opening (N년 가까이 지난 지금); state it plainly (N년이 지났지만)'],
      ['VOICE-TOPIC-COMMA', TOPIC_COMMA, 'topic particle followed by a comma (저는, …); drop the comma'],
    ];
    for (const [rule, re, msg] of checks) {
      const m = re.exec(s.text);
      if (m) add(rule, s.offset + m.index, msg, m[0]);
    }
  }
  return issues.sort((a, b) => a.line - b.line);
}

export function lintFile(path, options) {
  return lintText(readFileSync(path, 'utf8'), options);
}

export function collectFiles(targets) {
  const out = [];
  const walk = (p) => {
    const st = statSync(p);
    if (st.isDirectory()) {
      for (const name of readdirSync(p).sort()) if (!name.startsWith('.') && name !== 'node_modules') walk(join(p, name));
    } else if (['.md', '.mdx', '.markdown', '.txt'].includes(extname(p).toLowerCase())) out.push(p);
  };
  for (const t of targets) walk(resolve(t));
  return out;
}

export function parseArgs(argv) {
  const opts = { strict: false, json: false, profile: 'blog', targets: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--strict') opts.strict = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--profile') opts.profile = argv[++i];
    else if (a.startsWith('--profile=')) opts.profile = a.slice('--profile='.length);
    else if (a === '-h' || a === '--help') opts.help = true;
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else opts.targets.push(a);
  }
  if (!PROFILES.includes(opts.profile)) throw new Error(`unknown profile "${opts.profile}" (use ${PROFILES.join('|')})`);
  if (!opts.targets.length) opts.targets.push(DEFAULT_TARGET);
  return opts;
}

export function main(argv) {
  const opts = parseArgs(argv);
  if (opts.help) {
    console.log('usage: lint-voice.mjs [files-or-dir...] [--strict] [--json] [--profile blog|book|sns|shorts|ja]');
    return 0;
  }
  const results = collectFiles(opts.targets).map((file) => ({ file, issues: lintFile(file, { profile: opts.profile }) }));
  const errors = results.reduce((n, r) => n + r.issues.filter((i) => i.level === 'error').length, 0);
  const warnings = results.reduce((n, r) => n + r.issues.filter((i) => i.level === 'warning').length, 0);
  if (opts.json) {
    console.log(JSON.stringify({ profile: opts.profile, files: results.length, errors, warnings, results }, null, 2));
  } else {
    for (const r of results) {
      const rel = relative(process.cwd(), r.file) || r.file;
      for (const i of r.issues) console.log(`${rel}:${i.line}  ${i.level === 'error' ? 'error' : 'warn '} ${i.rule}: ${i.message}\n    > ${i.excerpt}`);
    }
    console.log(`lint-voice [${opts.profile}]: ${results.length} files, ${errors} errors, ${warnings} warnings`);
  }
  return errors > 0 || (opts.strict && warnings > 0) ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    console.error(`lint-voice: ${err.message}`);
    process.exitCode = 2;
  }
}
