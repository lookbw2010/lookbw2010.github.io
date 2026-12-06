/* ==========================================================================
   CLAPO 운영자 콘솔 — admin.html 전용 스크립트
   --------------------------------------------------------------------------
   · 로그인 게이트(admin/clapo2026, cs/cs2026) + 좌측 사이드바 SaaS 레이아웃
   · 데이터: 이 브라우저의 실제 보드(localStorage clapo.boards.v1) + 결정론적
     글로벌 데모 데이터 병합. 변경(환불·차단·CS·메모)은 clapo.admin.v1 에 보관.
   · 운영·감사 로그: 로그인 성공/실패, 로그아웃, 환불, 차단/해제, CS 상태·메모,
     엑셀 다운로드, 영수증 열람, 데이터 초기화를 시각·계정·대상·내용과 함께 기록.
   · 엑셀: 요약 · 결제내역 · 보드현황 · CS문의 · 통계추이 · 운영로그 6시트.
   ========================================================================== */
(function () {
  'use strict';

  var C = window.CLAPO, I = window.CLAPO_I18N, S = window.CLAPO_STORE, XLSX = window.CLAPO_XLSX;
  var t = function (k, v) { return I.t(k, v); };
  var esc = function (s) { return C.esc(s); };

  /* ─────────────────────────── 사전(KO/EN) ─────────────────────────── */
  var KO = {
    'adm.login.badge': '운영자 전용',
    'adm.login.title': 'CLAPO 운영자 콘솔',
    'adm.login.sub': '결제·보드·CS·운영 로그를 한 화면에서 관리합니다. 계정은 운영팀만 보유합니다.',
    'adm.login.id': '아이디',
    'adm.login.idPh': '운영자 아이디',
    'adm.login.pw': '비밀번호',
    'adm.login.pwPh': '비밀번호',
    'adm.login.submit': '확인',
    'adm.login.demo': '데모 계정 — 눌러서 자동 입력',
    'adm.login.demoAdmin': 'admin · 관리자',
    'adm.login.demoCs': 'cs · CS 담당',
    'adm.login.foot': '비밀번호는 이 화면에서만 사용되고 저장되지 않습니다. 모든 로그인 시도는 운영 로그에 기록됩니다.',
    'adm.err.idRequired': '아이디를 입력해 주세요.',
    'adm.err.pwRequired': '비밀번호를 입력해 주세요.',
    'adm.err.invalid': '아이디 또는 비밀번호가 올바르지 않습니다. 데모 계정 안내를 확인해 주세요.',
    'adm.err.throttle': '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.',

    'adm.env.title': '리허설 모드',
    'adm.env.body': 'localStorage + 데모 병합 · Supabase/Paddle 연결 시 실시간',
    'adm.nav.group': '운영',
    'adm.nav.group2': '분석',
    'adm.nav.dashboard': '대시보드',
    'adm.nav.payments': '결제·매출 관리',
    'adm.nav.boards': '전체 보드·신고',
    'adm.nav.purposes': '축하 목적 관리',
    'adm.nav.cs': 'CS·환불 문의',
    'adm.nav.stats': '통계·내보내기',
    'adm.nav.audit': '운영·감사 로그',
    'adm.nav.affiliates': '선물·제휴 매칭',
    'adm.nav.b2b': 'B2B 문의·세팅',
    'adm.logout': '로그아웃',
    'adm.reset': '리허설 데이터 초기화',
    'adm.chip.rehearsal': '리허설',
    'adm.note.strong': '로컬 리허설 모드',
    'adm.note.body': '이 브라우저의 보드·결제 데이터와 글로벌 데모 데이터를 병합해 보여줍니다. Supabase/Paddle을 연결하면 실시간으로 반영됩니다.',
    'adm.footer': 'CLAPO 운영자 콘솔 · 리허설 모드 · 운영 계정은 운영팀만 보유합니다.',

    'adm.sub.dashboard': '오늘의 결제·보드·CS 현황을 한눈에 봅니다.',
    'adm.sub.payments': 'Paddle 거래 단위로 결제·환불 상태를 관리합니다.',
    'adm.sub.boards': '전체 보드를 검색하고, 신고된 보드를 비공개 차단합니다.',
    'adm.sub.cs': 'support@clapo.io로 접수된 환불·링크·언어 문의를 처리합니다.',
    'adm.sub.stats': '일별 추이와 플랜·통화 구성을 확인하고 7시트 엑셀로 내보냅니다.',
    'adm.sub.audit': '운영 행위 전체를 시각·계정·대상과 함께 추적합니다.',
    'adm.sub.purposes': '보드 생성 화면의 축하 목적 칩을 추가·수정·정렬하고 사용 여부를 정합니다.',

    'adm.sub.affiliates': '보드 목적별 추천 선물과 제휴 링크를 관리합니다. P5·P6 하단 슬롯에 즉시 반영됩니다.',
    'adm.sub.b2b': '접수된 기업·단체 문의를 확인하고 상태를 바꾸며, 고객사 로고·컬러·환영 문구를 3분 만에 세팅합니다.',

    'adm.aff.title': '🎁 선물·제휴 매칭',
    'adm.aff.sub': '목적별 추천 상품을 P5(포장 직후)·P6(선물 열기 마지막) 하단에 노출합니다.',
    'adm.aff.add': '상품 추가',
    'adm.aff.reset': '기본값 복원',
    'adm.aff.addTitle': '추천 상품 추가',
    'adm.aff.editTitle': '추천 상품 수정',
    'adm.aff.titleCol': '상품명 · 링크',
    'adm.aff.colTitle': '상품명',
    'adm.aff.channel': '채널',
    'adm.aff.price': '가격',
    'adm.aff.priceLabel': '가격 표기',
    'adm.aff.purpose': '대상 목적',
    'adm.aff.url': '링크 URL',
    'adm.aff.urlNote': '제휴 링크는 실제 파트너 링크로 바꿔 주세요. 저장 후 P5·P6에 바로 반영됩니다.',
    'adm.aff.storage': '저장 위치 · localStorage clapo_v2_affiliates',
    'adm.aff.preview': '미리보기 — 생일 보드 기준',
    'adm.aff.previewSub': 'P5·P6 하단에 실제로 보이는 모습입니다. 제목 바로 아래 대가성 고지와 광고 슬롯도 함께 나옵니다.',
    'adm.aff.count': '총 {total}개 · 노출 {active}개',
    'adm.aff.saved': '추천 상품을 저장했어요. P5·P6에 바로 반영됩니다.',
    'adm.aff.deleted': '추천 상품을 삭제했어요.',
    'adm.aff.resetDone': '기본 샘플 데이터로 되돌렸어요.',
    'adm.aff.needTitle': '상품명과 링크 URL을 입력해 주세요.',
    'adm.aff.needUrl': '링크 URL은 http:// 또는 https:// 로 시작해야 합니다.',
    'adm.aff.delTitle': '이 추천 상품을 삭제할까요?',
    'adm.aff.delBody': '삭제하면 P5·P6 슬롯에서 바로 사라집니다.',
    'adm.aff.on': '노출',
    'adm.aff.off': '숨김',
    'adm.aff.edit': '수정',
    'adm.aff.del': '삭제',
    'adm.aff.allPurpose': '공통(모든 목적)',

    'adm.b2b.title': '🏢 B2B 문의·세팅',
    'adm.b2b.sub': '한국어판 푸터의 [기업·단체 맞춤 문의] 4칸 폼으로 접수된 문의입니다. 금액 대신 인원·규모로 접수됩니다.',
    'adm.b2b.refresh': '새로고침',
    'adm.b2b.col.when': '접수',
    'adm.b2b.col.company': '회사·담당자',
    'adm.b2b.col.pkg': '규모',
    'adm.b2b.col.when2': '희망 일정',
    'adm.b2b.st.new': '신규',
    'adm.b2b.st.review': '검토중',
    'adm.b2b.st.sent': '견적발송',
    'adm.b2b.st.done': '완료',
    'adm.b2b.count': '총 {total}건 · 신규 {newCount}건',
    'adm.b2b.empty': '아직 접수된 문의가 없어요. 한국어판 하단의 [기업·단체 맞춤 이벤트 문의]로 들어온 접수가 여기에 쌓입니다.',
    'adm.b2b.storage': '저장 위치 · localStorage clapo_v2_b2b_inquiries',
    'adm.b2b.setTitle': '고객사 3분 세팅',
    'adm.b2b.setSub': '로고 URL·브랜드 컬러·환영 문구를 넣으면 오른쪽 보드 미리보기에 바로 반영됩니다. 저장하면 문의에 함께 보관됩니다.',
    'adm.b2b.setName': '고객사명',
    'adm.b2b.setLogo': '로고 URL',
    'adm.b2b.setColor': '브랜드 컬러',
    'adm.b2b.setWelcome': '환영 문구',
    'adm.b2b.setInquiry': '적용할 문의',
    'adm.b2b.setSave': '세팅 저장',
    'adm.b2b.setReset': '초기화',
    'adm.b2b.setSaved': '고객사 세팅을 저장했어요.',
    'adm.b2b.setNoInquiry': '연결 없이 저장',
    'adm.b2b.statusChanged': '문의 상태를 바꿨어요.',
    'adm.b2b.deleted': '문의를 삭제했어요.',
    'adm.b2b.delTitle': '이 문의를 삭제할까요?',
    'adm.b2b.delBody': '목록에서 지워지며 되돌릴 수 없어요.',

    'adm.kpi.boards': '총 보드 수',
    'adm.kpi.paid': '유료 전환 보드',
    'adm.kpi.revenue': '추정 총 매출',
    'adm.kpi.open': '미처리 환불·CS',
    'adm.kpi.openUnit': '건',
    'adm.kpi.boardsSub': '실데이터 {live} · 데모 {demo}',
    'adm.kpi.paidSub': '단건 {single} · 팀 {team} · 전환율 {rate}',
    'adm.kpi.revenueSub': 'USD {usd} · 환불 {refund}',
    'adm.kpi.openSub': '환불 요청 {refund} · 기타 {etc}',

    'adm.dash.recentPay': '최근 결제',
    'adm.dash.all': '전체 보기',
    'adm.dash.funnel': '전환 퍼널 (14일)',
    'adm.dash.avgDay': '일평균 생성',
    'adm.dash.krShare': 'KO 비중',
    'adm.dash.teamShare': '팀 구독 비중',
    'adm.dash.xlsx': '엑셀 다운로드',
    'adm.dash.goCs': 'CS 문의 처리',
    'adm.dash.recentLog': '최근 운영 로그',
    'adm.dash.noPay': '아직 결제 내역이 없습니다.',
    'adm.dash.noLog': '아직 운영 로그가 없습니다.',
    'adm.funnel.created': '보드 생성',
    'adm.funnel.revealed': '선물 공개',
    'adm.funnel.paid': '유료 전환',

    'adm.pay.title': '결제·매출 내역',
    'adm.pay.sub': 'Paddle 거래 기준 · 환불은 모의 상태 전환입니다.',
    'adm.pay.search': '주문번호·보드 ID 검색',
    'adm.pay.st.paid': '완료',
    'adm.pay.st.refunded': '환불완료',
    'adm.pay.st.failed': '실패',
    'adm.f.all': '전체 상태',
    'adm.f.allPlan': '전체 플랜',
    'adm.f.allVis': '전체 상태',
    'adm.f.allType': '전체 유형',
    'adm.f.none': '조건에 맞는 항목이 없습니다. 필터를 바꿔 보세요.',
    'adm.f.clear': '필터 초기화',
    'adm.plan.free': '무료',
    'adm.plan.single': '단건',
    'adm.plan.team': '팀',
    'adm.plan.singleFull': '단건 패스',
    'adm.plan.teamFull': '팀 구독',
    'adm.method.kakao': '카카오페이',
    'adm.method.naver': '네이버페이',
    'adm.method.card': '카드',
    'adm.method.paddle': 'Paddle',

    'adm.t.txn': '주문번호',
    'adm.t.date': '결제일시',
    'adm.t.plan': '플랜',
    'adm.t.amount': '통화·금액',
    'adm.t.method': '결제수단',
    'adm.t.status': '상태',
    'adm.t.actions': '액션',
    'adm.t.board': '보드',
    'adm.t.organizer': '주선자',
    'adm.t.people': '참여자',
    'adm.t.created': '생성일',
    'adm.t.ticket': '티켓',
    'adm.t.order': '순서',
    'adm.t.emoji': '이모지',
    'adm.t.ko': '한국어명',
    'adm.t.en': '영문명',
    'adm.t.key': '키(ID)',
    'adm.t.active': '활성',
    'adm.t.received': '접수',
    'adm.t.type': '유형',
    'adm.t.time': '시각',
    'adm.t.account': '계정',
    'adm.t.action': '행위',
    'adm.t.target': '대상',
    'adm.t.detail': '변경 내용',

    'adm.board.title': '전체 보드·신고 관리',
    'adm.board.sub': '신고된 보드는 비공개 차단으로 참여 링크를 닫습니다.',
    'adm.board.search': '보드 ID·제목·주선자 검색',
    'adm.board.public': '공개',
    'adm.board.blocked': '차단',
    'adm.board.block': '차단',
    'adm.board.unblock': '차단 해제',
    'adm.board.open': '바로가기',
    'adm.board.demoTag': '데모',
    'adm.board.liveTag': '실데이터',
    'adm.board.reason': '신고 누적 · 운영 정책 위반',
    'adm.board.count': '표시 {n} / 전체 {total}건',
    'adm.more': '더 보기 ({n})',
    'adm.board.blockedCount': '차단 {n}건',
    'adm.board.people': '{n}명',
    'adm.board.expired': '만료',

    'adm.cs.title': 'CS·환불 문의함',
    'adm.cs.search': '티켓 ID·제목·본문 검색',
    'adm.cs.st.open': '대기',
    'adm.cs.st.done': '처리완료',
    'adm.cs.type.refund': '환불 요청',
    'adm.cs.type.link': '링크 분실',
    'adm.cs.type.lang': '언어·표기',
    'adm.cs.type.etc': '기타',
    'adm.cs.detail': '문의 상세',
    'adm.cs.memo': '처리 메모',
    'adm.cs.memoPh': '처리 내용을 남겨 주세요',
    'adm.cs.save': '메모 저장',
    'adm.cs.complete': '처리완료',
    'adm.cs.reopen': '대기로 되돌리기',
    'adm.cs.open': '상세·메모',
    'adm.cs.count': '표시 {n} / 전체 {total}건',
    'adm.cs.openCount': '대기 {n}건',
    'adm.cs.noMemo': '메모 없음',
    'adm.cs.memoSaved': '메모를 저장했어요.',
    'adm.cs.statusDone': '처리완료로 바꿨어요.',
    'adm.cs.statusOpen': '대기로 되돌렸어요.',
    'adm.cs.savedTo': '저장',

    'adm.stats.trend': '일별 생성·선물 공개·유료 전환 (14일)',
    'adm.stats.xlsx': '.xlsx 다운로드 (7시트)',
    'adm.stats.created': '보드 생성',
    'adm.stats.revealed': '선물 공개',
    'adm.stats.paid': '유료 전환',
    'adm.stats.locale': '언어·지역 비중',
    'adm.stats.kr': '한국어 보드',
    'adm.stats.en': '영어 보드',
    'adm.stats.other': 'USD 결제 비중',
    'adm.stats.plan': '플랜·통화 구성',
    'adm.stats.conv': '무료 → 유료 전환율',
    'adm.stats.singleCnt': '단건 판매',
    'adm.stats.teamCnt': '팀 구독',
    'adm.stats.revUsd': 'USD 매출',
    'adm.stats.export': '내보내기 안내',
    'adm.stats.exportBody': '내려받는 파일에는 요약 · 결제내역 · 보드현황 · CS문의 · 통계추이 · 운영로그 · 목적관리 7개 시트가 들어갑니다. 현재 화면의 검색·필터와 무관하게 전체 데이터를 내보내며, 모든 셀은 UTF-8로 저장되어 한글이 깨지지 않습니다.',

    'adm.audit.title': '운영·감사 로그',
    'adm.audit.sub': '로그인·환불·차단·CS·다운로드 등 모든 운영 행위가 즉시 기록됩니다.',
    'adm.audit.search': '대상 ID·내용 검색',
    'adm.audit.allAcc': '전체 계정',
    'adm.audit.allAct': '전체 행위',
    'adm.audit.note': '최근 500건까지 이 기기에 보관됩니다.',
    'adm.audit.count': '표시 {n} / 전체 {total}건',

    'adm.receipt.title': '영수증',
    'adm.receipt.copy': '주문번호 복사',
    'adm.receipt.txn': '주문번호',
    'adm.receipt.date': '결제일시',
    'adm.receipt.plan': '상품',
    'adm.receipt.amount': '결제 금액',
    'adm.receipt.method': '결제수단',
    'adm.receipt.status': '상태',
    'adm.receipt.board': '보드 ID',
    'adm.receipt.seller': '판매자',
    'adm.receipt.sellerVal': 'Paddle (Merchant of Record)',
    'adm.receipt.total': '합계',
    'adm.receipt.note': '본 영수증은 리허설 화면입니다. 실제 서비스에서는 Paddle이 발행한 영수증이 이메일로 전송됩니다.',

    'adm.role.admin': '관리자',
    'adm.role.cs': 'CS 담당',
    'adm.copied': '복사했어요',

    'adm.act.LOGIN_OK': '로그인 성공',
    'adm.act.LOGIN_FAIL': '로그인 실패',
    'adm.act.LOGOUT': '로그아웃',
    'adm.act.REFUND': '환불 처리',
    'adm.act.BOARD_BLOCK': '보드 차단',
    'adm.act.BOARD_UNBLOCK': '차단 해제',
    'adm.act.CS_STATUS': 'CS 상태 변경',
    'adm.act.CS_NOTE': 'CS 메모',
    'adm.act.XLSX_DOWNLOAD': '엑셀 다운로드',
    'adm.act.RECEIPT_VIEW': '영수증 열람',
    'adm.act.DATA_RESET': '데이터 초기화',
    'adm.act.PURPOSE_ADD': '목적 추가',
    'adm.act.PURPOSE_EDIT': '목적 수정',
    'adm.act.PURPOSE_TOGGLE': '목적 활성 변경',
    'adm.act.PURPOSE_ORDER': '목적 순서 변경',
    'adm.act.PURPOSE_DELETE': '목적 삭제',

    'adm.purpose.title': '목적 목록',
    'adm.purpose.pageTitle': '축하 목적 관리',
    'adm.purpose.sub': '보드 생성 화면의 축하 목적 칩을 관리합니다. 저장하면 new.html의 칩 목록에 그대로 반영됩니다.',
    'adm.purpose.add': '새 목적 추가',
    'adm.purpose.addTitle': '새 축하 목적',
    'adm.purpose.editTitle': '축하 목적 수정',
    'adm.purpose.koPh': '예: 승진',
    'adm.purpose.enPh': 'e.g. Promotion',
    'adm.purpose.keyNote': '키(ID)는 저장 후 자동으로 만들어지며, 보드 데이터에 그대로 남습니다.',
    'adm.purpose.storage': '저장 위치 · localStorage clapo_purposes_v1',
    'adm.purpose.count': '기본 {base} · 커스텀 {custom} · 활성 {active}/{total}',
    'adm.purpose.active': '활성',
    'adm.purpose.inactive': '비활성',
    'adm.purpose.edit': '수정',
    'adm.purpose.delete': '삭제',
    'adm.purpose.base': '기본',
    'adm.purpose.lock': '기본 {n}종은 삭제할 수 없어요. 비활성으로 숨길 수 있습니다.',
    'adm.purpose.moveUp': '위로',
    'adm.purpose.moveDown': '아래로',
    'adm.purpose.errEmpty': '한국어명과 영문명 중 하나는 꼭 입력해 주세요.',
    'adm.purpose.added': '축하 목적을 추가했어요.',
    'adm.purpose.edited': '축하 목적을 수정했어요.',
    'adm.purpose.deleted': '축하 목적을 삭제했어요.',
    'adm.purpose.toggledOn': '활성으로 바꿨어요.',
    'adm.purpose.toggledOff': '비활성으로 바꿨어요.',
    'adm.purpose.confirmDeleteTitle': '이 축하 목적을 삭제할까요?',
    'adm.purpose.confirmDeleteBody': '「{name}」 · 이미 만들어진 보드의 목적 값은 그대로 남지만, 새 보드에서는 고를 수 없게 됩니다.',

    'adm.confirm.refundTitle': '이 결제를 환불 처리할까요?',
    'adm.confirm.refundBody': '{txn} · {amount} · {plan}. 모의 상태 전환이며 결제 취소·정산은 일어나지 않습니다.',
    'adm.confirm.blockTitle': '이 보드를 비공개 차단할까요?',
    'adm.confirm.blockBody': '{id} · 차단하면 참여 링크가 닫히고 공개 목록에서 사라집니다. 언제든 해제할 수 있습니다.',
    'adm.confirm.unblockTitle': '차단을 해제할까요?',
    'adm.confirm.unblockBody': '{id} · 다시 공개 상태로 돌아갑니다.',
    'adm.confirm.resetTitle': '리허설 데이터를 초기화할까요?',
    'adm.confirm.resetBody': '이 브라우저에 저장된 데모 보드·결제·CS·운영 로그를 새로 만듭니다. 실제 보드 데이터는 지우지 않습니다.',
    'adm.confirm.ok': '확인',
    'adm.confirm.cancel': '취소',

    'adm.toast.refunded': '환불완료로 바꿨어요.',
    'adm.toast.blocked': '보드를 비공개 차단했어요.',
    'adm.toast.unblocked': '차단을 해제했어요.',
    'adm.toast.xlsx': '엑셀 6시트를 내려받았어요.',
    'adm.toast.reset': '리허설 데이터를 새로 만들었어요.',
    'adm.toast.login': '{id} 계정으로 로그인했어요.',
    'adm.toast.logout': '로그아웃했어요.',
    'adm.toast.failed': '처리에 실패했어요. 다시 시도해 주세요.',

    'occ.wedding': '결혼',
    'occ.baby': '출산',
    'occ.graduation': '합격·졸업',
    'occ.anniversary': '기념일',
    'adm.amount.krw': '₩{v}',
    'adm.unit.cards': '{n}장',
    'adm.unit.people': '{n}명',
    'adm.unit.count': '{n}건',
    'adm.chart.days': '{n}일'
  };

  var EN = {
    'adm.login.badge': 'STAFF ONLY',
    'adm.login.title': 'CLAPO Operations Console',
    'adm.login.sub': 'Payments, boards, CS and audit logs in one place. Accounts are held by the operations team only.',
    'adm.login.id': 'Admin ID',
    'adm.login.idPh': 'Operator ID',
    'adm.login.pw': 'Password',
    'adm.login.pwPh': 'Password',
    'adm.login.submit': 'Sign in',
    'adm.login.demo': 'Demo accounts — tap to fill',
    'adm.login.demoAdmin': 'admin · Admin',
    'adm.login.demoCs': 'cs · CS agent',
    'adm.login.foot': 'Your password is used only on this screen and is never stored. Every sign-in attempt is written to the audit log.',
    'adm.err.idRequired': 'Please enter your admin ID.',
    'adm.err.pwRequired': 'Please enter your password.',
    'adm.err.invalid': 'The ID or password is incorrect. Check the demo accounts below.',
    'adm.err.throttle': 'Too many attempts. Please try again shortly.',

    'adm.env.title': 'Rehearsal mode',
    'adm.env.body': 'localStorage + demo merge · live once Supabase/Paddle is connected',
    'adm.nav.group': 'OPERATIONS',
    'adm.nav.group2': 'ANALYTICS',
    'adm.nav.dashboard': 'Dashboard',
    'adm.nav.payments': 'Payments & revenue',
    'adm.nav.boards': 'Boards & reports',
    'adm.nav.purposes': 'Occasion manager',
    'adm.nav.cs': 'CS & refunds',
    'adm.nav.stats': 'Stats & export',
    'adm.nav.audit': 'Audit log',
    'adm.nav.affiliates': 'Gift & affiliate matches',
    'adm.nav.b2b': 'B2B inquiries & setup',
    'adm.logout': 'Sign out',
    'adm.reset': 'Reset rehearsal data',
    'adm.chip.rehearsal': 'Rehearsal',
    'adm.note.strong': 'Local rehearsal mode',
    'adm.note.body': 'This screen merges boards and payments stored in this browser with global demo data. Connect Supabase/Paddle to see live figures.',
    'adm.footer': 'CLAPO operations console · rehearsal mode · accounts held by the operations team.',

    'adm.sub.dashboard': "Today's payments, boards and CS at a glance.",
    'adm.sub.payments': 'Manage payments and refunds per Paddle transaction.',
    'adm.sub.boards': 'Search every board and block reported ones privately.',
    'adm.sub.cs': 'Handle refund, lost-link and language requests sent to support@clapo.io.',
    'adm.sub.stats': 'Daily trends, plan and currency mix, exported as a seven-sheet workbook.',
    'adm.sub.audit': 'Every operational action traced with time, account and target.',
    'adm.sub.affiliates': 'Manage per-occasion gift picks and affiliate links. Changes appear immediately in the P5/P6 slots.',
    'adm.sub.b2b': 'Review corporate event inquiries, change status, and set logo, brand color and welcome copy in three minutes.',
    'adm.aff.title': '🎁 Gift & affiliate matches',
    'adm.aff.sub': 'Occasion-based gift picks shown under P5 (right after packing) and P6 (last reveal screen).',
    'adm.b2b.title': '🏢 B2B inquiries & setup',
    'adm.b2b.sub': 'Inquiries that came through the four-step corporate event form in the Korean footer. Size is captured instead of price.',
    'adm.b2b.col.pkg': 'Scale',
    'adm.sub.purposes': 'Add, edit, reorder and switch on/off the occasion chips shown when a board is created.',

    'adm.kpi.boards': 'Total boards',
    'adm.kpi.paid': 'Paid conversions',
    'adm.kpi.revenue': 'Estimated revenue',
    'adm.kpi.open': 'Open refunds & CS',
    'adm.kpi.openUnit': 'open',
    'adm.kpi.boardsSub': 'live {live} · demo {demo}',
    'adm.kpi.paidSub': 'single {single} · team {team} · conversion {rate}',
    'adm.kpi.revenueSub': 'USD {usd} · refunded {refund}',
    'adm.kpi.openSub': 'refund requests {refund} · other {etc}',

    'adm.dash.recentPay': 'Recent payments',
    'adm.dash.all': 'View all',
    'adm.dash.funnel': 'Conversion funnel (14 days)',
    'adm.dash.avgDay': 'Daily boards',
    'adm.dash.krShare': 'KO share',
    'adm.dash.teamShare': 'Team share',
    'adm.dash.xlsx': 'Download .xlsx',
    'adm.dash.goCs': 'Handle CS',
    'adm.dash.recentLog': 'Recent audit log',
    'adm.dash.noPay': 'No payments yet.',
    'adm.dash.noLog': 'No audit entries yet.',
    'adm.funnel.created': 'Boards',
    'adm.funnel.revealed': 'Reveals',
    'adm.funnel.paid': 'Paid',

    'adm.pay.title': 'Payments & revenue',
    'adm.pay.sub': 'Paddle transaction level · refunds are simulated state changes.',
    'adm.pay.search': 'Search transaction or board ID',
    'adm.pay.st.paid': 'Paid',
    'adm.pay.st.refunded': 'Refunded',
    'adm.pay.st.failed': 'Failed',
    'adm.f.all': 'All statuses',
    'adm.f.allPlan': 'All plans',
    'adm.f.allVis': 'All states',
    'adm.f.allType': 'All types',
    'adm.f.none': 'Nothing matches these filters.',
    'adm.f.clear': 'Clear filters',
    'adm.plan.free': 'Free',
    'adm.plan.single': 'Pass',
    'adm.plan.team': 'Team',
    'adm.plan.singleFull': 'One-time pass',
    'adm.plan.teamFull': 'Team plan',
    'adm.method.kakao': 'KakaoPay',
    'adm.method.naver': 'NaverPay',
    'adm.method.card': 'Card',
    'adm.method.paddle': 'Paddle',

    'adm.t.txn': 'Transaction',
    'adm.t.date': 'Paid at',
    'adm.t.plan': 'Plan',
    'adm.t.amount': 'Currency / amount',
    'adm.t.method': 'Method',
    'adm.t.status': 'Status',
    'adm.t.actions': 'Actions',
    'adm.t.board': 'Board',
    'adm.t.organizer': 'Organizer',
    'adm.t.people': 'Contributors',
    'adm.t.created': 'Created',
    'adm.t.ticket': 'Ticket',
    'adm.t.order': 'Order',
    'adm.t.emoji': 'Emoji',
    'adm.t.ko': 'Korean',
    'adm.t.en': 'English',
    'adm.t.key': 'Key (ID)',
    'adm.t.active': 'Active',
    'adm.t.received': 'Received',
    'adm.t.type': 'Type',
    'adm.t.time': 'Time',
    'adm.t.account': 'Account',
    'adm.t.action': 'Action',
    'adm.t.target': 'Target',
    'adm.t.detail': 'Change',

    'adm.board.title': 'Boards & reports',
    'adm.board.sub': 'Reported boards are blocked privately, closing the share link.',
    'adm.board.search': 'Search board ID, title or organizer',
    'adm.board.public': 'Public',
    'adm.board.blocked': 'Blocked',
    'adm.board.block': 'Block',
    'adm.board.unblock': 'Unblock',
    'adm.board.open': 'Open',
    'adm.board.demoTag': 'Demo',
    'adm.board.liveTag': 'Live',
    'adm.board.reason': 'Reports · policy violation',
    'adm.board.count': '{n} of {total} shown',
    'adm.more': 'Show more ({n})',
    'adm.board.blockedCount': '{n} blocked',
    'adm.board.people': '{n}',
    'adm.board.expired': 'Expired',

    'adm.cs.title': 'CS & refunds',
    'adm.cs.search': 'Search ticket ID, subject or body',
    'adm.cs.st.open': 'Open',
    'adm.cs.st.done': 'Done',
    'adm.cs.type.refund': 'Refund',
    'adm.cs.type.link': 'Lost link',
    'adm.cs.type.lang': 'Language',
    'adm.cs.type.etc': 'Other',
    'adm.cs.detail': 'Ticket detail',
    'adm.cs.memo': 'Internal note',
    'adm.cs.memoPh': 'What did you do about it?',
    'adm.cs.save': 'Save note',
    'adm.cs.complete': 'Mark done',
    'adm.cs.reopen': 'Reopen',
    'adm.cs.open': 'Detail / note',
    'adm.cs.count': '{n} of {total} shown',
    'adm.cs.openCount': '{n} open',
    'adm.cs.noMemo': 'No note',
    'adm.cs.memoSaved': 'Note saved.',
    'adm.cs.statusDone': 'Marked as done.',
    'adm.cs.statusOpen': 'Reopened.',
    'adm.cs.savedTo': 'Saved',

    'adm.stats.trend': 'Daily boards, reveals and paid conversions (14 days)',
    'adm.stats.xlsx': 'Download .xlsx (7 sheets)',
    'adm.stats.created': 'Boards created',
    'adm.stats.revealed': 'Reveals',
    'adm.stats.paid': 'Paid',
    'adm.stats.locale': 'Language & region mix',
    'adm.stats.kr': 'Korean boards',
    'adm.stats.en': 'English boards',
    'adm.stats.other': 'USD payment share',
    'adm.stats.plan': 'Plan & currency mix',
    'adm.stats.conv': 'Free → paid conversion',
    'adm.stats.singleCnt': 'Pass sales',
    'adm.stats.teamCnt': 'Team plans',
    'adm.stats.revUsd': 'USD revenue',
    'adm.stats.export': 'About the export',
    'adm.stats.exportBody': 'The workbook contains seven sheets: Summary, Payments, Boards, CS tickets, Daily trend, Audit log and Occasions. It always exports the full dataset regardless of on-screen filters, and every cell is stored as UTF-8 so Korean text stays intact.',

    'adm.audit.title': 'Audit log',
    'adm.audit.sub': 'Sign-ins, refunds, blocks, CS changes and downloads are recorded immediately.',
    'adm.audit.search': 'Search target or detail',
    'adm.audit.allAcc': 'All accounts',
    'adm.audit.allAct': 'All actions',
    'adm.audit.note': 'The most recent 500 entries are kept on this device.',
    'adm.audit.count': '{n} of {total} shown',

    'adm.receipt.title': 'Receipt',
    'adm.receipt.copy': 'Copy transaction ID',
    'adm.receipt.txn': 'Transaction',
    'adm.receipt.date': 'Paid at',
    'adm.receipt.plan': 'Item',
    'adm.receipt.amount': 'Amount',
    'adm.receipt.method': 'Method',
    'adm.receipt.status': 'Status',
    'adm.receipt.board': 'Board ID',
    'adm.receipt.seller': 'Seller',
    'adm.receipt.sellerVal': 'Paddle (Merchant of Record)',
    'adm.receipt.total': 'Total',
    'adm.receipt.note': 'This receipt is a rehearsal view. In production Paddle issues the receipt by email.',

    'adm.role.admin': 'Admin',
    'adm.role.cs': 'CS agent',
    'adm.copied': 'Copied',

    'adm.act.LOGIN_OK': 'Sign-in',
    'adm.act.LOGIN_FAIL': 'Sign-in failed',
    'adm.act.LOGOUT': 'Sign-out',
    'adm.act.REFUND': 'Refund',
    'adm.act.BOARD_BLOCK': 'Board blocked',
    'adm.act.BOARD_UNBLOCK': 'Block cleared',
    'adm.act.CS_STATUS': 'CS status',
    'adm.act.CS_NOTE': 'CS note',
    'adm.act.XLSX_DOWNLOAD': 'XLSX export',
    'adm.act.RECEIPT_VIEW': 'Receipt viewed',
    'adm.act.DATA_RESET': 'Data reset',
    'adm.act.PURPOSE_ADD': 'Occasion added',
    'adm.act.PURPOSE_EDIT': 'Occasion edited',
    'adm.act.PURPOSE_TOGGLE': 'Occasion toggled',
    'adm.act.PURPOSE_ORDER': 'Occasion reordered',
    'adm.act.PURPOSE_DELETE': 'Occasion deleted',

    'adm.purpose.title': 'Occasion list',
    'adm.purpose.pageTitle': 'Occasion manager',
    'adm.purpose.sub': 'Manage the celebration chips shown when a board is created. Saved changes appear in new.html.',
    'adm.purpose.add': 'Add occasion',
    'adm.purpose.addTitle': 'New occasion',
    'adm.purpose.editTitle': 'Edit occasion',
    'adm.purpose.koPh': 'e.g. 승진',
    'adm.purpose.enPh': 'e.g. Promotion',
    'adm.purpose.keyNote': 'The key (ID) is generated on save and stays on every board created with it.',
    'adm.purpose.storage': 'Stored in localStorage · clapo_purposes_v1',
    'adm.purpose.count': '{base} default · {custom} custom · {active}/{total} active',
    'adm.purpose.active': 'Active',
    'adm.purpose.inactive': 'Hidden',
    'adm.purpose.edit': 'Edit',
    'adm.purpose.delete': 'Delete',
    'adm.purpose.base': 'Default',
    'adm.purpose.lock': 'The {n} defaults cannot be deleted. Switch them off instead.',
    'adm.purpose.moveUp': 'Move up',
    'adm.purpose.moveDown': 'Move down',
    'adm.purpose.errEmpty': 'Enter at least one name (Korean or English).',
    'adm.purpose.added': 'Occasion added.',
    'adm.purpose.edited': 'Occasion updated.',
    'adm.purpose.deleted': 'Occasion deleted.',
    'adm.purpose.toggledOn': 'Switched on.',
    'adm.purpose.toggledOff': 'Switched off.',
    'adm.purpose.confirmDeleteTitle': 'Delete this occasion?',
    'adm.purpose.confirmDeleteBody': '“{name}” · Existing boards keep their value, but it can no longer be chosen on new boards.',

    'occ.wedding': 'wedding',
    'occ.baby': 'new baby',
    'occ.graduation': 'graduation',
    'occ.anniversary': 'anniversary',
    'adm.amount.krw': '₩{v}',

    'adm.confirm.refundTitle': 'Refund this payment?',
    'adm.confirm.refundBody': '{txn} · {amount} · {plan}. This is a simulated state change — no money moves.',
    'adm.confirm.blockTitle': 'Block this board privately?',
    'adm.confirm.blockBody': '{id} · The share link closes and the board leaves public lists. You can unblock any time.',
    'adm.confirm.unblockTitle': 'Clear the block?',
    'adm.confirm.unblockBody': '{id} · The board becomes public again.',
    'adm.confirm.resetTitle': 'Reset rehearsal data?',
    'adm.confirm.resetBody': 'Rebuilds the demo boards, payments, tickets and audit log stored in this browser. Real boards are untouched.',
    'adm.confirm.ok': 'Confirm',
    'adm.confirm.cancel': 'Cancel',

    'adm.toast.refunded': 'Marked as refunded.',
    'adm.toast.blocked': 'Board blocked.',
    'adm.toast.unblocked': 'Block cleared.',
    'adm.toast.xlsx': 'Downloaded the six-sheet workbook.',
    'adm.toast.reset': 'Rehearsal data rebuilt.',
    'adm.toast.login': 'Signed in as {id}.',
    'adm.toast.logout': 'Signed out.',
    'adm.toast.failed': "That didn't work. Please try again.",

    'adm.amount.krw': '₩{v}',
    'adm.unit.cards': '{n}',
    'adm.unit.people': '{n}',
    'adm.unit.count': '{n}',
    'adm.chart.days': '{n} days'
  };

  Object.keys(KO).forEach(function (k) {
    I.DICT.ko[k] = KO[k];
    if (!EN[k]) I.DICT.en[k] = KO[k];
  });
  Object.keys(EN).forEach(function (k) { I.DICT.en[k] = EN[k]; });

  /* ─────────────────────────── 아이콘 ─────────────────────────── */
  var ICONS = {
    grid: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></svg>',
    board: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9.5h18M9.5 9.5V20"/></svg>',
    inbox: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13h4l1.5 3h7L17 13h4"/><path d="M5 5h14l2 8v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4z"/></svg>',
    chart: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    log: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16M4 12h10M4 19h13"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>',
    globe: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9S14.5 18.3 12 21c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>',
    card: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19"/></svg>',
    book: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h7v16H4zM13 4h7v16h-7z"/></svg>',
    gift: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12v9H4v-9M2 8h20v4H2zM12 8v13"/><path d="M12 8S9.5 3 7 4.5 8 8 12 8s5-3.5 5-3.5S14.5 3 12 8"/></svg>',
    building: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M15 9h3a2 2 0 0 1 2 2v10M2 21h20"/><path d="M8 7h3M8 11h3M8 15h3"/></svg>',
    bell: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7z"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/></svg>'
  };
  function iconOf(n) { return ICONS[n] || C.icon(n) || ''; }

  /* ─────────────────────────── 상태 저장 ─────────────────────────── */
  var AKEY = 'clapo.admin.v1';
  var SKEY = 'clapo.admin.session';
  var ACCOUNTS = {
    admin: { pw: 'clapo2026', role: 'admin', label: 'admin' },
    cs: { pw: 'cs2026', role: 'cs', label: 'cs' }
  };
  var PLAN_PRICE = { single: { KRW: 4900, USD: 6.99 }, team: { KRW: 29000, USD: 24 } };

  var state = null;
  var session = null;
  var view = {
    panel: 'dashboard',
    pay: { q: '', status: 'all', plan: 'all' },
    board: { q: '', plan: 'all', vis: 'all', limit: 20 },
    cs: { q: '', status: 'all', type: 'all' },
    audit: { q: '', account: 'all', action: 'all', limit: 25 }
  };

  function safeJSON(raw, fallback) {
    try { var v = JSON.parse(raw); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function save() {
    try { localStorage.setItem(AKEY, JSON.stringify(state)); } catch (e) {}
  }

  /* ─────────────────────── 데모 데이터 생성 ─────────────────────── */
  function seed32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function tok(rnd, len) {
    var AB = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < len; i++) s += AB[Math.floor(rnd() * AB.length)];
    return s;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function fmtDate(iso) {
    var d = new Date(iso);
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function fmtDateTime(iso) {
    var d = new Date(iso);
    return ymd(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fmtShortDT(iso) {
    var d = new Date(iso);
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  var KO_NAMES = ['지훈', '민수', '서연', '현우', '지아', '도윤', '하윤', '준서', '예린', '시우', '나연', '태윤', '수아', '건우', '다인', '은우'];
  var EN_NAMES = ['Alex', 'Maya', 'Daniel', 'Sofia', 'Liam', 'Emma', 'Noah', 'Olivia', 'Ethan', 'Chloe', 'Lucas', 'Hana'];
  var OCCASIONS = ['promotion', 'farewell', 'birthday', 'thanks', 'welcome'];
  var METHODS_KR = ['kakao', 'kakao', 'naver', 'card', 'paddle'];
  var METHODS_EN = ['card', 'card', 'paddle', 'paddle'];

  function buildSeed() {
    var rnd = seed32(20261206);
    var now = new Date();
    var boards = [];
    var payments = [];
    var ticketSubjects = {
      refund: [
        { s: '결제 취소·환불 요청드립니다', b: '어제 단건 패스로 결제했는데 받는 분이 이미 선물을 열어버렸어요. 그래도 환불이 가능한지 궁금합니다. 주문번호는 함께 보냅니다.' },
        { s: '중복 결제가 된 것 같아요', b: '카카오페이로 두 번 결제된 것 같습니다. 같은 보드에 결제가 2건 찍혀 있어요. 확인 부탁드립니다.' },
        { s: 'Refund request — wrong plan', b: 'I meant to buy the one-time pass but the team plan was charged. Could you refund the difference?' }
      ],
      link: [
        { s: '관리자 링크를 잃어버렸어요', b: '보드를 만든 휴대폰을 바꿨는데 관리자 링크가 사라졌습니다. 다시 받을 수 있을까요?' },
        { s: '참여 링크가 만료됐다고 나옵니다', b: '단톡방에 뿌린 링크를 누르면 만료됐다고 나와요. 보관 기간이 지난 걸까요?' }
      ],
      lang: [
        { s: '영어 선물 화면에서 날짜 표기가 어색해요', b: 'EN으로 보면 날짜가 12/06/2026으로 나오는데 미국식인지 영국식인지 헷갈립니다.' },
        { s: '회사 로고 위치 문의', b: '팀 구독에서 회사 로고를 넣으면 선물 첫 화면 상단에 나오나요? 위치를 알고 싶습니다.' }
      ],
      etc: [
        { s: '사진이 세로로 돌아가 보여요', b: '아이폰으로 찍은 사진을 올렸는데 선물 화면에서 옆으로 누워 있습니다.' },
        { s: 'PDF 저장이 안 됩니다', b: '기념 PDF 버튼을 눌러도 인쇄 창이 안 열려요. 사파리입니다.' }
      ]
    };

    for (var i = 0; i < 46; i++) {
      var isEn = rnd() < 0.38;
      var name = isEn ? EN_NAMES[Math.floor(rnd() * EN_NAMES.length)] : KO_NAMES[Math.floor(rnd() * KO_NAMES.length)];
      var organizer = isEn ? EN_NAMES[Math.floor(rnd() * EN_NAMES.length)] : KO_NAMES[Math.floor(rnd() * KO_NAMES.length)];
      var occasion = OCCASIONS[Math.floor(rnd() * OCCASIONS.length)];
      var dayOff = Math.floor(Math.pow(rnd(), 1.35) * 14);
      var created = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOff, 8 + Math.floor(rnd() * 15), Math.floor(rnd() * 60));
      if (created.getTime() > now.getTime()) created = new Date(now.getTime() - 1000 * 60 * (20 + i));
      var paid = rnd() < 0.25;
      var plan = paid ? (rnd() < 0.68 ? 'single' : 'team') : 'free';
      var status = paid ? (rnd() < 0.45 ? 'revealed' : 'packed') : (rnd() < 0.3 ? 'revealed' : 'collecting');
      var people = paid ? 6 + Math.floor(rnd() * 26) : 2 + Math.floor(rnd() * 9);
      var id = tok(rnd, 22);
      var revealedAt = null;
      if (status === 'revealed') {
        revealedAt = new Date(created.getTime() + (3 + Math.floor(rnd() * 40)) * 3600000).toISOString();
      }
      boards.push({
        id: id,
        recipient: name,
        organizer: organizer,
        occasion: occasion,
        people: people,
        plan: plan,
        status: status,
        locale: isEn ? 'en' : 'ko',
        createdAt: created.toISOString(),
        revealedAt: revealedAt,
        demo: true
      });

      if (paid) {
        var currency = isEn ? (rnd() < 0.86 ? 'USD' : 'KRW') : (rnd() < 0.92 ? 'KRW' : 'USD');
        var method = currency === 'KRW'
          ? METHODS_KR[Math.floor(rnd() * METHODS_KR.length)]
          : METHODS_EN[Math.floor(rnd() * METHODS_EN.length)];
        var at = new Date(created.getTime() + (5 + Math.floor(rnd() * 25)) * 60000);
        payments.push({
          id: 'txn_' + tok(rnd, 20).toLowerCase(),
          at: at.toISOString(),
          plan: plan,
          currency: currency,
          amount: PLAN_PRICE[plan][currency],
          method: method,
          status: 'paid',
          board: id
        });
      }
    }

    /* 직접 입력 목적(커스텀) 샘플 2건 — 어드민 보드 목록에서 라벨 그대로 노출 */
    if (boards[7]) { boards[7].occasion = 'custom'; boards[7].purposeLabel = '결혼'; boards[7].purposeLabelEn = 'Wedding'; }
    if (boards[19]) { boards[19].occasion = 'custom'; boards[19].purposeLabel = '합격 기원'; boards[19].purposeLabelEn = 'Exam luck'; }

    /* 실패 결제 2건 */
    for (var f = 0; f < 2; f++) {
      var fb = boards[Math.floor(rnd() * boards.length)];
      payments.push({
        id: 'txn_' + tok(rnd, 20).toLowerCase(),
        at: new Date(new Date(fb.createdAt).getTime() + 9 * 60000).toISOString(),
        plan: 'single',
        currency: f === 0 ? 'KRW' : 'USD',
        amount: PLAN_PRICE.single[f === 0 ? 'KRW' : 'USD'],
        method: f === 0 ? 'kakao' : 'card',
        status: 'failed',
        board: fb.id
      });
    }

    payments.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });

    /* 환불 완료 1건 (모의) */
    var refundable = payments.filter(function (p) { return p.status === 'paid'; })[0];
    var payStatus = {};
    if (refundable) payStatus[refundable.id] = 'refunded';

    /* CS 티켓 9건 */
    var tickets = [];
    var types = ['refund', 'refund', 'refund', 'link', 'link', 'lang', 'lang', 'etc', 'etc'];
    for (var k = 0; k < types.length; k++) {
      var type = types[k];
      var pool = ticketSubjects[type];
      var pick = pool[k % pool.length];
      var tAt = new Date(now.getTime() - (6 + Math.floor(rnd() * 250)) * 3600000);
      var paidOne = payments[Math.floor(rnd() * payments.length)];
      var open = k < 4;
      tickets.push({
        id: 'CS-2026-' + (1041 + k),
        at: tAt.toISOString(),
        type: type,
        subject: pick.s,
        body: pick.b,
        from: type === 'refund' ? 'support+' + (100 + k) + '@clapo.io' : 'support@clapo.io',
        status: open ? 'open' : 'done',
        memo: open ? '' : (type === 'refund' ? '환불 정책 안내 후 처리 완료' : '안내 메일 발송'),
        order: (type === 'refund' && paidOne) ? paidOne.id : ''
      });
    }
    tickets.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });

    /* 차단된 보드 3건 */
    var blockIds = [boards[3].id, boards[11].id, boards[27].id];
    var blocks = {};
    blockIds.forEach(function (id) { blocks[id] = true; });

    /* 초기 감사 로그 */
    var audit = [];
    var seq = 1;
    function addLog(minutesAgo, account, action, target, detail) {
      audit.push({
        seq: seq++,
        at: new Date(now.getTime() - minutesAgo * 60000).toISOString(),
        account: account,
        action: action,
        target: target,
        detail: detail
      });
    }
    addLog(2880, 'admin', 'LOGIN_OK', 'admin', '관리자 권한 세션 시작');
    addLog(2810, 'admin', 'BOARD_BLOCK', blockIds[0], '신고 3건 · 음란 이미지 · 비공개 차단');
    addLog(2755, 'cs', 'LOGIN_OK', 'cs', 'CS 담당 세션 시작');
    addLog(2700, 'cs', 'CS_STATUS', tickets[8].id, '대기 → 처리완료');
    addLog(2410, 'admin', 'XLSX_DOWNLOAD', 'clapo-admin-20261205-0912.xlsx', '6시트 · 결제 11건 내보내기');
    addLog(1980, 'cs', 'CS_NOTE', tickets[7].id, '안내 메일 발송 · 재문의 대기');
    addLog(1520, 'admin', 'RECEIPT_VIEW', payments[0] ? payments[0].id : 'txn_demo', '영수증 열람');
    addLog(1140, 'unknown', 'LOGIN_FAIL', 'admin', '아이디 "admin" · 비밀번호 불일치');
    addLog(1138, 'admin', 'LOGIN_OK', 'admin', '관리자 권한 세션 시작');
    addLog(960, 'admin', 'REFUND', refundable ? refundable.id : 'txn_demo', '환불 정책 확인 후 전액 환불');
    addLog(720, 'admin', 'BOARD_UNBLOCK', blockIds[2], '이의 제기 수용 · 차단 해제');
    addLog(430, 'cs', 'CS_STATUS', tickets[5].id, '대기 → 처리완료');
    addLog(180, 'cs', 'LOGIN_OK', 'cs', 'CS 담당 세션 시작');
    audit.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });

    return {
      v: 1,
      created: now.toISOString(),
      demoBoards: boards,
      payments: payments,
      payStatus: payStatus,
      payStatusAt: refundable ? (function () { var o = {}; o[refundable.id] = new Date(now.getTime() - 960 * 60000).toISOString(); return o; })() : {},
      tickets: tickets,
      boardBlocks: blocks,
      audit: audit,
      seq: seq
    };
  }

  function loadState() {
    var raw = null;
    try { raw = localStorage.getItem(AKEY); } catch (e) {}
    var parsed = raw ? safeJSON(raw, null) : null;
    if (!parsed || parsed.v !== 1 || !parsed.demoBoards) {
      parsed = buildSeed();
      state = parsed;
      save();
      return parsed;
    }
    if (!parsed.payStatus) parsed.payStatus = {};
    if (!parsed.payStatusAt) parsed.payStatusAt = {};
    if (!parsed.boardBlocks) parsed.boardBlocks = {};
    if (!parsed.tickets) parsed.tickets = [];
    if (!parsed.audit) parsed.audit = [];
    if (!parsed.seq) parsed.seq = parsed.audit.length + 1;
    state = parsed;   /* V2 수정: 기존 상태를 다시 열 때 state 가 null 로 남아 대시보드가 깨지던 문제 */
    return parsed;
  }

  /* ─────────────────────── 실제 보드(localStorage) ─────────────────────── */
  function readLiveBoards() {
    var db = null;
    try { db = safeJSON(localStorage.getItem('clapo.boards.v1') || '', null); } catch (e) { db = null; }
    if (!db || !db.boards) return [];
    return Object.keys(db.boards).map(function (key) {
      var b = db.boards[key] || {};
      var cards = (b.cards || []).filter(function (c) { return !c.hidden; });
      return {
        id: b.id || key,
        recipient: b.recipient || '(무제)',
        organizer: b.organizer || '-',
        occasion: b.occasion || 'thanks',
        people: cards.length,
        plan: b.plan || 'free',
        status: b.status || 'collecting',
        locale: b.locale || 'ko',
        createdAt: b.createdAt || new Date().toISOString(),
        revealedAt: b.status === 'revealed' ? (b.paidAt || b.createdAt) : null,
        purposeLabel: b.purposeLabel || '',
        purposeLabelEn: b.purposeLabelEn || '',
        demo: false,
        txnId: b.txnId || '',
        paidAt: b.paidAt || null
      };
    });
  }

  function allBoards() {
    var live = readLiveBoards();
    var demo = (state.demoBoards || []).slice();
    return live.concat(demo).map(function (b) {
      var copy = Object.assign({}, b);
      copy.blocked = !!state.boardBlocks[b.id];
      copy.live = !b.demo;
      return copy;
    }).sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
  }

  function allPayments() {
    var demo = (state.payments || []).map(function (p) {
      var c = Object.assign({}, p);
      c.status = state.payStatus[p.id] || p.status;
      c.statusAt = state.payStatusAt[p.id] || null;
      c.live = false;
      return c;
    });
    var live = readLiveBoards().filter(function (b) { return b.plan !== 'free' && b.paidAt; })
      .map(function (b) {
        var id = b.txnId || ('txn_local_' + b.id);
        return {
          id: id,
          at: b.paidAt,
          plan: b.plan,
          currency: 'KRW',
          amount: PLAN_PRICE[b.plan] ? PLAN_PRICE[b.plan].KRW : PLAN_PRICE.single.KRW,
          method: 'paddle',
          status: state.payStatus[id] || 'paid',
          statusAt: state.payStatusAt[id] || null,
          board: b.id,
          live: true
        };
      });
    return demo.concat(live).sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
  }

  /* ─────────────────────── 계산 · 포맷 ─────────────────────── */
  function fmtKrw(n) { return '₩' + Math.round(n).toLocaleString('ko-KR'); }
  function fmtUsd(n) { return '$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function money(currency, amount) { return currency === 'USD' ? fmtUsd(amount) : fmtKrw(amount); }
  function pct(n) { return (Math.round(n * 10) / 10) + '%'; }

  function metrics() {
    var boards = allBoards();
    var payments = allPayments();
    var paidBoards = boards.filter(function (b) { return b.plan !== 'free'; });
    var single = paidBoards.filter(function (b) { return b.plan === 'single'; }).length;
    var team = paidBoards.filter(function (b) { return b.plan === 'team'; }).length;
    var krw = 0, usd = 0, refundKrw = 0, refundUsd = 0;
    payments.forEach(function (p) {
      if (p.status === 'paid') { if (p.currency === 'USD') usd += p.amount; else krw += p.amount; }
      if (p.status === 'refunded') { if (p.currency === 'USD') refundUsd += p.amount; else refundKrw += p.amount; }
    });
    var openTickets = (state.tickets || []).filter(function (t) { return t.status === 'open'; });
    var openRefund = openTickets.filter(function (t) { return t.type === 'refund'; }).length;
    var blocked = boards.filter(function (b) { return b.blocked; }).length;
    return {
      boards: boards,
      payments: payments,
      liveCount: boards.filter(function (b) { return b.live; }).length,
      demoCount: boards.filter(function (b) { return !b.live; }).length,
      paidBoards: paidBoards.length,
      single: single,
      team: team,
      krw: krw,
      usd: usd,
      refundKrw: refundKrw,
      refundUsd: refundUsd,
      openTickets: openTickets,
      openRefund: openRefund,
      blocked: blocked,
      conv: boards.length ? (paidBoards.length / boards.length * 100) : 0
    };
  }

  function dailySeries() {
    var days = [];
    var now = new Date();
    var boards = allBoards();
    var payments = allPayments();
    for (var i = 13; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      days.push({ key: ymd(d), label: (d.getMonth() + 1) + '.' + d.getDate(), date: d, created: 0, revealed: 0, paid: 0, krw: 0, usd: 0, ko: 0, en: 0 });
    }
    var map = {};
    days.forEach(function (d) { map[d.key] = d; });
    boards.forEach(function (b) {
      var ck = ymd(new Date(b.createdAt));
      if (map[ck]) { map[ck].created++; if (b.locale === 'en') map[ck].en++; else map[ck].ko++; }
      if (b.revealedAt) {
        var rk = ymd(new Date(b.revealedAt));
        if (map[rk]) map[rk].revealed++;
      }
    });
    payments.forEach(function (p) {
      if (p.status === 'failed') return;
      var pk = ymd(new Date(p.at));
      if (map[pk]) {
        map[pk].paid++;
        if (p.currency === 'USD') map[pk].usd += p.amount; else map[pk].krw += p.amount;
      }
    });
    return days;
  }

  /* ─────────────────────── 감사 로그 ─────────────────────── */
  function audit(action, target, detail) {
    if (!state) return;
    var acc = session ? session.id : 'unknown';
    state.audit.unshift({
      seq: state.seq++,
      at: new Date().toISOString(),
      account: acc,
      action: action,
      target: target || '',
      detail: detail || ''
    });
    if (state.audit.length > 500) state.audit.length = 500;
    save();
  }

  function lastLog() { return (state.audit || [])[0]; }

  /* ─────────────────── 축하 목적(Occasion Manager) ───────────────────
     new.html 이 같은 키를 읽어 칩을 그립니다.
     localStorage['clapo_purposes_v1'] = [{ id, emoji, ko, en, active, order }] */
  var PKEY = 'clapo_purposes_v1';
  var BASE_PURPOSES = [
    { id: 'promotion', emoji: '🚀', ko: '승진', en: 'Promotion' },
    { id: 'farewell', emoji: '🌿', ko: '퇴사', en: 'Farewell' },
    { id: 'birthday', emoji: '🎂', ko: '생일', en: 'Birthday' },
    { id: 'thanks', emoji: '💐', ko: '감사', en: 'Thank You' },
    { id: 'welcome', emoji: '👋', ko: '신입 환영', en: 'Welcome' },
    { id: 'wedding', emoji: '💍', ko: '결혼', en: 'Wedding' },
    { id: 'baby', emoji: '👶', ko: '출산', en: 'New Baby' },
    { id: 'graduation', emoji: '🎓', ko: '합격·졸업', en: 'Graduation' },
    { id: 'anniversary', emoji: '🥂', ko: '기념일', en: 'Anniversary' }
  ];
  var BASE_IDS = BASE_PURPOSES.map(function (p) { return p.id; });
  var purposes = [];
  var editingPurpose = null;

  function defaultPurposes() {
    return BASE_PURPOSES.map(function (p, i) {
      return { id: p.id, emoji: p.emoji, ko: p.ko, en: p.en, active: true, order: i };
    });
  }
  function writePurposes(arr) {
    try { localStorage.setItem(PKEY, JSON.stringify(arr)); } catch (e) {}
  }
  function loadPurposes() {
    var arr = null;
    try { arr = JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch (e) { arr = null; }
    if (!Array.isArray(arr) || !arr.length) {
      arr = defaultPurposes();
      writePurposes(arr);
    } else {
      var have = {};
      arr.forEach(function (p) { if (p && p.id) have[p.id] = 1; });
      var missing = BASE_PURPOSES.filter(function (p) { return !have[p.id]; });
      if (missing.length) {
        missing.forEach(function (p) {
          arr.push({ id: p.id, emoji: p.emoji, ko: p.ko, en: p.en, active: true, order: arr.length });
        });
        writePurposes(arr);
      }
    }
    purposes = arr.map(function (p, i) {
      return {
        id: String(p.id || ('c_' + i)),
        emoji: p.emoji || '🎉',
        ko: String(p.ko || ''),
        en: String(p.en || ''),
        active: p.active !== false,
        order: typeof p.order === 'number' ? p.order : i
      };
    }).sort(function (a, b) { return a.order - b.order; });
    purposes.forEach(function (p, i) { p.order = i; });
    return purposes;
  }
  function savePurposes() {
    purposes.forEach(function (p, i) { p.order = i; });
    writePurposes(purposes);
  }
  function purposeName(p) { return (I.lang === 'ko' ? p.ko : p.en) || p.ko || p.en || p.id; }
  function isBasePurpose(id) { return BASE_IDS.indexOf(id) !== -1; }

  function renderPurposes() {
    var tbody = document.getElementById('purpose-rows');
    if (!tbody) return;
    tbody.innerHTML = purposes.map(function (p, idx) {
      var base = isBasePurpose(p.id);
      return '<div class="adm-tr" data-id="' + esc(p.id) + '"' + (p.active ? '' : ' style="opacity:.62"') + '>' +
        '<div class="adm-td" data-label="' + esc(t('adm.t.order')) + '"><div class="order-btns">' +
          '<button type="button" class="adm-act icon" data-act="purpose-up" data-id="' + esc(p.id) + '"' +
            (idx === 0 ? ' disabled' : '') + ' aria-label="' + esc(t('adm.purpose.moveUp')) + '">↑</button>' +
          '<button type="button" class="adm-act icon" data-act="purpose-down" data-id="' + esc(p.id) + '"' +
            (idx === purposes.length - 1 ? ' disabled' : '') + ' aria-label="' + esc(t('adm.purpose.moveDown')) + '">↓</button>' +
        '</div></div>' +
        '<div class="adm-td" data-label="' + esc(t('adm.t.emoji')) + '"><span class="purpose-emoji">' + esc(p.emoji) + '</span></div>' +
        '<div class="adm-td" data-label="' + esc(t('adm.t.ko')) + '"><span class="adm-strong">' + esc(p.ko || '-') + '</span></div>' +
        '<div class="adm-td" data-label="' + esc(t('adm.t.en')) + '"><span class="adm-strong">' + esc(p.en || '-') + '</span></div>' +
        '<div class="adm-td" data-label="' + esc(t('adm.t.key')) + '"><span class="adm-mono">' + esc(p.id) + '</span>' +
          (base ? ' <span class="pill mute" style="font-size:12px">' + esc(t('adm.purpose.base')) + '</span>' : '') + '</div>' +
        '<div class="adm-td" data-label="' + esc(t('adm.t.active')) + '">' +
          '<button type="button" class="pill ' + (p.active ? 'ok' : 'mute') + ' pill-btn" data-act="purpose-toggle" data-id="' + esc(p.id) + '" aria-pressed="' + String(p.active) + '">' +
          '<span class="pd"></span>' + esc(t(p.active ? 'adm.purpose.active' : 'adm.purpose.inactive')) + '</button></div>' +
        '<div class="adm-td cell-actions" data-label="' + esc(t('adm.t.actions')) + '"><div class="adm-actions">' +
          '<button type="button" class="adm-act soft" data-act="purpose-edit" data-id="' + esc(p.id) + '">' + esc(t('adm.purpose.edit')) + '</button>' +
          '<button type="button" class="adm-act danger" data-act="purpose-del" data-id="' + esc(p.id) + '"' +
            (base ? ' disabled title="' + esc(t('adm.purpose.lock', { n: BASE_IDS.length })) + '"' : '') + '>' +
            esc(t('adm.purpose.delete')) + '</button>' +
        '</div></div></div>';
    }).join('');

    var basePresent = purposes.filter(function (p) { return isBasePurpose(p.id); }).length;
    document.getElementById('purpose-count').textContent = t('adm.purpose.count', {
      base: BASE_IDS.length,
      custom: purposes.length - basePresent,
      active: purposes.filter(function (p) { return p.active; }).length,
      total: purposes.length
    });
  }

  function openPurposeModal(id) {
    editingPurpose = id || null;
    var p = id ? purposes.filter(function (x) { return x.id === id; })[0] : null;
    document.getElementById('purpose-modal-title').textContent = t(p ? 'adm.purpose.editTitle' : 'adm.purpose.addTitle');
    document.getElementById('p-emoji').value = p ? p.emoji : '🎉';
    document.getElementById('p-ko').value = p ? p.ko : '';
    document.getElementById('p-en').value = p ? p.en : '';
    document.getElementById('p-err').hidden = true;
    C.syncClearButtons(document.getElementById('modal-purpose'));
    C.openModal('purpose');
  }

  function savePurpose() {
    var emoji = document.getElementById('p-emoji').value.trim();
    var ko = document.getElementById('p-ko').value.trim();
    var en = document.getElementById('p-en').value.trim();
    var err = document.getElementById('p-err');
    if (!ko && !en) {
      err.textContent = t('adm.purpose.errEmpty');
      err.hidden = false;
      document.getElementById('p-ko').focus();
      return;
    }
    if (!ko) ko = en;
    if (!en) en = ko;
    if (!emoji) emoji = '🎉';

    if (editingPurpose) {
      var p = purposes.filter(function (x) { return x.id === editingPurpose; })[0];
      if (!p) return;
      var before = p.emoji + ' ' + p.ko + ' / ' + p.en;
      p.emoji = emoji; p.ko = ko; p.en = en;
      audit('PURPOSE_EDIT', p.id, before + ' → ' + emoji + ' ' + ko + ' / ' + en);
      C.toast(t('adm.purpose.edited'));
    } else {
      var id = 'c_' + S.token(8).toLowerCase();
      while (purposes.some(function (x) { return x.id === id; })) id = 'c_' + S.token(8).toLowerCase();
      purposes.push({ id: id, emoji: emoji, ko: ko, en: en, active: true, order: purposes.length });
      audit('PURPOSE_ADD', id, emoji + ' ' + ko + ' / ' + en);
      C.toast(t('adm.purpose.added'));
    }
    savePurposes();
    renderPurposes();
    refresh();
    C.closeModal('purpose');
  }

  function togglePurpose(id) {
    var p = purposes.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    p.active = !p.active;
    audit('PURPOSE_TOGGLE', id, (p.active
      ? t('adm.purpose.inactive') + ' → ' + t('adm.purpose.active')
      : t('adm.purpose.active') + ' → ' + t('adm.purpose.inactive')) + ' · ' + purposeName(p));
    savePurposes();
    renderPurposes();
    refresh();
    C.toast(t(p.active ? 'adm.purpose.toggledOn' : 'adm.purpose.toggledOff'));
  }

  function movePurpose(id, dir) {
    var idx = purposes.map(function (p) { return p.id; }).indexOf(id);
    var j = idx + dir;
    if (idx < 0 || j < 0 || j >= purposes.length) return;
    var a = purposes[idx], b = purposes[j];
    purposes[idx] = b; purposes[j] = a;
    savePurposes();
    audit('PURPOSE_ORDER', id, '「' + purposeName(a) + '」 ' + (idx + 1) + ' → ' + (j + 1));
    renderPurposes();
    refresh();
  }

  async function deletePurpose(id) {
    if (isBasePurpose(id)) return;
    var p = purposes.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var yes = await C.confirm({
      title: t('adm.purpose.confirmDeleteTitle'),
      body: t('adm.purpose.confirmDeleteBody', { name: purposeName(p) }),
      okText: t('adm.purpose.delete'),
      cancelText: t('adm.confirm.cancel')
    });
    if (!yes) return;
    purposes = purposes.filter(function (x) { return x.id !== id; });
    savePurposes();
    audit('PURPOSE_DELETE', id, '「' + purposeName(p) + '」 ' + p.emoji + ' 삭제');
    renderPurposes();
    refresh();
    C.toast(t('adm.purpose.deleted'));
  }

  /* ─────────────────────── 로그인 ─────────────────────── */
  var loginView = document.getElementById('login-view');
  var appView = document.getElementById('app-view');
  var loginForm = document.getElementById('login-form');
  var loginCard = document.getElementById('login-card');
  var loginErr = document.getElementById('login-err');
  var failCount = 0;

  function showError(key) {
    loginErr.textContent = t(key);
    loginErr.hidden = false;
    loginCard.classList.remove('shake');
    void loginCard.offsetWidth;
    loginCard.classList.add('shake');
    var first = document.getElementById('adm-id').value.trim() ? document.getElementById('adm-pw') : document.getElementById('adm-id');
    try { first.focus({ preventScroll: true }); } catch (e) {}
  }
  function clearError() { loginErr.hidden = true; loginErr.textContent = ''; }

  function doLogin(id, pw) {
    var acc = ACCOUNTS[id];
    if (!acc || acc.pw !== pw) {
      failCount++;
      audit('LOGIN_FAIL', id || '(빈 아이디)', '아이디 "' + (id || '') + '" · 비밀번호 불일치');
      showError('adm.err.invalid');
      return false;
    }
    clearError();
    failCount = 0;
    session = { id: id, role: acc.role, at: new Date().toISOString() };
    try { sessionStorage.setItem(SKEY, JSON.stringify(session)); } catch (e) {}
    audit('LOGIN_OK', id, (acc.role === 'admin' ? '관리자' : 'CS 담당') + ' 권한 세션 시작');
    enterApp();
    C.toast(t('adm.toast.login', { id: id }));
    return true;
  }

  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var id = document.getElementById('adm-id').value.trim();
    var pw = document.getElementById('adm-pw').value;
    if (!id) { showError('adm.err.idRequired'); return; }
    if (!pw) { showError('adm.err.pwRequired'); return; }
    if (failCount >= 6) { showError('adm.err.throttle'); return; }
    doLogin(id.toLowerCase(), pw);
  });

  document.getElementById('adm-id').addEventListener('input', clearError);
  document.getElementById('adm-pw').addEventListener('input', clearError);

  C.qsa('[data-demo]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.dataset.demo;
      document.getElementById('adm-id').value = id;
      document.getElementById('adm-pw').value = ACCOUNTS[id].pw;
      C.syncClearButtons(document.getElementById('login-form'));
      clearError();
      document.getElementById('login-submit').focus();
    });
  });

  function enterApp() {
    loginView.hidden = true;
    appView.hidden = false;
    closeDrawer();
    document.body.classList.add('adm-in');
    var av = document.getElementById('user-av');
    av.textContent = session.id.slice(0, 1).toUpperCase();
    av.style.background = session.role === 'cs' ? '#CFE0FF' : '#FFE3D6';
    av.style.color = session.role === 'cs' ? '#3B5B8C' : '#9A4A2E';
    document.getElementById('user-id').textContent = session.id;
    document.getElementById('user-role').textContent = t(session.role === 'admin' ? 'adm.role.admin' : 'adm.role.cs');
    renderAll();
  }

  function leaveApp() {
    audit('LOGOUT', session ? session.id : '-', '세션 종료');
    session = null;
    try { sessionStorage.removeItem(SKEY); } catch (e) {}
    closeDrawer();
    appView.hidden = true;
    loginView.hidden = false;
    document.getElementById('adm-pw').value = '';
    C.syncClearButtons(document.getElementById('login-form'));
    C.toast(t('adm.toast.logout'));
  }

  function bindLogout(id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', leaveApp);
  }
  bindLogout('btn-logout');
  bindLogout('btn-logout-top');

  /* ─────────────────────── 내비게이션 ─────────────────────── */
  var PANEL_META = {
    dashboard: { title: 'adm.nav.dashboard', sub: 'adm.sub.dashboard' },
    payments: { title: 'adm.nav.payments', sub: 'adm.sub.payments' },
    boards: { title: 'adm.nav.boards', sub: 'adm.sub.boards' },
    purposes: { title: 'adm.nav.purposes', sub: 'adm.sub.purposes' },
    affiliates: { title: 'adm.nav.affiliates', sub: 'adm.sub.affiliates' },
    b2b: { title: 'adm.nav.b2b', sub: 'adm.sub.b2b' },
    cs: { title: 'adm.nav.cs', sub: 'adm.sub.cs' },
    stats: { title: 'adm.nav.stats', sub: 'adm.sub.stats' },
    audit: { title: 'adm.nav.audit', sub: 'adm.sub.audit' }
  };

  function setPanel(name, opts) {
    if (!PANEL_META[name]) name = 'dashboard';
    view.panel = name;
    C.qsa('#adm-nav [data-nav]').forEach(function (b) {
      if (b.dataset.nav === name) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    C.qsa('.adm-panel').forEach(function (p) {
      p.hidden = p.dataset.panel !== name;
    });
    document.getElementById('adm-title').textContent = t(PANEL_META[name].title);
    document.getElementById('adm-sub').textContent = t(PANEL_META[name].sub);
    closeDrawer();
    if (!(opts && opts.noScroll)) window.scrollTo({ top: 0, behavior: 'auto' });
    /* 이벤트 처리 중 대형 테이블을 다시 그리지 않도록 다음 프레임으로 미룬다 (Safari 안정성). */
    var target = name;
    if (window.requestAnimationFrame) requestAnimationFrame(function () { renderPanel(target); });
    else renderPanel(target);
  }

  C.qsa('#adm-nav [data-nav]').forEach(function (b) {
    b.addEventListener('click', function () { setPanel(b.dataset.nav); });
  });
  C.qsa('[data-goto]').forEach(function (b) {
    b.addEventListener('click', function () { setPanel(b.dataset.goto); });
  });

  var shell = document.getElementById('app-view');
  var scrim = document.getElementById('adm-scrim');
  function openDrawer() {
    shell.classList.add('nav-open');
    scrim.hidden = false;
    document.getElementById('btn-menu').setAttribute('aria-expanded', 'true');
  }
  function closeDrawer() {
    if (!shell.classList.contains('nav-open')) return;
    shell.classList.remove('nav-open');
    scrim.hidden = true;
    document.getElementById('btn-menu').setAttribute('aria-expanded', 'false');
  }
  document.getElementById('btn-menu').addEventListener('click', function () {
    if (shell.classList.contains('nav-open')) closeDrawer(); else openDrawer();
  });
  scrim.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

  /* ─────────────────────── 렌더: KPI/대시보드 ─────────────────────── */
  function renderKPI() {
    var m = metrics();
    document.getElementById('kpi-boards').textContent = m.boards.length.toLocaleString('ko-KR');
    document.getElementById('kpi-boards-sub').textContent = t('adm.kpi.boardsSub', { live: m.liveCount, demo: m.demoCount });

    document.getElementById('kpi-paid').textContent = m.paidBoards.toLocaleString('ko-KR');
    document.getElementById('kpi-paid-sub').textContent = t('adm.kpi.paidSub', {
      single: m.single, team: m.team, rate: pct(m.conv)
    });

    document.getElementById('kpi-revenue').textContent = fmtKrw(m.krw);
    document.getElementById('kpi-revenue-sub').textContent = t('adm.kpi.revenueSub', {
      usd: fmtUsd(m.usd), refund: money('KRW', m.refundKrw) + (m.refundUsd ? ' · ' + fmtUsd(m.refundUsd) : '')
    });

    document.getElementById('kpi-open').innerHTML = m.openTickets.length + '<small>' + esc(t('adm.kpi.openUnit')) + '</small>';
    document.getElementById('kpi-open-sub').textContent = t('adm.kpi.openSub', {
      refund: m.openRefund, etc: m.openTickets.length - m.openRefund
    });

    /* 사이드바 배지 */
    setBadge('badge-refund', m.openRefund);
    setBadge('badge-blocked', m.blocked);
    setBadge('badge-cs', m.openTickets.length);
    var todayKey = ymd(new Date());
    setBadge('badge-audit', (state.audit || []).filter(function (l) { return ymd(new Date(l.at)) === todayKey; }).length);
    try {
      var v2inq = V2 ? V2.inquiries() : [];
      setBadge('badge-b2b', v2inq.filter(function (x) { return x.status === 'new'; }).length);
    } catch (e) {}
  }
  function setBadge(id, n) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = n;
    el.className = 'nb' + (n ? '' : ' zero');
  }

  function renderDashboard() {
    var m = metrics();
    var pays = m.payments.slice(0, 5);
    var payList = document.getElementById('dash-pay-list');
    if (!pays.length) {
      payList.innerHTML = '<p class="adm-empty">' + esc(t('adm.dash.noPay')) + '</p>';
    } else {
      payList.innerHTML = pays.map(function (p) {
        return '<div class="dash-item">' +
          '<span class="di">' + (p.currency === 'USD' ? '🌍' : '💳') + '</span>' +
          '<span class="db"><b>' + esc(money(p.currency, p.amount)) + ' · ' + esc(t(p.plan === 'team' ? 'adm.plan.teamFull' : 'adm.plan.singleFull')) + '</b>' +
          '<small>' + esc(p.id) + ' · ' + esc(fmtShortDT(p.at)) + '</small></span>' +
          '<span class="dv">' + statusPill(p.status) + '</span></div>';
      }).join('');
    }

    var days = dailySeries();
    var c = 0, r = 0, pa = 0;
    days.forEach(function (d) { c += d.created; r += d.revealed; pa += d.paid; });
    var funnel = [
      { label: t('adm.funnel.created'), v: c },
      { label: t('adm.funnel.revealed'), v: r },
      { label: t('adm.funnel.paid'), v: pa }
    ];
    var max = Math.max(1, funnel[0].v);
    document.getElementById('dash-funnel').innerHTML = funnel.map(function (f) {
      return '<div class="funnel-row"><span>' + esc(f.label) + '</span>' +
        '<span class="funnel-bar"><i style="width:' + Math.max(2, Math.round(f.v / max * 100)) + '%"></i></span>' +
        '<span class="fv">' + f.v + '</span></div>';
    }).join('');

    document.getElementById('dash-avg').textContent = (Math.round(c / 14 * 10) / 10).toString();
    var ko = m.boards.filter(function (b) { return b.locale !== 'en'; }).length;
    document.getElementById('dash-kr').textContent = m.boards.length ? pct(ko / m.boards.length * 100) : '0%';
    var paidTotal = m.single + m.team;
    document.getElementById('dash-team').textContent = paidTotal ? pct(m.team / paidTotal * 100) : '0%';

    var logs = (state.audit || []).slice(0, 6);
    document.getElementById('dash-log-list').innerHTML = logs.length ? logs.map(logItem).join('')
      : '<p class="adm-empty">' + esc(t('adm.dash.noLog')) + '</p>';
  }

  function logItem(l) {
    return '<div class="dash-item">' +
      '<span class="di">' + actionIcon(l.action) + '</span>' +
      '<span class="db"><b>' + esc(t('adm.act.' + l.action)) + '</b>' +
      '<small>' + esc(fmtShortDT(l.at)) + ' · ' + esc(l.account) + ' · ' + esc(l.target) + '</small></span>' +
      '<span class="dv">' + actionPill(l.action) + '</span></div>';
  }
  function actionIcon(a) {
    if (a === 'REFUND') return '↩';
    if (a === 'LOGIN_OK') return '🔓';
    if (a === 'LOGIN_FAIL') return '⚠';
    if (a.indexOf('BOARD') === 0) return '🚫';
    if (a.indexOf('CS') === 0) return '💬';
    if (a === 'XLSX_DOWNLOAD') return '⬇';
    if (a === 'RECEIPT_VIEW') return '🧾';
    if (a === 'DATA_RESET') return '♻';
    if (a.indexOf('PURPOSE') === 0) return '🎯';
    return '·';
  }
  function actionPill(a) {
    var cls = 'mute';
    if (a === 'LOGIN_OK') cls = 'ok';
    else if (a === 'LOGIN_FAIL') cls = 'bad';
    else if (a === 'REFUND') cls = 'gold';
    else if (a === 'BOARD_BLOCK') cls = 'warn';
    else if (a === 'BOARD_UNBLOCK') cls = 'ok';
    else if (a === 'XLSX_DOWNLOAD') cls = 'info';
    else if (a === 'CS_STATUS') cls = 'coral';
    else if (a.indexOf('PURPOSE') === 0) cls = a === 'PURPOSE_DELETE' ? 'bad' : 'coral';
    else if (a.indexOf('AFF') === 0) cls = a === 'AFF_DELETE' ? 'bad' : 'coral';
    else if (a.indexOf('B2B') === 0) cls = 'info';
    return '<span class="pill ' + cls + '" style="font-size:12px">' + esc(t('adm.act.' + a)) + '</span>';
  }
  function statusPill(s) {
    if (s === 'paid') return '<span class="pill ok" style="font-size:12px"><span class="pd"></span>' + esc(t('adm.pay.st.paid')) + '</span>';
    if (s === 'refunded') return '<span class="pill gold" style="font-size:12px"><span class="pd"></span>' + esc(t('adm.pay.st.refunded')) + '</span>';
    return '<span class="pill bad" style="font-size:12px"><span class="pd"></span>' + esc(t('adm.pay.st.failed')) + '</span>';
  }

  /* ─────────────────────── 렌더: 결제 ─────────────────────── */
  function filteredPayments() {
    var q = view.pay.q.trim().toLowerCase();
    return allPayments().filter(function (p) {
      if (view.pay.status !== 'all' && p.status !== view.pay.status) return false;
      if (view.pay.plan !== 'all' && p.plan !== view.pay.plan) return false;
      if (q && (p.id + ' ' + p.board).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }

  function renderPayments() {
    var rows = filteredPayments();
    var tbody = document.getElementById('pay-rows');
    if (!rows.length) {
      tbody.innerHTML = '<div class=\"adm-tr\"><div class=\"adm-td adm-empty-cell\" data-label=\"\"><p class=\"adm-empty\">' + esc(t('adm.f.none')) + '</p></div></div>';
    } else {
      tbody.innerHTML = rows.map(function (p) {
        var planLabel = p.plan === 'team' ? t('adm.plan.teamFull') : t('adm.plan.singleFull');
        var actions = '<button type="button" class="adm-act soft" data-act="receipt" data-id="' + esc(p.id) + '">' +
          (I.lang === 'ko' ? '영수증' : 'Receipt') + '</button>';
        if (p.status === 'paid') {
          actions += '<button type="button" class="adm-act danger" data-act="refund" data-id="' + esc(p.id) + '">' +
            (I.lang === 'ko' ? '환불' : 'Refund') + '</button>';
        }
        return '<div class="adm-tr" data-id="' + esc(p.id) + '">' +
          '<div class="adm-td cell-title" data-label="' + esc(t('adm.t.txn')) + '">' +
            '<span class="adm-mono">' + esc(p.id) + '</span>' +
            '<span class="adm-row-sub">' + esc(t('adm.t.board')) + ' · ' + esc(p.board) + (p.live ? ' · ' + esc(t('adm.board.liveTag')) : '') + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.date')) + '"><span class="adm-nowrap">' + esc(fmtShortDT(p.at)) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.plan')) + '"><span class="pill ' + (p.plan === 'team' ? 'coral' : 'info') + '">' + esc(planLabel) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.amount')) + '"><span class="adm-num">' + esc(money(p.currency, p.amount)) + '</span>' +
            '<span class="adm-row-sub">' + esc(p.currency) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.method')) + '"><span class="adm-strong">' + esc(t('adm.method.' + p.method)) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.status')) + '">' + statusPill(p.status) + '</div>' +
          '<div class="adm-td cell-actions" data-label="' + esc(t('adm.t.actions')) + '"><div class="adm-actions">' + actions + '</div></div>' +
          '</div>';
      }).join('');
    }
    var sumK = 0, sumU = 0;
    rows.forEach(function (p) { if (p.status === 'paid') { if (p.currency === 'USD') sumU += p.amount; else sumK += p.amount; } });
    document.getElementById('pay-count').innerHTML = '<b>' + rows.length + '</b> ' + esc(I.lang === 'ko' ? '건' : 'rows');
    document.getElementById('pay-total').innerHTML = esc(I.lang === 'ko' ? '합계' : 'Total') + ' <b>' + esc(fmtKrw(sumK)) + (sumU ? ' · ' + esc(fmtUsd(sumU)) : '') + '</b>';
  }

  /* ─────────────────────── 렌더: 보드 ─────────────────────── */
  function filteredBoards() {
    var q = view.board.q.trim().toLowerCase();
    return allBoards().filter(function (b) {
      if (view.board.plan !== 'all' && b.plan !== view.board.plan) return false;
      if (view.board.vis === 'blocked' && !b.blocked) return false;
      if (view.board.vis === 'public' && b.blocked) return false;
      if (q) {
        var hay = (b.id + ' ' + boardTitle(b) + ' ' + b.organizer + ' ' + (b.purposeLabel || '')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function boardTitle(b) {
    var label = '';
    if (C.purposeOf) {
      try { label = (C.purposeOf(b) || {}).label || ''; } catch (e) { label = ''; }
    }
    if (!label) label = t('occ.' + b.occasion);
    return (b.recipient || '-') + ' · ' + label;
  }

  function renderBoards() {
    var all = allBoards();
    var rowsAll = filteredBoards();
    var rows = rowsAll.slice(0, view.board.limit || 20);
    var tbody = document.getElementById('board-rows');
    if (!rows.length) {
      tbody.innerHTML = '<div class=\"adm-tr\"><div class=\"adm-td adm-empty-cell\" data-label=\"\"><p class=\"adm-empty\">' + esc(t('adm.f.none')) + '</p></div></div>';
    } else {
      tbody.innerHTML = rows.map(function (b) {
        var planCls = b.plan === 'team' ? 'coral' : b.plan === 'single' ? 'info' : 'mute';
        var planLabel = b.plan === 'team' ? t('adm.plan.teamFull') : b.plan === 'single' ? t('adm.plan.singleFull') : t('adm.plan.free');
        var statePill = b.blocked
          ? '<span class="pill bad"><span class="pd"></span>' + esc(t('adm.board.blocked')) + '</span>'
          : '<span class="pill ok"><span class="pd"></span>' + esc(t('adm.board.public')) + '</span>';
        return '<div class="adm-tr" data-id="' + esc(b.id) + '">' +
          '<div class="adm-td cell-title" data-label="' + esc(t('adm.t.board')) + '">' +
            '<span class="adm-row-title">' + esc(boardTitle(b)) + '</span>' +
            '<span class="adm-row-sub"><span class="adm-mono">' + esc(b.id) + '</span> · ' +
              (b.live ? '<span style="color:#1F9D6B;font-weight:800">' + esc(t('adm.board.liveTag')) + '</span>'
                      : '<span style="color:#9A93A0">' + esc(t('adm.board.demoTag')) + '</span>') +
            '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.organizer')) + '"><span class="adm-strong">' + esc(b.organizer) + '</span>' +
            '<span class="adm-row-sub">' + esc(b.locale === 'en' ? 'EN' : 'KO') + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.people')) + '"><span class="adm-num">' + b.people + esc(I.lang === 'ko' ? '명' : '') + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.plan')) + '"><span class="pill ' + planCls + '">' + esc(planLabel) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.status')) + '">' + statePill + '</div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.created')) + '"><span class="adm-nowrap">' + esc(fmtDate(b.createdAt)) + '</span></div>' +
          '<div class="adm-td cell-actions" data-label="' + esc(t('adm.t.actions')) + '"><div class="adm-actions">' +
            '<a class="adm-act soft" href="board.html?b=' + encodeURIComponent(b.id) + '" target="_blank" rel="noopener">' +
              esc(t('adm.board.open')) + '</a>' +
            (b.blocked
              ? '<button type="button" class="adm-act" data-act="unblock" data-id="' + esc(b.id) + '">' + esc(t('adm.board.unblock')) + '</button>'
              : '<button type="button" class="adm-act danger" data-act="block" data-id="' + esc(b.id) + '">' + esc(t('adm.board.block')) + '</button>') +
          '</div></div></div>';
      }).join('');
    }
    document.getElementById('board-count').innerHTML = esc(t('adm.board.count', { n: rows.length, total: all.length }));
    document.getElementById('board-blocked-count').innerHTML = esc(t('adm.board.blockedCount', { n: all.filter(function (b) { return b.blocked; }).length }));
    var more = document.getElementById('board-more');
    var rest = rowsAll.length - rows.length;
    if (rest > 0) { more.hidden = false; more.textContent = t('adm.more', { n: rest }); }
    else more.hidden = true;
  }

  /* ─────────────────────── 렌더: CS ─────────────────────── */
  function filteredTickets() {
    var q = view.cs.q.trim().toLowerCase();
    return (state.tickets || []).filter(function (x) {
      if (view.cs.status !== 'all' && x.status !== view.cs.status) return false;
      if (view.cs.type !== 'all' && x.type !== view.cs.type) return false;
      if (q && (x.id + ' ' + x.subject + ' ' + x.body + ' ' + (x.memo || '')).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }

  function renderCS() {
    var all = state.tickets || [];
    var rows = filteredTickets();
    var tbody = document.getElementById('cs-rows');
    if (!rows.length) {
      tbody.innerHTML = '<div class=\"adm-tr\"><div class=\"adm-td adm-empty-cell\" data-label=\"\"><p class=\"adm-empty\">' + esc(t('adm.f.none')) + '</p></div></div>';
    } else {
      tbody.innerHTML = rows.map(function (x) {
        return '<div class="adm-tr" data-id="' + esc(x.id) + '">' +
          '<div class="adm-td cell-title" data-label="' + esc(t('adm.t.ticket')) + '">' +
            '<span class="adm-row-title">' + esc(x.subject) + '</span>' +
            '<span class="adm-row-sub"><span class="adm-mono">' + esc(x.id) + '</span> · ' + esc(x.from) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.received')) + '"><span class="adm-nowrap">' + esc(fmtShortDT(x.at)) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.type')) + '"><span class="pill ' + (x.type === 'refund' ? 'gold' : x.type === 'link' ? 'info' : 'mute') + '">' + esc(t('adm.cs.type.' + x.type)) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.status')) + '">' + (x.status === 'open'
            ? '<span class="pill warn"><span class="pd"></span>' + esc(t('adm.cs.st.open')) + '</span>'
            : '<span class="pill ok"><span class="pd"></span>' + esc(t('adm.cs.st.done')) + '</span>') +
            (x.memo ? '<span class="adm-row-sub">' + esc(x.memo.length > 26 ? x.memo.slice(0, 26) + '…' : x.memo) + '</span>' : '') + '</div>' +
          '<div class="adm-td cell-actions" data-label="' + esc(t('adm.t.actions')) + '"><div class="adm-actions">' +
            '<button type="button" class="adm-act soft" data-act="cs-open" data-id="' + esc(x.id) + '">' + esc(t('adm.cs.open')) + '</button>' +
            (x.status === 'open'
              ? '<button type="button" class="adm-act" data-act="cs-done" data-id="' + esc(x.id) + '">' + esc(t('adm.cs.complete')) + '</button>'
              : '<button type="button" class="adm-act" data-act="cs-reopen" data-id="' + esc(x.id) + '">' + esc(t('adm.cs.reopen')) + '</button>') +
          '</div></div></div>';
      }).join('');
    }
    document.getElementById('cs-count').innerHTML = esc(t('adm.cs.count', { n: rows.length, total: all.length }));
    document.getElementById('cs-open-count').innerHTML = esc(t('adm.cs.openCount', { n: all.filter(function (x) { return x.status === 'open'; }).length }));
  }

  /* ─────────────────────── 렌더: 통계 ─────────────────────── */
  function renderStats() {
    var days = dailySeries();
    var max = 1;
    days.forEach(function (d) { max = Math.max(max, d.created, d.revealed, d.paid); });
    var todayKey = ymd(new Date());
    document.getElementById('chart-daily').innerHTML = days.map(function (d) {
      function h(v) { return v > 0 ? Math.max(3, Math.round(v / max * 100)) : 0; }
      return '<div class="col' + (d.key === todayKey ? ' today' : '') + '" title="' + esc(d.key + ' · ' + t('adm.stats.created') + ' ' + d.created + ' / ' + t('adm.stats.revealed') + ' ' + d.revealed + ' / ' + t('adm.stats.paid') + ' ' + d.paid) + '">' +
        '<div class="bars">' +
          '<i class="s1" style="height:' + h(d.created) + '%"></i>' +
          '<i class="s2" style="height:' + h(d.revealed) + '%"></i>' +
          '<i class="s3" style="height:' + h(d.paid) + '%"></i>' +
        '</div><span class="day">' + esc(d.label) + '</span></div>';
    }).join('');

    var m = metrics();
    var ko = m.boards.filter(function (b) { return b.locale !== 'en'; }).length;
    var en = m.boards.length - ko;
    var koP = m.boards.length ? Math.round(ko / m.boards.length * 100) : 0;
    document.getElementById('locale-bar').innerHTML =
      '<i class="c1" style="width:' + koP + '%"></i><i class="c2" style="width:' + (100 - koP) + '%"></i>';
    document.getElementById('locale-legend').innerHTML =
      '<span><em style="background:#FF5A36"></em>' + esc(t('adm.stats.kr')) + ' <b>' + koP + '%</b></span>' +
      '<span><em style="background:#7FA8EC"></em>' + esc(t('adm.stats.en')) + ' <b>' + (100 - koP) + '%</b></span>';
    document.getElementById('locale-ko').textContent = ko;
    document.getElementById('locale-en').textContent = en;
    var usdPay = m.payments.filter(function (p) { return p.status === 'paid'; });
    var usdCnt = usdPay.filter(function (p) { return p.currency === 'USD'; }).length;
    var usdShare = usdPay.length ? Math.round(usdCnt / usdPay.length * 100) : 0;
    document.getElementById('locale-usd').textContent = usdShare + '%';

    var paidTotal = m.single + m.team;
    var singleP = paidTotal ? Math.round(m.single / paidTotal * 100) : 0;
    document.getElementById('plan-bar').innerHTML =
      '<i class="c1" style="width:' + singleP + '%"></i><i class="c2" style="width:' + (100 - singleP) + '%"></i>';
    document.getElementById('plan-legend').innerHTML =
      '<span><em style="background:#FF5A36"></em>' + esc(t('adm.plan.singleFull')) + ' <b>' + m.single + '</b></span>' +
      '<span><em style="background:#7FA8EC"></em>' + esc(t('adm.plan.teamFull')) + ' <b>' + m.team + '</b></span>';
    document.getElementById('conv-rate').textContent = pct(m.conv);
    document.getElementById('conv-gauge').style.width = Math.min(100, Math.round(m.conv)) + '%';
    document.getElementById('plan-single').textContent = m.single;
    document.getElementById('plan-team').textContent = m.team;
    document.getElementById('rev-usd').textContent = fmtUsd(m.usd);
  }

  /* ─────────────────────── 렌더: 감사 로그 ─────────────────────── */
  var ACTION_LIST = ['LOGIN_OK', 'LOGIN_FAIL', 'LOGOUT', 'REFUND', 'BOARD_BLOCK', 'BOARD_UNBLOCK', 'CS_STATUS', 'CS_NOTE', 'XLSX_DOWNLOAD', 'RECEIPT_VIEW', 'PURPOSE_ADD', 'PURPOSE_EDIT', 'PURPOSE_TOGGLE', 'PURPOSE_ORDER', 'PURPOSE_DELETE', 'DATA_RESET'];

  function buildActionOptions() {
    var sel = document.getElementById('audit-action');
    var cur = sel.value || 'all';
    sel.innerHTML = '<option value="all">' + esc(t('adm.audit.allAct')) + '</option>' +
      ACTION_LIST.map(function (a) { return '<option value="' + a + '">' + esc(t('adm.act.' + a)) + '</option>'; }).join('');
    sel.value = cur;
  }

  function filteredAudit() {
    var q = view.audit.q.trim().toLowerCase();
    return (state.audit || []).filter(function (l) {
      if (view.audit.account !== 'all' && l.account !== view.audit.account) return false;
      if (view.audit.action !== 'all' && l.action !== view.audit.action) return false;
      if (q && (l.target + ' ' + l.detail + ' ' + l.account).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }

  function renderAudit() {
    if (view.panel !== 'audit') return;
    var all = state.audit || [];
    var rowsAll = filteredAudit();
    var rows = rowsAll.slice(0, view.audit.limit || 25);
    var tbody = document.getElementById('audit-rows');
    if (!rows.length) {
      tbody.innerHTML = '<div class=\"adm-tr\"><div class=\"adm-td adm-empty-cell\" data-label=\"\"><p class=\"adm-empty\">' + esc(t('adm.f.none')) + '</p></div></div>';
    } else {
      tbody.innerHTML = rows.map(function (l) {
        var isCs = l.account === 'cs';
        return '<div class="adm-tr" data-seq="' + l.seq + '">' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.time')) + '"><span class="adm-nowrap">' + esc(fmtDateTime(l.at)) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.account')) + '"><span class="log-acc' + (isCs ? ' cs' : '') + '">' +
            '<span class="la">' + esc(String(l.account || '?').slice(0, 1).toUpperCase()) + '</span>' + esc(l.account) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.action')) + '">' + actionPill(l.action) + '</div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.target')) + '"><span class="adm-mono">' + esc(l.target || '-') + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.detail')) + '"><span class="log-detail">' + esc(l.detail || '-') + '</span></div>' +
          '</div>';
      }).join('');
    }
    document.getElementById('audit-count').innerHTML = esc(t('adm.audit.count', { n: rows.length, total: all.length }));
    var more = document.getElementById('audit-more');
    var rest = rowsAll.length - rows.length;
    if (rest > 0) { more.hidden = false; more.textContent = t('adm.more', { n: rest }); }
    else more.hidden = true;
  }

  function renderAll() {
    if (!session) return;
    buildActionOptions();
    renderKPI();
    renderPanel(view.panel);
    document.getElementById('user-role').textContent = t(session.role === 'admin' ? 'adm.role.admin' : 'adm.role.cs');
  }

  /* 현재 보이는 패널만 그린다 — 숨은 대형 테이블을 미리 그리지 않아
     모바일·WebKit 에서도 스크롤과 전환이 가볍다. */
  function renderPanel(name) {
    if (name === 'dashboard') renderDashboard();
    else if (name === 'payments') renderPayments();
    else if (name === 'boards') renderBoards();
    else if (name === 'purposes') renderPurposes();
    else if (name === 'affiliates') renderAffiliates();
    else if (name === 'b2b') { syncInquiryFilter(); renderB2B(); renderSettingPreview(); }
    else if (name === 'cs') renderCS();
    else if (name === 'stats') renderStats();
    else if (name === 'audit') renderAudit();
  }

  function refresh() {
    if (!session) return;
    renderKPI();
    renderDashboard();
    renderPanel(view.panel);
  }

  /* ─────────────────────── 액션 ─────────────────────── */
  function findPayment(id) {
    return allPayments().filter(function (p) { return p.id === id; })[0] || null;
  }
  function findTicket(id) {
    return (state.tickets || []).filter(function (x) { return x.id === id; })[0] || null;
  }
  function findBoard(id) {
    return allBoards().filter(function (b) { return b.id === id; })[0] || null;
  }

  async function doRefund(p) {
    var yes = await C.confirm({
      title: t('adm.confirm.refundTitle'),
      body: t('adm.confirm.refundBody', {
        txn: p.id,
        amount: money(p.currency, p.amount),
        plan: p.plan === 'team' ? t('adm.plan.teamFull') : t('adm.plan.singleFull')
      }),
      okText: t('adm.confirm.ok'),
      cancelText: t('adm.confirm.cancel')
    });
    if (!yes) return;
    state.payStatus[p.id] = 'refunded';
    state.payStatusAt[p.id] = new Date().toISOString();
    audit('REFUND', p.id, money(p.currency, p.amount) + ' · ' + (p.plan === 'team' ? t('adm.plan.teamFull') : t('adm.plan.singleFull')) + ' → ' + t('adm.pay.st.refunded'));
    save();
    renderAll();
    C.toast(t('adm.toast.refunded'));
  }

  async function doBlock(id) {
    var b = findBoard(id);
    if (!b) return;
    var yes = await C.confirm({
      title: t('adm.confirm.blockTitle'),
      body: t('adm.confirm.blockBody', { id: id }),
      okText: t('adm.confirm.ok'),
      cancelText: t('adm.confirm.cancel')
    });
    if (!yes) return;
    state.boardBlocks[id] = true;
    audit('BOARD_BLOCK', id, t('adm.board.reason'));
    save();
    renderAll();
    C.toast(t('adm.toast.blocked'));
  }

  async function doUnblock(id) {
    var yes = await C.confirm({
      title: t('adm.confirm.unblockTitle'),
      body: t('adm.confirm.unblockBody', { id: id }),
      okText: t('adm.confirm.ok'),
      cancelText: t('adm.confirm.cancel')
    });
    if (!yes) return;
    delete state.boardBlocks[id];
    audit('BOARD_UNBLOCK', id, '이의 제기 수용 · 차단 해제');
    save();
    renderAll();
    C.toast(t('adm.toast.unblocked'));
  }

  function setTicketStatus(id, status) {
    var x = findTicket(id);
    if (!x) return;
    var from = x.status;
    x.status = status;
    audit('CS_STATUS', id, t('adm.cs.st.' + from) + ' → ' + t('adm.cs.st.' + status));
    save();
    renderAll();
    C.toast(status === 'done' ? t('adm.cs.statusDone') : t('adm.cs.statusOpen'));
  }

  function openReceipt(id) {
    var p = findPayment(id);
    if (!p) return;
    var planLabel = p.plan === 'team' ? t('adm.plan.teamFull') + ' · ₩29,000 / $24' : t('adm.plan.singleFull') + ' · ₩4,900 / $6.99';
    document.getElementById('receipt-body').innerHTML =
      '<div class="receipt-head"><span class="rmark">clapo.</span>' +
        '<span class="pill coral">' + esc(t('adm.receipt.title')) + '</span>' +
        '<span class="rstatus">' + statusPill(p.status) + '</span></div>' +
      '<dl>' +
        '<dt>' + esc(t('adm.receipt.txn')) + '</dt><dd class="adm-mono">' + esc(p.id) + '</dd>' +
        '<dt>' + esc(t('adm.receipt.date')) + '</dt><dd>' + esc(fmtDateTime(p.at)) + '</dd>' +
        '<dt>' + esc(t('adm.receipt.plan')) + '</dt><dd>' + esc(planLabel) + '</dd>' +
        '<dt>' + esc(t('adm.receipt.method')) + '</dt><dd>' + esc(t('adm.method.' + p.method)) + '</dd>' +
        '<dt>' + esc(t('adm.receipt.board')) + '</dt><dd class="adm-mono">' + esc(p.board) + '</dd>' +
        '<dt>' + esc(t('adm.receipt.seller')) + '</dt><dd>' + esc(t('adm.receipt.sellerVal')) + '</dd>' +
        (p.status === 'refunded' && p.statusAt ? '<dt>' + esc(t('adm.pay.st.refunded')) + '</dt><dd>' + esc(fmtDateTime(p.statusAt)) + '</dd>' : '') +
      '</dl>' +
      '<div class="rtotal"><span>' + esc(t('adm.receipt.total')) + '</span><b>' + esc(money(p.currency, p.amount)) + '</b></div>' +
      '<p class="rnote">' + esc(t('adm.receipt.note')) + '</p>';
    document.getElementById('receipt-copy').dataset.id = p.id;
    audit('RECEIPT_VIEW', p.id, '영수증 열람');
    save();
    refresh();
    C.openModal('receipt');
  }

  /* CS 상세 모달 */
  var csCurrent = null;
  function openTicket(id) {
    var x = findTicket(id);
    if (!x) return;
    csCurrent = x;
    document.getElementById('cs-meta').innerHTML =
      '<span class="pill ' + (x.type === 'refund' ? 'gold' : x.type === 'link' ? 'info' : 'mute') + '">' + esc(t('adm.cs.type.' + x.type)) + '</span>' +
      '<span class="pill ' + (x.status === 'open' ? 'warn' : 'ok') + '">' + esc(t('adm.cs.st.' + x.status)) + '</span>' +
      '<span class="pill mute">' + esc(x.id) + '</span>' +
      '<span class="pill mute">' + esc(fmtShortDT(x.at)) + '</span>' +
      (x.order ? '<span class="pill info adm-mono">' + esc(x.order) + '</span>' : '');
    document.getElementById('cs-body').textContent = x.subject + '\n\n' + x.body;
    document.getElementById('cs-note').value = x.memo || '';
    C.syncClearButtons(document.getElementById('modal-cs'));
    C.openModal('cs');
  }

  document.getElementById('cs-save').addEventListener('click', function () {
    if (!csCurrent) return;
    var note = document.getElementById('cs-note').value.trim();
    var tk = findTicket(csCurrent.id);
    if (!tk) return;
    tk.memo = note;
    audit('CS_NOTE', tk.id, note ? ('메모 저장 · ' + (note.length > 60 ? note.slice(0, 60) + '…' : note)) : '메모 삭제');
    save();
    renderAll();
    C.closeModal('cs');
    C.toast(t('adm.cs.memoSaved'));
  });

  document.getElementById('receipt-copy').addEventListener('click', function () {
    var id = this.dataset.id;
    if (id) C.copy(id);
  });

  /* 축하 목적 */
  document.getElementById('btn-purpose-add').addEventListener('click', function () { openPurposeModal(null); });
  document.getElementById('purpose-save').addEventListener('click', savePurpose);
  ['p-emoji', 'p-ko', 'p-en'].forEach(function (fid) {
    document.getElementById(fid).addEventListener('input', function () {
      document.getElementById('p-err').hidden = true;
    });
  });

  /* 위임 클릭 */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!btn) return;
    var act = btn.dataset.act, id = btn.dataset.id;
    if (act === 'refund') { var p = findPayment(id); if (p) doRefund(p); }
    else if (act === 'receipt') openReceipt(id);
    else if (act === 'block') doBlock(id);
    else if (act === 'unblock') doUnblock(id);
    else if (act === 'cs-open') openTicket(id);
    else if (act === 'cs-done') setTicketStatus(id, 'done');
    else if (act === 'cs-reopen') setTicketStatus(id, 'open');
    else if (act === 'purpose-up') movePurpose(id, -1);
    else if (act === 'purpose-down') movePurpose(id, 1);
    else if (act === 'purpose-toggle') togglePurpose(id);
    else if (act === 'purpose-edit') openPurposeModal(id);
    else if (act === 'purpose-del') deletePurpose(id);
  });

  /* 필터 바인딩 */
  function bindFilters() {
    var payQ = document.getElementById('pay-q');
    payQ.addEventListener('input', function () { view.pay.q = payQ.value; renderPayments(); });
    document.getElementById('pay-status').addEventListener('change', function () { view.pay.status = this.value; renderPayments(); });
    document.getElementById('pay-plan').addEventListener('change', function () { view.pay.plan = this.value; renderPayments(); });
    document.getElementById('pay-clear').addEventListener('click', function () {
      payQ.value = ''; view.pay = { q: '', status: 'all', plan: 'all' };
      document.getElementById('pay-status').value = 'all';
      document.getElementById('pay-plan').value = 'all';
      C.syncClearButtons(document.getElementById('pay-q').closest('.adm-card'));
      renderPayments();
    });

    var boardQ = document.getElementById('board-q');
    boardQ.addEventListener('input', function () { view.board.q = boardQ.value; view.board.limit = 20; renderBoards(); });
    document.getElementById('board-plan').addEventListener('change', function () { view.board.plan = this.value; view.board.limit = 20; renderBoards(); });
    document.getElementById('board-vis').addEventListener('change', function () { view.board.vis = this.value; view.board.limit = 20; renderBoards(); });
    document.getElementById('board-clear').addEventListener('click', function () {
      boardQ.value = ''; view.board = { q: '', plan: 'all', vis: 'all', limit: 20 };
      document.getElementById('board-plan').value = 'all';
      document.getElementById('board-vis').value = 'all';
      C.syncClearButtons(document.getElementById('board-q').closest('.adm-card'));
      renderBoards();
    });

    var csQ = document.getElementById('cs-q');
    csQ.addEventListener('input', function () { view.cs.q = csQ.value; renderCS(); });
    document.getElementById('cs-status').addEventListener('change', function () { view.cs.status = this.value; renderCS(); });
    document.getElementById('cs-type').addEventListener('change', function () { view.cs.type = this.value; renderCS(); });
    document.getElementById('cs-clear').addEventListener('click', function () {
      csQ.value = ''; view.cs = { q: '', status: 'all', type: 'all' };
      document.getElementById('cs-status').value = 'all';
      document.getElementById('cs-type').value = 'all';
      C.syncClearButtons(document.getElementById('cs-q').closest('.adm-card'));
      renderCS();
    });

    var aQ = document.getElementById('audit-q');
    aQ.addEventListener('input', function () { view.audit.q = aQ.value; view.audit.limit = 25; renderAudit(); });
    document.getElementById('audit-account').addEventListener('change', function () { view.audit.account = this.value; view.audit.limit = 25; renderAudit(); });
    document.getElementById('audit-action').addEventListener('change', function () { view.audit.action = this.value; view.audit.limit = 25; renderAudit(); });
    document.getElementById('audit-clear').addEventListener('click', function () {
      aQ.value = ''; view.audit = { q: '', account: 'all', action: 'all', limit: 25 };
      document.getElementById('audit-account').value = 'all';
      document.getElementById('audit-action').value = 'all';
      C.syncClearButtons(document.getElementById('audit-q').closest('.adm-card'));
      renderAudit();
    });
  }

  /* 더 보기 */
  document.getElementById('board-more').addEventListener('click', function () { view.board.limit = (view.board.limit || 20) + 20; renderBoards(); });
  document.getElementById('audit-more').addEventListener('click', function () { view.audit.limit = (view.audit.limit || 25) + 25; renderAudit(); });

  /* 리셋 */
  document.getElementById('btn-reset').addEventListener('click', async function () {
    var yes = await C.confirm({
      title: t('adm.confirm.resetTitle'),
      body: t('adm.confirm.resetBody'),
      okText: t('adm.confirm.ok'),
      cancelText: t('adm.confirm.cancel')
    });
    if (!yes) return;
    state = buildSeed();
    audit('DATA_RESET', 'admin', '리허설 보드·결제·CS·로그 재생성');
    save();
    renderAll();
    C.toast(t('adm.toast.reset'));
  });

  /* ─────────────────────── 엑셀 6시트 ─────────────────────── */
  function buildSheets() {
    var m = metrics();
    var boards = m.boards;
    var pays = m.payments;
    var days = dailySeries();
    var tickets = state.tickets || [];
    var logs = state.audit || [];
    var stamp = fmtDateTime(new Date().toISOString());

    var summary = [
      [{ v: 'CLAPO 운영 리포트', s: 4 }, '', '', ''],
      ['생성 시각', stamp, '', ''],
      ['데이터 소스', '로컬 리허설 (localStorage ' + m.liveCount + '건 + 데모 ' + m.demoCount + '건)', '', ''],
      ['', '', '', ''],
      [{ v: '핵심 지표', s: 2 }, { v: '값', s: 2 }, { v: '비고', s: 2 }, ''],
      ['총 보드 수', boards.length, '실데이터 ' + m.liveCount + ' · 데모 ' + m.demoCount],
      ['유료 전환 보드', m.paidBoards, '전환율 ' + pct(m.conv)],
      ['· 단건 패스', m.single, '₩4,900 / $6.99'],
      ['· 팀 구독', m.team, '₩29,000 / $24'],
      ['추정 총 매출 (KRW)', m.krw, '환불 완료 ' + fmtKrw(m.refundKrw)],
      ['추정 총 매출 (USD)', m.usd, '환불 완료 ' + fmtUsd(m.refundUsd)],
      ['완료 결제', pays.filter(function (p) { return p.status === 'paid'; }).length, ''],
      ['환불 완료', pays.filter(function (p) { return p.status === 'refunded'; }).length, ''],
      ['실패 결제', pays.filter(function (p) { return p.status === 'failed'; }).length, ''],
      ['미처리 CS', m.openTickets.length, '환불 요청 ' + m.openRefund + '건'],
      ['차단된 보드', m.blocked, '신고 처리'],
      ['축하 목적', purposes.length, '기본 ' + BASE_IDS.length + ' · 활성 ' + purposes.filter(function (p) { return p.active; }).length],
      ['운영 로그', logs.length, '최근 500건 보관'],
      ['', '', '', ''],
      [{ v: '플랜별 요약', s: 2 }, { v: '건수', s: 2 }, { v: '매출 KRW', s: 2 }, { v: '매출 USD', s: 2 }],
      ['단건 패스', m.single, sumBy(pays, 'single', 'KRW'), sumBy(pays, 'single', 'USD')],
      ['팀 구독', m.team, sumBy(pays, 'team', 'KRW'), sumBy(pays, 'team', 'USD')],
      ['무료', boards.length - m.paidBoards, 0, 0],
      ['', '', '', ''],
      [{ v: '통화별 요약', s: 2 }, { v: '건수', s: 2 }, { v: '합계', s: 2 }, ''],
      ['KRW 결제', pays.filter(function (p) { return p.currency === 'KRW' && p.status === 'paid'; }).length, fmtKrw(m.krw)],
      ['USD 결제', pays.filter(function (p) { return p.currency === 'USD' && p.status === 'paid'; }).length, fmtUsd(m.usd)],
      ['', '', '', ''],
      [{ v: '최근 7일 추이', s: 2 }, { v: '생성', s: 2 }, { v: '선물 공개', s: 2 }, { v: '유료', s: 2 }]
    ];
    days.slice(-7).forEach(function (d) {
      summary.push([d.key, d.created, d.revealed, d.paid]);
    });

    var payRows = [[
      { v: '주문번호', s: 2 }, { v: '결제일시', s: 2 }, { v: '플랜', s: 2 }, { v: '통화', s: 2 },
      { v: '금액', s: 2 }, { v: '결제수단', s: 2 }, { v: '상태', s: 2 }, { v: '보드 ID', s: 2 }, { v: '데이터', s: 2 }
    ]];
    pays.forEach(function (p) {
      payRows.push([
        p.id,
        fmtDateTime(p.at),
        p.plan === 'team' ? '팀 구독' : '단건 패스',
        p.currency,
        p.amount,
        t('adm.method.' + p.method),
        t('adm.pay.st.' + p.status),
        p.board,
        p.live ? '실데이터' : '데모'
      ]);
    });

    var boardRows = [[
      { v: '보드 ID', s: 2 }, { v: '제목', s: 2 }, { v: '주선자', s: 2 }, { v: '참여자', s: 2 },
      { v: '플랜', s: 2 }, { v: '상태', s: 2 }, { v: '차단', s: 2 }, { v: '생성일', s: 2 }, { v: '언어', s: 2 }, { v: '데이터', s: 2 }
    ]];
    boards.forEach(function (b) {
      boardRows.push([
        b.id,
        boardTitle(b) || '-',
        b.organizer || '-',
        b.people,
        b.plan === 'team' ? '팀 구독' : b.plan === 'single' ? '단건 패스' : '무료',
        b.blocked ? '차단' : '공개',
        b.blocked ? 'Y' : 'N',
        fmtDateTime(b.createdAt),
        b.locale === 'en' ? 'EN' : 'KO',
        b.live ? '실데이터' : '데모'
      ]);
    });

    var csRows = [[
      { v: '티켓 ID', s: 2 }, { v: '접수일시', s: 2 }, { v: '유형', s: 2 }, { v: '제목', s: 2 },
      { v: '상태', s: 2 }, { v: '관련 주문', s: 2 }, { v: '처리 메모', s: 2 }
    ]];
    tickets.forEach(function (x) {
      csRows.push([
        x.id, fmtDateTime(x.at), t('adm.cs.type.' + x.type), x.subject,
        t('adm.cs.st.' + x.status), x.order || '', x.memo || ''
      ]);
    });

    var trendRows = [[
      { v: '일자', s: 2 }, { v: '보드 생성', s: 2 }, { v: '선물 공개', s: 2 }, { v: '유료 전환', s: 2 },
      { v: '매출 KRW', s: 2 }, { v: '매출 USD', s: 2 }, { v: 'KO 보드', s: 2 }, { v: 'EN 보드', s: 2 }
    ]];
    days.forEach(function (d) {
      trendRows.push([d.key, d.created, d.revealed, d.paid, d.krw, Math.round(d.usd * 100) / 100, d.ko, d.en]);
    });

    var logRows = [[
      { v: '시각', s: 2 }, { v: '계정', s: 2 }, { v: '권한', s: 2 }, { v: '행위', s: 2 }, { v: '대상', s: 2 }, { v: '변경 내용', s: 2 }
    ]];
    logs.forEach(function (l) {
      logRows.push([
        fmtDateTime(l.at), l.account, l.account === 'cs' ? 'CS 담당' : l.account === 'admin' ? '관리자' : '-',
        t('adm.act.' + l.action), l.target || '', l.detail || ''
      ]);
    });

    var purposeRows = [[
      { v: '순서', s: 2 }, { v: '이모지', s: 2 }, { v: '한국어명', s: 2 }, { v: '영문명', s: 2 },
      { v: '키(ID)', s: 2 }, { v: '사용', s: 2 }, { v: '기본', s: 2 }
    ]];
    purposes.forEach(function (p, i) {
      purposeRows.push([i + 1, p.emoji, p.ko, p.en, p.id, p.active ? 'Y' : 'N', isBasePurpose(p.id) ? 'Y' : 'N']);
    });

    return [
      { name: '요약', cols: [24, 34, 34, 16], rows: summary },
      { name: '결제내역', cols: [30, 18, 14, 8, 12, 14, 12, 26, 10], rows: payRows },
      { name: '보드현황', cols: [26, 24, 14, 10, 12, 10, 8, 18, 8, 10], rows: boardRows },
      { name: 'CS문의', cols: [16, 18, 14, 38, 12, 30, 40], rows: csRows },
      { name: '통계추이', cols: [14, 12, 12, 12, 14, 12, 10, 10], rows: trendRows },
      { name: '운영로그', cols: [18, 10, 10, 16, 30, 46], rows: logRows },
      { name: '목적관리', cols: [8, 10, 20, 24, 22, 8, 8], rows: purposeRows }
    ];
  }

  function sumBy(pays, plan, currency) {
    var v = 0;
    pays.forEach(function (p) {
      if (p.plan === plan && p.currency === currency && p.status === 'paid') v += p.amount;
    });
    return currency === 'USD' ? Math.round(v * 100) / 100 : v;
  }

  function downloadXlsx() {
    if (!XLSX) { C.toast(t('adm.toast.failed')); return; }
    var d = new Date();
    var name = 'clapo-admin-' + ymd(d).replace(/-/g, '') + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + '.xlsx';
    var sheets = buildSheets();
    XLSX.download(name, sheets);
    var m = metrics();
    audit('XLSX_DOWNLOAD', name, '7시트 · 결제 ' + m.payments.length + '건 · 보드 ' + m.boards.length + '건 · CS ' + (state.tickets || []).length + '건 · 목적 ' + purposes.length + '건');
    save();
    refresh();
    C.toast(t('adm.toast.xlsx'));
  }

  document.getElementById('btn-xlsx').addEventListener('click', downloadXlsx);
  document.getElementById('btn-xlsx-top').addEventListener('click', downloadXlsx);

  /* ═════════════ V2: 선물·제휴 매칭 / B2B 문의·세팅 ═════════════ */
  var V2 = window.CLAPO_V2;
  if (V2 && V2.writeInquiries == null) {
    V2.writeInquiries = function () { return null; };
  }
  var affEditing = null;
  var b2bView = { status: 'all' };

  function affPurposeName(id) {
    if (!id || id === 'all') return t('adm.aff.allPurpose');
    var p = (purposes || []).filter(function (x) { return x.id === id; })[0];
    return p ? ((p.emoji ? p.emoji + ' ' : '') + (p.ko || p.en || id)) : id;
  }
  function affPurposeOptions(selected) {
    var sel = document.getElementById('aff-purpose');
    if (!sel) return;
    var html = '<option value="all">' + esc(t('adm.aff.allPurpose')) + '</option>';
    (purposes || []).forEach(function (p) {
      html += '<option value="' + esc(p.id) + '">' + esc((p.emoji ? p.emoji + ' ' : '') + (p.ko || p.en || p.id)) + '</option>';
    });
    sel.innerHTML = html;
    sel.value = selected || 'all';
  }

  function renderAffiliates() {
    var tbody = document.getElementById('aff-rows');
    if (!tbody || !V2) return;
    var list = V2.loadAffiliates();
    if (!list.length) {
      tbody.innerHTML = '<div class="adm-tr"><div class="adm-td adm-empty-cell"><p style="margin:12px 0;font-size:14.5px;color:#8B8492">' +
        esc(t('adm.aff.count', { total: 0, active: 0 })) + '</p></div></div>';
    } else {
      tbody.innerHTML = list.map(function (a, idx) {
        return '<div class="adm-tr" data-id="' + esc(a.id) + '"' + (a.active ? '' : ' style="opacity:.62"') + '>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.order')) + '"><span class="adm-mono">' + (idx + 1) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.aff.titleCol')) + '"><span class="adm-strong">' + esc(a.title) + '</span>' +
            '<span class="adm-mono aff-url" style="font-size:11.5px" title="' + esc(a.url) + '">' + esc(a.url) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.aff.channel')) + '"><span>' + esc(a.channel || '-') + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.aff.price')) + '"><span class="adm-strong">' + esc(a.price || '-') + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.aff.purpose')) + '"><span class="pill mute" style="font-size:12px">' + esc(affPurposeName(a.purpose)) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.active')) + '">' +
            '<button type="button" class="pill ' + (a.active ? 'ok' : 'mute') + ' pill-btn" data-act="aff-toggle" data-id="' + esc(a.id) + '" aria-pressed="' + String(a.active) + '">' +
            '<span class="pd"></span>' + esc(t(a.active ? 'adm.aff.on' : 'adm.aff.off')) + '</button></div>' +
          '<div class="adm-td cell-actions" data-label="' + esc(t('adm.t.actions')) + '"><div class="adm-actions">' +
            '<button type="button" class="adm-act soft" data-act="aff-edit" data-id="' + esc(a.id) + '">' + esc(t('adm.aff.edit')) + '</button>' +
            '<button type="button" class="adm-act danger" data-act="aff-del" data-id="' + esc(a.id) + '">' + esc(t('adm.aff.del')) + '</button>' +
          '</div></div></div>';
      }).join('');
    }
    var active = list.filter(function (a) { return a.active; }).length;
    var cnt = document.getElementById('aff-count');
    if (cnt) cnt.textContent = t('adm.aff.count', { total: list.length, active: active });
    var pv = document.getElementById('aff-preview');
    if (pv) pv.innerHTML = V2.slotHTML({ occasion: 'birthday', locale: 'ko' });
  }

  function openAffModal(id) {
    if (!V2) return;
    affEditing = id || null;
    var a = id ? V2.loadAffiliates().filter(function (x) { return x.id === id; })[0] : null;
    document.getElementById('aff-modal-title').textContent = t(a ? 'adm.aff.editTitle' : 'adm.aff.addTitle');
    document.getElementById('aff-title').value = a ? a.title : '';
    document.getElementById('aff-channel').value = a ? a.channel : '';
    document.getElementById('aff-price').value = a ? a.price : '';
    document.getElementById('aff-url').value = a ? (a.url === '#' ? '' : a.url) : '';
    affPurposeOptions(a ? a.purpose : 'all');
    document.getElementById('aff-err').hidden = true;
    C.syncClearButtons(document.getElementById('modal-affiliate'));
    C.openModal('affiliate');
  }

  function saveAffiliate() {
    var title = document.getElementById('aff-title').value.trim();
    var url = document.getElementById('aff-url').value.trim();
    var err = document.getElementById('aff-err');
    if (!title || !url) { err.textContent = t('adm.aff.needTitle'); err.hidden = false; return; }
    if (!/^https?:\/\//i.test(url)) { err.textContent = t('adm.aff.needUrl'); err.hidden = false; return; }
    var list = V2.loadAffiliates();
    var channel = document.getElementById('aff-channel').value.trim();
    var price = document.getElementById('aff-price').value.trim();
    var purpose = document.getElementById('aff-purpose').value || 'all';
    if (affEditing) {
      var a = list.filter(function (x) { return x.id === affEditing; })[0];
      if (a) { a.title = title; a.channel = channel; a.price = price; a.url = url; a.purpose = purpose; }
    } else {
      list.push({ id: 'af_' + S.token(8).toLowerCase(), title: title, channel: channel, price: price, url: url, purpose: purpose, active: true, order: list.length });
    }
    V2.saveAffiliates(list);
    audit(affEditing ? 'AFF_UPDATE' : 'AFF_ADD', affEditing || title, title + ' · ' + affPurposeName(purpose));
    C.closeModal('affiliate');
    renderAffiliates();
    C.toast(t('adm.aff.saved'));
  }

  function toggleAffiliate(id) {
    var list = V2.loadAffiliates();
    var a = list.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    a.active = !a.active;
    V2.saveAffiliates(list);
    audit('AFF_TOGGLE', id, a.title + ' → ' + t(a.active ? 'adm.aff.on' : 'adm.aff.off'));
    renderAffiliates();
  }

  async function deleteAffiliate(id) {
    var list = V2.loadAffiliates();
    var a = list.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    var yes = await C.confirm({ title: t('adm.aff.delTitle'), body: t('adm.aff.delBody'), okText: t('adm.aff.del'), cancelText: t('adm.confirm.cancel') });
    if (!yes) return;
    V2.saveAffiliates(list.filter(function (x) { return x.id !== id; }));
    audit('AFF_DELETE', id, a.title);
    renderAffiliates();
    C.toast(t('adm.aff.deleted'));
  }

  /* ---------- B2B ---------- */
  function b2bStatusOptions(cur) {
    return ['new', 'review', 'sent', 'done'].map(function (s) {
      return '<option value="' + s + '"' + (s === cur ? ' selected' : '') + '>' + esc(t('adm.b2b.st.' + s)) + '</option>';
    }).join('');
  }

  function syncInquiryFilter() {
    var f = document.getElementById('b2b-filter');
    if (f) b2bView.status = f.value || 'all';
  }

  function renderB2B() {
    var tbody = document.getElementById('b2b-rows');
    if (!tbody || !V2) return;
    var all = V2.inquiries();
    var list = all.filter(function (x) { return b2bView.status === 'all' || x.status === b2bView.status; });
    if (!list.length) {
      tbody.innerHTML = '<div class="adm-tr"><div class="adm-td adm-empty-cell"><p style="margin:12px 0;font-size:14.5px;line-height:1.6;color:#8B8492">' +
        esc(t('adm.b2b.empty')) + '</p></div></div>';
    } else {
      tbody.innerHTML = list.map(function (x) {
        return '<div class="adm-tr" data-id="' + esc(x.id) + '">' +
          '<div class="adm-td" data-label="' + esc(t('adm.b2b.col.when')) + '"><span class="adm-mono" style="font-size:12px">' + esc(fmtDateTime(x.createdAt)) + '</span>' +
            '<span class="adm-mono" style="font-size:11.5px">' + esc(x.id) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.b2b.col.company')) + '"><span class="adm-strong">' + esc(x.company) + '</span>' +
            '<span style="font-size:12px;color:#8B8492;word-break:break-all">' + esc(x.contact) + ' · ' + esc(x.email) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.aff.purpose')) + '"><span class="pill mute" style="font-size:12px">' + esc(x.purposeLabel || x.purpose) + '</span></div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.b2b.col.pkg')) + '"><span class="adm-strong">' + esc(x.pkgLabel) + '</span>' +
            (x.price ? '<span style="font-size:12px;color:#8B8492">' + esc(x.price) + '</span>' : '') + '</div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.b2b.col.when2')) + '"><span>' + esc(x.scheduleLabel || '-') + '</span>' +
            (x.date ? '<span style="font-size:12px;color:#8B8492">' + esc(x.date) + '</span>' : '') + '</div>' +
          '<div class="adm-td" data-label="' + esc(t('adm.t.status')) + '"><select class="adm-select" data-b2b-status="' + esc(x.id) + '" style="min-height:40px;font-size:13px">' +
            b2bStatusOptions(x.status) + '</select></div>' +
          '<div class="adm-td cell-actions" data-label="' + esc(t('adm.t.actions')) + '"><div class="adm-actions">' +
            '<button type="button" class="adm-act soft" data-act="b2b-set" data-id="' + esc(x.id) + '">' + esc(t('adm.b2b.setTitle')) + '</button>' +
            '<button type="button" class="adm-act danger" data-act="b2b-del" data-id="' + esc(x.id) + '">' + esc(t('adm.aff.del')) + '</button>' +
          '</div></div></div>';
      }).join('');
    }
    var cnt = document.getElementById('b2b-count');
    if (cnt) cnt.textContent = t('adm.b2b.count', { total: all.length, newCount: all.filter(function (x) { return x.status === 'new'; }).length });
    fillInquiryOptions(all);
    setBadge('badge-b2b', all.filter(function (x) { return x.status === 'new'; }).length);
  }

  function fillInquiryOptions(all) {
    var sel = document.getElementById('set-inquiry');
    if (!sel) return;
    var cur = sel.value;
    sel.innerHTML = '<option value="">' + esc(t('adm.b2b.setNoInquiry')) + '</option>' +
      (all || []).map(function (x) {
        return '<option value="' + esc(x.id) + '">' + esc(x.company + ' · ' + x.pkgLabel + ' · ' + fmtDate(x.createdAt)) + '</option>';
      }).join('');
    if (cur) sel.value = cur;
  }

  function setB2BStatus(id, status) {
    var list = V2.inquiries();
    var x = list.filter(function (y) { return y.id === id; })[0];
    if (!x) return;
    x.status = status;
    V2.writeInquiries(list);
    audit('B2B_STATUS', id, x.company + ' · ' + t('adm.b2b.st.' + status));
    renderB2B();
    C.toast(t('adm.b2b.statusChanged'));
  }

  async function deleteB2B(id) {
    var list = V2.inquiries();
    var x = list.filter(function (y) { return y.id === id; })[0];
    if (!x) return;
    var yes = await C.confirm({ title: t('adm.b2b.delTitle'), body: t('adm.b2b.delBody'), okText: t('adm.aff.del'), cancelText: t('adm.confirm.cancel') });
    if (!yes) return;
    V2.writeInquiries(list.filter(function (y) { return y.id !== id; }));
    audit('B2B_DELETE', id, x.company);
    renderB2B();
    C.toast(t('adm.b2b.deleted'));
  }

  /* ---------- 고객사 3분 세팅 ---------- */
  function colorOf(v) {
    var hex = String(v || '').trim();
    return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#FF5A36';
  }
  function settingValues() {
    var name = (document.getElementById('set-name') || {}).value || '';
    var logo = (document.getElementById('set-logo') || {}).value || '';
    var welcome = (document.getElementById('set-welcome') || {}).value || '';
    var hex = (document.getElementById('set-color-hex') || {}).value || '';
    return {
      name: name.trim() || '고객사',
      logo: logo.trim(),
      color: colorOf(hex),
      welcome: welcome.trim() || '우리 팀의 새로운 시작을 함께 축하해요'
    };
  }
  function renderSettingPreview() {
    var host = document.getElementById('set-preview');
    if (!host) return;
    var v = settingValues();
    host.innerHTML = '<div class="set-board" style="--brand:' + esc(v.color) + '">' +
      '<div class="set-brand"><span class="logo">' +
        (v.logo ? '<img src="' + esc(v.logo) + '" alt="" onerror="this.style.display=\'none\'">' : esc(v.name.slice(0, 1))) +
      '</span><b>' + esc(v.name) + '</b></div>' +
      '<span class="kicker">브랜드 축하 보드</span>' +
      '<h3>' + esc(v.welcome) + '</h3>' +
      '<p>인원 무제한 · 무료 포장 · 기념 PDF · 보관 1년</p>' +
      '<div class="set-cards"><i></i><i></i><i></i></div>' +
    '</div>';
  }
  function loadSettingFor(id) {
    var sel = document.getElementById('set-inquiry');
    if (sel) sel.value = id || '';
    var inq = (V2.inquiries() || []).filter(function (x) { return x.id === id; })[0];
    if (!id || !inq) { renderSettingPreview(); return; }
    var st = inq.setting || V2.loadSetting() || {};
    document.getElementById('set-name').value = st.name || inq.company || '';
    document.getElementById('set-logo').value = st.logoUrl || '';
    document.getElementById('set-welcome').value = st.welcome || '';
    var c = colorOf(st.color || '#FF5A36');
    document.getElementById('set-color').value = c;
    document.getElementById('set-color-hex').value = c;
    C.syncClearButtons(document.getElementById('app-view'));
    renderSettingPreview();
  }
  function saveSetting() {
    var v = settingValues();
    var sel = document.getElementById('set-inquiry');
    var inqId = sel ? sel.value : '';
    var obj = { name: v.name, logoUrl: v.logo, color: v.color, welcome: v.welcome, inquiryId: inqId || null, savedAt: new Date().toISOString() };
    V2.saveSetting(obj);
    if (inqId) {
      var list = V2.inquiries();
      var inq = list.filter(function (x) { return x.id === inqId; })[0];
      if (inq) { inq.setting = obj; V2.writeInquiries(list); }
    }
    audit('B2B_SETTING', inqId || v.name, v.name + ' · ' + v.color + ' · ' + v.welcome);
    renderB2B();
    C.toast(t('adm.b2b.setSaved'));
  }

  function bindV2() {
    if (!V2) return;
    var ids = ['btn-aff-add', 'btn-aff-reset', 'aff-save', 'btn-b2b-refresh', 'btn-set-save', 'btn-set-reset'];
    ids.forEach(function (id) { var el = document.getElementById(id); if (el) el.dataset.v2bound = '1'; });

    var add = document.getElementById('btn-aff-add');
    if (add) add.addEventListener('click', function () { openAffModal(null); });
    var rst = document.getElementById('btn-aff-reset');
    if (rst) rst.addEventListener('click', function () {
      V2.resetAffiliates();
      audit('AFF_RESET', 'affiliates', '기본 샘플 데이터 복원');
      renderAffiliates();
      C.toast(t('adm.aff.resetDone'));
    });
    var sv = document.getElementById('aff-save');
    if (sv) sv.addEventListener('click', saveAffiliate);

    var rf = document.getElementById('btn-b2b-refresh');
    if (rf) rf.addEventListener('click', function () { renderB2B(); renderAffiliates(); });
    var bf = document.getElementById('b2b-filter');
    if (bf) bf.addEventListener('change', function () { b2bView.status = bf.value; renderB2B(); });

    var color = document.getElementById('set-color');
    var hex = document.getElementById('set-color-hex');
    if (color && hex) {
      color.addEventListener('input', function () { hex.value = color.value.toUpperCase(); renderSettingPreview(); });
      hex.addEventListener('input', function () { if (/^#[0-9a-fA-F]{6}$/.test(hex.value)) { color.value = hex.value; renderSettingPreview(); } });
    }
    ['set-name', 'set-logo', 'set-welcome'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', renderSettingPreview);
    });
    var si = document.getElementById('set-inquiry');
    if (si) si.addEventListener('change', function () { loadSettingFor(si.value); });
    var ss = document.getElementById('btn-set-save');
    if (ss) ss.addEventListener('click', saveSetting);
    var sr = document.getElementById('btn-set-reset');
    if (sr) sr.addEventListener('click', function () {
      document.getElementById('set-name').value = '';
      document.getElementById('set-logo').value = '';
      document.getElementById('set-welcome').value = '';
      document.getElementById('set-color').value = '#FF5A36';
      document.getElementById('set-color-hex').value = '#FF5A36';
      loadSettingFor('');
    });

    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!b) return;
      var act = b.getAttribute('data-act');
      var id = b.getAttribute('data-id');
      if (act === 'aff-edit') openAffModal(id);
      else if (act === 'aff-toggle') toggleAffiliate(id);
      else if (act === 'aff-del') deleteAffiliate(id);
      else if (act === 'b2b-set') { loadSettingFor(id); var card = document.getElementById('set-preview'); if (card && card.scrollIntoView) card.scrollIntoView({ block: 'center' }); }
      else if (act === 'b2b-del') deleteB2B(id);
    });
    document.addEventListener('change', function (e) {
      var s = e.target;
      if (s && s.getAttribute && s.getAttribute('data-b2b-status')) setB2BStatus(s.getAttribute('data-b2b-status'), s.value);
    });

    C.attachClearButtons(document.getElementById('modal-affiliate'));
    renderAffiliates();
    fillInquiryOptions(V2.inquiries());
    renderSettingPreview();
    var st = V2.loadSetting();
    if (st) {
      document.getElementById('set-name').value = st.name || '';
      document.getElementById('set-logo').value = st.logoUrl || '';
      document.getElementById('set-welcome').value = st.welcome || '';
      var c = colorOf(st.color || '#FF5A36');
      document.getElementById('set-color').value = c;
      document.getElementById('set-color-hex').value = c;
      C.syncClearButtons(document.getElementById('app-view'));
      renderSettingPreview();
    }
  }
  bindV2();

  /* ─────────────────────── 언어 전환 ─────────────────────── */
  document.addEventListener('clapo:lang', function () {
    /* 정적 라벨은 CLAPO.initLang 이 갱신. 동적 영역은 여기서 다시 그린다. */
    if (!session) {
      var lv = document.getElementById('login-view');
      if (lv) lv.setAttribute('lang', I.lang);
      return;
    }
    buildActionOptions();
    renderAll();
    setPanel(view.panel, { noScroll: true });
  });

  /* ─────────────────────── 초기화 ─────────────────────── */
  function initChrome() {
    C.qsa('.brand').forEach(function (b) {
      if (!b.querySelector('svg')) b.innerHTML = C.logoMark() + 'clapo.';
    });
    C.qsa('[data-icon]').forEach(function (el) {
      var n = el.dataset.icon;
      el.innerHTML = iconOf(n);
    });
    C.initLang();
    C.initModals();
  }

  function boot() {
    initChrome();
    loadState();
    loadPurposes();
    C.attachClearButtons(document);
    bindFilters();

    var raw = null;
    try { raw = sessionStorage.getItem(SKEY); } catch (e) {}
    var s = raw ? safeJSON(raw, null) : null;
    if (s && ACCOUNTS[s.id]) {
      session = { id: s.id, role: s.role, at: s.at };
      enterApp();
    } else {
      loginView.hidden = false;
      appView.hidden = true;
      setPanel('dashboard', { noScroll: true });
      document.getElementById('adm-id').value = '';
      C.syncClearButtons(document.getElementById('login-form'));
      setTimeout(function () {
        try { document.getElementById('adm-id').focus({ preventScroll: true }); } catch (e) {}
      }, 120);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
