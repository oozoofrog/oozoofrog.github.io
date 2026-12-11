---
title: "2016~2022년 Qiita 글 8편에 남긴 질문과 버그, 10년 뒤에 답하기"
summary: "Qiita 옛 글 8편을 이 블로그로 옮기며 다시 읽었습니다. 그때 물었던 질문 셋에 답하고, 코드에 숨어 있던 버그를 찾았습니다. 포인터 탈출, 바이트와 개수 혼동, XOR 뺄셈, 프레임 누락, 다운믹스 클리핑을 Swift 6.4.4로 다시 확인한 기록입니다."
date: 2026-12-11 12:00:00 +0900
categories: [iOS, Swift]
tags: [Swift, iOS, FFmpeg, UIKit, UnsafePointer, OptionSet, InlineArray]
public: true
---

2016년부터 2022년 사이에 Qiita에 올린 글 8편을 이 블로그로 옮겼습니다. 원래 날짜를 붙이려고 한 줄씩 다시 읽다 보니 그때 남긴 질문이 셋 있었습니다. 답을 몰라서 덮어 둔 것들입니다. 더 곤란한 쪽은 질문이 아니라 코드였습니다. 당시에는 잘 돌아간다고 믿고 올린 코드 여러 곳이 지금 기준으로는 미정의 동작(UB)이거나 결과가 틀렸습니다. 10년이 지났지만 그래도 질문에 답을 찾고, 버그를 수정해서 기록하겠습니다.

아래 Swift 예제 코드는 `Apple Swift version 6.4.4 (swiftlang-6.4.4.3.6 clang-2100.5.3.3)`, `arm64-apple-macosx27.2.0` 대상의 `swiftc`로 컴파일하고 실행해 확인했습니다. FFmpeg 쪽 코드는 FFmpeg 문서와 변경 이력을 기준으로 정리했고, 이번에 FFmpeg를 다시 빌드해 돌려 보지는 않았습니다.

## C 고정 크기 배열이 Swift에서 튜플로 들어온 이유

[AVFrame의 tuple 데이터를 Array로 변환하기](/blog/avframe-tuple-to-array/)에서 2016년의 나는 이렇게 불평했습니다.

> 왜 array로 해 주지 않는지 의문입니다.

답은 메모리 배치에 있습니다. C의 `uint8_t *data[8]`은 구조체 안에 포인터 8개가 그대로 박힌 인라인 저장소입니다. `AVFrame`의 크기와 필드 오프셋이 여기에 묶여 있고, FFmpeg 라이브러리는 그 오프셋을 그대로 읽고 씁니다. Swift의 `Array<T>`는 다릅니다. 값 자체는 힙 버퍼를 가리키는 참조 하나이고, 요소는 copy-on-write로 관리되는 별도 버퍼에 놓입니다. 아래 실행 결과처럼 `Array<Int>`의 크기는 요소 개수와 상관없이 8바이트입니다.

```text
size: 64  tuple size: 64  Array size: 8
```

`data[8]`을 `Array`로 들여오면 구조체 크기와 오프셋이 C와 어긋납니다. 당시 Swift에는 "같은 타입 N개를 인라인으로 붙여 놓은 타입"을 표현할 문법이 없었습니다. 정수를 제네릭 인자로 받을 수 없었기 때문입니다. 그래서 C 레이아웃과 바이트 단위로 같은 유일한 표현이 동종 튜플이었습니다.

이 빈자리는 Swift 6.2에서 메워졌습니다. [SE-0452](https://github.com/swiftlang/swift-evolution/blob/main/proposals/0452-integer-generic-parameters.md)가 `let count: Int` 같은 정수 제네릭 인자를 들였고, 그 위에 [SE-0453](https://github.com/swiftlang/swift-evolution/blob/main/proposals/0453-vector.md)의 `InlineArray<let count: Int, Element>`가 올라왔습니다. `[8 of Int]`라는 축약 문법은 [SE-0483](https://github.com/swiftlang/swift-evolution/blob/main/proposals/0483-inline-array-sugar.md)에서 따로 들어왔습니다. 다만 C 구조체의 고정 크기 배열은 지금도 튜플로 들어옵니다. 소스 호환성 때문에 임포터 규칙은 바뀌지 않았고, 2016년 코드의 `frame.data.0` 같은 접근이 그대로 컴파일됩니다. 런타임 쪽 제약도 있습니다. `-target arm64-apple-macosx15.0`으로 타입 검사를 걸면 `'InlineArray' is only available in macOS 26.0 or newer` 오류가 납니다. 배포 대상이 OS 26보다 낮으면 `#available` 검사가 필요합니다.

```swift
if #available(macOS 26.0, *) {
    var ia: InlineArray<8, Int> = [0, 1, 2, 3, 4, 5, 6, 7]
    ia[0] = 100
    let sugar: [8 of Int] = .init(repeating: 1)
    print(ia.count, ia[0], sugar.count)              // 8 100 8
    print(MemoryLayout<InlineArray<8, Int>>.size)    // 64
}
```

### 2016년 변환 코드가 포인터를 클로저 밖으로 빼낸 문제

같은 글의 변환 코드에는 질문보다 큰 문제가 있었습니다.

```swift
let tuplePointer: UnsafePointer<(UnsafePointer<UInt8>?, UnsafePointer<UInt8>?, ...)> = withUnsafePointer(to: $tuplePointer){$0}
let unsignedInteger8Buffer: UnsafePointer<UnsafePointer<UInt8>?> = UnsafePointer(tuplePointer.withMemoryRebound(to: (UnsafePointer<UInt8>?.self)!, capacity: 8){$0}
```

`withUnsafePointer(to:)`가 넘겨주는 포인터는 클로저가 실행되는 동안에만 유효합니다. 값이 임시 복사본일 수도 있어서 `{$0}`으로 꺼낸 포인터는 클로저가 끝나는 순간 댕글링 포인터가 됩니다. `withMemoryRebound`도 같습니다. 타입을 다시 묶은 상태는 클로저 안에서만 성립하고, 밖으로 꺼낸 포인터로 읽으면 엄격한 별칭 규칙을 어깁니다. 디버그 빌드에서 우연히 돌아갔을 뿐입니다.

고친 코드는 변환 작업 전체를 클로저 안에 넣고 결과 배열만 밖으로 돌려줍니다.

```swift
var tuple: (Int, Int, Int, Int, Int, Int, Int, Int) = (0, 1, 2, 3, 4, 5, 6, 7)

let arr: [Int] = withUnsafePointer(to: &tuple) { tp in
    tp.withMemoryRebound(to: Int.self, capacity: 8) {
        Array(UnsafeBufferPointer(start: $0, count: 8))
    }
}
// [0, 1, 2, 3, 4, 5, 6, 7]

let arr2: [Int] = withUnsafeBytes(of: tuple) { Array($0.bindMemory(to: Int.self)) }
// [0, 1, 2, 3, 4, 5, 6, 7]
```

`withUnsafeBytes(of:)`로 바이트 단위로 읽는 쪽이 더 짧습니다. `AVFrame`이라면 그 글 맨 위 업데이트에 적어 둔 대로 이 변환 자체가 필요 없습니다. FFmpeg는 `extended_data`라는 `uint8_t **` 필드를 따로 주고, 오디오 채널이 8개를 넘어도 이 포인터로 모든 평면에 닿을 수 있습니다.

## 불변 포인터에 대입해도 조용히 무시되던 문제를 프로토콜 분리로 컴파일 오류로 바꾸기

[Unsafe&lt;Mutable&gt;Pointer를 자유롭게 캐스팅하기](/blog/unsafe-pointer-casting/)에서는 `pointee`를 짧게 쓰는 `o` 프로퍼티를 만들었습니다. `UnsafePointer`에서 `o`에 대입하면 setter가 `as? UnsafeMutablePointer`에 실패해 아무 일도 하지 않았습니다. 글에는 이렇게 적었습니다.

> 다만 조용히 무시하는 방식은 swift답지 않아서 어떻게 고칠지 고민하고 있습니다. 가능하면 protocol의 extension 안에서 해결하고 싶습니다. 좋은 생각이 있으면 꼭 알려 주세요.

10년 늦은 답은 프로토콜을 읽기와 쓰기로 나누는 것입니다. 읽기 전용 프로토콜은 `get`만 요구하고, 쓰기 프로토콜이 그것을 상속하며 `set`을 더합니다. `UnsafePointer`는 읽기 프로토콜에만 맞춥니다.

```swift
protocol PointerReadable {
    associatedtype Pointee
    var o: Pointee { get }
}
protocol PointerWritable: PointerReadable {
    var o: Pointee { get nonmutating set }
}

extension UnsafePointer: PointerReadable {
    var o: Pointee { pointee }
}
extension UnsafeMutablePointer: PointerWritable {
    var o: Pointee {
        get { pointee }
        nonmutating set { pointee = newValue }
    }
}

func readAny<P: PointerReadable>(_ p: P) -> P.Pointee { p.o }
func writeAny<P: PointerWritable>(_ p: P, _ v: P.Pointee) { p.o = v }
```

`UnsafeMutablePointer`에서는 `m.o = 42`와 `writeAny(m, 7)`이 모두 동작합니다. `UnsafePointer`에 쓰려고 하면 이제 컴파일러가 막습니다.

```text
error: cannot assign to property: 'o' is a get-only property
error: global function 'writeAny' requires that 'UnsafePointer<Int>' conform to 'PointerWritable'
```

런타임에 사라지던 대입이 컴파일 오류로 바뀌었습니다. 원래 바람대로 프로토콜 익스텐션의 기본 구현 하나로 끝내고 싶었습니다. 그래서 `pointee`를 요구 사항으로 두고 `o`를 익스텐션에 구현하는 형태부터 시도했습니다. Swift 6.4.4에서는 이 형태가 `'self.pointee' is borrowed and cannot be consumed`로 컴파일되지 않았습니다. `UnsafePointer.pointee`가 지금은 `~Copyable` 요소까지 받는 접근자라서 `Copyable`을 가정한 프로토콜 요구 사항의 증인이 되지 못하는 것으로 보입니다. 정확한 원인은 확인하지 못했습니다. 그래서 두 타입에 `o`를 한 번씩 직접 구현했습니다.

### `withMemoryRebound`를 쓴 캐스팅 코드의 미정의 동작 두 가지

같은 글의 Swift 3 코드는 SE-0107이 `UnsafeRawPointer`를 들이며 바뀐 API에 맞춘 것이었습니다. 여기서 두 가지를 잘못 썼습니다.

```swift
let ptr = self.withMemoryRebound(to: M.self, capacity: MemoryLayout<M>.stride){$0}
return P(ptr)
```

첫째는 앞 절과 같은 탈출입니다. `{$0}`으로 다시 묶인 포인터를 꺼내 `P(ptr)`로 감싸 돌려주니, 호출자는 타입 바인딩이 이미 끝난 포인터를 받습니다.

둘째는 단위 혼동입니다. `capacity`는 바이트 수가 아니라 요소 개수입니다. `MemoryLayout<M>.stride`는 바이트 수라서 `M`이 `Int`면 8이 들어갑니다. 요소 하나를 다루려던 코드가 `Int` 8개, 곧 64바이트를 다시 묶겠다고 선언한 셈입니다. 할당된 메모리가 8바이트뿐이면 그 범위를 넘어선 선언입니다. 요소 하나라면 `capacity: 1`이 맞습니다.

지금은 이런 범용 캐스팅 래퍼를 둘 이유가 거의 없습니다. 바이트를 값으로 읽을 때는 `UnsafeRawPointer.load(as:)`를 쓰고, 정렬이 보장되지 않으면 Swift 5.7에 들어온 `loadUnaligned(as:)`를 씁니다. 이미 그 타입으로 묶여 있는 메모리라는 걸 알면 `assumingMemoryBound(to:)`가 있습니다. 셋 다 "지금 어떤 가정을 하는지"가 이름에 드러납니다.

## iOS 10의 `__NSDictionaryI`는 클래스 클러스터 최적화였고, 깨진 쪽은 비공개 이름에 의존한 코드였습니다

[iOS 10에서 NSJSONSerialization이 조금 달라졌습니다](/blog/ios10-nsjsonserialization-changes/)는 관찰만 적고 이유는 적지 않았습니다. `test` 값의 타입이 `__NSCFDictionary`에서 `__NSDictionaryI`나 `__NSSingleEntryDictionaryI`로 바뀌었다는 내용입니다.

`NSDictionary`는 클래스 클러스터입니다. 공개된 건 추상 클래스 하나이고, 실제 인스턴스는 상황에 맞는 비공개 하위 클래스입니다. `__NSCFDictionary`는 Core Foundation의 `CFDictionary`와 무료 브리징되는 구현입니다. iOS 10 무렵 Foundation은 불변 컬렉션을 전용 하위 클래스로 바꿨습니다. 일반 불변 사전은 `__NSDictionaryI`, 항목이 하나뿐이면 `__NSSingleEntryDictionaryI`, 비어 있으면 `__NSDictionary0`이 쓰입니다. 항목 수가 정해진 불변 객체는 해시 테이블을 따로 할당하지 않아도 되니 메모리와 할당 횟수가 줍니다. JSON 응답에는 작은 사전이 많아서 효과가 컸을 것입니다.

`isKindOfClass:[NSDictionary class]`로 검사한 코드는 하나도 깨지지 않았습니다. 깨진 쪽은 두 부류였습니다. 하나는 `NSStringFromClass`로 `"__NSCFDictionary"` 같은 비공개 이름을 비교한 코드입니다. 다른 하나는 `NSJSONReadingMutableContainers` 없이 받은 사전을 `NSMutableDictionary`로 캐스팅해 값을 바꾼 코드입니다. 예전 `__NSCFDictionary`는 내부적으로 변경을 허용하는 경우가 있어서 이런 실수가 드러나지 않았습니다. 전용 불변 클래스로 바뀌자 `unrecognized selector`로 죽기 시작했습니다. 제가 그 글에서 Google SDK를 언급한 것도 이런 코드를 의심해서였습니다.

Swift 4(2017)의 `Codable`과 `JSONDecoder`가 들어온 뒤로는 이 문제를 만날 일 자체가 줄었습니다. JSON을 바로 `Decodable` 구조체로 디코딩하면 앱 코드가 Objective-C 사전의 구체 클래스에 손댈 일이 거의 없습니다.

## `OptionSetType`의 뺄셈을 XOR로 짠 탓에 없던 플래그가 켜진 문제

[OptionSetType용 커스텀 연산자](/blog/optionset-custom-operator/)의 `-`는 이렇게 생겼습니다.

```swift
func -<O: OptionSetType where O.RawValue == UInt32>(lhs: O, rhs: O) -> O {
    return O(rawValue: lhs.rawValue ^ rhs.rawValue)
}
```

XOR은 뺄셈이 아니라 대칭차, 곧 토글입니다. 빼려는 플래그가 이미 켜져 있을 때만 뺄셈과 결과가 같습니다. 켜져 있지 않은 플래그를 빼면 오히려 켜집니다. Swift 6.4.4로 같은 식을 돌린 결과입니다.

```swift
struct Flags: OptionSet {
    let rawValue: UInt32
    static let a = Flags(rawValue: 1 << 0)
    static let b = Flags(rawValue: 1 << 1)
}

Flags(rawValue: Flags.a.rawValue ^ Flags.b.rawValue)    // rawValue 3, [.a, .b]
Flags(rawValue: Flags.a.rawValue & ~Flags.b.rawValue)   // rawValue 1, [.a]
Flags([.a]).subtracting([.b])                           // [.a]
```

`[.a] - [.b]`가 `[.a, .b]`가 됩니다. 비트를 지우는 식은 `lhs & ~rhs`입니다. 그리고 이 연산자를 직접 만들 필요도 없었습니다. `OptionSet`은 `SetAlgebra`를 따르기 때문에 `union`, `subtracting`, `symmetricDifference`와 제자리 버전인 `formUnion`, `subtract`, `formSymmetricDifference`가 표준 라이브러리에 이미 있습니다. 이름이 동작을 말해 주니 XOR을 뺄셈으로 오해할 여지도 없습니다.

### `Array` 집합 연산자의 O(N·M) 비용과 `|`의 교환 법칙 위반

일주일 앞서 쓴 [Array에 연산자 추가하기](/blog/array-custom-operators/)도 같은 시선으로 다시 봤습니다. `-`, `|`, `^` 모두 한쪽 배열의 요소마다 다른 쪽 배열에 `contains`를 호출합니다. `contains`가 선형 탐색이라 길이가 N, M이면 O(N·M)입니다. 요소가 수천 개만 돼도 수백만 번 비교합니다.

중복 처리도 비대칭입니다. 2016년 글의 실행 결과에 이미 나와 있습니다.

```text
a = [1.0, 10.0, 120.0, 32.0, 15.0, 1.0]
a | b = [1.0, 10.0, 120.0, 32.0, 15.0, 1.0, 11.0, 12.0, 13.0]
```

`a`에 있던 `1.0` 두 개가 합집합에 그대로 남았습니다. `|`는 `lhs`를 손대지 않고 `rhs`에서만 중복을 거르기 때문입니다. 순서를 바꿔 `b | a`를 돌리면 `[10.0, 11.0, 12.0, 13.0, 1.0, 120.0, 32.0, 15.0]`으로 8개가 나옵니다. `a | b`는 9개입니다. 집합 연산이라고 부르기 어렵습니다.

순서가 상관없으면 `Set`을 쓰면 됩니다. 해시 기반이라 포함 검사가 평균 O(1)이고 중복은 저절로 사라집니다. `Set(a).union(b)`를 정렬하면 `[1.0, 10.0, 11.0, 12.0, 13.0, 15.0, 32.0, 120.0]`입니다. 들어온 순서를 지켜야 하면 [swift-collections](https://github.com/apple/swift-collections)의 `OrderedSet`이 있습니다. 삽입 순서를 유지하면서 `union`, `subtracting` 같은 `SetAlgebra` 연산을 해시 속도로 해 줍니다.

## FFmpeg 3.x 디코딩 코드의 잘못된 부분 네 가지와 이제 유일한 표준이 된 그 API

[FFmpeg 3.x에 새로 추가된 디코딩 API 분석](/blog/ffmpeg-3-new-decoding-api/)과 [FFmpeg AVFrame(오디오)을 AVAudioEngine으로 재생하기](/blog/ffmpeg-avframe-audio-avaudioengine-accelerate/)는 2016년 회사 동영상 플레이어를 Swift 3로 옮기며 쓴 글입니다. 두 글을 이어 읽으면 잘못된 부분이 네 곳 보입니다.

### 패킷 하나에 `avcodec_receive_frame`을 한 번만 부르면 프레임이 밀립니다

2016년 사용법 코드는 `avcodec_send_packet` 한 번 뒤에 `avcodec_receive_frame`을 딱 한 번 부릅니다. 글 본문에는 "AVERROR(EAGAIN)이 반환될 때까지 함수를 반복해서 호출해야 합니다"라고 적어 놓고 코드는 그렇게 짜지 않았습니다. 오디오 패킷 하나에서 프레임이 여러 개 나오거나, B 프레임 때문에 디코더가 프레임을 쌓아 두는 경우 남은 프레임이 다음 패킷까지 밀립니다. 쌓이다 보면 `avcodec_send_packet`이 `AVERROR(EAGAIN)`을 돌려주는데, 그때 코드는 `continue`로 그 패킷을 버립니다.

`defer` 안의 드레인 루프에는 오타도 있었습니다. `avcodec_receive_packet`은 인코더 쪽 함수입니다. 디코더 컨텍스트에 부르면 `AVERROR_EOF`가 아니라 `AVERROR(EINVAL)`이 돌아와서 `while true`가 끝나지 않습니다.

FFmpeg 문서가 말하는 형태는 패킷을 보낼 때마다 안쪽 루프로 프레임을 다 뽑는 것입니다. C로 쓰면 이렇습니다.

```c
static int decode(AVCodecContext *ctx, const AVPacket *pkt, AVFrame *frame) {
    int ret = avcodec_send_packet(ctx, pkt);   /* pkt == NULL이면 드레인 시작 */
    if (ret < 0)
        return ret;
    while (1) {
        ret = avcodec_receive_frame(ctx, frame);
        if (ret == AVERROR(EAGAIN) || ret == AVERROR_EOF)
            return 0;                          /* 다음 패킷이 필요하거나 끝 */
        if (ret < 0)
            return ret;                        /* 진짜 오류 */
        /* frame 사용 */
        av_frame_unref(frame);
    }
}

while (av_read_frame(fmt_ctx, pkt) >= 0) {
    if (pkt->stream_index == stream_index)
        decode(ctx, pkt, frame);
    av_packet_unref(pkt);
}
decode(ctx, NULL, frame);                      /* 남은 프레임 드레인 */
```

`send_packet` 뒤에 `receive_frame`을 `EAGAIN`이 나올 때까지 돌리면 디코더 버퍼가 차서 `send_packet`이 `EAGAIN`을 돌려줄 일이 사실상 사라집니다. 2016년 코드의 `av_read_frame(avctx, packet)`도 첫 인자가 코덱 컨텍스트가 아니라 `AVFormatContext`여야 했습니다.

### `linesize[0]`에 든 정렬 패딩과 또 한 번 탈출한 포인터

오디오 글에서는 버퍼 용량을 이렇게 잡았습니다.

```swift
frameCapacity: AVAudioFrameCount(frame.linesize.0 / MemoryLayout<Float>.size)
```

FFmpeg는 SIMD 연산을 위해 평면마다 버퍼 크기를 정렬 단위로 올려 잡습니다. 그래서 planar 오디오에서 `linesize[0]`은 `nb_samples * sizeof(float)`보다 클 수 있고, 남는 부분은 패딩입니다. 용량을 크게 잡는 것 자체는 해가 없었습니다. 그 글에서 `frameLength`에 `nb_samples`를 넣어 실제 길이를 따로 지정한 덕입니다. 기준을 처음부터 `nb_samples`로 두는 편이 의도가 분명합니다.

더 위험한 건 이 줄이었습니다.

```swift
let leftAudioBuffer: UnsafeMutablePointer<Float> = frame.data.0!.withMemoryRebound(to: Float.self, capacity: Int(pcmBuffer.frameLength)){$0}
```

앞의 두 절에서 본 그 패턴이 여기서도 나옵니다. `Float`로 다시 묶은 포인터를 꺼내 들고 나와서 `cblas_scopy`와 `vDSP_vadd`에 넘겼습니다. 복사와 덧셈을 `withMemoryRebound` 클로저 안으로 옮겨야 합니다.

```swift
let count = Int(frame.nb_samples)
frame.data.0!.withMemoryRebound(to: Float.self, capacity: count) { src in
    cblas_scopy(Int32(count), src, 1, channels[0], 1)
}
```

### 5.1채널을 감쇠 없이 더해 생기는 클리핑과 센터·LFE 쏠림

다운믹스 코드는 `data.2`를 왼쪽에, `data.3`을 오른쪽에, `data.4`를 왼쪽에, `data.5`를 오른쪽에 `vDSP_vadd`로 그냥 더했습니다. FFmpeg의 5.1 레이아웃에서 이 순서는 FL, FR, FC, LFE, 그리고 BL과 BR(또는 SL과 SR)입니다. 문제가 둘 생깁니다.

- 감쇠가 없습니다. Float PCM의 정상 범위는 `[-1.0, 1.0]`입니다. 왼쪽에 FL, FC, BL이 모두 0.8이면 합은 2.4입니다. 출력에서 잘려 소리가 찌그러집니다.
- 배치가 틀렸습니다. 가운데에 있어야 할 대사(FC)가 왼쪽에만 가고, 저음 효과(LFE)는 오른쪽에만 갑니다.

ITU-R BS.775가 정한 기본 다운믹스는 `Lo = L + 0.707·C + 0.707·Ls`, `Ro = R + 0.707·C + 0.707·Rs`이고 LFE는 보통 버립니다. 이렇게 해도 합이 1을 넘을 수 있어서 전체에 정규화 계수를 한 번 더 곱합니다. 직접 계산하는 것보다 `libswresample`의 `swr_convert`에 입력과 출력 채널 레이아웃을 주는 편이 낫습니다. 계수 행렬과 샘플 포맷 변환, 리샘플링을 한 번에 처리합니다. vDSP로 계속 가겠다면 `vDSP_vsma`처럼 곱하고 더하는 함수로 계수를 넣으면 됩니다.

### FFmpeg 5.0의 옛 API 제거와 5.1의 채널 레이아웃 구조체 전환

2016년에 "새 API"였던 `avcodec_send_packet`/`avcodec_receive_frame`은 이제 유일한 디코딩 API입니다. FFmpeg 5.0이 deprecated 상태로 남아 있던 `avcodec_decode_video2`와 `avcodec_decode_audio4`를 지웠습니다. 그 글에서 귀찮아서 생략한 "이전 API 에뮬레이션" 경로도 함께 사라졌습니다.

오디오 쪽은 FFmpeg 5.1에서 채널 정보가 바뀌었습니다. 64비트 비트마스크 `channel_layout`과 `channels` 대신 `AVChannelLayout` 구조체 필드 `ch_layout`을 씁니다. 비트마스크로는 표현할 수 없던 앰비소닉이나 사용자 정의 채널 순서까지 담을 수 있습니다. 옛 필드는 5.1에서 deprecated가 됐고 FFmpeg 7.0에서 제거됐습니다. 지금 그 오디오 코드를 다시 짠다면 `frame.data.2` 같은 고정 인덱스 대신 `av_channel_layout_index_from_channel`로 FC의 위치를 찾아야 합니다.

## "다른 분들의 의견도 궁금합니다"에 대한 2026년의 답

마지막 글은 2022년 [SwiftLayout: UIView DSL 라이브러리](/blog/swiftlayout-uiview-dsl-library/)입니다. `@resultBuilder`로 `addSubview`와 `NSLayoutConstraint` 생성을 한곳에 선언하는 라이브러리를 소개하고 이렇게 끝냈습니다.

> 확실히 읽기 쉬워졌다고 생각합니다. 다른 분들의 의견도 궁금합니다.

2022년에는 이런 라이브러리가 쓸모 있었습니다. 그때 현업 앱은 iOS 13이나 14를 최소 지원 버전으로 잡는 경우가 많았습니다. iOS 13~15의 SwiftUI는 `NavigationView` 동작이 버전마다 달랐고, 커스텀 레이아웃을 만들 공식 수단이 없었습니다. 복잡한 화면은 여전히 UIKit으로 짜야 했습니다. 그렇다면 Auto Layout 코드라도 선언형으로 쓰고 싶었습니다.

4년이 지난 지금 답은 둘로 갈렸습니다. 평범한 화면은 SwiftUI로 옮겨 갔습니다. iOS 16의 `NavigationStack`과 `Layout` 프로토콜이 2022년의 빈자리 대부분을 채웠습니다. 최소 지원 버전이 그 위로 올라오면서 UIKit DSL을 쓸 이유가 줄었습니다. UIKit이나 AppKit이 남은 곳은 SwiftUI로 표현하기 어려운 특수한 뷰입니다. 프레임과 제스처를 직접 다뤄야 하는 경우입니다. 제가 지난달에 쓴 [Ribbonpage 개발 기록](/blog/ribbonpage-12-day-devlog/)이 그런 경우였습니다. TextKit 2의 `NSTextLayoutManager`가 계산한 좌표 위에 표 뷰를 직접 얹고, 가로 드래그는 속도 성분을 비교해 갈랐습니다. 이런 코드에는 제약 조건보다 좌표 계산이 맞습니다. UIKit 코드는 Auto Layout DSL이 아니라 직접 다루는 기하 쪽으로 옮겨 갔습니다.

그러니 2022년의 질문에 대한 제 답은 "그때는 맞았다"입니다. SwiftLayout이 메우던 자리는 SwiftUI가 가져갔고, UIKit에 남은 일은 DSL로 감싸기 어려운 종류가 됐습니다.

## 다시 읽고 남은 것

8편에서 버그를 찾아보니 같은 실수가 세 글에 반복돼 있었습니다. `withUnsafePointer`와 `withMemoryRebound`의 클로저에서 `{$0}`으로 포인터를 꺼내는 패턴입니다. 2016년의 저는 이 함수들이 클로저를 받는 이유를 "API가 좀 번거롭다" 정도로 읽었습니다. 클로저 범위가 곧 포인터와 타입 바인딩의 수명이라는 뜻이었다는 건 한참 뒤에 알았습니다.

남은 한계도 적어 둡니다. 이번에 확인한 건 Swift 예제 코드입니다. FFmpeg 디코딩 루프와 다운믹스는 문서 기준으로 고쳤고 실제 파일로 디코딩해 보지는 않았습니다. 프로토콜 익스텐션 하나로 `o`를 구현하려던 시도가 왜 컴파일되지 않는지도 끝까지 확인하지 못했습니다.
