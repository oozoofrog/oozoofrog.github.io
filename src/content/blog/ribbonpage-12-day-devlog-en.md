---
title: "Twelve days building Ribbonpage for iPhone and Mac"
summary: "I built Ribbonpage over twelve days to read saved web articles on iPhone and Mac as local Markdown files. This log covers two renames, replacing WKWebView with TextKit 2, a pure-Swift extractor, on-device translation bugs, and three extracted Swift packages."
date: 2026-11-30 12:00:00 +0900
categories: [iOS, macOS, Swift]
tags: [Ribbonpage, Markdown, TextKit, Translation]
---

*Read the Korean version at [Ribbonpage를 만든 12일, 로컬 마크다운 리더 개발 기록](/blog/ribbonpage-12-day-devlog/).*

I wanted to read every web article I came across on my iPhone. If I shared a page from Safari on my Mac, I wanted the text and images available on my phone without depending on a third-party server. I handled product, design, and engineering myself. Ribbonpage saves each article as a Markdown file alongside a local images folder and syncs that folder over iCloud between iPhone and Mac.

This chronological log covers twelve days of building and using the app from November 18 to November 30, across 555 commits including merges. On the final day, I extracted the core engines into three public Swift packages: [OozooHTML](https://github.com/oozoofrog/OozooHTML), [OozooMarkdown](https://github.com/oozoofrog/OozooMarkdown), and [OozooReader](https://github.com/oozoofrog/OozooReader).

## Two renames and app review

When I started on November 18, I named the app Pressleaf. Mozilla Readability dropped every subheading when I extracted a Substack post. I inspected the DOM and found that anchor links attached to headings caused Readability to strip the headings along with the links. I removed anchor links next to headings before extraction, and the headings stayed intact.

I downloaded images into the document folder and rewrote their Markdown paths to local files. When an image download failed, I left the original URL in place so the app could retry it later.

On November 19, I renamed the app twice in one day. Pressleaf was already taken, so I switched to Webmarks, then found that taken as well. By the end of the day, I updated the app name and bundle identifiers to Ribbonpage.

On November 20, I submitted iOS and macOS 1.0.0(35) for review. The app moves each saved article as a document folder into the library and indexes it in SwiftData. When migrating a local library to iCloud, the app calls `FileManager.setUbiquitous` on each document folder.

## Starting with WKWebView and JavaScript bridge overhead

The first reader used `WKWebView`. One HTML and CSS pipeline handled Markdown, tables, code blocks, and PDF print styling on both iPhone and Mac. To keep saved web content safe offline, I used a non-persistent `websiteDataStore`, set `allowsContentJavaScript = false`, and applied a strict `default-src 'none'` Content Security Policy. A custom `WKURLSchemeHandler` served local images only from the active document folder.

Adding reader features meant routing more state through JavaScript. Scroll-position persistence, footnote jumps, quote copying, and speech synthesis with `AVSpeechSynthesizer` all passed through `WKUserScript`, `evaluateJavaScript`, and `WKScriptMessageHandler`. Loading HTML strings with `baseURL: nil` set the document URL to `about:blank`. Because of that, `WKNavigationDelegate` had to separate external link blocking from `about:blank#` footnote navigation. Quote copying wrote both Markdown and plain-text pasteboard slots so standard notes apps could paste the text. Speech synthesis needed a separate DOM script to collect paragraphs while skipping code blocks, tables, and footnotes, and then highlight and center the active paragraph.

Right after launch, across `v1.0.1(36)` on November 21 and `v1.0.2(37)` on November 23, web-view bugs appeared in daily use. Reading and writing scroll-position files on the main thread caused brief stalls in iCloud libraries. I moved that file I/O to a background queue and ignored late restore values after the user started scrolling, which stopped the view from snapping back. On iPhone, returning from the background triggered `webViewWebContentProcessDidTerminate` and left a blank white page. I handled that callback to stop speech and reload the page once the app became active.

Each new feature added more code to the JavaScript bridge, and opening another article still required loading a full HTML document. On November 24, I benchmarked nine library documents without images on Mac:

- Fresh `WKWebView` took 79 to 247 ms.
- Reused `WKWebView` took 31 to 76 ms.
- The TextKit prototype took 2 to 63 ms.

That day I decided to build a native TextKit 2 reader and keep the HTML and CSS pipeline for PDF export.

## Tables in TextKit 2 rendered as file icons

Later on November 24, I added tables using `NSTextAttachmentViewProvider` on the iOS Simulator. Instead of a table, iOS drew a generic file icon. On Mac, the table region stayed blank on first open. I wanted a single TextKit 2 text view so text selection stayed continuous across paragraphs. I inserted empty `NSTextAttachment` placeholders for tables and code blocks, then placed the table views over the frames computed by `NSTextLayoutManager`. Cells appeared on both platforms.

That introduced a scroll conflict. On iPhone, horizontal table scrolling conflicted with vertical article scrolling. I restricted horizontal drags on a table to cases where the table is wider than the viewport and `abs(velocity.x) > abs(velocity.y)`. When a table scrolls off-screen, the reader stores its horizontal offset and detaches the view. I made the native reader the default and kept the web reader as a fallback option in settings.

I grouped Markdown parsing and table-cell extraction into `OozooMarkdown`. I also split out modules for images, LaTeX, code syntax highlighting, and `OozooMermaid` so the document model had zero dependency on UIKit or AppKit.

On November 26, I measured article open times on an iPhone 14 Pro running build 66 with 17 documents in the library and 0 pending downloads. A 20,041-byte article opened in 181 ms, and a 15,849-byte article opened in 205 ms. I do not have a matched before-and-after measurement on the same document.

## Replacing the JavaScript web extractor with pure Swift

November 27 is the commit date for `v1.1.0(68)`. Earlier, I had written a rule to consider a custom extractor only if three separate domains failed in the same way. I dropped that rule before reaching three domains because every extraction change required keeping a JavaScript bundle and Swift tests in sync. I kept `WKWebView` only to load the page and take a DOM snapshot. I moved HTML5 parsing, Readability, and Markdown conversion into a pure Swift module called `OozooHTML`.

Two sites failed right away. MDN code examples sit inside open shadow roots, so `outerHTML` dropped all the code. During snapshotting, I walked open shadow roots and inlined their HTML in order. Mobile Wikipedia wraps article sections in nested collapsible containers, so the extractor had to unwrap them starting from the innermost container and strip heading edit links.

On November 28, ahead of development build `1.2.0(78)`, I ran 54 URLs through both the JavaScript and Swift extractors and diffed the final output. A Naver Blog link produced identical output on Mac. That looked like a match until I checked the output and saw both extractors had failed to find the article body. To measure extraction quality, I ran both implementations against a corpus of 95 saved HTML files.

## Three on-device translation bugs in a row

The same day, I started integrating Apple's on-device `TranslationSession`. Rather than sending raw Markdown, the reader splits parsed paragraphs and table cells into translation units. On OS 26.0 through 26.3, batch translation accepts plain text only; starting in 26.4, it accepts formatted `AttributedString`. Three bugs came up during testing:

1. **Batch calls dropped formatting.** On macOS 27.2.1, batch-translating paragraphs containing links or emphasis returned translated text with `attributedTargetText` set to `nil`. Calling `translate(_:)` on one unit at a time preserved the attributes. I switched formatted units to per-unit calls and fell back to plain text only when the attributed response could not be used.
2. **Scroll position jumped about 400 points.** On the final day, toggling translation far down a long article on iPhone shifted the reading line by about 400 points. TextKit logs showed the target line at the expected Y coordinate, while UIKit rendered a different sentence on screen. Swapping `attributedText` mid-document caused the desync. I recorded the active paragraph anchor, jumped to the top to replace the text, and scrolled back to the anchor.
3. **First tap returned `unsupported`.** For a language pair already downloaded on the device, the first tap after launching the app reported that translation was unsupported, while a second tap worked. `LanguageAvailability` returned `unsupported` on the first lookup. I changed the flow to call `prepareTranslation()` on the session whenever uncached units exist, and to show the unsupported alert only if the session itself throws that error.

On an iPhone 14 Pro running iOS 27.2.1 with build 82, I re-opened the same Chinese X post that had been failing. All 168 units translated on the first tap, and toggling translation off and on kept the same paragraph and image anchored in place.

## One space left asterisks in exported PDFs

Build 84 added the article title to translation, but exporting still output the original text only. Build 85 split the share menu into Original and Translated while leaving the source file in the library untouched.

To reassemble translated Markdown without corrupting code blocks or table syntax, the exporter reads the original Markdown as a byte array and replaces translated inline spans starting from the end so earlier byte offsets never shift.

Opening a translated PDF showed literal asterisks around bold text. Translation had produced `**혜택을 **` with a trailing space before the closing delimiter, which prevented the Markdown parser from closing the emphasis span. In build 86, I moved leading and trailing whitespace outside the delimiters, and fell back to HTML tags when the trimmed boundary landed next to punctuation or symbols. The regression test checks this string:

```markdown
사실 **숨겨진 혜택을** 놓쳤고 <strong>(두 번) 냈습니다</strong>.
```

The test re-parses this string and verifies that it produces two emphasis spans.

## Extracting the engines into three public Swift packages

As the final step on November 30, I extracted four internal engines, `OozooMarkdown`, `OozooHTML`, `OozooWebReader`, and `OozooNativeReader`, into three public Swift Package Manager repositories:

- [OozooHTML](https://github.com/oozoofrog/OozooHTML) is a zero-dependency pure Swift HTML5 parser, Readability extractor, and Turndown and GitHub Flavored Markdown converter. It targets iOS 16 and macOS 13 and has 40 tests.
- [OozooMarkdown](https://github.com/oozoofrog/OozooMarkdown) provides five products, `OozooMarkdown`, `OozooMarkdownImage`, `OozooLaTeX`, `OozooCodeSyntax`, and `OozooMermaid`, with no UIKit or AppKit dependency in the core model. It targets iOS 16 and macOS 13 and has 115 tests.
- [OozooReader](https://github.com/oozoofrog/OozooReader) bundles `OozooWebReader` and `OozooNativeReader`. Its package manifest targets iOS 26 and macOS 26 and has 10 tests, 4 for web and 6 for native.

Extracting `OozooHTML` and `OozooMarkdown` was quick because I had already kept UIKit and AppKit out, so both target iOS 16 and macOS 13. `OozooHTML` still had an app-specific math attribute named `data-ribbonpage-notation`. I changed the default to `data-oozoo-math-notation` and passed the old name as an option from Ribbonpage for compatibility.

Separating the readers took more work. I moved the custom image scheme, Content Security Policy, and iCloud scroll-position files out of `OozooWebReader` into the host app. I also removed a reverse dependency where image copying called the native renderer. After those changes, `OozooWebReader` compiles for iOS 16 and macOS 13.

In `OozooNativeReader`, I kept only TextKit 2 layout, overlay positioning, and bitmap rendering for tables, math, and diagrams. I moved storage, themes, translation sessions, speech synthesis, and clipboard handling to the host. Because of existing SwiftUI font APIs, `OozooNativeReader` and the combined `OozooReader` manifest stay at iOS 26 and macOS 26. Both reader modules are read-only views, not text editors.

On the local branch before publishing, all standalone package tests passed with 115 tests in `OozooMarkdown`, 40 in `OozooHTML`, 4 in `OozooWebReader`, and 6 in `OozooNativeReader`. The run also passed 392 `RibbonpageCore` Release tests, iOS Simulator and macOS app builds, and 0 SwiftLint violations across 360 files. Runtime testing on iOS 16 and macOS 13 and on-device UI verification after package extraction are still pending.

## Version log

Tag dates reflect commit timestamps, and numbers in parentheses are build numbers.

| Date | Milestone |
| --- | --- |
| 11/18 | Started iPhone and Mac app as Pressleaf |
| 11/19 | Renamed to Webmarks, then Ribbonpage with updated identifiers |
| 11/20 | Submitted iOS and macOS 1.0.0(35) for review |
| 11/21 | Tagged v1.0.1(36) |
| 11/23 | Tagged v1.0.2(37) |
| 11/27 | Tagged v1.1.0(68) |
| 11/28 | Development build 1.2.0(78) |
| 11/30 | Development build 86, 12 days after the first commit across 555 commits including merges |
| 11/30 | Extracted and verified 4 engines across 3 public Swift Package Manager repositories: `OozooMarkdown`, `OozooHTML`, and `OozooReader` |

[How to save links from Safari on iPhone and Mac](/ribbonpage/support/)
