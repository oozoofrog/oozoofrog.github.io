---
title: "SwiftLayout: UIView DSL 라이브러리"
summary: "UIKit 기본 API로 뷰 계층과 NSLayoutConstraint를 만들면 뷰가 늘어날수록 코드가 엉킵니다. resultBuilder로 addSubview와 제약 생성을 한곳에 선언하는 SwiftLayout을 소개합니다."
date: 2022-02-18 15:01:41 +0900
categories: [iOS, Swift]
tags: [SwiftLayout, UIKit, AutoLayout, DSL, resultBuilder]
public: true
---

https://github.com/ioskrew/SwiftLayout

UIKit 기본 API로 뷰를 만들면 보통 아래와 같은 모양이 됩니다.

```swift
let body: UIView
let profileImage: UIView
let nameLabel: UILabel

body.addSubview(profileImage)
body.addSubview(nameLabel)

NSLayoutConstraint.active([
 profileImage.topAnchor.constraint(equalTo: body.topAnchor),
...
])
```

뷰가 한두 개뿐인 간단한 화면이라면 이런 기본 API로도 충분합니다. 그런데 뷰가 10개라면 어떻겠습니까? 뷰 사이의 관계까지 복잡한데 나중에 그 관계를 리팩터링해야 한다면 코드는 끔찍한 상태가 됩니다. 여기에 if나 enum까지 필요한 상황이 오면 포기하고 SwiftUI를 쓰고 싶어집니다.

그래서 이 라이브러리를 소개합니다. SwiftLayout은 Swift의 resultBuilder와 UIView, NSLayoutConstraint API를 조합한 선언형 라이브러리입니다. 아래처럼 UIView 사이의 연결과 NSLayoutConstraint 생성, 그리고 이 둘의 관리를 한곳에서 더 쉽고 읽기 좋게 작성하도록 돕습니다.

```swift
body {
 profileImage.anchors { // body.addSubview(profileImage)
  Anchors(.leading, .top, .trailing) // add lots of anchors or layout constraint
 }
 nameLabel.anchors {
  Anchors(.top).equalTo(profileImage, attribute: .bottom)
  Anchors(.leading, .bottom, .trailing)
 }
}
```

확실히 읽기 쉬워졌다고 생각합니다. 다른 분들의 의견도 궁금합니다.

*이 글은 2022년 2월 18일 [Qiita](https://qiita.com/oozoofrog/items/1ec198f5279a4b75a3ba)에 작성한 글을 한국어로 옮긴 기록입니다.*
