---
title: Ribbonpage를 만든 12일, 로컬 마크다운 리더 개발 기록
summary: 제가 본 웹 글을 전부 아이폰에서 읽고 싶었습니다. Safari에서 글을 저장하는 앱을 만들고 직접 쓰기 시작했습니다. 이름을 두 번 바꾼 일, WKWebView를 TextKit 2로 바꾼 과정, 순수 Swift 본문 추출기, 기기 내 번역 버그, 핵심 엔진 네 개를 공개 패키지로 분리한 기록입니다.
date: 2026-11-30 12:00:00 +0900
categories: [iOS, macOS, Swift]
tags: [Ribbonpage, Markdown, TextKit, Translation]
---

*Read the English version at [Twelve days building Ribbonpage for iPhone and Mac](/blog/ribbonpage-12-day-devlog-en/).*

제가 본 웹 글을 전부 아이폰에서 읽고 싶었습니다. 맥에서 보던 글을 Safari 공유 메뉴로 보내면 아이폰에 본문과 그림이 그대로 남았으면 했습니다. 기획도 디자인도 개발도 혼자 맡았습니다. 그렇게 만든 Ribbonpage는 글 한 편을 Markdown 파일과 이미지 폴더로 저장하고, iCloud 동기화로 아이폰과 맥에서 같은 글을 엽니다. 열흘 남짓 굴리며 겪은 문제와 마지막에 핵심 엔진을 공개 패키지로 떼어 낸 과정을 날짜순으로 정리하겠습니다.

## 이름을 두 번 바꾸고 앱 심사를 제출했습니다

11/18에 앱을 시작할 때 붙인 이름은 Pressleaf였습니다. Mozilla Readability로 Substack 글을 가져오니 본문 소제목이 모두 빠졌습니다. 뜯어 보니 소제목에 붙은 앵커 링크 구조가 Readability에 걸려 제목까지 같이 지워지고 있었습니다. 본문을 뽑기 전에 소제목 옆 앵커 링크만 떼어 내니 제목이 그대로 남았습니다.

이미지는 내려받아 문서 폴더 안에 넣고 Markdown 경로를 로컬로 바꿨습니다. 실패한 이미지는 나중에 다시 받을 수 있게 원래 주소만 남겨 뒀습니다.

11/19에는 하루 만에 이름을 두 번 바꿨습니다. Pressleaf가 이미 쓰이는 이름이라 Webmarks로 정했더니 이 이름도 이미 있었습니다. 결국 그날 이름과 식별자를 Ribbonpage로 바꿨습니다.

11/20에 iOS와 macOS 앱 1.0.0(35)의 심사 제출을 마쳤습니다. 저장한 글은 문서 폴더를 보관함으로 옮긴 뒤 SwiftData 색인에 넣고, 로컬 보관함을 iCloud로 옮길 때는 폴더마다 `FileManager.setUbiquitous`를 호출합니다.

## 첫 리더를 WKWebView로 띄우고 겪은 일들

첫 버전의 읽기 화면은 `WKWebView`로 시작했습니다. 아이폰과 맥 양쪽에서 Markdown 본문과 표, 코드 블록, PDF 인쇄 CSS까지 HTML 한 벌로 바로 띄울 수 있었기 때문입니다. 대신 저장한 웹 글이 오프라인에서 안전하게 열리도록 스크립트와 외부 요청을 막았습니다. `websiteDataStore`를 비영구로 두고 `allowsContentJavaScript = false`로 페이지 안의 스크립트를 막은 뒤, `default-src 'none'` 중심의 엄격한 Content Security Policy를 걸었습니다. 로컬 이미지는 커스텀 `WKURLSchemeHandler`를 통해서만 현재 문서 폴더의 파일을 내주게 묶었습니다.

문제는 읽기 화면 위에 앱 기능을 하나씩 얹으면서 시작됐습니다. 읽던 스크롤 비율 저장과 복원, 각주 이동, 인용 복사, `AVSpeechSynthesizer` 기반 음성 읽기를 모두 `WKUserScript`, `evaluateJavaScript`, `WKScriptMessageHandler` 브리지로 이어야 했습니다. HTML 문자열을 `baseURL: nil`로 불러오면 문서 주소가 `about:blank`가 되어, 외부 링크 차단과 `about:blank#` 각주 이동을 `WKNavigationDelegate`에서 따로 갈라 줘야 했습니다. 인용 복사는 일반 메모 앱에 제대로 붙여넣기 되도록 클립보드의 Markdown 슬롯과 평문 슬롯 양쪽에 인용문을 넣었습니다. 음성 읽기도 코드 블록과 표, 각주를 제외한 문단만 DOM에서 뽑아 현재 읽는 문단을 강조하고 화면 가운데로 맞추는 스크립트를 따로 붙였습니다.

출시 직후 11/21의 v1.0.1(36) 태그와 11/23의 v1.0.2(37) 태그를 거치며 웹 리더 특유의 문제도 드러났습니다. 문서를 열거나 스크롤할 때 읽던 위치 파일을 메인 스레드에서 읽고 쓰다 보니 iCloud 보관함에서 화면이 잠깐씩 멈췄습니다. 파일 입출력을 백그라운드 큐로 빼고, 사용자가 이미 스크롤을 움직였다면 뒤늦게 도착한 복원 값이 화면을 도로 끌어올리지 않게 막았습니다. 아이폰에서 백그라운드에 다녀온 뒤 웹 콘텐츠 프로세스가 종료되어 `webViewWebContentProcessDidTerminate`가 호출되면 화면이 하얗게 비는 일도 있었습니다. 종료 콜백을 받아 음성을 멈추고, 앱이 다시 활성 상태가 될 때 페이지를 새로 불러오게 고쳤습니다.

기능을 붙일수록 `WKWebView` 브리지 코드가 늘어났고, 문서를 바꿀 때마다 웹 뷰를 새로 띄워 HTML 전체를 불러오는 시간도 길어졌습니다. 11/24에 맥에서 이미지를 제외한 보관함 문서 9개로 프로토타입을 측정했습니다. 웹 뷰를 새로 만들면 79에서 247 ms, 재사용해도 31에서 76 ms가 걸렸지만 TextKit 화면은 2에서 63 ms에 떴습니다. 결국 그날 TextKit 2 네이티브 리더를 새로 짓기로 결정했습니다. 다만 기존 HTML과 CSS 파이프라인은 PDF 내보내기에 계속 쓰기로 했습니다.

## 네이티브 리더에 표를 붙였더니 파일 아이콘이 떴습니다

11/24에 iPhone 시뮬레이터에서 `NSTextAttachmentViewProvider`로 표를 띄워 봤습니다. 표 대신 파일 아이콘이 나왔습니다. Mac에서는 처음 열 때 표 자리가 비어 있었습니다. 문단 사이에서 텍스트를 이어서 선택하려면 TextKit 2 텍스트 뷰를 하나로 유지해야 했습니다. 그래서 표와 코드 블록 자리마다 빈 `NSTextAttachment` 슬롯만 넣어 두고 `NSTextLayoutManager`가 잡은 좌표 위에 표 뷰를 직접 얹었습니다. 그러자 양쪽 다 셀이 제대로 보였습니다.

표를 얹고 나니 이번에는 스크롤이 충돌했습니다. 아이폰에서는 표가 화면보다 넓고 가로 속도가 세로보다 큰 `abs(velocity.x) > abs(velocity.y)` 조건일 때만 가로 드래그를 받도록 갈라 놨습니다. 표가 화면 밖으로 나가면 가로 스크롤 위치만 기억해 두고 뷰를 뗍니다. 이 네이티브 리더를 기본으로 두고, 기존 웹 리더도 설정에서 고를 수 있게 남겨 뒀습니다.

Markdown 파싱과 표 셀 읽기는 `OozooMarkdown`으로 모았습니다. 이미지, 수식, 코드 하이라이트와 다이어그램용 `OozooMermaid`까지 분리해 문서 모델이 UIKit과 AppKit에 의존하지 않게 만들었습니다.

11/26에는 빌드 66을 올린 iPhone 14 Pro에서 본문이 뜨는 시간을 직접 쟀습니다. 20,041바이트 본문은 181 ms, 15,849바이트 본문은 205 ms가 나왔습니다. 당시 보관함에는 문서 17개가 들어 있었고 다운로드 대기는 0건이었습니다. 다만 같은 문서로 수정 전후를 나란히 잰 값은 없습니다.

## 본문 추출기를 Swift로 옮기며 겪은 문제들

11/27은 v1.1.0(68) 태그가 가리키는 커밋 날짜입니다. 원래는 세 도메인에서 같은 본문 누락이 생기면 자체 추출기를 검토하자고 기록해 뒀습니다. 그 기준을 채우기 전에 다른 문제로 방향을 바꿨습니다. 규칙을 하나 고칠 때마다 JavaScript 번들과 Swift 테스트 양쪽을 맞추는 손품이 더 컸습니다. 결국 `WKWebView`에는 페이지를 불러와 스냅샷을 뜨는 일만 남기고, 파싱과 Markdown 변환은 Swift 모듈 `OozooHTML`로 합쳤습니다.

옮겨 놓고 보니 실제 웹 페이지 구조는 예상보다 복잡했습니다. MDN 코드 예제는 열린 shadow root 안에 들어 있어서 `outerHTML`만 떴더니 코드가 빠졌습니다. 스냅샷을 뜰 때 열린 shadow root 안쪽 HTML을 순서대로 따로 챙겨 넣었습니다. 모바일 위키는 본문이 여러 겹 접힌 래퍼로 감싸져 있어 가장 안쪽 래퍼부터 차례로 풀어 내고, 소제목 옆 편집 링크만 걷어 냈습니다.

11/28에 개발 버전 1.2.0(78)을 앞두고 JavaScript 추출기와 Swift 추출기에 같은 링크 54개를 넣어 최종 결과를 비교했습니다. Mac에서 네이버 블로그 링크도 결과가 똑같이 나왔습니다. 잠깐 안심했는데 뜯어 보니 둘 다 본문을 못 찾아서 일치한 것이었습니다. 추출 품질 자체는 저장해 둔 HTML 95개를 양쪽에 넣어 따로 대조했습니다.

## 기기 내 번역에서 연달아 걸린 세 가지

이날 기기 내 Apple Translation을 리더에 붙이기 시작했습니다. Markdown 원문을 그대로 넘기지 않고 파싱한 문단과 표 셀을 번역 단위로 쪼갰습니다. `TranslationSession`에 언어 쌍을 넘겨 처리하는데, OS 26.0부터 26.3까지는 평문만 일괄 번역할 수 있고 26.4부터는 서식이 담긴 `AttributedString`을 보낼 수 있습니다. 여기서 세 가지 문제가 차례로 나왔습니다.

첫 번째는 일괄 호출이었습니다. macOS 27.2.1에서 링크와 강조가 들어간 문단을 일괄 번역으로 보내니 번역문은 왔는데 `attributedTargetText`만 `nil`이었습니다. 같은 문단을 `translate(_:)`로 개별 호출하니 서식이 그대로 붙어 돌아왔습니다. 서식 있는 단위는 하나씩 보내고, 그 응답을 쓸 수 없을 때만 평문으로 다시 보내게 돌렸습니다.

두 번째는 스크롤 위치였습니다. 마지막 날 iPhone에서 긴 글을 한참 내린 뒤 번역을 켰더니 읽던 줄이 약 400포인트 밀렸습니다. TextKit 로그를 찍어 보면 목표 줄은 분명 읽던 높이에 있는데, 화면에 UIKit이 그려 놓은 건 다른 문장이었습니다. 글 중간에서 `attributedText`를 바꿀 때 생기는 어긋남이라, 읽던 문단 위치를 붙잡아 둔 채 일단 문서 맨 위로 올려 텍스트를 교체하고 나서 원래 문단으로 다시 옮겼습니다.

세 번째는 언어 설치 판정이었습니다. 분명 설치해 둔 언어 쌍인데 앱을 열고 첫 탭만 누르면 번역할 수 없다는 안내가 떴습니다. 바로 두 번째 탭을 누르면 문제없이 됐습니다. `LanguageAvailability`가 첫 조회에서만 `unsupported`를 돌려주고 있었습니다. 캐시에 없는 단위가 있을 때 세션에서 `prepareTranslation()`을 먼저 타게 고치고, 세션이 직접 지원 불가 오류를 낼 때만 안내를 띄웠습니다.

iOS 27.2.1과 빌드 82를 올린 iPhone 14 Pro에서 같은 중국어 X 글을 다시 열었습니다. 이번에는 첫 탭에 168단위가 끝까지 번역됐습니다. 번역을 껐다가 다시 켜 봐도 같은 문단과 이미지가 읽던 자리에 그대로 남아 있었습니다.

## 공백 한 칸 때문에 PDF에 남은 별표

빌드 84에서는 글 제목까지 번역에 넣었습니다. 그런데 화면에는 번역본이 보이는데 초기 설계대로 내보내기를 누르면 원본만 나갔습니다. 빌드 85에서 공유 메뉴를 '원문'과 '번역본'으로 나누고, 보관함에는 원본 파일이 그대로 남도록 정리했습니다.

번역본을 Markdown으로 다시 조립할 때는 원본을 바이트 배열로 읽고, 번역된 인라인 구간만 뒤에서부터 교체했습니다. 그래야 앞쪽 오프셋이 밀리지 않고 코드 블록이나 표 문법도 건드리지 않습니다.

번역한 PDF를 열어 보니 굵은 글씨 자리에 별표가 그대로 찍혀 있었습니다. `**혜택을 **`처럼 닫는 별표 바로 앞에 공백 한 칸이 끼어 Markdown 파서가 강조를 닫지 못한 것입니다. 빌드 86에서 양끝 공백을 별표 밖으로 빼고, 공백을 뗀 경계가 문장부호나 기호면 HTML 태그로 감싸게 고쳤습니다. 아래는 회귀 테스트가 확인하는 문자열입니다.

```markdown
사실 **숨겨진 혜택을** 놓쳤고 <strong>(두 번) 냈습니다</strong>.
```

테스트는 이 문장을 다시 파싱해 강조 구간이 두 개로 잡히는지 확인합니다.

## 앱 안에 묶여 있던 엔진 네 개를 패키지로 떼어 냈습니다

11/30 마지막 작업으로 앱 안에 들어 있던 엔진 네 개, 즉 `OozooMarkdown`, `OozooHTML`, `OozooWebReader`, `OozooNativeReader`를 공개 Swift Package Manager 저장소 세 곳으로 분리했습니다.

- [OozooMarkdown](https://github.com/oozoofrog/OozooMarkdown)은 `OozooMarkdown`, `OozooMarkdownImage`, `OozooLaTeX`, `OozooCodeSyntax`, `OozooMermaid` 다섯 개 제품을 제공합니다. 최소 배포 버전은 iOS 16과 macOS 13이며 테스트 115개를 포함합니다.
- [OozooHTML](https://github.com/oozoofrog/OozooHTML)은 외부 의존성 없는 순수 Swift HTML5 파서, Readability 추출기, Turndown과 GitHub Flavored Markdown 변환기를 제공합니다. 최소 배포 버전은 iOS 16과 macOS 13이며 테스트 40개를 포함합니다.
- [OozooReader](https://github.com/oozoofrog/OozooReader)는 `OozooWebReader`와 `OozooNativeReader`를 묶은 패키지입니다. 패키지 매니페스트는 iOS 26과 macOS 26을 대상으로 하며 웹 4개와 네이티브 6개, 총 10개 테스트를 포함합니다.

순수 엔진 쪽은 생각보다 수월했습니다. 다섯 개 제품으로 구성된 `OozooMarkdown`과 `OozooHTML`은 애초에 UIKit과 AppKit 의존을 끊어 둔 덕에 최소 배포 버전을 iOS 16과 macOS 13까지 바로 내릴 수 있었습니다. 다만 `OozooHTML`에는 앱 전용 수식 표식인 `data-ribbonpage-notation`이 남아 있었습니다. 기본값은 `data-oozoo-math-notation`으로 바꾸고, Ribbonpage에서는 기존 표식을 옵션으로 넘겨 호환을 맞췄습니다.

진짜 경계 정리는 리더 쪽이었습니다. `OozooWebReader`에서는 커스텀 이미지 스킴과 Content Security Policy, iCloud 위치 파일, 그리고 이미지 복사 때 네이티브 렌더러를 역으로 부르던 연결까지 끊어 호스트로 밀어냈습니다. 이렇게 걷어 내고 나니 웹 리더도 최소 배포 버전을 iOS 16과 macOS 13까지 낮출 수 있었습니다.

`OozooNativeReader`는 TextKit 2 조판과 오버레이, 표와 수식과 다이어그램 비트맵 생성만 남겼습니다. 보관함과 테마, 번역 세션, 음성 재생, 클립보드는 모두 호스트로 분리했습니다. 다만 기존 SwiftUI 글꼴 API 기준이 걸려 있어 최소 배포 버전은 iOS 26과 macOS 26을 유지했습니다.

로컬 브랜치에서 네 개 패키지의 단독 테스트를 모두 통과했습니다. `OozooMarkdown` 115개, `OozooHTML` 40개, `OozooWebReader` 4개, `OozooNativeReader` 6개입니다. 여기에 `RibbonpageCore` Release 테스트 392개, iOS Simulator와 macOS 앱 빌드, SwiftLint 360개 파일 위반 0건까지 통과했습니다. 현재 세 저장소는 GitHub에 공개해 두었고, iOS 16과 macOS 13 런타임 실행과 패키지 분리 후 실기기 UI 검증은 아직 남아 있습니다.

## 버전 기록

태그 날짜는 해당 커밋 기준이고, 괄호 안은 빌드 번호입니다.

| 날짜 | 기록 |
| --- | --- |
| 11/18 | Pressleaf로 아이폰과 맥 앱 개발 시작 |
| 11/19 | Webmarks를 거쳐 Ribbonpage로 이름과 식별자 변경 |
| 11/20 | iOS와 macOS 1.0.0(35) 심사 제출 |
| 11/21 | 버전 태그 v1.0.1(36) |
| 11/23 | 버전 태그 v1.0.2(37) |
| 11/27 | 버전 태그 v1.1.0(68) |
| 11/28 | 개발 버전 1.2.0(78) |
| 11/30 | 개발 빌드 86. 첫 커밋 날짜인 11/18과 12일 차이. 병합 포함 커밋 555개. |
| 11/30 로컬 브랜치 | `OozooMarkdown`, `OozooHTML`, `OozooWebReader`, `OozooNativeReader` 공개 Swift Package Manager 패키지 분리 및 검증 |

[아이폰과 맥에서 Safari 공유 메뉴로 링크 저장하기](/ribbonpage/support/ko/)
