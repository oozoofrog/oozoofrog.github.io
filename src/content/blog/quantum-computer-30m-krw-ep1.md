---
title: "3,000만 원 양자 컴퓨터 1편: 초전도·이온트랩을 빼고 다이아몬드 NV를 고른 이유"
summary: "예산 3,000만 원으로 진짜 큐비트를 만질 수 있는지 따져 봤다. 초전도와 이온트랩은 냉각·진공 설비에서 먼저 탈락하고, 상온 후보 셋(다이아몬드 NV, SPDC 광자쌍, 탁상형 NMR)의 BOM을 공개 가격으로 비교한 뒤 NV 센터를 연재의 주 구조로 정했다."
date: 2026-12-08 12:00:00 +0900
categories: [Quantum, Hardware]
tags: [quantum-computing, nv-center, odmr, spdc, nmr, bom]
public: false
---

예산 3,000만 원으로 시뮬레이터가 아닌 실제 큐비트를 초기화하고, 돌리고, 읽어 낼 수 있을까. 공개 가격을 모아 보면 초전도와 이온트랩은 큐비트 칩이나 이온보다 냉각·진공 설비에서 먼저 예산을 넘는다. 상온에서 양자 현상을 만질 수 있는 후보는 다이아몬드 NV 센터, SPDC 광자쌍, 탁상형 NMR 세 가지가 남는다. 이 글은 세 후보의 BOM을 같은 기준으로 비교하고, 이 연재가 NV 센터를 주 구조로 고른 이유를 정리한다.

## 3,000만 원과 실물 하드웨어, 그리고 통과 기준 세 단계

<figure class="comic-panel">
  <div class="comic-panel__art">
    <img src="/assets/images/posts/quantum-computer-30m-krw-ep1/ep1-p1-premise.jpg" alt="햇살 드는 작업실 의자에 앉은 개구리 엔지니어가 만년필로 ₩30M 예산이 적힌 공책을 차분히 정리하고 있다." width="1200" height="896" loading="lazy" decoding="async" />
    <svg class="comic-panel__lettering" viewBox="0 0 1200 896" aria-hidden="true" focusable="false"><rect x="36" y="36" width="396" height="52" rx="4" fill="#fffdf6" stroke="#1f2937" stroke-width="2"/><text x="54" y="70" font-size="23" font-weight="700" fill="#1f2937">예산 3,000만 원, 실물 큐비트.</text><rect x="36" y="104" width="396" height="92" rx="24" fill="#ffffff" stroke="#1f2937" stroke-width="2"/><path d="M366 193 L420 238 L394 193" fill="#ffffff" stroke="#1f2937" stroke-width="2" stroke-linejoin="round"/><text x="58" y="142" font-size="24" fill="#1f2937">시뮬레이터는 빼고,</text><text x="58" y="176" font-size="24" fill="#1f2937">책상 위에서 시작해 보자.</text></svg>
  </div>
  <figcaption>예산 3,000만 원, 실물 큐비트. 개구리: “시뮬레이터는 빼고, 책상 위에서 시작해 보자.”</figcaption>
</figure>

먼저 숫자와 범위를 고정한다.

- **예산**: 30,000,000원. 환율은 1달러 1,360~1,500원으로 가정해 **약 20,000~22,000달러**로 잡는다. 이 글의 달러 가격은 모두 이 범위로 원화 예산과 비교한다. 실제 구매 시점의 환율, 관부가세, 배송비는 반영하지 않았다.
- **실물**: 고전 컴퓨터 위의 양자 회로 시뮬레이터는 제외한다. 큐비트 역할을 하는 물리계가 책상 위에 있어야 한다.
- **범위 밖**: 오류 정정이 되는 범용 양자 프로세서, 쇼어 알고리즘으로 의미 있는 수를 인수분해하는 일은 이 예산에서 목표로 삼지 않는다. 처음부터 빼 두지 않으면 연재 끝에서 기준을 바꾸게 된다.

통과 기준은 세 단계로 둔다.

1. **CW-ODMR**: 레이저와 마이크로파를 연속으로 켠 채 주파수를 훑어, 2.87 GHz 부근에서 형광이 줄어드는 딥을 본다. 스핀 상태를 광학적으로 읽을 수 있다는 첫 증거다.
2. **펄스 Rabi 진동**: 마이크로파 펄스 길이를 바꾸며 형광이 주기적으로 오르내리는 것을 본다. 이 단계에서 비로소 "큐비트를 정해진 각도만큼 돌린다"는 말을 쓸 수 있다.
3. **단일 NV·2큐비트 벽**: 다이아몬드 안의 NV 하나만 골라 보고, 전자 스핀과 주변 핵스핀을 묶어 2큐비트를 시도한다. 이 단계는 예산 안에서 끝까지 갈 수 있다고 약속하지 않는다. 어디서 막히는지 기록하는 것이 목표다.

## 초전도와 이온트랩은 설비에서 먼저 탈락한다

<figure class="comic-panel">
  <div class="comic-panel__art">
    <img src="/assets/images/posts/quantum-computer-30m-krw-ep1/ep1-p2-cryo-out.jpg" alt="개구리 엔지니어가 $415,294와 10 mK가 적힌 희석 냉동기 도면 출력물을 문진 아래 조용히 치워 두고 차를 마신다." width="1200" height="896" loading="lazy" decoding="async" />
    <svg class="comic-panel__lettering" viewBox="0 0 1200 896" aria-hidden="true" focusable="false"><rect x="36" y="36" width="396" height="52" rx="4" fill="#fffdf6" stroke="#1f2937" stroke-width="2"/><text x="54" y="70" font-size="23" font-weight="700" fill="#1f2937">초전도 냉동기 한 대가 20배.</text><rect x="36" y="104" width="396" height="92" rx="24" fill="#ffffff" stroke="#1f2937" stroke-width="2"/><path d="M366 193 L420 238 L394 193" fill="#ffffff" stroke="#1f2937" stroke-width="2" stroke-linejoin="round"/><text x="58" y="142" font-size="24" fill="#1f2937">초전도와 이온트랩은 접고</text><text x="58" y="176" font-size="24" fill="#1f2937">상온으로 내려오자.</text></svg>
  </div>
  <figcaption>초전도 냉동기 한 대가 20배. 개구리: “초전도와 이온트랩은 접고 상온으로 내려오자.”</figcaption>
</figure>

### 초전도: 냉동기 한 대가 예산의 약 19~21배다

초전도 큐비트(트랜스몬)는 보통 수 GHz 대역에서 동작한다. 5 GHz 큐비트의 에너지 간격 hf를 볼츠만 상수로 나눠 온도로 바꾸면 약 0.24 K다. 상온 300 K는 이보다 약 1,250배 높다. 열적 들뜸이 큐비트 상태를 덮지 않게 하려면 0.24 K보다 훨씬 낮은 수십 mK 이하로 내려야 하고, 그래서 희석 냉동기가 필요하다.

가격을 공개한 자료는 드물다. 미국 센트럴플로리다대학교(UCF)의 단독 조달 문서에는 Bluefors LD250 희석 냉동기 시스템이 **415,294.57달러**로 적혀 있다. 기관 한 곳의 견적이고 표준 가격표는 아니다. 그래도 이 숫자 하나가 3,000만 원 예산의 약 19~21배다. 여기에 냉동기 안까지 내려가는 마이크로파 배선과 감쇠기, 저온 증폭기, 큐비트 칩 제작비는 아직 넣지도 않았다.

### 이온트랩: 공개 견적은 못 찾았고, 구성만으로 판단한다

이온트랩 실험실 구축비를 정리한 공개 자료는 찾지 못했다. 그래서 금액 대신 구성으로 판단한다. 이온 하나를 붙잡아 두려면 초고진공(UHV) 챔버가 있어야 한다. 광이온화, 도플러 냉각, 재펌핑, 상태 조작용으로 파장이 다른 레이저 여러 대가 있어야 하고, 각 레이저는 주파수를 안정화해야 한다. 이온이 내는 광자를 모으는 광학계와 검출기도 따로 필요하다.

비교 기준으로 쓸 숫자는 하나 있다. 상온에서 단일 NV 센터를 다루는 교육용 실험 장치를 소개한 논문(arXiv 2407.15759)은 전체 구축비를 **68,000~100,000달러**로 적었다. 진공도 냉각도 필요 없는 장치가 이미 예산의 약 3.1~5배다. 이온트랩은 같은 수준의 광자 검출에 UHV와 안정화 레이저 여러 대를 더해야 하므로 이보다 싸게 짓기 어렵다고 본다. 이 판단은 공개 견적이 아닌 추론이다.

## 상온 후보 세 가지의 BOM은 이렇게 갈린다

<figure class="comic-panel">
  <div class="comic-panel__art">
    <img src="/assets/images/posts/quantum-computer-30m-krw-ep1/ep1-p3-room-temp-bom.jpg" alt="개구리 엔지니어가 작업실 책상 위에 NV, SPDC, NMR 세 상온 후보 사양 카드를 나란히 놓고 차분히 비교하고 있다." width="1200" height="896" loading="lazy" decoding="async" />
    <svg class="comic-panel__lettering" viewBox="0 0 1200 896" aria-hidden="true" focusable="false"><rect x="36" y="36" width="396" height="52" rx="4" fill="#fffdf6" stroke="#1f2937" stroke-width="2"/><text x="54" y="70" font-size="23" font-weight="700" fill="#1f2937">상온에 남은 후보는 셋.</text><rect x="36" y="104" width="396" height="92" rx="24" fill="#ffffff" stroke="#1f2937" stroke-width="2"/><path d="M366 193 L420 238 L394 193" fill="#ffffff" stroke="#1f2937" stroke-width="2" stroke-linejoin="round"/><text x="58" y="142" font-size="24" fill="#1f2937">감이 아니라 공개 가격표로</text><text x="58" y="176" font-size="24" fill="#1f2937">나란히 놓고 비교한다.</text></svg>
  </div>
  <figcaption>상온에 남은 후보는 셋. 개구리: “감이 아니라 공개 가격표로 나란히 놓고 비교한다.”</figcaption>
</figure>

아래 표의 근거 열은 세 가지로 나눈다.

- **공개가**: 유통사·판매처 목록이나 데이터시트에 적힌 가격. 조회 시점이 다를 수 있다.
- **제3자 추정**: 대학 페이지나 논문이 적어 둔 구축비.
- **기획 추정**: 이 연재를 기획하며 잡은 시장 가격대. 근거 문서가 없으므로 2편 이후 견적으로 바꾼다.

### 다이아몬드 NV 센터: 예산을 단계별로 쓸 수 있다

NV 센터는 다이아몬드 격자에서 탄소 자리 하나에 질소가 들어가고 바로 옆 자리가 비어 있는 결함이다. 바닥 상태는 스핀 1이고, 자기장이 없을 때 ms=0과 ms=±1 사이 간격이 약 2.87 GHz다. 2.87 GHz를 온도로 바꾸면 약 0.14 K이므로 상온에서 열적으로는 거의 섞여 있다. 그런데도 NV가 상온에서 동작하는 이유는 초기화를 냉각이 아닌 빛으로 하기 때문이다. 532 nm 녹색 빛을 쬐면 스핀이 ms=0 쪽으로 펌핑되고, ms=±1 상태는 ms=0보다 붉은 형광을 덜 낸다. 그래서 마이크로파로 스핀을 돌리고 형광 세기를 재면 스핀 상태를 읽을 수 있다.

| 단계 | 구성 | 예상 비용 | 근거 |
| --- | --- | --- | --- |
| 교육용 CW-ODMR | LED, 미세 다이아몬드 분말, 포토다이오드 | 200~500달러 | 기획 추정. 공개 논문 2건은 하드웨어 100유로 미만, 250유로 미만으로 보고 |
| 펄스 ODMR·Rabi | 532 nm 다이오드 레이저, CVD 다이아몬드 판, 2.87 GHz 신호원과 증폭기, Red Pitaya 같은 FPGA 계측기, 광학계 | 3,700~8,000달러 | 기획 추정. 일부 품목만 공개가 확인 |
| 단일 NV 공초점 확장 | 피에조 나노 포지셔너, 단일 광자 APD, 고속 펄스 시퀀서 | 15,000~40,000달러 이상 | 기획 추정. 완성형 교육 장치는 68,000~100,000달러(제3자 추정) |

중간 단계에서 공개가를 확인한 품목은 다음과 같다.

- **Red Pitaya STEMlab 125-14 스타터 키트**: Digi-Key 목록가 470.11달러.
- **Windfreak SynthHD Mini**(10 MHz~15 GHz 신호원): 2021년 예비 데이터시트 표기가 1,249달러. 현재 가격은 확인하지 못했다.
- **Element Six DNV-B1**(NV 앙상블용 CVD 다이아몬드, NV 농도 약 300 ppb): 공개 가격을 찾지 못했다. 제조사 웹스토어나 견적으로 확인해야 한다.

532 nm 레이저와 마이크로파 증폭기, 광학 부품은 아직 견적이 없다. 2편에서 이 빈칸부터 채운다.

### SPDC 광자쌍: 검출기 두 대가 예산을 먼저 먹는다

SPDC(자발적 매개 하향 변환)는 405 nm 펌프 광자 하나가 BBO 같은 비선형 결정 안에서 810 nm 광자 둘로 갈라지는 현상이다. 편광이 얽힌 광자쌍을 만들고 동시 계수를 세면 벨 부등식 위반까지 확인할 수 있다. 문제는 광자 하나하나를 세는 단일 광자 검출기(SPAD) 값이다.

| 품목 | 예상 비용 | 근거 |
| --- | --- | --- |
| 405 nm 펌프 레이저 | 500~1,500달러 | 기획 추정 |
| BBO 결정 | 600~1,200달러 | 기획 추정 |
| 파장판, 편광 빔 분할기 등 광학계 | 1,500~3,000달러 | 기획 추정 |
| Excelitas SPCM-AQRH 계열 2대 | 6,220~22,167.50달러 | 공개가. Digi-Key 목록가 1대 3,110~11,083.75달러 |
| 동시 계수용 FPGA·TDC | 1,500~4,000달러 | 기획 추정 |
| **부품 합계** | **약 10,320~31,868달러** | 위 행의 합 |

검출기만 따로 보면 Digi-Key의 섬유 결합형 SPCM-AQRH-43-FC 두 대가 11,632.50달러로 예산의 약 53~58%다. 암계수가 낮은 SPCM-AQRH-16 두 대(22,167.50달러)를 고르면 검출기만으로 예산을 넘는다.

완성형 교육 키트는 더 비싸다. Thorlabs EDU-QOP1(양자 광학 교육 키트)은 2024년 AALPA 페이지에 33,757.26달러, 한 유통사 목록에 41,205달러로 올라 있어 예산의 약 1.5~2.1배다. 광학 브레드보드는 별도다. qutools quED는 2024년 노스다코타대학교 페이지가 기본 구성 약 70,000달러, 추가 모듈 포함 약 100,000달러로 적었다. 같은 페이지는 부품을 사서 직접 꾸미면 25,000~30,000달러 정도라고 추정했다.

SPDC로는 얽힘을 직접 볼 수 있다. 하지만 광자는 날아가 버리므로 큐비트를 붙잡아 두고 여러 번 조작하는 연재 흐름에는 맞지 않는다. 광자 사이 2큐비트 게이트도 측정에 의존하는 확률적 방식이 된다.

### 탁상형 NMR: 살 수는 있지만 만들 거리가 적다

NMR 양자 컴퓨터는 분자 안 핵스핀을 큐비트로 쓰고 라디오파 펄스로 조작한다. 상용 제품이 있다는 점이 다른 두 후보와 다르다. SpinQ Gemini Mini는 2큐비트 NMR 장치로, 2022년 12월 출시 당시 일본 판매처 가격이 1,188,000엔이었다. 당시 환율로 PC Gamer는 약 8,700달러, Notebookcheck는 약 8,100달러로 환산했다. 예산의 약 37~44%이고, 현재 가격은 확인하지 못했다.

직접 만들려면 두 가지 벽이 있다.

- **자석 균일도**: 수소 핵의 라모어 주파수는 1 T에서 약 42.58 MHz이므로 1 ppm 불균일은 약 42.6 Hz 퍼짐이 된다. 큐비트 사이 J 결합은 보통 수 Hz~수백 Hz 범위라서, 이를 갈라 보려면 시료 부피 안에서 ppm보다 훨씬 좋은 균일도가 필요하다. 영구자석 Halbach 배열은 자기장 세기는 쉽게 얻지만, 이 균일도는 심(shim) 코일과 정밀 조립으로 따로 맞춰야 한다.
- **확장 한계**: 상온 NMR은 분자 집단 전체의 평균 신호를 본다. 1 T, 300 K에서 수소 핵의 열평형 분극을 계산하면 약 3.4×10⁻⁶이다. 순수 상태 대신 유사 순수 상태(pseudo-pure state)를 만들어 쓰는데, 큐비트 수가 늘수록 쓸 수 있는 신호가 지수적으로 줄어든다는 분석이 1997년 Warren의 논문 이후 반복해서 나왔다. Braunstein 등(1999)은 당시 NMR 실험의 상태가 얽힘 없이도 설명될 수 있음을 보였다.

NMR은 "2큐비트 장치를 3,000만 원 안에서 산다"는 기준선으로 남긴다. 장치를 산 뒤에는 자석도 펄스 회로도 직접 건드릴 여지가 적어 빌드 로그 소재로는 약하다.

### 세 후보를 한 표로 놓으면

| 항목 | 다이아몬드 NV | SPDC 광자쌍 | 탁상형 NMR |
| --- | --- | --- | --- |
| 큐비트 | NV 전자 스핀(필요하면 핵스핀 추가) | 광자 편광 | 분자 핵스핀 집단 |
| 첫 양자 현상까지 비용 | 200~500달러(기획 추정) | 약 10,320달러 이상(합계) | 약 8,100~8,700달러(2022년 출시가 환산) |
| 예산을 넘는 지점 | 단일 NV 공초점 단계 | SPAD 2대를 고성능으로 고를 때 | 상용 장치는 예산 안. 직접 제작은 자석 균일도 |
| 큐비트를 붙잡아 반복 조작 | 가능 | 어려움(광자가 날아감) | 가능 |
| 직접 만들 거리 | 광학, 마이크로파, 타이밍, 계측 | 광학 정렬, 동시 계수 | 구매 시 적음, 직접 제작 시 자석 |

## NV 센터를 고른 이유와 연재 순서

<figure class="comic-panel">
  <div class="comic-panel__art">
    <img src="/assets/images/posts/quantum-computer-30m-krw-ep1/ep1-p4-nv-choice.jpg" alt="카디건을 입은 개구리 엔지니어가 투명 케이스 속 작은 다이아몬드 판을 들어 보이며 2.87 GHz 보드와 NV 노트를 살펴본다." width="1200" height="896" loading="lazy" decoding="async" />
    <svg class="comic-panel__lettering" viewBox="0 0 1200 896" aria-hidden="true" focusable="false"><rect x="36" y="36" width="396" height="52" rx="4" fill="#fffdf6" stroke="#1f2937" stroke-width="2"/><text x="54" y="70" font-size="23" font-weight="700" fill="#1f2937">단계별로 밟아 갈 NV 센터.</text><rect x="36" y="104" width="396" height="92" rx="24" fill="#ffffff" stroke="#1f2937" stroke-width="2"/><path d="M366 193 L420 238 L394 193" fill="#ffffff" stroke="#1f2937" stroke-width="2" stroke-linejoin="round"/><text x="58" y="142" font-size="24" fill="#1f2937">다음 편엔 장바구니 빈칸부터</text><text x="58" y="176" font-size="24" fill="#1f2937">하나씩 채워 보자.</text></svg>
  </div>
  <figcaption>단계별로 밟아 갈 NV 센터. 개구리: “다음 편엔 장바구니 빈칸부터 하나씩 채워 보자.”</figcaption>
</figure>

NV 센터를 주 구조로 고른 이유는 세 가지다.

1. **예산을 단계별로 쓴다.** 수백 달러로 CW-ODMR을 먼저 보고, 다음 단계로 넘어갈지를 결과를 보고 정할 수 있다. SPDC는 검출기 두 대를 사기 전에는 동시 계수 실험 자체가 시작되지 않는다.
2. **초기화·조작·판독을 모두 직접 만든다.** 빛으로 초기화하고, 마이크로파로 돌리고, 형광으로 읽는다. 각 단계가 레이저, RF, FPGA 타이밍이라는 별개의 엔지니어링 문제라서 BOM 결정마다 트레이드오프가 분명하게 드러난다.
3. **실패 지점이 예산 안쪽에 있다.** 3,000만 원 중 펄스 단계에 쓰고 남는 돈은 단일 NV 확장 비용의 아래쪽 범위와 겹친다. 2큐비트 벽에 닿을 수 있는지가 예산으로 판가름 나므로, 연재의 마지막 질문이 처음부터 분명하다.

연재는 여섯 편으로 계획한다.

| 편 | 내용 | 통과 기준 |
| --- | --- | --- |
| 1 | 후보 탈락과 BOM 비교(이 글) | 주 구조 결정 |
| 2 | CVD 다이아몬드, 532 nm 레이저, 2.87 GHz 마이크로파 구매 목록 | 기획 추정 행을 견적으로 교체 |
| 3 | CW-ODMR 구성과 첫 딥 관측 | 2.87 GHz 부근 형광 딥 |
| 4 | FPGA 펄스 시퀀서와 Rabi 진동 | 펄스 길이에 따른 형광 진동 |
| 5 | Ramsey·Hahn echo로 결맞음 시간 측정 | T2*, T2 값 |
| 6 | 단일 NV와 2큐비트 벽 정산 | 어디까지 갔고 어디서 막혔는지 |

2편은 빈칸으로 남긴 품목부터 시작한다. NV 농도가 다른 CVD 다이아몬드 판 중 무엇을 고를지, 532 nm 레이저를 직접 변조할지 AOM으로 끊을지, 2.87 GHz 신호를 어떤 안테나로 다이아몬드에 넣을지를 견적과 함께 정한다.

## 참고 자료

- [UCF 단독 조달 문서(Bluefors LD250)](https://procurement.ucf.edu/wp-content/uploads/sites/3/2024/10/2500-SS.pdf)
- [An instructional lab apparatus for quantum experiments with single nitrogen-vacancy centers in diamond (arXiv 2407.15759)](https://arxiv.org/pdf/2407.15759)
- [J. Stegemann 외, "Modular low-cost 3D printed setup for experiments with NV centers in diamond"(250유로 미만), Eur. J. Phys. 44, 035402 (2023)](https://doi.org/10.1088/1361-6404/acbe7c)
- [학교용 NV 실험 장치(하드웨어 100유로 미만), MDPI](https://mdpi.com/2673-8724/5/3/18)
- [Red Pitaya STEMlab 125-14 스타터 키트, Digi-Key](https://www.digikey.com/en/products/detail/red-pitaya-d-d/IZD0007/6579245)
- [Windfreak SynthHD Mini 데이터시트](https://components101.com/sites/default/files/2021-05/Windfreak-SynthHD-Mini-Datasheet.pdf)
- [Element Six DNV-B1 출시 공지](https://www.e6.com/about/news/dnv-b1-launch)
- [Excelitas SPCM-AQRH 계열, Digi-Key](https://www.digikey.com/en/products/filter/optical-sensors/photonics-counters-detectors-spcm-single-photon-counting-module/1011)
- [AALPA 2024 Thorlabs Quantum Optics 페이지](https://aalpa.wildapricot.org/Imm2024Thorlabs_QuantumOptics)
- [노스다코타대학교 quED 페이지(AALPA 2024)](https://aalpa.wildapricot.org/Imm2024UND_QuantumEntanglement)
- [SpinQ 휴대용 양자 컴퓨터 출시 기사, PC Gamer](https://www.pcgamer.com/you-can-buy-a-portable-quantum-computer-for-under-dollar9k)
- [SpinQ Gemini Mini 가격 환산, Notebookcheck](https://www.notebookcheck.net/SpinQ-presents-world-s-first-portable-quantum-computers.675200.0.html)
- W. S. Warren, "The usefulness of NMR quantum computing", Science 277, 1688 (1997)
- S. L. Braunstein 외, "Separability of very noisy mixed states and implications for NMR quantum computing", Phys. Rev. Lett. 83, 1054 (1999)
