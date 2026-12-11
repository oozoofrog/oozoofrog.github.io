---
title: "Unsafe<Mutable>Pointer를 자유롭게 캐스팅하기"
summary: "UnsafePointer, UnsafeMutablePointer, raw pointer 사이를 cast와 castRaw 한 번으로 오가게 하는 프로토콜 확장입니다. Swift 3 beta 6용 코드와 처음 만든 Swift 2용 코드를 함께 싣습니다."
date: 2016-08-09 14:58:26 +0900
categories: [iOS, Swift]
tags: [Swift, UnsafePointer, Protocol]
public: true
---

원래 소스를 조금 업그레이드해서 swift3b6에도 적용했습니다.
https://gist.github.com/singcodes/15614c428b83d8eb47dd42f3de1bf4cd

### swift 3

- mutable 함수를 없애고 모든 기능을 cast 함수에 넣었습니다.
- pointee를 짧게 쓰는 o 변수를 추가했습니다.
    - mutable pointer에서는 set이 되고, 일반 pointer에서는 에러 없이 무시됩니다.
    - 다만 조용히 무시하는 방식은 swift답지 않아서 어떻게 고칠지 고민하고 있습니다. 가능하면 protocol의 extension 안에서 해결하고 싶습니다. 좋은 생각이 있으면 꼭 알려 주십시오.
- raw pointer로도 바꿀 수 있도록 castRaw 함수를 추가했습니다.

```swift
//
//  Castable.swift
//  Castable
//
//  Created by jayios on 2016. 6. 23..
//  Copyright © 2016년 ngenii. All rights reserved.
//

import Foundation
import CoreGraphics

public protocol PointerCastable {}

public protocol UnsafePointerable {
    init(_ other: UnsafePointer<Pointee>)
    init?(_ other: UnsafePointer<Pointee>?)
    init(_ other: UnsafeMutablePointer<Pointee>)
    init?(_ other: UnsafeMutablePointer<Pointee>?)
    associatedtype Pointee
    var pointee: Pointee { get }
    func withMemoryRebound<T, Result>(to: T.Type, capacity count: Int, _ body: (UnsafeMutablePointer<T>) throws -> Result) rethrows -> Result
}

public protocol PointerShortener {
    associatedtype Pointee
    /// meaning for o(bject)
    var o: Pointee { get set }
    var pointee: Pointee { get }
}

extension PointerShortener where Self: UnsafePointerable {
    public var o: Pointee {
        set {
            if let mutable = self as? UnsafeMutablePointer<Pointee> {
                mutable.pointee = newValue
            }
        }
        get {
            return self.pointee
        }
    }
}

extension UnsafePointer: PointerCastable, UnsafePointerable, PointerShortener {}
extension UnsafeMutablePointer: PointerCastable, UnsafePointerable, PointerShortener {}

public protocol UnsafeRawPointerable{
    init<T>(_ other: UnsafePointer<T>)
    init?<T>(_ other: UnsafePointer<T>?)
    init<T>(_ other: UnsafeMutablePointer<T>)
    init?<T>(_ other: UnsafeMutablePointer<T>?)
}

extension UnsafeRawPointer: UnsafeRawPointerable, PointerCastable {}
extension UnsafeMutableRawPointer: UnsafeRawPointerable, PointerCastable {}

extension PointerCastable where Self: UnsafePointerable {
    public func cast<P: UnsafePointerable, M>() -> P? where P.Pointee == M {
        if self is P {
            return self as? P
        }
        let ptr = self.withMemoryRebound(to: M.self, capacity: MemoryLayout<M>.stride){$0}
        return P(ptr)
    }
    public func cast<P: UnsafePointerable, M>() -> P where P.Pointee == M {
        if self is P {
            return self as! P
        }
        let ptr = self.withMemoryRebound(to: M.self, capacity: MemoryLayout<M>.stride){$0}
        return P(ptr)
    }
    public func castRaw<R: UnsafeRawPointerable, T>(from: T.Type) -> R? {
        if R.self == UnsafeRawPointer.self {
            let ptr: UnsafePointer<T> = self.cast()
            return R(ptr)
        }
        let ptr: UnsafeMutablePointer<T> = self.cast()
        return R(ptr)
    }
    public func castRaw<R: UnsafeRawPointerable, T>(from: T.Type) -> R {
        if R.self == UnsafeRawPointer.self {
            let ptr: UnsafePointer<T> = self.cast()
            return R(ptr)
        }
        let ptr: UnsafeMutablePointer<T> = self.cast()
        return R(ptr)
    }
}

extension PointerCastable where Self: UnsafeRawPointerable {
    public func cast<P: UnsafePointerable, M>(to: M.Type) -> P where P.Pointee == M {
        if self is UnsafeRawPointer {
            let raw = self as! UnsafeRawPointer
            let ptr = raw.assumingMemoryBound(to: M.self)
            return P(ptr)
        } else {
            let raw: UnsafeMutableRawPointer = self as! UnsafeMutableRawPointer
            let ptr = raw.assumingMemoryBound(to: M.self)
            return P(ptr)
        }
    }
}
```

### swift 2

사용법:

- `let a = malloc(sizeof(Int))`: Int 크기를 가진 `UnsafePointer<Void>`를 만듭니다.
- `let b: UnsafeMutablePointer<Int> = a.mutable()`: `UnsafeMutablePointer<Int>`로 캐스팅됩니다.

[gist url](https://gist.github.com/singcodes/15614c428b83d8eb47dd42f3de1bf4cd)

```swift
protocol Castable {}

protocol UnsafePointerProtocol: NilLiteralConvertible {
    associatedtype Memory
    init(nilLiteral: ())
    init<Memory>(_ from: UnsafeMutablePointer<Memory>)
    init<Memory>(_ from: UnsafePointer<Memory>)
    var memory: Memory { get }
    func mutable<M>() -> UnsafeMutablePointer<M>
}

extension UnsafeMutablePointer : UnsafePointerProtocol, Castable{}
extension UnsafePointer : UnsafePointerProtocol, Castable{}

extension UnsafePointerProtocol where Self: Castable {
    func cast<P: UnsafePointerProtocol, M where M == P.Memory>() -> P {
        switch self {
        case let ptr as UnsafePointer<Memory>:
            return P(ptr)
        case let ptr as UnsafeMutablePointer<Memory>:
            return P(ptr)
        default:
            return nil
        }
    }
    
    func mutable<M>() -> UnsafeMutablePointer<M> {
        switch self {
        case let ptr as UnsafePointer<Memory>:
            return UnsafeMutablePointer<M>(ptr)
        case let ptr as UnsafeMutablePointer<Memory>:
            return UnsafeMutablePointer<M>(ptr)
        default:
            return nil
        }
    }
}


protocol Pointerable {
    associatedtype Element
    var pointer: UnsafePointer<Element> {get}
}

extension Array : Pointerable {}
extension ArraySlice : Pointerable {
    func array() -> Array<Element> {
        return Array<Element>(self)
    }
}

extension Pointerable where Self: SequenceType {
    var pointer: UnsafePointer<Element> {
        switch self {
        case let a as Array<Element>:
            return UnsafePointer<Element>(a)
        case let s as ArraySlice<Element>:
            return UnsafePointer<Element>(s.array())
        default:
            return nil
        }
    }
}
```

*이 글은 2016년 8월 9일 [Qiita](https://qiita.com/oozoofrog/items/3f6625c0fdf85e8b0237)에 작성한 글을 한국어로 옮긴 기록입니다.*
