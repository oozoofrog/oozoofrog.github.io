# Ligne Claire Calm Workshop (`ligne-claire-calm-v1`)

This guide locks the comic style used for blog illustrations (Style E). People and agents MUST follow it when they write a panel prompt, generate a panel, or review one. Requirement words follow RFC 2119.

## 요약 (Korean summary)

- 모든 패널은 `reference.jpg`(SHA-256 `873e9423…f4e5`)를 스타일 기준으로 첨부해서 생성해야 한다(MUST).
- 그림체는 프랑코-벨지안 리뉴 클레르다. 굵기가 고른 깨끗한 잉크 외곽선과 평평한 파스텔·흙색 면을 쓰고, 해칭·수채·망점·네온은 쓰면 안 된다(MUST NOT).
- 주인공은 초록 개구리 엔지니어다. 얇고 둥근 어두운 테 안경, 소매를 걷은 셔츠나 작업용 카디건, 차분하고 살짝 비꼬는 미소를 유지한다. 눈알이 튀어나오거나 비명을 지르는 슬랩스틱 연출은 금지한다(MUST NOT).
- 한국어 문장은 이미지 안에 그려 넣으면 안 된다(MUST NOT). 한국어는 manifest의 `caption`, `dialogue`, `alt`에만 넣고, 한 줄 24자, 패널당 4줄을 넘기면 안 된다.
- 이미지 안 글자는 `₩30,000,000`, `532 nm`, `LD250` 같은 짧은 숫자·단위·모델명만 허용한다. 영어 문장 라벨은 철자가 깨지므로 금지한다.
- 원화는 만·억·조(10⁴) 단위로 읽는다. 본문과 한국어 글은 `3,000만 원`으로 쓰고, 그림 속 숫자 태그는 `₩30,000,000`처럼 자릿수를 모두 쓴다. `₩30M`, `₩500K` 같은 서양식 약자는 쓰면 안 된다(MUST NOT, `TEXT-KRW`). `₩`와 `원`을 함께 쓰면 안 된다(MUST NOT).
- 말풍선은 왼쪽 위에 놓인다. 캐릭터는 가운데에서 오른쪽에 두고 왼쪽이나 독자를 보게 해서, 말풍선 꼬리가 뒤통수가 아니라 얼굴과 입에 닿게 해야 한다(SHOULD, `VISION-GAZE`).
- 공책·카드·태그의 글자는 독자가 볼 때 바로 선 가로쓰기(±15° 이내)여야 한다(MUST). 캐릭터 쪽을 향해 뒤집힌 글자나 세로로 매달린 태그는 금지한다(MUST NOT, `VISION-ORIENT`).
- 레이저나 532 nm가 나오는 장면에는 반드시 레이저 보안경을 씌운다(MUST).
- 생성 전에 `npm run lint:comic -- manifest <file>`, 생성 후에 `npm run lint:comic -- image <file>`을 실행하고 둘 다 통과해야 한다(MUST).

## Files

| File | Purpose |
| --- | --- |
| `reference.jpg` | Locked style anchor, 1200x896 JPEG. Its SHA-256 is pinned in `style-spec.json`. |
| `style-spec.json` | Machine-readable contract: character lock, prompt tokens, label pattern, safety rule, Korean lettering rules, pixel thresholds. |
| `sample-manifest.json` | Two passing Episode 1 panels. Copy it to start a new storyboard. |
| `../../scripts/lint-comic.mjs` | Deterministic linter (`manifest`, `image`) and optional `vision` judge. |
| `../../scripts/lint-comic.test.mjs` | Unit and negative tests with synthetic images. |

None of these files are under `src/` or `public/`, so the Astro build does not publish them.

## Visual identity

- Panels MUST be Franco-Belgian ligne claire: clean, even-weight dark ink outlines and flat fills with no gradients inside a shape.
- Fills MUST use flat pastel and earth tones. The reference palette is cream wall `#f4ead2`, ochre wood `#c98f4e`, cream shirt `#efe4d4`, olive frog `#9aa45a`, slate blue `#7f97a8`, ink `#1f1f1f`.
- Panels MUST NOT use watercolor, screentone, halftone, risograph, cross-hatching, pencil sketch, charcoal, oil painting, anime shading, chibi proportions, 3D render, photorealism, cyberpunk or neon.
- Panels MUST be 4:3 landscape, at least 960x720. Publish copies SHOULD be at most 500 KB.

## Character lock

- The frog engineer `oozoofrog` MUST appear as a green frog with round thin dark glasses, a relaxed rolled-sleeve button-up shirt or a workshop cardigan, and a calm wry smile.
- Every prompt MUST contain the phrases `green frog` and `round thin dark glasses` (or `round glasses`). The linter checks this as `CHAR-001`.
- For the quantum computer series, `public/assets/images/posts/quantum-computer-30m-krw-ep1/ep1-p0-intro.jpg` MUST be the single visual continuity anchor for every later panel. Keep its frog face and proportions, thin dark wire round glasses, rolled-sleeve cream button-up shirt (no cardigan swap) and home workshop room.
- Short tabletop tags SHOULD sit on upright folded table tent cards or front-facing cards, so the text stays upright and left to right within ±15°.
- The character MUST NOT show popping eyes, screaming, sweat drops, jaw drops or slapstick panic. Bad news is shown by a raised eyebrow, a sip of tea or a pause.

## Environment and mood

- The default setting is a calm home workshop: wooden desk, pegboard tools, bookshelves, window light, a potted plant.
- The mood MUST be calm and unhurried. Prompts MUST NOT contain shock, panic, scream, jaw drop, speed lines, explosion, sweat drop, popping eyes, frantic or terrified, even in a negated form such as "no panic". Image models often ignore the negation and draw the word.
- The upper-left area (x 3–36%, y 4–28%) MUST stay a plain light surface. Korean lettering is placed there later in HTML/SVG, so it needs at least 4.5:1 contrast against `#1f2937`.

## Lettering

- Korean text MUST NOT be part of the raster prompt. Put it in `caption`, `dialogue[].text` and `alt` in the manifest. Use `\n` for line breaks.
- Each Korean line MUST be at most 24 characters, and a panel MUST have at most 4 lettering lines across caption and dialogue.
- Korean text MUST NOT contain 혁신적, 게임 체인저, 놀랍게도, 단순한 ~ 넘어, 결론적으로, 획기적, 압도적.
- Every panel MUST have Korean `alt` text that carries the panel's facts, so a reader with images off loses nothing (see the repository `AGENTS.md`).
- Text drawn inside the image MUST be listed in `labels`, at most 3 per panel, each at most 16 characters, and each MUST match `allowedLabelPattern`: numbers with an optional currency and unit (`₩30,000,000`, `$415,294`, `10 mK`, `532 nm`, `2.87 GHz`, `1 T`) or an uppercase model token (`CW-ODMR`, `NV`, `SPDC`, `NMR`, `LD250`). Any quoted string in the prompt MUST be one of these labels.
- English prose labels MUST NOT be drawn. The reference image itself shows why: its printout reads "Dilution refrigerstor". Use the reference for style and character only, never for text.

## Korean currency (`TEXT-KRW`)

Korean readers group large numbers by 10⁴ (만, 억, 조), not by 10³. `₩30M` makes the reader convert from millions, and it is easy to misread by a factor of ten.

- Korean prose (post body, `caption`, `dialogue`, `alt`) SHOULD write amounts with 만/억/조 and `원`, for example `3,000만 원` or `1억 2,000만 원`.
- A numeric tag drawn in the raster (`labels`) MUST use full digits with `₩`, for example `₩30,000,000` (11 characters, within the 16-character limit).
- Text fields MUST NOT use Western K/M/B shorthand on Korean Won (`₩30M`, `₩500K`, `₩1.2B`). The linter checks `prompt`, `labels`, `caption`, `dialogue` and `alt` as `TEXT-KRW`.
- A single amount MUST NOT carry both `₩` and `원` (`₩3,000만 원`, `₩30,000,000원`). Use one or the other. This is also `TEXT-KRW`.
- Other currencies keep their usual notation (`$415,294`, `$200`). The K/M/B rule applies only to `₩`.

## Reading flow and character facing (`VISION-GAZE`)

Korean lettering goes in the empty upper-left corner, and its tail points to the speaker. A reader reads the bubble first, then follows the tail to the face.

- The character SHOULD stand or sit center-right in the panel.
- The character SHOULD face left, face the viewer, or look at a desk prop on the left side, so that a tail from the upper-left bubble reaches the face or mouth.
- The character MUST NOT face right with the back of the head toward the upper-left bubble when the panel has dialogue. If a panel deliberately shows the character turned away, record the reason in the manifest and get a human review.
- Prompts SHOULD say so explicitly, for example `The frog sits center-right, facing left toward the notebook on the left side of the desk.`
- `vision` reports `characterFacing`. A value of `matchesUpperLeftBubble: false` is a `VISION-GAZE` warning, not an error, because a deliberate look at a prop can be correct. A person MUST check each `VISION-GAZE` warning before the panel is published.

## Upright prop text (`VISION-ORIENT`)

- All text on notebooks, cards, printouts and tags MUST read upright for the viewer: horizontal, left to right, rotated at most ±15°.
- Text MUST NOT be drawn upside down (about 180°), for example a notebook written to face the character across the desk.
- Text MUST NOT be drawn sideways (about 90°), for example a vertical hanging tag or a label on a rotated card.
- Prompts SHOULD state the orientation next to the label, for example `an open notebook facing the viewer with "₩30,000,000" written upright`.
- `vision` reports `orientation` (`upright`, `upside_down`, `sideways`) for every visible text token. `upside_down` and `sideways` are `VISION-ORIENT` errors.

## Safety

- If a prompt mentions `laser` or `532 nm`, it MUST also put `laser safety goggles` (or `safety glasses` / `safety goggles`) on the character. The linter applies this to every mention, including a laser that is switched off, because the rule costs one phrase and a missed case teaches an unsafe habit.

## Prompt template

Assemble each panel prompt in this order and keep the fixed phrases verbatim:

```text
Franco-Belgian ligne claire comic panel, clean even-weight ink outline, flat pastel and earth-tone colors, calm unhurried mood.
A green frog engineer with round thin dark glasses, <rolled-sleeve cream button-up shirt | workshop cardigan> and a calm wry smile <action> in a quiet home workshop: <props>.
[If a laser appears: The frog wears laser safety goggles.]
[If text is drawn: Small tags read "<label 1>" and "<label 2>".]
Keep a clean upper-left lettering space of plain cream wall with no objects. 4:3 landscape.
```

Generate with `gemini-3-pro-image-preview` and attach `reference.jpg` as the first image part, before the prompt text:

```json
{
  "contents": [{
    "parts": [
      { "inline_data": { "mime_type": "image/jpeg", "data": "<base64 of reference.jpg>" } },
      { "text": "Match the drawing style, palette and character of the attached reference exactly. Do not copy any text from it. <panel prompt>" }
    ]
  }]
}
```

The API key MUST come from the environment (`GEMINI_API_KEY`) and MUST NOT be written to files, logs or command lines.

## Lint workflow

Run from the repository root. Exit code 0 means pass (warnings allowed), 1 means lint errors, 2 means a usage error or a check that did not run.

```sh
# Before generating: check the storyboard prompts and lettering.
npm run lint:comic -- manifest comic-style/ligne-claire-calm/sample-manifest.json

# After generating: check each panel file or a whole directory.
npm run lint:comic -- image path/to/panel.jpg
npm run lint:comic -- image path/to/panels/

# Optional semantic review (one Gemini call per image; needs GEMINI_API_KEY).
npm run lint:comic -- vision path/to/panel.jpg --expect '₩30,000,000|$415,294'

# Default run: sample manifest + reference image. Add --json for machine-readable output.
npm run lint:comic
npm run test:comic-lint
```

A panel MUST pass `manifest` before generation and `image` after generation. A panel with drawn labels SHOULD also pass `vision`, because only `vision` reads the text inside the image.

## Rule IDs

| Rule | Mode | Fails when |
| --- | --- | --- |
| `SCHEMA-001` | manifest | JSON is invalid or a required field is missing |
| `STYLE-001` | manifest | `styleId` is not `ligne-claire-calm-v1` |
| `STYLE-002` | manifest | a required style concept is missing from the prompt |
| `STYLE-003` | manifest | the prompt contains an off-style token |
| `CHAR-001` | manifest | the prompt lacks the character lock phrases |
| `MOOD-001` | manifest | the prompt contains a banned mood or slapstick token |
| `REF-001` / `REF-002` | manifest | the reference file is missing, or its declared or actual SHA-256 differs from the lock |
| `TEXT-001` | manifest | a label is not a short numeric/unit/model token |
| `TEXT-002` | manifest | the prompt contains Hangul |
| `TEXT-003` | manifest | a quoted string in the prompt is not a declared label |
| `TEXT-004` | manifest | more than 3 labels |
| `TEXT-KRW` | manifest | Korean Won uses K/M/B shorthand (`₩30M`), or `₩` and `원` appear together |
| `SAFE-001` | manifest | laser or 532 nm without safety goggles |
| `KO-001` / `KO-002` / `KO-003` | manifest | Korean line too long, too many lines, or a banned cliché |
| `A11Y-001` | manifest | `alt` text is missing |
| `IMG-MIME` | image | magic bytes do not match the file extension |
| `IMG-SIZE` | image | warning above 500 KB, error above 2.5 MB |
| `IMG-DIM` / `IMG-ASPECT` | image | below 960x720, or aspect outside 1.3333 ± 0.03 |
| `IMG-LUMA` | image | mean luma outside 160–235 |
| `IMG-NEON` | image | more than 2% of pixels are highly saturated |
| `IMG-MONO` | image | colorfulness below 25 or more than 45% near-gray pixels |
| `IMG-INK` | image | dark ink pixels outside 4.5–16% |
| `IMG-FLAT` | image | fewer than 52% of pixels sit in flat fills |
| `IMG-ZONE-LUMA` / `IMG-ZONE-CLUTTER` / `IMG-ZONE-CONTRAST` | image | upper-left lettering zone is dark, busy, or below 4.5:1 against `#1f2937` |
| `VISION-*` | vision | the model scores character, flat fill or mood below 4/5, or finds misspelled text |
| `VISION-ORIENT` | vision | a visible text token is `upside_down` or `sideways` instead of upright (±15°) |
| `VISION-GAZE` | vision | warning: the character does not face the upper-left bubble (`matchesUpperLeftBubble: false`) |

## Calibration

The thresholds were set on 2026-12-08 against `reference.jpg` and five rejected style candidates (Styles A, B, C, D and F, kept outside this repository). All metrics are computed after scaling the image to 1200 px wide.

| Image | Mean luma | High-sat ratio | Colorfulness | Gray ratio | Ink ratio | Flat ratio | Zone std | Zone edge | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A (hatched, gray paper) | 211.0 | 0.0055 | 18.7 | 0.9286 | 0.1107 | 0.4904 | 50.6 | 0.0684 | FAIL: MONO, FLAT, ZONE-CLUTTER |
| B (manga, B/W + red) | 162.6 | 0.0341 | 43.3 | 0.6544 | 0.2099 | 0.2549 | 82.3 | 0.2549 | FAIL: NEON, MONO, INK, FLAT, ZONE-CLUTTER, ZONE-CONTRAST |
| C (navy poster) | 136.3 | 0.2119 | 89.0 | 0.0156 | 0.3487 | 0.1481 | 24.3 | 0.0131 | FAIL: LUMA, NEON, INK, FLAT |
| D (watercolor, calm) | 207.2 | 0.0582 | 42.4 | 0.0001 | 0.0297 | 0.3665 | 22.0 | 0.0346 | FAIL: NEON, INK, FLAT |
| **E (reference)** | 183.0 | 0.0002 | 42.8 | 0.1729 | 0.0712 | 0.7097 | 26.0 | 0.0371 | **PASS** |
| F (pencil wash) | 221.3 | 0.0000 | 12.7 | 0.0025 | 0.0200 | 0.6433 | 1.9 | 0.0000 | FAIL: MONO, INK |

Re-encoded copies of the reference also pass, so compressing a panel for the web does not break the lint: JPEG quality 75 (flat 0.6198), WebP quality 80 (0.6957), 960x720 (0.5941), 1600 px wide (0.6632).

Live `vision` check with `gemini-3.8-flash` on 2026-12-08, run by the coordinating agent (`gemini-2.5-flash` returned HTTP 404 for the key used, so it is no longer the default):

- `reference.jpg`: character 4/5, flatFill 4/5, calmMood 4/5; `VISION-SPELL` flagged "Dilution refrigerstor" (intended "Dilution refrigerator").
- `style-b.jpg` (manga): character 2/5, flatFill 2/5, calmMood 2/5, so it fails all three.
- `style-d-watercolor.jpg` (calm watercolor): character 4/5, calmMood 4/5, flatFill 2/5, so it fails on flatFill only, which matches the pixel lint's `IMG-FLAT` result.

Limits:

- Only one Style E image exists, so the pass band is fitted to one positive. A new, valid Style E panel can fail a threshold. When that happens, review it with `vision` and a person, then widen the threshold in `style-spec.json` and record the new measurement here. Do not widen a threshold to pass a panel that a person rejects.
- Style D (calm watercolor) is the closest negative. Its mean luma, colorfulness and lettering zone fall inside the Style E band. The pixel lint separates it only by texture and line weight: flat ratio 0.3665 against 0.52, ink ratio 0.0297 against 0.045, and warm saturated washes at 0.0582 against 0.02. The flat-fill threshold is also the tightest margin on the positive side (0.5941 for the 960x720 copy).
- The pixel lint cannot judge the character's face, the mood of the pose, or the spelling of drawn text. Only `vision` checks those, and its result depends on the model.

## Changing the style

A new style MUST get a new `styleId`, a new reference image with its own SHA-256, and a new calibration table. Do not edit `ligne-claire-calm-v1` in place, because existing manifests refer to it by id.
