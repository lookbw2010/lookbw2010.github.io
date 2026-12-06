/* ==========================================================================
   CLAPO — 법적 문서 (이용약관 · 개인정보처리방침 · 환불정책)
   P1 푸터 모달과 legal.html 페이지가 같은 원문을 사용합니다.
   ※ 정식 오픈 전 법률 검토를 거쳐 확정할 초안이며, Paddle 심사 요건(3종 상시 게시)을 충족합니다.
   ========================================================================== */
(function (global) {
  'use strict';
  var UPDATED = '2026-12-06';
  var CONTACT = 'support@clapo.io';

  var DOCS = {
    ko: {
      terms: {
        title: '이용약관',
        updated: '시행일 ' + UPDATED,
        sections: [
          { h: '제1조 목적', p: ['본 약관은 CLAPO(이하 "서비스")가 제공하는 축하 메시지 수집·선물 공개·기념물 저장 서비스의 이용 조건과 절차, 회사와 이용자의 권리·의무를 정하는 것을 목적으로 합니다.'] },
          { h: '제2조 정의', p: ['"보드"란 하나의 링크로 여러 사람의 메시지·사진·음성을 모으는 단위를 말합니다.', '"주선자"란 보드를 만들고 참여 링크를 배포하며, 포장(유료 결제)과 관리를 담당하는 이용자입니다.', '"참여자"란 링크를 통해 카드를 남기는 이용자이며, 회원가입과 결제 의무가 없습니다.', '"선물 공개 화면"이란 모인 카드를 받는 사람에게 순차적으로 보여 주는 화면을 말합니다.'] },
          { h: '제3조 약관의 게시와 변경', p: ['서비스는 본 약관을 초기 화면과 연결된 페이지에 게시합니다. 약관을 변경하는 경우 시행일 7일 전(이용자에게 불리한 변경은 30일 전)에 공지합니다.'] },
          { h: '제4조 서비스의 제공', p: ['서비스는 회원가입 없이 이용할 수 있으며, 보드 생성과 참여는 무료입니다.', '무료 보드는 참여 인원 10명까지, 보관 기간은 생성일로부터 90일입니다. 유료로 포장한 보드는 인원 제한 없이 1년간 보관됩니다.', '서비스는 정적 웹과 클라우드 인프라로 운영되며, 점검·장애 시 사전 또는 사후 공지합니다.'] },
          { h: '제5조 이용자의 의무', p: ['이용자는 타인의 권리를 침해하거나, 욕설·혐오·음란·불법 정보를 게시해서는 안 됩니다.', '주선자는 관리자 시크릿 링크를 스스로 보관해야 하며, 이를 제3자에게 공개하여 발생한 결과에 대해 서비스는 책임지지 않습니다.', '참여자가 입력한 표시 이름은 실명 인증 없이 저장되며, 열람 링크를 가진 사람에게만 표시됩니다.'] },
          { h: '제6조 게시물의 관리', p: ['주선자는 관리 화면에서 카드를 숨김·삭제할 수 있습니다. 서비스는 신고 또는 약관 위반이 확인된 게시물을 사전 통지 없이 숨김 처리할 수 있습니다.'] },
          { h: '제7조 유료 서비스와 결제', p: ['유료 서비스는 단건 패스와 팀 구독(월)으로 제공되며, 가격과 혜택은 요금제 페이지에 표시합니다.', '결제·영수증 발급·세금 처리·분쟁 대응은 판매 대행사(Merchant of Record)인 Paddle이 수행합니다.', '결제가 완료되면 보드는 포장 상태로 전환되고 워터마크가 제거되며, 기념 PDF 내보내기가 열립니다.'] },
          { h: '제8조 서비스의 중단과 종료', p: ['서비스는 사업 종료·운영상 불가피한 사유가 있을 때 서비스를 중단할 수 있으며, 이 경우 보관 중인 보드의 열람 기간을 고려해 사전에 공지합니다.'] },
          { h: '제9조 책임의 제한', p: ['서비스는 이용자가 입력한 내용의 정확성·적법성에 대해 책임지지 않으며, 천재지변·통신 장애 등 불가항력으로 인한 손해에 대해 책임을 지지 않습니다.', '무료 이용 구간에서 발생한 데이터 손실에 대해서는 고의·중과실이 없는 한 보상하지 않습니다.'] },
          { h: '제10조 준거법 및 관할', p: ['본 약관은 대한민국 법률에 따르며, 분쟁은 서비스 운영자의 소재지를 관할하는 법원을 제1심 관할로 합니다.'] },
          { h: '문의', p: ['서비스 문의는 이메일(' + CONTACT + ')로만 접수합니다. 전화 상담은 운영하지 않습니다.'] }
        ]
      },
      privacy: {
        title: '개인정보처리방침',
        updated: '시행일 ' + UPDATED,
        sections: [
          { h: '1. 수집하지 않는 정보', p: ['서비스는 회원가입 계정, 이메일, 전화번호, 주소, 생년월일, 위치 정보, 카드 정보를 수집하지 않습니다.', '카드 결제 정보는 Paddle이 직접 처리하며, 서비스는 카드번호를 저장하거나 전송받지 않습니다.'] },
          { h: '2. 처리하는 정보', p: ['보드 설정값: 목적, 받는 분 이름, 주선자 닉네임, 테마, 언어, 생성·만료 시각', '카드 정보: 참여자가 입력한 표시 이름, 메시지, 사진, 음성, 작성 시각, 숨김 여부', '결제 상태: 결제 상품 종류, 결제 완료 시각, Paddle 거래 식별자(카드 정보 아님)', '요청 제한: 악용 방지를 위해 IP를 되돌릴 수 없게 변환한 해시값을 최대 24시간 보관합니다. IP 원문은 저장하지 않습니다.'] },
          { h: '3. 처리 목적', p: ['보드 생성·참여·선물 공개·관리 기능 제공, 결제 상태 확인, 스팸·욕설 방지, 보관 기간 경과 후 파기.'] },
          { h: '4. 보관 기간과 파기', p: ['무료 보드는 생성일로부터 90일, 유료 보드는 1년 후 자동 파기됩니다. 주선자가 보드를 삭제하면 카드·사진·음성이 즉시 파기됩니다.', '파기 방법: 데이터베이스 행 삭제와 파일 저장소 삭제를 같은 배치에서 처리하여 남는 파일이 없도록 합니다.'] },
          { h: '5. 제3자 제공 및 처리 위탁', p: ['결제: Paddle(판매 대행, 영수증·세금·분쟁 처리)', '인프라: Cloudflare(정적 호스팅), Supabase(데이터베이스·파일 저장)', '서비스는 위 목적 외로 개인정보를 판매하거나 제공하지 않습니다.'] },
          { h: '6. 이용자의 권리', p: ['참여자와 주선자는 언제든지 자신이 남긴 카드의 삭제를 주선자에게 요청할 수 있으며, 주선자는 관리 화면에서 즉시 삭제할 수 있습니다.', '관리자 시크릿 링크를 가진 주선자는 보드 전체를 즉시 삭제할 수 있습니다.'] },
          { h: '7. 안전성 확보 조치', p: ['관리 권한은 계정·비밀번호가 아닌 추측 불가능한 시크릿 링크로 부여하고, 서버에는 해시값만 저장합니다.', '미디어는 비공개 저장소에 두고, 열람 시 짧은 유효기간의 서명 URL로 제공합니다.', '검색엔진에는 보드·선물 공개·관리 화면을 노출하지 않습니다(noindex).'] },
          { h: '8. 쿠키와 분석', p: ['서비스는 로그인 쿠키를 사용하지 않습니다. 언어 설정과 보드 백업은 이용자 기기의 브라우저 저장소(localStorage)에만 보관되며 서버로 전송되지 않습니다.', '방문 통계는 쿠키를 쓰지 않는 방식으로만 집계합니다.'] },
          { h: '9. 아동의 개인정보', p: ['서비스는 만 14세 미만 아동을 대상으로 하지 않으며, 아동의 개인정보를 의도적으로 수집하지 않습니다.'] },
          { h: '10. 문의', p: ['개인정보 관련 문의는 이메일(' + CONTACT + ')로 접수합니다. 전화 상담은 운영하지 않습니다.'] }
        ]
      },
      refund: {
        title: '환불정책',
        updated: '시행일 ' + UPDATED,
        sections: [
          { h: '1. 기본 원칙', p: ['CLAPO의 유료 상품은 디지털 콘텐츠(선물 공개 화면 열람·기념 PDF)입니다. 전자상거래법 제17조 제2항에 따라, 디지털 콘텐츠의 제공이 개시된 경우에는 청약철회(환불)가 제한됩니다.'] },
          { h: '2. 환불이 가능한 경우', p: ['① 결제 후 선물 공개 화면을 열지 않았고 기념 PDF를 생성하지 않은 경우(미개봉): 결제일로부터 7일 이내 요청 시 전액 환불합니다.', '② 시스템 오류로 선물 공개 화면이 정상 표시되지 않거나 결제가 중복된 경우: 확인 후 전액 환불 또는 재결제 처리합니다.', '③ 동일 보드에서 중복 결제가 발생한 경우: 중복분은 자동 또는 문의 접수 후 전액 환불합니다.'] },
          { h: '3. 환불이 제한되는 경우', p: ['선물 공개 화면 열람 또는 기념 PDF 생성 등 디지털 선물 포장의 제공이 개시된 이후에는 청약철회가 제한됩니다.', '받는 사람이 이미 선물 열기 링크를 연 경우, 단순 변심에 의한 환불은 어렵습니다.'] },
          { h: '4. 신청 방법과 처리 기간', p: ['환불은 이메일(' + CONTACT + ')로 보드의 선물 열기 링크 또는 결제 영수증의 거래 번호와 함께 요청해 주세요. 전화 상담은 운영하지 않습니다.', '접수 후 영업일 기준 3일 이내에 검토 결과를 회신하며, 승인 시 Paddle을 통해 결제 수단으로 환불합니다. 카드사에 따라 3~10 영업일이 추가로 걸릴 수 있습니다.'] },
          { h: '5. 결제·영수증·분쟁 처리', p: ['결제, 영수증 발급, 세금(부가세) 처리, 결제 분쟁(차지백) 대응은 판매 대행사(MoR)인 Paddle이 수행합니다. 영수증은 결제 시 입력한 이메일로 Paddle이 발송합니다.', 'Paddle 고객 포털에서 구독 해지와 결제 수단 변경을 직접 할 수 있습니다.'] },
          { h: '6. 팀 구독', p: ['팀 구독은 월 단위로 결제되며, 해지 시 다음 결제일부터 과금되지 않습니다. 이미 사용한 기간에 대한 부분 환불은 원칙적으로 제공하지 않습니다.'] }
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
