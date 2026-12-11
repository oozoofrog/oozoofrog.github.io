---
title: "OptionSetType용 커스텀 연산자"
summary: "RawValue가 UInt32인 OptionSetType에 +, -, +=, -= 연산자를 붙여 옵션을 더하고 빼는 Swift 코드입니다."
date: 2016-07-18 16:04:43 +0900
categories: [iOS, Swift]
tags: [Swift3.0, OptionSetType, Operator]
public: true
---

## Custom operator for OptionSetType

**RawValue**가 **UInt32**인 경우입니다.

```swift
func -=<O: OptionSetType where O.RawValue == UInt32>(inout lhs: O, rhs: O) {
    lhs = O(rawValue: lhs.rawValue ^ rhs.rawValue)
}
func +=<O: OptionSetType where O.RawValue == UInt32>(inout lhs: O, rhs: O) {
    lhs = O(rawValue: lhs.rawValue | rhs.rawValue)
}
func +<O: OptionSetType where O.RawValue == UInt32>(lhs: O, rhs: O) -> O {
    return O(rawValue: lhs.rawValue | rhs.rawValue)
}
func -<O: OptionSetType where O.RawValue == UInt32>(lhs: O, rhs: O) -> O {
    return O(rawValue: lhs.rawValue ^ rhs.rawValue)
}
```

*이 글은 2016년 7월 18일 [Qiita](https://qiita.com/oozoofrog/items/c66abd557e8b465728d3)에 작성한 글을 한국어로 옮긴 기록입니다.*
