---
title: "AIStats에서 Cydeck으로: 순수 Metal 전환으로 HUD CPU를 줄이고 Stats v3.1.4와 따로 잰 결과"
summary: "Mac 하드웨어 모니터 AIStats의 이름을 Cydeck으로 바꾼 이유와 v1.0.0의 외부 장치 칸을 정리했습니다. Swiftal 0.5.0·0.6.0으로 화면을 순수 Metal로 옮겨 HUD CPU를 68.2% 줄였고, Stats v3.1.4와 서로 끈 상태에서 15초씩 잰 결과 메뉴 막대만 켠 Cydeck의 CPU 평균은 0.73%, Stats는 4.21%였습니다. 측정하지 않은 항목도 따로 적었습니다."
cover:
  src: /assets/images/posts/aistats-to-cydeck/cydeck-app-icon.webp
  alt: Cydeck 앱 아이콘
date: 2026-12-15 12:00:00 +0900
public: true
categories: [macOS, Metal, AI]
tags: [Cydeck, AIStats, Swiftal, Metal, MCP, Benchmark, Stats]
---

*언어: [**한국어**](/blog/aistats-to-cydeck-stats-benchmark/) · [English](/blog/aistats-to-cydeck-stats-benchmark-en/) · [日本語](/blog/aistats-to-cydeck-stats-benchmark-ja/)*

AIStats는 Mac 하드웨어 상태를 메뉴 막대에 보여 주고, 같은 정보를 AI 코딩 에이전트에게 로컬 MCP 서버로 전달하는 앱입니다. `v0.9.0`에서 X-Ray HUD를 켜 두면 CPU를 18~20% 썼고, 저는 렌더링 엔진 Swiftal을 `0.5.0`과 `0.6.0`으로 올리며 화면을 순수 Metal로 옮겼습니다. 그 뒤 Stats `v3.1.4`와 서로 끈 상태에서 15초씩 재 보니, 메뉴 막대만 켠 Cydeck의 CPU 평균은 0.73%로 Stats의 4.21%보다 83% 낮았습니다. 이름은 그 사이에 Cydeck으로 바꿨고, 최신 릴리스는 [`v1.0.0`](https://github.com/oozoofrog/cydeck/releases/tag/v1.0.0), 소개 페이지는 [oozoofrog.dev/cydeck](https://oozoofrog.dev/cydeck/)에 있습니다.

## AIStats를 Cydeck으로 바꾸고 v1.0.0에 외부 장치 칸 6개를 넣었습니다

이름을 바꾼 이유는 혼동입니다. `AIStats`라는 이름은 [`exelban/stats`](https://github.com/exelban/stats)의 포크나 흔한 AI 대시보드로 오해받을 수 있었습니다. 실제 앱은 순수 Metal로 그리는 X-Ray HUD와 테두리 없는 CRT 패널을 갖춘 하드웨어 모니터입니다. 그래서 사이버덱(Cyberdeck)에서 따온 **Cydeck**을 새 이름으로 정했습니다. 저장소도 `oozoofrog/aistats`에서 [`oozoofrog/cydeck`](https://github.com/oozoofrog/cydeck)으로 옮겼습니다. 라이선스는 MIT이고, 앱은 모든 데이터를 로컬에서만 처리하며 원격 측정을 보내지 않습니다.

`v1.0.0`에는 외부 장치를 한눈에 보여 주는 Ripperdoc Implants Bay가 들어 있습니다. 메인 패널의 임플란트 탭이 외부 장치를 6개 칸으로 나눠 보여 줍니다. 칸 이름은 `TB5 DOCK`, `OPTICS`, `AUDIO`, `STORAGE`, `LINK`, `UPLINK`입니다. 장치 탐지는 IOKit, CoreGraphics, CoreAudio, FileManager만 쓰므로 macOS 개인정보 권한 관리(TCC) 요청 창이 뜨지 않습니다. 터미널에서는 `cydeck devices`로 같은 목록을 볼 수 있습니다. AI 코딩 에이전트는 로컬 MCP 도구 `get_external_devices`로 같은 정보를 받습니다. 이 MCP 서버는 `get_system_stats`, `get_top_processes` 같은 도구도 제공하고, 응답 하나를 `4 KiB` 이내로 제한해 에이전트의 토큰 사용량을 줄입니다.

앱 UI는 영어와 한국어를 모두 지원합니다. 지역화 키는 306개이고, 패널 폭 320pt~440pt에서 두 언어의 화면 구성이 같습니다.

<figure class="screen-figure">
  <img src="/assets/images/posts/aistats-to-cydeck/concept-b-flow-mockup.webp" alt="내부 시안 Concept B의 디자인 목업. HUD에서 메인 패널로 넘어가는 4단계 전환을 보여 줍니다. 왼쪽부터 작은 막대 형태의 Minimal Strip, 팬 그림이 들어간 X-Ray HUD, Internal 탭의 메인 패널, Implants 탭의 Ripperdoc Bay 4단계가 같은 CPU·GPU·MEM 칸을 공유하며 커지는 모습입니다. 패널 아래쪽에는 Cydeck v0.11.2라는 표기가 보입니다." width="1520" height="920" loading="lazy" decoding="async" />
  <figcaption>HUD에서 메인 패널로 같은 요소를 공유하며 넘어가는 4단계 전환을 설계할 때 만든 디자인 목업(내부 시안 Concept B)입니다. 바닥글의 버전은 <code>v0.11.2</code>이며, <code>v1.0.0</code> 실행 화면을 캡처한 이미지가 아닙니다.</figcaption>
</figure>

<figure class="screen-figure">
  <div class="screen-figure__pair">
    <img src="/assets/images/posts/aistats-to-cydeck/panel-normal.webp" alt="한국어 UI의 메인 패널 내부 구조 탭. 가운데 Mac mini 단면 그림을 CPU 23%, GPU 46%, 네트워크, 메모리 61%, 디스크, 전원 22W 칸이 둘러싸고, 아래에 CPU 상세와 프로세스 목록이 있습니다." width="760" height="1520" loading="lazy" decoding="async" />
    <img src="/assets/images/posts/aistats-to-cydeck/panel-implants.webp" alt="한국어 UI의 메인 패널 임플란트 탭. 가운데 I/O MATRIX 6 LINKED 표시를 TB5 DOCK, OPTICS, AUDIO, STORAGE, LINK, UPLINK 6개 칸이 둘러싸고, 아래에 선택한 TB5 DOCK의 상세와 프로세스 목록이 있습니다." width="760" height="1520" loading="lazy" decoding="async" />
  </div>
  <figcaption>패널 폭 380pt에서 그린 검증 렌더입니다. 왼쪽은 내부 구조 탭, 오른쪽은 임플란트 탭입니다. 수치와 장치 이름은 테스트용 고정 데이터이고, 프로세스 목록 맨 위의 긴 이름 프로세스는 테스트용 합성 프로세스입니다.</figcaption>
</figure>

## v0.9.0의 HUD는 CPU를 19.8% 썼고, 원인은 매 프레임 글자 모양 계산이었습니다

측정 장비는 Apple M4 Pro(12코어: 8P + 4E), macOS 27.2.1입니다. 이 글의 모든 수치는 이 한 대에서 쟀습니다.

`v0.9.0`(Swiftal `0.4.1`)에서 X-Ray HUD를 켜면 CPU를 18~20% 썼습니다. HUD를 켠 상태로 `top`을 10초 동안 보면 평균 19.8%, 중앙값 18.5%였고, 1시간 누적 평균은 6.73%였습니다. 같은 시간에 AI 에이전트의 `mcp` 서버 프로세스 11개는 대기 상태에서 CPU 0.0%였습니다. 에이전트가 쓰는 서버보다 그 상태를 보여 주는 HUD가 CPU를 더 많이 쓴 셈입니다. 이 결과를 보고 렌더링 구조를 바꾸기로 했습니다.

프로파일러는 원인 2가지를 가리켰습니다. 첫째, HUD는 60Hz마다 장면 전체를 무효화하고 다시 그렸습니다. 둘째, 프레임마다 CoreText로 글자 모양을 다시 계산했습니다. 렌더링 샘플 411개 중 302개가 `GlyphAtlas.prepare`에서, 172개가 `CTLineCreateWithAttributedString`에서 나왔습니다.

## Swiftal 0.5.0의 GPURotor와 글리프 캐시로 HUD CPU가 68.2% 줄었습니다

Swiftal `0.5.0`에서 2단계를 적용했습니다. 1단계는 `GPURotor`입니다. 팬 날개처럼 회전만 하는 요소를 레이아웃 없이 GPU에서 돌립니다. 2단계는 CoreText 결과와 `GlyphAtlas`를 캐시해 같은 글자를 다시 계산하지 않게 한 변경입니다.

Release 빌드 3가지를 번갈아 5회씩 실행해 비교했습니다. 매 실행은 3초 예열 뒤 10초 동안 `proc_pid_rusage`로 값을 읽었습니다. `before_60`은 변경 전 60Hz입니다. `after_gpu_60`은 변경 후 같은 60Hz입니다. `after_gpu_30`은 기본 적응형 주기로, 팬만 도는 대기 상태는 30Hz, 과부하 불꽃 효과가 나올 때는 60Hz로 그립니다.

| 지표 | `before_60` | `after_gpu_60` | 변화 | `after_gpu_30` | 변화 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 전체 CPU | 15.41% | 7.41% | -51.9% | 4.90% | -68.2% |
| 사용자 CPU | 9.00% | 2.81% | -68.8% | 1.75% | -80.6% |
| 명령어 (M inst/s) | 311.6 | 88.9 | -71.5% (3.5×) | 59.2 | -81.0% (5.3×) |
| 웨이크업 (/s) | 146.9 | 90.8 | -38.2% | 45.8 | -68.8% |

같은 60Hz에서도 전체 CPU가 51.9% 줄었습니다. 기본 설정인 적응형 주기에서는 68.2% 줄었습니다. 이 표의 `before_60` 15.41%는 앞에서 본 `top` 평균 19.8%와 측정 도구와 구간이 다르므로 두 값을 직접 비교하지 않습니다.

화면 없이 프레임 비용만 재는 `--bench-overlay`도 번갈아 5회 실행했습니다. 장면 전체를 다시 만드는 경로는 프레임당 0.123 ms에서 0.018 ms로 6.8배 빨라졌습니다. 레이아웃 없는 `GPURotor` 경로는 프레임당 0.0054 ms로, 변경 전보다 22.8배 빠르고 시간은 95.6% 줄었습니다. 이 경로의 레이아웃 패스와 재구성 횟수는 모두 0이었고, `gpu-only` 비율은 100%였습니다.

변경 후 `sample`로 5초 동안 수집하자 처음 찾은 병목 5곳 `GlyphAtlas`, `CTLineCreate`, `makeCTFont`, `tickMotion`, `SwiftalEngine.drain`의 샘플이 모두 0개였습니다.

## Swiftal 0.6.0에서 메인 패널도 순수 Metal로 옮기고, 닫으면 0 bytes로 비웁니다

Swiftal `0.6.0`에서는 HUD뿐 아니라 메인 패널 전체를 순수 Metal로 그리게 했습니다. HUD와 패널은 `SwiftalMetalContext` 하나를 공유합니다. 화면을 숨기면 그 컨텍스트가 다시 만들 수 있는 리소스를 모두 해제합니다.

`--bench-panel`로 메인 패널 60프레임을 그린 결과는 다음과 같습니다.

| 장면 | main | layout | encode | GPU | 레이아웃 패스 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ambient | 0.0260 ms | 0.0000 ms | 0.0313 ms | 1.3145 ms | 0 |
| CRT burst | 0.0240 ms | 0.0000 ms | 0.0343 ms | 0.5650 ms | 0 |

두 장면 모두 레이아웃 시간이 0.0000 ms이고 레이아웃 패스가 0회입니다.

패널을 100회 열고 닫는 회귀 테스트도 추가했습니다. 매번 닫은 직후 공유 Metal 컨텍스트의 재생성 가능 리소스가 0 bytes로 돌아갔습니다. 확인한 값은 `atlasBytes: 0`, `intermediateTextureBytes: 0`, `geometryBufferBytes: 0`, `glyphBufferBytes: 0`, `streamBufferBytes: 0`, `activeRendererCount: 0`입니다. 테스트 중 추적한 재생성 가능 리소스의 최댓값은 1,603,952 bytes였습니다.

CPU 사용률이 100%일 때도 애니메이션이 멈추지 않게 했습니다. `HighLoadPolicy`는 무거운 프로세스 표 스캔만 2초, 4초, 6초 간격으로 늦춥니다. GPU 애니메이션은 `MetalFrameDriver`가 `.userInteractive` 우선순위의 디스플레이 링크 전용 스레드에서 구동합니다. `MainActor`를 150ms 동안 막은 테스트에서 메인 스레드 콜백은 0회였고, 그 사이에 프레임 9개가 끝까지 그려졌습니다.

## 메뉴 막대만 켠 상태에서 Cydeck은 Stats v3.1.4보다 CPU를 83% 덜 썼습니다

비교 대상은 같은 범주의 오픈 소스 앱인 [Stats](https://github.com/exelban/stats) `v3.1.4`입니다. 측정 장비는 앞과 같은 Apple M4 Pro(12코어), macOS 27.2.1입니다. 한 앱을 잴 때는 다른 앱을 완전히 종료했습니다. 예열 뒤 `top`, `ps`, `footprint`로 1초 간격 샘플 15개를 모았습니다.

이 측정은 이름을 바꾸기 직전 버전인 `v0.10.0`에서 실행했습니다. 엔진은 Swiftal `0.6.0`으로, 현재와 같습니다.

| 지표 (단독 15초 측정) | **Cydeck (메뉴 막대만, HUD 끔)** | **Stats v3.1.4 (메뉴 막대만)** | **Cydeck (X-Ray Metal HUD 30 FPS 켬)** |
| --- | ---: | ---: | ---: |
| **CPU 평균** *(1 core = 100%)* | **0.73%** | 4.21% | 5.05% |
| **CPU 중앙값** | **0.70%** | 3.80% | 5.00% |
| **CPU 범위 (최소–최대)** | **0.0% – 2.0%** | 2.3% – 7.3% | 3.5% – 6.7% |
| **Physical Footprint (`footprint`)** | **46 MB** | 74 MB | 160 MB *(Graphics ~102 MB)* |
| **Malloc 힙 (Large + Small)** | **40 MB** *(29 + 11 MB)* | 60 MB *(29 + 31 MB)* | 46 MB *(29 + 17 MB)* |
| **RSS (`ps`)** | **105 MB** | 141 MB | 122 MB |
| **컨텍스트 스위치 (CSW/s)** | **47.8 /s** | 286.5 /s | 900.9 /s |
| **스레드** | **7 – 8** | 9 – 11 | 9 |

메뉴 막대만 켠 상태를 1:1로 비교하면 Cydeck의 CPU 평균은 0.73%, Stats는 4.21%입니다. Cydeck이 5.74배(표의 반올림 전 15샘플 평균 기준) 적게 썼고, 차이는 83%입니다. Physical Footprint는 46 MB와 74 MB로 28 MB, 38% 작았습니다. 컨텍스트 스위치는 초당 47.8회와 286.5회로 6.0배 적었습니다.

X-Ray HUD를 30 FPS로 계속 켜 두면 Cydeck은 GPU 팬 날개, Liquid Glass, 1초 간격 하드웨어 센서를 계속 갱신합니다. 이 상태의 CPU 평균은 5.05%로, 메뉴 막대만 켠 Stats보다 0.84퍼센트포인트 높습니다. Malloc 힙은 46 MB로 Stats의 60 MB보다 여전히 작습니다. Physical Footprint는 160 MB로 커지며, 그중 약 102 MB가 Graphics 영역입니다. 이 영역은 Metal과 CoreAnimation의 그래픽 표면이고, HUD와 패널을 닫으면 해제됩니다. 닫은 뒤 공유 Metal 컨텍스트가 0 bytes로 돌아가는 것은 앞의 100회 열고 닫기 테스트에서 확인했습니다.

두 앱 모두 `Malloc Large`에 29 MB 영역이 있습니다. 이 영역은 앱 코드가 아니라 macOS가 공통으로 할당하는 영역으로 관찰했습니다.

## 측정하지 않은 것

- 패널이나 팝오버를 연 상태의 최대 사용량은 Cydeck과 Stats 모두 측정하지 않았습니다.
- 이름을 바꾼 뒤의 `v1.0.0`으로 Stats 비교를 다시 실행하지 않았습니다. `v1.0.0`의 외부 장치 탐지는 메인 패널이 보일 때만 4초 간격으로 실행되고, 패널을 숨기거나 닫으면 멈춥니다. 그래서 메뉴 막대만 켠 경로와 HUD만 켠 경로의 동작은 `v0.10.0`과 같습니다.
- Stats는 처음에 `v3.1.0`에서 내장 `hdiutil` 자동 업데이트(`v3.1.0 → v3.1.4`)를 하다가 멈췄습니다. 그래서 업데이트가 끝나 안정된 `v3.1.4`를 12초 예열한 뒤 쟀습니다.
- 측정 장비는 Apple M4 Pro(12코어), macOS 27.2.1 한 대입니다. Intel Mac과 다른 Apple Silicon 칩에서는 측정하지 않았습니다.

## Homebrew 명령 한 줄로 v1.0.0을 설치합니다

[`v1.0.0`](https://github.com/oozoofrog/cydeck/releases/tag/v1.0.0)은 `arm64 + x86_64` Universal 빌드입니다. DMG는 Apple Developer ID로 서명했고, 공증을 두 번 받은 뒤 공증 티켓을 붙였습니다(staple).

```sh
brew install --cask oozoofrog/tap/cydeck && open -a Cydeck
cydeck install claude-code   # or codex, antigravity, claude-desktop, cursor, all
cydeck devices
```

`cydeck install`은 지정한 에이전트에 로컬 MCP 서버를 등록합니다. `cydeck devices`는 임플란트 탭과 같은 외부 장치 목록을 터미널에 출력하고, `--json`을 붙이면 JSON으로 출력합니다.

- 소스 코드: [github.com/oozoofrog/cydeck](https://github.com/oozoofrog/cydeck)
- 소개 페이지: [oozoofrog.dev/cydeck](https://oozoofrog.dev/cydeck/)
- 렌더링 엔진: [Swiftal](https://github.com/oozoofrog/Swiftal) `v0.6.0`, 백그라운드에서 레이아웃을 계산하는 순수 Swift Metal UI DSL
