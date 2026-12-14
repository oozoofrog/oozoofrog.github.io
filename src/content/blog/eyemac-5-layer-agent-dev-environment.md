---
title: "Mac mini 한 대를 다섯 층으로 나눈 AI 에이전트 개발 환경"
summary: "메모리 24GiB Mac mini M4 Pro 한 대에서 봇 10개, 코딩 워커, MCP 서버 9개, 로컬 모델 10개를 돌리는 구성을 저장 장치, 툴체인, MCP 브리지, 에이전트 런타임, 오케스트레이션의 다섯 층으로 나눠 설명합니다. 층마다 고른 것과 그 이유, 아직 측정하지 못한 비용을 2026년 12월 14일에 잰 값으로 적었습니다."
date: 2026-12-14 14:30:00 +0900
public: true
categories: [AI, macOS, Development]
tags: [Orca, Paseo, Claude Code, Antigravity, MCP, Xcode, Mac mini]
---

집에 둔 Mac mini M4 Pro 한 대에서 AI 에이전트 봇 10개와 코딩 워커, MCP 서버 9개, 로컬 모델 10개를 돌립니다. 메모리는 24GiB, 내장 SSD는 500GB라서 장비를 늘리는 대신 저장 장치부터 오케스트레이션까지 다섯 층으로 나누고 층마다 지킬 규칙을 정했습니다. 각 층에서 무엇을 골랐는지와 그 이유, 아직 측정하지 못한 비용을 2026년 12월 14일에 잰 값으로 적었습니다.

## 다섯 층과 층마다 정한 규칙

| 층 | 구성 | 이 층의 규칙 |
| --- | --- | --- |
| 1. 저장 장치 | 부팅 SSD, 내장 빌드 SSD, USB 독 SSD 2개 | 연결이 끊길 수 있는 디스크에는 작업 중인 코드를 두지 않음 |
| 2. 툴체인 | Xcode, Swift, Node, Python, Rust, Go | CLI 빌드는 머신 전역 락을 거침 |
| 3. MCP·VM 브리지 | MCP 서버 9개, VM 2대 | 시뮬레이터는 임대한 세션만 씀 |
| 4. 런타임·가드 | Antigravity, Claude Code, 로컬 AI, 훅 | 쿼터 20%·10% 기준, 금지 동작은 도구 호출 전에 차단 |
| 5. 오케스트레이션 | Orca 봇 10개, Paseo | 검토 관문은 봇이 아니라 스킬로 둠 |

## 저장 장치는 연결이 끊길 수 있는지를 먼저 보고 나눴습니다

| 볼륨 | 장치 | 용량 중 사용량 | 용도 |
| --- | --- | --- | --- |
| `eyemac` (`/`) | Thunderbolt 5 NVMe SSD 2TB | 1.8TiB 중 758GiB(42%) | `~/develop`, `~/AI`, `~/VMs`, 에이전트 설정 |
| `InternalFast` | 내장 Apple Fabric NVMe SSD | 41GiB 사용 / 280GiB 여유 (공유 컨테이너 460GiB) | Xcode `DerivedData`, `eyebuild` 산출물 |
| `datas` | USB 독 SATA SSD 480GB | 447GiB 중 115GiB(26%) | 콜드 아카이브, `eyemac` 증분 백업 |
| `medias` | USB 독 SATA SSD 525GB | 489GiB 중 111GiB(23%) | 미디어, 게시한 영상 원본 |

2026년 12월 11일까지는 외장 데이터 볼륨 `eyedisk`가 따로 있었습니다. 에이전트가 작업하는 도중 macOS가 외장 볼륨 접근 권한을 반복해서 물었기 때문에, 데이터를 Thunderbolt 5로 연결한 부팅 SSD 하나로 옮기고 `eyedisk`를 없앴습니다. 코드와 에이전트 설정 폴더에는 `.metadata_never_index` 파일을 두어 Spotlight 색인에서 뺐습니다. 워커가 파일을 대량으로 쓰는 동안 색인 작업이 디스크와 CPU를 같이 쓰지 않게 하려는 설정입니다.

내장 SSD는 비상용 macOS인 `Macintosh HD`와 APFS 컨테이너를 나눠 쓰고, 남은 공간은 `InternalFast` 볼륨으로 만들어 빌드에만 씁니다. 빌드의 쓰기 부하가 부팅 볼륨으로 가지 않고, 백업할 양도 그만큼 줄어듭니다.

`datas`와 `medias`는 USB 독에 꽂은 SATA SSD입니다. 이 독은 가끔 연결이 끊어집니다. 그래서 작업 중인 코드와 데이터베이스, 빌드 트리를 두 디스크에 두지 않는다는 규칙을 모든 에이전트가 읽는 전역 규칙 문서 `~/.agents/COMMON_RULES.md`에 적었습니다.

## 툴체인은 한 대에 모두 두고 빌드 순서는 락으로 정합니다

Apple 플랫폼 빌드는 Xcode 27.3과 Swift 6.4.4를 씁니다. Node v26.15.0, Python 3.15.3(uv 0.13.6), Rust(Cargo 1.94.1), Go 1.27.3도 같은 Mac에 설치했고, 멀티 에이전트 IDE인 Orca에 등록한 로컬 저장소는 91개입니다.

여러 워커가 동시에 빌드를 시작하면 24GiB 메모리와 같은 디스크를 두고 경합합니다. 그래서 CLI 빌드는 `eyebuild`라는 래퍼로 통일했습니다. `eyebuild`는 머신 전역 빌드 락을 잡은 뒤에 빌드하고, 산출물을 소스 트리가 아닌 `/Volumes/InternalFast/build`에 씁니다. Xcode 프로젝트는 Xcode MCP로 먼저 열고, 서명 빌드처럼 MCP로 처리하지 못하는 경우에만 `eyebuild`를 씁니다.

## MCP 서버 9개가 에이전트와 기기·VM을 잇습니다

에이전트가 iPhone, 시뮬레이터, macOS 앱 화면, 웹 페이지, VM을 다룰 때는 MCP(Model Context Protocol, 에이전트가 외부 도구를 호출하는 규격) 서버를 거칩니다.

| 분류 | 서버 | 역할 |
| --- | --- | --- |
| Apple 빌드·코드 | `xcode` | Xcode의 MCP 브리지(`mcpbridge`)로 빌드, 테스트, 프리뷰 |
| | `swift-intelligence` | SourceKit 기반 심볼·참조 검색 |
| | `remotedebug` | 실제 iPhone에 Debug 빌드 설치, 크래시 로그 수집 |
| 화면·웹 | `gesturehub` | 시뮬레이터와 실기기의 제스처·접근성 트리, 세션마다 부팅한 시뮬레이터 1대 임대 |
| | `mac-cu` | Mac Pilot. macOS 앱 UI 자동화와 단계별 안내 |
| | `browserhub` | 데스크톱 웹 자동화 |
| 시스템·VM | `aistats` | CPU·메모리·프로세스 트리, 에이전트 세션과 고아 프로세스 감시 |
| | `gmail-multi` | 여러 메일 계정 검색·읽기 |
| | `vmpal` | Ubuntu·Fedora VM 관리 |

Ubuntu VM은 해외 직구 조사를 Mac 본체에서 떼어 놓기 위해 두었습니다. Fedora VM은 Swift 2.2·3.0 시절 코드를 검증할 때 씁니다. Apple 공식 Xcode 브리지 등 일부를 제외한 상당수 MCP 서버와 `eyebuild`, `bot-sync` 같은 보조 CLI는 직접 만들었습니다. 원격 접속은 Tailscale과 Orca Mobile Relay로 하고, 비밀값 사용이나 권한 상승은 RemoteSudo로 다른 기기에서 승인합니다. RemoteDebug, RemoteSudo, Mac Pilot, BrowserHub가 원격 승인 경계를 나눈 과정은 별도 글에서 다룹니다.

## 런타임은 두 공급자와 로컬 AI로 줄였습니다

에이전트 런타임은 Gemini 모델을 쓰는 Antigravity(`agy` 1.5.30)와 Claude Code(v2.1.346) 두 가지입니다. Orca 봇 10개 중 9개와 워커 오케스트레이터인 Paseo 코디네이터는 Antigravity로 돌립니다. 코드 수정, 조사, 빌드, 테스트를 맡는 워커는 Claude Code로 띄우고, 작업 난이도에 따라 Sonnet, Opus, Fable 모델을 고릅니다.

OpenAI Codex도 워커로 쓰던 시기가 있었지만 지금은 작업 흐름에서 뺐습니다. 라우팅 대상을 Gemini, Claude, 로컬 AI로 줄이려는 결정이었고, 전역 규칙에도 Codex를 실행하지 말라고 적었습니다.

공급자가 둘이 되면서 일을 나누는 기준은 두 풀의 주간 잔여량이 되었습니다. 워커를 띄우기 전에 `orca account list --json`, `paseo usage`, `agy usage`로 잔여량을 확인합니다. 한 풀의 잔여량이 20% 이하이면 그 풀에서 워커 여러 개를 병렬로 띄우지 않습니다. 10% 이하이고 다른 풀에 여유가 있으면 그 풀에서는 새 워커를 띄우지 않습니다. 간단하지 않은 변경은 Claude가 만든 결과를 Antigravity가 검증하고, 반대 방향도 같은 방식으로 검증합니다.

클라우드를 거치지 않아도 되는 미디어 작업은 `~/AI`의 로컬 AI 스튜디오가 맡습니다. Apple Silicon에서 도는 모델 10개가 음성 인식, 음성 변환, 음악, 이미지, 영상, 번역, 텍스트 생성 작업을 나눠 맡습니다.

## 반드시 지킬 규칙은 도구 호출 전에 훅이 막습니다

모든 봇과 워커가 읽는 전역 규칙은 `~/.agents/COMMON_RULES.md` 한 파일이고, 공유 스킬은 `~/.agents/skills`에 34개, `~/.claude/skills`에 36개가 있습니다. 규칙 문서는 에이전트가 읽고 따를 때만 효과가 있습니다. `PreToolUse` 훅은 에이전트가 도구를 호출하기 직전에 실행되므로, 규칙을 읽지 않은 에이전트의 호출도 막습니다. 지금 훅이 막는 동작은 다음과 같습니다.

- 비밀값 원문 읽기(`guard-secrets.py`)
- XcodeGen·Tuist 사용과 `*.pbxproj` 수동 편집(`guard-xcode-project.py`)
- 지원하지 않는 모델 조합의 Paseo 실행(`guard-paseo-launch.py`)
- 예전 서브에이전트 도구 이름 사용(`guard-subagent-tools.py`)
- 예산을 잡지 않은 시뮬레이터 부팅(`sim-budget-gate.sh`)

## 봇은 15개에서 10개로 줄이고 검토는 스킬로 옮겼습니다

오케스트레이션은 Orca(v1.4.308)와 Paseo(v0.21.1)가 나눠 맡습니다. Orca는 역할별로 상주하는 봇과 일정·이벤트 자동화를 돌리는 멀티 에이전트 IDE입니다. Paseo에서는 Gemini 4 Neon을 쓰는 Antigravity 코디네이터가 일을 나누고, Claude 워커들이 각자 git worktree에서 병렬로 작업합니다.

Orca에는 지금 봇 10개와 자동화 16개가 있고, 자동화는 모두 켜져 있습니다. 봇은 개발(오케스트레이션과 기술 자문, App Store 배포), 콘텐츠(유튜브, 쇼츠, 블로그와 단행본, 한국어 교열 검수), 커뮤니티(홍보, 질문 답변), 조사(외부 콘텐츠 분석, VM 안에서 하는 직구 조사) 역할로 나뉩니다.

정리하기 전의 봇은 15개였습니다. 정리하지 않은 봇 폴더도 7개 남아 있었습니다. 다른 봇의 결과물을 검토하기만 하던 관문 봇은 `swift-evolution-audit`, `korean-editorial-desk` 같은 스킬로 바꿨습니다. 이제 결과물을 만든 봇이 같은 세션에서 이 스킬을 불러 검토 기준을 바로 적용합니다. 역할이 겹치는 봇은 합쳤습니다. 입문자용 단행본을 쓰던 봇은 2026년 12월 10일 블로그 봇에 합쳤습니다.

봇끼리 알아야 하는 맥락은 `bot-sync`가 비공개 GitHub 저장소에 커밋해서 나눕니다. 여러 봇이 같은 파일을 동시에 고치지 않도록 파일 락을 걸고, 커밋 전에 비밀키가 섞였는지 검사합니다.

## 한계와 남은 비용

- 다섯 층을 한꺼번에 최대로 돌렸을 때의 메모리 경합은 측정하지 않았습니다. 로컬 언어 모델, 시뮬레이터, Claude 워커 여러 개, VM이 동시에 24GiB를 나눠 쓰는 상황의 벤치마크가 없습니다.
- USB 독이 얼마나 자주 끊기는지 기록하지 않았습니다.
- MCP 서버 9개, `PreToolUse` 훅 5개, Antigravity 플러그인 39개는 런타임이나 Xcode 버전이 바뀔 때마다 호환성을 다시 확인해야 합니다. 이 유지 작업에 드는 시간은 재지 않았습니다.
- 디스크 통합, Codex 제외, 봇 정리의 이유는 규칙 문서와 작업 기록에 남은 내용입니다. 결정 전후를 비교한 측정은 없습니다.

## 다시 쓸 수 있는 원칙 세 가지

1. 디스크는 속도보다 연결이 끊길 수 있는지로 먼저 나눕니다. 끊길 수 있는 디스크에는 백업과 아카이브만 둡니다.
2. 여러 에이전트가 같이 쓰는 빌드와 시뮬레이터에는 락이나 임대를 둡니다. 순서는 에이전트의 판단이 아니라 도구가 정하게 합니다.
3. 어기면 되돌리기 어려운 규칙은 문서에만 적어 두지 않고 도구 호출 전에 실행되는 훅으로 막습니다.
