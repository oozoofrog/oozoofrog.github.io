// Tests for scripts/lint-voice.mjs. Run: npm run test:voice-lint
// Fixtures are inline strings; temp files are written only for CLI tests.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractProse, lintText, parseArgs, registerOf, sentences } from './lint-voice.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(ROOT, 'scripts/lint-voice.mjs');
let tmp;

before(() => { tmp = mkdtempSync(join(tmpdir(), 'lint-voice-')); });
after(() => rmSync(tmp, { recursive: true, force: true }));

const lint = (text, opts) => lintText(text, opts);
const errors = (text, opts) => lint(text, opts).filter((i) => i.level === 'error').map((i) => i.rule);
const warnings = (text, opts) => lint(text, opts).filter((i) => i.level === 'warning').map((i) => i.rule);
const has = (text, rule, opts) => lint(text, opts).some((i) => i.rule === rule);

const BEFORE = '10년 가까이 지난 지금 질문에는 답을 달고, 버그는 고친 코드와 함께 남깁니다.';
const AFTER = '10년이 지났지만 그래도 질문에 답을 찾고, 버그를 수정해서 기록하겠습니다.';

// ---------- owner pair #1 ----------
test('owner Before sentence triggers ESSAY-TIME, PARALLEL-ANTITHESIS and ALONG-WITH', () => {
  const w = warnings(BEFORE);
  for (const rule of ['VOICE-ESSAY-TIME', 'VOICE-PARALLEL-ANTITHESIS', 'VOICE-ALONG-WITH']) assert.ok(w.includes(rule), w.join());
  assert.deepEqual(errors(BEFORE), []);
});

test('owner After sentence passes with 0 errors and 0 warnings', () => {
  assert.deepEqual(lint(AFTER), []);
  assert.deepEqual(lint(AFTER, { profile: 'book' }), []);
});

// ---------- VOICE-REGISTER ----------
test('한다체 endings fail VOICE-REGISTER', () => {
  for (const s of ['메모리를 할당한다.', '테스트가 모두 통과했다.', '이것은 버그이다.', '값이 없다.', '결과가 저장된다.', '이 설정은 별개다.', '그건 같은 뜻이 아니다.'])
    assert.ok(errors(s).includes('VOICE-REGISTER'), s);
});

test('해요체 endings fail VOICE-REGISTER', () => {
  for (const s of ['문서를 살펴보세요.', '어떻게 보면 더 떨어질 수도 있어요.', '멋지게 실행이 됐군요.', '그렇게 하면 되죠.', '그런데 뷰가 10개라면 어떨까요.'])
    assert.ok(errors(s).includes('VOICE-REGISTER'), s);
});

test('every ~ㅂ니다 / ~습니다 / ~ㅂ시다 ending is valid 합니다체', () => {
  const ok = ['합니다', '했습니다', '입니다', '됩니다', '옵니다', '봅니다', '갑니다', '줍니다', '냅니다', '없습니다', '아닙니다', '하겠습니다', '그렇습니다', '시작합시다'];
  for (const v of ok) assert.equal(registerOf(`문장이 이렇게 끝${v}.`), null, v);
  assert.deepEqual(lint(ok.map((v) => `결과를 정리${v}.`).join(' ')), []);
});

test('? and ! endings in 해요체/한다체 fail VOICE-REGISTER', () => {
  for (const s of ['어디까지 갈 수 있을까요?', '그렇게 하면 되죠?', '드디어 됐어요!', '결국 다 실패했다!', '정말 그렇다?', '무슨 일로 토론을 했을까?', '무엇을 하려 하는가?', '무엇으로 공부하나?'])
    assert.ok(errors(s).includes('VOICE-REGISTER'), s);
  assert.equal(registerOf('어디까지 갈 수 있을까요?'), 'haeyo');
  assert.equal(registerOf('결국 다 실패했다!'), 'handa');
});

test('합니다체 questions/exclamations and fragment questions pass VOICE-REGISTER', () => {
  for (const s of ['어디까지 갈 수 있겠습니까?', '다른 플랫폼에서는 어떻습니까?', '어디까지 갈 수 있는지 따져 보겠습니다.', '반드시 실제로 수신 가능한 주소여야 합니다!', '시작합시다!',
    'D-U-N-S Number란?', '전체 소요 시간은?', 'PWT는 그럼 어디에?', '무료 메일 불가!', '드디어 완성!', '한글 이름과 영문 이름 둘 다!'])
    assert.deepEqual(errors(s), [], s);
});

test('합니다체 with emphasis, parentheses and ellipsis passes', () => {
  assert.deepEqual(errors('이 값은 **필수입니다.** (자세한 내용은 아래를 참고합니다.) 그래서 다시 시도했습니다...'), []);
});

test('quoted phrases are exempt from VOICE-REGISTER', () => {
  assert.deepEqual(errors('그는 "그건 버그다."라고 말했습니다.'), []);
  assert.deepEqual(errors('배너에 “결제 정보를 입력하세요.”라고 떠 있었습니다.'), []);
  assert.deepEqual(errors('「이것은 펜이다.」라는 문장을 번역했습니다.'), []);
});

test('noun-fragment bullets without a sentence-final period are exempt', () => {
  const md = ['- 메모리 관리', '- 스레드 안전성 검토', '- 바다.', '- 개요.', '- 필요.', '* 주요 변경점'].join('\n');
  assert.deepEqual(errors(md), []);
});

test('bullet with a 한다체 sentence still fails', () => {
  assert.ok(errors('- nvim을 사용하기로 했는데, 초반에 몇 십분 고생했다.').includes('VOICE-REGISTER'));
});

test('Markdown table cells are exempt from VOICE-REGISTER', () => {
  const md = ['| 항목 | 설명 |', '| --- | --- |', '| 냉각 | 필요 없다. |', '| 가격 | 예산의 약 3배다. |', '', '표를 정리했습니다.'].join('\n');
  assert.deepEqual(errors(md), []);
});

test('blockquotes, code, frontmatter, comments, HTML/SVG and comic figures are exempt', () => {
  const md = [
    '---',
    'title: 한다체 제목이다.',
    'summary: 요약한다.',
    '---',
    '> 인용문은 원문 그대로 둔다.',
    '```swift',
    '// 주석은 한다체로 남긴다.',
    'let x = 1',
    '```',
    '~~~',
    '틸드 코드도 그대로 둔다.',
    '~~~',
    '<!-- 메모: 나중에 고친다. -->',
    '<svg viewBox="0 0 10 10"><text>말풍선이다.</text></svg>',
    '<figure class="comic-panel">',
    '  <svg><text>여기 산다.</text></svg>',
    '  <figcaption>장면 설명이다.</figcaption>',
    '</figure>',
    '<!-- voice-ignore-start -->',
    '의도한 한다체 예문이다.',
    '<!-- voice-ignore-end -->',
    '의도한 해요체 예문이에요. <!-- voice-ignore -->',
    '본문은 합니다체로 씁니다.',
  ].join('\n');
  assert.deepEqual(lint(md), []);
});

test('inline code, links and URLs are stripped before checks', () => {
  const prose = extractProse('`let a = "산다."` 를 보세요 [링크 글자](https://example.com/a.b.다.) https://x.y/z.다.');
  assert.ok(!prose.includes('let a'));
  assert.ok(!prose.includes('example.com'));
  assert.ok(!prose.includes('x.y'));
  assert.ok(prose.includes('링크 글자'));
  assert.deepEqual(errors('자세한 내용은 [문서](https://example.com/요.)를 참고합니다.'), []);
});

test('non-Korean and empty files are skipped cleanly', () => {
  assert.deepEqual(lint('# Title\n\nThis post is in English. It ends here.'), []);
  assert.deepEqual(lint(''), []);
  assert.deepEqual(lint('---\ntitle: 한국어 제목이다.\n---\n\nEnglish only body.'), []);
});

test('VOICE-REGISTER reports the correct 1-based line', () => {
  const issues = lint('---\ntitle: x\n---\n\n첫 문장입니다.\n\n둘째 문장이다.');
  assert.equal(issues.length, 1);
  assert.equal(issues[0].line, 7);
});

test('wrapped paragraph lines are segmented into sentences', () => {
  const s = sentences('첫 문장입니다. 둘째\n문장입니다.\n\n- 항목 하나\n- 항목 둘입니다.');
  assert.deepEqual(s.map((x) => x.text), ['첫 문장입니다.', '둘째\n문장입니다.', '- 항목 하나', '- 항목 둘입니다.']);
});

// ---------- VOICE-LIVES-IN ----------
test('"lives in" calque fails VOICE-LIVES-IN', () => {
  for (const s of [
    '이 버퍼는 힙에 산다.',
    '설정 값은 메모리에 살고 있습니다.',
    '모든 데이터가 디스크에 살아 있습니다.',
    '이 함수는 `Foo.swift`에 삽니다.',
    '상태는 별도 모듈에 사는 구조입니다.',
    '로직이 ViewController에 살고 있습니다.',
    '클래스는 프레임워크에 살며 외부에 노출됩니다.',
    '패키지는 저장소에 살고 있습니다.',
    '프로세스는 컨테이너에 살아 있습니다.',
  ]) assert.ok(errors(s).includes('VOICE-LIVES-IN'), s);
});

test('VOICE-LIVES-IN guards: buying, human living, 복사는, object lifetime', () => {
  for (const s of [
    '장치를 3,000만 원에 산다는 기준선입니다.', // 사다 = buy (price)
    '이 부품은 100달러에 삽니다.',
    '저는 서울에 살고 있습니다.', // human living
    '개발자 가족이 시골에 살고 있습니다.',
    '메모리에 복사는 하지 않습니다.', // 복사는 = copying
    '버퍼 복사는 비용이 큽니다.',
    'LLVM IR 생성이 끝날 때까지 계속 살아있는 오브젝트입니다.', // lifetime, not location
    '한국에서 인디 개발자로 산다는 건 쉽지 않습니다.',
  ]) assert.ok(!has(s, 'VOICE-LIVES-IN'), s);
});

test('neutral location verbs pass VOICE-LIVES-IN', () => {
  assert.deepEqual(lint('이 버퍼는 힙에 놓입니다. 설정 값은 메모리에 들어 있습니다. 데이터는 디스크에 저장됩니다. 함수는 `Foo.swift`에 위치합니다.'), []);
});

// ---------- warnings ----------
test('VOICE-ALONG-WITH catches 와/과 함께 + record verbs', () => {
  for (const v of ['남깁니다', '기록합니다', '정리합니다', '공유합니다', '살펴봅니다', '제공합니다'])
    assert.ok(warnings(`수정한 코드와 함께 ${v}.`).includes('VOICE-ALONG-WITH'), v);
  assert.ok(warnings('측정 결과과 함께 정리합니다.').includes('VOICE-ALONG-WITH'));
  assert.ok(!has('동료와 함께 일합니다.', 'VOICE-ALONG-WITH'));
  assert.ok(!has('버그를 수정해서 기록하겠습니다.', 'VOICE-ALONG-WITH'));
});

test('VOICE-PARALLEL-ANTITHESIS catches X에는 A하고, Y는 B', () => {
  assert.ok(warnings('문서에는 예제를 넣고, 테스트는 따로 둡니다.').includes('VOICE-PARALLEL-ANTITHESIS'));
  assert.ok(!has('질문에 답을 찾고, 버그를 수정합니다.', 'VOICE-PARALLEL-ANTITHESIS'));
  assert.ok(!has('첫 인자에는 타입을 넣고, capacity에는 크기를 넣습니다.', 'VOICE-PARALLEL-ANTITHESIS'));
  assert.ok(!has('질문에는 답을 달았습니다. 버그는 고쳤습니다.', 'VOICE-PARALLEL-ANTITHESIS')); // two sentences
});

test('VOICE-ESSAY-TIME catches N년/개월/달/주 가까이 지난 지금', () => {
  for (const u of ['년', '개월', '달', '주']) assert.ok(warnings(`3${u} 가까이 지난 지금 다시 봅니다.`).includes('VOICE-ESSAY-TIME'), u);
  assert.ok(!has('3년이 지났지만 다시 봅니다.', 'VOICE-ESSAY-TIME'));
});

test('VOICE-TOPIC-COMMA catches obvious topic comma only', () => {
  assert.ok(warnings('저는, 이 방식이 낫다고 봅니다.').includes('VOICE-TOPIC-COMMA'));
  assert.ok(!has('사과, 배, 감은 과일입니다.', 'VOICE-TOPIC-COMMA'));
  assert.ok(!has('Swift는 Objective-C와 다르게 동작합니다.', 'VOICE-TOPIC-COMMA'));
});

// ---------- editor additions (errors) ----------
test('VOICE-CLICHE catches each banned phrase', () => {
  for (const s of [
    '이제 함께 살펴보겠습니다.',
    '이 결과는 우연이 아닙니다.',
    '이 작업이 이후 설계의 토대를 닦았습니다.',
    '그는 근본적인 질문을 던졌습니다.',
    '단어가 본래 뜻을 되찾았습니다.',
    '공개하자 답글이 쏟아졌습니다.',
    '가장 먼저 내려놓은 건 욕심이었습니다.',
  ]) assert.ok(errors(s).includes('VOICE-CLICHE'), s);
  assert.ok(!has('이제 코드를 살펴보겠습니다.', 'VOICE-CLICHE'));
});

test('VOICE-REDUNDANT-APPROX catches 약 N여 개 and N여 개 남짓', () => {
  assert.ok(errors('약 30여 개의 파일을 고쳤습니다.').includes('VOICE-REDUNDANT-APPROX'));
  assert.ok(errors('1,200여 개 남짓한 항목입니다.').includes('VOICE-REDUNDANT-APPROX'));
  assert.ok(!has('약 30개의 파일을 고쳤습니다.', 'VOICE-REDUNDANT-APPROX'));
  assert.ok(!has('30여 개의 파일을 고쳤습니다.', 'VOICE-REDUNDANT-APPROX'));
});

test('VOICE-CALQUE catches 심리스 and 확장 메모리 상한', () => {
  assert.ok(errors('심리스한 전환을 제공합니다.').includes('VOICE-CALQUE'));
  assert.ok(errors('확장 메모리 상한을 올렸습니다.').includes('VOICE-CALQUE'));
  assert.ok(!has('끊김 없이 전환됩니다.', 'VOICE-CALQUE'));
});

test('VOICE-CALQUE catches 코드 조각 but not 예제 코드 or 코드 스니펫', () => {
  assert.ok(errors('아래 Swift 코드 조각은 확인했습니다.').includes('VOICE-CALQUE'));
  assert.ok(errors('코드조각을 붙입니다.').includes('VOICE-CALQUE'));
  assert.ok(!has('아래 Swift 예제 코드는 확인했습니다.', 'VOICE-CALQUE'));
  assert.ok(!has('코드 스니펫', 'VOICE-CALQUE'));
});

// ---------- profiles ----------
test('profile blog and book enforce VOICE-REGISTER as error', () => {
  for (const profile of ['blog', 'book']) assert.ok(errors('기록을 남긴다.', { profile }).includes('VOICE-REGISTER'), profile);
});

test('profile sns relaxes VOICE-REGISTER to a warning but keeps other errors', () => {
  assert.deepEqual(errors('기록을 남긴다.', { profile: 'sns' }), []);
  assert.ok(warnings('기록을 남긴다.', { profile: 'sns' }).includes('VOICE-REGISTER'));
  assert.ok(errors('심리스하게 됐어요.', { profile: 'sns' }).includes('VOICE-CALQUE'));
});

test('profile ja skips Korean-only rules', () => {
  assert.deepEqual(lint(`${BEFORE} 버퍼는 힙에 산다. 심리스하다.`, { profile: 'ja' }), []);
  assert.deepEqual(lint('これは日本語の文章です。', { profile: 'ja' }), []);
});

test('unknown profile throws', () => {
  assert.throws(() => lint('문장입니다.', { profile: 'xx' }), /unknown profile/);
  assert.throws(() => parseArgs(['--profile', 'xx']), /unknown profile/);
});

test('parseArgs reads flags and defaults to src/content/blog', () => {
  const o = parseArgs(['--strict', '--profile=sns', 'a.md']);
  assert.equal(o.strict, true);
  assert.equal(o.profile, 'sns');
  assert.deepEqual(o.targets, ['a.md']);
  assert.ok(parseArgs([]).targets[0].endsWith(join('src', 'content', 'blog')));
});

// ---------- CLI ----------
function cli(args) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
}
function writeTmp(name, text) {
  const p = join(tmp, name);
  writeFileSync(p, text);
  return p;
}

test('CLI exits 0 on clean file and 1 on errors', () => {
  const clean = writeTmp('clean.md', `---\ntitle: t\n---\n\n${AFTER}\n`);
  const bad = writeTmp('bad.md', '버퍼는 힙에 산다.\n');
  const ok = cli([clean]);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /1 files, 0 errors, 0 warnings/);
  const ng = cli([bad]);
  assert.equal(ng.status, 1, ng.stdout);
  assert.match(ng.stdout, /bad\.md:1 {2}error VOICE-REGISTER/);
  assert.match(ng.stdout, /VOICE-LIVES-IN/);
});

test('CLI warnings exit 0 by default and 1 with --strict', () => {
  const warn = writeTmp('warn.md', `${BEFORE}\n`);
  assert.equal(cli([warn]).status, 0);
  assert.equal(cli([warn, '--strict']).status, 1);
});

test('CLI walks directories, honours --profile and --json', () => {
  const dir = join(tmp, 'dir');
  spawnSync('mkdir', ['-p', join(dir, 'sub')]);
  writeFileSync(join(dir, 'a.md'), '기록을 남긴다.\n');
  writeFileSync(join(dir, 'sub', 'b.md'), `${AFTER}\n`);
  writeFileSync(join(dir, 'skip.json'), '{"a": "산다."}');
  const r = cli([dir, '--json']);
  assert.equal(r.status, 1);
  const out = JSON.parse(r.stdout);
  assert.equal(out.files, 2);
  assert.equal(out.errors, 1);
  const sns = cli([dir, '--profile', 'sns']);
  assert.equal(sns.status, 0, sns.stdout);
  assert.match(sns.stdout, /\[sns\]: 2 files, 0 errors, 1 warnings/);
});

test('CLI rejects unknown options with exit 2', () => {
  const r = cli(['--nope']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown option/);
});

// ---------- VOICE-METAPHOR / VOICE-FIGURATIVE ----------
test('owner pair #2: 에 기댄 코드 fails VOICE-METAPHOR, 의존한/전제한 pass', () => {
  assert.ok(errors('비공개 클래스 이름에 기댄 코드였습니다.').includes('VOICE-METAPHOR'));
  assert.ok(errors('이 함수는 내부 구현에 기대어 동작합니다.').includes('VOICE-METAPHOR'));
  assert.deepEqual(lint('비공개 클래스 이름에 의존한 코드였습니다.'), []);
  assert.deepEqual(lint('비공개 클래스 이름을 전제한 코드였습니다.'), []);
});

test('VOICE-METAPHOR ignores 기대하다 and physical leaning', () => {
  for (const s of ['결과를 기대합니다.', '기대한 결과가 나왔습니다.', '책상에 기대어 차를 마십니다.', '벽에 기대어 쉽니다.', '의자에 기대어 앉았습니다.'])
    assert.ok(!has(s, 'VOICE-METAPHOR'), s);
});

test('VOICE-FIGURATIVE warns on habitual figurative phrasing', () => {
  for (const s of ['철학을 녹여낸 구조입니다.', '이 설계가 확장의 발목을 잡습니다.', '오픈소스의 민낯을 봅니다.', '이 코드는 두 가지 의미를 품고 있습니다.'])
    assert.ok(warnings(s).includes('VOICE-FIGURATIVE'), s);
  assert.deepEqual(errors('철학을 녹여낸 구조입니다.'), []);
});

test('voice-ignore and profile ja switch metaphor rules off', () => {
  assert.deepEqual(lint('비공개 이름에 기댄 코드였습니다. <!-- voice-ignore -->'), []);
  assert.deepEqual(lint('<!-- voice-ignore-start -->\n철학을 녹여낸 구조입니다.\n<!-- voice-ignore-end -->'), []);
  assert.deepEqual(lint('비공개 이름에 기댄 코드였습니다.', { profile: 'ja' }), []);
});

test('VOICE-FIGURATIVE flags "함정" in body prose under blog and book', () => {
  for (const profile of ['blog', 'book']) {
    assert.ok(warnings('디코딩 코드에는 함정이 4개 있습니다.', { profile }).includes('VOICE-FIGURATIVE'), profile);
    assert.ok(warnings('이 함수의 함정을 정리합니다.', { profile }).includes('VOICE-FIGURATIVE'), profile);
  }
  assert.deepEqual(lint('디코딩 코드에는 잘못된 부분이 4곳 있습니다.'), []);
});

test('frontmatter title with "함정" is exempt under blog', () => {
  const doc = '---\ntitle: "FFmpeg 디코딩의 함정 4가지"\n---\n\n디코딩 코드에는 잘못된 부분이 4곳 있습니다.\n';
  assert.deepEqual(lint(doc, { profile: 'blog' }), []);
});

test('"함정" passes under shorts and sns profiles', () => {
  for (const profile of ['shorts', 'sns'])
    assert.deepEqual(lint('디코딩 코드에는 함정이 4개 있습니다.', { profile }), [], profile);
});

test('shorts keeps LIVES-IN/CLICHE rules but drops REGISTER', () => {
  assert.deepEqual(lint('이거 진짜 중요해요.', { profile: 'shorts' }), []);
  assert.ok(errors('이 버퍼는 힙에 삽니다.', { profile: 'shorts' }).includes('VOICE-LIVES-IN'));
});

test('"함정" with voice-ignore passes under blog', () => {
  assert.deepEqual(lint('디코딩 코드에는 함정이 4개 있습니다. <!-- voice-ignore -->'), []);
});

// ---------- owner pair #3 (2026-12-15) ----------
const PAIR3_BAD = '같은 커밋에서 Go 코어와 에이전트 승인 기능을 함께 뺀 날, 핫스팟 iPad 60초 타임아웃 뒤 0.44초 연결 수락까지 작업 로그와 커밋으로 묶었습니다.';
const PAIR3_GOOD = 'Go 코어와 에이전트 승인 기능을 한 커밋에서 빼고, 핫스팟 iPad 60초 타임아웃을 0.44초 연결 수락으로 줄인 과정까지 작업 로그와 커밋으로 정리했습니다.';

test('owner pair #3: "~한 날, ~까지 ~했습니다" Before warns VOICE-TEMPORAL-CLAUSE, After passes', () => {
  assert.deepEqual(warnings(PAIR3_BAD), ['VOICE-TEMPORAL-CLAUSE']);
  assert.deepEqual(errors(PAIR3_BAD), []);
  assert.deepEqual(lint(PAIR3_GOOD), []);
  assert.deepEqual(lint(PAIR3_GOOD, { profile: 'book' }), []);
});

test('VOICE-TEMPORAL-CLAUSE catches other verb-clause + 날, + 까지 trailers and reports the line', () => {
  for (const s of ['서버를 옮긴 날, 로그 수집까지 끝냈습니다.', '처음 연결하던 날, 승인 화면까지 열어 봤습니다.', '앱을 올릴 날, 심사 메모까지 다시 썼습니다.', '- 서버를 옮긴 날, 로그 수집까지 끝냈습니다.'])
    assert.ok(warnings(s).includes('VOICE-TEMPORAL-CLAUSE'), s);
  const hit = lint(`첫 문단입니다.\n\n${PAIR3_BAD}`).find((i) => i.rule === 'VOICE-TEMPORAL-CLAUSE');
  assert.equal(hit.line, 3);
  assert.ok(hit.excerpt.endsWith('수락까지'), hit.excerpt);
});

test('VOICE-TEMPORAL-CLAUSE leaves ordinary Korean 날 phrases alone', () => {
  const ok = [
    '어느 날, 로그 수집까지 끝냈습니다.', '그날, 로그 수집까지 끝냈습니다.', '이날, 로그 수집까지 끝냈습니다.', '다음 날, 로그 수집까지 끝냈습니다.',
    '같은 날, 로그 수집까지 끝냈습니다.', '첫 날, 로그 수집까지 끝냈습니다.', '추운 날, 로그 수집까지 끝냈습니다.', '쉬는 날, 로그 수집까지 끝냈습니다.',
    '서버를 옮긴 날, 밤 12시까지 로그를 봤습니다.', '서버를 옮긴 날, 끝까지 로그를 봤습니다.', '서버를 옮긴 날, 서울에서 부산까지 이동했습니다.',
    '서버를 옮긴 날, 로그를 남겼습니다.', '서버를 옮긴 날 로그 수집까지 끝냈습니다.', '서버를 옮긴 날까지 로그를 모았습니다.',
    '12월 3일부터 12월 13일까지 서버를 옮겼습니다.', '비가 온 날 밤, 아침까지 로그를 봤습니다.',
  ];
  for (const s of ok) assert.ok(!has(s, 'VOICE-TEMPORAL-CLAUSE'), s);
});

test('VOICE-TEMPORAL-CLAUSE skips quotes, code, blockquotes, voice-ignore and profile ja', () => {
  const bad = '서버를 옮긴 날, 로그 수집까지 끝냈습니다.';
  assert.ok(!has(`그는 "${bad}"라고 적었습니다.`, 'VOICE-TEMPORAL-CLAUSE'));
  assert.ok(!has(`\`\`\`\n${bad}\n\`\`\``, 'VOICE-TEMPORAL-CLAUSE'));
  assert.ok(!has(`> ${bad}`, 'VOICE-TEMPORAL-CLAUSE'));
  assert.ok(!has(`${bad} <!-- voice-ignore -->`, 'VOICE-TEMPORAL-CLAUSE'));
  assert.ok(!has(bad, 'VOICE-TEMPORAL-CLAUSE', { profile: 'ja' }));
  assert.ok(has(bad, 'VOICE-TEMPORAL-CLAUSE', { profile: 'sns' }));
});
