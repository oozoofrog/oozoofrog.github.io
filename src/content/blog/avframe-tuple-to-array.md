---
title: "AVFrame의 tuple 데이터를 Array로 변환하기"
summary: "Swift는 C 배열을 tuple로 가져옵니다. FFmpeg AVFrame의 data 필드처럼 tuple로 들어온 포인터 8개를 withMemoryRebound와 UnsafeBufferPointer로 Array에 옮기는 Swift 3 코드입니다."
date: 2016-09-02 12:13:39 +0900
categories: [iOS, Swift]
tags: [FFmpeg, Swift3.0, UnsafePointer]
public: true
---

**업데이트**

- 2016.06.02 - AVFrame에 관해서는 전부 무시해 주시기 바랍니다. extended_data가 있다는 걸 이제야 알았습니다.

저는 회사에서 iOS용 동영상 플레이어를 만들고 있습니다. 올해 하반기에는 **Objective C**로 작성된 코드를 **Swift 3**로 바꾸는 계획을 세워 진행하고 있습니다. 정말 즐거운 작업입니다.

작업하면서 가장 귀찮은 부분은 **C**로 작성된 배열과 **struct**에 관련된 코드가 많다는 점입니다. 뛰어난 분들께는 쉬운 일이겠지만 저에게는 엄청나게 어려웠기 때문에, 같은 고민을 하는 분들을 위해 짧은 코드를 올려 봅니다.

먼저 C에서 **AVFrame**의 일부입니다.

```c
typedef struct AVFrame {
   ...
   uint8_t *data[AV_NUM_DATA_POINTERS]; // AV_NUM_DATA_POINTERS = 8
   ...
```

**C**의 **AVFrame** 구조체는 디코딩된 데이터를 uint8_t 포인터 배열 변수에 보관합니다. 문제는 **swift**가 **C**의 배열을 **tuple**로 다룬다는 점입니다.

**swift**로 바뀐 **AVFrame**의 일부입니다.

```swift
public struct AVFrame {
    public var data: (UnsafeMutablePointer<UInt8>?, UnsafeMutablePointer<UInt8>?, UnsafeMutablePointer<UInt8>?, UnsafeMutablePointer<UInt8>?, UnsafeMutablePointer<UInt8>?, UnsafeMutablePointer<UInt8>?, UnsafeMutablePointer<UInt8>?, UnsafeMutablePointer<UInt8>?)

```

> tuple은 눈으로 보기에는 편하지만 실제로 쓰려면 문제가 많습니다. 하나하나 하드코딩할 수밖에 없고, 배열 크기가 수백, 수천, 수만을 넘으면 Xcode가 기절하기도 합니다. 왜 array로 해 주지 않는지 의문입니다.

변환 코드는 아래와 같습니다.

```swift
let tuplePointer: UnsafePointer<(UnsafePointer<UInt8>?, UnsafePointer<UInt8>?, ...)> = withUnsafePointer(to: $tuplePointer){$0}
let unsignedInteger8Buffer: UnsafePointer<UnsafePointer<UInt8>?> = UnsafePointer(tuplePointer.withMemoryRebound(to: (UnsafePointer<UInt8>?.self)!, capacity: 8){$0}
let bufferPointer: UnsafeBufferPointer<UnsafePointer<UInt8>?> = UnsafeBufferPointer(start: unsignedInteger8Buffer, count: 8)
let arr = Array(bufferPointer)
```

- **withMemoryRebound** 함수는 포인터의 타입을 바꾸는 함수입니다. **to** 인자에는 바꾸려는 타입을 넣고, **capacity**에는 그 타입 크기 단위를 몇 개 가지는지 알려 줍니다. 여기서는 **AVFrame**이 최대 8개의 **data**를 가지므로 8을 넣었습니다.
- **UnsafeBufferPointer**를 초기화하면서 **start** 인자에 *unsignedIntegerBuffer*를 넣고 **count**에는 8을 넣습니다.
- **UnsafeBufferPointer**를 Array 초기화 인자로 넘깁니다.

이렇게 하면 **tuple**이 간단히 **Array**로 바뀝니다.

*이 글은 2016년 9월 2일 [Qiita](https://qiita.com/oozoofrog/items/7b91c6b740f42ea66a04)에 작성한 글을 한국어로 옮긴 기록입니다.*
