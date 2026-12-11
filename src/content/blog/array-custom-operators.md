---
title: "Array에 연산자 추가하기"
summary: "Equatable 요소를 가진 Swift 배열에 차집합(-), 합집합(|), 대칭차(^), 뒤집기(!) 연산자를 직접 정의하고 실행 결과를 확인합니다."
date: 2016-07-11 10:21:22 +0900
categories: [iOS, Swift]
tags: [Swift3.0, Array, Operator]
public: true
---

배열에 쓸 다음 연산자를 제 나름대로 추가해 봤습니다.

- 뺄셈(-)
- or(|)
- xor(^)
- not(!)

```swift
// 앞 배열에서 뒤 배열의 요소를 빼고 반환합니다.
func -<T: Equatable> (lhs: Array<T>, rhs: Array<T>) -> Array<T> {
    return lhs.filter({ (lv) -> Bool in
        return false == rhs.contains(lv)
    })
}

// 앞 배열에 뒤 배열의 요소를 추가합니다. 앞 배열에 이미 있는 요소는 추가하지 않습니다.
func |<T: Equatable> (lhs: [T], rhs: [T]) -> [T] {
    return lhs + rhs.filter({ (rv) -> Bool in
        return false == lhs.contains(rv)
    })
}

// 앞뒤 배열이 서로 갖고 있지 않은 요소만 배열로 반환합니다.
func ^<T: Equatable> (lhs: [T], rhs: [T]) -> [T] {
    return lhs.filter({ false == rhs.contains($0)}) + rhs.filter({ false == lhs.contains($0)})
}

// …이건 필요 없을지도 모릅니다. 그래도 편할 것 같아서 넣어 봤습니다.
prefix func !<T: Equatable> (target: [T]) -> [T] {
    return target.reversed()
}
```

---

## 결과

```swift
// 실행
var a = [1.0, 10.0, 120.0, 32.0, 15.0, 1.0]
var b = [10.0, 11.0, 12.0, 13.0, 1.0]

print("a = \(a)")
print("b = \(b)")
print("a - b = \(a - b)")
print("a | b = \(a | b)")
print("a ^ b = \(a ^ b)")
print("!a = \(!a)")

```

---

```text
// 결과
a = [1.0, 10.0, 120.0, 32.0, 15.0, 1.0]
b = [10.0, 11.0, 12.0, 13.0, 1.0]
a - b = [120.0, 32.0, 15.0]
a | b = [1.0, 10.0, 120.0, 32.0, 15.0, 1.0, 11.0, 12.0, 13.0]
a ^ b = [120.0, 32.0, 15.0, 11.0, 12.0, 13.0]
!a = [1.0, 15.0, 32.0, 120.0, 10.0, 1.0]

```

*이 글은 2016년 7월 11일 [Qiita](https://qiita.com/oozoofrog/items/b1a44ab2607192047301)에 작성한 글을 한국어로 옮긴 기록입니다.*
