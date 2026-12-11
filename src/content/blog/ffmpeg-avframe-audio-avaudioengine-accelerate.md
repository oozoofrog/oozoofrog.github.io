---
title: "FFmpeg AVFrame(오디오)을 AVAudioEngine으로 재생하기, Accelerate 프레임워크 활용"
summary: "FFmpeg로 디코딩한 오디오 AVFrame을 AVAudioPCMBuffer에 담아 AVAudioPlayerNode로 재생합니다. 채널 복사와 5.1ch 다운믹스에는 Accelerate의 cblas_scopy와 vDSP_vadd를 씁니다."
date: 2016-09-03 01:41:50 +0900
categories: [iOS, Swift]
tags: [FFmpeg, Swift3.0, AVAudioEngine, Accelerate]
public: true
---

### 2016.09.05

- 오디오 **AVFrame**의 **linesize**와 **nb_samples**를 기준으로 AVAudioPCMBuffer 설정값을 더 정밀하게 다시 잡았습니다.

```swift
let audioContext: UnsafeMutablePointer<AVCodecContext>

// 재생할 사운드의 기본 설정
let audioFormat: AVAudioFormat(
    commonFormat: .pcmFormatFloat32, 
    sampleRate: Double(audioContext.pointee.sample_rate),
    channels: 2, // 사운드 시스템의 출력 채널 수를 넘으면 크래시가 발생합니다.
    interleaved: false)

let audioEngine = AVAudioEngine()
let audioPlayer = AVAudioPlayerNode()

// 오디오 엔진에 플레이어를 붙입니다.
engine.attach(audioPlayer)
// 오디오 엔진의 기본 출력 노드에 플레이어를 연결합니다.
engine.connect(audioPlayer, to: engine.mainMixerNode, format: audioFormat)

engine.prepare()

try! engine.start()

audioPlayer.play()
...
// 디코딩된 AVFrame을 AVAudioPCMBuffer에 담습니다.
let frame: AVFrame

// frameCapacity에는 frame에 들어 있는 float 데이터 개수를 계산해 넘깁니다.
let pcmBuffer = AVAudioPCMBuffer(
    pcmFormat: audioFormat, 
    frameCapacity: AVAudioFrameCount(frame.linesize.0 / MemoryLayout<Float>.size))
// frameLength에는 실제 오디오 float 데이터 개수를 넘깁니다.
// 버퍼 길이와 samples 개수는 같을 때도 있고 다를 때도 있습니다.
pcmBuffer.frameLength = frame.nb_samples // AVAudioFile을 쓰면 자동으로 설정되는 값이지만, 그 밖의 경우에는 직접 넣습니다.

// 버퍼에 설정한 format에 따라 각 채널의 데이터 메모리가 배치됩니다.
// 보통 스테레오라서 2개입니다.
let channels = buffer.floatChannelData! 
let leftOutputChannel: UnsafeMutablePointer<UnsafeMutablePointer<Float>> = channels[0]
let rightOutputChannel: UnsafeMutablePointer<UnsafeMutablePointer<Float>> = channels[1]

// frame의 데이터 타입은 항상 UInt8이므로 Float로 바꿉니다.
let leftAudioBuffer: UnsafeMutablePointer<Float> = frame.data.0!.withMemoryRebound(to: Float.self, capacity: Int(pcmBuffer.frameLength)){$0}
let rightAudioBuffer: UnsafeMutablePointer<Float> = frame.data.1!.withMemoryRebound(to: Float.self, capacity: Int(pcmBuffer.frameLength)){$0}

// leftAudioBuffer의 내용을 Accelerate 함수로 복사합니다.
cblas_scopy(Int32(pcmBuffer.frameLength), leftAudioBuffer, 1, channels[0], 1)
cblas_scopy(Int32(pcmBuffer.frameLength), rightAudioBuffer, 1, channels[1], 1)

// 오디오 데이터가 2채널보다 많은 경우입니다. 여기서는 5.1ch 오디오라고 가정합니다.
// 출력 채널은 2개이므로 남는 데이터는 Accelerate 함수로 기존 데이터에 더합니다.
let lbuf1 = frame.data.2!.withMemoryRebound(to: Float.self, capacity: Int(buffer.frameLength)){$0}
let rbuf1 = frame.data.3!.withMemoryRebound(to: Float.self, capacity: Int(buffer.frameLength)){$0}
let lbuf2 = frame.data.4!.withMemoryRebound(to: Float.self, capacity: Int(buffer.frameLength)){$0}
let rbuf2 = frame.data.5!.withMemoryRebound(to: Float.self, capacity: Int(buffer.frameLength)){$0}

vDSP_vadd(channels[0], 1, lbuf1, 1, channels[0], 1, vDSP_Length(buffer.frameLength))
vDSP_vadd(channels[1], 1, rbuf1, 1, channels[1], 1, vDSP_Length(buffer.frameLength))
vDSP_vadd(channels[0], 1, lbuf2, 1, channels[0], 1, vDSP_Length(buffer.frameLength))
vDSP_vadd(channels[1], 1, rbuf2, 1, channels[1], 1, vDSP_Length(buffer.frameLength))

// 마지막으로 만든 오디오 buffer를 AVAudioPlayerNode에 넣습니다.
audioPlayer.scheduleBuffer(pcmBuffer, completionHandler: nil)

```

이렇게 하면 사운드를 재생할 수 있습니다.

*이 글은 2016년 9월 3일 [Qiita](https://qiita.com/oozoofrog/items/87dc9981e74ba2b79b2b)에 작성한 글을 한국어로 옮긴 기록입니다.*
