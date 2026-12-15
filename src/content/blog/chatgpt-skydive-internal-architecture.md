---
title: "ChatGPT 앱 속 macOS 26 전용 별관, Skydive 내부 구조를 열어 보았습니다"
summary: "Mac용 ChatGPT 앱 번들 안에는 macOS 26 이상에서만 실행되는 네이티브 Swift 앱 Skydive가 들어 있습니다. 설치된 파일만 정적으로 분석해 Electron 호스트, Skydive.app, 샌드박스 안의 SkydiveHelper가 N-API 모듈·Unix 도메인 소켓·XPC로 연결되는 방식을 확인했습니다. 실시간 전송, 화면 캡처, 접근성 트리, 입력 제어, Liquid Glass UI, 권한 안내로 나뉜 여섯 계층을 정리했고, 네트워크 트래픽과 런타임 성능은 측정하지 않았습니다."
date: 2026-12-15 19:30:00 +0900
public: true
categories: [macOS, AI]
tags: [ChatGPT, Skydive, Electron, Swift, XPC, WebRTC, Accessibility, Metal, Static Analysis]
---

Mac용 ChatGPT 앱 폴더 안에는 `Skydive.app`이라는 앱이 하나 더 들어 있습니다. 화면을 보고 음성이나 텍스트 지시로 Mac을 조작하는 기능을 맡은 앱입니다. 이 앱이 어떻게 만들어졌는지 궁금해서 2026년 12월 15일에 이 Mac의 `/Applications/ChatGPT.app`을 열어 보았습니다.

방법은 정적 분석입니다. 프로그램을 실행하지 않고 설치된 파일만 읽어서 구조를 알아내는 방법입니다. `Info.plist`, `codesign -d --entitlements`, `otool -L`, 실행 파일의 심볼과 문자열, `app.asar` 안의 JavaScript 번들, 함께 들어 있는 `.metal` 셰이더 파일을 확인했습니다. 네트워크 패킷을 잡거나 실행 중인 앱의 동작을 추적하지는 않았습니다. 그래서 아래 내용은 파일에 적힌 이름과 설정으로 확인할 수 있는 범위까지입니다.

## 1. 앱 안에 앱이 세 개 들어 있습니다

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-1-three-apps.jpg" alt="햇살이 드는 아침 작업실의 나무 책상 위에 세 겹으로 자른 단면 모형이 놓여 있습니다. 짙은 회색 바깥 상자에는 ChatGPT, 그 안의 반투명 유리 상자에는 Skydive라고 적혀 있고, 옆에 떨어진 크림색 이름표에는 Hyperdrive, 창살이 달린 작은 초소에는 Helper라고 적혀 있습니다. 개구리가 놋쇠 확대경을 들고 몸을 앞으로 기울인 채 호기심 어린 미소를 짓고 있습니다." width="1344" height="756" loading="lazy" decoding="async" />
<figcaption>바깥 상자 ChatGPT, 유리 상자 Skydive, 작은 초소 Helper</figcaption>
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>ChatGPT 앱을 열었더니 안에 앱이 또 들어 있습니다.</p>
<p>바깥은 Electron 앱이고, 안쪽 <code>Skydive</code>는 Swift로 만든 네이티브 앱입니다.</p>
<p>옆의 <code>Hyperdrive</code> 이름표는 Skydive의 예전 코드명입니다.</p>
</div>

바깥의 `ChatGPT.app`은 Electron 앱입니다. Electron은 HTML과 JavaScript로 만든 화면을 Chromium 브라우저 엔진과 Node.js 위에서 데스크톱 앱처럼 실행하는 프레임워크입니다. 이 앱의 번들 ID는 `com.openai.codex`이고, 화면 코드를 묶은 `app.asar`와 `webview.asar`, 명령줄 도구 `codex-cli`가 함께 들어 있습니다.

`Contents/Resources/Skydive.app`은 성격이 다른 앱입니다. 실행 파일은 Swift로 빌드한 Mach-O 파일 하나이고 크기는 18.2 MB입니다. Mach-O는 macOS가 실행 파일과 라이브러리를 저장하는 형식입니다. 호스트 앱은 macOS 13.0부터 실행되지만 Skydive는 `LSMinimumSystemVersion`이 `26.0`이어서 macOS 26 이상에서만 실행됩니다.

같은 폴더에는 `Hyperdrive.app`도 있는데, 실제 앱이 아니라 `Skydive.app`을 가리키는 심볼릭 링크입니다. 설정을 옮기는 JavaScript 코드에도 `"Open Hyperdrive"`를 `"Open Skydive"`로, `"Stop Hyperdrive"`를 `"Stop Skydive"`로 바꾸는 매핑이 남아 있습니다.

세 번째 앱은 `Skydive.app/Contents/SharedSupport/SkydiveHelper.app`입니다. 255 KB짜리 작은 Swift 프로그램이고 Dock에 아이콘을 띄우지 않습니다(`LSUIElement = true`). 로그인할 때 자동으로 실행되도록 LaunchAgent로 등록되어 있습니다.

세 앱의 App Sandbox 설정은 서로 다릅니다. App Sandbox는 앱이 접근할 수 있는 파일과 기기를 macOS가 정한 범위로 제한하는 보안 장치입니다. 호스트 앱과 Skydive는 샌드박스를 끈 상태이고, 항상 실행되는 SkydiveHelper만 샌드박스를 켠 상태입니다.

| 앱 | 번들 ID | 버전 | 최소 macOS | 형태 | App Sandbox |
| --- | --- | --- | --- | --- | --- |
| `ChatGPT.app` | `com.openai.codex` | `26.1212.21740` | 13.0 | Electron(Owl) | 꺼짐 |
| `Skydive.app` | `com.openai.sky.dive` | `26.1213.1002518` | 26.0 | Swift 실행 파일 18.2 MB | 꺼짐 |
| `SkydiveHelper.app` | `com.openai.sky.dive.agent` | 확인하지 않음 | 확인하지 않음 | Swift 실행 파일 255 KB | 켜짐 |

Skydive가 사용자에게 보여 주는 권한 설명 문구는 두 가지입니다. 마이크 권한에는 `"Skydive uses your mic so you can control your Mac with your voice."`, 화면 권한에는 `"Skydive looks at your screen to help you use your Mac."`라고 적혀 있습니다.

<details class="vn-details">
<summary>정적 분석 원문 근거 보기</summary>
<ul>
<li>호스트: <code>/Applications/ChatGPT.app</code>, <code>CFBundleIdentifier</code> <code>com.openai.codex</code>, 버전 <code>26.1212.21740</code>(빌드 <code>41015</code>), <code>LSMinimumSystemVersion</code> <code>13.0</code></li>
<li>런타임: Electron / Owl, <code>owl-electron-app.json</code>의 <code>codex-apps/electron</code></li>
<li>번들 자원: <code>app.asar</code> 29.2 MB, <code>webview.asar</code> 436.6 MB, <code>codex-cli</code> <code>0.178.0-alpha.5</code>, <code>Contents/Resources/native/sky.node</code> 1.4 MB(Swift 모듈 <code>SkyNative</code>)</li>
<li>호스트 entitlements: App Sandbox 꺼짐, App Groups <code>2DC432GLL2.com.openai.codex.notifications</code>, <code>2DC432GLL2.com.openai.sky.CUAService</code></li>
<li>Skydive: <code>Contents/Resources/Skydive.app</code>, <code>CFBundleIdentifier</code> <code>com.openai.sky.dive</code>, 버전 <code>26.1213.1002518</code>, 커밋 <code>8669f6d18f21afd95f8c96c3555a3cce6f89c687</code>, <code>LSMinimumSystemVersion</code> <code>26.0</code></li>
<li>Skydive 실행 파일: <code>Contents/MacOS/Skydive</code> 18.2 MB</li>
<li>Skydive entitlements: App Sandbox 꺼짐, App Group <code>2DC432GLL2.com.openai.sky.Skydive</code>, <code>apple-events</code>, <code>audio-input</code></li>
<li>코드명 링크: <code>Contents/Resources/Hyperdrive.app -&gt; Skydive.app</code></li>
<li>SkydiveHelper: <code>Skydive.app/Contents/SharedSupport/SkydiveHelper.app</code>, <code>CFBundleIdentifier</code> <code>com.openai.sky.dive.agent</code>, 255 KB, <code>LSUIElement = true</code>, App Sandbox 켜짐</li>
<li>LaunchAgent: <code>Contents/Library/LaunchAgents/SkydiveHelper.plist</code>, <code>MachServices</code> <code>com.openai.sky.dive.agent</code>, <code>RunAtLoad = true</code>, 비정상 종료 시 <code>KeepAlive</code></li>
</ul>
</details>

## 2. 세 앱은 통로 세 개로 연결됩니다

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-2-secret-passages.jpg" alt="작업실 책상 위 도면 보드에 바깥 상자, 유리 방, 초소를 잇는 통로 세 개가 그려져 있습니다. 따뜻한 놋쇠 다리에는 sky.node, 열쇠 그림이 붙은 밀폐된 청회색 공기 관에는 settings.sock, 키캡에서 창살 달린 유리창을 지나는 세이지색 초인종 선에는 XPC라고 적혀 있습니다. 개구리가 만년필을 턱 가까이 대고 생각에 잠긴 채 엷게 웃고 있습니다." width="1344" height="756" loading="lazy" decoding="async" />
<figcaption>놋쇠 다리 sky.node, 공기 관 settings.sock, 초인종 선 XPC</figcaption>
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>세 앱이 서로 연락하는 통로가 세 개 있습니다.</p>
<p>공기 관에는 열쇠가 달려 있어서 토큰이 없으면 들어올 수 없습니다.</p>
<p>초소에서 나온 초인종 선은 단축키가 눌렸을 때 본체로 신호를 보냅니다.</p>
</div>

통로를 보기 전에 Skydive가 켜지는 조건부터 확인했습니다. `app.asar`의 `.vite/build/early-bootstrap-916-*.js` 코드는 macOS 버전이 26 이상이고 Statsig 게이트 `codex-app-skydive`가 켜져 있을 때만 Skydive를 사용합니다. Statsig는 기능을 사용자 그룹별로 켜고 끄는 기능 플래그 서비스입니다.

`SkydiveSupportsWorkspaceLaunch`가 `true`이면 호스트 앱은 Skydive를 `<userData>/skydive/Skydive.app`으로 복사한 뒤 서명을 검사합니다. `codesign --verify --deep --strict`로 앱 안의 모든 코드가 서명 이후 바뀌지 않았는지 확인하고, 코드 디렉터리 해시(cdhash)와 Apple 팀 ID `2DC432GLL2`가 기대한 값과 같은지도 대조합니다. 업데이트는 `update-if-idle`과 `--retire-agent` 옵션으로 Skydive가 쉬고 있을 때만 진행합니다.

첫 번째 통로는 `sky.node`입니다. N-API 모듈이라서 Electron의 JavaScript 코드가 Swift 코드를 직접 호출할 수 있습니다. N-API는 Node.js가 C, C++, Swift 같은 언어로 만든 네이티브 모듈을 불러올 때 쓰는 인터페이스입니다. 이 모듈은 Swift 모듈 `SkyNative`로 만들어졌습니다. 그 안에 Skydive 프로세스를 실행하고 다시 여는 함수, 메뉴 막대 항목, 맨 앞 창 정보 조회, 보조 키 입력 감지, 떠 있는 작은 창(PIP)을 다루는 코드가 있습니다.

두 번째 통로는 `/tmp/codex-skydive-*/settings.sock`라는 Unix 도메인 소켓입니다. Unix 도메인 소켓은 같은 컴퓨터 안의 프로세스끼리 파일 경로 하나를 주소로 삼아 데이터를 주고받는 통로이고, 네트워크를 거치지 않습니다. ChatGPT 앱이 이 소켓을 열고 기다리고, Skydive가 32바이트 무작위 값을 16진수로 적은 토큰(`SKYDIVE_SETTINGS_TOKEN`)을 제시해야 연결이 인증됩니다. 메시지는 NDJSON 형식으로 오갑니다. NDJSON은 JSON 객체를 한 줄에 하나씩 이어서 보내는 형식입니다. 이 통로로 런처 상태, 단축키와 모델 속도 설정, 계정 정보, 업데이트 준비 신호가 오갑니다.

세 번째 통로는 SkydiveHelper와 Skydive 사이의 XPC 연결입니다. XPC는 macOS에서 프로세스끼리 메시지를 주고받는 애플의 프로세스 간 통신 방식입니다. 샌드박스 안의 SkydiveHelper가 Carbon 전역 단축키 API로 런처 단축키를 감시하다가, 단축키가 눌리면 XPC로 Skydive 본체에 신호를 보냅니다. 전역 단축키 감시는 권한이 작은 샌드박스 앱에 맡기고, 화면과 입력을 다루는 본체와 XPC로 나눈 구성입니다.

| 통로 | 연결하는 앱 | 방식 | 오가는 내용 |
| --- | --- | --- | --- |
| `sky.node` | ChatGPT 앱의 JavaScript ↔ Swift 코드 | N-API 네이티브 모듈 | 프로세스 실행, 메뉴 막대, 맨 앞 창, 보조 키, PIP |
| `settings.sock` | ChatGPT 앱 ↔ Skydive | Unix 도메인 소켓, 토큰 인증, NDJSON | 런처 상태, 설정, 계정, 업데이트 준비 |
| XPC | SkydiveHelper ↔ Skydive | `NSXPCConnection`, LaunchAgent | 전역 단축키 신호 |

<details class="vn-details">
<summary>정적 분석 원문 근거 보기</summary>
<ul>
<li>게이트: <code>.vite/build/early-bootstrap-916-*.js</code>, macOS <code>&gt;= 26</code>, Statsig 게이트 <code>codex-app-skydive</code></li>
<li>스테이징: <code>SkydiveSupportsWorkspaceLaunch = true</code>일 때 <code>&lt;userData&gt;/skydive/Skydive.app</code>, <code>codesign --verify --deep --strict -R=cdhash H"&lt;cdhash&gt;"</code>, 팀 ID <code>2DC432GLL2</code>, <code>update-if-idle</code>, <code>--retire-agent</code></li>
<li><code>sky.node</code>(<code>SkyNative</code>): <code>runningNativeApp</code>, <code>openNativeApp</code>, <code>reopenNativeApp</code>, <code>spawnManagedNativeApp</code>, <code>StatusItemController</code>, <code>CGWindow</code>, <code>ModifierCaptureSession</code>, <code>RemoteHostedPIPContentService</code>, <code>PIPStack*</code></li>
<li>소켓: <code>/tmp/codex-skydive-*/settings.sock</code>, 토큰 <code>SKYDIVE_SETTINGS_TOKEN</code>(32바이트 무작위 값의 16진수 표기)</li>
<li>NDJSON 런처 상태: <code>visible</code>, <code>working</code>, <code>returning</code>, <code>closed</code></li>
<li>NDJSON 설정: <code>launcherShortcut</code>, <code>stopShortcut</code>, <code>modelSpeed</code></li>
<li>NDJSON 계정 전달: <code>userID</code>, <code>accountID</code>, 업데이트 확인 <code>agent-ready</code></li>
<li>XPC: <code>NSXPCListener</code>, <code>NSXPCConnection</code>, Mach 서비스 <code>com.openai.sky.dive.agent</code></li>
<li>단축키: <code>SkydiveSupport.CarbonHotKey</code>, <code>SkydiveShortcutAgent</code>, <code>SkydiveShortcutClient</code>, <code>KeyboardShortcuts_toggleLauncher</code></li>
</ul>
</details>

## 3. 듣고 보고 읽는 부분은 WebRTC, 화면 캡처, 접근성 트리가 맡습니다

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-3-eyes-and-ears.jpg" alt="책상 위 설계도 거치대에 세 칸짜리 단면도가 세워져 있습니다. 첫 칸에는 음파를 받는 안테나와 WebRTC 글자, 둘째 칸에는 작은 모니터 위의 광학 뷰파인더, 셋째 칸에는 가지를 다듬은 나무 도표가 가로로 놓인 놋쇠 자에서 깔끔하게 끊겨 있고 AX라고 적혀 있습니다. 개구리가 머그잔 옆에서 고개를 끄덕이며 도면을 살펴봅니다." width="1344" height="756" loading="lazy" decoding="async" />
<figcaption>안테나 WebRTC, 뷰파인더, 자에서 끊긴 AX 나무</figcaption>
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>18.2 MB 실행 파일 안을 기능별로 나누니 여섯 계층이 나옵니다.</p>
<p>먼저 듣고, 보고, 화면 구조를 읽는 세 계층입니다.</p>
<p>자에서 끊긴 나무 도표는 바뀐 항목만 정해진 줄 수 안에서 다루려는 구성을 나타냅니다.</p>
</div>

Skydive 실행 파일이 연결하는 프레임워크와 심볼 이름을 기준으로 기능을 여섯 계층으로 나누었습니다.

| 계층 | 맡은 일 | 대표 모듈과 프레임워크 |
| --- | --- | --- |
| 1. 실시간 전송 | 음성·영상·데이터 송수신 | `SkydiveTransceiver`, `LiveKitWebRTC`, `SwiftProtobuf` |
| 2. 화면 캡처와 원격 데스크톱 | 화면 영상 수집 | `DesktopCapture`, `RemoteDesktop`, `ScreenCaptureKit` |
| 3. 접근성(AX) 트리 | 화면 요소 구조 읽기 | `AccessibilitySupport`, `ComputerUseCore` |
| 4. 입력 제어와 안전장치 | 클릭과 키 입력, 사람 입력 구분 | `DesktopControl`, `IOKit`, `ScriptingBridge` |
| 5. Liquid Glass UI와 Metal | 런처, 커서, 화면 위 표시 | `SkyUI`, `Animation`, `Metal` |
| 6. 권한 안내와 로컬 저장 | TCC 권한 안내, 기록 저장 | `SkyPermissions`, `SQLite`, `TOML` |

첫 번째 계층은 실시간 전송입니다. `TransceiverPeer`가 `LiveKitWebRTC` 프레임워크로 `/realtime/sd` 경로에 연결해 음성과 영상, 데이터 채널을 엽니다. WebRTC는 브라우저와 앱이 음성, 영상, 데이터를 실시간으로 주고받도록 만든 표준 기술입니다. 메시지 형식에는 SwiftProtobuf를 사용합니다. Protobuf는 구글이 만든 이진 데이터 직렬화 형식입니다. 세션 백엔드는 `DRIVER`, `TRANSCEIVER_APP`, `TRANSCEIVER_NATIVE` 세 가지이고, 입력 방식은 텍스트(`TEXT`)와 음성(`VOICE`) 두 가지입니다. 명령과 추론 기록을 보여 주는 디버그 창 `WebSocketLogWindow`와 번들 안의 `codex` 실행 파일을 찾는 `CodexCLIExecutableLocator`도 들어 있습니다.

두 번째 계층은 화면 캡처입니다. macOS의 화면 캡처 프레임워크인 ScreenCaptureKit으로 화면을 받고, `webrtc_frame_timestamp_ns` 필드로 캡처한 프레임과 WebRTC 프레임의 시각을 맞춥니다. 같은 실행 파일 안에 `RemoteDesktopConnection`, `RemoteDesktopPairing`, `RemoteDesktopPeer`, `RemoteVideo`, `RemoteDesktopWindow`로 구성된 원격 데스크톱 모듈도 있습니다.

세 번째 계층은 접근성(AX) 트리입니다. 접근성 트리는 macOS가 화면의 버튼, 텍스트 필드, 메뉴 같은 요소를 화면 읽기 프로그램이 쓸 수 있게 나무 구조로 정리한 정보입니다. Skydive에는 `UIElementTreeTransaction`, `LMReadableElement`, `AccessibilityDifferenceLineBudgetExceeded` 같은 심볼이 있습니다. 이름으로 보면 트리 전체를 매번 통째로 넘기지 않고, 트랜잭션 단위로 바뀐 부분을 계산해 줄 수 예산을 넘으면 따로 처리하는 구조로 보입니다. 맨 앞 앱과 현재 입력을 받는 창(키 윈도우)을 따라가는 `SystemFrontmostApplicationTracker`, `KeyWindowTracker`도 이 계층에 있습니다.

<details class="vn-details">
<summary>정적 분석 원문 근거 보기</summary>
<ul>
<li>실시간 전송: <code>SkydiveTransceiver</code>, <code>LiveKitWebRTC.framework</code>, <code>SwiftProtobuf</code>, <code>Network</code>, <code>TransceiverPeer</code>, 경로 <code>/realtime/sd</code>, 오디오·비디오와 DataChannel</li>
<li>세션 백엔드: <code>DRIVER</code>, <code>TRANSCEIVER_APP</code>, <code>TRANSCEIVER_NATIVE</code>, 입력 방식 <code>TEXT</code>, <code>VOICE</code></li>
<li>디버그와 CLI: <code>WebSocketLogWindow</code>(commands, notes, reasoning), <code>CodexCLIExecutableLocator</code> → <code>codex-cli/CodexCLI.app/Contents/MacOS/codex</code></li>
<li>화면 캡처: <code>DesktopCapture</code>, <code>ScreenCaptureKit</code>, <code>VideoToolbox</code>, <code>IOSurface</code>, <code>webrtc_frame_timestamp_ns</code></li>
<li>원격 데스크톱: <code>RemoteDesktop</code>, <code>RemoteDesktopConnection</code>, <code>RemoteDesktopPairing</code>, <code>RemoteDesktopPeer</code>, <code>RemoteVideo</code>, <code>RemoteDesktopWindow</code></li>
<li>접근성: <code>AccessibilitySupport</code>, <code>ComputerUseCore</code>, <code>ApplicationServices</code>, <code>UIElementTreeTransaction</code>, <code>LMReadableElement</code>, <code>AXManualAccessibility</code>, <code>SystemFrontmostApplicationTracker</code>, <code>KeyWindowTracker</code>, <code>AccessibilityDifferenceLineBudgetExceeded</code></li>
</ul>
</details>

## 4. 사람의 입력과 에이전트의 입력을 구분합니다

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-4-two-hands-safety.jpg" alt="황금빛 오후의 책상에서 개구리의 올리브색 손이 작은 키보드 옆 회색 트랙패드 위에 편안히 놓여 있습니다. 모니터에서는 따로 움직이는 화살표 커서가 줄무늬 차단기와 닫힌 자물쇠 그림 앞에서 멈춰 기다립니다. 개구리는 안심한 듯 알겠다는 미소를 짓고 있습니다." width="1344" height="756" loading="lazy" decoding="async" />
<figcaption>사람의 손, 에이전트 커서, 보안 입력 자물쇠</figcaption>
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>제 손은 트랙패드에 있고, 화면에는 에이전트 커서가 따로 있습니다.</p>
<p>사람 입력과 가상 입력을 나누는 모듈, 자물쇠가 걸린 보안 입력을 다루는 심볼도 보입니다.</p>
<p>다만 보안 입력 칸에서 커서가 실제로 멈추는지는 실행해 보지 않아 확인하지 못했습니다.</p>
</div>

네 번째 계층은 입력 제어입니다. `LocalCommandExecutor`가 에이전트의 클릭과 키 입력을 세 가지 경로로 실행합니다. `IOHIDPostEvent`는 키보드와 마우스 같은 입력 장치 수준에서 이벤트를 보내는 함수이고, `CGEvent`는 프로그램이 마우스·키보드 이벤트를 만들어 시스템에 보내는 API입니다. `ScriptingBridge`는 AppleEvents로 다른 앱에 명령을 보냅니다. AppleEvents는 AppleScript가 앱을 조작할 때 쓰는 macOS 메시지입니다. 클릭 간격을 조절하는 `ClickPacing`도 있습니다.

같은 계층에 사람의 입력과 에이전트의 입력을 구분하는 모듈이 있습니다. 이름으로 보면 `PhysicalInputMonitor`는 사용자가 직접 움직인 마우스와 키보드를 감지하고 `VirtualInputRouter`는 에이전트가 만든 가상 입력을 전달하며, `PointerPassthrough`는 포인터 입력 통과 처리를, `SecureInputFocus`는 보안 입력 상태를 다루는 역할로 보입니다. 보안 입력은 암호 입력란처럼 macOS가 다른 프로그램이 키 입력을 읽지 못하게 막는 상태입니다.

이 계층에서 확인한 것은 모듈과 심볼의 이름까지입니다. 사용자가 마우스를 잡았을 때 에이전트가 실제로 얼마나 빨리 멈추는지, 보안 입력 칸에서 어떤 동작을 하는지는 앱을 실행해서 관찰하지 않았습니다.

| 구분 | 모듈 | 심볼 이름 기준 역할 |
| --- | --- | --- |
| 에이전트 입력 실행 | `LocalCommandExecutor` | `IOHIDPostEvent`, `CGEvent`, `ScriptingBridge`로 클릭과 키 입력 실행 |
| 클릭 간격 | `ClickPacing` | 연속 클릭의 간격 조절 |
| 사람 입력 감지 | `PhysicalInputMonitor` | 사용자의 실제 마우스·키보드 입력 감지 |
| 가상 입력 전달 | `VirtualInputRouter` | 에이전트의 가상 입력 전달 |
| 통과와 보안 입력 | `PointerPassthrough`, `SecureInputFocus` | 포인터 통과, 보안 입력 칸 처리 |

<details class="vn-details">
<summary>정적 분석 원문 근거 보기</summary>
<ul>
<li>모듈과 프레임워크: <code>DesktopControl</code>, <code>IOKit</code>, <code>ScriptingBridge</code>, <code>Carbon</code></li>
<li>실행기: <code>LocalCommandExecutor</code>, <code>IOHIDPostEvent</code>, <code>CGEvent</code>, <code>ScriptingBridge</code>(AppleEvents), <code>ClickPacing</code></li>
<li>입력 구분: <code>PhysicalInputMonitor</code>, <code>VirtualInputRouter</code>, <code>PointerPassthrough</code>, <code>SecureInputFocus</code></li>
<li>관련 entitlement: <code>apple-events</code></li>
</ul>
</details>

## 5. 화면은 Liquid Glass와 Metal 셰이더로 그리고, 권한은 설정 창 옆에서 안내합니다

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-5-liquid-glass-atelier.jpg" alt="해 질 녘 파리풍 온실 작업실의 모니터에 유리 질감의 알약 모양 캡슐, 꽃잎과 렌즈가 겹쳐 빛을 굴절시키는 구, 작은 버튼을 둘러싼 테라코타색 잉크 고리, 톱니바퀴 설정 카드와 마이크·화면 틀·접근성 인물 아이콘 세 개가 있는 권한 안내 칸이 보입니다. 책상에는 macOS 26과 Metal이라고 적힌 탁상 명패 두 개가 서 있고, 개구리가 크림색 머그잔을 든 채 감탄하며 화면을 바라봅니다." width="1344" height="756" loading="lazy" decoding="async" />
<figcaption>유리 캡슐, 꽃잎 구, 잉크 고리, 권한 안내 칸</figcaption>
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>런처는 macOS 26의 Liquid Glass 재질로 그립니다.</p>
<p>말할 때 반응하는 꽃잎 모양 구는 번들 안의 자체 Metal 셰이더로 그립니다.</p>
<p>오른쪽 아이콘 세 개는 시스템 설정 옆에 붙는 권한 안내 창입니다.</p>
</div>

다섯 번째 계층은 화면에 보이는 부분입니다. Liquid Glass는 macOS 26에서 도입된 반투명 유리 질감의 시스템 디자인입니다. Skydive에는 `GlassComposer`, `GlassDockTile`, `GlassMicrophoneWaveform`, `ActivityPlatter` 같은 Liquid Glass UI 구성 요소가 있습니다. 에이전트의 커서는 `AgentCursorView`가 그리고, 커서 이미지 `CUACursor.tiff`가 번들에 들어 있습니다.

`DesktopDrawingOverlay`는 화면 위에 직접 선을 그리고 이름표를 붙이는 표시 계층입니다. `InkMotion`, `InkTracking`, `DrawingLabelLayer`가 있고, 잉크 표현은 미리 컴파일한 셰이더 묶음 `SubmittedInk.metallib`으로 그립니다. 번들에서 `Inkwash`의 MIT 라이선스 표기도 확인했습니다.

Metal은 애플 기기의 GPU를 직접 다루는 그래픽 프레임워크이고, 셰이더는 GPU에서 실행되는 작은 그리기 프로그램입니다. 번들에는 셰이더 소스 두 개가 있습니다. `BlossomSurface.metal`은 음성에 반응하는 꽃잎·렌즈 모양 구를 그리며, 빛의 굴절과 숨 쉬듯 커졌다 작아지는 크기 변화를 계산합니다. `DockMotionBlur.metal`은 21-탭 셔터 모션 블러입니다. 픽셀 하나를 그릴 때 움직이는 방향으로 21곳의 색을 읽어 섞어서 빠르게 움직이는 물체처럼 번지게 만듭니다.

여섯 번째 계층은 권한 안내와 로컬 저장입니다. Skydive가 제 역할을 하려면 마이크, 화면 기록, 접근성 권한이 필요합니다. 이 권한은 TCC가 관리합니다. TCC(Transparency, Consent, and Control)는 사용자가 어떤 앱에 민감한 권한을 허락했는지 기록하고 확인하는 macOS 장치입니다. `SystemSettingsAccessCoordinator`와 `SystemSettingsAccessoryWindow`는 macOS 시스템 설정 창 옆에 안내 창을 붙여 세 권한을 차례로 켜도록 돕습니다. 권한을 켠 뒤 앱을 다시 시작할 때는 `--skydive-after-tcc-restart` 인수를 사용합니다.

기록과 설정은 로컬에 저장합니다. 실행 파일에 SQLite와 TOML 모듈이 들어 있어 로컬 데이터와 설정을 저장합니다. 이 Mac에서 `defaults read com.openai.sky.dive`를 실행하니 `skydive.onboardingStep = complete`, `registeredAgentBundle = Skydive.app`, `skydive.launcherInput = text`, `skydive.nativeMic = 0`이 기록되어 있었습니다. 온보딩을 마쳤고 런처 입력 방식은 텍스트로 설정된 상태입니다.

<details class="vn-details">
<summary>정적 분석 원문 근거 보기</summary>
<ul>
<li>UI 모듈: <code>Skydive</code>, <code>SkyUI</code>, <code>Animation</code>, <code>Metal</code>, <code>MetalPerformanceShaders</code></li>
<li>Liquid Glass UI: <code>GlassComposer</code>, <code>GlassDockTile</code>, <code>GlassMicrophoneWaveform</code>, <code>ActivityPlatter</code>, <code>AgentCursorView</code>, <code>CUACursor.tiff</code></li>
<li>화면 위 표시: <code>DesktopDrawingOverlay</code>, <code>InkMotion</code>, <code>InkTracking</code>, <code>DrawingLabelLayer</code>, <code>SubmittedInk.metallib</code>, <code>Inkwash</code> MIT 라이선스</li>
<li>셰이더: <code>BlossomSurface.metal</code>(음성 반응 렌즈·꽃잎 구, 굴절, 호흡 크기 변화), <code>DockMotionBlur.metal</code>(21-탭 셔터 모션 블러)</li>
<li>권한 안내: <code>SkyPermissions</code>, <code>SystemSettingsAccessCoordinator</code>, <code>SystemSettingsAccessoryWindow</code>, <code>--skydive-after-tcc-restart</code></li>
<li>로컬 저장과 기타: <code>SQLite</code>, <code>SQLiteSchema</code>, <code>TOML</code>, <code>Statsig</code>, <code>CryptoKit</code>, <code>LightweightCodeRequirements</code></li>
<li>로컬 상태(<code>defaults read com.openai.sky.dive</code>): <code>skydive.onboardingStep = complete</code>, <code>registeredAgentBundle = Skydive.app</code>, <code>skydive.launcherInput = text</code>, <code>skydive.nativeMic = 0</code></li>
</ul>
</details>

## 6. 정적 분석으로 확인하지 못한 부분

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-6-static-boundary.jpg" alt="푸른 저녁 작업실에서 놋쇠 탁상 조명이 따뜻하게 책상을 비춥니다. 책상에는 Skydive라고 적힌 접힌 설계도, 덮인 공책, 김이 오르는 머그잔이 놓여 있습니다. 열쇠 구멍이 달린 닫힌 반투명 유리 양문이 책상과 바깥의 흐릿한 점선 물결을 가르고 있고, 개구리가 공책을 덮으며 솔직하게 멋쩍은 미소를 짓습니다." width="1344" height="756" loading="lazy" decoding="async" />
<figcaption>닫힌 유리문 너머의 점선 물결</figcaption>
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>책상 위 설계도로 알 수 있는 내용은 여기까지입니다.</p>
<p>유리문 밖에서 실제로 오가는 신호는 아직 보지 않았습니다.</p>
</div>

이번 분석은 번들 구조, `Info.plist`, `codesign`, `otool`, 실행 파일의 심볼과 문자열, `app.asar`, `.metal` 셰이더 소스만 읽은 정적 분석입니다. 그래서 다음 항목은 확인하지 않았습니다.

| 항목 | 상태 |
| --- | --- |
| 실제 네트워크 트래픽 | 패킷을 캡처하지 않음 |
| `/realtime/sd`에서 쓰는 Protobuf 메시지 전체 스키마 | 확인하지 않음 |
| LiveKit 서버 쪽의 모델 라우팅 | 확인하지 않음 |
| 실행 중 CPU·메모리 사용량 | 측정하지 않음 |

이 글의 모듈 이름은 실행 파일에 남은 심볼에서 읽은 것이므로, 같은 이름의 코드가 실제 실행 경로에서 어떻게 호출되는지는 별도로 확인해야 합니다. 앱이 업데이트되면 버전, 크기, 심볼 이름도 바뀔 수 있습니다. 이 글의 수치는 2026년 12월 15일 이 Mac에 설치된 ChatGPT `26.1212.21740`(빌드 `41015`)과 Skydive `26.1213.1002518` 기준입니다.

확인한 범위에서 Skydive의 구조를 정리하면 이렇습니다. Electron 호스트 앱이 기능 게이트와 서명 검사를 거쳐 macOS 26 전용 Swift 앱을 실행하고, 두 앱은 N-API 모듈과 토큰으로 인증한 Unix 도메인 소켓으로 연결됩니다. 샌드박스 안의 작은 도우미 앱은 전역 단축키를 감시해 XPC로 본체에 신호를 보냅니다. 본체 안에는 듣고, 보고, 화면 구조를 읽고, 입력하고, 화면을 그리고, 권한을 안내하는 여섯 계층이 들어 있습니다.
