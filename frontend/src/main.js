import './style.css';
const api=(import.meta.env.VITE_API_URL || '').replace(/\/$/,'');
const won=n=>n.toLocaleString('ko-KR')+'원';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const AUTH_KEY='unnine-auth';
const GUEST_KEY='unnine-guest';
let products=[], categories=[], selected=0, search='', enabled=false, detailId=null, authView=null, mypageView=false, authUser=null, social={kakao:false,naver:false}, payment={card_enabled:false,store_id:'',channel_key_card:''}, myOrders=[], lookupOrder=null, savedAddresses=[], selectedAddressId=null, addressFormMode='list', editingAddressId=null;
const PAY_PENDING_KEY='unnine-pay-pending';
const PAY_LAUNCH_KEY='unnine-pay-launch';
const PAY_CART_KEY='unnine-pay-cart';
let cart=[]; try {cart=JSON.parse(localStorage.getItem('unnine-cart')||'[]').filter(x=>Number.isInteger(x.id)&&Number.isInteger(x.quantity)&&x.quantity>0&&x.quantity<=100)}catch{}

function getToken(){try{return JSON.parse(localStorage.getItem(AUTH_KEY)||'null')?.token||''}catch{return ''}}
function isGuest(){return localStorage.getItem(GUEST_KEY)==='1'}
function setGuest(){localStorage.setItem(GUEST_KEY,'1')}
function clearGuest(){localStorage.removeItem(GUEST_KEY)}
function saveAuth(data){localStorage.setItem(AUTH_KEY,JSON.stringify(data));clearGuest();authUser=data.user;updateAccountUI()}
function clearAuth(){localStorage.removeItem(AUTH_KEY);authUser=null;updateAccountUI()}
function canCheckout(){return !!getToken()||isGuest()}

function opts(p){return (p.options&&p.options.length)?p.options:[{id:0,label:p.option||'기본',price:p.price}]}
function pickOpt(p,optionId){const list=opts(p);return list.find(o=>o.id===optionId)||list[0]}
function addonsFor(p,optionId){return (p.addons||[]).filter(a=>!a.option_ids?.length||a.option_ids.includes(optionId))}
function pickAddons(p,optionId,addonIds){const avail=addonsFor(p,optionId);const set=new Set(addonIds||[]);return avail.filter(a=>set.has(a.id))}
function lineUnit(p,optionId,addonIds){const o=pickOpt(p,optionId);return o.price+pickAddons(p,optionId,addonIds).reduce((n,a)=>n+a.price,0)}
function sameAddons(a,b){const x=[...(a||[])].sort((i,j)=>i-j).join(',');const y=[...(b||[])].sort((i,j)=>i-j).join(',');return x===y}
function image(p,cls='photo'){return `<img class="${cls}" src="${esc(p.image)}" alt="${esc(p.name)} 연출 사진" loading="lazy" decoding="async">`}
async function request(path,options={}){
  const headers={...(options.headers||{})};
  const token=getToken();
  if(token) headers.Authorization=`Bearer ${token}`;
  const r=await fetch(api+path,{...options,headers});
  const data=await r.json();
  if(!r.ok)throw new Error(typeof data.detail==='string'?data.detail:'입력 내용을 확인해 주세요.');
  return data;
}

const LOGO='https://pub-236307febd5647328aae37b69df5373d.r2.dev/brand/unnine-logo.webp?v=1';
const HERO_SLIDES=[
  {src:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/brand/hero-slide-breast.webp',alt:'육즙가득 국내산 닭가슴살',go:'shop'},
  {src:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/brand/hero-slide-award.webp',alt:'2026 한국소비자산업평가 닭고기 부문 우수',go:'about'},
  {src:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/brand/hero-slide-cuts.webp',alt:'정성스럽게 손질한 순살 언니네 통정육',go:'shop'},
  {src:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/brand/hero-slide-fresh.webp',alt:'신선하고 맛있는 닭',go:'shop'},
];
const FACILITY={
  exterior:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/facility/exterior.webp?v=2',
  signage:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/facility/signage.webp',
  hall:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/facility/hall.webp?v=2',
  freezer:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/facility/freezer.webp',
  storage:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/facility/storage.webp?v=2',
  stock:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/facility/stock.webp?v=2',
  coldroom:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/facility/coldroom.webp?v=2',
  hygiene:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/facility/hygiene.webp',
  award:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/facility/award.webp',
  plaque:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/facility/plaque.webp',
};
const CERTS={
  haccpMark:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/certs/haccp-mark.webp?v=2',
  haccpBadge:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/certs/haccp-badge.webp?v=2',
  haccp:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/certs/haccp-cert.webp',
  permit:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/certs/permit.webp',
  sales:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/certs/sales-license.webp',
  insurance:'https://pub-236307febd5647328aae37b69df5373d.r2.dev/certs/insurance.webp',
};

document.querySelector('#app').innerHTML=`<header class="${parseRoute().view==='home'?'home-mode':''}"><div class="top"><a href="#/" class="logo" aria-label="언니네닭 홈"><img src="${LOGO}" alt="언니네닭"></a><form id="search"><input aria-label="상품 검색" placeholder="어떤 상품을 찾으세요?"><button>검색</button></form><div class="top-actions"><button type="button" id="about-btn" class="account-btn">회사소개</button><button type="button" id="orders-btn" class="account-btn">주문내역</button><button type="button" id="account-btn" class="account-btn">로그인</button><button id="cart-open">장바구니 <span id="count">0</span></button></div></div></header><main>
<section id="home-view"><section class="hero hero-slider" aria-roledescription="carousel" aria-label="메인 배너"><div class="hero-track">${HERO_SLIDES.map((s,i)=>`<button type="button" class="hero-slide${i===0?' is-active':''}" data-hero-go="${s.go}" aria-hidden="${i===0?'false':'true'}"><img src="${s.src}" alt="${s.alt}" ${i===0?'decoding="async"':'loading="lazy" decoding="async"'}></button>`).join('')}</div><button type="button" class="hero-nav hero-prev" aria-label="이전 배너">‹</button><button type="button" class="hero-nav hero-next" aria-label="다음 배너">›</button><div class="hero-dots" role="tablist" aria-label="배너 선택">${HERO_SLIDES.map((_,i)=>`<button type="button" class="hero-dot${i===0?' is-active':''}" role="tab" aria-selected="${i===0?'true':'false'}" aria-label="${i+1}번 배너" data-hero-dot="${i}"></button>`).join('')}</div><p class="hero-count" aria-live="polite"><span data-hero-index>1</span> / ${HERO_SLIDES.length}</p></section><div class="category-nav-wrap"><nav id="nav" class="category-nav" aria-label="상품 카테고리"></nav><span class="category-nav-hint" aria-hidden="true">›</span></div><section id="catalog"><div class="title"><h2 id="title">전체상품</h2><span id="results" aria-live="polite"></span></div><p id="error" role="alert"></p><div id="grid" class="grid"></div></section>
<section class="trust-strip" aria-label="시설과 인증">
  <div class="trust-strip-copy">
    <p class="trust-kicker">HACCP · Clean Facility</p>
    <h2>HACCP 인증으로 지키는<br>안전과 위생.</h2>
    <p>식육포장처리업 HACCP 인증, 축산물 판매 신고, 생산물배상책임보험까지. 인증과 현장 모습을 회사소개에서 확인해 보세요.</p>
    <div class="trust-badges">
      <img class="trust-haccp" src="${CERTS.haccpMark}" alt="HACCP 인증" loading="lazy" decoding="async">
      <ul>
        <li>HACCP 적용 인증</li>
        <li>식육포장처리업 허가</li>
        <li>축산물판매업 신고</li>
        <li>생산물배상책임보험</li>
      </ul>
    </div>
    <button type="button" class="account-btn" data-go-about>인증·시설 살펴보기</button>
  </div>
  <div class="trust-strip-visuals">
    <figure class="trust-shot trust-shot-a"><img src="${FACILITY.hall}" alt="언니네닭 작업·보관 공간" loading="lazy" decoding="async"></figure>
    <figure class="trust-shot trust-shot-b"><img src="${FACILITY.storage}" alt="정리된 냉장 보관 랙" loading="lazy" decoding="async"></figure>
    <figure class="trust-shot trust-shot-c"><img src="${FACILITY.freezer}" alt="냉동고와 온도 관리" loading="lazy" decoding="async"></figure>
  </div>
</section>
</section>
<section id="product-view" class="product-view" hidden></section>
<section id="auth-view" class="auth-view" hidden></section>
<section id="mypage-view" class="mypage-view" hidden></section>
<section id="about-view" class="about-view" hidden></section>
<section id="policy-view" class="policy-view" hidden></section>
</main><div id="pay-status" class="pay-status" hidden role="status"></div><div id="pay-cancel-bar" class="pay-cancel-bar" hidden><button type="button" id="pay-cancel-btn">결제 취소</button></div><footer><div class="footer-brand"><img src="${LOGO}" alt="" width="72" height="72"><div><strong>언니네닭</strong><p>신선하게 준비하고, 깔끔하게 보관한 뒤 보내 드립니다.</p></div></div><div class="footer-certs"><img src="${CERTS.haccpMark}" alt="HACCP 안전관리인증" width="72" height="72" loading="lazy"><span>HACCP 인증 · 식육포장처리업 · 축산물판매업 · 생산물배상책임보험</span></div><div class="footer-links"><a href="#/about">회사소개</a><a href="/#/about">인증 자료</a><a href="#/policy">배송·교환·환불 안내</a><a href="#/">쇼핑하기</a><a href="#/mypage">주문내역</a></div><div class="footer-business" aria-label="사업자 정보"><dl><div><dt>상호명</dt><dd>언니네</dd></div><div><dt>대표자명</dt><dd>김지영</dd></div><div><dt>사업자등록번호</dt><dd>104-38-06217</dd></div><div><dt>사업장주소지</dt><dd>부산광역시 강서구 제도로1041번길 508 (강동동)</dd></div><div><dt>전화번호</dt><dd>051-907-5702</dd></div></dl></div><p class="footer-note">상품 사진은 연출 이미지를 포함할 수 있습니다.</p></footer><dialog id="cart"><div class="cart-scroll"><div class="title"><h2>장바구니</h2><button id="cart-close" aria-label="닫기">닫기</button></div><div id="cart-lines"></div><p id="total"></p><form id="order"><h3>배송 정보</h3><div id="address-book" class="address-book" hidden></div><div id="address-fields" class="address-fields"><label class="addr-label-field" hidden>배송지명<input name="label" maxlength="40" placeholder="예: 집, 회사" autocomplete="off"></label><label>받는 분<input name="customer_name" required maxlength="100" autocomplete="name"></label><label>연락처<input name="phone" required type="tel" pattern="0[0-9-]{8,19}" autocomplete="tel"></label><div class="addr-search-block"><label class="addr-zip-label">우편번호<span class="addr-zip-row"><input name="zonecode" readonly maxlength="10" placeholder="우편번호" autocomplete="postal-code"><button type="button" class="account-btn" data-postcode-search>주소찾기</button></span></label><label>기본 주소<input name="address_base" readonly required minlength="5" maxlength="400" placeholder="주소찾기로 검색해 주세요" autocomplete="street-address"></label><label>상세 주소<input name="address_detail" maxlength="200" placeholder="동·호수 등 상세주소" autocomplete="address-line2"></label><input type="hidden" name="address" value=""></div><div id="save-address-wrap" class="save-address-wrap" hidden><button type="button" class="account-btn" data-save-address>주소록에 저장</button><p class="muted save-address-hint">입력한 배송지를 주소록에 남겨 다음 주문에서 선택할 수 있습니다.</p><p class="auth-msg" id="save-address-msg" hidden role="status"></p></div></div><p id="checkout-note">주문 접수 후 카드 결제를 진행합니다. 배송비는 별도 안내될 수 있습니다.</p><p id="order-message" role="status"></p></form></div><div class="cart-checkout-bar"><button id="submit" type="submit" form="order">주문 접수</button></div></dialog>`;

function persist(){localStorage.setItem('unnine-cart',JSON.stringify(cart));document.querySelector('#count').textContent=cart.reduce((n,x)=>n+x.quantity,0)}
function parseRoute(){
  const h=(location.hash||'#/').replace(/^#/, '');
  if(/^\/?login/.test(h)) return {view:'login',id:null};
  if(/^\/?signup/.test(h)) return {view:'signup',id:null};
  if(/^\/?mypage/.test(h)||/^\/?orders/.test(h)) return {view:'mypage',id:null};
  if(/^\/?about/.test(h)||/^\/?company/.test(h)) return {view:'about',id:null};
  if(/^\/?policy/.test(h)) return {view:'policy',id:null};
  const m=h.match(/^\/?product\/(\d+)/);
  return m?{view:'product',id:+m[1]}:{view:'home',id:null};
}
function goHome(){location.hash='#/'}
function goProduct(id){location.hash=`#/product/${id}`}
function goLogin(){
  // 비회원 고정 시 헤더가 로그인으로 안 열리는 문제 방지
  if(isGuest())clearGuest();
  updateAccountUI();
  location.hash='#/login';
}
function goSignup(){
  if(isGuest())clearGuest();
  updateAccountUI();
  location.hash='#/signup';
}
function goMypage(){location.hash='#/mypage'}
function goAbout(){location.hash='#/about'}

function renderAbout(){
  const view=document.querySelector('#about-view');
  if(!view)return;
  view.innerHTML=`
    <section class="about-hero" aria-label="회사 소개">
      <img class="about-hero-bg" src="${FACILITY.exterior}" alt="언니네닭 사업장 외관" decoding="async">
      <div class="about-hero-shade"></div>
      <div class="about-hero-inner">
        <p class="about-kicker">Company</p>
        <h1>깨끗하게 다루는 일,<br>언니네닭의 기본입니다.</h1>
        <p>현장의 공간과 보관 환경을 사진으로 보여 드립니다.</p>
        <div class="about-hero-actions">
          <button type="button" id="about-shop">상품 보러가기</button>
          <button type="button" class="hero-secondary" data-back-home>쇼핑 홈</button>
        </div>
      </div>
    </section>

    <section class="about-award about-reveal">
      <div class="about-award-head">
        <p class="about-kicker">Recognition</p>
        <h2>소비자 평가로 인정받은 이름.</h2>
        <p>현판과 상장은 자랑이 아니라, 일관된 기준을 지키겠다는 약속으로 보여 드립니다.</p>
      </div>
      <div class="about-award-shots">
        <figure>
          <img src="${FACILITY.plaque}" alt="언니네닭 웹 현판" loading="lazy" decoding="async">
        </figure>
        <figure>
          <img src="${FACILITY.award}" alt="언니네닭 상장" loading="lazy" decoding="async">
        </figure>
      </div>
    </section>

    <section class="about-certs about-reveal" id="about-certs">
      <div class="about-certs-head">
        <img class="about-haccp-mark" src="${CERTS.haccpBadge}" alt="HACCP">
        <div>
          <p class="about-kicker">Certification</p>
          <h2>공식 인증·허가로 증명하는 안전.</h2>
          <p>언니네는 식육포장처리업 HACCP 적용 인증을 받았으며, 축산물판매업 신고와 생산물배상책임보험으로 책임 있는 유통을 이어갑니다.</p>
          <ul class="about-cert-points">
            <li><strong>HACCP</strong> 제2026-2-0347호 · 유효 2026.09.03~2029.09.02</li>
            <li><strong>식육포장처리업</strong> 허가 · 부산광역시 강서구</li>
            <li><strong>축산물판매업</strong> 신고 · 축산물유통전문판매업</li>
            <li><strong>생산물배상책임보험</strong> 가입 · 현대해상</li>
          </ul>
        </div>
      </div>
      <div class="about-cert-grid">
        <figure>
          <img src="${CERTS.haccp}" alt="안전관리인증(HACCP) 적용 인증서" loading="lazy" decoding="async">
          <figcaption>HACCP 적용 인증서</figcaption>
        </figure>
        <figure>
          <img src="${CERTS.permit}" alt="식육포장처리업 허가증" loading="lazy" decoding="async">
          <figcaption>식육포장처리업 허가증</figcaption>
        </figure>
        <figure>
          <img src="${CERTS.sales}" alt="축산물판매업 신고필증" loading="lazy" decoding="async">
          <figcaption>축산물판매업 신고필증</figcaption>
        </figure>
        <figure>
          <img src="${CERTS.insurance}" alt="생산물배상책임보험 가입 확인" loading="lazy" decoding="async">
          <figcaption>생산물배상책임보험</figcaption>
        </figure>
      </div>
    </section>

    <section class="about-block about-reveal">
      <div class="about-block-copy">
        <p class="about-kicker">Facility</p>
        <h2>비워 둔 공간처럼,<br>관리되는 현장.</h2>
        <p>넓은 통로와 정돈된 바닥, 바로 확인할 수 있는 보관 동선. 복잡한 설명보다 현장의 결이 먼저 보이게 구성했습니다.</p>
      </div>
      <figure class="about-bleed-shot">
        <img src="${FACILITY.hall}" alt="깔끔하게 정돈된 작업·보관 홀" loading="lazy" decoding="async">
      </figure>
    </section>

    <section class="about-pair about-reveal">
      <figure>
        <img src="${FACILITY.freezer}" alt="냉동고 온도와 잠금 관리" loading="lazy" decoding="async">
        <figcaption>냉동고 온도 기준을 눈에 보이게 관리합니다.</figcaption>
      </figure>
      <figure>
        <img src="${FACILITY.coldroom}" alt="냉장·냉동 출입 공간" loading="lazy" decoding="async">
        <figcaption>출고 동선이 끊기지 않도록 공간을 나눕니다.</figcaption>
      </figure>
    </section>

    <section class="about-block about-block-flip about-reveal">
      <div class="about-block-copy">
        <p class="about-kicker">Cold Chain</p>
        <h2>쌓아 두는 방식이<br>곧 품질입니다.</h2>
        <p>라벨과 적재 위치를 맞춰 보관합니다. 빨리 찾기보다, 흐트러지지 않게 두는 쪽을 택했습니다.</p>
      </div>
      <figure class="about-bleed-shot">
        <img src="${FACILITY.storage}" alt="정리된 냉장 보관 재고" loading="lazy" decoding="async">
      </figure>
    </section>

    <section class="about-tri about-reveal" aria-label="보관과 위생">
      <figure><img src="${FACILITY.stock}" alt="팔레트에 정리된 상품" loading="lazy" decoding="async"></figure>
      <figure><img src="${FACILITY.hygiene}" alt="위생·해충 관리 설비" loading="lazy" decoding="async"></figure>
      <figure class="about-shot-sign"><img src="${FACILITY.signage}" alt="사업장 언니네 간판" loading="lazy" decoding="async"></figure>
    </section>

    <section class="about-cta about-reveal">
      <img src="${LOGO}" alt="" width="88" height="88">
      <h2>식탁에 올릴 선택을,<br>여기서 이어가세요.</h2>
      <button type="button" id="about-shop-bottom">쇼핑 계속하기</button>
    </section>
  `;
  view.querySelectorAll('#about-shop, #about-shop-bottom, [data-back-home]').forEach(btn=>{
    btn.onclick=()=>{goHome(); setTimeout(()=>document.querySelector('#catalog')?.scrollIntoView({behavior:'smooth'}),80)};
  });
  requestAnimationFrame(()=>{
    const nodes=[...view.querySelectorAll('.about-reveal')];
    if(!('IntersectionObserver' in window)){nodes.forEach(n=>n.classList.add('is-in'));return}
    const io=new IntersectionObserver(entries=>{
      entries.forEach(en=>{if(en.isIntersecting){en.target.classList.add('is-in');io.unobserve(en.target)}});
    },{threshold:0.16});
    nodes.forEach(n=>io.observe(n));
  });
}
function formatWhen(value){
  if(!value) return '';
  const d=new Date(value);
  if(Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('ko-KR');
}

function updateAccountUI(){
  const btn=document.querySelector('#account-btn');
  if(!btn)return;
  if(authUser){btn.textContent=authUser.name||authUser.username;btn.dataset.mode='user'}
  else if(isGuest()){btn.textContent='비회원';btn.dataset.mode='guest'}
  else{btn.textContent='로그인';btn.dataset.mode='login'}
}

function renderLogin(){
  const savedId=localStorage.getItem('unnine-saved-id')||'';
  return `<div class="auth-shell">
    <div class="auth-top">
      <button type="button" class="auth-icon" data-auth-back aria-label="뒤로">‹</button>
      <a href="#/" class="auth-brand" aria-label="홈"><img src="${LOGO}" alt="언니네닭"><span>언니네닭</span></a>
      <button type="button" class="auth-icon" data-auth-home aria-label="홈">⌂</button>
    </div>
    <h1 class="auth-title">로그인</h1>
    <p class="auth-lead">아이디와 비밀번호 입력하기 귀찮으시죠?<br>1초 만에 회원가입 하고 로그인 하세요</p>
    <button type="button" class="btn-kakao" data-social="kakao"><span class="social-ico">💬</span> 카카오 1초 로그인/회원가입</button>
    <button type="button" class="btn-naver" data-social="naver"><span class="social-ico">N</span> 네이버 1초 로그인/회원가입</button>
    <div class="auth-or"><span>또는</span></div>
    <form id="login-form" class="auth-form">
      <input name="username" required maxlength="50" placeholder="아이디" value="${esc(savedId)}" autocomplete="username">
      <label class="pw-wrap"><input name="password" type="password" required maxlength="100" placeholder="비밀번호" autocomplete="current-password"><button type="button" class="pw-toggle" aria-label="비밀번호 보기">👁</button></label>
      <label class="save-id"><input type="checkbox" name="save_id" ${savedId?'checked':''}> 아이디 저장</label>
      <button type="submit" class="btn-member">기존 회원 로그인</button>
    </form>
    <div class="auth-links">
      <button type="button" class="linkish" data-soon="id">아이디 찾기</button>
      <button type="button" class="linkish" data-soon="pw">비밀번호 찾기</button>
      <button type="button" class="linkish signup-link" data-go-signup>회원가입</button>
    </div>
    <button type="button" class="btn-guest" data-guest>비회원 구매</button>
    <p class="auth-msg" id="auth-msg" role="status"></p>
  </div>`;
}

function renderSignup(){
  return `<div class="auth-shell">
    <div class="auth-top">
      <button type="button" class="auth-icon" data-auth-back aria-label="뒤로">‹</button>
      <a href="#/" class="auth-brand" aria-label="홈"><img src="${LOGO}" alt="언니네닭"><span>언니네닭</span></a>
      <button type="button" class="auth-icon" data-auth-home aria-label="홈">⌂</button>
    </div>
    <h1 class="auth-title">회원가입</h1>
    <p class="auth-lead">간단한 정보만 입력하면 바로 주문할 수 있어요.</p>
    <form id="signup-form" class="auth-form">
      <input name="username" required minlength="3" maxlength="50" placeholder="아이디 (영문·숫자)" autocomplete="username">
      <input name="name" required maxlength="100" placeholder="이름" autocomplete="name">
      <input name="phone" maxlength="30" placeholder="연락처 (선택)" autocomplete="tel">
      <label class="pw-wrap"><input name="password" type="password" required minlength="4" maxlength="100" placeholder="비밀번호" autocomplete="new-password"><button type="button" class="pw-toggle" aria-label="비밀번호 보기">👁</button></label>
      <label class="pw-wrap"><input name="password2" type="password" required minlength="4" maxlength="100" placeholder="비밀번호 확인" autocomplete="new-password"><button type="button" class="pw-toggle" aria-label="비밀번호 보기">👁</button></label>
      <button type="submit" class="btn-member-primary">가입하고 로그인</button>
    </form>
    <button type="button" class="btn-guest" data-go-login>이미 회원이신가요? 로그인</button>
    <p class="auth-msg" id="auth-msg" role="status"></p>
  </div>`;
}

function optionSelect(p,selectedId){const list=opts(p);const sid=selectedId??list[0].id;if(list.length<=1){const hidden=`<input type="hidden" data-option-for="${p.id}" value="${list[0].id}">`;if(!list[0].label||list[0].label==='기본')return hidden;return `<p class="detail-option-one">${esc(list[0].label)}</p>${hidden}`}return `<label class="option-pick">옵션<select data-option-for="${p.id}" aria-label="${esc(p.name)} 옵션">${list.map(o=>`<option value="${o.id}" ${o.id===sid?'selected':''}>${esc(o.label)} · ${won(o.price)}</option>`).join('')}</select></label>`}
function addonSelect(p,optionId){const list=addonsFor(p,optionId);if(!list.length)return '';return `<div class="addon-pick" data-addons-for="${p.id}"><p class="detail-label">추가옵션</p>${list.map(a=>`<label class="addon-check"><input type="checkbox" data-addon-id="${a.id}" value="${a.id}"> ${esc(a.label)} <span>+${won(a.price)}</span></label>`).join('')}</div>`}
function selectedAddonIds(root){return [...(root?.querySelectorAll('[data-addon-id]:checked')||[])].map(el=>+el.value)}
function currentOptionId(root,p){const el=root.querySelector('[data-option-for]');return el?+el.value:opts(p)[0].id}

function shortDesc(text, max=72){
  const one=(text||'').replace(/\s+/g,' ').trim();
  if(!one) return '';
  return one.length>max?one.slice(0,max-1)+'…':one;
}

function renderGrid(){const filtered=products.filter(p=>(!selected||p.category_id===selected)&&p.name.includes(search));document.querySelector('#title').textContent=categories.find(c=>c.id===selected)?.name||'전체상품';document.querySelector('#results').textContent=filtered.length+'개 상품';document.querySelector('#grid').innerHTML=filtered.length?filtered.map(p=>{const first=opts(p)[0];const moreOptions=opts(p).length>1;const morePrice=moreOptions||(p.addons||[]).length;const optionLine=first.label&&first.label!=='기본'?`<p class="card-option">${esc(first.label)}${moreOptions?' 외':''}</p>`:'';const blurb=shortDesc(p.description);const shipFee=p.shipping_fee??3500;const shipBadge=shipFee===0?`<p class="card-shipping is-free">무료배송</p>`:`<p class="card-shipping">배송비 ${won(shipFee)}</p>`;return `<article class="product-card" data-open-product="${p.id}" tabindex="0" role="link" aria-label="${esc(p.name)} 상세 보기">${image(p)}<h3>${esc(p.name)}</h3>${blurb?`<p class="card-desc">${esc(blurb)}</p>`:''}${optionLine}${shipBadge}<div class="price"><strong>${won(first.price)}${morePrice?'~':''}</strong><button type="button" data-open-product="${p.id}">자세히</button></div></article>`}).join(''):'<p class="empty">등록된 상품이 없습니다.</p>';document.querySelectorAll('[data-category]').forEach(e=>e.classList.toggle('active',+e.dataset.category===selected))}

function parseWeightKg(label){
  const text=String(label||'').replace(/,/g,'').toLowerCase();
  const matches=[...text.matchAll(/(\d+(?:\.\d+)?)\s*(kg|g)\b/g)];
  if(!matches.length) return 0;
  const toKg=(n,u)=>u==='kg'?Number(n):Number(n)/1000;
  if(text.includes('+')) return matches.reduce((s,m)=>s+toKg(m[1],m[2]),0);
  const last=matches[matches.length-1];
  return toKg(last[1],last[2]);
}
const ISLAND_ADDR_KEYS=['울릉','신안군','완도군','진도군','옹진군','흑산','백령','연평','대청면','소청','거문','추자','우도면','마라도','비양도','가파도','욕지면','사량면','한산면','교동면','삼산면','서도면'];
function regionalShippingSurcharge(address){
  const addr=String(address||'').trim();
  if(ISLAND_ADDR_KEYS.some(k=>addr.includes(k))) return {extra:8000,label:'도서산간'};
  if(addr.includes('제주')) return {extra:6000,label:'제주'};
  return {extra:0,label:''};
}
function currentCheckoutAddress(){
  const form=document.querySelector('#order');
  if(!form) return '';
  if(authUser&&savedAddresses.length&&selectedAddressId&&selectedAddressId!=='new'){
    const chosen=savedAddresses.find(a=>a.id===selectedAddressId);
    if(chosen?.address) return chosen.address;
  }
  const hidden=form.querySelector('input[name="address"]')?.value?.trim();
  if(hidden) return hidden;
  return form.querySelector('input[name="address_base"]')?.value?.trim()||'';
}
function calculateCartShipping(address){
  if(!cart.length) return {base:0,extra:0,region:'',total:0,boxes:0};
  const paid=[];
  for(const line of cart){
    const p=products.find(x=>x.id===line.id);
    if(!p) continue;
    const fee=p.shipping_fee??3500;
    if(fee>0){
      const o=pickOpt(p,line.optionId);
      paid.push({p,label:o?.label||'',qty:line.quantity,fee});
    }
  }
  let base=0, boxes=1;
  if(paid.length){
    const maxBase=Math.max(...paid.map(x=>x.fee));
    const units=paid.map(x=>Number(x.p.shipping_unit_kg||0)).filter(u=>u>0);
    if(units.length){
      const unitKg=Math.min(...units);
      const totalKg=paid.reduce((s,x)=>s+parseWeightKg(x.label)*x.qty,0);
      boxes=totalKg>0?Math.max(1,Math.ceil(totalKg/unitKg)):1;
    }
    base=boxes*maxBase;
  }
  const {extra,label}=regionalShippingSurcharge(address);
  return {base,extra,region:label,total:base+extra,boxes};
}
function shippingSummaryText(p){
  const fee=p.shipping_fee??3500;
  const unit=Number(p.shipping_unit_kg||0);
  if(fee===0) return '무료배송 · 제주 +6,000원 / 도서산간 +8,000원';
  const unitNote=unit>0?` (${unit}kg마다 추가)`:'';
  return `배송비 ${won(fee)}${unitNote} · 제주 +6,000원 / 도서산간 +8,000원`;
}

function policyMarkup(){
  return `<div class="policy-box">
    <h3>배송 안내</h3>
    <ul>
      <li><strong>배송 방법</strong>: 택배 배송 (아이스박스 및 아이스팩 냉장·냉동 포장)</li>
      <li><strong>배송 기간</strong>: 결제 완료 후 영업일 기준 1~3일 이내 출고 (주말·공휴일 제외, 택배사 및 산지 사정에 따라 지연될 수 있음)</li>
      <li><strong>배송비</strong>: 상품별 기본 배송비 적용 (기본 3,500원, 무료배송 상품 별도 표기 / 중량별 추가 배송비 상품별 상이) · 제주 +6,000원, 도서산간 +8,000원 추가</li>
    </ul>
    <h3>교환·반품 및 환불 규정</h3>
    <ul>
      <li><strong>신선식품(냉장·냉동 축산물) 특성</strong>상 단순 변심, 주소 오기재, 수취 거절, 장기 부재 등으로 인한 교환·반품·환불은 불가합니다.</li>
      <li><strong>상품 하자·오배송·파손·변질</strong> 등의 경우 수령 후 <strong>24시간 이내</strong>에 사진과 함께 고객센터(<strong>051-907-5702</strong>)로 연락해 주시면 확인 후 신속히 교환 또는 환불 처리해 드립니다.</li>
      <li><strong>주문 취소</strong>: 결제 완료 후 출고(상품 준비중) 전까지 취소가 가능하며, 이미 출고된 상품은 취소가 어렵습니다.</li>
      <li><strong>환불 처리</strong>: 취소·반품 승인 후 카드사 영업일 기준 3~5일 이내에 승인 취소 및 환불 처리됩니다.</li>
    </ul>
  </div>`;
}

function renderPolicy(){
  const view=document.querySelector('#policy-view');
  if(!view) return;
  view.innerHTML=`<div class="policy-page">
    <button type="button" class="detail-back" data-back-home>← 쇼핑몰로</button>
    <h1>배송·교환·환불 안내</h1>
    ${policyMarkup()}
  </div>`;
}

function renderDetail(){
  const view=document.querySelector('#product-view');
  const p=products.find(x=>x.id===detailId);
  if(!p){view.innerHTML=`<div class="detail-missing"><p>상품을 찾을 수 없습니다.</p><button type="button" data-back-home>목록으로</button></div>`;return}
  const cat=categories.find(c=>c.id===p.category_id);
  const first=opts(p)[0];
  view.innerHTML=`<div class="detail" data-product-detail="${p.id}">
    <button type="button" class="detail-back" data-back-home>← 목록으로</button>
    <div class="detail-grid">
      <div class="detail-media">${image(p,'photo detail-photo')}</div>
      <div class="detail-info">
        <p class="detail-cat">${esc(cat?.name||'')}</p>
        <h1>${esc(p.name)}</h1>
        ${p.description?`<div class="detail-desc">${esc(p.description)}</div>`:''}
        <p class="detail-price"><strong data-price>${won(first.price)}</strong></p>
        <p class="detail-shipping">${esc(shippingSummaryText(p))}</p>
        <div class="detail-fields">
          ${opts(p).length>1||(opts(p)[0].label&&opts(p)[0].label!=='기본')?'<p class="detail-label">옵션</p>':''}
          ${optionSelect(p,first.id)}
          ${addonSelect(p,first.id)}
          <label class="qty-pick">수량<input type="number" min="1" max="100" value="1" data-detail-qty aria-label="수량"></label>
        </div>
        <div class="detail-actions">
          <button type="button" data-detail-add>장바구니 담기</button>
        </div>
        <p class="detail-msg" data-detail-msg hidden></p>
      </div>
    </div>
    ${(p.detail_images||[]).length?`<section class="detail-photos" aria-label="상품 상세 사진">${(p.detail_images||[]).map((src,i)=>`<img src="${esc(src)}" alt="${esc(p.name)} 상세 사진 ${i+1}" loading="lazy" decoding="async">`).join('')}</section>`:''}
    <section class="detail-policy" aria-label="배송 및 교환 환불 안내">
      <h2>배송·교환·환불 안내</h2>
      ${policyMarkup()}
    </section>
  </div>`;
}

function orderHistoryCard(o){
  const items=(o.items||[]).map(i=>{
    const addons=(i.addons||[]).map(a=>`${esc(a.label)}`).join(', ');
    return `<li>${esc(i.name)}${i.option?` / ${esc(i.option)}`:''} × ${i.quantity}${addons?` <span class="muted">(+${addons})</span>`:''}</li>`;
  }).join('');
  const actions=[];
  if(o.can_pay) actions.push(`<button type="button" data-order-pay="${esc(o.id)}" data-order-phone="${esc(o.phone||'')}">결제하기</button>`);
  if(o.can_cancel) actions.push(`<button type="button" class="account-btn" data-order-cancel="${esc(o.id)}" data-order-phone="${esc(o.phone||'')}">주문취소</button>`);
  return `<article class="my-order" data-order-card="${esc(o.id)}">
    <div class="my-order-head">
      <div>
        <p class="my-order-date">${formatWhen(o.created_at)}</p>
        <p class="muted">주문번호 ${esc(o.id)}</p>
      </div>
      <div class="my-order-badges">
        <span class="status-chip">${esc(o.status_label||o.status)}</span>
        <strong>${won(o.total)}</strong>
      </div>
    </div>
    <ul class="my-order-items">${items||'<li>상품 정보 없음</li>'}</ul>
    <div class="my-order-meta">
      <p><strong>결제/진행</strong> ${esc(o.payment_label||o.status_label||o.status)}</p>
      <p><strong>받는 분</strong> ${esc(o.customer_name)} · ${esc(o.phone)}</p>
      <p><strong>배송지</strong> ${esc(o.address)}</p>
      <p><strong>배송조회</strong> ${o.tracking_number?`CJ대한통운 ${esc(o.tracking_number)} <a class="track-link" href="${esc(o.tracking_url)}" target="_blank" rel="noopener">조회하기</a>`:'운송장 등록 전'}</p>
    </div>
    ${actions.length?`<div class="my-order-actions">${actions.join('')}<p class="auth-msg order-action-msg" hidden></p></div>`:''}
  </article>`;
}

async function loadAddresses(){
  if(!getToken()){savedAddresses=[];selectedAddressId=null;return}
  try{savedAddresses=await request('/api/my/addresses')}catch{savedAddresses=[]}
  if(selectedAddressId!=='new'&&!savedAddresses.some(a=>a.id===selectedAddressId)){
    const def=savedAddresses.find(a=>a.is_default)||savedAddresses[0];
    selectedAddressId=def?def.id:(savedAddresses.length?null:'new');
  }
}


function composeAddress(zone, base, detail){
  const parts=[];
  if(zone) parts.push(`[${String(zone).trim()}]`);
  if(base) parts.push(String(base).trim());
  if(detail) parts.push(String(detail).trim());
  return parts.join(' ').trim();
}
function syncAddressHidden(root){
  if(!root)return '';
  const zone=root.querySelector('[name=zonecode]')?.value||'';
  const base=root.querySelector('[name=address_base]')?.value||'';
  const detail=root.querySelector('[name=address_detail]')?.value||'';
  const composed=composeAddress(zone,base,detail);
  const hidden=root.querySelector('input[name=address]');
  if(hidden) hidden.value=composed;
  return composed;
}
function applyPostcodeResult(root, data){
  if(!root)return;
  const zone=root.querySelector('[name=zonecode]');
  const base=root.querySelector('[name=address_base]');
  const detail=root.querySelector('[name=address_detail]');
  if(zone) zone.value=data.zonecode||'';
  if(base) base.value=data.address||'';
  syncAddressHidden(root);
  if(detail){detail.focus();detail.select?.()}
}
function openKakaoPostcode(onComplete){
  if(!window.daum?.Postcode){
    alert('주소 검색 서비스를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
    return;
  }
  new daum.Postcode({
    oncomplete(data){
      let addr=data.userSelectedType==='R'?data.roadAddress:data.jibunAddress;
      if(!addr) addr=data.address||'';
      let extra='';
      if(data.userSelectedType==='R'){
        if(data.bname&&/[동로가]$/g.test(data.bname)) extra+=data.bname;
        if(data.buildingName&&data.apartment==='Y') extra+=(extra?', ':'')+data.buildingName;
        if(extra) addr+=` (${extra})`;
      }
      onComplete({zonecode:data.zonecode||'', address:addr});
    },
  }).open();
}

function fillOrderAddress(a){
  const form=document.querySelector('#order');
  if(!form)return;
  form.customer_name.value=a?.recipient_name||authUser?.name||'';
  form.phone.value=a?.phone||authUser?.phone||'';
  if(form.zonecode) form.zonecode.value='';
  if(form.address_base) form.address_base.value=a?.address||'';
  if(form.address_detail) form.address_detail.value='';
  form.address.value=a?.address||'';
  if(form.label) form.label.value=a?.label||'';
}

function setAddressFieldsLocked(locked){
  const fields=document.querySelector('#address-fields');
  if(!fields)return;
  fields.classList.toggle('is-locked',!!locked);
  fields.querySelectorAll('input:not([type=checkbox])').forEach(el=>{
    if(el.name==='label'){el.disabled=!!locked;return}
    if(el.name==='address_detail'){el.readOnly=!!locked;return}
    if(el.name==='zonecode'||el.name==='address_base'){el.readOnly=true;return}
    if(el.name==='address')return;
    el.readOnly=!!locked;
  });
  fields.querySelectorAll('[data-postcode-search]').forEach(btn=>{btn.disabled=!!locked;btn.hidden=!!locked});
}

function showEl(el, on){
  if(!el)return;
  el.hidden=!on;
  if(on) el.removeAttribute('hidden');
  else el.setAttribute('hidden','');
}

function setAddressFieldsVisible(on){
  const fields=document.querySelector('#address-fields');
  showEl(fields, on);
  if(on) fields?.classList.add('is-editing');
  else fields?.classList.remove('is-editing');
}

function scrollAddressFieldsIntoView(){
  const fields=document.querySelector('#address-fields');
  if(!fields||fields.hidden)return;
  requestAnimationFrame(()=>{
    fields.scrollIntoView({behavior:'smooth', block:'start'});
    fields.querySelector('input[name="customer_name"]')?.focus();
  });
}

function renderAddressBook(opts={}){
  const box=document.querySelector('#address-book');
  const labelField=document.querySelector('.addr-label-field');
  const saveWrap=document.querySelector('#save-address-wrap');
  if(!box)return;
  const loggedIn=!!getToken();
  const fields=document.querySelector('#address-fields');
  if(!loggedIn){
    showEl(box, true);
    box.innerHTML=`
      <div class="addr-book-guest">
        <p><strong>주소록</strong></p>
        <p class="muted">로그인하면 저장한 배송지를 불러와 선택할 수 있습니다.</p>
        <button type="button" class="account-btn" data-addr-login>로그인하고 주소록 쓰기</button>
      </div>`;
    showEl(labelField, false);
    showEl(saveWrap, false);
    setAddressFieldsVisible(true);
    setAddressFieldsLocked(false);
    return;
  }
  showEl(box, true);
  const isNew=selectedAddressId==='new'||!savedAddresses.length;
  const cards=savedAddresses.map(a=>{
    const on=!isNew&&selectedAddressId===a.id;
    return `<label class="addr-card${on?' is-selected':''}">
      <input type="radio" name="address_pick" value="${a.id}" ${on?'checked':''} ${isNew?'disabled':''}>
      <span class="addr-card-body">
        <span class="addr-card-top"><strong>${esc(a.label||'배송지')}</strong>${a.is_default?'<em>기본</em>':''}</span>
        <span>${esc(a.recipient_name)} · ${esc(a.phone)}</span>
        <span class="addr-card-line">${esc(a.address)}</span>
      </span>
    </label>`;
  }).join('');
  box.innerHTML=`
    <div class="addr-book-head">
      <p><strong>주소록</strong> · 배송지를 선택하세요.</p>
    </div>
    <div class="addr-card-list">${cards||'<p class="muted">저장된 배송지가 없습니다. 아래 배송지 추가로 입력해 주세요.</p>'}</div>
    <label class="addr-add-check${isNew?' is-on':''}">
      <input type="checkbox" name="address_add" ${isNew?'checked':''}>
      <span>배송지 추가 · 새 주소를 직접 입력합니다</span>
    </label>
  `;
  showEl(labelField, isNew);
  showEl(saveWrap, isNew);
  const msg=document.querySelector('#save-address-msg');
  if(msg){msg.hidden=true;msg.textContent='';msg.setAttribute('hidden','')}
  if(isNew){
    setAddressFieldsVisible(true);
    setAddressFieldsLocked(false);
    if(opts.resetNew){
      fillOrderAddress({recipient_name:authUser?.name||'',phone:authUser?.phone||'',address:'',label:''});
    }else if(!savedAddresses.length){
      const form=document.querySelector('#order');
      if(form && !String(form.customer_name?.value||'').trim()){
        fillOrderAddress({recipient_name:authUser?.name||'',phone:authUser?.phone||'',address:'',label:''});
      }
    }
    if(opts.scroll) scrollAddressFieldsIntoView();
  }else{
    const picked=savedAddresses.find(a=>a.id===selectedAddressId);
    if(picked)fillOrderAddress(picked);
    setAddressFieldsLocked(false);
    setAddressFieldsVisible(false);
    // 숨긴 상태에서도 주문 제출용 값은 유지
    if(fields){
      fields.querySelectorAll('input[required]').forEach(el=>{
        el.dataset.wasRequired='1';
        el.required=false;
      });
    }
  }
  if(isNew && fields){
    fields.querySelectorAll('input[data-was-required]').forEach(el=>{
      el.required=true;
      el.removeAttribute('data-was-required');
    });
    // address_base는 항상 required로 복구
    const base=fields.querySelector('input[name="address_base"]');
    if(base) base.required=true;
  }
}

function addressManageCard(a){
  return `<article class="addr-manage-card${a.is_default?' is-default':''}" data-addr-id="${a.id}">
    <div class="addr-manage-top">
      <div>
        <strong>${esc(a.label||'배송지')}</strong>
        ${a.is_default?'<em class="addr-default-badge">기본 배송지</em>':''}
      </div>
      <div class="addr-manage-actions">
        ${a.is_default?'':`<button type="button" class="account-btn" data-addr-default="${a.id}">기본으로</button>`}
        <button type="button" class="account-btn" data-addr-edit="${a.id}">수정</button>
        <button type="button" class="account-btn" data-addr-delete="${a.id}">삭제</button>
      </div>
    </div>
    <p>${esc(a.recipient_name)} · ${esc(a.phone)}</p>
    <p class="addr-card-line">${esc(a.address)}</p>
  </article>`;
}

function addressEditorHtml(a){
  return `<form id="addr-edit-form" class="addr-edit-form" data-edit-id="${a?.id||''}">
    <h3>${a?'배송지 수정':'새 배송지 등록'}</h3>
    <label>배송지명<input name="label" required maxlength="40" value="${esc(a?.label||'')}" placeholder="예: 집, 회사"></label>
    <label>받는 분<input name="recipient_name" required maxlength="100" value="${esc(a?.recipient_name||authUser?.name||'')}"></label>
    <label>연락처<input name="phone" required type="tel" pattern="0[0-9-]{8,19}" value="${esc(a?.phone||authUser?.phone||'')}"></label>
    <div class="addr-search-block"><label class="addr-zip-label">우편번호<span class="addr-zip-row"><input name="zonecode" readonly maxlength="10" placeholder="우편번호" value="" autocomplete="postal-code"><button type="button" class="account-btn" data-postcode-search>주소찾기</button></span></label><label>기본 주소<input name="address_base" readonly required minlength="5" maxlength="400" placeholder="주소찾기로 검색해 주세요" value="${esc(a?.address||'')}" autocomplete="street-address"></label><label>상세 주소<input name="address_detail" maxlength="200" placeholder="동·호수 등 상세주소" value="" autocomplete="address-line2"></label><input type="hidden" name="address" value="${esc(a?.address||'')}"></div>
    <label class="check-row"><input type="checkbox" name="is_default" ${!a||a.is_default?'checked':''}> 기본 배송지로 설정</label>
    <div class="addr-edit-actions">
      <button type="submit">${a?'저장':'등록'}</button>
      <button type="button" class="account-btn" data-addr-cancel>취소</button>
    </div>
    <p class="auth-msg" id="addr-edit-msg" role="status"></p>
  </form>`;
}

function renderMypage(){
  const view=document.querySelector('#mypage-view');
  const loggedIn=!!authUser;
  const list=lookupOrder?[lookupOrder]:myOrders;
  const editing=addressFormMode==='edit'?savedAddresses.find(a=>a.id===editingAddressId):null;
  view.innerHTML=`<div class="mypage">
    <div class="mypage-top">
      <button type="button" class="detail-back" data-back-home>← 쇼핑 계속하기</button>
      ${loggedIn?`<button type="button" class="account-btn" data-logout>로그아웃</button>`:''}
    </div>
    <h1>주문·결제 내역</h1>
    <p class="mypage-lead">${loggedIn?`${esc(authUser.name||authUser.username)}님의 주문과 결제 진행 상태입니다.`:'로그인하면 내 주문을 한눈에 볼 수 있습니다. 비회원은 주문번호로 조회하세요.'}</p>
    ${loggedIn?`
      <section class="addr-manage">
        <div class="addr-manage-head">
          <h2>배송지 관리</h2>
          ${addressFormMode==='new'||addressFormMode==='edit'?'':`<button type="button" class="account-btn" data-addr-add>+ 배송지 추가</button>`}
        </div>
        <p class="muted">여러 배송지를 등록하고, 주문 시 선택해 사용할 수 있습니다. (최대 10개)</p>
        ${addressFormMode==='new'||addressFormMode==='edit'?addressEditorHtml(editing):`
          <div class="addr-manage-list">
            ${savedAddresses.length?savedAddresses.map(addressManageCard).join(''):`<p class="mypage-empty-inline">등록된 배송지가 없습니다. 자주 쓰는 주소를 추가해 두세요.</p>`}
          </div>
        `}
      </section>
    `:`
      <div class="mypage-actions">
        <button type="button" data-go-login>회원 로그인</button>
        <button type="button" class="account-btn" data-go-signup>회원가입</button>
        ${isGuest()?`<button type="button" class="account-btn" data-exit-guest>비회원 종료</button>`:''}
      </div>
      <form id="lookup-form" class="lookup-form">
        <h2>비회원 주문 조회</h2>
        <input name="order_id" required placeholder="주문번호" autocomplete="off">
        <input name="phone" required type="tel" placeholder="주문 시 연락처" autocomplete="tel">
        <button type="submit">조회하기</button>
        <p class="auth-msg" id="lookup-msg" role="status"></p>
      </form>
    `}
    <h2 class="mypage-section-title">주문 내역</h2>
    <div class="my-order-list" id="my-order-list">
      ${list.length?list.map(orderHistoryCard).join(''):`<section class="empty-orders mypage-empty">
        <h2>${loggedIn?'주문 내역이 없습니다':'조회된 주문이 없습니다'}</h2>
        <p>${loggedIn?'상품을 담고 주문하면 이곳에 표시됩니다.':'주문 접수 후 안내된 주문번호와 연락처로 조회해 주세요.'}</p>
      </section>`}
    </div>
  </div>`;
}

async function loadMyOrders(){
  if(!getToken()){myOrders=[];return}
  try{myOrders=await request('/api/my/orders')}catch{myOrders=[]}
}

function showView(){
  const route=parseRoute();
  detailId=route.view==='product'?route.id:null;
  authView=route.view==='login'||route.view==='signup'?route.view:null;
  mypageView=route.view==='mypage';
  const aboutView=route.view==='about';
  const policyView=route.view==='policy';
  const home=document.querySelector('#home-view');
  const product=document.querySelector('#product-view');
  const auth=document.querySelector('#auth-view');
  const mypage=document.querySelector('#mypage-view');
  const about=document.querySelector('#about-view');
  const policy=document.querySelector('#policy-view');
  const header=document.querySelector('header');
  const footer=document.querySelector('footer');
  header.classList.remove('home-mode','about-mode');
  document.body.classList.toggle('is-about', !!aboutView);
  if(policy) policy.hidden=true;
  if(authView){
    home.hidden=true;product.hidden=true;auth.hidden=false;mypage.hidden=true;if(about)about.hidden=true;
    header.classList.add('auth-mode');footer.classList.add('auth-mode');
    auth.innerHTML=authView==='signup'?renderSignup():renderLogin();
    window.scrollTo({top:0,behavior:'smooth'});
  }else if(policyView){
    home.hidden=true;product.hidden=true;auth.hidden=true;mypage.hidden=true;if(about)about.hidden=true;if(policy)policy.hidden=false;
    header.classList.remove('auth-mode');footer.classList.remove('auth-mode');
    renderPolicy();window.scrollTo({top:0,behavior:'smooth'});
  }else if(mypageView){
    home.hidden=true;product.hidden=true;auth.hidden=true;mypage.hidden=false;if(about)about.hidden=true;
    header.classList.remove('auth-mode');footer.classList.remove('auth-mode');
    Promise.all([loadMyOrders(),loadAddresses()]).then(()=>{
      addressFormMode='list';editingAddressId=null;
      renderMypage();window.scrollTo({top:0,behavior:'smooth'});
    });
  }else if(aboutView){
    home.hidden=true;product.hidden=true;auth.hidden=true;mypage.hidden=true;if(about)about.hidden=false;
    header.classList.remove('auth-mode');footer.classList.remove('auth-mode');
    header.classList.add('about-mode');
    renderAbout();window.scrollTo(0,0);
  }else if(detailId){
    home.hidden=true;product.hidden=false;auth.hidden=true;mypage.hidden=true;if(about)about.hidden=true;
    header.classList.remove('auth-mode');footer.classList.remove('auth-mode');
    renderDetail();window.scrollTo({top:0,behavior:'smooth'});
  }else{
    home.hidden=false;product.hidden=true;auth.hidden=true;mypage.hidden=true;if(about)about.hidden=true;
    header.classList.remove('auth-mode');footer.classList.remove('auth-mode');header.classList.add('home-mode');
    renderGrid();updateCategoryHint();
  }
}

function refreshDetailAddons(root){
  const p=products.find(x=>x.id===+root.dataset.productDetail);if(!p)return;
  const optionId=currentOptionId(root,p);
  const prev=selectedAddonIds(root);
  let box=root.querySelector('[data-addons-for]');
  const html=addonSelect(p,optionId);
  const fields=root.querySelector('.detail-fields');
  if(!html){box?.remove()}
  else if(box){box.outerHTML=html}
  else{fields.querySelector('.qty-pick').insertAdjacentHTML('beforebegin',html)}
  box=root.querySelector('[data-addons-for]');
  prev.forEach(id=>{const el=box?.querySelector(`[data-addon-id="${id}"]`);if(el)el.checked=true});
  updateDetailPrice(root);
}
function updateDetailPrice(root){
  const p=products.find(x=>x.id===+root.dataset.productDetail);if(!p)return;
  const el=root.querySelector('[data-price]');
  if(el)el.textContent=won(lineUnit(p,currentOptionId(root,p),selectedAddonIds(root)));
}

function cartRender(){let total=0;document.querySelector('#cart-lines').innerHTML=cart.map((line,index)=>{const p=products.find(p=>p.id===line.id);if(!p)return '';const o=pickOpt(p,line.optionId);const extras=pickAddons(p,line.optionId,line.addonIds);const unit=lineUnit(p,line.optionId,line.addonIds);total+=unit*line.quantity;const extraText=extras.length?`<br><span class="cart-addons">${extras.map(a=>esc(a.label)+' +'+won(a.price)).join(', ')}</span>`:'';return `<div class="line"><div>${esc(p.name)}<br><span>${esc(o.label)}</span>${extraText}<br><strong>${won(unit)}</strong></div><label>수량<input type="number" min="1" max="100" value="${line.quantity}" data-quantity-index="${index}"></label><button data-remove-index="${index}">삭제</button></div>`}).join('')||'<p>장바구니가 비어 있습니다.</p>';const ship=calculateCartShipping(currentCheckoutAddress());const regionNote=ship.extra?` (${ship.region} +${won(ship.extra)} 포함)`:'';const shipText=cart.length?(ship.total?`배송비 ${won(ship.total)}${regionNote}`:'무료배송'):'';document.querySelector('#total').textContent=cart.length?`상품 ${won(total)} + ${shipText} = 총 ${won(total+ship.total)}`:'상품 합계 0원';document.querySelector('#submit').disabled=!enabled||!cart.length;const note=document.querySelector('#checkout-note');
  if(payment.card_enabled){
    document.querySelector('#submit').textContent=enabled?'카드로 결제':'주문 준비 중';
    if(note)note.textContent='주문 정보를 확인한 뒤 카드 결제창으로 이동합니다. 배송비는 별도 안내될 수 있습니다.';
  }else{
    document.querySelector('#submit').textContent=enabled?'주문 접수':'주문 준비 중';
    if(note)note.textContent='결제 연동 전입니다. 현재는 결제 대기 상태로 주문이 접수됩니다.';
  }
}

function savePayPending(orderId, paymentId){
  sessionStorage.setItem(PAY_PENDING_KEY, JSON.stringify({order_id:orderId, payment_id:paymentId}));
}
function readPayPending(){
  try{return JSON.parse(sessionStorage.getItem(PAY_PENDING_KEY)||'null')}catch{return null}
}
function clearPayPending(){sessionStorage.removeItem(PAY_PENDING_KEY)}

function savePayCartSnapshot(items){
  sessionStorage.setItem(PAY_CART_KEY, JSON.stringify(items||[]));
}
function clearPayCartSnapshot(){sessionStorage.removeItem(PAY_CART_KEY)}
function restorePayCart(){
  let items;
  try{items=JSON.parse(sessionStorage.getItem(PAY_CART_KEY)||'null')}catch{items=null}
  clearPayCartSnapshot();
  if(!Array.isArray(items)||!items.length)return false;
  cart=items.filter(x=>Number.isInteger(x.id)&&Number.isInteger(x.quantity)&&x.quantity>0&&x.quantity<=100);
  persist();
  cartRender();
  return cart.length>0;
}

async function cancelPendingOrder(orderId, phone=''){
  if(!orderId)return;
  try{
    await request(`/api/orders/${encodeURIComponent(orderId)}/cancel`,{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({phone:phone||''}),
    });
  }catch{/* 이미 취소됐거나 권한 없으면 무시 */}
}

async function abandonCheckout(orderId, phone='', statusText=''){
  clearPayPending();
  await cancelPendingOrder(orderId, phone);
  const restored=restorePayCart();
  if(statusText){
    setPayStatus(statusText);
    setTimeout(()=>setPayStatus(''),5000);
  }
  if(restored){
    try{document.querySelector('#cart')?.showModal()}catch{/* */}
  }
}

async function confirmPortonePayment(orderId, paymentId){
  return request('/api/payments/complete',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({order_id:orderId, payment_id:paymentId}),
  });
}

function setPayStatus(text){
  const el=document.querySelector('#pay-status');
  if(!el)return;
  if(!text){el.hidden=true;el.textContent='';return}
  el.hidden=false;
  el.textContent=text;
}

function showPayCancelBar(on){
  const bar=document.querySelector('#pay-cancel-bar');
  if(!bar)return;
  bar.hidden=!on;
  if(on) bar.removeAttribute('hidden');
  else bar.setAttribute('hidden','');
}

/** 포트원/PG가 주입한 결제 오버레이·팝업을 강제로 닫는다. */
function dismissPortoneUi(){
  const match=/portone|iamport|nicepay|tosspayments|checkout-service|paymentwidget|payletter/i;
  const keep=new Set(['app','pay-status','pay-cancel-bar','cart']);
  document.querySelectorAll('iframe').forEach(frame=>{
    const src=frame.getAttribute('src')||'';
    if(!match.test(src))return;
    const wrap=frame.closest('div,section,aside')||frame.parentElement;
    if(wrap && wrap!==document.body && !keep.has(wrap.id)) wrap.remove();
    else frame.remove();
  });
  [...document.body.children].forEach(node=>{
    if(keep.has(node.id)||node.tagName==='SCRIPT'||node.tagName==='STYLE')return;
    const style=window.getComputedStyle(node);
    if(style.position!=='fixed'&&style.position!=='absolute')return;
    const sample=((node.id||'')+' '+(node.className||'')+' '+(node.getAttribute?.('role')||'')).toLowerCase();
    if(match.test(sample) || node.querySelector?.('iframe')) node.remove();
  });
  try{
    for(let i=window.length-1;i>=0;i--){
      const w=window[i];
      if(!w||w===window||w.closed)continue;
      try{w.close()}catch{/* cross-origin popup */}
    }
  }catch{/* */}
}

function requestPaymentCancellable(payParams, windowType){
  let settled=false;
  let cancelResolve;
  const cancelPromise=new Promise(resolve=>{cancelResolve=resolve});
  const onCancel=()=>{
    if(settled)return;
    settled=true;
    dismissPortoneUi();
    cancelResolve({code:'USER_CANCEL', message:'결제를 취소했습니다.'});
  };
  const btn=document.querySelector('#pay-cancel-btn');
  const onKey=e=>{if(e.key==='Escape')onCancel()};
  btn?.addEventListener('click', onCancel);
  window.addEventListener('keydown', onKey);
  showPayCancelBar(true);
  const finish=()=>{
    btn?.removeEventListener('click', onCancel);
    window.removeEventListener('keydown', onKey);
    showPayCancelBar(false);
  };
  return Promise.race([
    window.PortOne.requestPayment({...payParams, windowType}).then(r=>{
      if(!settled){settled=true;return r}
      return {code:'USER_CANCEL', message:'결제를 취소했습니다.'};
    }),
    cancelPromise,
  ]).finally(finish);
}

/** PC는 일반 팝업 결제창, 모바일은 리다이렉트. */
async function goPortoneCheckout(result, customer={}, statusEl=null){
  if(!result?.payment) throw new Error('결제 정보가 없습니다.');
  if(!window.PortOne?.requestPayment) throw new Error('결제 모듈을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.');
  const pay=result.payment;
  const phoneDigits=String(customer.phone||'').replace(/\D/g,'');
  const phone=customer.phone||'';
  const setStatus=(text)=>{
    if(statusEl){statusEl.hidden=false;statusEl.textContent=text}
    else setPayStatus(text);
  };
  savePayPending(result.order_id, result.payment_id);
  document.querySelector('#cart')?.close();
  setStatus('결제창을 여는 중입니다…');

  const payParams={
    storeId: pay.store_id,
    channelKey: pay.channel_key,
    paymentId: result.payment_id,
    orderName: result.order_name||'언니네닭 주문',
    totalAmount: result.total,
    currency: pay.currency==='CURRENCY_KRW'?'KRW':(pay.currency||'KRW'),
    payMethod: pay.pay_method||'CARD',
    redirectUrl: `${location.origin}/?pay_return=1`,
    customer: {
      fullName: customer.name||'고객',
      ...(phoneDigits?{phoneNumber: phoneDigits}:{}),
    },
  };

  let response;
  try{
    // 결제 UI가 뜬 뒤에는 상태 배너가 가리지 않도록 숨김
    setPayStatus('');
    if(statusEl) statusEl.textContent='결제창에서 결제를 진행해 주세요. 취소는 오른쪽 위 버튼 또는 Esc.';
    response=await requestPaymentCancellable(payParams, {pc:'POPUP', mobile:'REDIRECTION'});
  }catch(firstError){
    try{
      setPayStatus('');
      if(statusEl) statusEl.textContent='화면에서 결제창을 엽니다. 취소는 오른쪽 위 버튼 또는 Esc.';
      response=await requestPaymentCancellable(payParams, {pc:'IFRAME', mobile:'REDIRECTION'});
    }catch(error){
      showPayCancelBar(false);
      await abandonCheckout(result.order_id, phone, error?.message||firstError?.message||'결제창을 열지 못했습니다.');
      throw error;
    }
  }

  // 모바일 리다이렉트면 페이지가 이동해 여기까지 오지 않음
  if(response==null){
    showPayCancelBar(false);
    setStatus('결제창에서 결제를 마쳐 주세요.');
    return;
  }
  if(response.code!=null){
    dismissPortoneUi();
    await abandonCheckout(result.order_id, phone, response.message||'결제를 취소했습니다. 장바구니로 돌아갑니다.');
    return;
  }

  setStatus('결제 확인 중…');
  try{
    const paymentId=response.paymentId||result.payment_id;
    const confirmed=await confirmPortonePayment(result.order_id, paymentId);
    clearPayPending();
    clearPayCartSnapshot();
    localStorage.setItem('unnine-last-order', confirmed.id);
    setStatus(`결제가 완료됐습니다. 주문번호 ${confirmed.id}`);
    setTimeout(()=>setPayStatus(''),4000);
    goMypage();
  }catch(error){
    // 결제 승인은 됐을 수 있으므로 장바구니는 비운 채 주문내역으로
    clearPayCartSnapshot();
    setStatus(error.message||'결제는 됐을 수 있지만 확인에 실패했습니다. 주문내역을 확인해 주세요.');
    setTimeout(()=>setPayStatus(''),5000);
    goMypage();
  }
}

async function finishPayReturn(){
  const params=new URLSearchParams(location.search);
  if(params.get('pay_return')!=='1' && !params.get('paymentId'))return;
  const paymentId=params.get('paymentId')||'';
  const code=params.get('code');
  const message=params.get('message')||'결제가 취소되었거나 실패했습니다.';
  const pending=readPayPending();
  history.replaceState({}, '', location.pathname + (location.hash||'#/'));
  sessionStorage.removeItem(PAY_LAUNCH_KEY);
  if(code){
    await abandonCheckout(pending?.order_id, '', message||'결제를 취소했습니다. 장바구니로 돌아갑니다.');
    return;
  }
  if(!paymentId||!pending?.order_id){
    clearPayPending();
    return;
  }
  try{
    setPayStatus('결제 확인 중…');
    const confirmed=await confirmPortonePayment(pending.order_id, paymentId);
    clearPayPending();
    clearPayCartSnapshot();
    localStorage.setItem('unnine-last-order', confirmed.id);
    setPayStatus(`결제가 완료됐습니다. 주문번호 ${confirmed.id}`);
    setTimeout(()=>setPayStatus(''),4000);
    goMypage();
  }catch(error){
    clearPayCartSnapshot();
    setPayStatus(error.message||'결제 확인에 실패했습니다.');
    setTimeout(()=>setPayStatus(''),5000);
    goMypage();
  }
}

function addToCart(p,optionId,addonIds,quantity){
  const line=cart.find(x=>x.id===p.id&&x.optionId===optionId&&sameAddons(x.addonIds,addonIds));
  if(line)line.quantity=Math.min(100,line.quantity+quantity);
  else cart.push({id:p.id,optionId,addonIds,quantity});
  persist();
}

function afterAuthSuccess(){
  updateAccountUI();
  goHome();
  openCart();
}

document.querySelector('#grid').addEventListener('click',e=>{
  const open=e.target.closest('[data-open-product]');
  if(!open)return;
  goProduct(+open.dataset.openProduct);
});
document.querySelector('#grid').addEventListener('keydown',e=>{
  if(e.key!=='Enter'&&e.key!==' ')return;
  const open=e.target.closest('[data-open-product]');
  if(!open)return;
  e.preventDefault();
  goProduct(+open.dataset.openProduct);
});

document.querySelector('#product-view').addEventListener('click',e=>{
  if(e.target.closest('[data-back-home]')){goHome();return}
  const add=e.target.closest('[data-detail-add]');
  if(!add)return;
  const root=e.target.closest('[data-product-detail]');
  const p=products.find(x=>x.id===+root.dataset.productDetail);if(!p)return;
  addToCart(p,currentOptionId(root,p),selectedAddonIds(root),Math.max(1,Math.min(100,Math.trunc(+root.querySelector('[data-detail-qty]').value)||1)));
  const msg=root.querySelector('[data-detail-msg]');
  msg.hidden=false;msg.textContent='장바구니에 담았습니다.';
  add.textContent='담았어요';
  setTimeout(()=>{add.textContent='장바구니 담기'},900);
});
document.querySelector('#product-view').addEventListener('change',e=>{
  const root=e.target.closest('[data-product-detail]');if(!root)return;
  if(e.target.closest('[data-option-for]')){refreshDetailAddons(root);return}
  if(e.target.closest('[data-addon-id]'))updateDetailPrice(root);
});

document.querySelector('#auth-view').addEventListener('click',async e=>{
  if(e.target.closest('[data-auth-back]')||e.target.closest('[data-auth-home]')){goHome();return}
  if(e.target.closest('[data-go-signup]')){goSignup();return}
  if(e.target.closest('[data-go-login]')){goLogin();return}
  if(e.target.closest('[data-guest]')){setGuest();updateAccountUI();afterAuthSuccess();return}
  if(e.target.closest('[data-soon]')){const msg=document.querySelector('#auth-msg');if(msg)msg.textContent='준비 중인 기능입니다.';return}
  const toggle=e.target.closest('.pw-toggle');
  if(toggle){
    const input=toggle.parentElement.querySelector('input');
    input.type=input.type==='password'?'text':'password';
    return;
  }
  const socialBtn=e.target.closest('[data-social]');
  if(socialBtn){
    const provider=socialBtn.dataset.social;
    const msg=document.querySelector('#auth-msg');
    try{
      const data=await request(`/api/auth/social/${provider}/start`);
      if(data.url) location.href=data.url;
    }catch(error){
      if(msg) msg.textContent=error.message;
    }
  }
});

document.querySelector('#auth-view').addEventListener('submit',async e=>{
  e.preventDefault();
  const msg=document.querySelector('#auth-msg');
  if(e.target.id==='login-form'){
    const fd=new FormData(e.target);
    const username=String(fd.get('username')||'').trim();
    const password=String(fd.get('password')||'');
    if(fd.get('save_id')) localStorage.setItem('unnine-saved-id',username);
    else localStorage.removeItem('unnine-saved-id');
    msg.textContent='로그인 중…';
    try{
      const data=await request('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
      saveAuth(data);
      afterAuthSuccess();
    }catch(error){msg.textContent=error.message}
    return;
  }
  if(e.target.id==='signup-form'){
    const fd=new FormData(e.target);
    const password=String(fd.get('password')||'');
    const password2=String(fd.get('password2')||'');
    if(password!==password2){msg.textContent='비밀번호가 일치하지 않습니다.';return}
    msg.textContent='가입 중…';
    try{
      const data=await request('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        username:String(fd.get('username')||'').trim(),
        name:String(fd.get('name')||'').trim(),
        phone:String(fd.get('phone')||'').trim(),
        password,
      })});
      saveAuth(data);
      afterAuthSuccess();
    }catch(error){msg.textContent=error.message}
  }
});

function isAwayFromShop(){return !!(detailId||authView||mypageView||parseRoute().view==='about')}
document.querySelector('#nav').addEventListener('click',e=>{
  const button=e.target.closest('[data-category]');if(!button)return;
  selected=+button.dataset.category;
  if(isAwayFromShop())goHome();
  else{renderGrid();document.querySelector('#catalog').scrollIntoView({behavior:'smooth'})}
});
document.querySelector('#search').onsubmit=e=>{
  e.preventDefault();
  search=e.target.querySelector('input').value.trim();
  if(isAwayFromShop())goHome();
  else{renderGrid();document.querySelector('#catalog').scrollIntoView({behavior:'smooth'})}
};
document.querySelector('#browse')?.addEventListener('click',()=>{if(isAwayFromShop())goHome();document.querySelector('#catalog').scrollIntoView({behavior:'smooth'})});
document.querySelector('.logo').addEventListener('click',e=>{e.preventDefault();goHome()});
document.querySelector('#about-btn').onclick=()=>goAbout();
document.querySelector('#hero-about')?.addEventListener('click',()=>goAbout());
initHeroSlider();
document.querySelector('#home-view').addEventListener('click',e=>{
  if(e.target.closest('[data-go-about]')) goAbout();
});

document.querySelector('#orders-btn').onclick=()=>goMypage();
document.querySelector('#account-btn').onclick=async ()=>{
  const mode=document.querySelector('#account-btn').dataset.mode;
  if(mode==='user'){goMypage();return}
  // 비회원 상태에선 회원 로그인으로 바로 이동 (마이페이지만 반복 진입되던 문제 방지)
  goLogin();
};

document.querySelector('#mypage-view').addEventListener('click',async e=>{
  if(e.target.closest('[data-back-home]')){goHome();return}
  if(e.target.closest('[data-go-login]')){goLogin();return}
  if(e.target.closest('[data-go-signup]')){goSignup();return}
  if(e.target.closest('[data-exit-guest]')){
    clearGuest();updateAccountUI();goLogin();return;
  }
  if(e.target.closest('[data-logout]')){
    try{await request('/api/auth/logout',{method:'POST'})}catch{}
    clearAuth();lookupOrder=null;myOrders=[];savedAddresses=[];selectedAddressId=null;addressFormMode='list';editingAddressId=null;renderMypage();
    return;
  }
  if(e.target.closest('[data-addr-add]')){
    if(savedAddresses.length>=10){alert('배송지는 최대 10개까지 등록할 수 있습니다.');return}
    addressFormMode='new';editingAddressId=null;renderMypage();return;
  }
  if(e.target.closest('[data-addr-cancel]')){
    addressFormMode='list';editingAddressId=null;renderMypage();return;
  }
  if(e.target.closest('[data-postcode-search]')){
    const form=e.target.closest('#addr-edit-form');
    if(form) openKakaoPostcode(data=>applyPostcodeResult(form, data));
    return;
  }
  const editBtn=e.target.closest('[data-addr-edit]');
  if(editBtn){
    addressFormMode='edit';editingAddressId=+editBtn.dataset.addrEdit;renderMypage();return;
  }
  const defBtn=e.target.closest('[data-addr-default]');
  if(defBtn){
    try{
      await request(`/api/my/addresses/${defBtn.dataset.addrDefault}/default`,{method:'POST'});
      await loadAddresses();
      addressFormMode='list';renderMypage();
    }catch(error){alert(error.message)}
    return;
  }
  const delBtn=e.target.closest('[data-addr-delete]');
  if(delBtn){
    if(!confirm('이 배송지를 삭제할까요?'))return;
    try{
      await request(`/api/my/addresses/${delBtn.dataset.addrDelete}`,{method:'DELETE'});
      await loadAddresses();
      addressFormMode='list';editingAddressId=null;renderMypage();
    }catch(error){alert(error.message)}
    return;
  }
  const cancelBtn=e.target.closest('[data-order-cancel]');
  if(cancelBtn){
    if(!confirm('이 주문을 취소할까요?'))return;
    const orderId=cancelBtn.dataset.orderCancel;
    const phone=cancelBtn.dataset.orderPhone||'';
    const msg=cancelBtn.closest('.my-order')?.querySelector('.order-action-msg');
    cancelBtn.disabled=true;
    if(msg){msg.hidden=false;msg.textContent='취소 중…'}
    try{
      const updated=await request(`/api/orders/${encodeURIComponent(orderId)}/cancel`,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({phone}),
      });
      if(lookupOrder?.id===orderId) lookupOrder=updated;
      await loadMyOrders();
      renderMypage();
    }catch(error){
      if(msg){msg.hidden=false;msg.textContent=error.message}
      cancelBtn.disabled=false;
    }
    return;
  }
  const payBtn=e.target.closest('[data-order-pay]');
  if(payBtn){
    const orderId=payBtn.dataset.orderPay;
    const phone=payBtn.dataset.orderPhone||'';
    const msg=payBtn.closest('.my-order')?.querySelector('.order-action-msg');
    payBtn.disabled=true;
    if(msg){msg.hidden=false;msg.textContent='결제 준비 중…'}
    try{
      const pay=await request(`/api/orders/${encodeURIComponent(orderId)}/pay`,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({phone}),
      });
      if(msg)msg.textContent='결제창을 엽니다…';
      await goPortoneCheckout(pay,{name:pay.customer_name,phone:pay.phone||phone},msg);
      if(msg)msg.hidden=true;
      payBtn.disabled=false;
    }catch(error){
      if(msg){msg.hidden=false;msg.textContent=error.message}
      payBtn.disabled=false;
    }
  }
});
document.querySelector('#mypage-view').addEventListener('input',e=>{
  if(!e.target.closest('#addr-edit-form'))return;
  if(e.target.name==='address_detail'||e.target.name==='address_base'||e.target.name==='zonecode'){
    syncAddressHidden(e.target.closest('#addr-edit-form'));
  }
});
document.querySelector('#mypage-view').addEventListener('submit',async e=>{
  if(e.target.id==='addr-edit-form'){
    e.preventDefault();
    const msg=document.querySelector('#addr-edit-msg');
    const address=syncAddressHidden(e.target);
    if(address.length<5){msg.textContent='주소찾기로 배송 주소를 입력해 주세요.';return}
    const fd=new FormData(e.target);
    const body={
      label:String(fd.get('label')||'').trim()||'기본',
      recipient_name:String(fd.get('recipient_name')||'').trim(),
      phone:String(fd.get('phone')||'').trim(),
      address,
      is_default:fd.get('is_default')==='on',
    };
    const editId=e.target.dataset.editId;
    msg.textContent='저장 중…';
    try{
      if(editId){
        await request(`/api/my/addresses/${editId}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      }else{
        await request('/api/my/addresses',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      }
      await loadAddresses();
      addressFormMode='list';editingAddressId=null;renderMypage();
    }catch(error){msg.textContent=error.message}
    return;
  }
  if(e.target.id!=='lookup-form')return;
  e.preventDefault();
  const msg=document.querySelector('#lookup-msg');
  const fd=new FormData(e.target);
  msg.textContent='조회 중…';
  try{
    lookupOrder=await request('/api/orders/lookup',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({order_id:String(fd.get('order_id')||'').trim(),phone:String(fd.get('phone')||'').trim()}),
    });
    renderMypage();
  }catch(error){
    lookupOrder=null;
    msg.textContent=error.message;
  }
});

async function openCart(){
  cartRender();
  try{
    if(getToken()){
      await loadAddresses();
      if(selectedAddressId==null || (selectedAddressId!=='new'&&!savedAddresses.some(a=>a.id===selectedAddressId))){
        const def=savedAddresses.find(a=>a.is_default)||savedAddresses[0];
        selectedAddressId=def?def.id:'new';
      }
    }else{
      savedAddresses=[];
      selectedAddressId=null;
    }
  }catch{
    savedAddresses=[];
  }
  renderAddressBook();
  document.querySelector('#cart').showModal();
}
document.querySelector('#cart-open').onclick=()=>{openCart()};
document.querySelector('#cart-close').onclick=()=>document.querySelector('#cart').close();
document.querySelector('#cart-lines').addEventListener('click',e=>{if(e.target.dataset.removeIndex==null)return;cart.splice(+e.target.dataset.removeIndex,1);persist();cartRender()});
document.querySelector('#cart-lines').addEventListener('change',e=>{if(e.target.dataset.quantityIndex==null)return;const line=cart[+e.target.dataset.quantityIndex];if(!line)return;line.quantity=Math.max(1,Math.min(100,Math.trunc(+e.target.value)||1));persist();cartRender()});
document.querySelector('#order').addEventListener('input',e=>{
  if(e.target.name==='address_detail'||e.target.name==='address_base'||e.target.name==='zonecode'){
    syncAddressHidden(e.target.form||document.querySelector('#order'));
  }
});
document.querySelector('#order').addEventListener('click',e=>{
  if(!e.target.closest('[data-postcode-search]'))return;
  const fields=document.querySelector('#address-fields');
  if(fields?.classList.contains('is-locked'))return;
  openKakaoPostcode(data=>applyPostcodeResult(document.querySelector('#order'), data));
});
document.querySelector('#order').addEventListener('change',e=>{
  if(e.target.name==='address_add'){
    if(e.target.checked){
      selectedAddressId='new';
      renderAddressBook({resetNew:true, scroll:true});
    }else{
      const def=savedAddresses.find(a=>a.is_default)||savedAddresses[0];
      selectedAddressId=def?def.id:'new';
      renderAddressBook();
    }
    return;
  }
  if(e.target.name!=='address_pick')return;
  selectedAddressId=e.target.value==='new'?'new':+e.target.value;
  renderAddressBook({scroll:selectedAddressId==='new', resetNew:selectedAddressId==='new'});
});
document.querySelector('#order').addEventListener('click',e=>{
  if(e.target.closest('[data-addr-login]')){
    document.querySelector('#cart')?.close();
    goLogin();
    return;
  }
  if(e.target.closest('[data-addr-new]')){
    selectedAddressId='new';
    renderAddressBook({resetNew:true, scroll:true});
    return;
  }
  if(!e.target.closest('[data-save-address]'))return;
  e.preventDefault();
  (async()=>{
    const form=document.querySelector('#order');
    const msg=document.querySelector('#save-address-msg');
    const btn=e.target.closest('[data-save-address]');
    if(!getToken()){goLogin();return}
    if(savedAddresses.length>=10){alert('배송지는 최대 10개까지 등록할 수 있습니다.');return}
    const address=syncAddressHidden(form);
    const customer_name=String(form.customer_name?.value||'').trim();
    const phone=String(form.phone?.value||'').trim();
    const label=String(form.label?.value||'').trim()||'기본';
    if(!customer_name){if(msg){msg.hidden=false;msg.textContent='받는 분을 입력해 주세요.'}return}
    if(!phone){if(msg){msg.hidden=false;msg.textContent='연락처를 입력해 주세요.'}return}
    if(address.length<5){if(msg){msg.hidden=false;msg.textContent='주소찾기로 배송 주소를 입력해 주세요.'}return}
    btn.disabled=true;
    if(msg){msg.hidden=false;msg.textContent='저장 중…'}
    try{
      const created=await request('/api/my/addresses',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          label,
          recipient_name:customer_name,
          phone,
          address,
          is_default:!savedAddresses.length,
        }),
      });
      await loadAddresses();
      selectedAddressId=created.id;
      renderAddressBook();
      if(msg){msg.hidden=false;msg.textContent='주소록에 저장했습니다.'}
    }catch(error){
      if(msg){msg.hidden=false;msg.textContent=error.message}
      btn.disabled=false;
    }
  })();
});
document.querySelector('#order').onsubmit=async e=>{
  e.preventDefault();
  if(!canCheckout()){
    document.querySelector('#cart').close();
    goLogin();
    return;
  }
  const button=document.querySelector('#submit'),message=document.querySelector('#order-message');
  button.disabled=true;message.textContent=payment.card_enabled?'결제 준비 중…':'주문 접수 중…';
  try{
    const address=syncAddressHidden(e.target);
    if(address.length<5){
      message.textContent='주소찾기로 배송 주소를 입력해 주세요.';
      button.disabled=!enabled||!cart.length;
      return;
    }
    const fd=new FormData(e.target);
    const customer_name=String(fd.get('customer_name')||'').trim();
    const phone=String(fd.get('phone')||'').trim();
    const cartSnapshot=cart.map(x=>({...x, addonIds:[...(x.addonIds||[])]}));
    const result=await request('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({customer_name,phone,address,items:cart.map(x=>({product_id:x.id,option_id:x.optionId||undefined,quantity:x.quantity,addons:(x.addonIds||[]).map(id=>({addon_id:id,quantity:1}))}))})});
    localStorage.setItem('unnine-last-order',result.order_id);
    if(result.payment){
      savePayCartSnapshot(cartSnapshot);
      cart=[];persist();cartRender();
      message.textContent='결제창을 엽니다…';
      try{
        await goPortoneCheckout(result,{name:customer_name,phone},message);
      }catch{
        /* 취소·실패 시 abandonCheckout에서 장바구니 복원 */
      }
      return;
    }else{
      cart=[];persist();cartRender();e.target.reset();
      selectedAddressId=null;
      renderAddressBook();
      message.textContent=`주문이 접수됐습니다. 번호 ${result.order_id} · 상품 합계 ${won(result.total)} · 결제 대기`;
      message.innerHTML+=` <button type="button" class="linkish" id="goto-mypage">내역 보기</button>`;
      document.querySelector('#goto-mypage')?.addEventListener('click',()=>{document.querySelector('#cart').close();goMypage()});
    }
  }catch(error){message.textContent=error.message}
  finally{button.disabled=!enabled||!cart.length}
};

function navButton(c){const img=c.image?`<img src="${esc(c.image)}" alt="" loading="lazy">`:'';return `<button type="button" class="cat" data-category="${c.id}">${img}<span>${esc(c.name)}</span></button>`}
async function init(){
  try{
    if(!api)throw new Error('API 주소가 설정되지 않았습니다. VITE_API_URL을 설정해 주세요.');
    let allImage='';
    let cfg;
    [categories,products,cfg]=await Promise.all([request('/api/categories'),request('/api/products'),request('/api/config')]);
    {const rank=new Map(categories.map((c,i)=>[c.id,i]));products.sort((a,b)=>(rank.get(a.category_id)??1e9)-(rank.get(b.category_id)??1e9)||(a.position??0)-(b.position??0)||a.id-b.id)}
    enabled=cfg.orders_enabled;allImage=cfg.all_category_image||'';social=cfg.social||social;payment=cfg.payment||payment;
    if(getToken()){
      try{authUser=await request('/api/auth/me')}catch{clearAuth()}
    }
    await finishSocialReturn();
    cart=cart.map(x=>{const p=products.find(p=>p.id===x.id);if(!p)return null;const optionId=x.optionId??opts(p)[0].id;const addonIds=(x.addonIds||[]).filter(id=>addonsFor(p,optionId).some(a=>a.id===id));return {id:x.id,optionId,addonIds,quantity:x.quantity}}).filter(Boolean);
    document.querySelector('#nav').innerHTML=[{id:0,name:'전체상품',image:allImage},...categories].map(navButton).join('');
    updateAccountUI();persist();cartRender();showView();
    await finishPayReturn();
    if(!document.querySelector('#home-view')?.hidden) loadAndShowPopups();
  }catch(error){document.querySelector('#error').textContent=error.message}
}

let popupQueue=[];
async function finishSocialReturn(){
  const m=location.pathname.match(/^\/oauth\/(kakao|naver)\/?$/i);
  if(!m) return;
  const provider=m[1].toLowerCase();
  const params=new URLSearchParams(location.search);
  const code=params.get('code');
  const state=params.get('state')||'';
  const err=params.get('error');
  history.replaceState(null,'','/#/');
  if(err||!code){
    location.hash='#/login';
    return;
  }
  try{
    const res=await request(`/api/auth/social/${provider}/callback`,{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({code,state}),
    });
    if(res?.token){
      saveAuth(res);
    }
  }catch(e){
    alert(e.message||'소셜 로그인에 실패했습니다.');
    location.hash='#/login';
  }
}
function todayKstIso(){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const g=t=>parts.find(p=>p.type===t)?.value||'';
  return `${g('year')}-${g('month')}-${g('day')}`;
}
function safeLinkUrl(u){
  const s=(u||'').trim();
  if(!s) return '';
  if(s.startsWith('/')||s.startsWith('#')||/^https?:\/\//i.test(s)) return s;
  return '';
}
async function loadAndShowPopups(){
  try{
    const list=await request('/api/popups');
    const today=todayKstIso();
    popupQueue=(Array.isArray(list)?list:[]).filter(p=>localStorage.getItem(`unnine_popup_hide_${p.id}`)!==today);
    if(popupQueue.length) showNextPopup();
  }catch{}
}
function showNextPopup(){
  let dlg=document.querySelector('#promo-popup');
  if(!dlg){
    dlg=document.createElement('dialog');
    dlg.id='promo-popup';
    dlg.className='promo-popup';
    dlg.setAttribute('aria-label','알림');
    document.body.appendChild(dlg);
    dlg.addEventListener('click',e=>{
      if(e.target===dlg){dlg.close();showNextPopup()}
    });
  }
  const p=popupQueue.shift();
  if(!p){if(dlg.open)dlg.close();return}
  const href=safeLinkUrl(p.link_url);
  const external=/^https?:\/\//i.test(href);
  const linkBtn=href?`<a class="promo-popup-cta" href="${esc(href)}"${external?' target="_blank" rel="noopener"':''}>${esc(p.link_label||'자세히 보기')}</a>`:'';
  dlg.innerHTML=`<div class="promo-popup-card">
    ${p.image?`<div class="promo-popup-media">${href?`<a href="${esc(href)}"${external?' target="_blank" rel="noopener"':''}><img src="${esc(p.image)}" alt="${esc(p.title||'알림')}"></a>`:`<img src="${esc(p.image)}" alt="${esc(p.title||'알림')}">`}</div>`:''}
    ${(p.title||p.body||linkBtn)?`<div class="promo-popup-body">${p.title?`<h2>${esc(p.title)}</h2>`:''}${p.body?`<p>${esc(p.body)}</p>`:''}${linkBtn}</div>`:''}
    <div class="promo-popup-foot">
      <button type="button" class="promo-popup-today" data-popup-today="${p.id}">오늘 하루 보지 않기</button>
      <button type="button" class="promo-popup-close" data-popup-close>닫기</button>
    </div>
  </div>`;
  dlg.querySelector('[data-popup-today]')?.addEventListener('click',()=>{
    try{localStorage.setItem(`unnine_popup_hide_${p.id}`,todayKstIso())}catch{}
    dlg.close();showNextPopup();
  });
  dlg.querySelector('[data-popup-close]')?.addEventListener('click',()=>{
    dlg.close();showNextPopup();
  });
  if(!dlg.open) dlg.showModal();
}

function initHeroSlider(){
  const root=document.querySelector('.hero-slider');
  if(!root) return;
  const slides=[...root.querySelectorAll('.hero-slide')];
  const dots=[...root.querySelectorAll('.hero-dot')];
  const count=root.querySelector('[data-hero-index]');
  let index=0, timer=null, startX=0;
  function show(next){
    index=(next+slides.length)%slides.length;
    slides.forEach((slide,i)=>{
      const on=i===index;
      slide.classList.toggle('is-active',on);
      slide.setAttribute('aria-hidden',on?'false':'true');
    });
    dots.forEach((dot,i)=>{
      const on=i===index;
      dot.classList.toggle('is-active',on);
      dot.setAttribute('aria-selected',on?'true':'false');
    });
    if(count) count.textContent=String(index+1);
  }
  function stop(){if(timer){clearInterval(timer);timer=null}}
  function play(){stop();timer=setInterval(()=>show(index+1),4500)}
  root.querySelector('.hero-prev')?.addEventListener('click',e=>{e.stopPropagation();show(index-1);play()});
  root.querySelector('.hero-next')?.addEventListener('click',e=>{e.stopPropagation();show(index+1);play()});
  dots.forEach(dot=>dot.addEventListener('click',e=>{e.stopPropagation();show(+dot.dataset.heroDot);play()}));
  slides.forEach(slide=>slide.addEventListener('click',()=>{
    if(slide.dataset.heroGo==='about') goAbout();
    else document.querySelector('#catalog')?.scrollIntoView({behavior:'smooth'});
  }));
  root.addEventListener('mouseenter',stop);
  root.addEventListener('mouseleave',play);
  root.addEventListener('focusin',stop);
  root.addEventListener('focusout',play);
  root.addEventListener('touchstart',e=>{startX=e.changedTouches[0].clientX},{passive:true});
  root.addEventListener('touchend',e=>{
    const dx=e.changedTouches[0].clientX-startX;
    if(Math.abs(dx)<40) return;
    show(index+(dx<0?1:-1));
    play();
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop(); else if(!document.querySelector('#home-view')?.hidden) play()});
  show(0);play();
}

function updateCategoryHint(){const nav=document.querySelector('#nav'),wrap=document.querySelector('.category-nav-wrap');if(!nav||!wrap||document.querySelector('#home-view').hidden)return;const more=nav.scrollWidth-nav.clientWidth-nav.scrollLeft>8;wrap.classList.toggle('has-more',more)}
document.querySelector('#nav')?.addEventListener('scroll',updateCategoryHint,{passive:true});
window.addEventListener('resize',updateCategoryHint);
window.addEventListener('hashchange',showView);

persist();init();
