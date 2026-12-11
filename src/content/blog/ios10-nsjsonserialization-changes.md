---
title: "iOS 10에서 NSJSONSerialization이 조금 달라졌습니다"
summary: "iOS 10부터 NSJSONSerialization이 돌려주는 name/value 컬렉션의 실제 타입이 __NSCFDictionary에서 __NSDictionaryI나 __NSSingleEntryDictionaryI로 바뀌었습니다."
date: 2016-09-21 14:43:54 +0900
categories: [iOS, Objective-C]
tags: [iOS10, NSJSONSerialization, Objective-C]
public: true
---

NSJSONSerialization으로 JSON을 NSDictionary나 NSArray로 변환하면 name/value 컬렉션의 반환 타입이 이전과 다릅니다. (NSJSONReadingMutableContainers를 쓰는 경우는 예외입니다.)

- JSON

```text
{
    test =     {
        1 = 2;
    };
}
```

- NSJSONSerialization으로 변환한 결과
    - 기존에는 **test** 값의 타입이 **__NSCFDictionary**입니다.
    - iOS 10에서는 **test** 값의 타입이 **__NSDictionaryI 또는 __NSSingleEntryDictionaryI(name/value 쌍이 하나뿐인 경우)**입니다.

Google SDK처럼 JSON 데이터를 적극적으로 다루는 곳에서는 사용 방식에 따라 문제가 생길 수 있습니다.

*이 글은 2016년 9월 21일 [Qiita](https://qiita.com/oozoofrog/items/c6637f7f260fd76e1ff0)에 작성한 글을 한국어로 옮긴 기록입니다.*
