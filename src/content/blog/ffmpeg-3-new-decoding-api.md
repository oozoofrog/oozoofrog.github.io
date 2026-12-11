---
title: "FFmpeg 3.x에 새로 추가된 디코딩 API 분석"
summary: "FFmpeg 3.1에서 추가된 avcodec_send_packet과 avcodec_receive_frame의 인자, 역할, 내부 처리 순서를 정리하고 avcodec_decode_video2/audio4를 새 API로 바꾼 Swift 코드를 싣습니다."
date: 2016-08-24 11:16:41 +0900
categories: [iOS, Swift]
tags: [FFmpeg, Swift, avcodec]
public: true
---

### 2016.09.04

- [이](http://ffmpeg.org/doxygen/3.1/group__lavc__encdec.html) 문서를 참고해 디코딩할 때 각 함수가 맡는 역할을 더 명확하게 설명했습니다.
- 소스를 업데이트했습니다.

## 디코딩 함수

### [avcodec_send_packet](https://www.ffmpeg.org/doxygen/3.1/group__lavc__decoding.html#ga58bc4bf1e0ac59e27362597e467efff3)

- **인자**
    - AVCodecContext* avctx - 디코딩할 코덱의 컨텍스트.
    - AVPacket* avpkt - 디코딩할 데이터를 담은 컨테이너. null이면 컨텍스트의 디코딩 데이터를 모두 드레인(클리어)합니다.
- **역할**
    - 각 스트림의 packet을 **AVCodecContext**의 내부 버퍼에 저장합니다. 보통 1프레임 정도 크기가 될 것 같습니다.
    - 내부 버퍼가 가득 차면 **AVERROR(EAGAIN)** 에러를 반환합니다. 이때는 avcodec_receive_frame으로 데이터를 읽어야 합니다.
    - stream 읽기가 끝나면 avpkt 인자에 NULL을 넘겨 drain mode를 실행합니다.

- **흐름**
    1. 코덱 컨텍스트가 열려 있는지, 디코더용 컨텍스트인지 검사합니다. 조건에 맞지 않으면 이 단계에서 AVERROR(EINVAL)을 반환합니다.
    2. 컨텍스트가 이미 드레인된 상태라면 **AVERROR_EOF**를 반환합니다.
    3. avpkt가 null이거나 avpkt->size가 0이면 컨텍스트에 드레인을 지시합니다. 코덱의 capabilities(avctx->codec->capabilities)가 AV_CODEC_CAP_DELAY이면 0을 반환합니다.
    4. 컨텍스트의 코덱에 send_packet 함수가 있으면 avpkt를 send_packet 함수에 넘기고 결과를 반환합니다. avpkt가 없으면 null을 그대로 넘기고 결과를 반환합니다.
    5. 보통은 4번까지로 끝나지만, 코덱이 새 api를 지원하지 않으면 이전 api를 에뮬레이션합니다. 자세한 내용은 귀찮아서 생략합니다(웃음).

---

### [avcodec_receive_frame](https://www.ffmpeg.org/doxygen/3.1/group__lavc__decoding.html#ga11e6542c4e66d3028668788a1a74217c)

- **인자**
    - AVCodecContext* avctx - 디코딩할 코덱의 컨텍스트.
    - AVFrame* frame
- **역할**
    - **AVCodecContext** 내부 버퍼의 packet을 decode해서 **AVFrame**에 넘깁니다.
    - AVERROR(EAGAIN)이 반환될 때까지 함수를 반복해서 호출해야 합니다.
    - decoding이 끝나 컨텍스트가 drain mode에 들어가면 AVERROR_EOF가 반환될 때까지 이 함수를 호출해야 합니다.
- **흐름**
    1. **frame이 가진 데이터를 클리어합니다. frame 포인터에 av_frame_unref를 호출합니다.** ***주의할 부분입니다.***
    2. 코덱 컨텍스트가 열려 있는지, 디코더용 컨텍스트인지 검사합니다. 조건에 맞지 않으면 이 단계에서 AVERROR(EINVAL)을 반환합니다.
    3. 컨텍스트의 코덱에 receive_frame 함수가 있을 때, 컨텍스트가 드레인 중이면 AVERROR_EOF를 반환합니다. 그렇지 않으면 receive_frame에 frame 포인터를 넘기고 결과를 반환합니다.
    4. 보통은 3번까지로 끝나지만, 코덱이 새 api를 지원하지 않으면 이전 api를 에뮬레이션합니다.

### 사용법 (출처는 [여기](https://ffmpeg.org/doxygen/trunk/libavformat_2utils_8c_source.html#l02851))

```swift
defer {
    avcodec_send_packet(avctx, NULL)
    while true {
        if AVERROR_EOF == avcodec_receive_packet(avctx, frame) {
            break
        }
    }
}
while 0 <= av_read_frame(avctx, packet) {
    // avcodec_decode_video2[audio4](...)를 아래 코드로 바꿉니다.
    // 더 간단하게 할 수 있겠지만, 사이드 이펙트를 피하려고 거의 손대지 않고 적용해 봤습니다.
    ...
    
    var ret = avcodec_send_packet(avctx, packet)
    // ret이 AVERROR(EAGAIN)이면 receive_frame에서 AVERROR_EOF가 반환될 때까지 packet을 반복해서 보냅니다.
    if 0 > ret && ret != AVERROR(EAGAIN) && ret != AVERROR_EOF {
        if 0 > ret { // error
            break
        }
        continue
    }
    ret = avcodec_receive_frame(avctx, frame)
    if 0 > ret && ret != AVERROR(EAGAIN) && ret != AVERROR_EOF {
        if 0 > ret {
            break
        }
    }
    // success to get frame
    ...
}
```

*이 글은 2016년 8월 24일 [Qiita](https://qiita.com/oozoofrog/items/20b7c78723c6d1c4a958)에 작성한 글을 한국어로 옮긴 기록입니다.*
