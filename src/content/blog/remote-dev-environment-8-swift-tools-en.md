---
title: "Designing, Testing, and Installing Apple Apps from an iPhone: How 8 Custom Swift Tools Interlock Across 5 Layers"
summary: "To design, test, observe, approve, and install Apple apps remotely with one home Mac mini M4 Pro and an iPhone, I did not give one agent sweeping permissions. I split 8 Swift tools I built into 5 layers: co-design and live UI, agent actuation, build and OTA install, hardware telemetry, and trust and secrets. This post covers the zero-copy SwiftalPreview remote preview pipeline, Swiftail's Tailscale DERP relay handling, the port and protocol wiring, and what is still unmeasured."
date: 2026-12-19 11:59:00 +0900
updated: 2026-12-20 12:00:00 +0900
public: true
categories: [AI, macOS, iOS]
tags: [Swiftal, Design Studio, Mac Pilot, GestureHub, BrowserHub, RemoteDebug, Cydeck, RemoteSudo, Swiftail, MCP, English]
---

*Read in: [한국어](/blog/remote-dev-environment-8-swift-tools/) · [**English**](/blog/remote-dev-environment-8-swift-tools-en/) · [日本語](/blog/remote-dev-environment-8-swift-tools-ja/)*

I build macOS and iOS apps on a Mac mini M4 Pro that stays on at home, and when I am out I hand out work and check results from my iPhone. The steps that actually stalled were rarely the code edits: they were design review, simulator testing, approving sensitive actions, and installing builds on a real device. Instead of giving one agent broad permissions to do all of that, I split the work across 8 Swift tools I built and a shared encrypted transport library, Swiftail, arranged in 5 layers. Below are the architecture map, the port, protocol, and MCP wiring, how `SwiftalPreview` streams live Metal UI from the Mac to the iPhone without Screen Recording or VNC, how `Swiftail` keeps remote sessions alive over Tailscale DERP relays across CGNAT, firewalls, and mobile network switches, and the limits I have not measured yet.

## Why 5 layers and 8 tools instead of one all-purpose agent

Handing everything to one agent and one big tool is the easiest setup on day one. The cost is that a single tool can then drive the screen, read secrets, and approve device installs. To limit the blast radius when an agent makes a mistake or follows a bad instruction, I had to split what can be done into separate tools and carve out the points where a person must approve directly. So the 5 layers follow responsibility.

These are not the same 5 layers as in [Mac mini 한 대를 다섯 층으로 나눈 AI 에이전트 개발 환경](/blog/eyemac-5-layer-agent-dev-environment/) (Korean only). That post splits the machine by where things run on the hardware: storage, toolchain, MCP bridge, agent runtime, and orchestration. The layers here split by what an agent may do and what only a person may do.

<figure class="tech-diagram">
  <div class="tech-diagram__scroll" tabindex="0">
    <svg viewBox="0 0 960 640" role="img" aria-label="On the left is the iPhone a person holds; on the right is the home Mac mini M4 Pro with 24 GiB. The Mac holds 5 layers from top to bottom. L1 co-design and live UI: Design Studio, Swiftal, and SwiftalPreview. L2 agent actuation: Mac Pilot, GestureHub, BrowserHub. L3 build, OTA install, and review: RemoteDebug. L4 hardware telemetry: Cydeck. L5 trust, secrets, and remote approval: RemoteSudo. At the bottom, the Swiftail 0.1.4 shared encrypted transport and DERP relay are embedded in the L1, L3, and L5 tools. The iPhone reaches each layer through ports 4747→4748 and 4749, chat through an agent, itms-services, port 4751, and port 49583 with RFB 3.8. L5 is the layer only a person approves." fill="#1f1f1f" font-size="16">
      <defs><marker id="rdev-arrow-en" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#1f1f1f"/></marker></defs>
      <rect width="960" height="640" fill="#fbf7ee"/>
      <text x="32" y="44" font-size="22" font-weight="700">From an iPhone to the Mac mini at home</text>
      <rect x="32" y="70" width="180" height="510" rx="26" fill="#fffdf6" stroke="#1f1f1f" stroke-width="2"/>
      <text x="122" y="100" text-anchor="middle" font-size="18" font-weight="700">iPhone (person)</text>
      <g fill="#f1eadc" stroke="#1f1f1f" stroke-width="1.5"><rect x="44" y="118" width="156" height="50" rx="10"/><rect x="44" y="196" width="156" height="50" rx="10"/><rect x="44" y="274" width="156" height="50" rx="10"/><rect x="44" y="352" width="156" height="50" rx="10"/><rect x="44" y="430" width="156" height="50" rx="10"/></g>
      <g font-size="14" text-anchor="middle"><text x="122" y="148">Remote design control</text><text x="122" y="226">Hand out work in chat</text><text x="122" y="304">OTA install · review</text><text x="122" y="382">Cydeck screen relay</text><text x="122" y="460">Approve · Face ID</text></g>
      <rect x="330" y="70" width="600" height="510" rx="18" fill="none" stroke="#1f1f1f" stroke-width="2"/>
      <text x="350" y="100" font-size="18" font-weight="700">Mac mini M4 Pro · 24 GiB</text>
      <g stroke="#1f1f1f" stroke-width="1.5"><rect x="350" y="110" width="560" height="66" rx="10" fill="#fffdf6"/><rect x="350" y="188" width="560" height="66" rx="10" fill="#fffdf6"/><rect x="350" y="266" width="560" height="66" rx="10" fill="#fffdf6"/><rect x="350" y="344" width="560" height="66" rx="10" fill="#fffdf6"/><rect x="350" y="422" width="560" height="66" rx="10" fill="#f3dfb4"/></g>
      <g font-size="17" font-weight="700"><text x="366" y="138">L1 Co-design · live UI</text><text x="366" y="216">L2 Agent actuation</text><text x="366" y="294">L3 Build · OTA install · review</text><text x="366" y="372">L4 Hardware telemetry</text><text x="366" y="450">L5 Trust · secrets · remote approval</text></g>
      <g font-size="15"><text x="366" y="162">Design Studio · Swiftal · SwiftalPreview</text><text x="366" y="240">Mac Pilot · GestureHub · BrowserHub</text><text x="366" y="318">RemoteDebug · a person approves pairing</text><text x="366" y="396">Cydeck</text><text x="366" y="474">RemoteSudo · only a person approves</text></g>
      <g fill="#d5e1e8" stroke="#7f97a8" stroke-width="1.5"><rect x="790" y="130" width="104" height="26" rx="13"/><rect x="790" y="286" width="104" height="26" rx="13"/><rect x="790" y="442" width="104" height="26" rx="13"/></g>
      <g font-size="14" text-anchor="middle"><text x="842" y="148">Swiftail</text><text x="842" y="304">Swiftail</text><text x="842" y="460">Swiftail</text></g>
      <g font-size="14" text-anchor="end" fill="#56675e"><text x="894" y="226">Per-target FIFO queues</text><text x="894" y="382">Responses ≤ 4 KiB</text></g>
      <rect x="350" y="506" width="560" height="56" rx="10" fill="#d5e1e8" stroke="#7f97a8" stroke-width="1.5"/>
      <text x="630" y="530" text-anchor="middle" font-size="16" font-weight="700">Swiftail 0.1.4 · encrypted transport · DERP relay</text>
      <text x="630" y="551" text-anchor="middle" font-size="14">Embedded in RemoteDebug · RemoteSudo · Design Studio</text>
      <g stroke="#1f1f1f" stroke-width="2" marker-start="url(#rdev-arrow-en)" marker-end="url(#rdev-arrow-en)"><line x1="202" y1="143" x2="348" y2="143"/><line x1="202" y1="221" x2="348" y2="221" stroke-dasharray="6 6"/><line x1="202" y1="299" x2="348" y2="299"/><line x1="202" y1="377" x2="348" y2="377"/><line x1="202" y1="455" x2="348" y2="455"/></g>
      <g font-size="13" text-anchor="middle"><text x="275" y="135">4747→4748 · 4749</text><text x="275" y="213">Through an agent</text><text x="275" y="291">itms-services</text><text x="275" y="369">4751</text><text x="275" y="447">49583 · RFB 3.8</text></g>
      <text x="32" y="614" font-size="14" fill="#56675e">Swiftail tag: that layer's tool embeds Swiftail · dashed line: path through an agent · yellow row: layer only a person approves</text>
    </svg>
  </div>
  <figcaption>The 5 layers and their iPhone touchpoints. Labels on the connectors show ports or protocols; tools in layers marked Swiftail embed it and share the same encrypted transport and DERP relay.</figcaption>
</figure>

| Layer | Tool | Version | Role | Agent-facing surface |
| --- | --- | --- | --- | --- |
| L1 Co-design and live UI | Design Studio | `v0.3.0` | Co-design, design environment compiler, linter | `sync-check`, `lint` |
| L1 Co-design and live UI | Swiftal | `v0.23.0` | Background-layout Metal UI, `SwiftalPreview` | Swift package |
| L2 Agent actuation | Mac Pilot (`mac-cu`) | `v3.2.0` | AX control of Mac desktop apps | 4 MCP tools |
| L2 Agent actuation | GestureHub | `v2.3.0` | Multi-touch for simulators and devices | 8 MCP domain tools |
| L2 Agent actuation | BrowserHub | pre-`1.0.0` | Unified browser engines | `browser` tool |
| L3 Build, OTA install, review | RemoteDebug | `v0.2.0-87` | OTA installs of Debug builds, Review tab | 19 MCP tools, `rd` |
| L4 Hardware telemetry | Cydeck | `v1.16.0` | Hardware monitor, Metal HUD | 14 MCP tools |
| L5 Trust, secrets, remote approval | RemoteSudo | `v0.7.0` | Secret brokering, remote approval, remote screen | 15 MCP tools |
| Shared transport | Swiftail | `0.1.4` | Pure Swift tailnet node | Embedded in L1 & L3 (pinned to 0.1.3) and L5 tools |

The two names are close, so first the distinction. **Swiftal** is a macOS UI kit: you declare views in a SwiftUI-style DSL and it draws them with Metal. **Swiftail** is a networking library that implements a Tailscale tailnet node in pure Swift. In this post, Swiftal is about drawing screens, and Swiftail is about encrypted transport between devices.

The story of replacing embedded Go `tsnet` with Swiftail is in the [33-day chronicle](/blog/remote-mac-ai-trust-and-swiftail-en/). Cydeck's benchmark method is in [From AIStats to Cydeck](/blog/aistats-to-cydeck-stats-benchmark-en/). This post covers what neither of those does: the whole layout and how the tools connect.

## The co-design and live UI layer pins design decisions to files and streams Mac screens to the iPhone

Design Studio (`v0.3.0`), part of [Design Workbench](https://github.com/oozoofrog/design-workbench), is a Mac, iPad, and iPhone app where I, not a designer, settle a service-specific design environment together with an agent. It is pure Swift 6, with no Node.js or npm dependency and no localhost HTTP server. The Mac app reads project files in-process, so there is one less local port open to remote access.

Co-design runs in 4 phases. Specimen compares candidates; then an HTML draft with real content opens in `WKWebView` through the `dw-draft://` scheme. A SceneKit 3D phase follows, and the final pass happens on a Figma-class vector Canvas (`.dwcanvas`, `.design-env/canvas.json`). Once I lock the decisions, Studio compiles `PRODUCT.md`, `DESIGN.md`, W3C DTCG `tokens.json` and `tokens.3d.json`, CSS and Tailwind v4, SwiftUI with `Assets.xcassets`, Three.js and RealityKit tokens, and a project-specific agent skill. A deterministic linter (`sync-check`, `lint`) checks that code follows the locked tokens and blocks it when it drifts. BrowserHub's menu bar app already runs its tokens through this linter.

Screens are drawn with [Swiftal](https://github.com/oozoofrog/Swiftal) `v0.23.0`. View evaluation and layout run on the `swiftal.layout` serial thread with a dedicated 4 MB stack, so the main thread does no layout work. Ordinary shapes go through a single instanced Metal SDF uber-shader, and live numeric telemetry waveforms go straight into GPU buffers via `GPURingStream`. `GPURingStream` is strictly a scalar telemetry ring buffer, not a preview video streaming buffer. The README benchmark eagerly builds 10,000 grid cells in a `-c release` build on an Apple M4 Pro running macOS 27.2.1.

| Implementation (10,000 cells) | Main thread | Total | Notes |
| --- | ---: | ---: | --- |
| Swiftal | 0.022 ms | 8.04 ms | 1 draw/frame, GPU 0.602 ms, 3,819 FPS pipelined |
| AppKit/CALayer | 35.069 ms | 35.07 ms | |
| SwiftUI | 440.685 ms | 440.69 ms | |

### SwiftalPreview streams only the selected Mac Metal view to the iPhone without Screen Recording or VNC

Checking and operating a live Mac Metal UI away from the desk over VNC wastes bandwidth on full-desktop pixels, requires macOS Screen Recording permission, and exposes other windows and alerts. `SwiftalPreview` avoids those costs. Introduced in `v0.15.0` and upgraded in `v0.23.0` with zero-copy video capture and QUIC transport, it shares only one explicitly selected `SwiftalHostView` Metal surface. Other windows, menus, and overlaid native text fields stay local on the Mac. It uses no Screen Recording permission, and inside Design Studio's paired Hub workflow it needs no iOS `NEPacketTunnelProvider` VPN extension. Production `CydeckMenu` does not link `SwiftalPreview`; only the standalone development publisher `CydeckPreview` exposes it.

The `v0.23.0` capture path eliminates CPU pixel copies on the producer side and pairs hardware video encoding with a lossless LZFSE settle frame.

| Capture path | Backing store and buffer setup | Producer CPU copy | Max FPS | Encoding |
| --- | --- | --- | --- | --- |
| `PreviewSurfaceTap` (`v0.23.0`) | `IOSurface`-backed `32BGRA` `CVPixelBuffer` (`CVPixelBufferPool`, min 6, `inFlightLimit = 2`) | 0 | 60 fps | `VideoToolbox` HEVC (8/14/22 Mbps) + 150 ms lossless LZFSE (max 4 MiB) |
| `PreviewFrameTap` (`.tcpLossless`) | Shared `MTLBuffer` blit + CPU row-depadding | CPU copy per frame | 15 fps | Lossless LZFSE `CGImage` (max 4 MiB) |

`PreviewSurfaceTap` renders the final Metal pass (after Liquid Glass, CRT, 3D, and particle passes) directly into an `IOSurface`-backed `32BGRA` `CVPixelBuffer`. `LiveVideoSenderPipeline` encodes those buffers with hardware `VideoToolbox` HEVC (`RealTime = true`, no B-frames, `MaxFrameDelayCount = 1`, `MaxKeyFrameInterval = 120`, fixed resolution-tiered bitrates of 8/14/22 Mbps). When `maxInFlight = 2` is full, excess frames drop before encoding so the GOP reference chain stays intact. Lossy video softens crisp UI typography and thin borders once motion stops, so after 150 ms of stillness the pipeline sends one lossless LZFSE settle frame (capped at 4 MiB) tagged with a monotonic `generation` counter so stale settle frames never overwrite newer video. On the iPhone, `VTDecompressionSession` decodes straight into an `IOSurface` assigned to `CALayer.contents`.

Standalone `SwiftalPreview` defaults to `.automatic`: it binds both QUIC (`NWProtocolQUIC`, ALPN `swiftal-live-q1`, TLS 1.3, `.perGOP` unidirectional streams so a new keyframe immediately cancels stale GOP streams, plus `AUX1` settle streams) and TCP (`ChaCha20-Poly1305` with HKDF directional keys and `{"cap":"hevc1"}` upgrade). Inside Design Studio, port `4747` handles one-time QR pairing and port `4748` runs the paired Hub API, SSE feed, and live-preview tunnel. Tapping a target calls `POST /v1/hub/live-preview/start`, which atomically renames a publisher's `.json` metadata file (such as `CydeckPreview`) to `.request`, mints a single-use 32-byte (64-hex) peer-bound `tunnelToken` with a 120 s TTL, and connects over `POST /v1/hub/live-preview/tunnel`. Because `.inProcess` `Swiftail` exposes TCP `ByteStreamConnection` streams rather than raw UDP QUIC, paired Hub `4748` runs `PreviewLiveSession(transport: .tcpVideo)` over `.tcpVideo` with no iOS VPN extension. Port `4749` handles RemoteSudo-gated remote pairing and recovery, while port `4751`→`127.0.0.1:54751` carries the ad-hoc Cydeck live-view relay (its standalone iOS `LiveRelayClient` uses OS `NWConnection`, so it needs device-level tailnet routing). Regarding version provenance: `Swiftal` `v0.23.0` is tagged, whereas Design Studio's paired `HubLivePreview` and `.tcpVideo` upgrade sit uncommitted in the local `design-workbench` working tree (build 21) on top of tagged `v0.3.0` (build 18).

Touch input stays strictly in-process. On the iPhone, `LiveTouch` maps touches inside the aspect-fit letterbox rectangle to normalized `[0, 1]` × `[0, 1]` coordinates (ignoring the bars) and classifies Tap (under 8 pt and 0.4 s), Scroll (8 pt or more before 0.4 s), and Drag (0.4 s hold before 8 pt) into JSON `LiveEvent` records (out of 6 kinds `down`, `drag`, `up`, `hover`, `leave`, `scroll`, `hover` is macOS-viewer-only and not emitted by iPhone; 4,096 B record cap, 256-event queue cap). On the Mac, `LiveInput.apply(_:to:)` calls `SwiftalMetalView` and `SwiftalEngine` callbacks directly (`setGlassPointer`, `handleTap`, `handlePointer`, `handleHover`, `handleScroll`). It creates zero `CGEvent` objects, so the Mac's physical mouse cursor and active window focus stay untouched.

## The agent actuation layer splits Mac apps, Apple devices, and browsers into 3 tools

Each target has its own input path and its own risks. Mac apps go through the Accessibility (AX) API, simulators and devices through the same input path Xcode uses, and web pages through a browser engine. Putting all three into one tool would stretch that tool's permissions across all three areas, so there are 3 tools. They share three rules: background-first execution, per-target FIFO queues, and boundaries that only a person can cross.

### Mac Pilot drives Mac desktop apps only

[Mac Pilot](https://github.com/Froloth/mac-pilot) (`mac-cu` `v3.2.0`, GPL-3.0) exposes 4 MCP tools: `get_app_state`, `act`, `browser`, and `tutor`. Input is attempted in the background through AX first. `InputSafety` stops agent input when a person takes over, and pressing `Esc` 2 times is an emergency stop. `ElementGuard` and AX readback confirm the target and the result of each input.

Mac Pilot sends no external telemetry; `v3.0.0` removed the OpenAI `decide` tool and the `verify` argument. OS security prompts, System Settings, credential sheets, and RemoteSudo's Mac UI are refused before any input. `tutor` never clicks or types; it only shows a person where to act. Remote approval goes through RemoteSudo, and only an Apple-signed build can use it. Mac Pilot talks to a local companion process over the one-way Companion Protocol v1 (`companion-v1.sock`). Simulator and device control moved out to GestureHub in Mac Pilot `v2.0.0`, and Mac Pilot `v2.3.0` added automatic handoff.

### GestureHub owns Xcode simulators and real Apple devices

[GestureHub](https://github.com/Froloth/GestureHub) (`v2.3.0`, GPL-3.0, macOS 26 or later) covers the Xcode Simulator, real Apple devices, and a 3D foldable `iPhone Duo` stage rigged with 31 bones. The `iPhone Duo` live screens update zero-copy in 0.05 ms. It sends real multi-touch with up to 10 fingers, past the Simulator's 2-finger limit.

It also has features for repeatable tests. A simulator `freeze`/`thaw` at 0% CPU takes under 10 ms, and APFS CoW snapshots roll state back. The Mach-O `LC_UUID` install cache answers in under 5 ms, and a Vision OCR tap finds text and taps it in 0.26 s. There is a proxy-free `URLSession` mock, a Speedscope-format CPU profiler, a HIG-based `ax audit`, a Safari-free `WKWebView` inspector, and the `SensorReplay` SDK. MCP v2 groups everything into 8 domain tools, and the tool schema is 48% smaller than the 41 legacy tools. Web Hub (`gesturectl serve`) and `gesturectl-remote` allow control from a browser or another OS.

### BrowserHub is still moving the browser paths into one place

[BrowserHub](https://github.com/Froloth/BrowserHub) (GPL-3.0) is merging the 3 browser routes of `mac-cu` (`apple_events`, `extension`, `devtools`) with `FrolothBrowser` on the `docs/agent-browser-plan` branch. From `FrolothBrowser` it brings the `automated_chrome` engine, `@eN` snapshot references, the `t`/`h` switch that lets a person take over, and the native pixel portal `ABPortal`. The `chromium` and `webkit` engines are experimental. A single daemon keeps a FIFO write queue per engine and never calls `Runtime.enable`. The menu bar app's tokens are checked by the Design Workbench linter. It has not reached `1.0.0`, and until it does, the README says to use the `browser` tool of `mac-cu`.

## RemoteDebug handles build installs and review, and Cydeck handles hardware observation

[RemoteDebug](https://github.com/oozoofrog/remotedebug) (`v0.2.0-87`, MIT) is a Mac menu bar app plus 2 universal iPhone and iPad apps (`RemoteDebugPhone`, `RemoteDebugVPN`). When an agent publishes a Debug build on the Mac, the iPhone app installs it over the air with `itms-services`. The embedded Swiftail and an automatic VPN open that install path. When the iPhone and the Mac share a Wi-Fi network, they find each other over Bonjour (`_remotedebug._tcp`) and connect directly over TLS 1.3 with a pinned public key.

On the agent side, the README lists 19 MCP tools plus the `rd` CLI. The MCP schema actually connected in my environment adds `remotedebug_feedback_checklist` and `remotedebug_feedback_issue`, for 21. Only a person can approve pairing. It uses a keyless invite link and a 6-digit confirmation code, and approving from a trusted device requires Face ID, Touch ID, or the device passcode. Agents can list and deny pending requests, but they never receive the confirmation code.

New-build notifications arrive as APNs inline actions, which the README records as verified on a real iPhone. `RemoteDebugFeedback` delivers diagnostics to the Mac as encrypted `.afdiag` files. The iPhone's **검토** (Review) tab sends the checklist and option choices a person makes on an agent's draft back to the Mac agent. The answer travels over a Webhook that only reaches the Mac's loopback address, and agents get no tool that decides on a person's behalf.

[Cydeck](https://github.com/oozoofrog/cydeck) (`v1.16.0`, MIT, formerly AIStats, repository `aistats`) is a hardware monitor drawn in pure Metal with Swiftal `v0.23.0`. It has an `INTERNAL` cutaway view, a 6-slot external device bay (`IMPLANTS`) that triggers no TCC permission prompts, and `SCAN`, `TRACE`, and `ORPHAN` views. Killing an orphan process runs only after a person confirms it in the UI. `cydeck mcp` offers 14 local MCP tools. Each response is capped at 4 KiB, and passing a `since` cursor returns only what changed, so an agent that polls the same state does not burn tokens as fast. Production `CydeckMenu` does not link `SwiftalPreview`, and `aistats` does not depend on Swiftail directly; the development screen relay (`--cydeck-relay`, port `4751`) passes through Design Studio's Swiftail listener and RemoteSudo.

The comparison with Stats `v3.1.4` is in the [earlier post](/blog/aistats-to-cydeck-stats-benchmark-en/). Running each app alone for 15 seconds, the pre-rename build on Swiftal `0.6.0` with only the menu bar on used 0.73% CPU and 46 MB physical footprint, against 4.21% CPU and 74 MB physical footprint for Stats. I have not rerun that comparison on `v1.0.0` or later.

## In the trust boundary layer, RemoteSudo collects approvals and Swiftail carries the traffic

[RemoteSudo](https://github.com/Froloth/RemoteSudo) (`v0.7.0` build 66, MIT, formerly `kc-secret` and `FrolothRemote`) ships 2 CLIs, `remote-sudo` and `kc-secret`. None of its 15 MCP tools return secrets in plaintext. The `kc-secret run` broker injects a secret, runs the command, and masks the value as `[REDACTED]` in the output. The CLI and the daemon verify each other's process with `LOCAL_PEERTOKEN` and `SecCodeCopyGuestWithAttributes`.

When the Mac locks, cached keys are evicted (Zero-Key-When-Locked). If a remote approval arrives while it is locked, the approving device seals only the requested item's key with RFC 9180 HPKE and sends it to the Mac. Approval is Any-One-Device-Wins: the request goes out at once to `RemoteSudoMac`, `RemoteSudoIOS`, a standalone `RemoteSudoWatch`, and FIDO2 WebAuthn passkey sessions, and the first valid decision wins. Requests travel over CloudKit Private DB and embedded Swiftail P2P. Agents borrow permissions through time-limited capability leases, and people outside the broker receive values through one-time E2EE Sealed Drops.

The remote screen is RFB 3.8 ARD over Tailscale. Remote display resolution changes go through TCP `49583`. Those requests must be signed with the paired key, and a 30-second safety timer reverts to the original resolution unless confirmed. Remote approval for Mac Pilot, pairing and relay for Design Studio (`4749`) and Cydeck (`4751`), and host-gate approvals such as Xcode MCP folder access all go through RemoteSudo. With one approval channel, there is one screen for a person to check.

### Swiftail keeps connections alive over DERP relays across mobile networks and firewalls

[Swiftail](https://github.com/oozoofrog/Swiftail) (`0.1.4`, BSD-3-Clause) is written in Swift 6 strict concurrency with no third-party packages and no C code. Noise ts2021, WireGuard, DERP, STUN/disco, `SwiftailNetstack`, `utun`, MagicDNS, ACME DNS-01, and Tailnet Lock are all implemented in Swift. RemoteDebug, RemoteSudo `v0.7.0`, and Design Studio `v0.3.0` embed it and share the same encrypted mesh transport. The decision to move from Go `tsnet` to Swiftail, and the measurements that followed, are in the [33-day chronicle](/blog/remote-mac-ai-trust-and-swiftail-en/).

DERP relay handling is a core survival layer here, not an afterthought. Embedding Swiftail `.inProcess` on Mac and iPhone lets Design Studio skip an iOS `NEPacketTunnelProvider` VPN extension and avoid iOS's single-active-VPN conflict. RemoteDebug intentionally uses `.utun` on iOS instead, when Safari and `itms-services` need OS-level routing to port `443`. In `.inProcess` mode there is no OS Tailscale daemon, so the app's own `TailnetNode` must survive carrier CGNAT, symmetric NAT, cafe and corporate firewalls that block UDP, IPv6-only plus CLAT cellular (`pdp_ip0`), and Wi-Fi to cellular switches.

From cold start, data leaves over DERP immediately (outbound TLS port `443`, `GET /derp HTTP/1.1`, `Upgrade: DERP`) while STUN (`3478`) and disco (`Ping`, `Pong`, `CallMeMaybe`) probe direct UDP endpoints. A real-tailnet 100 MiB transfer log records this behavior directly: `"relayed for the first 3 seconds and then direct"`. Once a UDP `Pong` validates a candidate, `PeerPathState` promotes `bestAddr` with `trustDuration = 6.5 s` and `heartbeatInterval = 3 s`, switching to UDP-only. When trust expires at 6.5 s, `planSend` dual-sends over UDP and `homeDERP` while re-probing; if no reply arrives before `pingTimeout = 5 s`, it clears `bestAddr` and falls back to DERP-only. During Wi-Fi to cellular or airplane-mode transitions, host apps call `setDefaultInterface(_:)`. `DefaultLink` checks the default interface's addresses, tears down stale DERP links, opens `homeRegion` on the new physical interface, rebinds UDP, clears direct trust, and reconnects control with zero backoff.

That behavior was verified on an iPhone 14 Pro cellular path. Earlier single-IPv4 DERP dialing failed 18/18 HTTPS probes over 66 s when the path reported `supportsIPv4=false`, `supportsIPv6=true`, and `192.0.0.x` CLAT. Switching to concurrent IPv4 and IPv6 DERP dialing fixed it: DERP region 7 connected in the same second, HTTPS probes recovered in about 4 s (first reply in 0.26 s over relay, 59/59 consecutive successes over 76 s), and direct UDP over CLAT came up 5 s later. Wi-Fi to cellular and cellular to Wi-Fi switches recovered in about 4 s; airplane mode off to `en0` recovered in about 2 s.

End-to-end encryption over DERP is enforced by module boundaries. `SwiftailDERP` does not import `SwiftailWireGuard` or `SwiftailEngine`. `WireGuardDevice` seals every IP packet with `Noise_IKpsk2_25519_ChaChaPoly_BLAKE2s` (`CryptoKit.ChaChaPoly.seal`) before `Magicsock` passes opaque ciphertext to `DERPConnection.send` (`[0x04] || len || 32B peer NodePublicKey || ciphertext` over TLS `443`). A DERP relay server sees only node public keys, frame lengths, and packet timing, never plaintext IP headers, ports, or payloads.

### Swiftail 0.1.4 DERP outbox batching raised loopback throughput by 2.75x

In `0.1.4`, Swiftail coalesces per-region DERP writes into `DERPOutbox` batches capped at 32 datagrams or 64 KiB TLS writes. While connected, it applies backpressure instead of dropping oldest packets during bursts. When a link closes, it cancels capacity waiters immediately rather than blocking for 5 s, and it drains receive events in one pass.

Measured in a local loopback Go `tailnet` harness on a 12-core Apple Silicon Mac (`SWIFTAIL_RUN_BENCHMARKS=1`, `swift test -c release`, 100 MiB payload verified `bytes+sha256-ok`, median of 5 interleaved runs, `swift-to-go`, DERP-only with `setNeverDirectUDP(enabled: true)`):

| Stage (DERP-only 100 MiB) | Throughput | Wall time | CPU time |
| --- | ---: | ---: | --- |
| Baseline (`S2(b)` off) | 38.01 MiB/s | 2.631 s | Swift CPU 6.86 s |
| `BinaryCoding` + `S2(b)` SACK + RFC 3042 | 44.49 MiB/s | - | - |
| `0.1.4` DERP batching | 104.50 MiB/s | 0.957 s (0.947-0.961 s) | Swift CPU 1.99 s |
| Same-run `go-to-go` control | 107.52 MiB/s | 0.930 s | Go CPU 6.94 s (entire Go harness process) |

Throughput rose 2.75x and Swift CPU time fell 3.45x, nearly matching the same-run `go-to-go` control (107.52 MiB/s, 0.930 s). Note the CPU measurement caveat: Go CPU 6.94 s covers the entire Go harness process (both Go peers plus the local DERP server), so it is not an apples-to-apples comparison against single-peer Swift CPU 1.99 s. Also, RemoteDebug and Design Studio currently pin Swiftail `0.1.3`, so the `0.1.4` DERP batching changes live in Swiftail itself and are not yet bundled in those two apps.

| Port or name | Transport | Tool | Purpose |
| --- | --- | --- | --- |
| `4747`→`4748` | Swiftail, one-time QR pairing | Design Studio | Project/canvas traffic and paired `SwiftalPreview` `.tcpVideo` tunnel |
| `4749` | RemoteSudo pairing invite | Design Studio | Remote requests from a trusted iPhone |
| `4751`→`127.0.0.1:54751` | RemoteSudo relay (`--cydeck-relay`) | Cydeck, Design Studio | Cydeck Metal view relay |
| TCP `49583` | Signed with the paired key | RemoteSudo | Display resolution switch, 30 s auto-revert if unconfirmed |
| RFB 3.8 (ARD) | Tailscale | RemoteSudo | Remote screen |
| `_remotedebug._tcp` | Bonjour, pinned TLS 1.3 | RemoteDebug | Direct connection on the same Wi-Fi |
| `itms-services` | Swiftail, automatic VPN | RemoteDebug | OTA install of Debug builds |
| `companion-v1.sock` | Local Unix socket, one-way | Mac Pilot | Companion Protocol v1 |
| Loopback Webhook | Mac loopback address only | RemoteDebug | Review tab decisions |
| TCP `443` | TLS (`Upgrade: DERP`) | Swiftail | DERP relay for cold start, fallback, and UDP-blocked paths |
| UDP `3478` | STUN | Swiftail | External endpoint discovery and home DERP latency |

## Limits and what is not measured

- BrowserHub has not reached `1.0.0` and is still migrating features on the `docs/agent-browser-plan` branch. Its README says to use the `browser` tool of `mac-cu` until `1.0.0` ships.
- `SwiftalPreview` captures only one `SwiftalHostView` Metal surface. It cannot preview arbitrary AppKit or SwiftUI apps, desktop pixels, menus, or overlaid native text fields. Input is single-pointer only: no multi-touch or pinch, right-click, keyboard/IME, or remote viewport and DPR resizing, and mismatched aspect ratios letterbox.
- On iOS, `SwiftalPreview` is foreground-only. Backgrounding ends `PreviewLiveSession`, and `IOSPairedHubClient` stops `.inProcess` Swiftail after a 15 s grace period. Sessions allow a single viewer for up to 15 min, with fixed 8/14/22 Mbps HEVC bitrate tiers and no congestion-driven ABR. Design Studio's paired `HubLivePreview` and `.tcpVideo` upgrade sit in the local `design-workbench` working tree (build 21) on top of tagged `v0.3.0` (build 18); paired Hub `4748` runs over TCP streams without QUIC per-GOP isolation, and the ad-hoc Cydeck relay `4751` needs device tailnet routing on iOS.
- `SwiftalBench --preview` and `--video` loopback numbers, live Wi-Fi, Tailscale direct UDP, and cellular DERP FPS, iPhone touch-to-photon latency, and iPhone battery and memory usage are not measured.
- Swiftail `0.1.4` is pre-1.0, implements an unofficial Tailscale control protocol, and has not been audited by independent human security experts (an AI-assisted review finished on 2026-11-17, and that is all). RemoteDebug and Design Studio currently pin `0.1.3` and do not bundle `0.1.4` DERP batching yet.
- Outer UDP and STUN in Swiftail are IPv4-only, so pure IPv6-only cellular networks without CLAT stay on IPv6 TCP `443` DERP. It does not run HTTPS latency probing when UDP and STUN are blocked, and host apps must call `setDefaultInterface(_:)`. Production WAN Tailscale DERP throughput, `go-to-swift` and bidirectional DERP-only 100 MiB transfers, and post-`0.1.4` real-device cellular remeasurements are not measured.
- The Cydeck vs. Stats `v3.1.4` comparison (0.73% and 46 MB vs. 4.21% and 74 MB) was measured on the pre-rename build on Swiftal `0.6.0`, each app running alone for 15 seconds. `v1.0.0` and later, `v1.16.0` included, have not been compared with Stats again.
- The Swiftal 10,000-cell benchmark (0.022 ms on the main thread) is a single-machine README result from an Apple M4 Pro on macOS 27.2.1 with `-c release`. It does not guarantee the same frame time in other apps or on other hardware.
- The RemoteDebug README marks automatic VPN on/off, some same-network direct-connection checks, and VPN switching between the two iOS apps (`RemoteDebugPhone` and `RemoteDebugVPN`) as not yet verified on a real iPhone. APNs inline actions were verified on a real iPhone.
- Total memory with all 8 tools running at once on the 24 GiB M4 Pro, iPhone battery drain, and end-to-end latency have not been measured.

## 3 boundary rules you can reuse in another setup

1. Give each target its own tool. Targets differ in input paths and risks, so one tool's permissions should not spill over to another target. When several agents use the same target, a per-target FIFO queue sets the order.
2. Make approvals and pairing finish only on a person's device. Agents may create requests and read the pending list, but they cannot receive confirmation codes or approve on a person's behalf. RemoteDebug's 6-digit confirmation code and RemoteSudo's Any-One-Device-Wins approval follow this rule.
3. Let the tool limit the shape and size of what an agent receives. Secrets arrive as leases and `[REDACTED]` output instead of plaintext; hardware state arrives under a 4 KiB cap with `since` deltas.
