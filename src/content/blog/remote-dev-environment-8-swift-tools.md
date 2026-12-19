---
title: "iPhone에서 집 Mac으로 앱을 설계·검증·설치하기까지: 8개 자체 Swift 도구로 엮은 5계층 원격 개발 환경"
summary: "집에 둔 Mac mini M4 Pro 한 대와 iPhone으로 Apple 앱을 원격 설계·테스트·관찰·승인·설치하려고, 에이전트 하나에 넓은 권한을 주지 않고 직접 만든 Swift 도구 8개를 공동 설계·라이브 UI, 에이전트 조작, 빌드·OTA 설치, 하드웨어 텔레메트리, 신뢰·비밀의 5계층으로 나눴습니다. 계층을 나눈 이유, 포트·프로토콜 연결, 공유 전송 라이브러리 Swiftail, 아직 측정하지 않은 항목을 정리했습니다."
date: 2026-12-19 12:00:00 +0900
public: true
categories: [AI, macOS, iOS]
tags: [Swiftal, Design Studio, Mac Pilot, GestureHub, BrowserHub, RemoteDebug, Cydeck, RemoteSudo, Swiftail, MCP]
---

*언어: [**한국어**](/blog/remote-dev-environment-8-swift-tools/) · [English](/blog/remote-dev-environment-8-swift-tools-en/) · [日本語](/blog/remote-dev-environment-8-swift-tools-ja/)*

집에 켜 둔 Mac mini M4 Pro 한 대로 macOS와 iOS 앱을 만들고, 밖에서는 iPhone으로 작업을 지시하고 결과를 확인합니다. 실제로 자주 막힌 곳은 코드 수정보다 디자인 검토, 시뮬레이터 테스트, 민감한 작업 승인, 실기기 설치였습니다. 저는 이 일을 에이전트 하나에 넓은 권한으로 맡기지 않고, 직접 만든 Swift 도구 8개와 공유 암호화 전송 라이브러리 Swiftail을 5개 계층에 나눠 배치했습니다. 계층 구성도, 실제 포트·프로토콜·MCP 연결, 계층마다 경계를 둔 이유, 아직 측정하지 않은 한계를 차례로 정리하겠습니다.

## 에이전트 하나에 권한을 몰지 않고 5계층과 8개 도구로 나눴습니다

모든 일을 에이전트 하나와 큰 도구 하나에 맡기면 처음 설정은 간단합니다. 대신 그 도구 하나가 화면 조작, 비밀 값 읽기, 기기 설치 승인까지 모두 할 수 있게 됩니다. 에이전트가 실수하거나 잘못된 지시를 받았을 때 피해 범위를 줄이려면, 할 수 있는 일을 도구 단위로 나누고 사람이 직접 승인해야 하는 지점을 따로 떼어 내야 했습니다. 그래서 맡은 책임을 기준으로 5개 계층을 정했습니다.

이 5계층은 [Mac mini 한 대를 다섯 층으로 나눈 AI 에이전트 개발 환경](/blog/eyemac-5-layer-agent-dev-environment/)의 다섯 층과 나누는 기준이 다릅니다. 그 글은 저장 장치, 툴체인, MCP 브리지, 에이전트 런타임, 오케스트레이션처럼 무엇이 하드웨어의 어디에서 실행되는지를 기준으로 나눴습니다. 이 글의 5계층은 에이전트와 사람이 각각 무엇을 할 수 있는지를 기준으로 나눕니다.

<figure class="tech-diagram">
  <div class="tech-diagram__scroll" tabindex="0">
    <svg viewBox="0 0 960 640" role="img" aria-label="왼쪽은 사람이 쓰는 iPhone, 오른쪽은 집의 Mac mini M4 Pro(24 GiB)입니다. Mac에는 위에서부터 5개 계층이 있습니다. L1 공동 설계·라이브 UI는 Design Studio와 Swiftal, L2 에이전트 조작은 Mac Pilot, GestureHub, BrowserHub, L3 빌드·OTA 설치·검토는 RemoteDebug, L4 하드웨어 텔레메트리는 Cydeck, L5 신뢰·비밀·원격 승인은 RemoteSudo입니다. 맨 아래의 Swiftail 0.1.4 공유 암호화 전송은 L1, L3, L5의 도구에 내장되어 있습니다. iPhone과 각 계층은 포트 4747→4748과 4749, 에이전트를 거치는 채팅, itms-services, 포트 4751, 포트 49583과 RFB 3.8로 연결됩니다. L5는 사람만 승인하는 계층입니다." fill="#1f1f1f" font-size="16">
      <defs><marker id="rdev-arrow-ko" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#1f1f1f"/></marker></defs>
      <rect width="960" height="640" fill="#fbf7ee"/>
      <text x="32" y="44" font-size="22" font-weight="700">iPhone에서 집의 Mac mini로</text>
      <rect x="32" y="70" width="180" height="510" rx="26" fill="#fffdf6" stroke="#1f1f1f" stroke-width="2"/>
      <text x="122" y="100" text-anchor="middle" font-size="18" font-weight="700">iPhone (사람)</text>
      <g fill="#f1eadc" stroke="#1f1f1f" stroke-width="1.5"><rect x="44" y="118" width="156" height="50" rx="10"/><rect x="44" y="196" width="156" height="50" rx="10"/><rect x="44" y="274" width="156" height="50" rx="10"/><rect x="44" y="352" width="156" height="50" rx="10"/><rect x="44" y="430" width="156" height="50" rx="10"/></g>
      <g font-size="14" text-anchor="middle"><text x="122" y="148">디자인 원격 조작</text><text x="122" y="226">채팅으로 작업 지시</text><text x="122" y="304">OTA 설치 · 검토</text><text x="122" y="382">Cydeck 화면 중계</text><text x="122" y="460">승인 · Face ID</text></g>
      <rect x="330" y="70" width="600" height="510" rx="18" fill="none" stroke="#1f1f1f" stroke-width="2"/>
      <text x="350" y="100" font-size="18" font-weight="700">Mac mini M4 Pro · 24 GiB</text>
      <g stroke="#1f1f1f" stroke-width="1.5"><rect x="350" y="110" width="560" height="66" rx="10" fill="#fffdf6"/><rect x="350" y="188" width="560" height="66" rx="10" fill="#fffdf6"/><rect x="350" y="266" width="560" height="66" rx="10" fill="#fffdf6"/><rect x="350" y="344" width="560" height="66" rx="10" fill="#fffdf6"/><rect x="350" y="422" width="560" height="66" rx="10" fill="#f3dfb4"/></g>
      <g font-size="17" font-weight="700"><text x="366" y="138">L1 공동 설계 · 라이브 UI</text><text x="366" y="216">L2 에이전트 조작</text><text x="366" y="294">L3 빌드 · OTA 설치 · 검토</text><text x="366" y="372">L4 하드웨어 텔레메트리</text><text x="366" y="450">L5 신뢰 · 비밀 · 원격 승인</text></g>
      <g font-size="15"><text x="366" y="162">Design Studio · Swiftal</text><text x="366" y="240">Mac Pilot · GestureHub · BrowserHub</text><text x="366" y="318">RemoteDebug · 페어링은 사람이 승인</text><text x="366" y="396">Cydeck</text><text x="366" y="474">RemoteSudo · 승인은 사람만</text></g>
      <g fill="#d5e1e8" stroke="#7f97a8" stroke-width="1.5"><rect x="790" y="130" width="104" height="26" rx="13"/><rect x="790" y="286" width="104" height="26" rx="13"/><rect x="790" y="442" width="104" height="26" rx="13"/></g>
      <g font-size="14" text-anchor="middle"><text x="842" y="148">Swiftail</text><text x="842" y="304">Swiftail</text><text x="842" y="460">Swiftail</text></g>
      <g font-size="14" text-anchor="end" fill="#56675e"><text x="894" y="226">대상별 FIFO 큐</text><text x="894" y="382">응답 최대 4 KiB</text></g>
      <rect x="350" y="506" width="560" height="56" rx="10" fill="#d5e1e8" stroke="#7f97a8" stroke-width="1.5"/>
      <text x="630" y="530" text-anchor="middle" font-size="16" font-weight="700">Swiftail 0.1.4 · 공유 암호화 전송</text>
      <text x="630" y="551" text-anchor="middle" font-size="14">RemoteDebug · RemoteSudo · Design Studio에 내장</text>
      <g stroke="#1f1f1f" stroke-width="2" marker-start="url(#rdev-arrow-ko)" marker-end="url(#rdev-arrow-ko)"><line x1="202" y1="143" x2="348" y2="143"/><line x1="202" y1="221" x2="348" y2="221" stroke-dasharray="6 6"/><line x1="202" y1="299" x2="348" y2="299"/><line x1="202" y1="377" x2="348" y2="377"/><line x1="202" y1="455" x2="348" y2="455"/></g>
      <g font-size="13" text-anchor="middle"><text x="275" y="135">4747→4748 · 4749</text><text x="275" y="213">에이전트 경유</text><text x="275" y="291">itms-services</text><text x="275" y="369">4751</text><text x="275" y="447">49583 · RFB 3.8</text></g>
      <text x="32" y="614" font-size="14" fill="#56675e">Swiftail 표시: 그 계층의 도구에 Swiftail 내장 · 점선: 에이전트를 거치는 경로 · 노란 칸: 사람만 승인하는 계층</text>
    </svg>
  </div>
  <figcaption>5개 계층과 iPhone 쪽 접점입니다. 연결선 위의 표기는 포트 번호나 프로토콜이며, Swiftail 표시가 붙은 계층의 도구는 Swiftail을 내장해 같은 암호화 전송을 씁니다.</figcaption>
</figure>

| 계층 | 도구 | 버전 | 맡은 일 | 에이전트 쪽 접점 |
| --- | --- | --- | --- | --- |
| L1 공동 설계·라이브 UI | Design Studio | `v0.3.0` | 디자인 공동 설계, 디자인 환경 컴파일, 린터 | `sync-check`, `lint` |
| L1 공동 설계·라이브 UI | Swiftal | `v0.22.0` | 백그라운드 레이아웃 Metal UI, `SwiftalPreview` | Swift 패키지 |
| L2 에이전트 조작 | Mac Pilot (`mac-cu`) | `v3.2.0` | Mac 데스크톱 앱 AX 조작 | MCP 도구 4개 |
| L2 에이전트 조작 | GestureHub | `v2.3.0` | 시뮬레이터·실기기 멀티터치 | MCP 도메인 도구 8개 |
| L2 에이전트 조작 | BrowserHub | `1.0.0` 이전 | 브라우저 엔진 통합 | `browser` 도구 |
| L3 빌드·OTA 설치·검토 | RemoteDebug | `v0.2.0-87` | Debug 빌드 OTA 설치, 검토 탭 | MCP 도구 19개, `rd` |
| L4 하드웨어 텔레메트리 | Cydeck | `v1.15.0` | 하드웨어 모니터, Metal HUD | MCP 도구 14개 |
| L5 신뢰·비밀·원격 승인 | RemoteSudo | `v0.7.0` | 비밀 값 중개, 원격 승인, 원격 화면 | MCP 도구 15개 |
| 공유 전송 | Swiftail | `0.1.4` | 순수 Swift tailnet 노드 | L1·L3·L5 도구에 내장 |

두 이름이 비슷하므로 먼저 구분하겠습니다. **Swiftal**은 SwiftUI 스타일 DSL로 화면을 선언하고 Metal로 그리는 macOS UI 키트입니다. **Swiftail**은 Tailscale의 tailnet 노드를 순수 Swift로 구현한 네트워크 라이브러리입니다. 이 글에서 Swiftal은 화면을 그리는 도구이고, Swiftail은 기기 사이의 암호화 전송을 맡는 라이브러리입니다.

embedded Go `tsnet`을 Swiftail로 바꾸기로 한 과정은 [33일 연대기](/blog/remote-mac-ai-trust-and-swiftail/)에 있습니다. Cydeck의 벤치마크 방법은 [AIStats에서 Cydeck으로](/blog/aistats-to-cydeck-stats-benchmark/)에 적었습니다. 이 글은 두 글이 다루지 않은 전체 구성과 도구 사이의 연결을 다룹니다.

## 공동 설계·라이브 UI 계층은 디자인 결정을 파일로 고정하고 Mac 화면을 iPhone으로 보냅니다

[Design Workbench](https://github.com/oozoofrog/design-workbench)의 Design Studio(`v0.3.0`)는 디자이너가 아닌 제가 에이전트와 함께 서비스 전용 디자인 환경을 정하는 Mac·iPad·iPhone 앱입니다. Swift 6만으로 만들었고, Node.js와 npm 의존성이 없으며 localhost HTTP 서버도 열지 않습니다. Mac 앱은 프로젝트 파일을 프로세스 안에서 직접 읽기 때문에 원격 접근에 열리는 로컬 포트가 하나 줄어듭니다.

공동 설계는 4단계입니다. Specimen에서 시안을 비교하고, `dw-draft://` 스킴으로 `WKWebView`에 실제 콘텐츠가 들어간 HTML 시안을 띄웁니다. 그다음 SceneKit 3D 단계를 거쳐 Figma급 벡터 Canvas(`.dwcanvas`, `.design-env/canvas.json`)에서 다듬습니다. 결정을 확정하면 Studio가 `PRODUCT.md`, `DESIGN.md`, W3C DTCG 형식의 `tokens.json`과 `tokens.3d.json`, CSS·Tailwind v4, SwiftUI와 `Assets.xcassets`, Three.js·RealityKit용 토큰, 프로젝트 전용 에이전트 스킬을 컴파일합니다. 결정적 린터(`sync-check`, `lint`)는 코드가 확정한 토큰을 따르는지 검사해 어긋나면 막습니다. BrowserHub의 메뉴 바 앱도 이미 이 린터로 토큰을 검사합니다.

화면은 [Swiftal](https://github.com/oozoofrog/Swiftal) `v0.22.0`으로 그립니다. 뷰 평가와 레이아웃은 `swiftal.layout` 직렬 큐에서 처리하므로 메인 스레드는 레이아웃을 계산하지 않습니다. 일반 도형은 인스턴스 기반 Metal SDF 우버 셰이더 하나로 그리고, 실시간 측정값은 `GPURingStream`으로 GPU 버퍼에 바로 넣습니다. README에 실린 벤치마크는 Apple M4 Pro, macOS 27.2.1에서 `-c release`로 빌드해 그리드 셀 10,000개를 즉시 생성한 결과입니다.

| 구현 (셀 10,000개) | 메인 스레드 | 전체 | 비고 |
| --- | ---: | ---: | --- |
| Swiftal | 0.022 ms | 8.04 ms | 1 draw/frame, GPU 0.602 ms, 파이프라인 3,819 FPS |
| AppKit/CALayer | 35.069 ms | 35.07 ms | |
| SwiftUI | 440.685 ms | 440.69 ms | |

Swiftal `0.16.0`부터 들어간 `SwiftalPreview`는 Mac에서 실행 중인 Swiftal 화면을 iPhone으로 보내고, iPhone의 터치 입력을 그 화면으로 돌려보냅니다. Design Studio `v0.3.0`은 Mac과 iPhone 양쪽에서 이 기능을 씁니다. Design Studio의 프로젝트와 캔버스 동기화는 iPhone으로 Mac의 QR 코드를 한 번 스캔해 포트 `4747`로 페어링한 뒤, Swiftail tailnet 포트 `4748`로 주고받습니다. 이 방식에는 iOS VPN 확장이 필요 없습니다. 이미 신뢰한 iPhone의 원격 요청은 RemoteSudo가 포트 `4749`로 보내는 페어링 초대를 거칩니다. 그래서 밖에서도 디자인 시안을 iPhone으로 직접 만져 보고 고칠 점을 남길 수 있습니다.

## 에이전트 조작 계층은 Mac 앱, Apple 기기, 브라우저를 도구 3개로 나눕니다

조작 대상마다 입력 경로와 위험이 다릅니다. Mac 앱은 접근성(AX) API로, 시뮬레이터와 실기기는 Xcode와 같은 입력 경로로, 웹 페이지는 브라우저 엔진으로 다룹니다. 세 경로를 도구 하나에 넣으면 그 도구의 권한이 세 영역 전체로 넓어지므로 도구를 3개로 나눴습니다. 세 도구는 백그라운드 우선 실행, 대상별 FIFO 큐, 사람만 처리하는 경계라는 원칙을 공유합니다.

### Mac Pilot은 Mac 데스크톱 앱만 조작합니다

[Mac Pilot](https://github.com/Froloth/mac-pilot)(`mac-cu` `v3.2.0`, GPL-3.0)의 MCP 도구는 `get_app_state`, `act`, `browser`, `tutor` 4개입니다. 입력은 AX로 백그라운드에서 먼저 시도합니다. `InputSafety`는 사람이 조작을 넘겨받으면 에이전트 입력을 멈추고, `Esc`를 2번 누르면 비상 정지합니다. `ElementGuard`와 AX 재확인(readback)으로 입력 대상과 결과를 확인합니다.

Mac Pilot은 외부 텔레메트리를 보내지 않습니다. `v3.0.0`에서 OpenAI `decide` 도구와 `verify` 인자를 뺐습니다. OS 보안 화면, 시스템 설정, 자격 증명 시트, RemoteSudo의 Mac UI는 입력 전에 거부합니다. `tutor`는 직접 누르거나 입력하지 않고, 사람이 따라 할 위치만 화면에 표시합니다. 원격 승인은 Apple 서명 빌드에서만 RemoteSudo를 거쳐 받습니다. 로컬 컴패니언 프로세스와는 단방향 Companion Protocol v1(`companion-v1.sock`)으로 통신합니다. 시뮬레이터와 기기 조작은 Mac Pilot `v2.0.0`에서 GestureHub로 분리했고, Mac Pilot `v2.3.0`에서 자동 인계를 더했습니다.

### GestureHub는 Xcode 시뮬레이터와 실제 Apple 기기를 맡습니다

[GestureHub](https://github.com/Froloth/GestureHub)(`v2.3.0`, GPL-3.0, macOS 26 이상)는 Xcode 시뮬레이터, 실제 Apple 기기, 본(bone) 31개로 접히는 3D `iPhone Duo` 스테이지를 다룹니다. `iPhone Duo`의 라이브 화면은 0.05 ms 제로 카피로 갱신합니다. 시뮬레이터의 2손가락 제한을 넘어 최대 10손가락 멀티터치를 보낼 수 있습니다.

테스트 반복에 쓰는 기능도 들어 있습니다. CPU 0%로 시뮬레이터를 `freeze`/`thaw`하는 데 10 ms 미만이 걸리고, APFS CoW 스냅숏으로 상태를 되돌립니다. Mach-O `LC_UUID` 기반 설치 캐시는 5 ms 미만이고, Vision OCR로 글자를 찾아 0.26초에 탭합니다. 프록시 없이 `URLSession` 응답을 바꾸는 목(mock), Speedscope 형식 CPU 프로파일러, HIG 기준 `ax audit`, Safari 없이 `WKWebView`를 검사하는 인스펙터, `SensorReplay` SDK도 있습니다. MCP v2는 도메인 도구 8개로 묶여 있어 기존 도구 41개보다 도구 스키마가 48% 작습니다. Web Hub(`gesturectl serve`)와 `gesturectl-remote`로 브라우저나 다른 OS에서도 조작할 수 있습니다.

### BrowserHub는 브라우저 경로를 한곳으로 옮기는 중입니다

[BrowserHub](https://github.com/Froloth/BrowserHub)(GPL-3.0)는 `docs/agent-browser-plan` 브랜치에서 `mac-cu`의 브라우저 경로 3개(`apple_events`, `extension`, `devtools`)와 `FrolothBrowser`를 합치고 있습니다. `FrolothBrowser`에서는 `automated_chrome` 엔진, `@eN` 스냅숏 참조, 사람이 조작권을 가져가는 `t`/`h` 전환, 네이티브 픽셀 포털 `ABPortal`을 가져왔습니다. `chromium`과 `webkit` 엔진은 실험 단계입니다. 데몬 하나가 엔진마다 FIFO 쓰기 큐를 두고, `Runtime.enable`은 호출하지 않습니다. 메뉴 바 앱의 토큰은 Design Workbench 린터로 검사합니다. 아직 `1.0.0` 전이라 README도 그때까지는 `mac-cu`의 `browser` 도구를 쓰라고 안내합니다.

## 빌드·설치와 하드웨어 관찰은 RemoteDebug와 Cydeck이 나눠 맡습니다

[RemoteDebug](https://github.com/oozoofrog/remotedebug)(`v0.2.0-87`, MIT)는 Mac 메뉴 바 앱과 iPhone·iPad 유니버설 앱 2개(`RemoteDebugPhone`, `RemoteDebugVPN`)로 구성됩니다. 에이전트가 Mac에서 Debug 빌드를 게시하면 iPhone 앱이 `itms-services`로 OTA 설치합니다. 앱에 내장한 Swiftail과 자동 VPN이 이 설치 경로를 엽니다. iPhone과 Mac이 같은 Wi-Fi에 있으면 Bonjour(`_remotedebug._tcp`)로 서로를 찾고, 공개 키를 핀으로 고정한 TLS 1.3으로 직접 연결합니다.

에이전트 쪽 접점은 README 기준 MCP 도구 19개와 `rd` CLI입니다. 제 환경에 실제로 연결된 MCP 스키마에는 `remotedebug_feedback_checklist`와 `remotedebug_feedback_issue`가 더해져 21개가 있습니다. 페어링 승인은 사람만 할 수 있습니다. 키를 담지 않은 초대 링크와 6자리 확인 코드를 쓰고, 신뢰한 기기에서 승인할 때는 Face ID, Touch ID 또는 기기 암호를 요구합니다. 에이전트는 대기 중인 요청을 조회하거나 거절할 수 있지만 확인 코드는 받지 못합니다.

새 빌드 알림은 APNs 인라인 동작으로 받습니다. README는 이 동작을 실제 iPhone에서 확인했다고 적고 있습니다. `RemoteDebugFeedback`은 진단 정보를 암호화한 `.afdiag` 파일로 Mac에 전달합니다. iPhone의 **검토** 탭은 에이전트가 올린 초안에서 사람이 고른 체크리스트와 선택지를 Mac 에이전트에게 돌려보냅니다. 회신은 Mac 루프백 주소로만 가는 Webhook으로 전달하고, 사람 대신 결정하는 도구는 에이전트에게 주지 않습니다.

[Cydeck](https://github.com/oozoofrog/cydeck)(`v1.15.0`, MIT, 이전 이름 AIStats)은 Swiftal `0.22.0`의 순수 Metal로 그리는 하드웨어 모니터입니다. `INTERNAL` 단면 화면, TCC 권한 요청이 없는 외부 장치 칸 6개(`IMPLANTS`), `SCAN`·`TRACE`·`ORPHAN` 화면이 있습니다. 고아 프로세스 종료는 UI에서 사람이 확인해야 실행됩니다. `cydeck mcp`는 로컬 MCP 도구 14개를 제공합니다. 응답 하나는 최대 4 KiB이고, `since` 커서를 넘기면 바뀐 값만 돌려주므로 에이전트가 같은 상태를 반복해서 읽어도 토큰 사용량이 덜 늘어납니다. Metal 화면은 Design Studio와 RemoteSudo를 거쳐 iPhone으로 중계합니다(`--cydeck-relay`, 포트 `4751`).

Stats `v3.1.4`와 비교한 결과는 [이전 글](/blog/aistats-to-cydeck-stats-benchmark/)에 있습니다. 이름을 바꾸기 전 Swiftal `0.6.0` 기반 버전과 Stats를 각각 15초씩 단독 실행해 재 보니, 메뉴 바만 켠 Cydeck은 CPU 0.73%와 Physical Footprint 46 MB, Stats는 CPU 4.21%와 Physical Footprint 74 MB였습니다. `v1.0.0` 이후 버전으로는 이 비교를 다시 하지 않았습니다.

## 신뢰 경계 계층은 RemoteSudo가 승인을 모으고 Swiftail이 전송을 맡습니다

[RemoteSudo](https://github.com/Froloth/RemoteSudo)(`v0.7.0` 빌드 66, MIT, 이전 이름 `kc-secret`, `FrolothRemote`)는 CLI `remote-sudo`와 `kc-secret` 2개를 제공합니다. MCP 도구 15개는 모두 비밀 값을 평문으로 돌려주지 않습니다. `kc-secret run` 브로커는 비밀 값을 넣어 명령을 실행하고, 출력에 나온 값은 `[REDACTED]`로 가립니다. CLI와 데몬은 `LOCAL_PEERTOKEN`과 `SecCodeCopyGuestWithAttributes`로 상대 프로세스를 확인합니다.

Mac이 잠기면 캐시한 키를 지웁니다(Zero-Key-When-Locked). 잠긴 상태에서 원격 승인이 오면 승인한 기기가 요청 항목의 키만 RFC 9180 HPKE로 봉인해 Mac에 보냅니다. 승인은 Any-One-Device-Wins 방식입니다. `RemoteSudoMac`, `RemoteSudoIOS`, 단독으로 실행되는 `RemoteSudoWatch`, FIDO2 WebAuthn 패스키 세션에 승인 요청을 동시에 보내고, 가장 먼저 도착한 유효한 결정을 채택합니다. 요청은 CloudKit Private DB와 내장 Swiftail P2P로 전달합니다. 에이전트에게는 기한이 있는 capability lease로 권한을 빌려주고, 외부 사람에게는 일회용 E2EE Sealed Drop으로 값을 전달합니다.

원격 화면은 Tailscale 위의 RFB 3.8 ARD로 봅니다. 원격 디스플레이 해상도는 TCP `49583`으로 바꿉니다. 이 요청은 페어링한 키로 서명해야 하고, 30초 안에 유지 확정을 하지 않으면 원래 해상도로 돌아갑니다. Mac Pilot의 원격 승인, Design Studio(`4749`)와 Cydeck(`4751`)의 페어링·중계, Xcode MCP 폴더 접근 같은 호스트 게이트 승인도 모두 RemoteSudo를 거칩니다. 승인 창구가 하나이므로 사람이 확인할 화면도 하나입니다.

### Swiftail은 세 도구가 함께 쓰는 암호화 전송 라이브러리입니다

[Swiftail](https://github.com/oozoofrog/Swiftail)(`0.1.4`, BSD-3-Clause)은 Swift 6 strict concurrency로 작성했고 서드파티 패키지와 C 코드를 쓰지 않습니다. Noise ts2021, WireGuard, DERP, STUN/disco, `SwiftailNetstack`, `utun`, MagicDNS, ACME DNS-01, Tailnet Lock을 모두 Swift로 구현했습니다. RemoteDebug, RemoteSudo `v0.7.0`, Design Studio `v0.3.0`이 이 라이브러리를 내장해 같은 암호화 메시 전송을 씁니다. Go `tsnet`에서 Swiftail로 옮긴 결정과 그 뒤의 측정은 [33일 연대기](/blog/remote-mac-ai-trust-and-swiftail/)에 있습니다.

| 포트·이름 | 전송 방식 | 관련 도구 | 용도 |
| --- | --- | --- | --- |
| `4747`→`4748` | Swiftail, 일회용 QR 페어링 | Design Studio | QR 스캔 후 프로젝트·캔버스 통신 |
| `4749` | RemoteSudo 페어링 초대 | Design Studio | 신뢰한 iPhone의 원격 요청 |
| `4751` | RemoteSudo 중계 (`--cydeck-relay`) | Cydeck, Design Studio | Cydeck Metal 화면 중계 |
| TCP `49583` | 페어링 키 서명 | RemoteSudo | 디스플레이 해상도 전환, 30초 미확정 시 자동 복귀 |
| RFB 3.8 (ARD) | Tailscale | RemoteSudo | 원격 화면 |
| `_remotedebug._tcp` | Bonjour, 핀 고정 TLS 1.3 | RemoteDebug | 같은 Wi-Fi 직접 연결 |
| `itms-services` | Swiftail, 자동 VPN | RemoteDebug | Debug 빌드 OTA 설치 |
| `companion-v1.sock` | 로컬 Unix 소켓, 단방향 | Mac Pilot | Companion Protocol v1 |
| 루프백 Webhook | Mac 루프백 주소만 | RemoteDebug | 검토 탭 결정 회신 |

## 아직 측정하지 않은 것과 한계

- BrowserHub는 아직 `1.0.0` 전이고 `docs/agent-browser-plan` 브랜치에서 기능을 옮기는 중입니다. README는 `1.0.0`이 나올 때까지 `mac-cu`의 `browser` 도구를 쓰라고 안내합니다.
- Swiftail `0.1.4`는 1.0 이전 버전이고, 독립적인 사람 보안 전문가의 감사를 받지 않았습니다. 2026년 11월 17일에 AI 보조 리뷰를 마쳤을 뿐입니다.
- Cydeck과 Stats `v3.1.4`의 비교(0.73%·46 MB 대 4.21%·74 MB)는 이름을 바꾸기 전 Swiftal `0.6.0` 기반 버전을 15초씩 단독 실행해 잰 값입니다. `v1.15.0`을 포함한 `v1.0.0` 이후 버전은 Stats와 다시 비교하지 않았습니다.
- Swiftal의 셀 10,000개 벤치마크(메인 스레드 0.022 ms)는 Apple M4 Pro, macOS 27.2.1에서 `-c release`로 잰 README의 단일 장비 결과입니다. 다른 앱과 다른 하드웨어에서 같은 프레임 시간을 보장하지 않습니다.
- RemoteDebug README는 자동 VPN 켜기·끄기, 같은 네트워크 직접 연결의 일부 항목, 두 iOS 앱(`RemoteDebugPhone`·`RemoteDebugVPN`) 사이의 VPN 전환을 실제 iPhone에서 아직 확인하지 않은 항목으로 표시합니다. APNs 인라인 동작은 실제 iPhone에서 확인했습니다.
- 메모리 24 GiB인 M4 Pro에서 도구 8개를 모두 동시에 실행할 때의 전체 메모리, iPhone 배터리 소모, 엔드투엔드(end-to-end) 지연 시간은 측정하지 않았습니다.

## 다른 환경에도 옮길 수 있는 경계 규칙 3가지

1. 조작 대상마다 도구를 나눕니다. 대상마다 입력 경로와 위험이 다르므로 한 도구의 권한이 다른 대상으로 넓어지지 않게 합니다. 같은 대상을 여러 에이전트가 쓰면 대상별 FIFO 큐로 순서를 정합니다.
2. 승인과 페어링은 사람의 기기에서만 끝나게 합니다. 에이전트는 요청을 만들고 대기 목록을 읽을 수 있지만, 확인 코드를 받거나 승인을 대신할 수는 없게 합니다. RemoteDebug의 6자리 확인 코드와 RemoteSudo의 Any-One-Device-Wins 승인이 이 규칙을 따릅니다.
3. 에이전트가 받는 값의 형태와 크기를 도구가 제한합니다. 비밀 값은 평문 대신 lease와 `[REDACTED]` 출력으로, 하드웨어 상태는 4 KiB 상한과 `since` 델타로 전달합니다.
