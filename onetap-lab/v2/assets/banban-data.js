/* 반반(BANBAN) V2 — 기본 플레이 데이터
   프론트(index.html)와 어드민(admin.html)이 같은 기본값을 공유합니다. */
(function () {
  'use strict';

  var IMG = function (file, alt, w, h) {
    return '<img src="assets/art/' + file + '" alt="' + alt + '" width="' + (w || 760) + '" height="' + (h || 580) + '" loading="lazy" decoding="async">';
  };

  var PLAYS = [
    {
      slug: 'big-number', title: '큰 수를 찾아라', sub: '1분 두뇌 게임', cat: 'game',
      desc: '화면에 흩어진 숫자 중 가장 큰 수를 찾는 10문제. 계산 없이 눈으로만 고르면 되고, 하루 1분이면 끝납니다.',
      tags: [['두뇌', 't-peach'], ['숫자', 't-butter'], ['5060 추천', 't-mint']],
      cap: '가장 큰 숫자를 찾아보세요', url: 'apps/big-number/',
      tint: '#FDF3E7', accent: '#CF6544', cta1: '#FF8A5C', cta2: '#F0526B',
      art: '<span class="art art-num" aria-hidden="true"><span class="num a">7</span><span class="num b">88</span><span class="num c">1,024</span><span class="num d">35</span><span class="num e">909</span><span class="num f">6</span><span class="pick"></span></span>',
      published: true, pinned: false, order: 1
    },
    {
      slug: 'same-picture', title: '같은 그림 찾기', sub: '기억력 5단계', cat: 'game',
      desc: '같은 그림 두 장을 차례로 눌러 짝을 맞히는 5단계 기억력 게임. 4장에서 16장까지 조금씩 어려워집니다.',
      tags: [['기억력', 't-mint'], ['가족 대결', 't-sky']],
      cap: '짝이 맞는 그림을 눌러요', url: 'apps/same-picture/',
      tint: '#EFF7F2', accent: '#2E8F6E', cta1: '#54B98F', cta2: '#1F7E60',
      art: '<span class="art art-match" aria-hidden="true"><span class="mt m1">★</span><span class="mt m2">✿</span><span class="mt m3">●</span><span class="mt m4">★</span></span>',
      published: true, pinned: false, order: 2
    },
    {
      slug: 'spot-difference', title: '틀린 그림 찾기', sub: '관찰력 5단계', cat: 'game',
      desc: '위아래 두 그림에서 다른 곳을 손끝으로 찾는 5단계 게임. 봄날 거실부터 한강 소풍, 전통시장, 바닷가 등대까지.',
      tags: [['관찰력', 't-sky'], ['5분', 't-peach']],
      cap: '다른 곳을 찾아보세요', url: 'apps/spot-difference/',
      tint: '#F1F5FB', accent: '#4A73A8', cta1: '#6C9BD4', cta2: '#3D6394',
      art: '<span class="art art-spot" aria-hidden="true"><span class="frame f1"><svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice"><rect width="200" height="120" fill="#FFF9EE"/><circle cx="152" cy="32" r="15" fill="#F7C97E"/><path d="M0 94c40-26 78-24 116 0s62 22 84 12v14H0z" fill="#C6E5CE"/><rect x="40" y="56" width="46" height="36" rx="4" fill="#F3B7A6"/><path d="M35 57l28-21 28 21z" fill="#E28E76"/><rect x="56" y="70" width="14" height="15" rx="2" fill="#FFF6E6"/><rect x="118" y="64" width="5" height="30" fill="#B08A5E"/><circle cx="121" cy="54" r="15" fill="#8FCB9E"/></svg></span><span class="frame f2"><svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice"><rect width="200" height="120" fill="#FFF9EE"/><circle cx="152" cy="32" r="15" fill="#F7C97E"/><path d="M0 94c40-26 78-24 116 0s62 22 84 12v14H0z" fill="#C6E5CE"/><rect x="40" y="56" width="46" height="36" rx="4" fill="#F3B7A6"/><path d="M35 57l28-21 28 21z" fill="#E28E76"/><rect x="49" y="70" width="12" height="15" rx="2" fill="#FFF6E6"/><rect x="67" y="70" width="12" height="15" rx="2" fill="#FFF6E6"/><rect x="118" y="64" width="5" height="30" fill="#B08A5E"/><circle cx="121" cy="54" r="15" fill="#8FCB9E"/></svg><span class="diff"></span></span></span>',
      published: true, pinned: false, order: 3
    },
    {
      slug: 'sticker-city', title: '스티커 시티', sub: '20개 도시의 밤 퍼즐', cat: 'game',
      desc: '서울·도쿄·파리·뉴욕까지 세계 20개 도시의 밤 풍경을 24~28조각 퍼즐로 완성하는 1인 플레이. 아래 조각을 같은 번호 칸으로 끌어다 놓으면 야경이 한 칸씩 채워집니다.',
      tags: [['퍼즐', 't-butter'], ['야경 아트', 't-lilac'], ['5060 추천', 't-mint']],
      cap: '조각을 끌어다 같은 번호 칸에',
      url: 'apps/sticker-city/',
      tint: '#F1EEF9', accent: '#4B3E86', cta1: '#6E5BB5', cta2: '#3B2F73',
      art: IMG('sticker-city.jpg', '남산서울타워와 강변 야경 — 스티커 시티 퍼즐 비주얼', 760, 580),
      published: true, pinned: false, order: 3.5
    },
    {
      slug: 'sticker-city-korea-1', title: '스티커 시티 · 코리아 1', sub: '한국 10개 도시의 밤 퍼즐', cat: 'game',
      desc: '서울 경복궁부터 전주 한옥마을, 경주 첨성대와 제주 성산일출봉까지. 한국 10개 도시의 야경을 26~28조각 스티커로 맞추는 영문 UI 퍼즐입니다. 조각을 같은 번호 칸으로 끌어다 놓으면 도시의 밤이 한 칸씩 채워집니다.',
      tags: [['퍼즐', 't-butter'], ['한국여행', 't-lilac'], ['야경 아트', 't-mint']],
      cap: '조각으로 완성하는 한국 야경',
      url: 'apps/sticker-city-korea-1/',
      tint: '#EEF1F9', accent: '#2C3E6E', cta1: '#5B74B8', cta2: '#26365F',
      art: IMG('sticker-city-korea-1.jpg', '서울 경복궁·전주 한옥마을·제주 성산일출봉 야경 — 스티커 시티 코리아 비주얼', 760, 580),
      published: true, pinned: false, order: 3.7
    },
    {
      slug: 'sky-tear', title: '오늘을 찢으면', sub: '당기면 빛이 열려요', cat: 'letter',
      desc: '하늘에 난 작은 틈의 밧줄을 아래로 당기면 종이가 찢어지며 빛과 계단이 열리고, 그 너머에 편지가 떠올라요. 하늘 4종·풍경 4종.',
      tags: [['찢기', 't-butter'], ['하늘', 't-sky'], ['편지', 't-peach']],
      cap: '당기면 빛이 열려요',
      url: 'apps/sky-tear/',
      tint: '#F4F1EA', accent: '#B9832F', cta1: '#F3C275', cta2: '#D8933A',
      thumb: 'apps/sky-tear/thumb.jpg',
      published: true, pinned: false, order: 3.8
    },
    {
      slug: 'sky-wish', title: '하늘에 띄워 보내는 편지', sub: '풍등·열기구·민들레 홀씨', cat: 'letter',
      desc: '풍등·열기구·민들레 홀씨에 편지를 담아 하늘로 띄워 보내요. 누르면 떠오르고 정점에서 편지가 클로즈업돼요.',
      tags: [['풍등', 't-butter'], ['하늘', 't-sky'], ['편지', 't-peach']],
      cap: '하늘로 띄워 보내요',
      url: 'apps/sky-wish/',
      tint: '#F6EFE1', accent: '#B4631F', cta1: '#FFC377', cta2: '#DD8327',
      thumb: 'apps/sky-wish/thumb.jpg',
      published: true, pinned: false, order: 3.85
    },
    {
      slug: 'season-tree', title: '겨울에서 끌어올리는 한 해', sub: '4계절 수채화 족자', cat: 'letter',
      desc: '겨울 가지 끝 꽃봉오리를 위로 끌어올리면 가을·여름·봄을 뚫고 한 그루 나무가 만개해요. 네 계절 수채화 족자에 한 마디를 담아 보내요.',
      tags: [['수채화', 't-butter'], ['4계절', 't-mint'], ['편지', 't-peach']],
      cap: '겨울에서 위로 끌어올려 봐요',
      url: 'apps/season-tree/',
      tint: '#F4EFE2', accent: '#8B5E3C', cta1: '#F0C273', cta2: '#C9813F',
      thumb: 'apps/season-tree/thumb.jpg',
      published: true, pinned: false, order: 3.9
    },
    {
      slug: 'pieces-of-two', title: '둘의 조각', sub: '14자음 105조각 조합', cat: 'game',
      desc: '내 조각 하나만 고르면 링크를 받은 상대가 나머지 조각을 맞춰 105가지 세라믹 사물로 완성해요. 완성된 결과는 돌려보내고 카드로 저장해요.',
      tags: [['초성', 't-peach'], ['조합', 't-butter'], ['세라믹', 't-lilac']],
      cap: '내 조각 하나만 고르면 상대가 완성해요',
      url: 'apps/pieces-of-two/',
      tint: '#F7F4EE', accent: '#3E5C9E', cta1: '#5476BF', cta2: '#D97153',
      thumb: 'apps/pieces-of-two/thumb.jpg',
      published: true, pinned: false, order: 3.95
    },
    {
      slug: 'pendulum-letter', title: '똑딱 진심 추', sub: '도자기 메달을 흔드는 편지', cat: 'letter',
      desc: '하트·달·별·꽃 도자기 메달을 길게 흔들면 한 마디가 어절마다 크게 바뀌고, 정중앙에 멈추면 온 문장이 따뜻한 빛으로 완성돼요.',
      tags: [['메달', 't-butter'], ['진심', 't-peach'], ['편지', 't-mint']],
      cap: '메달을 흔들면 진심이 팡팡',
      url: 'apps/pendulum-letter/',
      tint: '#F4F3EE', accent: '#2F5D50', cta1: '#E8C680', cta2: '#B98E47',
      thumb: 'apps/pendulum-letter/thumb.jpg',
      published: true, pinned: false, order: 3.97
    },
    {
      slug: 'arrow-letter', title: '큐피드 한 방 편지', sub: '활시위를 당겨 하트 문에 꽂는 편지', cat: 'letter',
      desc: '활시위를 아래로 당겼다 놓으면 화살이 하트 문에 꽂히며 두루마리 편지가 펼쳐져요. 숲길·골목·언덕·해변 4가지 길에서 한 마디를 쏘아요.',
      tags: [['활시위', 't-peach'], ['큐피드', 't-rose'], ['편지', 't-mint']],
      cap: '당겨서 쏘면 하트 문에 탁!',
      url: 'apps/arrow-letter/',
      tint: '#FBF1E3', accent: '#D9555F', cta1: '#FF8A7A', cta2: '#E04B5A',
      thumb: 'apps/arrow-letter/thumb.jpg',
      /* 2026-12-29 따거 폐기 결정(2.5D 원화 확대 방식의 Z축 비행감 한계) — 공개 목록에서 내림, 앱 폴더·원본 자산은 보관 */
      published: false, pinned: false, order: 3.98
    },
    {
      slug: 'bloom-wheel', title: '꽃잎 휠 조합 편지', sub: '6종 꽃 · 15조합 석조 아치', cat: 'letter',
      desc: '여섯 송이 꽃 중 두 송이를 고르면, 석조 아치 안에 그 꽃이 피어난 엽서가 열려요. 열다섯 조합마다 꽃말 문구와 어울리는 한 줄이 있어요.',
      tags: [['꽃', 't-peach'], ['조합', 't-butter'], ['아치 엽서', 't-lilac']],
      cap: '꽃 두 송이로 여는 아치 엽서',
      url: 'apps/bloom-wheel/',
      tint: '#F4F0E8', accent: '#8A6242', cta1: '#A07650', cta2: '#6B4629',
      thumb: 'apps/bloom-wheel/thumb.jpg',
      published: true, pinned: false, order: 3.99
    },
    {
      slug: 'season-glass', title: '사계절 유리 오브제 엽서', sub: '봄·여름·가을·겨울 유리 원반', cat: 'letter',
      desc: '봄·여름·가을·겨울 네 계절의 꽃이 유리 원반 뒤로 피어나는 엽서. 계절을 고르고 한 줄 안부를 적으면 링크 하나로 마음을 전해요.',
      tags: [['사계절', 't-butter'], ['유리 오브제', 't-mint'], ['엽서', 't-peach']],
      cap: '네 계절 유리 원반 엽서',
      url: 'apps/season-glass/',
      tint: '#F4F0E8', accent: '#B9647A', cta1: '#C87D91', cta2: '#96465C',
      thumb: 'apps/season-glass/thumb.jpg',
      published: true, pinned: false, order: 3.995
    },
    {
      slug: 'typewriter-letter', title: '타자기 편지', sub: '종이가 드르륵 올라와 한 글자씩 찍히는 편지', cat: 'letter',
      desc: '편지 받기를 누르면 면지가 드르륵 올라오고, 타자기가 한글 자모를 차곡차곡 합쳐 한 글자씩 타닥타닥 찍어 편지를 완성해요. 내 편지를 적어 링크 하나로 보내 보세요.',
      tags: [['타자기', 't-butter'], ['자모 조합', 't-peach'], ['편지', 't-mint']],
      cap: '타자기로 한 글자씩 찍히는 편지',
      url: 'apps/typewriter-letter/',
      tint: '#EFEBE0', accent: '#3B2B1D', cta1: '#4E3725', cta2: '#2E1F13',
      thumb: 'apps/typewriter-letter/thumb.jpg',
      published: true, pinned: false, order: 3.998
    },
    {
      slug: 'scroll-letter', title: '붓글씨 족자 편지', sub: '스르르 펴지며 붓글씨가 써 내려가는 족자 편지', cat: 'letter',
      desc: '족자 펴기를 누르면 나무 봉이 스르르 내려오며 한지가 펴지고, 붓글씨가 오른쪽 줄부터 한 자씩 써 내려가요. 글씨가 끝나면 붉은 낙관이 탁! 찍히고, 내 족자를 적어 링크 하나로 보내요.',
      tags: [['붓글씨', 't-butter'], ['족자', 't-peach'], ['낙관', 't-mint']],
      cap: '붓글씨가 써 내려가 낙관이 탁 찍히는 족자 편지',
      url: 'apps/scroll-letter/',
      tint: '#EDE8DC', accent: '#3E2C1C', cta1: '#54402B', cta2: '#31231A',
      thumb: 'apps/scroll-letter/thumb.jpg',
      published: true, pinned: false, order: 3.999
    },
    {
      slug: 'handwriting-letter', title: '손글씨 편지', sub: '만년필과 연필로 한 줄씩 써 내려가는 손글씨 편지', cat: 'letter',
      desc: '만년필과 연필 두 벌의 손글씨 중 하나를 골라요. 편지 받기를 누르면 펜 끝이 종이 위를 따라가며 한 줄씩 글씨를 써 내려가고, 다 쓰면 펜이 편지 옆에 살며시 내려놓아져요. 내 편지를 적어 링크 하나로 보내요.',
      tags: [['손글씨', 't-butter'], ['만년필·연필', 't-peach'], ['편지', 't-mint']],
      cap: '펜 끝이 따라가며 써지는 손글씨 편지',
      url: 'apps/handwriting-letter/',
      tint: '#EFE8DA', accent: '#1E2C3E', cta1: '#34475C', cta2: '#17222F',
      thumb: 'apps/handwriting-letter/thumb.jpg',
      published: true, pinned: false, order: 3.9995
    },
    {
      slug: 'lightning-letter', title: '번개를 가르고 온 편지', sub: '은회색 쿠페가 불꽃 궤적을 남기며 편지를 싣고 도착해요', cat: 'letter',
      desc: '편지 받기를 누르면 은회색 쿠페가 번개 치는 밤 거리를 가속해 소실점으로 사라지고, 지나간 자리에는 두 줄기 불꽃 궤적이 남아요. 잠시 뒤 하늘에 유리 편지 창이 떠올라 마음이 도착하고, 내 편지를 적어 링크 하나로 보내요.',
      tags: [['번개', 't-peach'], ['쿠페', 't-butter'], ['편지', 't-mint']],
      cap: '번개와 불꽃 궤적을 가르고 도착하는 편지',
      url: 'apps/lightning-letter/',
      tint: '#E8ECF4', accent: '#24406E', cta1: '#3E5C94', cta2: '#1E3158',
      thumb: 'apps/lightning-letter/thumb.jpg',
      published: true, pinned: false, order: 4.0001
    },
    {
      slug: 'relic-tablet-letter', title: '고대 유적 황금 석판 편지', sub: '석판이 갈라지며 나타난 편지, 돌먼지를 손가락으로 털어내요', cat: 'letter',
      desc: '석판 열기를 누르면 고대 유적의 석판이 갈라지며 빛과 돌가루가 퍼져요. 마지막에 떠오른 석판에 쌓인 돌먼지를 손가락으로 문질러 털어내면 금빛 돌가루가 톡톡 튀며 숨겨진 편지가 드러나요. 내 편지를 적어 링크 하나로 보내요.',
      tags: [['황금 석판', 't-butter'], ['돌먼지 털기', 't-peach'], ['편지', 't-mint']],
      cap: '석판이 갈라지며 황금 각인 편지가 나타나요',
      url: 'apps/relic-tablet-letter/',
      tint: '#F3E3C3', accent: '#6B4318', cta1: '#D9A14E', cta2: '#9A6526',
      thumb: 'apps/relic-tablet-letter/thumb.jpg',
      published: true, pinned: false, order: 4.0002
    },
    {
      slug: 'owl-parchment-letter', title: '마법 양피지 편지', sub: '흰 부엉이가 물어온 양피지를 손끝으로 문질러 깨워요', cat: 'letter',
      desc: '편지 받기를 누르면 흰 부엉이가 촛불 사이로 날아들며 금빛 깃털과 가루가 소용돌이쳐 빈 양피지가 돼요. 양피지 위 금빛 안개를 손가락으로 문질러 지우면 숨은 편지가 금빛 반짝임과 함께 드러나고, 내 편지를 적어 링크 하나로 보내요.',
      tags: [['부엉이', 't-butter'], ['양피지', 't-peach'], ['문지르기', 't-mint']],
      cap: '부엉이와 금빛 가루, 문질러 깨우는 마법 양피지 편지',
      url: 'apps/owl-parchment-letter/',
      tint: '#F2E3C2', accent: '#5A3410', cta1: '#B47A34', cta2: '#7A4E1C',
      thumb: 'apps/owl-parchment-letter/thumb.jpg',
      published: true, pinned: false, order: 4.0003
    },
    {
      slug: 'vault-dial', title: '금고 다이얼', sub: '3칸을 맞추면 철컥 열리는 비밀 편지', cat: 'letter',
      desc: '힌트를 보고 12칸 금고 다이얼을 딸깍딸깍 돌려 정답 3칸을 위쪽 주황 괄호 안에 맞추면, 철컥! 하고 크림빛 비밀 편지가 열려요. 나만의 힌트·12칸 테마·정답 3칸·편지를 적어 링크 하나로 보내요.',
      tags: [['금고 다이얼', 't-peach'], ['비밀 편지', 't-butter'], ['5060 추천', 't-mint']],
      cap: '다이얼을 돌려 3칸을 맞추면 철컥',
      url: 'apps/vault-dial/',
      tint: '#F3EAEE', accent: '#C24A1C', cta1: '#F1662A', cta2: '#D9501A',
      thumb: 'apps/vault-dial/thumb.jpg',
      /* 2026-12-31 따거 폐기 결정(재미가 없다) — 공개 목록에서 내림, 앱 폴더·원본 자산은 보관 */
      published: false, pinned: false, order: 3.996
    },
    {
      slug: 'drone-letter', title: '2,000 드론 편지', sub: '내 마음을 띄우는 밤 · 배경 4곳 × 모양 6종', cat: 'letter',
      desc: '밤하늘 2,000대 드론이 하트·케이크·복주머니 모양으로 빛나다가, 하늘을 탭하면 한 줄 마음을 도트 문장으로 그려요. 한강·광안대교·별밤 호수·노을 바다 네 배경, 여섯 가지 드론 모양.',
      tags: [['드론 2,000대', 't-lilac'], ['밤하늘', 't-sky'], ['편지', 't-peach']],
      cap: '밤하늘 2,000대 드론이 내 마음을 그려요',
      url: 'apps/drone-letter/',
      tint: '#0C1428', accent: '#FFC86B', cta1: '#FFD789', cta2: '#E9A248',
      thumb: 'apps/drone-letter/thumb.jpg',
      /* 2026-12-31 따거 폐기 결정(너무 조잡하다) — 공개 목록에서 내림, 앱 폴더·원본 자산은 보관 */
      published: false, pinned: false, order: 3.997
    },
    {
      slug: 'birthday-domino', title: '도미노 데이', sub: '숫자가 넘어지며 열리는 편지', cat: 'letter',
      desc: '생일·졸업·결혼·개업 날짜가 파스텔 3D 도미노로 서고, 톡 밀면 차례로 넘어지며 그 자리에 편지가 펼쳐집니다.',
      tags: [['축하 카드', 't-rose'], ['3D', 't-lilac'], ['생일', 't-butter']],
      cap: '톡 밀면 도미노가 넘어져요', url: 'apps/birthday-domino/',
      tint: '#FDEFF2', accent: '#C25E7E', cta1: '#E88AA6', cta2: '#B94A6B',
      art: IMG('domino.jpg', '파스텔 3D 도미노와 생일 케이크 — 도미노 데이 비주얼', 760, 583),
      published: true, pinned: false, order: 4
    },
    {
      slug: 'zoom-letter', title: '무한 줌인 편지', sub: '점 하나에서 열리는 편지', cat: 'letter',
      desc: '밤하늘의 작은 금빛 점을 끝없이 확대하면 별빛 터널과 행성을 지나 등불 정원의 편지가 열립니다.',
      tags: [['감성 편지', 't-lilac'], ['인터랙션', 't-sky']],
      cap: '끝없이 확대해 보세요', url: 'apps/zoom-letter/',
      tint: '#EFEDF7', accent: '#6F61B5', cta1: '#8E7BEF', cta2: '#5B49BE',
      art: '<span class="art art-zoom" aria-hidden="true"><span class="ring r1"></span><span class="ring r2"></span><span class="ring r3"></span><span class="ring r4"></span><span class="st s1"></span><span class="st s2"></span><span class="st s3"></span><span class="st s4"></span><span class="st s5"></span><span class="dot"></span></span>',
      published: true, pinned: false, order: 5
    },
    {
      slug: 'big-word', title: '오늘의 한 줄', sub: '3D 글자 블록 탑', cat: 'letter',
      desc: '알록달록한 글자 블록이 아슬아슬 쌓인 탑. 톡 누르면 와르르 무너져 한 줄로 정렬되고 숨어 있던 문구가 드러납니다.',
      tags: [['안부', 't-butter'], ['3D', 't-lilac']],
      cap: '블록을 누르면 문장이 돼요', url: 'apps/big-word/',
      tint: '#F6F1E6', accent: '#A88243', cta1: '#D6AC63', cta2: '#966C22',
      art: '<span class="art art-blocks" aria-hidden="true"><span class="bk b1">오</span><span class="bk b2">늘</span><span class="bk b3">도</span><span class="bk b4">고</span><span class="bk b5">마</span><span class="bk b6">워</span></span>',
      published: true, pinned: false, order: 6
    },
    {
      slug: 'star-letter', title: '별빛 편지', sub: '돌려야 열리는 3D 편지', cat: 'letter',
      desc: '화면을 좌우로 돌려 각도를 맞추면 흩어진 별빛이 모여 형상이 되고, 숨겨 둔 비밀 메시지가 찰칵 열립니다.',
      tags: [['감성 편지', 't-butter'], ['3D', 't-lilac'], ['비밀 메시지', 't-rose']],
      cap: '화면을 돌려 별빛을 모아요', url: 'apps/star-letter/',
      tint: '#FBF1E2', accent: '#B0813A', cta1: '#D9B36A', cta2: '#8F6A1B',
      art: IMG('jar.jpg', '빛나는 유리병 속 편지 — 별빛 편지 비주얼', 760, 579),
      published: true, pinned: false, order: 7
    },
    {
      slug: 'orbit-story', title: '우리의 인연 궤적', sub: '', cat: 'letter',
      desc: '이름이나 숫자 두 개를 넣으면 두 사람이 각자 속도로 도는 황금빛 궤적이 그려지고, 몇 번째 바퀴에서 만나는지 알려 줍니다.',
      tags: [['커플·가족', 't-lilac'], ['기념일', 't-butter']],
      cap: '두 이름을 넣어보세요', url: 'apps/orbit-story/',
      tint: '#EEEFF7', accent: '#5A6398', cta1: '#8794D6', cta2: '#464F85',
      art: '<span class="art art-orbit" aria-hidden="true"><svg viewBox="0 0 200 200"><defs><linearGradient id="orbitGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6DCA0"/><stop offset="1" stop-color="#B98A3C"/></linearGradient></defs><g fill="none" stroke="url(#orbitGold)" stroke-width=".7" opacity=".85"><ellipse cx="100" cy="100" rx="79" ry="33" transform="rotate(14 100 100)"/><ellipse cx="100" cy="100" rx="79" ry="33" transform="rotate(38 100 100)"/><ellipse cx="100" cy="100" rx="79" ry="33" transform="rotate(62 100 100)"/><ellipse cx="100" cy="100" rx="79" ry="33" transform="rotate(86 100 100)"/><ellipse cx="100" cy="100" rx="79" ry="33" transform="rotate(110 100 100)"/><ellipse cx="100" cy="100" rx="79" ry="33" transform="rotate(134 100 100)"/><ellipse cx="100" cy="100" rx="79" ry="33" transform="rotate(158 100 100)"/></g><circle cx="44" cy="132" r="3.4" fill="#FFE7A8"/><circle cx="44" cy="132" r="7" fill="#FFE7A8" opacity=".22"/><circle cx="152" cy="72" r="4.2" fill="#fff"/><circle cx="152" cy="72" r="9" fill="#fff" opacity=".16"/><circle cx="100" cy="100" r="2" fill="#F6DCA0" opacity=".8"/><g fill="#F6DCA0" opacity=".75"><circle cx="36" cy="66" r="1.1"/><circle cx="168" cy="140" r="1.3"/><circle cx="120" cy="36" r="1"/><circle cx="72" cy="164" r="1.2"/><circle cx="158" cy="104" r=".9"/></g><path d="M100 24l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#F3D79B" opacity=".9"/></svg></span>',
      published: true, pinned: false, order: 8
    },
    {
      slug: 'typopop', title: 'TypoPop', sub: '살아 움직이는 1초 카드', cat: 'letter',
      desc: '문장 하나를 넣으면 핵심 단어가 1초 동안 살아 움직이는 모션 타이포 카드. 우산·크리스마스·해돋이 등 14가지 모션.',
      tags: [['안부', 't-peach'], ['타이포', 't-sky'], ['공유', 't-mint']],
      cap: '문장 하나면 충분해요', url: 'apps/typopop/',
      tint: '#F4F4F1', accent: '#3C3C42', cta1: '#565560', cta2: '#232228',
      art: '<span class="art art-typo" aria-hidden="true"><span class="w1">문장 하나로</span><span class="w2">POP<i>!</i></span><span class="line"></span><span class="chip">1초 모션</span></span>',
      published: true, pinned: false, order: 9
    },
    {
      slug: 'spin-flip', title: '겉과 속', sub: '90도 착시 카드', cat: 'letter',
      desc: '정면에서는 멀쩡한 와인잔이, 화면을 90도 돌리는 순간 속마음 문구로 바뀌는 3D 별빛 착시 카드입니다.',
      tags: [['착시', 't-lilac'], ['비밀 메시지', 't-rose']],
      cap: '90도 돌려보세요', url: 'apps/spin-flip/',
      tint: '#F0EEF8', accent: '#7A5FB8', cta1: '#A98BE6', cta2: '#6E4FBC',
      art: '<span class="art art-anamorph" aria-hidden="true"><span class="ca"><b>겉</b><span>정면</span></span><span class="cb"><b>속마음</b></span><span class="deg">90°</span></span>',
      published: true, pinned: false, order: 10
    },
    {
      slug: 'spiral-mind', title: '고민 블랙홀', sub: '× 황금 각인', cat: 'letter',
      desc: '오늘의 후회를 적어 금빛 블랙홀에 빨려 들어가 사라지게 하고, 좋았던 순간은 황금 카드로 새겨 남기는 마음 정리 앱.',
      tags: [['마음 정리', 't-lilac'], ['기록', 't-butter']],
      cap: '후회는 블랙홀로 보내요', url: 'apps/spiral-mind/',
      tint: '#ECEAF5', accent: '#655C93', cta1: '#8C7BC4', cta2: '#4F4778',
      art: IMG('blackhole.jpg', '금빛 은하 블랙홀 — 고민 블랙홀 비주얼', 760, 576),
      published: true, pinned: false, order: 11
    },
    {
      slug: 'tax-refund-1min', title: '1분 연말정산', sub: '13월의 월급', cat: 'life',
      desc: '7문항만 고르면 내가 놓치고 있는 환급금과 지금 더 챙길 수 있는 절세 포인트를 알려 주는 자가진단. 개인정보 입력은 없습니다.',
      tags: [['연말정산', 't-butter'], ['1분', 't-mint'], ['공유', 't-sky']],
      cap: '7문항이면 끝나요', url: 'apps/tax-refund-1min/',
      tint: '#FBF3E0', accent: '#A87C2E', cta1: '#D9B364', cta2: '#96701F',
      art: '<span class="art art-tax" aria-hidden="true"><span class="receipt"><b>연말정산</b><span class="amt">+128,400<em>원</em></span><i></i><i></i><i></i></span><span class="stamp">환급?</span><span class="coin c1">₩</span><span class="coin c2">₩</span></span>',
      published: true, pinned: false, order: 12
    },
    {
      slug: 'wedding-invite', title: '모바일 청첩장', sub: '3분 완성', cat: 'life',
      desc: '두 사람의 이름·예식 일시·장소와 사진을 넣으면 3분 만에 모바일 청첩장이 완성됩니다. 참석 여부·계좌·지도·일정 저장까지 한 링크로.',
      tags: [['청첩장', 't-rose'], ['RSVP', 't-mint'], ['무료 제작', 't-butter']],
      cap: '직접 만들어 보세요', url: 'apps/wedding-invite/',
      tint: '#FBF0EE', accent: '#B4705F', cta1: '#D79A8D', cta2: '#A85D4E',
      art: '<span class="art art-wedding" aria-hidden="true"><span class="invite"><svg class="sprig sp1" viewBox="0 0 60 60" fill="none"><path d="M8 52c14-6 26-18 40-40" stroke="#C3A98A" stroke-width="1.4" stroke-linecap="round"/><path d="M22 34c-7-2-9-8-7-13 6 0 10 5 7 13z" fill="#D8C3A6"/><path d="M32 22c-2-7 2-12 7-13 2 6-1 11-7 13z" fill="#E3CDB0"/><path d="M16 44c-6 1-11-3-12-8 6-1 10 3 12 8z" fill="#D8C3A6"/></svg><span class="eye">WEDDING INVITATION</span><span class="names">김서준<i>·</i>한지우</span><span class="date">2027. 05. 22 SAT</span><span class="rsvp">참석 여부</span><svg class="sprig sp2" viewBox="0 0 60 60" fill="none"><path d="M8 52c14-6 26-18 40-40" stroke="#C3A98A" stroke-width="1.4" stroke-linecap="round"/><path d="M22 34c-7-2-9-8-7-13 6 0 10 5 7 13z" fill="#D8C3A6"/><path d="M32 22c-2-7 2-12 7-13 2 6-1 11-7 13z" fill="#E3CDB0"/><path d="M16 44c-6 1-11-3-12-8 6-1 10 3 12 8z" fill="#D8C3A6"/></svg></span></span>',
      published: true, pinned: false, order: 13
    },

    /* ── 스페셜(SPECIAL) 4종: 어드민 데이터에만 있고 기본은 비공개 ── */
    {
      slug: 'life-edition', title: 'LIFE 탄생일 에디션', sub: '태어난 날의 표지', cat: 'special',
      desc: '태어난 날의 LIFE 표지·지면을 만들어 주는 생일 선물. 무료 디지털 카드로 퍼뜨리고 정품 액자 포스터로 이어집니다.',
      tags: [['라이선스 IP', 't-butter'], ['POD 인쇄', 't-peach'], ['생일·환갑', 't-mint']],
      cap: '가상 인물의 탄생일 표지 시안', url: '',
      tint: '#F7F0E4', accent: '#8A6A2A', cta1: '#3F3A32', cta2: '#1B1916',
      art: IMG('life.jpg', '탄생일 에디션 제안 시안 — 생일 표지 형태의 샘플 화면', 1000, 1000),
      published: false, pinned: false, order: 90,
      license: { partner: '인피니스', status: 'proposal', expires: '2027-06-30' }
    },
    {
      slug: 'mancity', title: '맨시티 승리의 궤적', sub: '', cat: 'special',
      desc: '최애 선수·입덕 연도·응원 한 줄이 구단의 시즌 기록과 만나 세상에 하나뿐인 궤적 포스터가 됩니다. 무료 배경화면 → 메탈 포스터.',
      tags: [['스포츠 팬덤', 't-sky'], ['포스터', 't-lilac']],
      cap: '라이선스 제안 시안', url: '',
      tint: '#EEF4FA', accent: '#3E6FA3', cta1: '#3F3A32', cta2: '#1B1916',
      art: IMG('mancity.jpg', '맨시티 승리의 궤적 시안 — 선수와 입덕 연도를 넣는 화면', 800, 800),
      published: false, pinned: false, order: 91,
      license: { partner: '인피니스', status: 'proposal', expires: '2027-06-30' }
    },
    {
      slug: 'arsenal', title: '아스날 0.1초 골든 타임', sub: '', cat: 'special',
      desc: '원 위 두 점이 겹치는 0.1초를 맞히는 경기 전 팬 챌린지. 실패해도 궤적이 만다라가 되고, 스폰서 지면과 VIP 투어 응모로 이어집니다.',
      tags: [['경기일 챌린지', 't-peach'], ['스폰서', 't-butter']],
      cap: '라이선스 제안 시안', url: '',
      tint: '#FBEEEC', accent: '#A63B33', cta1: '#3F3A32', cta2: '#1B1916',
      art: IMG('arsenal.jpg', '아스날 0.1초 골든 타임 시안 — 타이밍 게임과 만다라 결과 화면', 800, 800),
      published: false, pinned: false, order: 92,
      license: { partner: '인피니스', status: 'proposal', expires: '2027-06-30' }
    },
    {
      slug: 'tottenham', title: '토트넘 시크릿 앵글', sub: '', cat: 'special',
      desc: '정면에서는 네이비·화이트 줄무늬, 폰을 눕히면 응원 문구가 떠오르는 착시 팬 카드. 비밀 배경화면·스폰서 쿠폰으로 확장됩니다.',
      tags: [['착시 카드', 't-lilac'], ['디지털 티켓', 't-mint']],
      cap: '라이선스 제안 시안', url: '',
      tint: '#EEF0F6', accent: '#39406B', cta1: '#3F3A32', cta2: '#1B1916',
      art: IMG('tottenham.jpg', '토트넘 시크릿 앵글 시안 — 눕혀야 응원 문구가 드러나는 착시 카드', 800, 800),
      published: false, pinned: false, order: 93,
      license: { partner: '인피니스', status: 'proposal', expires: '2027-06-30' }
    }
  ];

  /* 운영 확장용 슬롯 — 상단 띠배너(ribbons[])·중앙 팝업(popups[])을 여러 개 등록한다.
     기본값은 빈 배열이라 프론트에 아무것도 뜨지 않고, 어드민 [배너·팝업] 탭에서
     등록·수정·삭제·노출 ON/OFF·순서를 관리한다. 항목 필드:
       id · on(노출) · title(관리용 제목/문구) · body(팝업 본문) · image · link · target ·
       from·to(YYYY-MM-DD, 비우면 제한 없음) · order(작을수록 우선) · updatedAt
       (+ ribbon 전용 스타일 bg·color)
     예전 단일 ribbon/popup 저장본은 normalizePromo()가 배열 1번 항목으로 옮겨 준다. */
  var PROMO = { version: 2, ribbons: [], popups: [] };

  var PROMO_FIELDS = {
    ribbon: ['id', 'on', 'title', 'body', 'image', 'link', 'target', 'from', 'to', 'order', 'updatedAt', 'bg', 'color'],
    popup: ['id', 'on', 'title', 'body', 'image', 'link', 'target', 'from', 'to', 'order', 'updatedAt']
  };
  var PROMO_DEF = {
    ribbon: { id: '', on: false, title: '', body: '', image: '', link: '', target: '_self', from: '', to: '', order: 1, updatedAt: 0, bg: '#17161B', color: '#FFF7EC' },
    popup: { id: '', on: false, title: '', body: '', image: '', link: '', target: '_self', from: '', to: '', order: 1, updatedAt: 0 }
  };
  function promoNewId(kind) {
    return (kind === 'ribbon' ? 'rb_' : 'pp_') + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  }
  function promoItem(src, kind, i) {
    src = (src && typeof src === 'object') ? src : {};
    var o = {}, d = PROMO_DEF[kind], f = PROMO_FIELDS[kind], k, j;
    for (k in d) o[k] = d[k];
    for (j = 0; j < f.length; j++) { k = f[j]; if (src[k] !== undefined && src[k] !== null) o[k] = src[k]; }
    if (!o.title && src.text) o.title = String(src.text);      /* 예전 ribbon.text 호환 */
    if (!o.id) o.id = (kind === 'ribbon' ? 'rb_' : 'pp_') + 'legacy' + (i + 1);
    o.id = String(o.id);
    o.on = o.on === true;
    o.order = Number(o.order) || (i + 1);
    o.updatedAt = Number(o.updatedAt) || 0;
    o.title = String(o.title || '');
    o.body = String(o.body || '');
    o.image = String(o.image || '');
    o.link = String(o.link || '');
    o.target = o.target === '_blank' ? '_blank' : '_self';
    o.from = String(o.from || '').slice(0, 10);
    o.to = String(o.to || '').slice(0, 10);
    if (kind === 'ribbon') { o.bg = String(o.bg || '#17161B'); o.color = String(o.color || '#FFF7EC'); }
    return o;
  }
  function promoFilled(o) {
    return !!(o && typeof o === 'object' && (o.on === true || String(o.title || '').trim() || String(o.body || '').trim() || String(o.image || '').trim()));
  }
  /* 우선순위(작을수록 먼저) → 같으면 먼저 등록한 것이 먼저 */
  function promoSort(list) {
    return (list || []).slice().sort(function (a, b) {
      var ao = Number(a.order) || 0, bo = Number(b.order) || 0;
      if (ao !== bo) return ao - bo;
      return (Number(a.updatedAt) || 0) - (Number(b.updatedAt) || 0);
    });
  }
  /* 저장본을 v2(배열)로 맞춘다 — 이미 배열이면 항목 필드만 보정 */
  function normalizePromo(promo) {
    var p = (promo && typeof promo === 'object') ? promo : {};
    var out = { version: 2, ribbons: [], popups: [] };
    if (Array.isArray(p.ribbons)) out.ribbons = p.ribbons.map(function (it, i) { return promoItem(it, 'ribbon', i); });
    if (Array.isArray(p.popups)) out.popups = p.popups.map(function (it, i) { return promoItem(it, 'popup', i); });
    if (!out.ribbons.length && promoFilled(p.ribbon)) out.ribbons.push(promoItem(p.ribbon, 'ribbon', 0));
    if (!out.popups.length && promoFilled(p.popup)) out.popups.push(promoItem(p.popup, 'popup', 0));
    return out;
  }
  function promoToday(d) {
    d = d || new Date();
    var p = function (n) { return ('0' + n).slice(-2); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function promoInPeriod(it, day) {
    if (!it) return false;
    day = day || promoToday();
    var from = String(it.from || '').slice(0, 10), to = String(it.to || '').slice(0, 10);
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  }
  /* 목록 상태 배지 — live(노출 중) / scheduled(예약 대기) / ended(기간 종료) / off(꺼짐) */
  function promoStatus(it, day) {
    if (!it || it.on !== true) return { key: 'off', label: '꺼짐' };
    day = day || promoToday();
    var from = String(it.from || '').slice(0, 10), to = String(it.to || '').slice(0, 10);
    if (from && day < from) return { key: 'scheduled', label: '예약 대기' };
    if (to && day > to) return { key: 'ended', label: '기간 종료' };
    return { key: 'live', label: '노출 중' };
  }
  window.BANBAN_PROMO = {
    def: PROMO_DEF, fields: PROMO_FIELDS, newId: promoNewId, item: promoItem,
    normalize: normalizePromo, sort: promoSort, today: promoToday,
    inPeriod: promoInPeriod, status: promoStatus
  };

  /* 카테고리 — 어드민 [플레이 관리 → 카테고리 관리]에서 추가·이름 수정·순서·삭제가 가능하다.
     key 는 카드의 data-cat/필터 주소에 쓰이므로 영문 소문자로 두고, label 만 바꿔도 된다.
     special 은 스페셜 컬렉션 전용이라 삭제를 막는다(banban-app-core.js·banban-admin.js 공통). */
  var CATEGORIES = [
    { key: 'game', label: '게임' },
    { key: 'letter', label: '편지·치유' },
    { key: 'life', label: '생활·유틸' },
    { key: 'special', label: '스페셜' }
  ];

  window.BANBAN_DEFAULTS = {
    version: 3,
    brand: '반반 BANBAN',
    updatedAt: 0,
    plays: PLAYS,
    categories: CATEGORIES,
    promo: PROMO
  };
})();
