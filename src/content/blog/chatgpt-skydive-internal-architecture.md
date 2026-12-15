---
title: "ChatGPT 앱 속 macOS 26 전용 별관, Skydive 내부 구조를 열어 보았습니다"
summary: "Mac용 ChatGPT 앱 번들 안에는 macOS 26 이상에서만 실행되는 네이티브 Swift 앱 Skydive가 들어 있습니다. 설치된 파일을 정적으로 분석해 세 앱을 잇는 통로, Mac 화면을 실시간 H.264 영상과 Opus 음성으로 보내는 WebRTC 경로, WebRTC Reservation·하드웨어 인코딩·명령 배치(batch)로 대기 시간을 줄이는 구조, 입력 구분, Liquid Glass UI와 권한 안내를 여덟 장면으로 정리했습니다. 유휴(idle) 상태인 Skydive의 네트워크 소켓은 0개였고, 암호화된 트래픽 내용은 해독하지 않았으며 단계별 지연 시간도 측정하지 않았습니다."
date: 2026-12-15 19:30:00 +0900
public: true
categories: [macOS, AI]
tags: [ChatGPT, Skydive, Electron, Swift, XPC, WebRTC, H.264, VideoToolbox, Accessibility, Metal, Static Analysis]
ogImage: /assets/images/posts/chatgpt-skydive-internal-architecture/scene-1-three-apps.jpg
---

Mac용 ChatGPT 앱 폴더 안에는 `Skydive.app`이라는 앱이 하나 더 들어 있습니다. 화면을 보고 음성이나 텍스트 지시로 Mac을 조작하는 기능을 맡은 앱입니다. 이 앱이 어떻게 만들어졌는지 궁금해서 2026년 12월 15일에 이 Mac의 `/Applications/ChatGPT.app`을 열어 보았습니다.

방법은 정적 분석입니다. 프로그램을 실행하지 않고 설치된 파일만 읽어서 구조를 알아내는 방법입니다. `Info.plist`, `codesign -d --entitlements`, `otool -L`, 바이너리의 심볼과 문자열, `app.asar` 안의 JavaScript 번들, 함께 들어 있는 `.metal` 셰이더 파일을 확인했고, 영상 인코더 설정처럼 문자열만으로 알 수 없는 값은 바이너리를 디스어셈블(disassembly)해서 읽었습니다. 네트워크 패킷을 잡거나 실행 중인 앱의 동작을 추적하지는 않았습니다. 실행 중인 Skydive에서는 idle 상태일 때 열린 네트워크 소켓 수만 확인했습니다. 그래서 아래 내용은 파일에 적힌 이름과 설정으로 확인할 수 있는 범위까지입니다.

## 1. 앱 안에 앱이 세 개 들어 있습니다

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-1-three-apps.jpg" alt="햇살이 드는 아침 작업실의 나무 책상 위에 세 겹으로 자른 단면 모형이 놓여 있습니다. 짙은 회색 바깥 상자에는 ChatGPT, 그 안의 반투명 유리 상자에는 Skydive라고 적혀 있고, 옆에 떨어진 크림색 이름표에는 Hyperdrive, 창살이 달린 작은 초소에는 Helper라고 적혀 있습니다. 개구리가 놋쇠 확대경을 들고 몸을 앞으로 기울인 채 호기심 어린 미소를 짓고 있습니다." width="1344" height="756" loading="lazy" decoding="async" />
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>ChatGPT 앱을 열었더니 안에 앱이 또 들어 있습니다.</p>
<p>바깥은 Electron 앱이고, 안쪽 <code>Skydive</code>는 Swift로 만든 네이티브 앱입니다.</p>
<p>옆의 <code>Hyperdrive</code> 이름표는 Skydive의 예전 코드명입니다.</p>
</div>

바깥의 `ChatGPT.app`은 Electron 앱입니다. Electron은 HTML과 JavaScript로 만든 화면을 Chromium 브라우저 엔진과 Node.js 위에서 데스크톱 앱처럼 실행하는 프레임워크입니다. 이 앱의 번들 ID는 `com.openai.codex`이고, 화면 코드를 묶은 `app.asar`와 `webview.asar`, CLI 도구 `codex-cli`가 함께 들어 있습니다.

`Contents/Resources/Skydive.app`은 성격이 다른 앱입니다. 본체는 Swift로 빌드한 Mach-O 바이너리 하나이고 크기는 18.2 MB입니다. Mach-O는 macOS가 실행 파일과 라이브러리를 저장하는 바이너리 포맷입니다. 호스트 앱은 macOS 13.0부터 실행되지만 Skydive는 `LSMinimumSystemVersion`이 `26.0`이어서 macOS 26 이상에서만 실행됩니다.

같은 폴더에는 `Hyperdrive.app`도 있는데, 실제 앱이 아니라 `Skydive.app`을 가리키는 심볼릭 링크입니다. 설정을 옮기는 JavaScript 코드에도 `"Open Hyperdrive"`를 `"Open Skydive"`로, `"Stop Hyperdrive"`를 `"Stop Skydive"`로 바꾸는 매핑이 남아 있습니다.

세 번째 앱은 `Skydive.app/Contents/SharedSupport/SkydiveHelper.app`입니다. 255 KB짜리 작은 Swift 프로그램이고 Dock에 아이콘을 띄우지 않습니다(`LSUIElement = true`). 로그인할 때 자동으로 실행되도록 LaunchAgent로 등록되어 있습니다.

세 앱의 App Sandbox 설정은 서로 다릅니다. App Sandbox는 앱이 접근할 수 있는 파일과 기기를 macOS가 정한 범위로 제한하는 보안 장치입니다. 호스트 앱과 Skydive는 샌드박스를 끈 상태이고, 항상 실행되는 SkydiveHelper만 샌드박스를 켠 상태입니다.

| 앱 | 번들 ID | 버전 | 최소 macOS | 형태 | App Sandbox |
| --- | --- | --- | --- | --- | --- |
| `ChatGPT.app` | `com.openai.codex` | `26.1212.21740` | 13.0 | Electron(Owl) | 꺼짐 |
| `Skydive.app` | `com.openai.sky.dive` | `26.1213.1002518` | 26.0 | Swift 바이너리 18.2 MB | 꺼짐 |
| `SkydiveHelper.app` | `com.openai.sky.dive.agent` | 빌드 `1002518` (plist 버전 문자열 없음) | 26.0 (Mach-O minos, plist 미기재) | Swift 바이너리 255 KB | 켜짐 |

Skydive가 사용자에게 보여 주는 권한 설명 문구는 두 가지입니다. 마이크 권한에는 `"Skydive uses your mic so you can control your Mac with your voice."`, 화면 권한에는 `"Skydive looks at your screen to help you use your Mac."`라고 적혀 있습니다.

<details class="vn-details">
<summary>정적 분석 원문 근거 보기</summary>
<ul>
<li>호스트: <code>/Applications/ChatGPT.app</code>, <code>CFBundleIdentifier</code> <code>com.openai.codex</code>, 버전 <code>26.1212.21740</code>(빌드 <code>41015</code>), <code>LSMinimumSystemVersion</code> <code>13.0</code></li>
<li>런타임: Electron / Owl, <code>owl-electron-app.json</code>의 <code>codex-apps/electron</code></li>
<li>번들 리소스(Resources): <code>app.asar</code> 29.2 MB, <code>webview.asar</code> 436.6 MB, <code>codex-cli</code> <code>0.178.0-alpha.5</code>, <code>Contents/Resources/native/sky.node</code> 1.5 MB(1,506,880바이트, Swift 모듈 <code>SkyNative</code>)</li>
<li>호스트 entitlements: App Sandbox 꺼짐, App Groups <code>2DC432GLL2.com.openai.codex.notifications</code>, <code>2DC432GLL2.com.openai.sky.CUAService</code></li>
<li>Skydive: <code>Contents/Resources/Skydive.app</code>, <code>CFBundleIdentifier</code> <code>com.openai.sky.dive</code>, 버전 <code>26.1213.1002518</code>, 커밋 <code>8669f6d18f21afd95f8c96c3555a3cce6f89c687</code>, <code>LSMinimumSystemVersion</code> <code>26.0</code></li>
<li>Skydive 바이너리: <code>Contents/MacOS/Skydive</code> 18.2 MB</li>
<li>Skydive entitlements: App Sandbox 꺼짐, App Group <code>2DC432GLL2.com.openai.sky.Skydive</code>, <code>apple-events</code>, <code>audio-input</code></li>
<li>코드명 링크: <code>Contents/Resources/Hyperdrive.app -&gt; Skydive.app</code></li>
<li>SkydiveHelper: <code>Skydive.app/Contents/SharedSupport/SkydiveHelper.app</code>, <code>CFBundleIdentifier</code> <code>com.openai.sky.dive.agent</code>, <code>CFBundleVersion</code> <code>1002518</code>(<code>CFBundleShortVersionString</code>과 <code>LSMinimumSystemVersion</code> 없음), <code>LC_BUILD_VERSION</code> <code>minos 26.0</code>, 255 KB, <code>LSUIElement = true</code>, App Sandbox 켜짐</li>
<li>LaunchAgent: <code>Contents/Library/LaunchAgents/SkydiveHelper.plist</code>, <code>MachServices</code> <code>com.openai.sky.dive.agent</code>, <code>RunAtLoad = true</code>, 비정상 종료 시 <code>KeepAlive</code></li>
</ul>
</details>

## 2. 세 앱은 통로 세 개로 연결됩니다

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-2-secret-passages.jpg" alt="작업실 책상 위 도면 보드에 바깥 상자, 유리 방, 초소를 잇는 통로 세 개가 그려져 있습니다. 따뜻한 놋쇠 다리에는 sky.node, 열쇠 그림이 붙은 밀폐된 청회색 공기 관에는 settings.sock, 키캡에서 창살 달린 유리창을 지나는 세이지색 초인종 선에는 XPC라고 적혀 있습니다. 개구리가 만년필을 턱 가까이 대고 생각에 잠긴 채 엷게 웃고 있습니다." width="1344" height="756" loading="lazy" decoding="async" />
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>세 앱이 서로 연락하는 통로가 세 개 있습니다.</p>
<p>공기 관에는 열쇠가 달려 있어서 토큰이 없으면 들어올 수 없습니다.</p>
<p>초소에서 나온 초인종 선은 단축키가 눌렸을 때 본체로 신호를 보냅니다.</p>
</div>

통로를 보기 전에 Skydive가 켜지는 조건부터 확인했습니다. `app.asar`의 `.vite/build/early-bootstrap-916-*.js` 코드는 macOS 버전이 26 이상이고 Statsig 게이트 `codex-app-skydive`가 켜져 있을 때만 Skydive를 사용합니다. Statsig는 기능을 사용자 그룹별로 켜고 끄는 Feature Flag 서비스입니다.

`SkydiveSupportsWorkspaceLaunch`가 `true`이면 호스트 앱은 Skydive를 `<userData>/skydive/Skydive.app`으로 복사한 뒤 서명을 검사합니다. `codesign --verify --deep --strict`로 앱 안의 모든 코드가 서명 이후 바뀌지 않았는지 확인하고, 코드 디렉터리 해시(cdhash)와 Apple 팀 ID `2DC432GLL2`가 기대한 값과 같은지도 대조합니다. 업데이트는 `update-if-idle`과 `--retire-agent` 옵션으로 Skydive가 idle 상태일 때만 진행합니다.

첫 번째 통로는 `sky.node`입니다. N-API 모듈이라서 Electron의 JavaScript 코드가 Swift 코드를 직접 호출할 수 있습니다. N-API는 Node.js가 C, C++, Swift 같은 언어로 만든 네이티브 모듈을 불러올 때 쓰는 인터페이스입니다. 이 모듈은 Swift 모듈 `SkyNative`로 만들어졌습니다. 그 안에 Skydive 프로세스를 실행하고 다시 여는 함수, Menu Bar(메뉴 바) 항목, Frontmost Window 정보 조회, Modifier Key(`Shift`, `Command`, `Option`, `Control` 같은 조합 키) 입력 감지, PIP(Picture-in-Picture) 창을 다루는 코드가 있습니다.

두 번째 통로는 `/tmp/codex-skydive-*/settings.sock`라는 Unix 도메인 소켓입니다. Unix 도메인 소켓은 같은 컴퓨터 안의 프로세스끼리 파일 경로 하나를 주소로 삼아 데이터를 주고받는 통로이고, 네트워크를 거치지 않습니다. ChatGPT 앱이 이 소켓을 열고 기다리고, Skydive가 32바이트 랜덤 hex 토큰(`SKYDIVE_SETTINGS_TOKEN`)을 제시해야 연결이 인증됩니다. 메시지는 NDJSON 형식으로 오갑니다. NDJSON은 JSON 객체를 한 줄에 하나씩 이어서 보내는 형식입니다. 이 통로로 런처 상태, 단축키와 모델 속도 설정, 계정 정보, 업데이트 준비 신호가 오갑니다.

세 번째 통로는 SkydiveHelper와 Skydive 사이의 XPC 연결입니다. XPC는 macOS에서 프로세스끼리 메시지를 주고받는 애플의 프로세스 간 통신 방식입니다. 샌드박스 안의 SkydiveHelper가 Carbon 전역 단축키 API로 런처 단축키를 감시하다가, 단축키가 눌리면 XPC로 Skydive 본체에 신호를 보냅니다. 전역 단축키 감시는 권한이 작은 샌드박스 앱에 맡기고, 화면과 입력을 다루는 본체와 XPC로 나눈 구성입니다.

| 통로 | 연결하는 앱 | 방식 | 오가는 내용 |
| --- | --- | --- | --- |
| `sky.node` | ChatGPT 앱의 JavaScript ↔ Swift 코드 | N-API 네이티브 모듈 | 프로세스 실행, Menu Bar, Frontmost Window, Modifier Key, PIP |
| `settings.sock` | ChatGPT 앱 ↔ Skydive | Unix 도메인 소켓, 토큰 인증, NDJSON | 런처 상태, 설정, 계정, 업데이트 준비 |
| XPC | SkydiveHelper ↔ Skydive | `NSXPCConnection`, LaunchAgent | 전역 단축키 신호 |

<details class="vn-details">
<summary>정적 분석 원문 근거 보기</summary>
<ul>
<li>게이트: <code>.vite/build/early-bootstrap-916-*.js</code>, macOS <code>&gt;= 26</code>, Statsig 게이트 <code>codex-app-skydive</code></li>
<li>스테이징: <code>SkydiveSupportsWorkspaceLaunch = true</code>일 때 <code>&lt;userData&gt;/skydive/Skydive.app</code>, <code>codesign --verify --deep --strict -R=cdhash H"&lt;cdhash&gt;"</code>, 팀 ID <code>2DC432GLL2</code>, <code>update-if-idle</code>, <code>--retire-agent</code></li>
<li><code>sky.node</code>(<code>SkyNative</code>): <code>runningNativeApp</code>, <code>openNativeApp</code>, <code>reopenNativeApp</code>, <code>spawnManagedNativeApp</code>, <code>StatusItemController</code>, <code>CGWindow</code>, <code>ModifierCaptureSession</code>, <code>RemoteHostedPIPContentService</code>, <code>PIPStack*</code></li>
<li>소켓: <code>/tmp/codex-skydive-*/settings.sock</code>, 토큰 <code>SKYDIVE_SETTINGS_TOKEN</code>(32바이트 랜덤 hex 토큰)</li>
<li>NDJSON 런처 상태: <code>visible</code>, <code>working</code>, <code>returning</code>, <code>closed</code></li>
<li>NDJSON 설정: <code>launcherShortcut</code>, <code>stopShortcut</code>, <code>modelSpeed</code></li>
<li>NDJSON 계정 전달: <code>userID</code>, <code>accountID</code>, 업데이트 확인 <code>agent-ready</code></li>
<li>XPC: <code>NSXPCListener</code>, <code>NSXPCConnection</code>, Mach 서비스 <code>com.openai.sky.dive.agent</code></li>
<li>단축키: <code>SkydiveSupport.CarbonHotKey</code>, <code>SkydiveShortcutAgent</code>, <code>SkydiveShortcutClient</code>, <code>KeyboardShortcuts_toggleLauncher</code></li>
</ul>
</details>

## 3. 듣고 보고 읽는 부분은 WebRTC, 화면 캡처, Accessibility 트리가 맡습니다

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-3-eyes-and-ears.jpg" alt="책상 위 설계도 거치대에 세 칸짜리 단면도가 세워져 있습니다. 첫 칸에는 음파를 받는 안테나와 WebRTC 글자, 둘째 칸에는 작은 모니터 위의 광학 뷰파인더, 셋째 칸에는 가지를 다듬은 트리 도표가 가로로 놓인 놋쇠 자에서 깔끔하게 끊겨 있고 AX라고 적혀 있습니다. 개구리가 머그잔 옆에서 고개를 끄덕이며 도면을 살펴봅니다." width="1344" height="756" loading="lazy" decoding="async" />
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>18.2 MB 바이너리 안을 기능별로 나누니 여섯 계층이 나옵니다.</p>
<p>먼저 듣고, 보고, 화면 구조를 읽는 세 계층입니다.</p>
<p>자에서 끊긴 트리 도표는 바뀐 항목만 정해진 line budget 안에서 다루려는 구성을 나타냅니다.</p>
</div>

Skydive 바이너리가 링크하는 프레임워크와 심볼 이름을 기준으로 기능을 여섯 계층으로 나누었습니다.

| 계층 | 맡은 일 | 대표 모듈과 프레임워크 |
| --- | --- | --- |
| 1. 실시간 전송 | 음성·영상·데이터 송수신 | `SkydiveTransceiver`, `LiveKitWebRTC`, `SwiftProtobuf` |
| 2. 화면 캡처와 원격 데스크톱 | 화면 영상 수집 | `DesktopCapture`, `RemoteDesktop`, `ScreenCaptureKit` |
| 3. Accessibility(AX) 트리 | 화면 요소 구조 읽기 | `AccessibilitySupport`, `ComputerUseCore` |
| 4. 입력 제어와 안전장치 | 클릭과 키 입력, 사람 입력 구분 | `DesktopControl`, `IOKit`, `ScriptingBridge` |
| 5. Liquid Glass UI와 Metal | 런처, 커서, 화면 위 표시 | `SkyUI`, `Animation`, `Metal` |
| 6. 권한 안내와 로컬 저장 | TCC 권한 안내, 기록 저장 | `SkyPermissions`, `SQLite`, `TOML` |

첫 번째 계층은 실시간 전송입니다. `TransceiverPeer`가 `LiveKitWebRTC` 프레임워크로 `/realtime/sd` 경로에 연결해 음성과 영상, 데이터 채널을 엽니다. WebRTC는 브라우저와 앱이 음성, 영상, 데이터를 실시간으로 주고받도록 만든 표준 기술입니다. 메시지 형식에는 SwiftProtobuf를 사용합니다. Protobuf는 구글이 만든 바이너리(binary) 직렬화 포맷입니다. 세션 백엔드는 `DRIVER`, `TRANSCEIVER_APP`, `TRANSCEIVER_NATIVE` 세 가지이고, 입력 방식은 텍스트(`TEXT`)와 음성(`VOICE`) 두 가지입니다. 명령과 추론 기록을 보여 주는 디버그 창 `WebSocketLogWindow`와 번들 안의 `codex` 실행 파일을 찾는 `CodexCLIExecutableLocator`도 들어 있습니다.

두 번째 계층은 화면 캡처입니다. macOS의 화면 캡처 프레임워크인 ScreenCaptureKit으로 화면을 받고, `webrtc_frame_timestamp_ns` 필드로 캡처한 프레임과 WebRTC 프레임의 시각을 맞춥니다. 같은 바이너리 안에 `RemoteDesktopConnection`, `RemoteDesktopPairing`, `RemoteDesktopPeer`, `RemoteVideo`, `RemoteDesktopWindow`로 구성된 원격 데스크톱 모듈도 있습니다.

세 번째 계층은 Accessibility(AX) 트리입니다. AX 트리는 macOS가 화면의 버튼, 텍스트 필드, 메뉴 같은 요소를 화면 읽기 프로그램이 쓸 수 있게 트리(tree) 구조로 정리한 정보입니다. Skydive에는 `UIElementTreeTransaction`, `LMReadableElement`, `AccessibilityDifferenceLineBudgetExceeded` 같은 심볼이 있습니다. 이름으로 보면 트리 전체를 매번 통째로 넘기지 않고, 트랜잭션 단위로 바뀐 부분을 계산해 line budget을 넘으면 따로 처리하는 구조로 보입니다. Frontmost 앱과 Key Window(현재 입력을 받는 창)를 따라가는 `SystemFrontmostApplicationTracker`, `KeyWindowTracker`도 이 계층에 있습니다.

<details class="vn-details">
<summary>정적 분석 원문 근거 보기</summary>
<ul>
<li>실시간 전송: <code>SkydiveTransceiver</code>, <code>LiveKitWebRTC.framework</code>, <code>SwiftProtobuf</code>, <code>Network</code>, <code>TransceiverPeer</code>, 경로 <code>/realtime/sd</code>, 오디오·비디오와 DataChannel</li>
<li>세션 백엔드: <code>DRIVER</code>, <code>TRANSCEIVER_APP</code>, <code>TRANSCEIVER_NATIVE</code>, 입력 방식 <code>TEXT</code>, <code>VOICE</code></li>
<li>디버그와 CLI: <code>WebSocketLogWindow</code>(commands, notes, reasoning), <code>CodexCLIExecutableLocator</code> → <code>codex-cli/CodexCLI.app/Contents/MacOS/codex</code></li>
<li>화면 캡처: <code>DesktopCapture</code>, <code>ScreenCaptureKit</code>, <code>VideoToolbox</code>, <code>IOSurface</code>, <code>webrtc_frame_timestamp_ns</code></li>
<li>원격 데스크톱: <code>RemoteDesktop</code>, <code>RemoteDesktopConnection</code>, <code>RemoteDesktopPairing</code>, <code>RemoteDesktopPeer</code>, <code>RemoteVideo</code>, <code>RemoteDesktopWindow</code></li>
<li>Accessibility: <code>AccessibilitySupport</code>, <code>ComputerUseCore</code>, <code>ApplicationServices</code>, <code>UIElementTreeTransaction</code>, <code>LMReadableElement</code>, <code>AXManualAccessibility</code>, <code>SystemFrontmostApplicationTracker</code>, <code>KeyWindowTracker</code>, <code>AccessibilityDifferenceLineBudgetExceeded</code></li>
</ul>
</details>

## 4. 스크린샷이 아니라 Mac 화면을 실시간 H.264 영상으로 보냅니다

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-4b-video-stream.jpg" alt="햇살이 드는 파리풍 작업실 책상 위 작은 모니터에서 빈 영상 프레임이 이어진 필름 띠가 흘러나와 H.264라고 적힌 놋쇠 프리즘을 지납니다. Opus라고 적힌 세이지색 음파 관이 필름 띠와 만나 DTLS 1.3이라고 적힌 자물쇠 달린 유리 관으로 이어지고, 옆에는 터미널 창과 열쇠 그림이 그려진 방패 카드가 서 있습니다. 개구리가 두 손으로 책상을 짚고 몸을 앞으로 내민 채 흥미롭다는 듯 웃고 있습니다." width="1344" height="756" loading="lazy" decoding="async" />
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>Skydive는 차례마다 스크린샷을 찍어 올리지 않습니다.</p>
<p>Mac 화면은 H.264 영상으로, 목소리는 Opus 음성으로 계속 흘려보냅니다.</p>
<p>두 흐름은 DTLS 1.3으로 잠근 WebRTC 연결 하나를 지나갑니다.</p>
</div>

Skydive가 모델에게 화면을 어떻게 보여 주는지 확인하려고 바이너리를 디스어셈블해 설정 값까지 읽었습니다. Skydive는 ScreenCaptureKit으로 받은 화면을 VideoToolbox로 H.264 영상으로 인코딩하고, WebRTC 영상 트랙에 실어 `https+skydive-v1://chatgpt.com/realtime/sd`로 연결한 서버에 보냅니다. H.264는 앞 화면과 달라진 부분 위주로 저장해 영상 크기를 줄이는 표준 영상 코덱이고, VideoToolbox는 Mac의 하드웨어 영상 인코더를 쓰게 해 주는 애플 프레임워크입니다. 인코딩한 영상을 WebRTC에 넘기는 일은 `ExternalScreenEncoder`가 맡습니다. 마이크 소리는 Opus로 인코딩해 48 kHz 스테레오로 보냅니다. Opus는 인터넷 통화에서 많이 쓰는 음성 코덱입니다.

모델이 이 영상을 직접 받는다는 근거는 설정 문구와 텔레메트리(telemetry) 항목에 있습니다. 영상 품질 설정에는 `"Video sent to the engine…"`, 커서 합성 설정에는 `"Draw an arrow at the Mac pointer position in the video sent to the model."`라고 적혀 있습니다. 프레임마다 입력 토큰 수를 세는 `frame_token_totals`와 입력 임베딩 개수를 세는 `n_input_embeddings` 필드도 있습니다. 임베딩은 모델이 입력을 계산할 수 있도록 숫자 벡터로 바꾼 값입니다. 모델이 영상보다 너무 늦어지면 `"The model has fallen too far behind the video. Disconnect and reconnect."`라는 오류로 연결을 끊고 다시 맺도록 안내합니다.

스크린샷처럼 보이는 흔적도 있어서 따로 구분했습니다. 화면 인코더의 코덱 선택지에는 `H.264`, `H.265`, `JPEG`가 있습니다. JPEG는 인코더 모드 값이 `2`일 때만 쓰는 선택지이고 기본 경로가 아닙니다. 이 모드에서는 하드웨어 인코딩 세션(`VTCompressionSession`)을 만들지 않고 CoreImage로 JPEG를 만듭니다. `"Submit sent screenshot"`, `"Decode sent screenshot"` 같은 문구는 이미 보낸 영상 프레임을 다시 이미지로 복원해 드로잉(drawing) 진단 로그에 남기는 로컬 디코더에 속합니다. 이 진단 기록은 64 MB에 이르면 멈춥니다. H.265(HEVC) 관련 문자열은 다른 Mac의 화면을 받아 오는 `RemoteDesktop` 쪽에 모여 있고, 모델과 연결하는 Transceiver WebRTC는 Opus와 H.264만 협상합니다.

영상과 음성이 아닌 메시지는 데이터 채널 `SkydiveDataChannel`로 오갑니다. 데이터 채널은 WebRTC 연결 안에서 일반 데이터를 주고받는 통로입니다. 이벤트 하나는 65,536바이트를 넘을 수 없고, 사용자가 입력한 텍스트(`input.text.append`)는 1~8,192바이트로 제한됩니다. 이벤트 이름을 보면 서버는 클릭과 키 입력 명령 배치(`computer.commands`)를 내려보내고, 앱은 실행 결과(`computer.command.results`)와 NACK(입력 거부 응답, `computer.input.nack`)를 돌려보냅니다. 도구 실행 결과(`tool.result.submit`), 텔레메트리 보고(`telemetry.report`), safety check(`computer.safety.*`), 작업 상태(`task.*`)도 같은 통로를 씁니다. 방향은 이벤트 이름과 주변 문자열에서 추정했습니다.

WebRTC 밖으로는 HTTPS 요청을 보냅니다. `/realtime/sd`는 연결을 시작할 때 SDP Offer를 보내고 SDP Answer를 받는 주소입니다. SDP(Session Description Protocol)는 어떤 코덱과 암호화 방식으로 연결할지 적는 명세입니다. `/backend-api/tbo/primary`는 작업 상태를 맞추는 요청으로 보이고, `/backend-api/wham/usage`는 사용량과 요청 한도를 조회합니다. 피드백을 보내는 주소도 있는데, 앱 문구에 `"No video or audio is attached to the feedback."`라고 적혀 있어, 피드백에는 영상과 음성을 붙이지 않는다고 안내합니다.

화면을 보내는 앱이라 무엇을 빼는지도 확인했습니다. Skydive는 ScreenCaptureKit 필터를 만들 때 기본적으로 자기 창을 영상에서 뺍니다. 설정 항목 `"Let the model see Skydive's UI"`가 이 동작을 바꾸는 스위치로 보입니다. 에이전트가 조작하면 안 되는 앱 목록도 있습니다. 숨은 설정 `ComputerUseAllowForbiddenTargets`가 켜져 있지 않으면, 터미널 앱 11개, Codex 번들 ID 6개, ChatGPT 번들 ID 5개, 시스템 인증 화면 3개(`SecurityAgent`, `LocalAuthenticationRemoteService`, `UserNotificationCenter`)를 금지 대상으로 판정합니다. 이 판정은 입력 대상을 고르는 코드 옆에 있고, 이 목록이 화면 캡처 필터에 들어간다는 근거는 찾지 못했습니다.

이와 별도로 비밀번호 관리 앱과 iPhone 미러링(`com.apple.ScreenContinuity`)을 묶은 11개짜리 배열, 35개 안팎 언어로 적은 Private Browsing 창 제목 표시(`PrivateBrowsingIndicators`, 예: `"(시크릿 모드)"`, `"InPrivate"`)가 정적 배열로 들어 있습니다. 이 두 목록을 실행 중 어느 코드가 읽는지, 일치하면 입력을 막는지 화면을 가리는지는 정적 분석으로 밝히지 못했습니다.

실행 중인 Skydive도 한 번 확인했습니다. 2026년 12월 15일 19시 58분에 이 Mac에서 idle 상태이던 Skydive(PID 14110)에 `lsof -nP -a -p 14110 -i`를 실행하니 열린 IPv4·IPv6 네트워크 소켓은 0개였습니다. 적어도 관찰한 시점에는 백그라운드로 떠 있어도 서버 연결을 열어 두지 않은 상태였습니다. 실제 대화 중 오간 내용은 풀어 보지 않았습니다. DTLS 1.3은 UDP 위에서 쓰는 TLS 계열 암호화 프로토콜이고, SRTP는 실시간 음성·영상 패킷을 암호화하는 프로토콜입니다. 영상과 음성은 DTLS 1.3 핸드셰이크로 만든 키로 SRTP 암호화를 하고, 데이터 채널은 같은 DTLS 연결 위로 다니며, 나머지 요청은 HTTPS(TLS)를 씁니다. 그래서 위 메시지 목록은 바이너리에 남은 문자열에서 읽었고, 네트워크에서 잡은 바이트를 해독한 결과는 아닙니다.

| 항목 | 형식·대상 | 통로·판정 | 근거 |
| --- | --- | --- | --- |
| Mac 화면 | H.264 영상(VideoToolbox, `ExternalScreenEncoder`) | WebRTC 영상 트랙, SRTP | `Cannot negotiate Opus and H.264.` |
| 마이크 소리 | Opus 48 kHz 스테레오 | WebRTC 음성 트랙, SRTP | `Skydive audio requires 48 kHz stereo PCM.` |
| 명령, 결과, 입력 텍스트 | `skydive_v1_event` 이벤트, 최대 65,536바이트 | `SkydiveDataChannel`, DTLS 1.3 | 이벤트 이름 목록 |
| 연결 시작, 사용량, 피드백 | HTTPS 요청 | TLS | `/realtime/sd`, `/backend-api/tbo/primary`, `/backend-api/wham/usage` |
| 영상에서 빼는 창 | Skydive 자기 창 | ScreenCaptureKit 필터 | `ScreenCaptureKit could not identify Skydive to hide its windows.` |
| 조작 금지 대상 | 터미널 11, Codex 6, ChatGPT 5, 인증 화면 3 | `ComputerUseAllowForbiddenTargets` 판정 | 정적 배열과 판정 함수 |

<details class="vn-details">
<summary>정적 분석 원문 근거 보기</summary>
<ul>
<li>영상 트랙: <code>LKRTCVideoSource</code>, <code>LKRTCVideoEncoderH264</code>, <code>ExternalScreenEncoderFactory</code>, <code>ExternalScreenEncoder</code>, <code>ExternalScreenFrame</code>, <code>H264AnnexBSamples</code>, SDP 키 <code>profile-level-id</code>, <code>packetization-mode</code></li>
<li>음성 트랙: <code>Skydive audio requires 48 kHz stereo PCM.</code>, <code>Cannot create the Opus audio encoder.</code>, <code>skydive.opusPacketMilliseconds</code></li>
<li>시그널링: <code>https+skydive-v1://chatgpt.com/realtime/sd</code>, 헤더 <code>X-Skydive-Preview</code>, <code>Transceiver rejected the WebRTC offer (HTTP </code></li>
<li>모델 입력: <code>Video sent to the engine…</code>, <code>Draw an arrow at the Mac pointer position in the video sent to the model.</code>, <code>frame_token_totals</code>, <code>n_input_embeddings</code>, <code>The model has fallen too far behind the video. Disconnect and reconnect.</code>, <code>Remote video exceeded the model queue.</code></li>
<li>JPEG 선택지: <code>DesktopCodec</code>의 <code>H.264</code>/<code>H.265</code>/<code>JPEG</code>, 모드 값 <code>2</code>에서 <code>VTCompressionSession</code> 생략, <code>JPEGRepresentationOfImage:colorSpace:options:</code>, <code>JPEG encoder could not encode the screen.</code></li>
<li>드로잉 진단: <code>Submit sent screenshot</code>, <code>Decode sent screenshot</code>, <code>Skydive.DrawingFrameDecoder</code>, <code>Library/Logs/Skydive/Drawing</code>, <code>Drawing screenshots reached their 64 MB limit.</code></li>
<li>H.265: <code>hvc1</code>, <code>hev1</code>, <code>hevc</code> 문자열은 <code>RemoteDesktop/RemoteVideo.swift</code> 묶음, <code>The remote supports H.264 or H.265. Choose one in Video settings.</code></li>
<li>데이터 채널: <code>SkydiveDataChannel</code>, <code>skydive_v1_event</code>, <code>Skydive event exceeds 65,536 bytes.</code>, <code>Skydive input must contain 1 to 8192 UTF-8 bytes.</code></li>
<li>이벤트: <code>computer.commands</code>, <code>computer.command.results</code>, <code>computer.input.nack</code>, <code>computer.inspect.started</code>, <code>computer.label.updated</code>, <code>computer.safety.started</code>, <code>computer.safety.finished</code>, <code>input.text.append</code>, <code>tool.result.submit</code>, <code>telemetry.report</code>, <code>task.activate</code>, <code>task.dismiss</code>, <code>task.finish</code></li>
<li>HTTPS: <code>/backend-api/tbo/primary</code>, <code>/backend-api/wham/usage</code>, <code>/backend-api/conversation/voice/skydive/feedback/complete</code>, 피드백 문구 <code>No video or audio is attached to the feedback.</code></li>
<li>자기 창 제외: <code>getCurrentProcessShareableContentWithCompletionHandler:</code>, <code>SCContentFilter initWithDisplay:excludingWindows:</code>, <code>Let the model see Skydive's UI</code></li>
<li>금지 대상 판정: <code>ComputerUseAllowForbiddenTargets</code>가 켜져 있으면 통과, 아니면 터미널 11개(<code>com.apple.Terminal</code>, <code>com.googlecode.iterm2</code>, <code>com.mitchellh.ghostty</code> 등), Codex 6개, ChatGPT 5개, <code>com.apple.SecurityAgent</code>, <code>com.apple.LocalAuthenticationRemoteService</code>, <code>com.apple.UserNotificationCenter</code></li>
<li>별도 배열(실행 중 동작 미확인): <code>com.apple.ScreenContinuity</code>, <code>com.apple.keychainaccess</code>, <code>com.apple.Passwords</code>, <code>com.1password.1password</code>, <code>com.bitwarden.desktop</code> 등 11개, <code>PrivateBrowsingIndicators</code>(<code>Private Browsing</code>, <code>(Incognito)</code>, <code>InPrivate</code>, <code>(시크릿 모드)</code> 등)</li>
<li>암호화: <code>WebRTC-ForceDtls13/Enabled</code>, <code>SRTP_AEAD_AES_128_GCM</code>, <code>SRTP_AEAD_AES_256_GCM</code>, <code>DTLS-SRTP enabled; has certificate parameter.</code></li>
<li>idle 상태의 소켓: 2026-12-15 19:58 KST, <code>lsof -nP -a -p 14110 -i</code> 결과 0개(<code>~/.codex/skydive/Skydive.app</code>, PID 14110)</li>
</ul>
</details>

## 5. 모델 속도만이 아니라, 앱과 연결 구조에서도 대기 시간을 줄입니다

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-5b-speed-engineering.jpg" alt="햇살이 드는 작업실 책상 옆 도면 보드에 급행 선로가 그려져 있습니다. 선로는 Electron이라고 적힌 무거운 화물 상자가 놓인 곁길을 비켜 가고, RTC라고 적힌 놋쇠 승차권, VideoToolbox라고 적힌 톱니바퀴와 필름 릴, 매끄러운 점선 곡선 화살표가 있는 세 정거장을 곧장 지납니다. 개구리가 커피 머그잔 옆 놋쇠 스톱워치에 손끝을 올리고 즐겁게 웃고 있습니다." width="1344" height="756" loading="lazy" decoding="async" />
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>Skydive가 빠르게 느껴지는 데에는 모델 속도 말고도 이유가 있습니다.</p>
<p>앱이 연결을 미리 준비하고, 화면을 하드웨어로 한 번만 인코딩하고, 명령을 배치로 받습니다.</p>
<p>다만 그중 몇 밀리초가 어디서 줄었는지는 재 보지 않았습니다.</p>
</div>

Skydive의 응답 속도는 모델 속도만으로 정해지지 않습니다. 바이너리에는 연결 준비, 영상 인코딩, 명령 실행, 화면 반응에 걸리는 시간을 줄이는 코드가 들어 있습니다. 앱 쪽 최적화를 네 갈래로 나누고, 모델과 서버가 맡는 부분을 마지막에 적었습니다.

### 연결은 쓰기 전에 미리 준비해 둡니다

ChatGPT 앱이 켜질 때 온보딩을 마친 상태이고 `skydive.startWithChatGPT` 설정이 꺼져 있지 않으면, ChatGPT 앱은 Skydive를 백그라운드 모드로 실행합니다(`SkydiveSupportsBackgroundLaunch`, `SKYDIVE_BACKGROUND_LAUNCH`). 단축키를 눌렀을 때 앱을 처음부터 띄우는 시간을 아끼는 설정입니다.

WebRTC 연결을 맺으려면 원래 SDP Offer를 HTTPS로 보내고 SDP Answer를 받아야 합니다. 문자열과 필드 이름으로 보면 Skydive는 서버에서 받은 SDP Answer를 DTLS 인증서, 세션 ID, 만료 시각과 묶어 암호화한 뒤 WebRTC Reservation으로 SQLite 테이블 `rtc_reservation`에 저장합니다. 다음 연결에서 이 Reservation을 쓰면 `"Used the reserved WebRTC answer."`를 남기고 HTTPS 라운드트립(round trip)을 건너뜁니다. 서버가 Reservation을 받아 주지 않으면 새 SDP Offer로 다시 연결합니다. Reservation을 만드는 시점은 정적 분석으로 알아내지 못했습니다. ICE 후보도 미리 모아 둡니다(`setIceCandidatePoolSize`). ICE는 두 기기가 서로 닿을 수 있는 네트워크 경로를 찾는 절차입니다.

연결 절차 자체도 짧게 설정했습니다. WebRTC Field Trial 문자열에 `WebRTC-ForceDtls13/Enabled`, `WebRTC-IceHandshakeDtls/Enabled`, `WebRTC-Sctp-Snap/Enabled`가 들어 있습니다. DTLS 1.3은 1.2보다 핸드셰이크에 드는 RTT(Round-Trip Time)가 한 번 적습니다. DTLS-in-STUN(`WebRTC-IceHandshakeDtls`)은 암호화 핸드셰이크 메시지를 STUN(ICE connectivity check) 메시지에 실어 보내서 두 절차를 겹쳐 진행합니다. SCTP SNAP과 미리 협상한 데이터 채널(`setIsNegotiated`)은 데이터 채널을 여는 라운드트립을 없앱니다.

첫 화면이 흐리게 시작하지 않도록 시작 비트레이트를 정해 두고(`setStartBitrate`), 화면 공유용 BWE(Bandwidth Estimation) probing 파라미터도 따로 지정합니다. BWE는 지금 네트워크로 초당 몇 비트까지 보낼 수 있는지 추정하는 기능입니다. H.264 인코더에는 첫 프레임 전에 워밍업 프레임(`WarmupPicture`)을 넣어 미리 한 번 돌립니다(`PreparedScreenEncoder`, `Skydive.PrepareH264`). 이름으로 보면 첫 화면이 인코더 초기화를 기다리지 않게 하는 구성입니다. 세션이 다 준비되기 전에 입력한 글자를 큐(queue)에 쌓아 두는 기능(`instantTypingAllowed`, `"Input queued for the next picture."`)도 있습니다.

### 화면은 하드웨어로 한 번만 인코딩합니다

Skydive는 차례마다 스크린샷을 찍어 올리고 답을 기다리지 않고, 화면을 영상으로 계속 보냅니다. ScreenCaptureKit 설정 코드에는 영상 인코더가 바로 쓰는 YUV 형식(`420f`/`420v`) 분기가 들어 있습니다. `queueDepth`는 8, `minimumFrameInterval`은 `0.5/fps`초로 둡니다. YUV는 밝기와 색 차이를 나눠 저장하는 영상용 색 형식이라, 화면 색 형식을 다시 바꾸는 단계를 건너뛸 수 있습니다. 화면 버퍼는 `IOSurface` 풀에서 꺼내 씁니다. IOSurface는 CPU, GPU, 영상 인코더가 복사하지 않고 같이 쓰는 macOS의 공유 그래픽 메모리입니다. 실행 중에 YUV 분기를 실제로 타는지는 확인하지 않았습니다.

VideoToolbox 인코딩 세션(`VTCompressionSession`)은 하드웨어 인코더를 요청하고, 저지연 비트레이트 제어(`EnableLowLatencyRateControl`)와 `RealTime = true`를 켭니다. `AllowFrameReordering = false`로 B-프레임도 껐습니다. B-프레임은 앞뒤 프레임을 함께 참고해 압축률을 높이는 프레임인데, 뒤 프레임이 들어올 때까지 기다려야 해서 지연이 생깁니다. 키프레임은 2초마다 넣고, `VTCompressionSessionPrepareToEncodeFrames`로 인코더를 미리 준비합니다.

인코딩한 영상은 `ExternalScreenEncoder`가 WebRTC에 그대로 넘깁니다. WebRTC는 보통 내장 인코더로 영상을 인코딩하는데, 이 경로에서는 VideoToolbox가 만든 H.264를 RTP 패킷으로 나누기만 합니다. RTP는 실시간 음성·영상을 패킷으로 나눠 보내는 전송 프로토콜입니다. WebRTC 안에서 한 번 더 인코딩하는 단계가 빠집니다.

### 명령은 배치로 받고, 화면 구조는 줄여서 보냅니다

모델은 클릭 하나마다 라운드트립하지 않고, 짧은 텍스트 명령 여러 개를 `computer.commands` 배치 하나(최대 8,192바이트)로 보냅니다. 앱은 실행 결과를 ACK로 돌려주고, 실행하지 못하거나 거부한 입력은 NACK로 알립니다. 직선 드래그는 도착점과 시간만 받고 중간 경로는 앱이 직접 채우므로, 프레임마다 서버에 다음 위치를 묻지 않습니다. 이동 속도를 `fast`로 지정하면 커서가 바로 이동합니다.

텍스트 입력은 `CGEventKeyboardSetUnicodeString`으로 문자열을 이벤트에 직접 넣고, 키 이벤트 사이 기본 지연은 0.25 ms입니다. `CGEventPostToPid`는 사용자의 포인터를 옮기지 않고 특정 프로세스에 이벤트를 보냅니다. 모델은 `wait TIMESTAMP` 명령으로 Monotonic Clock 기준 시각에 동작을 예약할 수 있습니다. Monotonic Clock은 시스템 시간을 바꿔도 거꾸로 가지 않는 시계입니다. 프롬프트에는 RTT와 프레임 시각이 들어가서, 모델이 네트워크 지연을 계산에 넣을 수 있습니다.

AX 트리도 줄여서 보냅니다. `AXObserver`로 바뀐 순간에만 알림을 받아 캐시를 무효화하고, 여러 속성을 `AXUIElementCopyMultipleAttributeValues` 한 번으로 읽고, 응답이 없는 앱에는 `AXUIElementSetMessagingTimeout`으로 타임아웃(timeout)을 둡니다. 모델에게는 요소마다 고정 ID를 붙여 이전과 달라진 부분만 보내고, 비어 있는 표 행과 열을 지우고, line budget을 넘으면 `AccessibilityDifferenceLineBudgetExceeded`로 따로 처리합니다. 입력 토큰이 줄면 모델이 첫 토큰을 내기까지 처리할 양도 줄어듭니다.

이 Mac의 프로세스 목록에 보이는 `node_repl`과 번들 안의 `cua_node`는 Codex 앱의 Computer Use 플러그인에 속합니다. Skydive 바이너리에서는 두 이름을 찾을 수 없었습니다. GUI 조작을 스크립트로 바꿔 처리하는 경로도 찾지 못했습니다. Skydive의 입력은 CGEvent·IOHID 이벤트와 로컬 경로 보간으로 처리합니다.

### Electron은 실시간 경로에서 빠지고, 화면은 바로 반응합니다

436.6 MB짜리 `webview.asar`가 들어 있는 Electron 앱은 설정 소켓(`settings.sock`)으로 설정과 런처 상태만 주고받습니다. 화면 캡처, 인코딩, WebRTC 전송, AX 읽기, 입력 실행은 모두 Skydive 프로세스 안에서 처리하고 JavaScript를 거치지 않습니다.

기다리는 느낌을 줄이는 화면 반응도 있습니다. `BlossomSurface.metal`은 마이크 음량을 받아 음절에 따라 꽃잎 구의 명암 대비를 바꿉니다. 모델이 답하기 전에도 말이 들리고 있다는 표시가 바로 나타납니다. 화면 주사율에 맞춘 `CADisplayLink` 물리 애니메이션, 단축키를 누르면 바로 나타나는 Composer 애니메이션 `ComposerFlight`, 에이전트 커서 `AgentCursorView`, `ActivityPlatter`, 화면 위 잉크 표시도 같은 역할을 합니다.

### 모델과 서버가 맡는 부분은 따로 있습니다

설정 소켓으로 오가는 `modelSpeed`는 Skydive의 `ModelSpeed` 설정이고, 서버가 `supports_model_speed`로 사용 여부를 정합니다. 선택지 이름은 바이너리 문자열에서 찾지 못했습니다. Swift는 15바이트 이하의 짧은 문자열을 코드 안에 직접 넣기 때문에 `strings` 결과에 나오지 않을 수 있습니다. Reasoning Effort(`ReasoningEffort`)는 `none`, `xlow`부터 `3xhigh`까지 단계가 있습니다. Reasoning Effort가 낮으면 추론 토큰이 줄어 첫 응답이 빨라질 가능성이 있지만 측정하지는 않았습니다.

서버의 실시간 Transceiver 엔진은 `Engine TTFT`, `Engine TBT`, `speculation_step_count` 같은 값을 보고합니다. TTFT(Time To First Token)는 요청 후 첫 토큰이 나오기까지 걸린 시간이고, TBT(Time Between Tokens)는 토큰과 토큰 사이의 간격입니다. 바이너리에는 지연 시간을 `Model (thinking)`과 `Client & Network`로 나눠 보여 주는 텔레메트리 항목도 있습니다. 이번에는 이 값을 실행하면서 읽지 않았기 때문에, 앱과 모델이 각각 몇 밀리초를 차지하는지는 이 글에서 단정하지 않습니다.

| 구분 | 줄이는 항목 | 방법 | 근거 |
| --- | --- | --- | --- |
| 앱 | 앱 실행 대기 | ChatGPT와 같이 백그라운드 실행 | `SkydiveSupportsBackgroundLaunch` |
| 앱과 서버 | SDP HTTPS 라운드트립 | 암호화해 저장한 WebRTC Reservation 재사용 | `rtc_reservation`, `Used the reserved WebRTC answer.` |
| 앱과 서버 | 연결 RTT | DTLS 1.3, DTLS-in-STUN, SCTP SNAP | WebRTC Field Trial 문자열 |
| 앱 | 첫 프레임과 프레임별 인코딩 지연 | 인코더 워밍업(warm-up), B-프레임 끔, 이중 인코딩 생략 | `WarmupPicture`, `AllowFrameReordering`, `ExternalScreenEncoder` |
| 앱 | 명령 라운드트립, 입력 토큰 | 명령 배치, 로컬 보간, AX diff | `computer.commands`, `AccessibilityDifferenceLineBudgetExceeded` |
| 앱 | 중간 단계, 체감 대기 | Electron 분리, Metal 반응 | `settings.sock`, `BlossomSurface.metal` |
| 모델·서버 | 추론 시간 | 모델 속도, Reasoning Effort | `supports_model_speed`, `ReasoningEffort` |
| 모델·서버 | 첫 토큰과 토큰 간격 | 실시간 엔진 | `Engine TTFT`, `Engine TBT`, `speculation_step_count` |
| 비율 | 앱과 모델이 각각 차지하는 시간 | 측정하지 않음 | `Model (thinking)`, `Client & Network` 항목만 확인 |

<details class="vn-details">
<summary>정적 분석 원문 근거 보기</summary>
<ul>
<li>사전 실행: <code>Info.plist</code>의 <code>SkydiveSupportsBackgroundLaunch = true</code>, <code>app.asar</code>의 <code>shouldStartWithDesktop</code>, <code>skydive.startWithChatGPT</code>, <code>SKYDIVE_BACKGROUND_LAUNCH</code></li>
<li>WebRTC Reservation: <code>CREATE TABLE IF NOT EXISTS rtc_reservation (singleton INTEGER PRIMARY KEY, id TEXT, pid INTEGER, encrypted BLOB)</code>, <code>WebRTCReservation</code>, <code>Skydive WebRTC reservation v1</code>, <code>Used the reserved WebRTC answer.</code>, <code>Transceiver refused the WebRTC reservation (STUN </code>, <code>OpenAI-Cache-Expires-At</code></li>
<li>인증서와 ICE: <code>LKRTCCertificate</code>, <code>generateCertificateWithParams</code>, <code>setCertificate</code>, <code>setIceCandidatePoolSize</code>, <code>setBundlePolicy</code></li>
<li>WebRTC Field Trial: <code>WebRTC-ForceDtls13/Enabled/WebRTC-Sctp-Snap/Enabled/WebRTC-IceHandshakeDtls/Enabled/WebRTC-ProbingScreenshareBwe/2.0,2875,80,40,-60,3/WebRTC-Pacer-PadInSilence/Enabled/WebRTC-Bwe-ProbingBehavior/min_packet_size:0/</code></li>
<li>데이터 채널 사전 협상: <code>setIsNegotiated</code>, <code>setChannelId</code></li>
<li>대역폭: <code>setStartBitrate</code>, <code>setMaxBitrateBps</code>, <code>setBweMinBitrateBps</code>, <code>Cannot set the initial WebRTC bandwidth estimate.</code></li>
<li>인코더 워밍업: <code>PreparedScreenEncoder</code>, <code>WarmupPicture</code>, <code>warmupIdle</code>/<code>warmupRequested</code>/<code>warmupEncoding</code>/<code>warmupSent</code>, <code>Skydive.PrepareH264</code>, <code>first_frame_preparation_ms</code></li>
<li>즉시 입력: <code>instantTypingAllowed</code>, <code>skydive-instant-typing</code>, <code>Input queued for the next picture.</code></li>
<li>캡처 설정: <code>setPixelFormat:</code> <code>420f</code>/<code>420v</code>/<code>BGRA</code>, <code>setQueueDepth:</code> 8, <code>setMinimumFrameInterval:</code> <code>0.5 / fps</code>초, <code>kCVPixelBufferIOSurfacePropertiesKey</code>, <code>com.openai.skydive.ParentScreenBuffer</code></li>
<li>VideoToolbox: <code>kVTVideoEncoderSpecification_EnableHardwareAcceleratedVideoEncoder</code>, <code>kVTVideoEncoderSpecification_EnableLowLatencyRateControl</code>, <code>kVTCompressionPropertyKey_RealTime</code> true, <code>kVTCompressionPropertyKey_AllowFrameReordering</code> false, <code>kVTCompressionPropertyKey_MaxKeyFrameIntervalDuration</code> 2, <code>VTCompressionSessionPrepareToEncodeFrames</code></li>
<li>외부 인코더: <code>ExternalScreenEncoder</code>가 <code>LKRTCVideoEncoder</code>의 <code>encode:codecSpecificInfo:frameTypes:</code>를 구현하고 <code>LKRTCEncodedImage</code>와 <code>LKRTCCodecSpecificInfoH264</code>를 넘김</li>
<li>명령: <code>computer.commands</code>, <code>Expected Skydive command batch </code>, <code>Skydive input exceeds the server's 8192-byte limit.</code>, <code>NACK user-input scope=</code>, 직선 드래그 안내 <code>Skydive interpolates the path.</code>, 속도 <code>deliberate</code>/<code>balanced</code>/<code>fast</code>, <code>Fast moves immediately.</code></li>
<li>입력 실행: <code>CGEventKeyboardSetUnicodeString</code>, <code>CGEventPostToPid</code>, <code>CGEventPost</code>, <code>IOHIDPostEvent</code>, 텍스트 이벤트 기본 지연 <code>The default is 0.25 ms</code>, <code>Use wait TIMESTAMP with one finite, nonnegative monotonic reference timestamp in seconds.</code>, <code>Round-trip time: {rtt_s}</code></li>
<li>Accessibility: <code>AXObserverCreateWithInfoCallback</code>, <code>AXUIElementCopyMultipleAttributeValues</code>, <code>AXUIElementSetMessagingTimeout</code>, <code>UIElementCache</code>, <code>UIElementTreeInvalidationMonitor</code>, <code>Removed element IDs: </code>, <code>Remove unused rows and columns</code>, <code>AccessibilityDifferenceLineBudgetExceeded</code></li>
<li>Codex 소속: <code>app.asar</code>의 <code>node_repl</code>, <code>cua_repl</code>, <code>computer-use@openai-bundled</code>, <code>Codex Computer Use.app</code>, Skydive 바이너리에는 <code>node_repl</code>과 <code>cua_node</code> 문자열 없음</li>
<li>체감 반응: <code>BlossomSurface.metal</code>(<code>voice level</code>, <code>a syllable changes local contrast only</code>), <code>DisplayLinkAnimationDriver.swift</code>, <code>CADisplayLink</code>, <code>VelocityVerletSimulation</code>, <code>ComposerFlightReveal</code>, <code>AgentCursorView</code>, <code>ActivityPlatter</code>, <code>DesktopDrawingOverlay</code></li>
<li>모델·서버: <code>ModelSpeed</code>, <code>ModelSpeedOptions</code>, <code>supports_model_speed</code>, <code>ReasoningEffort</code>, <code>none</code>/<code>xlow</code>/<code>medium</code>/<code>high</code>/<code>xhigh</code>/<code>2xhigh</code>/<code>3xhigh</code>, <code>Engine TTFT</code>, <code>Engine TBT</code>, <code>speculation_step_count</code>, <code>Model (thinking)</code>, <code>Client &amp; Network</code></li>
</ul>
</details>

## 6. 사람의 입력과 에이전트의 입력을 구분합니다

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-4-two-hands-safety.jpg" alt="황금빛 오후의 책상에서 개구리의 올리브색 손이 작은 키보드 옆 회색 트랙패드 위에 편안히 놓여 있습니다. 모니터에서는 따로 움직이는 화살표 커서가 줄무늬 차단기와 닫힌 자물쇠 그림 앞에서 멈춰 기다립니다. 개구리는 안심한 듯 알겠다는 미소를 짓고 있습니다." width="1344" height="756" loading="lazy" decoding="async" />
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>제 손은 트랙패드에 있고, 화면에는 에이전트 커서가 따로 있습니다.</p>
<p>사람 입력과 가상 입력을 나누는 모듈, 자물쇠가 걸린 Secure Input을 다루는 심볼도 보입니다.</p>
<p>다만 Secure Input 입력란에서 커서가 실제로 멈추는지는 실행해 보지 않아 확인하지 못했습니다.</p>
</div>

네 번째 계층은 입력 제어입니다. `LocalCommandExecutor`가 에이전트의 클릭과 키 입력을 세 가지 경로로 실행합니다. `IOHIDPostEvent`는 키보드와 마우스 같은 입력 장치 수준에서 이벤트를 보내는 함수이고, `CGEvent`는 프로그램이 마우스·키보드 이벤트를 만들어 시스템에 보내는 API입니다. `ScriptingBridge`는 AppleEvents로 다른 앱에 명령을 보냅니다. AppleEvents는 AppleScript가 앱을 조작할 때 쓰는 macOS 메시지입니다. 클릭 간격을 조절하는 `ClickPacing`도 있습니다.

같은 계층에 사람의 입력과 에이전트의 입력을 구분하는 모듈이 있습니다. 이름으로 보면 `PhysicalInputMonitor`는 사용자가 직접 움직인 마우스와 키보드를 감지하고 `VirtualInputRouter`는 에이전트가 만든 가상 입력을 전달하며, `PointerPassthrough`는 Pointer Passthrough(포인터 입력 통과)를, `SecureInputFocus`는 Secure Input 상태를 다루는 역할로 보입니다. Secure Input은 암호 입력란처럼 macOS가 다른 앱의 키 입력 읽기를 막는 상태입니다.

이 계층에서 확인한 것은 모듈과 심볼의 이름까지입니다. 사용자가 마우스를 잡았을 때 에이전트가 실제로 얼마나 빨리 멈추는지, Secure Input 입력란에서 어떤 동작을 하는지는 앱을 실행해서 관찰하지 않았습니다.

| 구분 | 모듈 | 심볼 이름 기준 역할 |
| --- | --- | --- |
| 에이전트 입력 실행 | `LocalCommandExecutor` | `IOHIDPostEvent`, `CGEvent`, `ScriptingBridge`로 클릭과 키 입력 실행 |
| 클릭 간격 | `ClickPacing` | 연속 클릭의 간격 조절 |
| 사람 입력 감지 | `PhysicalInputMonitor` | 사용자의 실제 마우스·키보드 입력 감지 |
| 가상 입력 전달 | `VirtualInputRouter` | 에이전트의 가상 입력 전달 |
| Pointer Passthrough와 Secure Input | `PointerPassthrough`, `SecureInputFocus` | Pointer Passthrough, Secure Input 입력란 처리 |

<details class="vn-details">
<summary>정적 분석 원문 근거 보기</summary>
<ul>
<li>모듈과 프레임워크: <code>DesktopControl</code>, <code>IOKit</code>, <code>ScriptingBridge</code>, <code>Carbon</code></li>
<li>실행기: <code>LocalCommandExecutor</code>, <code>IOHIDPostEvent</code>, <code>CGEvent</code>, <code>ScriptingBridge</code>(AppleEvents), <code>ClickPacing</code></li>
<li>입력 구분: <code>PhysicalInputMonitor</code>, <code>VirtualInputRouter</code>, <code>PointerPassthrough</code>, <code>SecureInputFocus</code></li>
<li>관련 entitlement: <code>apple-events</code></li>
</ul>
</details>

## 7. 화면은 Liquid Glass와 Metal 셰이더로 그리고, 권한은 설정 창 옆에서 안내합니다

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-5-liquid-glass-atelier.jpg" alt="해 질 녘 파리풍 온실 작업실의 모니터에 유리 질감의 알약 모양 캡슐, 꽃잎과 렌즈가 겹쳐 빛을 굴절시키는 구, 작은 버튼을 둘러싼 테라코타색 잉크 고리, 톱니바퀴 설정 카드와 마이크·화면 틀·Accessibility 인물 아이콘 세 개가 있는 권한 안내 칸이 보입니다. 책상에는 macOS 26과 Metal이라고 적힌 탁상 명패 두 개가 서 있고, 개구리가 크림색 머그잔을 든 채 감탄하며 화면을 바라봅니다." width="1344" height="756" loading="lazy" decoding="async" />
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>런처는 macOS 26의 Liquid Glass 재질로 그립니다.</p>
<p>말할 때 반응하는 꽃잎 모양 구는 번들 안의 자체 Metal 셰이더로 그립니다.</p>
<p>오른쪽 아이콘 세 개는 시스템 설정 옆에 붙는 권한 안내 창입니다.</p>
</div>

다섯 번째 계층은 화면에 보이는 부분입니다. Liquid Glass는 macOS 26에서 도입된 반투명 유리 질감의 시스템 디자인입니다. Skydive에는 `GlassComposer`, `GlassDockTile`, `GlassMicrophoneWaveform`, `ActivityPlatter` 같은 Liquid Glass UI 구성 요소가 있습니다. 에이전트의 커서는 `AgentCursorView`가 그리고, 커서 이미지 `CUACursor.tiff`가 번들에 들어 있습니다.

`DesktopDrawingOverlay`는 화면 위에 직접 선을 그리고 이름표를 붙이는 표시 계층입니다. `InkMotion`, `InkTracking`, `DrawingLabelLayer`가 있고, 잉크 표현은 사전 컴파일된 Metal 라이브러리 `SubmittedInk.metallib`으로 그립니다. 번들에서 `Inkwash`의 MIT 라이선스 표기도 확인했습니다.

Metal은 애플 기기의 GPU를 직접 다루는 그래픽 프레임워크이고, 셰이더는 GPU에서 실행되는 작은 그리기 프로그램입니다. 번들에는 셰이더 소스 두 개가 있습니다. `BlossomSurface.metal`은 음성에 반응하는 꽃잎·렌즈 모양 구를 그리며, 빛의 굴절과 숨 쉬듯 커졌다 작아지는 크기 변화를 계산합니다. `DockMotionBlur.metal`은 21-tap 셔터 모션 블러입니다. 픽셀 하나를 그릴 때 움직이는 방향으로 21곳의 색을 읽어 섞어서 빠르게 움직이는 물체처럼 번지게 만듭니다.

여섯 번째 계층은 권한 안내와 로컬 저장입니다. Skydive가 제 역할을 하려면 마이크, 화면 기록, Accessibility(시스템 설정의 '손쉬운 사용') 권한이 필요합니다. 이 권한은 TCC가 관리합니다. TCC(Transparency, Consent, and Control)는 사용자가 어떤 앱에 민감한 권한을 허락했는지 기록하고 확인하는 macOS 장치입니다. `SystemSettingsAccessCoordinator`와 `SystemSettingsAccessoryWindow`는 macOS 시스템 설정 창 옆에 안내 창을 붙여 세 권한을 차례로 켜도록 돕습니다. 권한을 켠 뒤 앱을 다시 시작할 때는 `--skydive-after-tcc-restart` CLI 플래그를 사용합니다.

기록과 설정은 로컬에 저장합니다. 바이너리에 SQLite와 TOML 모듈이 들어 있어 로컬 데이터와 설정을 저장합니다. 이 Mac에서 `defaults read com.openai.sky.dive`를 실행하니 `skydive.onboardingStep = complete`, `registeredAgentBundle = Skydive.app`, `skydive.launcherInput = text`, `skydive.nativeMic = 0`이 기록되어 있었습니다. 온보딩을 마쳤고 런처 입력 방식은 텍스트로 설정된 상태입니다.

<details class="vn-details">
<summary>정적 분석 원문 근거 보기</summary>
<ul>
<li>UI 모듈: <code>Skydive</code>, <code>SkyUI</code>, <code>Animation</code>, <code>Metal</code>, <code>MetalPerformanceShaders</code></li>
<li>Liquid Glass UI: <code>GlassComposer</code>, <code>GlassDockTile</code>, <code>GlassMicrophoneWaveform</code>, <code>ActivityPlatter</code>, <code>AgentCursorView</code>, <code>CUACursor.tiff</code></li>
<li>화면 위 표시: <code>DesktopDrawingOverlay</code>, <code>InkMotion</code>, <code>InkTracking</code>, <code>DrawingLabelLayer</code>, <code>SubmittedInk.metallib</code>, <code>Inkwash</code> MIT 라이선스</li>
<li>셰이더: <code>BlossomSurface.metal</code>(음성 반응 렌즈·꽃잎 구, 굴절, 호흡 크기 변화), <code>DockMotionBlur.metal</code>(21-tap 셔터 모션 블러)</li>
<li>권한 안내: <code>SkyPermissions</code>, <code>SystemSettingsAccessCoordinator</code>, <code>SystemSettingsAccessoryWindow</code>, <code>--skydive-after-tcc-restart</code></li>
<li>로컬 저장과 기타: <code>SQLite</code>, <code>SQLiteSchema</code>, <code>TOML</code>, <code>Statsig</code>, <code>CryptoKit</code>, <code>LightweightCodeRequirements</code></li>
<li>로컬 상태(<code>defaults read com.openai.sky.dive</code>): <code>skydive.onboardingStep = complete</code>, <code>registeredAgentBundle = Skydive.app</code>, <code>skydive.launcherInput = text</code>, <code>skydive.nativeMic = 0</code></li>
</ul>
</details>

## 8. 정적 분석으로 확인하지 못한 부분

<figure class="vn-scene">
<img src="/assets/images/posts/chatgpt-skydive-internal-architecture/scene-6-static-boundary.jpg" alt="푸른 저녁 작업실에서 놋쇠 탁상 조명이 따뜻하게 책상을 비춥니다. 책상에는 Skydive라고 적힌 접힌 설계도, 덮인 공책, 김이 오르는 머그잔이 놓여 있습니다. 열쇠 구멍이 달린 닫힌 반투명 유리 양문이 책상과 바깥의 흐릿한 점선 물결을 가르고 있고, 개구리가 공책을 덮으며 솔직하게 멋쩍은 미소를 짓습니다." width="1344" height="756" loading="lazy" decoding="async" />
</figure>
<div class="vn-dialogue">
<span class="vn-speaker">개구리</span>
<p>책상 위 설계도로 알 수 있는 내용은 여기까지입니다.</p>
<p>유리문 밖에서 실제로 오가는 신호는 아직 보지 않았습니다.</p>
</div>

이번 분석은 번들 구조, `Info.plist`, `codesign`, `otool`, 바이너리의 심볼·문자열·디스어셈블, `app.asar`, `.metal` 셰이더 소스를 읽은 정적 분석입니다. 실행 중인 상태에서는 idle 상태인 Skydive의 네트워크 소켓 수만 확인했고, 로컬 설정은 `defaults read`로 읽었습니다. 확인한 것과 확인하지 못한 것을 나누면 다음과 같습니다.

| 항목 | 상태 |
| --- | --- |
| 번들 구조, 서명, 심볼, 문자열, 디스어셈블, JavaScript, Metal 소스 | 정적으로 확인 |
| idle 상태의 네트워크 소켓 | `lsof`로 확인, IPv4·IPv6 소켓 0개 |
| 로컬 설정 값 | `defaults read com.openai.sky.dive`로 확인 |
| 실제로 오간 트래픽 내용 | DTLS 1.3, SRTP, TLS로 암호화되어 해독하지 않음 |
| `/realtime/sd`의 Protobuf 전체 스키마와 데이터 채널 이벤트의 실제 구조 | 확인하지 않음 |
| 단계별 지연 시간(ms)과 앱·모델이 각각 차지하는 몫 | 측정하지 않음 |
| `ModelSpeed` 선택지 이름, 기본 캡처 FPS | 정적으로 찾지 못함 |
| 비밀번호 관리 앱 배열과 `PrivateBrowsingIndicators`가 실행 중 하는 동작 | 정적으로 밝히지 못함 |
| LiveKit 서버 쪽의 모델 라우팅 | 확인하지 않음 |
| 실행 중 CPU·GPU·메모리 부하 | 측정하지 않음 |

이 글의 모듈 이름은 바이너리에 남은 심볼에서 읽은 것이므로, 같은 이름의 코드가 실제 실행 경로에서 어떻게 호출되는지는 별도로 확인해야 합니다. 앱이 업데이트되면 버전, 크기, 심볼 이름도 바뀔 수 있습니다. 이 글의 수치는 2026년 12월 15일 이 Mac에 설치된 ChatGPT `26.1212.21740`(빌드 `41015`)과 Skydive `26.1213.1002518` 기준입니다.

확인한 범위에서 Skydive의 구조를 정리하면 이렇습니다. Electron 호스트 앱이 기능 게이트와 서명 검사를 거쳐 macOS 26 전용 Swift 앱을 실행하고, 두 앱은 N-API 모듈과 토큰으로 인증한 Unix 도메인 소켓으로 연결됩니다. 샌드박스 안의 작은 도우미 앱은 전역 단축키를 감시해 XPC로 본체에 신호를 보냅니다. 본체 안에는 듣고, 보고, 화면 구조를 읽고, 입력하고, 화면을 그리고, 권한을 안내하는 여섯 계층이 들어 있습니다. 모델에게는 Mac 화면을 H.264 영상으로, 목소리를 Opus 음성으로 계속 보내고, WebRTC Reservation과 하드웨어 인코딩과 명령 배치로 앱 쪽 대기 시간을 줄입니다. 그 가운데 앱과 모델이 각각 얼마나 시간을 줄이는지는 실행 중 계측으로 따로 확인해야 합니다.
