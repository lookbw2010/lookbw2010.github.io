/* ==========================================================================
   CLAPO — 법적 문서 (이용약관 · 개인정보처리방침 · 운영 안내)
   P1 푸터 모달과 legal.html 페이지가 같은 원문을 사용합니다.
   ※ 한국어판은 전면 무료 기준(결제·환불 없음)으로 정리했고, 영문판은 Paddle 유료 정책을 유지합니다.
   ※ 정식 오픈 전 법률 검토를 거쳐 확정할 초안입니다.
   ========================================================================== */
(function (global) {
  'use strict';
  var UPDATED = '2026-12-07';
  var CONTACT = 'support@clapo.io';

  var DOCS = {
    ko: {
      terms: {
        title: '이용약관',
        updated: '시행일 ' + UPDATED,
        sections: [
          { h: '제1조 목적', p: ['본 약관은 CLAPO(이하 "서비스")가 제공하는 축하 메시지 수집·선물 공개·기념물 저장 서비스의 이용 조건과 절차, 운영 주체와 이용자의 권리·의무를 정하는 것을 목적으로 합니다.'] },
          { h: '제2조 정의', p: ['"보드"란 하나의 링크로 여러 사람의 메시지·사진·음성을 모으는 단위를 말합니다.', '"주선자"란 보드를 만들고 참여 링크를 배포하며, 무료로 선물을 포장하고 보드를 관리하는 이용자입니다.', '"참여자"란 링크를 통해 카드를 남기는 이용자이며, 회원가입과 결제 의무가 없습니다.', '"선물 공개 화면"이란 모인 카드를 받는 사람에게 순차적으로 보여 주는 화면을 말합니다.'] },
          { h: '제3조 약관의 게시와 변경', p: ['서비스는 본 약관을 초기 화면과 연결된 페이지에 게시합니다. 약관을 변경하는 경우 시행일 7일 전(이용자에게 불리한 변경은 30일 전)에 공지합니다.'] },
          { h: '제4조 서비스의 제공', p: ['한국어판 서비스는 회원가입 없이 이용할 수 있으며, 보드 생성·참여·포장·선물 열기·기념 PDF 저장까지 전부 무료입니다.', '한국어판은 참여 인원 제한이 없고, 결제창과 카드 정보 입력이 없습니다. 보관 기간은 보드 생성일로부터 90일이며, 기업·단체 맞춤 이벤트는 별도 협의로 보관 기간을 정합니다.', '서비스는 정적 웹과 클라우드 인프라로 운영되며, 점검·장애 시 사전 또는 사후 공지합니다.'] },
          { h: '제5조 이용자의 의무', p: ['이용자는 타인의 권리를 침해하거나, 욕설·혐오·음란·불법 정보를 게시해서는 안 됩니다.', '주선자는 관리자 시크릿 링크를 스스로 보관해야 하며, 이를 제3자에게 공개하여 발생한 결과에 대해 서비스는 책임지지 않습니다.', '참여자가 입력한 표시 이름은 실명 인증 없이 저장되며, 열람 링크를 가진 사람에게만 표시됩니다.'] },
          { h: '제6조 게시물의 관리', p: ['주선자는 관리 화면에서 카드를 숨김·삭제할 수 있습니다. 서비스는 신고 또는 약관 위반이 확인된 게시물을 사전 통지 없이 숨김 처리할 수 있습니다.'] },
          { h: '제7조 무료 운영과 제휴·광고', p: ['한국어판은 개인·단체 모두 전면 무료이며, 유료 상품·정기 구독·환불 절차가 없습니다. 서비스는 카드 정보를 수집하거나 보관하지 않습니다.', '서비스는 선물 열기·포장 화면에 선물 제휴(어필리에이트) 추천과 하단 광고 지면을 두고, 해당 영역에 채널별 대가성 고지를 표시합니다. 제휴 링크를 통한 구매가 이루어지면 서비스 운영 주체가 일정액의 수수료를 제공받습니다.', '기업·단체 맞춤 이벤트는 운영 주체인 토브로스와 별도의 견적·계약으로 진행하며, 본 약관의 무료 서비스와 구분됩니다.'] },
          { h: '제8조 개인정보와 미디어', p: ['서비스는 회원가입 계정·연락처·카드 정보를 수집하지 않으며, 보드와 카드 미디어는 이용자 기기의 브라우저 저장소에 보관됩니다. 자세한 내용은 개인정보처리방침을 따릅니다.', '주선자가 보드를 삭제하면 카드·사진·음성이 즉시 삭제됩니다.'] },
          { h: '제9조 서비스의 중단과 종료', p: ['서비스는 사업 종료·운영상 불가피한 사유가 있을 때 서비스를 중단할 수 있으며, 이 경우 보관 중인 보드의 열람 기간을 고려해 사전에 공지합니다.'] },
          { h: '제10조 책임의 제한', p: ['서비스는 이용자가 입력한 내용의 정확성·적법성에 대해 책임지지 않으며, 천재지변·통신 장애 등 불가항력으로 인한 손해에 대해 책임을 지지 않습니다.', '무료로 제공되는 구간에서 발생한 데이터 손실에 대해서는 고의·중과실이 없는 한 보상하지 않습니다.'] },
          { h: '제11조 준거법 및 관할', p: ['본 약관은 대한민국 법률에 따르며, 분쟁은 서비스 운영자의 소재지를 관할하는 법원을 제1심 관할로 합니다.'] },
          { h: '문의', p: ['서비스 문의는 이메일(' + CONTACT + ')로만 접수합니다. 전화 상담은 운영하지 않습니다.'] }
        ]
      },
      privacy: {
        title: '개인정보처리방침',
        updated: '시행일 ' + UPDATED,
        sections: [
          { h: '1. 수집하지 않는 정보', p: ['서비스는 회원가입 계정, 비밀번호, 전화번호, 주소, 생년월일, 위치 정보, 카드 정보를 수집하지 않습니다.', '한국어판은 결제 기능이 없어 카드번호·계좌번호를 요구하지 않으며, 결제 대행사에 전달하지도 않습니다.'] },
          { h: '2. 처리하는 정보', p: ['보드 설정값: 목적, 받는 분 이름, 주선자 닉네임, 테마, 언어, 생성·만료 시각', '카드 정보: 참여자가 입력한 표시 이름, 메시지, 사진, 음성, 작성 시각, 숨김 여부 — 이용자 기기의 브라우저 저장소(localStorage·IndexedDB)에만 보관되고 서비스 서버로 전송되지 않습니다.', '기업·단체 문의: 이용자가 문의 폼에 직접 입력한 회사명·담당자 연락처·이메일. 문의 응대 목적으로만 사용하며, 메일 발송 전까지는 이용자 브라우저에 접수 초안으로 보관됩니다.', '접속 기록: 정적 파일 제공을 맡은 Cloudflare가 보안·장애 대응을 위해 IP·브라우저 정보를 일시적으로 처리할 수 있으며, 서비스는 이를 별도로 저장하지 않습니다.'] },
          { h: '3. 처리 목적', p: ['보드 생성·참여·선물 공개·관리 기능 제공, 악용·스팸 방지, 기업·단체 문의 응대, 보관 기간 경과 후 파기.'] },
          { h: '4. 보관 기간과 파기', p: ['보드는 생성일로부터 90일이 지나면 열람이 종료되며, 주선자가 보드를 삭제하면 카드·사진·음성이 즉시 파기됩니다. 브라우저에 남은 보드 목록은 이용자가 기기에서 직접 삭제할 수 있습니다.', '기업·단체 문의는 상담이 끝나면 지체 없이 파기하며, 이용자는 언제든 이메일로 삭제를 요청할 수 있습니다.', '서버 저장 방식으로 전환될 경우 보관 기간과 파기 절차를 이 방침에 먼저 반영해 고지합니다.'] },
          { h: '5. 제3자 제공 및 처리 위탁', p: ['인프라: Cloudflare(정적 호스팅)', '선물 제휴: 추천 카드를 눌러 이동한 판매처(카카오 선물하기·쿠팡·네이버 스마트스토어 등)는 해당 사이트의 개인정보처리방침이 적용됩니다. 서비스는 구매자 정보를 전달받지 않습니다.', '서비스는 위 목적 외로 개인정보를 판매하거나 제공하지 않습니다.'] },
          { h: '6. 이용자의 권리', p: ['참여자와 주선자는 언제든지 자신이 남긴 카드의 삭제를 주선자에게 요청할 수 있으며, 주선자는 관리 화면에서 즉시 삭제할 수 있습니다.', '관리자 시크릿 링크를 가진 주선자는 보드 전체를 즉시 삭제할 수 있습니다.'] },
          { h: '7. 안전성 확보 조치', p: ['관리 권한은 계정·비밀번호가 아닌 추측 불가능한 시크릿 링크로 부여합니다.', '서비스는 HTTPS로 제공되며, 검색엔진에는 보드·선물 공개·관리 화면을 노출하지 않습니다(noindex).'] },
          { h: '8. 쿠키와 분석', p: ['서비스는 로그인 쿠키를 사용하지 않습니다. 언어 설정과 보드 백업은 이용자 기기의 브라우저 저장소(localStorage)에만 보관되며 서버로 전송되지 않습니다.', '방문 통계는 쿠키를 쓰지 않는 방식으로만 집계합니다.'] },
          { h: '9. 아동의 개인정보', p: ['서비스는 만 14세 미만 아동을 대상으로 하지 않으며, 아동의 개인정보를 의도적으로 수집하지 않습니다.'] },
          { h: '10. 문의', p: ['개인정보 관련 문의는 이메일(' + CONTACT + ')로 접수합니다. 전화 상담은 운영하지 않습니다.'] }
        ]
      },
      refund: {
        title: '운영 안내',
        updated: '시행일 ' + UPDATED,
        sections: [
          { h: '1. 전면 무료', p: ['한국어판 CLAPO의 보드 서비스는 개인·단체 모두 전면 무료입니다. 결제창이 없고, 카드 정보를 받지 않으며, 환불 절차도 없습니다. 기업·단체 맞춤 이벤트만 별도 견적으로 진행합니다.'] },
          { h: '2. 무료로 제공되는 범위', p: ['보드 생성, 참여(인원 무제한), 글·사진·10초 음성, 감동 슬라이드쇼와 BGM, 기념 PDF 저장, CLAPO 워터마크 제거까지 모두 무료입니다.', '보관 기간은 생성일로부터 90일이며, 기업·단체 맞춤 이벤트는 별도 협의로 정합니다.'] },
          { h: '3. 운영 방식', p: ['서비스는 선물 열기·포장 화면의 선물 제휴(어필리에이트) 추천과 하단 광고 지면, 그리고 기업·단체 맞춤 이벤트 제작으로 운영합니다.', '참여자와 주선자에게 비용을 받지 않는 구조이며, 광고 지면은 판매 전까지 안내문만 표시합니다.'] },
          { h: '4. 제휴·광고 고지', p: ['선물 추천 영역의 제목 바로 아래에 "이 영역의 상품은 제휴(어필리에이트) 링크이며, 구매 시 CLAPO(토브로스)가 일정액의 수수료를 제공받습니다"를 표시합니다.', '쿠팡 파트너스 상품에는 "이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."를 함께 표시합니다.', '상품 가격·배송·교환·환불은 판매처 기준이며, 서비스는 판매 당사자가 아닙니다.'] },
          { h: '5. 보관과 삭제', p: ['보드는 생성일로부터 90일 뒤 열람이 종료되며, 주선자가 관리 화면에서 삭제하면 카드·사진·음성이 즉시 파기됩니다.', '브라우저에 저장된 보드 목록은 이용자가 기기에서 직접 삭제할 수 있습니다.'] },
          { h: '6. 기업·단체 맞춤 이벤트', p: ['기업·단체 행사는 운영 주체인 토브로스와 별도 견적·계약으로 진행합니다. 푸터의 [기업·단체 맞춤 문의]에서 목적·인원·규모·일정을 남기면 영업일 1일 안에 회신합니다.', '금액은 인원·규모와 행사 내용을 확인한 뒤 견적으로 안내하며, 화면에 미리 노출하지 않습니다.'] },
          { h: '7. 영문판', p: ['영문판(locale: en)은 무료 10명 이후 포장 시 단건 $6.99, 팀 월 $24의 유료 정책을 운영하며, 결제·환불은 영문 약관과 환불정책을 따릅니다.'] },
          { h: '8. 문의', p: ['서비스 문의는 이메일(' + CONTACT + ')로 접수합니다. 전화 상담은 운영하지 않습니다.'] }
        ]
      }
    },
    en: {
      terms: {
        title: 'Terms of Service',
        updated: 'Effective ' + UPDATED,
        sections: [
          { h: '1. Purpose', p: ['These terms set out the conditions for using CLAPO (the “Service”), a service that gathers celebration messages and reveals them as a gift, and the rights and obligations of the operator and users.'] },
          { h: '2. Definitions', p: ['“Board” means a single link that gathers messages, photos and voices from many people.', '“Organizer” means the user who creates the board, shares the link, and handles wrapping (paid checkout) and management.', '“Contributor” means a user who leaves a card via the link. Contributors never need an account or payment.', '“Reveal” means the presentation screen that shows the gathered cards to the recipient in sequence.'] },
          { h: '3. Posting and changes', p: ['These terms are posted on a page linked from the home screen. Changes are announced 7 days before they take effect (30 days for changes disadvantageous to users).'] },
          { h: '4. The service', p: ['The Service is usable without an account. Creating a board and contributing are free.', 'Free boards allow up to 10 contributors and are stored for 90 days from creation. Paid (wrapped) boards have no contributor limit and are stored for one year.', 'The Service runs on static web hosting and cloud infrastructure; maintenance and incidents are announced in advance or promptly afterwards.'] },
          { h: '5. User obligations', p: ['Users must not post content that infringes others’ rights or that is abusive, hateful, obscene or unlawful.', 'Organizers are responsible for keeping their organizer secret link safe. The Service is not liable for consequences of disclosing it.', 'Display names are stored without identity verification and are shown only to people holding the viewing link.'] },
          { h: '6. Content moderation', p: ['Organizers can hide or delete cards from the manage screen. The Service may hide content without prior notice where a report or breach of these terms is confirmed.'] },
          { h: '7. Paid services and payment', p: ['Paid services are a one-time pass and a monthly team plan; prices and benefits are shown on the pricing page.', 'Payment, receipts, tax handling and dispute response are performed by the merchant of record, Paddle.', 'Once payment completes, the board is marked wrapped, the watermark is removed, and keepsake PDF export opens.'] },
          { h: '8. Suspension and termination', p: ['The Service may be suspended for business closure or unavoidable operational reasons, with prior notice that accounts for the remaining viewing period of stored boards.'] },
          { h: '9. Limitation of liability', p: ['The Service is not responsible for the accuracy or legality of user content, nor for losses caused by force majeure or network failure.', 'Data loss on the free tier is not compensated absent intent or gross negligence.'] },
          { h: '10. Governing law', p: ['These terms are governed by the laws of the Republic of Korea, and the courts at the operator’s location have first-instance jurisdiction.'] },
          { h: 'Contact', p: ['Service inquiries are accepted by email only (' + CONTACT + '). We do not operate phone support.'] }
        ]
      },
      privacy: {
        title: 'Privacy Policy',
        updated: 'Effective ' + UPDATED,
        sections: [
          { h: '1. What we do not collect', p: ['We do not collect accounts, email addresses, phone numbers, postal addresses, dates of birth, location data or card details.', 'Card payments are handled directly by Paddle. We never store or receive card numbers.'] },
          { h: '2. What we process', p: ['Board settings: occasion, recipient name, organizer nickname, theme, language, creation and expiry times.', 'Card content: the display name, message, photo and voice a contributor provides, plus timestamps and hidden status.', 'Payment status: product type, paid time, and Paddle transaction identifier (not card data).', 'Rate limiting: a non-reversible hash of the IP address kept for up to 24 hours. Raw IP addresses are never stored.'] },
          { h: '3. Why we process it', p: ['To provide board creation, contribution, reveal and management; to confirm payment status; to prevent spam and abuse; and to purge data after the storage period.'] },
          { h: '4. Retention and deletion', p: ['Free boards are deleted after 90 days and paid boards after one year. When an organizer deletes a board, its cards, photos and voices are erased immediately.', 'Deletion runs database row removal and file storage removal in the same batch so no orphan files remain.'] },
          { h: '5. Processors and third parties', p: ['Payments: Paddle (merchant of record; receipts, tax, disputes).', 'Infrastructure: Cloudflare (static hosting), Supabase (database and file storage).', 'We never sell or share personal data beyond these purposes.'] },
          { h: '6. Your rights', p: ['Contributors may ask the organizer to delete a card they left, and the organizer can delete it immediately from the manage screen.', 'An organizer holding the secret link can delete the entire board at once.'] },
          { h: '7. Security measures', p: ['Management rights are granted through an unguessable secret link rather than an account; only a hash is stored server-side.', 'Media is kept in a private store and served through short-lived signed URLs.', 'Boards, reveals and manage screens are excluded from search engines (noindex).'] },
          { h: '8. Cookies and analytics', p: ['We do not use login cookies. Language settings and the board backup list live only in your browser (localStorage) and are never sent to a server.', 'Visit statistics are aggregated without cookies.'] },
          { h: '9. Children', p: ['The Service is not directed to children under 14, and we do not knowingly collect their personal data.'] },
          { h: '10. Contact', p: ['Privacy inquiries: ' + CONTACT + ' (email only; no phone support).'] }
        ]
      },
      refund: {
        title: 'Refund Policy',
        updated: 'Effective ' + UPDATED,
        sections: [
          { h: '1. Principle', p: ['CLAPO’s paid product is digital content (the reveal and the keepsake PDF). Under Article 17(2) of the Korean E-Commerce Act, the right of withdrawal (refund) is limited once delivery of digital content has begun.'] },
          { h: '2. When a refund is available', p: ['(1) Unopened: you have not viewed the reveal and have not generated the keepsake PDF — full refund on request within 7 days of payment.', '(2) System error: if the reveal does not display properly or a payment was duplicated, we refund in full or reprocess after verification.', '(3) Duplicate payment on the same board is refunded automatically or after inquiry.'] },
          { h: '3. When a refund is limited', p: ['Once delivery of the digital gift has begun — the reveal was viewed or the keepsake PDF generated — withdrawal is limited.', 'If the recipient has already opened the reveal link, a change-of-mind refund is generally not possible.'] },
          { h: '4. How to request', p: ['Email ' + CONTACT + ' with the reveal link or the transaction number on your Paddle receipt. We do not operate phone support.', 'We reply within 3 business days. Approved refunds are issued through Paddle to the original payment method; card issuers may take a further 3–10 business days.'] },
          { h: '5. Payments, receipts and disputes', p: ['Payment, receipts, VAT and chargeback handling are performed by the merchant of record, Paddle. Paddle sends receipts to the email entered at checkout.', 'You can cancel a subscription or change the payment method in the Paddle customer portal.'] },
          { h: '6. Team plan', p: ['The team plan bills monthly. After cancellation no further charges are made. Partial refunds for a period already used are not provided as a rule.'] }
        ]
      }
    }
  };

  global.CLAPO_LEGAL = {
    get: function (lang, key) {
      var set = DOCS[lang] || DOCS.en;
      return set[key] || null;
    },
    CONTACT: CONTACT
  };
})(window);
