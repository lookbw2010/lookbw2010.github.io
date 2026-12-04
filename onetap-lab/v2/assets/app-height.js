/* ─────────────────────────────────────────────────────────────
   반반 V2 — 앱 높이 고정 유틸 (--app-h)
   모바일 브라우저(사파리·카카오톡 인앱)는 아래로 스크롤할 때 주소창/툴바가
   접히면서 100dvh 값이 커진다. dvh로 카드·무대 크기를 잡으면 스크롤 중에
   카드가 갑자기 커지고 아래 내용이 밀려 화면이 버벅인다.
   → 처음 한 번 잰 높이를 --app-h로 고정하고, 가로 폭이 바뀔 때(기기 회전 등)
     만 다시 잰다. 세로 높이만 바뀌는 경우(툴바 접힘/펼침)는 무시한다.
   사용법: CSS에서  height:var(--app-h, 100vh)  형태로 쓴다.
   ───────────────────────────────────────────────────────────── */
(function () {
  var root = document.documentElement;
  var lastW = 0, raf = 0;

  function pin() {
    var w = window.innerWidth, h = window.innerHeight;
    if (!w || w === lastW || !h || h < 200) return;
    lastW = w;
    root.style.setProperty('--app-h', Math.round(h) + 'px');
    /* 화면 높이에 따라 바뀌는 UI(짧은 화면용 압축 스타일)도 미리 고정한다.
       @media (max-height:…)는 툴바가 접힐 때 같이 뒤집혀 레이아웃이 튄다.
       CSS에서는  html.h-lt700 .foo{…}  처럼 쓴다. */
    root.classList.toggle('h-lt700', h < 700);
    root.classList.toggle('h-lt720', h < 720);
    root.classList.toggle('h-lt740', h < 740);
    root.classList.toggle('h-ge900', h >= 900);
  }

  pin();

  window.addEventListener('resize', function () {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; pin(); });
  }, { passive: true });

  window.addEventListener('orientationchange', function () {
    lastW = 0;
    setTimeout(pin, 260);
  }, { passive: true });
})();
