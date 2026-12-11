---
title: "3000만원 내에서 양자 컴퓨터 만들기 - 예산 내의 선택지"
summary: "예산 3,000만 원으로 진짜 큐비트를 만질 수 있는지 따져 봤습니다. 초전도와 이온트랩은 냉각·진공 설비에서 먼저 탈락하고, 상온 후보 셋(다이아몬드 NV, SPDC 광자쌍, 탁상형 NMR)의 BOM을 공개 가격으로 비교한 뒤 NV 센터를 연재의 주 구조로 정했습니다."
date: 2026-12-08 12:00:00 +0900
categories: [Quantum, Hardware]
tags: [quantum-computing, nv-center, odmr, spdc, nmr, bom]
public: true
---

어느 날 양자컴퓨터의 동작 원리가 너무 궁금해졌습니다. 시중의 입문서도 사서 읽고, 유튜브 강의도 찾아보고, AI 에이전트까지 동원해 온갖 방식으로 지식을 밀어 넣어 보려 했습니다. 결국 다 실패했습니다. "0과 1이 동시에 존재한다", "공중에서 돌아가는 동전과 같다" 같은 비유는 그럴듯했지만, 정작 전선 끝에 무슨 신호를 넣어야 큐비트가 바뀌는지, 왜 극저온이 필요한지 머리에 전혀 들어오지 않았습니다.

그러다가 생각을 바꿨습니다. 남이 정리한 비유를 읽어서 안 된다면, 실제로 만드는 과정을 시뮬레이션해 보기로 했습니다. 교과서가 매끈하게 건너뛰는 현실의 제약(냉각, 진공, 노이즈, 부품 가격)과 그 문제를 해결하는 고통을 대리로 겪어 보면 비로소 구조가 손에 잡히지 않을까 싶었습니다.

조건은 현실적으로 잡았습니다. 제 수중에 실제로 3,000만 원이 있고, 그 예산 안에서 시뮬레이터가 아닌 진짜 양자컴퓨터를 책상 위에 올려 보려 한다면 어디까지 갈 수 있을지 따져 보겠습니다. 끝까지 만들지 못하더라도, 어디서 어떤 물리 법칙과 견적서에 막히는지 직접 부딪혀 보면 적어도 책 열 권보다 많은 것을 배울 수 있을 것입니다. 좋습니다. 직접 조사하고, 부품을 고르고, 글을 써 보겠습니다.

<figure class="comic-panel">
  <div class="comic-panel__art">
    <img src="/assets/images/posts/quantum-computer-30m-krw-ep1/ep1-p0-intro.jpg" alt="개구리 엔지니어가 책상 위 두꺼운 책 더미에 두 손을 얹고, 덮어 둔 노트북과 펼친 새 공책 옆에서 차분히 웃고 있다." width="1200" height="896" loading="lazy" decoding="async" />
    <svg class="comic-panel__lettering" viewBox="0 0 1200 896" aria-hidden="true" focusable="false"><rect x="36" y="52" width="396" height="96" rx="24" fill="#ffffff" stroke="#1f2937" stroke-width="2"/><path d="M366 145 L420 190 L394 145" fill="#ffffff" stroke="#1f2937" stroke-width="2" stroke-linejoin="round"/><text x="58" y="92" font-size="24" fill="#1f2937">책과 영상은 다 실패했다.</text><text x="58" y="126" font-size="24" fill="#1f2937">직접 만들며 배워 보자.</text></svg>
  </div>
  <figcaption>개구리: "책과 영상은 다 실패했다. 직접 만들며 배워 보자."</figcaption>
</figure>

공개 가격을 모아 보면 초전도와 이온트랩은 큐비트 칩이나 이온보다 냉각·진공 설비에서 먼저 예산을 넘습니다. 상온에서 양자 현상을 만질 수 있는 후보는 다이아몬드 NV 센터, SPDC 광자쌍, 탁상형 NMR 세 가지가 남습니다. 세 후보의 공개 가격을 같은 기준으로 따져 본 끝에 다이아몬드 NV 센터를 주 구조로 정했습니다.

## 3,000만 원과 실물 하드웨어, 그리고 통과 기준 세 단계

<figure class="comic-panel">
  <div class="comic-panel__art">
    <img src="/assets/images/posts/quantum-computer-30m-krw-ep1/ep1-p1-premise.jpg" alt="햇살 드는 작업실에서 개구리 엔지니어가 만년필을 들고 빈 공책 앞에 앉아 있다. 책상에는 3,000만 원 예산을 적은 세움 카드와 김이 오르는 커피잔, 황동 자가 놓여 있다." width="1200" height="896" loading="lazy" decoding="async" />
    <svg class="comic-panel__lettering" viewBox="0 0 1200 896" aria-hidden="true" focusable="false"><rect x="36" y="52" width="396" height="96" rx="24" fill="#ffffff" stroke="#1f2937" stroke-width="2"/><path d="M366 145 L420 190 L394 145" fill="#ffffff" stroke="#1f2937" stroke-width="2" stroke-linejoin="round"/><text x="58" y="92" font-size="24" fill="#1f2937">시뮬레이터는 빼고,</text><text x="58" y="126" font-size="24" fill="#1f2937">책상 위에서 시작해 보자.</text></svg>
  </div>
  <figcaption>개구리: "시뮬레이터는 빼고, 책상 위에서 시작해 보자."</figcaption>
</figure>

- **예산은 3,000만 원(30,000,000원)입니다.** 환율은 1달러 1,360~1,500원으로 가정해 **약 20,000~22,000달러**로 잡습니다. 이 글의 달러 가격은 모두 이 범위로 원화 예산과 비교합니다. 실제 구매 시점의 환율, 관부가세, 배송비는 반영하지 않았습니다.
- **실물 하드웨어만 씁니다.** 고전 컴퓨터 위의 양자 회로 시뮬레이터는 제외합니다. 큐비트 역할을 하는 물리계가 책상 위에 있어야 합니다.
- **범위 밖 목표도 정해 둡니다.** 오류 정정이 되는 범용 양자 프로세서, 쇼어 알고리즘으로 의미 있는 수를 인수분해하는 일은 이 예산에서 목표로 삼지 않습니다.

### 통과 기준

1. **CW-ODMR.** 레이저와 마이크로파를 연속으로 켠 채 주파수를 훑어, 2.87 GHz 부근에서 형광이 줄어드는 딥을 봅니다. 스핀 상태를 광학적으로 읽을 수 있다는 첫 증거입니다.
2. **펄스 Rabi 진동.** 마이크로파 펄스 길이를 바꾸며 형광이 주기적으로 오르내리는 것을 봅니다. 이 단계에서 비로소 "큐비트를 정해진 각도만큼 돌린다"는 말을 쓸 수 있습니다.
3. **단일 NV·2큐비트 벽.** 다이아몬드 안의 NV 하나만 골라 보고, 전자 스핀과 주변 핵스핀을 묶어 2큐비트를 시도합니다. 이 단계는 예산 안에서 끝까지 갈 수 있다고 약속하지 않습니다. 어디서 막히는지 기록하는 것이 목표입니다.

## 초전도와 이온트랩은 설비에서 먼저 탈락합니다

<figure class="comic-panel">
  <div class="comic-panel__art">
    <img src="/assets/images/posts/quantum-computer-30m-krw-ep1/ep1-p2-cryo-out.jpg" alt="개구리 엔지니어가 의자에 등을 기대고 머그잔을 든 채 웃고 있다. 책상에는 유리 문진을 올린 희석 냉동기 도면과 $415,294, 10 mK가 적힌 세움 카드가 놓여 있다." width="1200" height="896" loading="lazy" decoding="async" />
    <svg class="comic-panel__lettering" viewBox="0 0 1200 896" aria-hidden="true" focusable="false"><rect x="36" y="52" width="396" height="96" rx="24" fill="#ffffff" stroke="#1f2937" stroke-width="2"/><path d="M366 145 L420 190 L394 145" fill="#ffffff" stroke="#1f2937" stroke-width="2" stroke-linejoin="round"/><text x="58" y="92" font-size="24" fill="#1f2937">초전도와 이온트랩은 접고</text><text x="58" y="126" font-size="24" fill="#1f2937">상온으로 내려오자.</text></svg>
  </div>
  <figcaption>개구리: "초전도와 이온트랩은 접고 상온으로 내려오자."</figcaption>
</figure>

### 초전도: 냉동기 한 대가 예산의 약 19~21배입니다

초전도 큐비트(트랜스몬)는 보통 수 GHz 대역에서 동작합니다. 5 GHz 큐비트의 에너지 간격 hf를 볼츠만 상수로 나눠 온도로 바꾸면 약 0.24 K입니다. 상온 300 K는 이보다 약 1,250배 높습니다. 열적 들뜸이 큐비트 상태를 덮지 않게 하려면 0.24 K보다 훨씬 낮은 수십 mK 이하로 내려야 하고, 그래서 희석 냉동기가 필요합니다.

가격을 공개한 자료는 드뭅니다. 미국 센트럴플로리다대학교(UCF)의 단독 조달 문서에는 [Bluefors LD250](https://bluefors.com/products/dilution-refrigerator-measurement-systems/ld-dilution-refrigerator-measurement-system/) 희석 냉동기 시스템이 **415,294.57달러**로 적혀 있습니다. 기관 한 곳의 견적이고 표준 가격표는 아닙니다. 그래도 이 숫자 하나가 3,000만 원 예산의 약 19~21배입니다. 여기에 냉동기 안까지 내려가는 마이크로파 배선과 감쇠기, 저온 증폭기, 큐비트 칩 제작비는 아직 넣지도 않았습니다.

<figure class="tech-diagram">
  <div class="tech-diagram__scroll" tabindex="0">
    <svg viewBox="0 0 960 560" role="img" aria-label="왼쪽은 로그 눈금 온도 비교입니다. 상온 300 K는 5 GHz 큐비트 에너지 간격을 온도로 바꾼 0.24 K보다 약 1,250배 높고, 동작 목표는 약 10 mK입니다. 오른쪽은 Bluefors LD250 희석 냉동기의 다단 냉각판으로 300 K, 50 K, 4 K, 800 mK, 약 10 mK 혼합 챔버 순서로 차가워집니다. 조달 문서 가격은 415,294.57달러입니다." fill="#1f1f1f" font-size="20">
      <rect width="960" height="560" fill="#fbf7ee"/>
      <text x="40" y="56" font-size="22" font-weight="700">온도 비교 (로그 눈금)</text>
      <text x="500" y="56" font-size="22" font-weight="700">희석 냉동기 다단 냉각</text>
      <line x1="470" y1="30" x2="470" y2="530" stroke="#7f97a8" stroke-width="2" stroke-dasharray="4 8"/>
      <rect x="112" y="100" width="16" height="210" fill="#e6c88a" stroke="#1f1f1f" stroke-width="2"/>
      <rect x="112" y="310" width="16" height="171" fill="#d5e1e8" stroke="#1f1f1f" stroke-width="2"/>
      <g stroke="#1f1f1f" stroke-width="2"><line x1="100" y1="140.5" x2="112" y2="140.5"/><line x1="100" y1="225.5" x2="112" y2="225.5"/><line x1="100" y1="310.5" x2="112" y2="310.5"/><line x1="100" y1="395.5" x2="112" y2="395.5"/></g>
      <g font-size="17" text-anchor="end"><text x="94" y="146">100 K</text><text x="94" y="231">10 K</text><text x="94" y="316">1 K</text><text x="94" y="401">0.1 K</text></g>
      <circle cx="120" cy="100" r="8" fill="#c98f4e" stroke="#1f1f1f" stroke-width="2"/>
      <text x="144" y="107"><tspan font-weight="700">300 K</tspan> 상온</text>
      <circle cx="120" cy="363" r="8" fill="#7f97a8" stroke="#1f1f1f" stroke-width="2"/>
      <text x="144" y="360" font-weight="700">0.24 K</text>
      <text x="144" y="384" font-size="17">5 GHz 큐비트의 hf/kB</text>
      <circle cx="120" cy="481" r="8" fill="#1f1f1f"/>
      <text x="144" y="488"><tspan font-weight="700">~10 mK</tspan> 동작 목표</text>
      <path d="M412 104 H424 V359 H412" fill="none" stroke="#1f1f1f" stroke-width="2"/>
      <text x="404" y="226" text-anchor="end" font-weight="700">약 1,250배</text>
      <text x="404" y="250" text-anchor="end" font-size="17">300 K ÷ 0.24 K</text>
      <g stroke="#1f1f1f" stroke-width="2">
        <line x1="547" y1="124" x2="547" y2="190"/><line x1="733" y1="124" x2="733" y2="190"/>
        <line x1="562" y1="204" x2="562" y2="270"/><line x1="718" y1="204" x2="718" y2="270"/>
        <line x1="577" y1="284" x2="577" y2="350"/><line x1="703" y1="284" x2="703" y2="350"/>
        <line x1="592" y1="364" x2="592" y2="430"/><line x1="688" y1="364" x2="688" y2="430"/>
        <line x1="640" y1="444" x2="640" y2="452"/>
      </g>
      <g stroke="#1f1f1f" stroke-width="2">
        <rect x="520" y="110" width="240" height="14" fill="#c98f4e"/>
        <rect x="535" y="190" width="210" height="14" fill="#e6c88a"/>
        <rect x="550" y="270" width="180" height="14" fill="#d8dfc0"/>
        <rect x="565" y="350" width="150" height="14" fill="#d5e1e8"/>
        <rect x="580" y="430" width="120" height="14" fill="#7f97a8"/>
        <rect x="620" y="452" width="40" height="24" rx="3" fill="#fffdf6"/>
      </g>
      <g stroke="#7f97a8" stroke-width="2"><line x1="766" y1="117" x2="784" y2="117"/><line x1="751" y1="197" x2="784" y2="197"/><line x1="736" y1="277" x2="784" y2="277"/><line x1="721" y1="357" x2="784" y2="357"/><line x1="706" y1="437" x2="784" y2="437"/></g>
      <g font-weight="700"><text x="792" y="124">300 K</text><text x="792" y="204">50 K</text><text x="792" y="284">4 K</text><text x="792" y="364">800 mK</text><text x="792" y="444">~10 mK</text></g>
      <g font-size="17"><text x="792" y="148">상온 상판</text><text x="792" y="228">1단 펄스관</text><text x="792" y="308">2단 펄스관</text><text x="792" y="388">스틸</text><text x="792" y="468">혼합 챔버</text></g>
      <text x="608" y="470" font-size="17" text-anchor="end">큐비트 칩</text>
      <rect x="520" y="498" width="380" height="42" rx="8" fill="#e6c88a" stroke="#1f1f1f" stroke-width="2"/>
      <text x="710" y="526" text-anchor="middle" font-weight="700">Bluefors LD250 · $415,294.57</text>
    </svg>
  </div>
  <figcaption>상온 300 K, 0.24 K, 10 mK를 로그 눈금으로 놓고 Bluefors LD250의 냉각판 5단과 나란히 비교했습니다.</figcaption>
</figure>

돈이 있어도 개인은 장바구니에 담을 곳이 없습니다. 희석 냉동기, 극저온 동축 배선, 파운드리에서 찍는 큐비트 칩에는 소비자용 웹스토어 결제 버튼이 없습니다. 기관이나 법인 명의로 견적(RFQ)을 요청하고, 납기 계약을 맺고, 냉동기를 받을 실험실 전력·냉각수 설비를 먼저 갖춰야 합니다.

### 이온트랩: 초고진공과 안정화 레이저 여러 대

이온트랩 구축비는 공개 견적이 없어 구성만으로 추론합니다. 이온 하나를 붙잡아 두려면 초고진공(UHV) 챔버가 있어야 합니다. 광이온화, 도플러 냉각, 재펌핑, 상태 조작용으로 파장이 다른 레이저 여러 대가 있어야 하고, 각 레이저는 주파수를 안정화해야 합니다. 이온이 내는 광자를 모으는 광학계와 검출기도 따로 필요합니다.

상온에서 단일 NV 센터를 다루는 교육용 실험 장치를 소개한 논문(arXiv 2407.15759)은 전체 구축비를 **68,000~100,000달러**로 적었습니다. 진공도 냉각도 필요 없는 장치가 이미 예산의 약 3.1~5배입니다. 이온트랩은 같은 수준의 광자 검출에 UHV와 안정화 레이저 여러 대를 더해야 하므로 이보다 싸게 짓기 어렵다고 봅니다. 구매 경로도 초전도와 같습니다. UHV 챔버와 주파수 안정화 레이저는 기관 견적과 납기 협의로 사는 B2B 품목입니다.

## 상온 후보 세 가지의 BOM

<figure class="comic-panel">
  <div class="comic-panel__art">
    <img src="/assets/images/posts/quantum-computer-30m-krw-ep1/ep1-p3-room-temp-bom.jpg" alt="개구리 엔지니어가 작업실 책상 위에 NV, SPDC, NMR 세 상온 후보 사양 카드를 나란히 놓고 차분히 비교하고 있다." width="1200" height="896" loading="lazy" decoding="async" />
    <svg class="comic-panel__lettering" viewBox="0 0 1200 896" aria-hidden="true" focusable="false"><rect x="36" y="52" width="396" height="96" rx="24" fill="#ffffff" stroke="#1f2937" stroke-width="2"/><path d="M366 145 L420 190 L394 145" fill="#ffffff" stroke="#1f2937" stroke-width="2" stroke-linejoin="round"/><text x="58" y="92" font-size="24" fill="#1f2937">감이 아니라 공개 가격표로</text><text x="58" y="126" font-size="24" fill="#1f2937">나란히 놓고 비교해 보자.</text></svg>
  </div>
  <figcaption>개구리: "감이 아니라 공개 가격표로 나란히 놓고 비교해 보자."</figcaption>
</figure>

### 다이아몬드 NV 센터: 예산을 단계별로 쓸 수 있습니다

NV 센터는 다이아몬드 격자에서 탄소 자리 하나에 질소가 들어가고 바로 옆 자리가 비어 있는 결함입니다. 바닥 상태는 스핀 1이고, 자기장이 없을 때 ms=0과 ms=±1 사이 간격이 약 2.87 GHz입니다. 2.87 GHz를 온도로 바꾸면 약 0.14 K이므로 상온에서 열적으로는 거의 섞여 있습니다. 그런데도 NV가 상온에서 동작하는 이유는 초기화를 냉각이 아닌 빛으로 하기 때문입니다. 532 nm 녹색 빛을 쬐면 스핀이 ms=0 쪽으로 펌핑되고, ms=±1 상태는 ms=0보다 붉은 형광을 덜 냅니다. 그래서 마이크로파로 스핀을 돌리고 형광 세기를 재면 스핀 상태를 읽을 수 있습니다.

<figure class="tech-diagram">
  <div class="tech-diagram__scroll" tabindex="0">
    <svg viewBox="0 0 960 600" role="img" aria-label="왼쪽은 다이아몬드 탄소 격자에서 탄소 자리 하나에 질소 N이 들어가고 바로 옆 자리가 빈 V인 NV 센터입니다. 오른쪽은 상온 동작 3단계입니다. 첫째, 532 nm 녹색 빛으로 스핀을 ms=0에 모읍니다. 2.87 GHz는 약 0.14 K라 상온에서는 열로 섞이기 때문입니다. 둘째, 2.87 GHz 마이크로파로 ms=0과 ms=±1 사이를 돌립니다. 셋째, 637~800 nm 붉은 형광 세기를 잽니다. ms=0은 밝고 ms=±1은 어두워 2.87 GHz에서 형광 딥이 생깁니다." fill="#1f1f1f" font-size="20">
      <defs>
        <marker id="td-c-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#15803d"/></marker>
        <marker id="td-c-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#c2410c"/></marker>
      </defs>
      <rect width="960" height="600" fill="#fbf7ee"/>
      <text x="40" y="56" font-size="22" font-weight="700">다이아몬드 격자 속 NV</text>
      <text x="450" y="56" font-size="22" font-weight="700">상온에서 도는 3단계</text>
      <line x1="420" y1="30" x2="420" y2="570" stroke="#7f97a8" stroke-width="2" stroke-dasharray="4 8"/>
      <rect x="134" y="166" width="162" height="68" rx="34" fill="#e6c88a" stroke="#c98f4e" stroke-width="2"/>
      <g stroke="#1f1f1f" stroke-width="2">
        <line x1="80" y1="110" x2="350" y2="110"/><line x1="80" y1="290" x2="350" y2="290"/><line x1="80" y1="380" x2="350" y2="380"/>
        <line x1="80" y1="200" x2="170" y2="200"/><line x1="280" y1="200" x2="350" y2="200"/>
        <line x1="80" y1="110" x2="80" y2="380"/><line x1="170" y1="110" x2="170" y2="380"/><line x1="350" y1="110" x2="350" y2="380"/>
        <line x1="260" y1="110" x2="260" y2="180"/><line x1="260" y1="220" x2="260" y2="380"/>
      </g>
      <g stroke="#1f1f1f" stroke-width="2" stroke-dasharray="5 5"><line x1="190" y1="200" x2="240" y2="200"/></g>
      <g fill="#fffdf6" stroke="#1f1f1f" stroke-width="2">
        <circle cx="80" cy="110" r="20"/><circle cx="170" cy="110" r="20"/><circle cx="260" cy="110" r="20"/><circle cx="350" cy="110" r="20"/>
        <circle cx="80" cy="200" r="20"/><circle cx="350" cy="200" r="20"/>
        <circle cx="80" cy="290" r="20"/><circle cx="170" cy="290" r="20"/><circle cx="260" cy="290" r="20"/><circle cx="350" cy="290" r="20"/>
        <circle cx="80" cy="380" r="20"/><circle cx="170" cy="380" r="20"/><circle cx="260" cy="380" r="20"/><circle cx="350" cy="380" r="20"/>
      </g>
      <circle cx="170" cy="200" r="20" fill="#d5e1e8" stroke="#1f1f1f" stroke-width="2.5"/>
      <circle cx="260" cy="200" r="20" fill="#fbf7ee" stroke="#1f1f1f" stroke-width="2" stroke-dasharray="5 4"/>
      <g font-size="17" text-anchor="middle">
        <text x="80" y="116">C</text><text x="170" y="116">C</text><text x="260" y="116">C</text><text x="350" y="116">C</text>
        <text x="80" y="206">C</text><text x="350" y="206">C</text>
        <text x="80" y="296">C</text><text x="170" y="296">C</text><text x="260" y="296">C</text><text x="350" y="296">C</text>
        <text x="80" y="386">C</text><text x="170" y="386">C</text><text x="260" y="386">C</text><text x="350" y="386">C</text>
      </g>
      <g font-weight="700" text-anchor="middle"><text x="170" y="207">N</text><text x="260" y="207">V</text></g>
      <circle cx="60" cy="440" r="13" fill="#d5e1e8" stroke="#1f1f1f" stroke-width="2"/>
      <text x="60" y="446" font-size="16" font-weight="700" text-anchor="middle">N</text>
      <text x="86" y="446" font-size="18">탄소 자리에 들어간 질소</text>
      <circle cx="60" cy="478" r="13" fill="#fbf7ee" stroke="#1f1f1f" stroke-width="2" stroke-dasharray="4 3"/>
      <text x="60" y="484" font-size="16" font-weight="700" text-anchor="middle">V</text>
      <text x="86" y="484" font-size="18">바로 옆 빈자리</text>
      <text x="40" y="530" font-size="18">바닥 상태 스핀 1</text>
      <text x="40" y="556" font-size="18">ms=0 ↔ ms=±1 간격 약 2.87 GHz</text>
      <g fill="#fffdf6" stroke="#1f1f1f" stroke-width="2"><rect x="440" y="80" width="490" height="120" rx="10"/><rect x="440" y="215" width="490" height="120" rx="10"/><rect x="440" y="350" width="490" height="230" rx="10"/></g>
      <g fill="#1f1f1f"><circle cx="472" cy="110" r="16"/><circle cx="472" cy="245" r="16"/><circle cx="472" cy="380" r="16"/></g>
      <g fill="#fffdf6" font-size="18" font-weight="700" text-anchor="middle"><text x="472" y="116">1</text><text x="472" y="251">2</text><text x="472" y="386">3</text></g>
      <line x1="462" y1="160" x2="528" y2="160" stroke="#15803d" stroke-width="5" marker-end="url(#td-c-green)"/>
      <path d="M460 292 q9.5 -18 19 0 t19 0 t19 0 t19 0" fill="none" stroke="#b45309" stroke-width="4"/>
      <line x1="530" y1="432" x2="466" y2="432" stroke="#c2410c" stroke-width="5" marker-end="url(#td-c-red)"/>
      <text x="556" y="118" font-weight="700"><tspan fill="#15803d">532 nm</tspan> 광펌핑 → ms=0 초기화</text>
      <text x="556" y="150" font-size="17">2.87 GHz는 약 0.14 K라 상온에선 열로 섞인다.</text>
      <text x="556" y="178" font-size="17">냉각 대신 빛으로 ms=0에 모은다.</text>
      <text x="556" y="253" font-weight="700"><tspan fill="#b45309">2.87 GHz</tspan> 마이크로파로 회전</text>
      <text x="556" y="290" font-size="17">ms=0 ↔ ms=±1 사이를 정해진 각도만큼 돌린다.</text>
      <text x="556" y="388" font-weight="700">붉은 형광 <tspan fill="#c2410c">637~800 nm</tspan>로 읽기</text>
      <text x="556" y="418" font-size="17">ms=±1이 덜 빛나 2.87 GHz에 딥이 생긴다.</text>
      <path d="M570 445 V545 H910" fill="none" stroke="#1f1f1f" stroke-width="2"/>
      <path d="M575 465 H690 C715 465 725 522 740 522 C755 522 765 465 790 465 H905" fill="none" stroke="#c2410c" stroke-width="3"/>
      <text x="560" y="472" font-size="17" text-anchor="end">형광</text>
      <text x="584" y="456" font-size="17">ms=0 밝음</text>
      <text x="774" y="524" font-size="17">ms=±1 어두움</text>
      <text x="740" y="570" font-size="17" text-anchor="middle">2.87 GHz</text>
      <text x="908" y="570" font-size="17" text-anchor="end">주파수</text>
    </svg>
  </div>
  <figcaption>NV 센터 구조와 상온 동작 3단계. 532 nm로 초기화하고, 2.87 GHz로 돌리고, 637~800 nm 형광으로 읽습니다.</figcaption>
</figure>

| 단계 | 구성 | 예상 비용 | 근거 |
| --- | --- | --- | --- |
| 교육용 CW-ODMR | LED, 미세 다이아몬드 분말, 포토다이오드 | 200~500달러 | 기획 추정 (견적 미확보). 공개 논문 2건은 하드웨어 100유로 미만, 250유로 미만으로 보고 |
| 펄스 ODMR·Rabi | 532 nm 다이오드 레이저, CVD 다이아몬드 판, 2.87 GHz 신호원과 증폭기, Red Pitaya 같은 FPGA 계측기, 광학계 | 3,700~8,000달러 | 기획 추정. 공개가가 확인된 품번만 더하면 약 2,311~3,209달러이고, 대물렌즈·AOM·RF 스위치·마운트는 견적 미확보 |
| 단일 NV 공초점 확장 | 피에조 나노 포지셔너, 단일 광자 APD, 고속 펄스 시퀀서 | 15,000~40,000달러 이상 | 기획 추정 (견적 미확보). 완성형 교육 장치는 68,000~100,000달러(제3자 추정, arXiv 논문) |

### NV 첫 장바구니: 개인이 결제할 수 있는 품번

NV 쪽 부품은 대부분 개인 카드로 결제할 수 있는 웹스토어에 공개가가 붙어 있습니다. CW-ODMR부터 기초 펄스 실험까지 쓸 품번의 공개가를 모두 더해도 예산의 6분의 1을 넘지 않습니다.

| 역할 | 품번·구매처 | 공개가(달러) | 메모 |
| --- | --- | --- | --- |
| 다이아몬드 시료 | Adámas Nanotechnologies [단일 미세 다이아몬드 센서](https://www.adamasnano.com/single-particle-sensors)(약 800 µm, 폴리머 봉지) 또는 [광학 등급 단결정 CVD 판](https://www.adamasnano.com/diamond-plates)(예: 3×3×0.25 mm) | 200 / 600~1,000 이상 | 웹스토어 소량 직주문. 센서에는 개별 ODMR 스펙트럼이 붙습니다. 특수 규격 판은 견적 |
| 532 nm 여기 레이저 | [Thorlabs CPS532](https://www.thorlabs.com/item/CPS532)(콜리메이트 DPSS 모듈, 4.5 mW) | 약 202.10 | 5 mW 미만 |
| 빛 가르기 | [Thorlabs DMLP567](https://www.thorlabs.com/item/DMLP567)(1인치 567 nm 장파장 통과 다이크로익 거울) | 약 214.81 | 녹색은 반사, 붉은 형광은 통과 |
| 펌프광 차단 | [Thorlabs FELH0600](https://www.thorlabs.com/item/FELH0600) 또는 [FELH0650](https://www.thorlabs.com/item/FELH0650)(25 mm 장파장 통과 필터) | 약 165~170 | EU 목록가 153.86유로 |
| 눈 보호 | [Thorlabs LG3](https://www.thorlabs.com/item/LG3)(532 nm 레이저 보안경) | 약 185~233 | EU 목록가 173.25유로, 미국 유통사 약 233달러 |
| 형광 검출 | [Thorlabs PDA100A2](https://www.thorlabs.com/item/PDA100A2)(증폭형 실리콘 포토다이오드) | 약 439.90 | EU 목록가 399.87유로 |
| 2.87 GHz 신호원 | [Analog Devices EVAL-ADF4351EB1Z](https://www.digikey.kr/ko/products/detail/analog-devices-inc/EVAL-ADF4351EB1Z/3542782) 평가 보드(Digi-Key) | 293.65 | 칩만 사서 PCB를 직접 그리면 [ADF4351BCPZ](https://www.digikey.com/en/products/detail/analog-devices-inc/ADF4351BCPZ/3340515) 1개 약 18.80달러 |
| RF 증폭기 | [Mini-Circuits ZRL-3500+](https://www.minicircuits.com/WebStore/dashboard.html?model=ZRL-3500%2B)(700 MHz~3.5 GHz) | 139.95~185.88 | Digi-Key 또는 Mini-Circuits 직판 |
| 계측·펄스 | [Red Pitaya STEMlab 125-14 스타터 키트](https://www.digikey.com/en/products/detail/red-pitaya-d-d/IZD0007/6579245)(Digi-Key) | 470.11 | FPGA로 펄스 타이밍까지 처리 |
| **합계** | | **약 2,311~3,209** | 대물렌즈, 마운트, 케이블, 안테나 PCB, 배송비, 관부가세 제외 |

환율 상단인 1,500원으로 계산해도 약 350만~480만 원입니다. 3,000만 원 중 2,500만 원 넘게 남으므로 레이저 출력, AOM, 더 좋은 다이아몬드, 통관 비용을 올릴 여유가 큽니다.

품목마다 위아래 선택지가 있습니다. 다이아몬드는 Adámas의 [저질소 형광 미세 다이아몬드 분말](https://www.adamasnano.com/low-nitrogen-microdiamond)(100~200 µm, 10 mg)이 333달러이고, [Element Six DNV-B1](https://www.e6.com/about/news/dnv-b1-launch)(NV 농도 약 300 ppb CVD 판)은 공개가가 없어 제조사나 유통사에 견적을 받아야 합니다. 신호원을 넓은 대역으로 올리면 [Windfreak SynthHD Mini](https://windfreaktech.com/product/synthhd-mini/)(10 MHz~15 GHz)가 2021년 예비 데이터시트 기준 1,249달러인데, 현재 가격은 확인하지 못했습니다. 증폭기는 소형 [ZX60 계열](https://www.minicircuits.com/WebStore/dashboard.html?model=ZX60-33LN%2B)이 30~75달러 이상, 고출력 [ZHL-42W+](https://www.minicircuits.com/WebStore/dashboard.html?model=ZHL-42W%2B)가 400~600달러 이상입니다.

마이크로파를 다이아몬드에 넣는 안테나는 사지 않고 만듭니다. 구리선을 작은 고리로 감아 시료 옆에 두는 방법이 가장 쌉니다. 조금 더 정돈하려면 KiCad로 50 Ω 코플래너 도파관(CPW) PCB를 그려 JLCPCB나 국내 PCB 업체에 맡기고, SMA 커넥터를 다이아몬드 바로 옆에 납땜합니다.

### 책상 위 조립 순서

<figure class="tech-diagram">
  <div class="tech-diagram__scroll" tabindex="0">
    <svg viewBox="0 0 960 650" role="img" aria-label="NV 책상 위 배치도. 광학 경로는 CPS532 532 nm 4.5 mW 레이저에서 DMLP567 567 nm 거울에 반사되어 대물렌즈를 지나 Adámas 다이아몬드에 닿습니다. 637~800 nm 붉은 형광은 DMLP567을 통과해 FELH0600 또는 FELH0650 필터를 지나 PDA100A2 포토다이오드로 갑니다. 마이크로파 경로는 EVAL-ADF4351EB1Z 2.87 GHz 신호원에서 ZRL-3500+ 증폭기와 SMA 동축 케이블을 거쳐 다이아몬드 옆 구리 고리나 50 Ω CPW 안테나로 갑니다. Red Pitaya STEMlab 125-14가 PDA100A2 전압을 샘플링하고 2.80~2.94 GHz 주파수 스윕을 제어합니다. LG3 보안경을 먼저 착용합니다." fill="#1f1f1f" font-size="20">
      <defs>
        <marker id="td-d-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#15803d"/></marker>
        <marker id="td-d-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#c2410c"/></marker>
        <marker id="td-d-rf" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#b45309"/></marker>
        <marker id="td-d-daq" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#7f97a8"/></marker>
      </defs>
      <rect width="960" height="650" fill="#fbf7ee"/>
      <rect x="30" y="30" width="240" height="48" rx="24" fill="#e6c88a" stroke="#1f1f1f" stroke-width="2"/>
      <text x="150" y="61" text-anchor="middle" font-weight="700">LG3 보안경 먼저 착용</text>
      <g font-size="17">
        <line x1="660" y1="50" x2="700" y2="50" stroke="#15803d" stroke-width="5"/><text x="712" y="56">532 nm 펌프</text>
        <line x1="660" y1="80" x2="700" y2="80" stroke="#c2410c" stroke-width="5"/><text x="712" y="86">637~800 nm 형광</text>
        <line x1="660" y1="110" x2="700" y2="110" stroke="#b45309" stroke-width="5"/><text x="712" y="116">2.87 GHz 마이크로파</text>
        <line x1="660" y1="140" x2="700" y2="140" stroke="#7f97a8" stroke-width="3" stroke-dasharray="6 5"/><text x="712" y="146">측정·제어 신호</text>
      </g>
      <path d="M230 280 H414 V408" fill="none" stroke="#15803d" stroke-width="5" marker-end="url(#td-d-green)"/>
      <path d="M428 412 V160" fill="none" stroke="#c2410c" stroke-width="5" marker-end="url(#td-d-red)"/>
      <path d="M470 560 H490 V462" fill="none" stroke="#b45309" stroke-width="4" marker-end="url(#td-d-rf)"/>
      <line x1="270" y1="560" x2="314" y2="560" stroke="#b45309" stroke-width="4" marker-end="url(#td-d-rf)"/>
      <g fill="none" stroke="#7f97a8" stroke-width="3" stroke-dasharray="6 5"><path d="M510 125 H640 V340 H672" marker-end="url(#td-d-daq)"/><path d="M800 380 V620 H150 V598" marker-end="url(#td-d-daq)"/></g>
      <g stroke="#1f1f1f" stroke-width="2">
        <rect x="330" y="95" width="180" height="60" rx="8" fill="#fffdf6"/>
        <rect x="384" y="198" width="72" height="14" fill="#e6c88a"/>
        <rect x="380" y="274" width="80" height="12" fill="#d5e1e8" transform="rotate(45 420 280)"/>
        <path d="M378 345 H462 L450 390 H390 Z" fill="#d5e1e8"/>
        <path d="M420 415 L448 440 L420 465 L392 440 Z" fill="#fffdf6"/>
        <rect x="40" y="250" width="190" height="60" rx="8" fill="#fffdf6"/>
        <rect x="30" y="530" width="240" height="60" rx="8" fill="#fffdf6"/>
        <rect x="320" y="530" width="150" height="60" rx="8" fill="#fffdf6"/>
        <rect x="680" y="300" width="240" height="80" rx="8" fill="#d8dfc0"/>
      </g>
      <circle cx="490" cy="440" r="18" fill="none" stroke="#c98f4e" stroke-width="5"/>
      <text x="420" y="122" text-anchor="middle" font-weight="700">PDA100A2</text>
      <text x="420" y="145" text-anchor="middle" font-size="17">포토다이오드</text>
      <text x="474" y="203" font-size="18" font-weight="700">FELH0600/0650</text>
      <text x="474" y="225" font-size="17">532 nm 차단 필터</text>
      <text x="474" y="285" font-size="18" font-weight="700">DMLP567</text>
      <text x="474" y="307" font-size="17">567 nm 거울</text>
      <text x="474" y="374" font-size="18">대물렌즈</text>
      <text x="376" y="436" text-anchor="end" font-size="18" font-weight="700">Adámas</text>
      <text x="376" y="458" text-anchor="end" font-size="17">다이아몬드</text>
      <text x="522" y="434" font-size="18" font-weight="700">구리 고리</text>
      <text x="522" y="456" font-size="17">50 Ω CPW 안테나</text>
      <text x="135" y="276" text-anchor="middle" font-weight="700">CPS532</text>
      <text x="135" y="299" text-anchor="middle" font-size="17">532 nm · 4.5 mW</text>
      <text x="150" y="556" text-anchor="middle" font-size="18" font-weight="700">EVAL-ADF4351EB1Z</text>
      <text x="150" y="579" text-anchor="middle" font-size="17">2.87 GHz 신호원</text>
      <text x="395" y="556" text-anchor="middle" font-size="18" font-weight="700">ZRL-3500+</text>
      <text x="395" y="579" text-anchor="middle" font-size="17">RF 증폭기</text>
      <text x="502" y="515" font-size="17">SMA 동축</text>
      <text x="800" y="333" text-anchor="middle" font-weight="700">Red Pitaya</text>
      <text x="800" y="358" text-anchor="middle" font-size="17">STEMlab 125-14</text>
      <text x="652" y="240" font-size="17">전압 샘플링</text>
      <text x="600" y="608" text-anchor="middle" font-size="17">주파수 스윕 2.80~2.94 GHz</text>
    </svg>
  </div>
  <figcaption>책상 위 배치. 532 nm 광학 경로, 2.87 GHz 마이크로파 경로, Red Pitaya 측정·제어선.</figcaption>
</figure>

1. **광학 받침부터 세웁니다.** LG3 보안경을 먼저 씁니다. 광학 브레드보드나 3D 프린팅한 케이지 마운트에 CPS532, DMLP567, 대물렌즈, 다이아몬드를 올리고 녹색 빔이 다이아몬드에 맺히도록 정렬합니다.
2. **형광 경로를 잇습니다.** 다이아몬드에서 나온 붉은 형광(637~800 nm)은 같은 다이크로익 거울을 통과해 돌아 나옵니다. 그 뒤에 FELH0600이나 FELH0650을 두어 남은 532 nm 펌프광을 막고, PDA100A2에 모읍니다.
3. **마이크로파 경로를 잇습니다.** 신호원(EVAL-ADF4351EB1Z 또는 SynthHD Mini)에서 ZRL-3500+를 거쳐 SMA 동축 케이블로 구리 고리나 CPW PCB까지 연결합니다.
4. **딥을 찾고 펄스로 넘어갑니다.** 2.80~2.94 GHz를 훑으면서 Red Pitaya로 포토다이오드 전압을 샘플링해 2.87 GHz 부근 형광 딥을 찾습니다(CW-ODMR). 딥이 보이면 RF 스위치를 넣고 FPGA로 펄스 타이밍을 짜서 Rabi 진동에 도전합니다.

### SPDC 광자쌍: 검출기 두 대가 예산을 먼저 먹습니다

SPDC(자발적 매개 하향 변환)는 405 nm 펌프 광자 하나가 BBO 같은 비선형 결정 안에서 810 nm 광자 둘로 갈라지는 현상입니다. 편광이 얽힌 광자쌍을 만들고 동시 계수를 세면 벨 부등식 위반까지 확인할 수 있습니다. 문제는 광자 하나하나를 세는 단일 광자 검출기(SPAD) 값입니다.

<figure class="tech-diagram">
  <div class="tech-diagram__scroll" tabindex="0">
    <svg viewBox="0 0 960 470" role="img" aria-label="SPDC 광학 경로. 405 nm 펌프 레이저가 BBO 결정에 들어가 810 nm 편광 얽힘 광자쌍으로 갈라집니다. 두 광자는 각각 파장판, PBS, 필터를 지나 SPCM-AQRH 검출기 1번과 2번에 닿고, 동시 계수 FPGA·TDC가 두 검출 신호를 묶습니다. 검출기 2대가 필수이고 가격은 6,220~22,167.50달러이며 개인 KC 1대 면제 밖입니다." fill="#1f1f1f" font-size="20">
      <defs>
        <marker id="td-e-violet" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#6d28d9"/></marker>
        <marker id="td-e-ir" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#b91c1c"/></marker>
        <marker id="td-e-daq" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#7f97a8"/></marker>
      </defs>
      <rect width="960" height="470" fill="#fbf7ee"/>
      <line x1="190" y1="210" x2="241" y2="210" stroke="#6d28d9" stroke-width="5" marker-end="url(#td-e-violet)"/>
      <path d="M285 204 L350 110 H641" fill="none" stroke="#b91c1c" stroke-width="3.5" marker-end="url(#td-e-ir)"/>
      <path d="M285 216 L350 330 H641" fill="none" stroke="#b91c1c" stroke-width="3.5" marker-end="url(#td-e-ir)"/>
      <g fill="none" stroke="#7f97a8" stroke-width="3" stroke-dasharray="6 5"><path d="M800 110 H882 V176" marker-end="url(#td-e-daq)"/><path d="M800 330 H882 V244" marker-end="url(#td-e-daq)"/></g>
      <g stroke="#1f1f1f" stroke-width="2">
        <rect x="30" y="180" width="160" height="60" rx="8" fill="#fffdf6"/>
        <rect x="245" y="190" width="40" height="40" fill="#e6c88a"/>
        <rect x="414" y="90" width="12" height="40" fill="#d5e1e8"/><rect x="490" y="90" width="40" height="40" fill="#d5e1e8"/><line x1="490" y1="130" x2="530" y2="90"/><rect x="584" y="90" width="12" height="40" fill="#e6c88a"/>
        <rect x="414" y="310" width="12" height="40" fill="#d5e1e8"/><rect x="490" y="310" width="40" height="40" fill="#d5e1e8"/><line x1="490" y1="350" x2="530" y2="310"/><rect x="584" y="310" width="12" height="40" fill="#e6c88a"/>
        <rect x="645" y="80" width="155" height="60" rx="8" fill="#fffdf6"/>
        <rect x="645" y="300" width="155" height="60" rx="8" fill="#fffdf6"/>
        <rect x="822" y="180" width="120" height="60" rx="8" fill="#d8dfc0"/>
      </g>
      <text x="110" y="206" text-anchor="middle" font-weight="700" fill="#6d28d9">405 nm</text>
      <text x="110" y="229" text-anchor="middle" font-size="17">펌프 레이저</text>
      <text x="265" y="258" text-anchor="middle" font-size="17">BBO 결정</text>
      <g font-size="17" text-anchor="middle"><text x="420" y="76">파장판</text><text x="510" y="76">PBS</text><text x="590" y="76">필터</text><text x="420" y="374">파장판</text><text x="510" y="374">PBS</text><text x="590" y="374">필터</text></g>
      <text x="490" y="214" text-anchor="middle" font-weight="700"><tspan fill="#b91c1c">810 nm</tspan> 얽힌 광자쌍</text>
      <text x="490" y="240" text-anchor="middle" font-size="17">편광이 얽힌 두 광자가 동시에 출발</text>
      <text x="722" y="106" text-anchor="middle" font-size="18" font-weight="700">SPCM-AQRH #1</text>
      <text x="722" y="129" text-anchor="middle" font-size="17">단일 광자 검출기</text>
      <text x="722" y="326" text-anchor="middle" font-size="18" font-weight="700">SPCM-AQRH #2</text>
      <text x="722" y="349" text-anchor="middle" font-size="17">단일 광자 검출기</text>
      <text x="882" y="206" text-anchor="middle" font-size="18" font-weight="700">동시 계수</text>
      <text x="882" y="229" text-anchor="middle" font-size="17">FPGA·TDC</text>
      <rect x="30" y="400" width="900" height="50" rx="10" fill="#e6c88a" stroke="#1f1f1f" stroke-width="2"/>
      <text x="480" y="432" text-anchor="middle" font-weight="700">검출기 2대 필수 · $6,220~$22,167.50 · 개인 KC 1대 면제 밖</text>
    </svg>
  </div>
  <figcaption>SPDC 광학 경로. 405 nm 펌프가 BBO 결정에서 810 nm 광자쌍으로 갈라져 검출기 두 대로 갑니다.</figcaption>
</figure>

| 품목 | 예상 비용 | 근거 |
| --- | --- | --- |
| 405 nm 펌프 레이저 | 500~1,500달러 | 기획 추정 (견적 미확보) |
| BBO 결정 | 600~1,200달러 | 기획 추정 (견적 미확보) |
| 파장판, 편광 빔 분할기 등 광학계 | 1,500~3,000달러 | 기획 추정 (견적 미확보) |
| [Excelitas SPCM-AQRH 계열](https://www.digikey.com/en/products/filter/optical-sensors/photonics-counters-detectors-spcm-single-photon-counting-module/1011) 2대 | 6,220~22,167.50달러 | 공개가 (Digi-Key 목록). 1대 3,110~11,083.75달러 |
| 동시 계수용 FPGA·TDC | 1,500~4,000달러 | 기획 추정 (견적 미확보) |
| **부품 합계** | **약 10,320~31,868달러** | 위 행의 합 |

검출기만 따로 보면 Digi-Key의 섬유 결합형 [SPCM-AQRH-43-FC](https://www.digikey.com/en/products/detail/excelitas-technologies/SPCM-AQRH-43-FC/10129398) 두 대가 11,632.50달러로 예산의 약 53~58%입니다. 암계수가 낮은 [SPCM-AQRH-16](https://www.digikey.kr/ko/products/detail/excelitas-technologies/SPCM-AQRH-16/6235283) 두 대(22,167.50달러)를 고르면 검출기만으로 예산을 넘습니다.

검출기는 Digi-Key에서 개인도 주문할 수 있습니다. 다만 한국으로 들여올 때 전파법 적합성평가 대상으로 분류되면 개인 사용 면제는 모델별 1대에 한정되므로, 같은 모듈 두 대를 한꺼번에 직구하면 면제를 받을 수 없습니다. 장비가 도착한 뒤에도 BBO 결정과 광학계를 광학 브레드보드 위에서 1도 미만의 각도 정밀도로 맞춰야 동시 계수가 나옵니다.

완성형 교육 키트는 더 비쌉니다. [Thorlabs EDU-QOP1](https://www.thorlabs.com/item/EDU-QOP1)(양자 광학 교육 키트)은 2024년 AALPA 페이지에 33,757.26달러, 한 유통사 목록에 41,205달러로 올라 있어 예산의 약 1.5~2.1배입니다. 광학 브레드보드는 별도입니다. [qutools quED](https://qutools.com/qued/)는 2024년 노스다코타대학교 페이지가 기본 구성 약 70,000달러, 추가 모듈 포함 약 100,000달러로 적었습니다. 같은 페이지는 부품을 사서 직접 꾸미면 25,000~30,000달러 정도라고 추정했습니다.

SPDC로는 얽힘을 직접 볼 수 있습니다. 하지만 광자는 날아가 버리므로 큐비트를 붙잡아 두고 여러 번 조작하는 연재 흐름에는 맞지 않습니다. 광자 사이 2큐비트 게이트도 측정에 의존하는 확률적 방식이 됩니다.

### 탁상형 NMR: 살 수는 있지만 만들 거리가 적습니다

NMR 양자 컴퓨터는 분자 안 핵스핀을 큐비트로 쓰고 라디오파 펄스로 조작합니다. 상용 제품이 있다는 점이 다른 두 후보와 다릅니다. SpinQ Gemini Mini는 2큐비트 NMR 장치로, 2022년 12월 출시 당시 일본 판매처 가격이 1,188,000엔이었습니다. 당시 환율로 PC Gamer는 약 8,700달러, Notebookcheck는 약 8,100달러로 환산했습니다. 예산의 약 37~44%이고, 현재 가격은 확인하지 못했습니다. 국내에는 [덕유항공(DYAIR)](https://www.dyairkorea.com/product/detail.html?product_no=735)이 공식 판매처로 있어 해외 직구 없이 문의할 수 있습니다.

- **직접 제작 시 자석 균일도.** 수소 핵의 라모어 주파수는 1 T에서 약 42.58 MHz이므로 1 ppm 불균일은 약 42.6 Hz 퍼짐이 됩니다. 큐비트 사이 J 결합은 보통 수 Hz~수백 Hz 범위라서, 이를 갈라 보려면 시료 부피 안에서 ppm보다 훨씬 좋은 균일도가 필요합니다. 영구자석 Halbach 배열은 자기장 세기는 쉽게 얻지만, 이 균일도는 심(shim) 코일과 정밀 조립으로 따로 맞춰야 합니다.
- **직접 제작 시 시료.** 2큐비트 액체 NMR 실험에 흔히 쓰는 시료는 클로로포름(CHCl₃)입니다. 클로로포름은 「화학물질관리법」상 유독물질이라, 시약 판매처는 사업자나 연구기관 등록과 본인 확인을 요구합니다. 개인 명의로는 하드웨어보다 시료에서 먼저 막힙니다. SpinQ 같은 완제품은 밀봉된 시료를 장치와 함께 공급하므로 사용자가 시약을 따로 사지 않습니다.
- **확장 한계.** 상온 NMR은 분자 집단 전체의 평균 신호를 봅니다. 1 T, 300 K에서 수소 핵의 열평형 분극을 계산하면 약 3.4×10⁻⁶입니다. 순수 상태 대신 유사 순수 상태(pseudo-pure state)를 만들어 쓰는데, 큐비트 수가 늘수록 쓸 수 있는 신호가 지수적으로 줄어든다는 분석이 1997년 Warren의 논문 이후 반복해서 나왔습니다. Braunstein 등(1999)은 당시 NMR 실험의 상태가 얽힘 없이도 설명될 수 있음을 보였습니다.

NMR은 "2큐비트 장치를 3,000만 원 안에서 산다"는 기준선으로 남깁니다. 장치를 산 뒤에는 자석도 펄스 회로도 직접 건드릴 여지가 적습니다.

### 후보 비교

| 항목 | 다이아몬드 NV | SPDC 광자쌍 | 탁상형 NMR |
| --- | --- | --- | --- |
| 큐비트 | NV 전자 스핀(필요하면 핵스핀 추가) | 광자 편광 | 분자 핵스핀 집단 |
| 첫 양자 현상까지 비용 | 200~500달러(기획 추정) | 약 10,320달러 이상(합계) | 약 8,100~8,700달러(2022년 출시가 환산) |
| 예산을 넘는 지점 | 단일 NV 공초점 단계 | SPAD 2대를 고성능으로 고를 때 | 상용 장치는 예산 안. 직접 제작은 자석 균일도 |
| 한국 개인 구매 | 대부분 웹스토어 직구, 관부가세 별도 | 검출기 2대는 전파법 1대 면제 밖 | 덕유항공 경유. 직접 제작은 시료 규제 |
| 큐비트를 붙잡아 반복 조작 | 가능 | 어려움(광자가 날아감) | 가능 |
| 직접 만들 거리 | 광학, 마이크로파, 타이밍, 계측 | 광학 정렬, 동시 계수 | 구매 시 적음, 직접 제작 시 자석 |

## 한국에서 개인 명의로 들여올 때

<figure class="comic-panel">
  <div class="comic-panel__art">
    <img src="/assets/images/posts/quantum-computer-30m-krw-ep1/ep1-p5-korea-import.jpg" alt="개구리 엔지니어가 테이프로 봉한 $200 택배 상자를 열기 전에 호박색 LG3 레이저 보안경부터 들어 살펴본다. 책상에는 KC 통관 카드도 세워져 있다." width="1200" height="896" loading="lazy" decoding="async" />
    <svg class="comic-panel__lettering" viewBox="0 0 1200 896" aria-hidden="true" focusable="false"><rect x="36" y="52" width="396" height="96" rx="24" fill="#ffffff" stroke="#1f2937" stroke-width="2"/><path d="M366 145 L420 190 L394 145" fill="#ffffff" stroke="#1f2937" stroke-width="2" stroke-linejoin="round"/><text x="58" y="92" font-size="24" fill="#1f2937">관세와 전파법 1대 면제,</text><text x="58" y="126" font-size="24" fill="#1f2937">보안경부터 먼저 챙기자.</text></svg>
  </div>
  <figcaption>개구리: "관세와 전파법 1대 면제, 보안경부터 먼저 챙기자."</figcaption>
</figure>

### 관부가세: 표시가에 10~20%를 더해 둡니다

미국에서 목록통관으로 들어오는 물품은 200달러 이하, 그 밖의 나라에서 오는 물품은 150달러 이하일 때 관세와 부가세가 면제됩니다. 한도를 1달러만 넘어도 물품가, 국제 배송비, 보험료를 모두 합친 금액에 관세와 부가세 10%가 붙습니다. 관세율은 품목 분류와 원산지에 따라 다르지만 부가세는 피할 수 없습니다. NV 장바구니에서 200달러 아래인 품목은 FELH 필터와 ZRL-3500+, 일부 다이아몬드 정도라서 실제 지출은 표시가보다 최소 10~20% 높게 잡습니다.

Thorlabs는 한국 지사와 국내 대리점을 통해서도 살 수 있습니다. 통관과 서류를 판매처가 처리해 주는 대신 국내 도착가가 올라갑니다. 미국 본사에 직접 주문하면 표시가는 낮지만 관부가세 납부와 통관 중 생기는 용도 문의를 직접 처리해야 합니다.

### 전파법: 모델별 1대, 1년 동안 되팔지 않습니다

RF 신호원, 증폭기, Red Pitaya 같은 전자 계측기는 전파법 적합성평가(KC) 대상이 될 수 있습니다. 「전파법」 제58조의3과 시행령은 판매 목적이 아닌 개인 사용 목적으로 들여오는 기자재를 모델별 1대에 한해 적합성평가에서 면제합니다. 주문자, 결제 카드, 개인통관고유부호가 모두 본인 명의로 일치해야 합니다. 면제받은 기기는 통관 후 1년 안에 팔거나 넘길 수 없습니다. 같은 모듈을 두 대 한꺼번에 들여오면 면제가 적용되지 않으므로, SPDC 검출기처럼 짝으로 필요한 장비는 직구 단계에서 걸립니다.

### 레이저: 보안경이 레이저보다 먼저 옵니다

532 nm 녹색 레이저는 출력이 5 mW를 넘으면 Class 3B로 분류됩니다. 직접 빔과 거울에서 튄 반사광이 망막을 다칠 수 있어, 출력이 올라갈수록 532 nm 대응 보안경(LG3 등)을 먼저 확보해야 합니다. CPS532를 첫 레이저로 고른 이유도 4.5 mW로 이 선 아래에 있기 때문입니다. 고출력 모듈은 통관 때 용도 소명을 요구받아 지연될 수 있습니다.

## NV 센터를 고른 이유와 연재 순서

<figure class="comic-panel">
  <div class="comic-panel__art">
    <img src="/assets/images/posts/quantum-computer-30m-krw-ep1/ep1-p4-nv-choice.jpg" alt="개구리 엔지니어가 투명 아크릴 케이스 속 작은 다이아몬드 판을 들어 살펴본다. 책상에는 펼친 공책과 NV 카드, 2.87 GHz 카드를 세운 RF 보드, 금속 렌즈 마운트가 놓여 있다." width="1200" height="896" loading="lazy" decoding="async" />
    <svg class="comic-panel__lettering" viewBox="0 0 1200 896" aria-hidden="true" focusable="false"><rect x="36" y="52" width="396" height="96" rx="24" fill="#ffffff" stroke="#1f2937" stroke-width="2"/><path d="M366 145 L420 190 L394 145" fill="#ffffff" stroke="#1f2937" stroke-width="2" stroke-linejoin="round"/><text x="58" y="92" font-size="24" fill="#1f2937">다음 편엔 장바구니 빈칸부터</text><text x="58" y="126" font-size="24" fill="#1f2937">하나씩 채워 보자.</text></svg>
  </div>
  <figcaption>개구리: "다음 편엔 장바구니 빈칸부터 하나씩 채워 보자."</figcaption>
</figure>

1. **예산을 단계별로 씁니다.** 수백 달러로 CW-ODMR을 먼저 보고, 다음 단계로 넘어갈지를 결과를 보고 정할 수 있습니다. SPDC는 검출기 두 대를 사기 전에는 동시 계수 실험 자체가 시작되지 않습니다.
2. **초기화·조작·판독을 모두 직접 만듭니다.** 빛으로 초기화하고, 마이크로파로 돌리고, 형광으로 읽습니다. 각 단계가 레이저, RF, FPGA 타이밍이라는 별개의 엔지니어링 문제라서 BOM 결정마다 트레이드오프가 분명하게 드러납니다.
3. **실패 지점이 예산 안쪽에 있습니다.** 3,000만 원 중 펄스 단계에 쓰고 남는 돈은 단일 NV 확장 비용의 아래쪽 범위와 겹칩니다. 2큐비트 벽에 닿을 수 있는지가 예산으로 판가름 납니다.

| 편 | 내용 | 통과 기준 |
| --- | --- | --- |
| 1 | 후보 탈락과 BOM 비교 | 주 구조 결정 |
| 2 | CVD 다이아몬드, 532 nm 레이저, 2.87 GHz 마이크로파 구매 목록 | 기획 추정 행을 견적으로 교체 |
| 3 | CW-ODMR 구성과 첫 딥 관측 | 2.87 GHz 부근 형광 딥 |
| 4 | FPGA 펄스 시퀀서와 Rabi 진동 | 펄스 길이에 따른 형광 진동 |
| 5 | Ramsey·Hahn echo로 결맞음 시간 측정 | T2*, T2 값 |
| 6 | 단일 NV와 2큐비트 벽 정산 | 어디까지 갔고 어디서 막혔는지 |

2편은 아직 공개가를 못 붙인 품목부터 시작합니다. 대물렌즈와 마운트를 무엇으로 할지, NV 농도가 다른 CVD 다이아몬드 판 중 무엇을 고를지, 532 nm 레이저를 직접 변조할지 AOM으로 끊을지, 구리 고리와 CPW PCB 중 어느 안테나로 2.87 GHz를 넣을지를 견적과 실제 통관 비용과 함께 정합니다.

## 참고 자료

- [UCF 단독 조달 문서(Bluefors LD250)](https://procurement.ucf.edu/wp-content/uploads/sites/3/2024/10/2500-SS.pdf)
- [Bluefors LD250 제품 페이지](https://bluefors.com/products/dilution-refrigerator-measurement-systems/ld-dilution-refrigerator-measurement-system/)
- [An instructional lab apparatus for quantum experiments with single nitrogen-vacancy centers in diamond (arXiv 2407.15759)](https://arxiv.org/pdf/2407.15759)
- [J. Stegemann 외, "Modular low-cost 3D printed setup for experiments with NV centers in diamond"(250유로 미만), Eur. J. Phys. 44, 035402 (2023)](https://doi.org/10.1088/1361-6404/acbe7c)
- [학교용 NV 실험 장치(하드웨어 100유로 미만), MDPI](https://mdpi.com/2673-8724/5/3/18)
- [Red Pitaya STEMlab 125-14 스타터 키트, Digi-Key](https://www.digikey.com/en/products/detail/red-pitaya-d-d/IZD0007/6579245)
- [Windfreak SynthHD Mini 판매 페이지](https://windfreaktech.com/product/synthhd-mini/)
- [Windfreak SynthHD Mini 데이터시트](https://components101.com/sites/default/files/2021-05/Windfreak-SynthHD-Mini-Datasheet.pdf)
- [Element Six DNV-B1 출시 공지](https://www.e6.com/about/news/dnv-b1-launch)
- [Excelitas SPCM-AQRH 계열, Digi-Key](https://www.digikey.com/en/products/filter/optical-sensors/photonics-counters-detectors-spcm-single-photon-counting-module/1011)
- [Excelitas SPCM-AQRH-43-FC, Digi-Key](https://www.digikey.com/en/products/detail/excelitas-technologies/SPCM-AQRH-43-FC/10129398)
- [Excelitas SPCM-AQRH-16, Digi-Key](https://www.digikey.kr/ko/products/detail/excelitas-technologies/SPCM-AQRH-16/6235283)
- [Thorlabs EDU-QOP1](https://www.thorlabs.com/item/EDU-QOP1)
- [qutools quED](https://qutools.com/qued/)
- [AALPA 2024 Thorlabs Quantum Optics 페이지](https://aalpa.wildapricot.org/Imm2024Thorlabs_QuantumOptics)
- [노스다코타대학교 quED 페이지(AALPA 2024)](https://aalpa.wildapricot.org/Imm2024UND_QuantumEntanglement)
- [SpinQ 휴대용 양자 컴퓨터 출시 기사, PC Gamer](https://www.pcgamer.com/you-can-buy-a-portable-quantum-computer-for-under-dollar9k)
- [SpinQ Gemini Mini 가격 환산, Notebookcheck](https://www.notebookcheck.net/SpinQ-presents-world-s-first-portable-quantum-computers.675200.0.html)
- [Adámas 단일 미세 다이아몬드 센서](https://www.adamasnano.com/single-particle-sensors)
- [Adámas 저질소 형광 미세 다이아몬드 분말](https://www.adamasnano.com/low-nitrogen-microdiamond)
- [Adámas 단결정 CVD 다이아몬드 판](https://www.adamasnano.com/diamond-plates)
- [Thorlabs CPS532](https://www.thorlabs.com/item/CPS532)
- [Thorlabs DMLP567](https://www.thorlabs.com/item/DMLP567)
- [Thorlabs FELH0600](https://www.thorlabs.com/item/FELH0600)
- [Thorlabs FELH0650](https://www.thorlabs.com/item/FELH0650)
- [Thorlabs LG3](https://www.thorlabs.com/item/LG3)
- [Thorlabs PDA100A2](https://www.thorlabs.com/item/PDA100A2)
- [Analog Devices EVAL-ADF4351EB1Z, Digi-Key](https://www.digikey.kr/ko/products/detail/analog-devices-inc/EVAL-ADF4351EB1Z/3542782)
- [Analog Devices ADF4351BCPZ, Digi-Key](https://www.digikey.com/en/products/detail/analog-devices-inc/ADF4351BCPZ/3340515)
- [Mini-Circuits ZX60-33LN+](https://www.minicircuits.com/WebStore/dashboard.html?model=ZX60-33LN%2B)
- [Mini-Circuits ZRL-3500+](https://www.minicircuits.com/WebStore/dashboard.html?model=ZRL-3500%2B)
- [Mini-Circuits ZHL-42W+](https://www.minicircuits.com/WebStore/dashboard.html?model=ZHL-42W%2B)
- [덕유항공 SpinQ 국내 판매](https://www.dyairkorea.com/product/detail.html?product_no=735)
- [전파법, 국가법령정보센터](https://www.law.go.kr/법령/전파법)
- [전파법 시행령, 국가법령정보센터](https://www.law.go.kr/법령/전파법시행령)
- [국립전파연구원](https://www.rra.go.kr/)
- [관세청(해외 직구 면세 기준)](https://www.customs.go.kr/)
- [화학물질관리법, 국가법령정보센터](https://www.law.go.kr/법령/화학물질관리법)
- W. S. Warren, "The usefulness of NMR quantum computing", Science 277, 1688 (1997)
- S. L. Braunstein 외, "Separability of very noisy mixed states and implications for NMR quantum computing", Phys. Rev. Lett. 83, 1054 (1999)
