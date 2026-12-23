/* Only a completed subscription skips the introduction. */
(()=>{
'use strict';
// Seoul dates. KASI 월력요항 and government decisions, including substitute days.
// Keep this one-line JSON in sync with official announcements. The push job reads it as data.
// KASI 2028 preliminary calendar, recheck when official 월력요항 is published.
// https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2028
const EDIPIN_HOLIDAYS={"2026":["01-01","02-16","02-17","02-18","03-01","03-02","05-01","05-05","05-24","05-25","06-03","06-06","07-17","08-15","08-17","09-24","09-25","09-26","10-03","10-05","10-09","12-25"],"2027":["01-01","02-06","02-07","02-08","02-09","03-01","05-01","05-03","05-05","05-13","06-06","07-17","07-19","08-15","08-16","09-14","09-15","09-16","10-03","10-04","10-09","10-11","12-25","12-27"],"2028":["01-01","01-26","01-27","01-28","03-01","04-12","05-01","05-02","05-05","06-06","07-17","08-15","10-02","10-03","10-04","10-05","10-09","12-25"]};
function seoulDay(ms){return new Date(ms+9*3600000).toISOString().slice(0,10)}
function closed(iso){
 const dow=new Date(iso+'T00:00:00Z').getUTCDay();
 const dates=EDIPIN_HOLIDAYS[iso.slice(0,4)];
 return dow===0||dow===6||!dates||dates.includes(iso.slice(5));
}
const today=seoulDay(Date.now());
const mainPage=['/','/index.html'].includes(location.pathname);
const rest=mainPage&&closed(today);
const restTitle='오늘은 아침노트도 쉬어 갑니다';
// Read the same issue only. Never send the URL's query, fragment or form data
// with an update check. A date-specific push link must stay on that issue.
function watchIssue(){
 const path=location.pathname;
 const archive=path.match(/^\/archive\/(\d{4}-\d\d-\d\d)\.html$/);
 if((!mainPage&&!archive)||location.protocol!=='https:')return;
 const launch=new URL(location.href);
 const previous=launch.searchParams.get('_eprev');
 if(previous!==null){
   launch.searchParams.delete('_eprev');
   try{history.replaceState(history.state,'',launch.href)}catch{}
 }
 // Take the initial snapshot before the holiday and welcome views change it.
 // Ignore controls, consent state, generated title spans and SDK markup.
 function snapshot(root){
   const mast=root.querySelector('header.band.mast');
   const day=mast?.querySelector('.dt')?.textContent.match(/(20\d\d)\.\s*(\d\d)\.\s*(\d\d)/);
   const headline=mast?.querySelector('h1')?.textContent.trim();
   const sections=[...root.querySelectorAll('section.band:not(.push)')];
   const scripts=[...root.querySelectorAll('script[src^="/edipin-"]')].map(s=>s.getAttribute('src'));
   if(!day||!headline||!root.querySelector('footer.band.foot')||!root.querySelector('#pushDialog')||
      !root.querySelector('.dec')||!scripts.some(s=>s.startsWith('/edipin-introduction.js'))||
      !scripts.some(s=>s.startsWith('/edipin-controls-v3.js')))return null;
   return {date:day.slice(1).join('-'),content:JSON.stringify([headline,mast.querySelector('.lv')?.innerHTML,
     scripts,sections.map(s=>s.outerHTML)])};
 }
 const initial=snapshot(document);
 if(!initial)return;
 let modified=Date.parse(document.lastModified);
 let request=null,leaving=false;
 const blocked=()=>leaving||document.hidden||navigator.onLine===false||
   !!document.querySelector('dialog[open],form,[contenteditable="true"],#pushBtn:disabled,#edipinHome[data-launch="checking"]')||
   document.activeElement?.matches('input,textarea,select')||location.pathname!==path;
 function navigate(revision){
   if(blocked()||revision===previous)return;
   const target=new URL(location.href);
   target.searchParams.set('_eprev',revision);
   leaving=true;
   location.replace(target.href);
 }
 async function check(){
   if(blocked()||request)return;
   const day=seoulDay(Date.now());
   if(mainPage&&day!==today){navigate(day);return;}
   const controller=new AbortController();
   request=controller;
   const timeout=setTimeout(()=>controller.abort(),10000);
   try{
     // One CDN key per minute for all readers. GitHub Pages can return 304
     // with no article body when the issue has not been modified.
     const url=new URL(path,location.origin);
     url.searchParams.set('_epcheck',String(Math.floor(Date.now()/60000)));
     const headers=Number.isFinite(modified)?{'If-Modified-Since':new Date(modified).toUTCString()}:{};
     const response=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',
       mode:'same-origin',redirect:'error',headers,signal:controller.signal});
     if(response.status!==200||!response.headers.get('Content-Type')?.includes('text/html'))return;
     const stamp=Date.parse(response.headers.get('Last-Modified'));
     if(!Number.isFinite(stamp)||stamp<=modified||String(stamp)===previous)return;
     const html=await response.text();
     if(controller.signal.aborted||blocked()||!/<\/html>\s*$/i.test(html))return;
     // Parse in an inert template. Do not attach fetched markup to the page.
     const template=document.createElement('template');
     template.innerHTML=html;
     const next=snapshot(template.content);
     if(!next||next.date<initial.date||next.date>seoulDay(Date.now())||
         (archive&&next.date!==archive[1]))return;
     if(next.date===initial.date&&next.content===initial.content){modified=stamp;return;}
     navigate(String(stamp));
   }catch{
     // Keep the current issue usable on a timeout, failed request or offline return.
   }finally{
     clearTimeout(timeout);
     if(request===controller)request=null;
   }
 }
 function pause(){request?.abort();request=null;}
 document.addEventListener('visibilitychange',()=>document.hidden?pause():check());
 window.addEventListener('pagehide',()=>{leaving=true;pause()});
 window.addEventListener('pageshow',event=>{if(event.persisted){leaving=false;check()}});
 window.addEventListener('online',check);
 document.addEventListener('close',check,true);
 setInterval(check,60000);
 queueMicrotask(check);
}
try{watchIssue()}catch{} // Updating must never block opening the note.
if(rest){
 const mast=document.querySelector('header.band.mast');
 const day=new Date(today+'T00:00:00Z');
 const stamp=today.replaceAll('-','. ')+' '+'일월화수목금토'[day.getUTCDay()]+'요일';
 document.title='에디핀의 아침노트 · 휴일 안내';
 mast.querySelector('.dt').textContent=stamp;
 mast.querySelector('h1').textContent=restTitle;
 mast.querySelector('.lv').textContent='';
 const subtitle=mast.querySelector('.subtitle');
 if(subtitle)subtitle.textContent='주말과 법정공휴일에는 새 기사와 알림을 쉽니다.';
 for(const el of document.querySelectorAll('section.band:not(.push),#shareIssue,#copyIssue,#shareRules,.foot p:nth-of-type(2)'))el.style.setProperty('display','none','important');
 const msg=document.createElement('div');
 msg.style.cssText='padding:24px max(6vw,20px);background:#eff8f5;color:#194653;word-break:keep-all;text-align:center;font-size:16px;line-height:1.7';
 let next='';
 for(let i=1;i<=30;i++){
   const iso=seoulDay(Date.now()+i*86400000);
   if(!closed(iso)){next=iso;break}
 }
 const label=document.createElement('strong');
 label.style.cssText='display:block;color:#006e65;font-weight:750;margin-bottom:5px';
 label.textContent=next?'다음 아침노트는 '+Number(next.slice(5,7))+'월 '+Number(next.slice(8))+'일 '+'일월화수목금토'[new Date(next+'T00:00:00Z').getUTCDay()]+'요일에 만나요.':'주말과 법정공휴일은 쉬어 갑니다.';
 msg.append(label,document.createTextNode('지난 아침노트와 컨설팅 안내는 오늘도 보실 수 있어요.'));
 mast.after(msg);
}

const start=document.getElementById('pushBtn');
const renew=document.getElementById('pushRenew');
const home=document.getElementById('edipinHome');
const needsIcon=home?.dataset.needsIcon==='yes';
const query=new URLSearchParams(location.search);
const consent='edipin.web.consent.v1';
const dialog=document.getElementById('pushDialog');
if(!start||typeof start.onclick!=='function')return;
function subscribed(){
  if(home?.dataset.entry)return home.dataset.entry==='article'&&window.Notification?.permission==='granted';
  try{
    const d=JSON.parse(localStorage.getItem(consent)||'null');
    const day=t=>Math.floor((t+32400000)/86400000);
    return d?.on===true&&Number.isFinite(d.ts)&&d.ts>0&&d.ts<=Date.now()&&day(Date.now())-day(d.ts)<730&&window.Notification?.permission==='granted';
  }catch{return false;}
}
function skip(){
  if(needsIcon)return false;
  return location.hash==='#push'||dialog?.open||(!home?.dataset.entry&&query.get('install')==='1')||(!query.has('welcome')&&subscribed());
}
const screen=document.createElement('div');
screen.id='edipin-introduction';
const root=screen.attachShadow({mode:'open'});
root.innerHTML=`<style>
*{box-sizing:border-box}.wrap{background:#eaf0ed;color:#132f38;font:16px/1.6 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans CJK KR",sans-serif;letter-spacing:-.032em;margin:0;word-break:keep-all;--green:#00776d;--muted:#50636a;--line:#dce6e1}
[hidden]{display:none!important}button,a,select{font:inherit;letter-spacing:inherit;cursor:pointer;color:inherit}button,select{background:transparent;border:none}button{min-height:44px;font-weight:650;padding:7px 11px}a{text-underline-offset:4px}button:hover,a:hover{filter:brightness(.92)}button:focus-visible,a:focus-visible,input:focus-visible,summary:focus-visible,select:focus-visible{outline:3px solid #e7992c;outline-offset:2px}h1,h2,p{margin:0}h1,h2{line-height:1.32;letter-spacing:-.045em}h1{font-size:clamp(30px,8vw,38px);font-weight:850}h2{font-size:21px}b,strong{font-weight:750}.wrap{max-width:456px;margin:0 auto;padding:0 8px 25px}.preview{font-size:13px;color:#475e60;display:flex;align-items:center;gap:6px;padding:7px 3px}.preview b{margin-right:auto}.preview select{min-height:36px;max-width:42%;color:#124a48;font-weight:700}.preview button{padding:4px 5px;font-size:13px}.book{border-radius:25px;overflow:hidden;box-shadow:0 12px 32px #163a3620;background:white}.brand{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:800;color:#136962}
.intro{background:radial-gradient(ellipse at 100% 0,#ffe9b3a1,transparent 46%),linear-gradient(#fffdf7,#fcf2e4);padding:24px 25px 0;position:relative}.hm-brand{display:flex;align-items:center;gap:4px;margin-left:-3px}.hm-brand img{display:block;height:auto}.intro h1{margin:16px 0 4px;font-family:Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif;font-size:clamp(29px,8.5vw,36px);font-weight:800;letter-spacing:-.05em;line-height:1.25;color:#102b42}.tag{color:#54665f;font-weight:600;font-size:15px}.sun{position:absolute;top:22px;right:24px;width:42px;color:#c1842b}.chat{display:flex;align-items:center;margin:4px -6px 0 -20px;padding-bottom:5px}.chat img{width:45%;max-width:184px;height:auto;mix-blend-mode:multiply;display:block;mask-image:radial-gradient(ellipse 64% 67%,black 63%,transparent 88%)}.bubble{background:#fff;box-shadow:0 5px 18px #61441f0d;border-radius:19px;position:relative;padding:15px 14px 14px;margin-left:0;flex:1;font-size:clamp(14px,3.7vw,16px);line-height:1.56}.bubble:before{content:"";position:absolute;top:43%;left:-10px;clip-path:polygon(100% 0,0 77%,100% 100%);width:13px;height:16px;background:white}.bubble b{display:block;color:var(--green);font-size:1.04em;margin-bottom:5px}
.inside{padding:21px 25px 16px}.company{color:var(--muted);font-size:14px;line-height:1.7;border-bottom:1px solid var(--line);padding-bottom:17px}.company b{color:#183b42}.invite{text-align:center;padding:18px 0 14px}.invite p{font-size:14px;color:var(--muted);margin-top:5px}.primary,.outline{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;border-radius:13px;font-size:16px;font-weight:750;min-height:52px;text-decoration:none;padding:11px 10px}.primary{background:var(--green);color:#fff;box-shadow:0 5px 11px #00776d15}.primary svg{width:20px;height:20px}.outline{border:1px solid #ccded9;color:var(--green);margin-top:10px}.sub{display:block;font-size:14px;color:#4a6769;text-decoration:underline;text-decoration-color:#b6c7c7;text-underline-offset:4px;margin:4px auto 0}.caption{font-size:12px;color:#526966;text-align:center;margin:14px 0}.return{display:flex;align-items:center;justify-content:center;gap:7px;font-size:14px;margin:0 auto;color:#14635f}.return img{width:29px;border-radius:8px}
.staff{display:inline-block;position:relative;aspect-ratio:1;overflow:hidden;vertical-align:middle}
.staff img,.chat .staff img,.picker .staff img,.step .staff img,.return .staff img{display:block;width:100%;height:100%;object-fit:contain;max-width:none;mask-image:none;mix-blend-mode:normal;border-radius:0;margin:0!important}
.chat .staff{width:46%;flex:none;max-width:186px;margin-left:1%}.picker .staff{display:block;margin:0 0 12px -9px;width:114px}.step .staff{width:90px;display:block;margin:0 auto 12px}.return .staff{width:34px}.step .ico,.return .ico{background:#fff9ef;border-radius:20%;box-shadow:0 2px 9px #0b293618}
.company h2{font-size:19px;margin:0 0 7px;color:#0e3843}.company p{font-size:16px}
@media(max-width:440px){.company h2{font-size:18px}.chat{margin-top:7px;padding-bottom:9px}.company{padding-bottom:14px}.inside{padding-top:16px}}
@media(max-width:355px){.company h2{font-size:17px}.company p{font-size:15px}}

.chat .staff{margin-right:-2%}.picker .staff{margin-left:-12px}
#intro .inside{padding-bottom:24px}.preview{max-width:420px;margin:0 auto;padding-inline:14px}.article #learnMore{margin-bottom:10px}.intro .sun{display:none}#intro .inside .company{padding-bottom:19px}.intro .chat{margin-top:14px;padding-bottom:13px}.intro h1{margin-top:18px}#intro .invite{padding-block:20px 17px}#intro .staff{width:47%} #intro .inside .company h2{font-size:clamp(17px,4.8vw,20px)}#note .article .primary{background:#153245} .book{margin-top:10px}@media(max-width:440px){.book{margin-top:0}} 
:host{display:block;background:#eaf0ed;color-scheme:light}
main.wrap{padding:0 8px 12px} .book{margin-top:0}
@media(min-width:461px){main.wrap{padding:20px 0}.book{box-shadow:0 8px 36px #152d3521}}
@media(max-width:460px){main.wrap{padding:0}.book{border-radius:0 0 20px 20px}.intro{padding:24px 21px 0}.inside{padding:20px 21px}.bubble{padding:13px}}
@media(max-width:355px){.intro,.inside{padding-inline:15px}.bubble{padding:12px 10px;font-size:14px}.company p{font-size:15px}}
#join{min-height:54px}
</style><main class="wrap"><div class="book"><div id="intro">
<div class="intro">
<div class="hm-brand"><img src="/consulting/symbol.png" alt="" width="30" height="30"><img src="/consulting/brand.png" alt="에이치메디톡" width="120"></div>

<h1 id="welcome-name">에디핀의 아침노트</h1>
<p class="tag">진료 전 1분, 원장님을 위한 의료계 소식</p>
<div class="chat"><span class="staff"><img src="/edipin-guide.webp?v=c1" alt="아침노트를 들고 안내하는 병원 직원 에디핀"></span><div class="bubble"><b>원장님, 반가워요!<br>저는 에디핀이에요.</b>의료정책부터 비급여·실손보험까지, 오늘 진료에 필요한 소식만 골라드릴게요.</div></div>
</div>
<div class="inside">
<div class="company"><h2>영양수액과 실손보험 전문 컨설팅</h2><p><b>에이치메디톡</b>은 약제 허가사항과 실손 약관을 분석해 병원별 수액 구성부터 전자차트 설정, 직원 상담 교육까지 함께합니다.</p></div>
<div class="invite"><h2>평일 아침, 제가 알려드릴까요?</h2><p>공휴일을 제외한 평일 오전 8시 30분에 전날~당일 오전 주요 소식과 컨설팅 안내를 보내드려요. 정규 알림이 예약·발송되지 않은 날에는 오전 8시 50분에 대신 보내드릴 수 있어요. 하루 최대 1회예요.</p></div>
<button class="primary" id="join" type="button" aria-haspopup="dialog"><svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 10a6 6 0 0 0-12 0c0 6-2 6-3 8h18c-1-2-3-2-3-8M10 21q2 2 4 0M12 2v2" stroke-linecap="round"/></svg>무료 구독하고 알림 받기</button>
<div style="font-size:12px;text-align:center;color:#50636a;line-height:1.65;margin:14px 0 0">아침 알림은 선택 사항이며 컨설팅 안내를 포함합니다.<br><a href="/privacy/" style="display:inline-block;padding:6px 10px;font-weight:700">개인정보 처리방침</a></div>
</div>
</div></div></main>`;
const join=root.getElementById('join');
if(!join)return;
if(rest){
 const notice=document.createElement('p');
 notice.style.cssText='padding:12px 14px;margin:0 0 14px;background:#edf7f4;border-radius:12px;color:#075f59;font-size:14px;line-height:1.65';
 notice.textContent='오늘은 휴일이라 아침노트와 알림을 쉽니다. 다음 발행일에 만나요.';
 root.querySelector('.inside').prepend(notice);
}
function dismiss(){
  if(!screen.isConnected)return;
  screen.remove();document.documentElement.classList.remove('edipin-intro-visible');
  window.scrollTo(0,0);
}
function present(){
  if(home?.dataset.entry==='checking'&&!dialog?.open&&location.hash!=='#push')return;
  document.documentElement.classList.remove('edipin-starting');
  if(skip()){dismiss();return;}
  if(needsIcon){
    join.disabled=false;
    join.lastChild.textContent='홈 화면에 추가하기';
    root.querySelector('.invite h2').textContent='홈 화면에 에디핀을 추가해 주세요';
    root.querySelector('.invite p').textContent=subscribed()?'홈 화면의 에디핀 아이콘을 눌러 아침노트를 열어 주세요.':'추가한 에디핀 아이콘을 열면 무료 구독을 신청할 수 있어요.';
    if(/Android/i.test(navigator.userAgent)){
      root.querySelector('.invite p').textContent=subscribed()?'설치 후 에디핀을 열면 아침노트를 볼 수 있어요.':'설치 후 에디핀을 열면 무료 구독을 신청할 수 있어요.';
    }
    if(home.dataset.kakao==='yes'){
      root.querySelector('.invite p').textContent='설치 창이 열리지 않으면 휴대폰 브라우저에서 이어서 설치해 주세요.';
    }
    join.querySelector('svg').innerHTML='<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" stroke-linecap="round" stroke-linejoin="round"/>';
    if(home.dataset.chromeFirst==='yes'&&!home.dataset.launch){
      join.lastChild.textContent='Chrome에서 에디핀 설치하기';
      root.querySelector('.invite h2').textContent='홈 화면에 에디핀을 추가해 주세요';
      root.querySelector('.invite p').textContent='알림을 받으실 수 있도록 Chrome에서 설치를 진행합니다. 기본 브라우저는 바뀌지 않아요.';
    }
    if(home.dataset.launch){
      const phase=home.dataset.launch,waiting=phase==='checking';
      join.disabled=waiting;
      join.lastChild.textContent=waiting?'설치 확인 중…':'에디핀 열기';
      root.querySelector('.invite h2').textContent=phase==='ready'?'홈 화면에 설치 완료':waiting?'에디핀 설치 중':'설치를 요청했습니다';
      root.querySelector('.invite p').textContent=waiting?'설치가 완료되었는지 확인하고 있어요.':phase==='ready'?'바로 열리지 않으면 홈 화면의 에디핀 아이콘을 눌러 주세요.':'휴대폰에서 설치가 끝나면 아래 버튼을 눌러 주세요.';
      join.querySelector('svg').innerHTML='<path d="M14 4h6v6m0-6L10 14M10 5H5a1 1 0 0 0-1 1v13h14v-6" stroke-linecap="round" stroke-linejoin="round"/>';
    }
  }else join.lastChild.textContent=subscribed()?(home&&!home.hidden?'홈 화면에 추가하기':(rest?'휴일 안내 보기':'오늘의 아침노트 열기')):'무료 구독하고 알림 받기';
  if(!screen.isConnected)document.body.prepend(screen);
  document.documentElement.classList.add('edipin-intro-visible');
}
join.onclick=()=>{
  if(query.has('welcome')){query.delete('welcome');try{history.replaceState(null,'',location.pathname+(query.toString()?'?'+query:''));}catch{}}
  if(needsIcon){
    home.click();
    return;
  }
  dismiss();
  const target=subscribed()?(home&&!home.hidden?home:null):start.hidden&&renew?renew:start;
  if(target){target.focus({preventScroll:true});target.click();}
};
window.addEventListener('hashchange',()=>{if(!needsIcon)dismiss();});
home?.addEventListener('edipinlaunch',present);
home?.addEventListener('edipinentry',present);
window.addEventListener('appinstalled',()=>{
  if(!needsIcon||home.dataset.launch)return;
  join.lastChild.textContent='에디핀 아이콘으로 여는 방법';
  root.querySelector('.invite h2').textContent='홈 화면에 추가했습니다';
  root.querySelector('.invite p').textContent='홈 화면의 에디핀 아이콘을 눌러 주세요.';
});
window.addEventListener('storage',event=>{if(event.key===consent||event.key===null)present();});
window.addEventListener('pageshow',event=>{if(event.persisted)present();});
present();
query.delete('install');
})();
