# Voice pairs: the owner's Korean blog voice

This file is the voice standard for Korean prose in `src/content/blog/`. It records the rules and the Before/After correction pairs that the owner wrote. `scripts/lint-voice.mjs` enforces the mechanical part (Layer 1). The pairs show the part that a linter cannot judge: rhythm, intent, and plain wording.

Run the linter on a post, a folder, or the whole blog:

```sh
npm run lint:voice                                  # src/content/blog, profile blog
node scripts/lint-voice.mjs src/content/blog/x.md   # one file
node scripts/lint-voice.mjs --strict x.md           # fail on warnings too
node scripts/lint-voice.mjs --profile sns x.md      # blog | book | sns | shorts | ja
npm run test:voice-lint                             # unit tests
```

Exit code: `0` when there are no errors (with `--strict`: no errors and no warnings), `1` otherwise, `2` for a usage error.

## Rule 1: one register, 합니다체

Write every Korean prose sentence in 합니다체: `~합니다.`, `~습니다.`, `~입니다.`, and every other `~ㅂ니다.` ending (`됩니다`, `봅니다`, `갑니다`, `줍니다`, `냅니다`, `옵니다`, `아닙니다`, `하겠습니다`).

- Do not write 한다체 (`~한다.`, `~했다.`, `~이다.`, `~있다.`, `~없다.`, `~아니다.`).
- Do not write 해요체 (`~해요.`, `~세요.`, `~네요.`, `~군요.`, `~죠.`, `~까요.`), including question and exclamation forms (`~까요?`, `~죠?`, `~요!`).
- Do not write plain-form questions or exclamations (`~다!`, `~할까?`, `~하는가?`, `~하나?`). A 합니다체 question ends in `~습니까?` / `~ㅂ니까?`; often a statement reads better (`어디까지 갈 수 있을지 따져 보겠습니다.`).
- Instructions in prose: prefer `~하면 됩니다.` or a declarative restatement (`자세한 내용은 원문에 있습니다.`, `직접 시험해 볼 수 있습니다.`). Keep `~하십시오.` for checklists and numbered step instructions.

| Before | After |
| --- | --- |
| 테스트가 모두 통과했다. | 테스트가 모두 통과했습니다. |
| 원문을 참고하세요. | 자세한 내용은 원문에 있습니다. |
| 그런데 뷰가 10개라면 어떨까요. | 뷰가 10개라면 코드가 이렇게 늘어납니다. |
| 어디까지 갈 수 있을까요? | 어디까지 갈 수 있을지 따져 보겠습니다. |

Exempt from this rule: quotations (`"..."`, `“...”`, `「...」`), Markdown blockquotes (`> ...`), table cells, noun-fragment bullets with no final period, code, frontmatter, HTML/SVG and comic panels (`<figure class="comic-panel">`). For an intentional example sentence in another register, wrap it in `<!-- voice-ignore-start -->` / `<!-- voice-ignore-end -->`, or end its line with `<!-- voice-ignore -->`.

## Rule 2: code does not "live" anywhere

Do not write `어디에 산다 / 살고 있다 / 살아 있다` for code, files, buffers, memory, data, modules, types, variables, objects, settings, state, logic, functions, classes, packages, or processes. It is a calque of English "lives in". Use a neutral verb: `놓입니다`, `들어 있습니다`, `저장됩니다`, `위치합니다`, `있습니다`.

| Before | After |
| --- | --- |
| 이 버퍼는 힙에 삽니다. | 이 버퍼는 힙에 놓입니다. |
| 설정 값은 메모리에 살고 있습니다. | 설정 값은 메모리에 들어 있습니다. |
| 이 함수는 `Foo.swift`에 삽니다. | 이 함수는 `Foo.swift`에 있습니다. |

Not affected: 사다 "buy" (`3,000만 원에 산다`), people living somewhere (`서울에 살고 있습니다`), `복사는` "copying", and object lifetime (`계속 살아있는 오브젝트`).

## Rule 3: no translated or press-release phrasing

- Do not write `~와/과 함께 남깁니다 / 기록합니다 / 정리합니다 / 공유합니다 / 살펴봅니다 / 제공합니다` ("along with" calque). Join the actions in order: `수정해서 기록하겠습니다`.
- Do not build a sentence as a mechanical pair: `X에는 A하고, Y는 B합니다`. Write one plain sequence.
- Do not open with an essay or press-release time phrase: `N년 가까이 지난 지금`. Say it plainly: `N년이 지났지만`.
- When the post states what it will do, write the owner's own intent in the first person: `~하겠습니다`.
- Do not use these stock phrases: `함께 살펴보겠습니다`, `우연이 아닙니다`, `토대를 닦다`, `질문을 던졌다`, `본래 뜻을 되찾다`, `답글이 쏟아졌다`, `가장 먼저 내려놓은 건`.
- Do not stack approximations: `약 30여 개`, `30여 개 남짓`. Use one: `약 30개` or `30여 개`.
- Do not use calques such as `심리스` or `확장 메모리 상한`. Use plain Korean (`끊김 없이`, the actual limit name).
- Do not write `코드 조각` / `코드조각` ("code snippet" calque). Name what the code is: `예제 코드`, `아래 코드`/`이 코드`, `발췌 코드`, `코드 블록`, or just `코드`. Use `코드 스니펫` only for IDE template features.
- Do not put a comma after a topic particle (`저는, …`).
- Do not write the dramatic-trailer calque `~한 날, ~까지 ~했습니다` (Rule 5).

## Rule 4: no habitual figurative or emotional phrasing

Technical prose uses plain, exact engineering verbs by default: `의존하다`, `전제하다`, `포함하다`, `반영하다`, `제약이 되다`. Do not personalize code, APIs, layouts, buffers or systems with verbs such as `기대다`, `녹여내다`, `품고 있다`, `발목을 잡다`, `어깨를 나란히 하다`, `숨결`, `민낯`. Use a metaphor only in a rare place where it clarifies something plain words cannot, and mark that line with `<!-- voice-ignore -->`.

**Scope exception.** High-context and figurative expressions, including metaphors such as `함정`, are useful in article titles (`frontmatter.title`), YouTube/Shorts scripts (`--profile shorts`) and SNS hooks (`--profile sns`), and are exempt there. The plain-verb restriction applies to technical body prose (`blog` and `book` profiles), including body `##`/`###` headings.

Honest replacements for `함정` in body prose:

| Meaning | Use |
| --- | --- |
| Code bug or mistake | `버그`, `오류`, `결함`, `실수`, `잘못 구현한 부분` |
| API or spec quirk | `제약`, `주의할 점`, `놓치기 쉬운 조건`, `예상과 다른 동작` |
| Edge case | `경계 조건 오류`, `예외 상황`, `숨은 결함` |
| Silent misbehavior | `미정의 동작(UB)`, `겉으로 드러나지 않는 오류` |
| Several issues together | `문제`, `문제점`, `잘못된 부분`, `고쳐야 할 점` |

| Before | After |
| --- | --- |
| 디코딩 코드에는 함정이 4개 있습니다. | 디코딩 코드에는 잘못된 부분이 4곳 있습니다. |
| 비공개 이름에 기댄 코드였습니다. | 비공개 이름에 의존한 코드였습니다. |
| 철학을 녹여낸 구조입니다. | 철학을 반영한 구조입니다. |
| 이 설계가 확장의 발목을 잡습니다. | 이 설계가 확장을 제약합니다. |

Not affected: `기대하다` "expect" (`기대합니다`, `기대한 결과`) and physical posture (`책상에 기대어 차를 마십니다`).

## Rule 5: no `~한 날, ~까지 ~했습니다` trailer

Added 2026-12-15. Do not write `~한 날, ~까지 ~했습니다`. It is a calque of English `The day I …` / `From the day … to …`. A temporal noun clause (`~한 날`) is cut off by a comma and followed by a predicate that does not match it, so the reader misreads the time relation and the sentence sounds like an AI summary. Connect the real actions and results directly with Korean verbs: `A를 하고, B를 줄인 과정까지 …했습니다`.

Ordinary time phrases stay valid: `어느 날,`, `그날,`, `다음 날,`, `같은 날,`, `첫 날,`, `추운 날,`, and a day that carries a real time limit (`서버를 옮긴 날, 밤 12시까지 로그를 봤습니다.`).

## Pairs from the owner

### Pair 1

- Before (AI): `10년 가까이 지난 지금 질문에는 답을 달고, 버그는 고친 코드와 함께 남깁니다.`
- After (Owner): `10년이 지났지만 그래도 질문에 답을 찾고, 버그를 수정해서 기록하겠습니다.`

What changed:

1. `10년 가까이 지난 지금` → `10년이 지났지만 그래도`: the essay opening becomes a plain fact, and `그래도` carries the owner's attitude.
2. `질문에는 …고, 버그는 …` → `질문에 …고, 버그를 …`: the symmetric 에는/는 pair becomes an ordinary sequence of objects.
3. `고친 코드와 함께 남깁니다` → `수정해서 기록하겠습니다`: the "along with" calque becomes two verbs in order, and `~하겠습니다` states the owner's intent.

Linter result: Before → `VOICE-ESSAY-TIME`, `VOICE-PARALLEL-ANTITHESIS`, `VOICE-ALONG-WITH` (warnings). After → 0 errors, 0 warnings.

## Rule table (Layer 1)

| Rule | Level (blog/book) | What it catches |
| --- | --- | --- |
| `VOICE-REGISTER` | error (sns: warning, shorts: off because Shorts use spoken register, ja: off) | 한다체 `~다.`/`~다!`/`~까?`/`~는가?`/`~하나?` or 해요체 `~요.`/`~요?`/`~죠?`/`~요!` sentence ending (`.` `?` `!`) |
| `VOICE-LIVES-IN` | error | code/data subject or location + `에 산다/살고/살아/사는` |
| `VOICE-CLICHE` | error | the stock phrases in Rule 3 |
| `VOICE-REDUNDANT-APPROX` | error | `약 N여 개`, `N여 개 남짓` |
| `VOICE-CALQUE` | error | `심리스`, `확장 메모리 상한`, `코드 조각` |
| `VOICE-METAPHOR` | error (ja: off) | technical subject + `에 기댄/기대어/기대는/기대고/기댔` (physical posture and `기대하다` exempt) |
| `VOICE-FIGURATIVE` | warning (sns, shorts, ja: off; frontmatter title always exempt) | `함정` (`의 함정`, `함정이/은/을…`, `함정 N`), `녹여내/녹아들`, `발목을 잡`, `어깨를 나란히`, `숨결`, `민낯`, `(구조/코드/설계…) … 품고 있` |
| `VOICE-ALONG-WITH` | warning | `(와/과) 함께 (남깁니다/기록합니다/정리합니다/공유합니다/살펴봅니다/제공합니다)` |
| `VOICE-PARALLEL-ANTITHESIS` | warning | `~에는 …고, ~는 …` in one sentence |
| `VOICE-ESSAY-TIME` | warning | `(년/개월/달/주) 가까이 지난 지금` |
| `VOICE-TOPIC-COMMA` | warning | `저는, `, `핵심은, ` and similar topic-particle commas |
| `VOICE-TEMPORAL-CLAUSE` | warning | `<action clause> 날, <object>까지 …` in one sentence (Rule 5, Pair 3) |

Profile `shorts` turns off `VOICE-REGISTER` and `VOICE-FIGURATIVE` and keeps the rest. Profile `sns` turns off `VOICE-FIGURATIVE` and downgrades `VOICE-REGISTER` to a warning. `VOICE-FIGURATIVE` is active in `blog`/`book` body prose only. Profile `ja` turns off every Korean-only rule (all rules above).

Add new pairs below Pair 1 with the owner's exact wording. When a pair shows a new mechanical pattern, add a rule and a test to `scripts/lint-voice.mjs` and `scripts/lint-voice.test.mjs`.

### Pair 2

- Before (AI): `비공개 클래스 이름에 기댄 코드였습니다.`
- After (Owner standard): `비공개 클래스 이름에 의존한 코드였습니다.` (or `비공개 클래스 이름을 전제한 코드였습니다.`)

Owner feedback: `~에 기댄 코드였다에서 기대다 하는 것은 어울리지 않습니다. 에이전트는 쉽사리 감성적인 언어나 비유적인 표현을 많이 사용하는데 그것을 자제 시켜야 합니다. 정말 필요할 때 사용하게 해야해요.`

Linter result: Before → `VOICE-METAPHOR` (error). After → 0 errors, 0 warnings.

### Pair 3

Added 2026-12-15.

- Before (AI): `같은 커밋에서 Go 코어와 에이전트 승인 기능을 함께 뺀 날, 핫스팟 iPad 60초 타임아웃 뒤 0.44초 연결 수락까지 작업 로그와 커밋으로 묶었습니다.`
- After (Owner): `Go 코어와 에이전트 승인 기능을 한 커밋에서 빼고, 핫스팟 iPad 60초 타임아웃을 0.44초 연결 수락으로 줄인 과정까지 작업 로그와 커밋으로 정리했습니다.`

What changed:

1. `… 뺀 날, … 까지 … 묶었습니다` → `… 빼고, … 줄인 과정까지 … 정리했습니다`: the temporal noun clause `~한 날` is dropped. The two real actions (removing the features, shortening the timeout) are joined with Korean verbs, and `과정까지` names what the log and commits cover.
2. `같은 커밋에서 … 함께 뺀` → `… 한 커밋에서 빼고`: the `함께` filler goes, and the commit becomes the place of the action.
3. `묶었습니다` → `정리했습니다`: the predicate now matches the object (`작업 로그와 커밋으로 정리`).

Linter result: Before → `VOICE-TEMPORAL-CLAUSE` (warning). After → 0 errors, 0 warnings. The rule fires only on an adnominal clause (final ㄴ/ㄹ) with an argument + ` 날,` + a non-time `까지` in the same sentence; `어느 날,` / `그날,` / `다음 날,` / `같은 날,` / bare `추운 날,`, time limits (`밤 12시까지`, `끝까지`) and ranges (`A에서 B까지`) pass. Wrap an intentional exception in `<!-- voice-ignore -->`.
