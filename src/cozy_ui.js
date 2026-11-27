// ===================== SMALL LAYOUT FIXES =====================
// Title screen on phones and tablets: logo at the top, the hero-and-dino scene left clear in the middle,
// and the buttons as a compact 3-across grid down on the grass. The keyboard help line is hidden (it doesn't apply to touch).
(()=>{const st=document.createElement('style');st.textContent=`
body.touch #title{justify-content:flex-start;padding:6px 8px 8px;box-sizing:border-box}
body.touch #titleArt{flex:1 1 auto;min-height:0}
body.touch #titleFoot{display:none}
body.touch #titleBtns{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 5px;width:min(100%,520px)}
body.touch #titleBtns button{font-size:11px;line-height:1.2;padding:7px 5px;min-height:0;white-space:normal;overflow:hidden;text-overflow:ellipsis}
body.touch #titleBtns button[style*="display: none"],body.touch #titleBtns button.hidden{display:none}
`;document.head.appendChild(st)})();

// ===================== MUSIC: quieter, and fades out =====================
// Music has its own level (default 5%, on top of the main Volume). Each time a new piece starts
// (title, an area, a battle) it plays for 90 seconds, then fades out over 20 seconds. "Keep music playing" turns the fade off.
if(SETS.mvol==null)SETS.mvol=5;
const CZ_MF={track:null,start:performance.now(),PLAY:90,FADE:20};
function czMusTarget(){if(!SETS.music)return 0;const base=SETS.mvol/100;if(SETS.mkeep)return base;const el=(performance.now()-CZ_MF.start)/1000;
 if(el<CZ_MF.PLAY)return base;if(el>CZ_MF.PLAY+CZ_MF.FADE)return 0;return base*(1-(el-CZ_MF.PLAY)/CZ_MF.FADE)}
musOut=ccPatch(musOut,[["MUS.gain.gain.value=SETS.music?1:0","MUS.gain.gain.value=czMusTarget()"]]);
setMusic=ccPatch(setMusic,[["MUS.gain.gain.setTargetAtTime(on?1:0,a.currentTime,.1)","CZ_MF.start=performance.now();MUS.gain.gain.setTargetAtTime(czMusTarget(),a.currentTime,.1)"]]);
setInterval(()=>{let want=null;try{want=desiredTrack()}catch(e){}if(want&&want!==CZ_MF.track){CZ_MF.track=want;if(!(typeof CZ_SP!=='undefined'&&CZ_SP.routed))CZ_MF.start=performance.now()}
 if(MUS.gain)MUS.gain.gain.setTargetAtTime(czMusTarget(),MUS.gain.context.currentTime,.25)},250);
function czSetMusVol(v){SETS.mvol=Math.max(0,Math.min(100,Math.round(+v)));saveSet();CZ_MF.start=performance.now();const p=$('#musPct');if(p)p.textContent=SETS.mvol+'%'}
function czSetMusKeep(on){SETS.mkeep=!!on;saveSet();CZ_MF.start=performance.now()}
renderMenu=(orig=>function(){orig.apply(this,arguments);if(menuTab!=='opt'||$('#czMusRow'))return;const v=$('#menuBody .volRow');if(!v)return;
 v.insertAdjacentHTML('afterend',`<label class="volRow" id="czMusRow">🎵 Music <input type="range" min="0" max="100" step="5" value="${SETS.mvol}" oninput="czSetMusVol(this.value)"> <span id="musPct">${SETS.mvol}%</span></label>`+
  `<label class="czMusKeep"><input type="checkbox" ${SETS.mkeep?'checked':''} onchange="czSetMusKeep(this.checked)"> Keep music playing <small>(otherwise each song fades out after about a minute and a half, with a short quiet break before the next one)</small></label>`)})(renderMenu);
(()=>{const st=document.createElement('style');st.textContent='.opt .czMusKeep{display:block;width:100%;font-size:12px;margin:0 0 8px}.opt .czMusKeep small{opacity:.75}';document.head.appendChild(st)})();

// ===================== RECORDED MUSIC =====================
// One continuous soundtrack: the two exploration songs alternate everywhere (title, towns, every area, wild battles,
// Daily Challenge), with no restarts when you change area. The battle song fades in as you walk toward a boss you
// haven't beaten (Head Coaches, the Commissioner, guarded gold chests, the GOAT), plays through the boss fight,
// and fades back to the exploration song as you walk away.
// Everything goes through the Music level (default 5%). Each song plays ~90 s, fades out over 20 s, and after a
// quiet break of ~2 minutes the next song fades in ("Keep music playing" turns the fade and break off).
// Each file is turned down ("trim") to sit at the old chiptune's loudness. If a file can't load, or the game is
// opened from a local file, the chiptune plays as before.
const CZ_SONGS={explore:[{src:'audio/explore_map_of_wonder.m4a',trim:.19},{src:'audio/explore_pathfinder_playtime.m4a',trim:.165}],
 boss:{src:'audio/battle_rise_of_the_horizon.m4a',trim:.27}};
const CZ_SP={ok:location.protocol!=='file:'&&typeof Audio!=='undefined',A:null,Bm:null,gA:null,gB:null,routed:false,unlocked:false,idx:-1,mix:0,want:0,saved:null,BREAK:120,
 NEAR:5,FAR:14};
function czSongFail(){CZ_SP.ok=false;for(const el of[CZ_SP.A,CZ_SP.Bm])try{el&&el.pause()}catch(e){}if(CZ_SP.saved){Object.assign(TRACKS,CZ_SP.saved);CZ_SP.saved=null}}
function czSongSetup(){if(!CZ_SP.ok||CZ_SP.A)return;const mk=()=>{const el=new Audio();el.preload='none';el.playsInline=true;el.setAttribute('playsinline','');el.addEventListener('error',()=>{if(el.src)czSongFail()});return el};
 CZ_SP.A=mk();CZ_SP.Bm=mk();CZ_SP.Bm.loop=true;CZ_SP.A.addEventListener('ended',()=>czSongNext())}
function czSongRoute(){if(CZ_SP.routed||!CZ_SP.ok||!CZ_SP.A||!MUS.gain)return false;
 try{const a=MUS.gain.context,mk=el=>{const g=a.createGain();g.gain.value=0;a.createMediaElementSource(el).connect(g);g.connect(MUS.gain);return g};CZ_SP.gA=mk(CZ_SP.A);CZ_SP.gB=mk(CZ_SP.Bm);CZ_SP.routed=true;
  // the recordings replace every chiptune track (kept so they can come back if a file fails)
  CZ_SP.saved={};for(const k of Object.keys(TRACKS)){CZ_SP.saved[k]=TRACKS[k];TRACKS[k]={bpm:TRACKS[k].bpm,lead:['.'],bass:['.'],drums:['.']}}}
 catch(e){czSongFail();return false}return true}
function czSongNext(){const L=CZ_SONGS.explore;CZ_SP.idx=CZ_SP.idx<0?Math.floor(Math.random()*L.length):(CZ_SP.idx+1)%L.length;const s=L[CZ_SP.idx],el=CZ_SP.A;
 el.preload='auto';el.src=s.src;CZ_SP.trimA=s.trim;CZ_MF.start=performance.now();if(SETS.music)el.play().catch(()=>{})}
// how strongly the battle song should play: 1 in a boss fight, rising as you near an unbeaten boss on the map
function czBossWant(){if(!S||typeof map==='undefined'||!map)return 0;
 if(B)return(B.opts&&(B.opts.legend||B.opts.secretBoss))||(B.en&&B.en.boss)?1:CZ_SP.want;
 if(state==='title')return 0;let d=1e9;const px=player.x,py=player.y;
 for(const b of bosses){if(S.bosses&&S.bosses[b.poi])continue;if(b.secret&&!S.sanctum)continue;d=Math.min(d,Math.hypot(b.x-px,b.y-py))}
 for(const it of items){if(!it.legend||S.taken[it.id])continue;d=Math.min(d,Math.hypot(it.x-px,it.y-py))}
 return Math.max(0,Math.min(1,(CZ_SP.FAR-d)/(CZ_SP.FAR-CZ_SP.NEAR)))}
['pointerdown','keydown','touchend'].forEach(ev=>addEventListener(ev,()=>{czSongSetup();if(!CZ_SP.A||CZ_SP.unlocked)return;CZ_SP.unlocked=true;
 for(const el of[CZ_SP.A,CZ_SP.Bm]){if(!el.src)el.src=el===CZ_SP.Bm?CZ_SONGS.boss.src:CZ_SONGS.explore[0].src;el.muted=true;el.play().then(()=>{el.pause();el.muted=false}).catch(()=>{el.muted=false})}},{capture:true,passive:true}));
setInterval(()=>{if(!CZ_SP.ok)return;czSongSetup();if(!CZ_SP.routed&&!czSongRoute())return;const A=CZ_SP.A,Bm=CZ_SP.Bm;
 if(!SETS.music){if(!A.paused)A.pause();if(!Bm.paused)Bm.pause();return}
 // battle song mix: eases over ~4 s; getting close to a boss also brings the music back from a quiet break
 const was=CZ_SP.want;CZ_SP.want=czBossWant();if(was<.05&&CZ_SP.want>=.05)CZ_MF.start=performance.now();
 CZ_SP.mix+=Math.max(-.0625,Math.min(.0625,CZ_SP.want-CZ_SP.mix));if(CZ_SP.mix<.002)CZ_SP.mix=0;
 const el=(performance.now()-CZ_MF.start)/1000,quiet=!SETS.mkeep&&el>CZ_MF.PLAY+CZ_MF.FADE;
 if(CZ_SP.idx<0){czSongNext();return}
 if(quiet){if(!A.paused)A.pause();if(!Bm.paused)Bm.pause();if(el>CZ_MF.PLAY+CZ_MF.FADE+CZ_SP.BREAK&&CZ_SP.want<.05)czSongNext();return}
 CZ_SP.gA.gain.setTargetAtTime((CZ_SP.trimA||.18)*(1-CZ_SP.mix),CZ_SP.gA.context.currentTime,.2);CZ_SP.gB.gain.setTargetAtTime(CZ_SONGS.boss.trim*CZ_SP.mix,CZ_SP.gB.context.currentTime,.2);
 if(CZ_SP.mix>=.999){if(!A.paused)A.pause()}else if(A.paused&&CZ_SP.unlocked)A.play().catch(()=>{});
 if(CZ_SP.mix>0){if(Bm.paused&&CZ_SP.unlocked){if(!Bm.src.endsWith(CZ_SONGS.boss.src)){Bm.preload='auto';Bm.src=CZ_SONGS.boss.src}if(CZ_SP.restartB){Bm.currentTime=0;CZ_SP.restartB=false}Bm.play().catch(()=>{})}}
 else if(!Bm.paused){Bm.pause();CZ_SP.restartB=true}},250);

// ===================== TITLE: extra buttons in one Options menu =====================
// Continue and New Game stay as big buttons. Everything else (Daily Challenge, Full screen, Play online,
// Save to cloud, and anything added later) moves into a single "⚙️ Options ▾" drop-up list.
(()=>{const tb=$('#titleBtns');if(!tb)return;
 const wrap=document.createElement('div');wrap.id='titleMore';
 wrap.innerHTML='<button id="btnTitleMore" type="button" aria-haspopup="true" aria-expanded="false">⚙️ Options ▾</button><div id="titleMoreList" role="menu"></div>';
 tb.appendChild(wrap);const btn=wrap.firstChild,list=wrap.lastChild;
 const set=o=>{wrap.classList.toggle('open',o);btn.setAttribute('aria-expanded',o)};
 btn.onclick=e=>{e.stopPropagation();set(!wrap.classList.contains('open'))};
 list.addEventListener('click',()=>setTimeout(()=>set(false),0));
 document.addEventListener('click',e=>{if(!wrap.contains(e.target))set(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')set(false)},true);
 const keep=b=>b.id==='btnCont'||/showNew/.test(b.getAttribute('onclick')||'');
 const tidy=()=>{for(const b of [...tb.children])if(b.tagName==='BUTTON'&&!keep(b)){b.setAttribute('role','menuitem');list.appendChild(b)}
  if(wrap!==tb.lastElementChild)tb.appendChild(wrap)};
 tidy();new MutationObserver(tidy).observe(tb,{childList:true});
 const st=document.createElement('style');st.textContent=`
#titleMore{position:relative;display:flex}#titleMore>#btnTitleMore{flex:1}
#titleMoreList{display:none;position:absolute;bottom:calc(100% + 6px);right:0;min-width:100%;width:max-content;max-width:min(92vw,320px);flex-direction:column;gap:4px;padding:6px;background:#2a1a12;border:2px solid #e8c88a;border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.45);z-index:20}
#titleMore.open #titleMoreList{display:flex}
#titleMoreList button{width:100%;margin:0;text-align:left;white-space:nowrap}
#titleMoreList button[style*="display: none"]{display:none}
body.touch #titleBtns #titleMoreList button{font-size:13px;padding:9px 10px}
body.touch #titleBtns{grid-template-columns:repeat(auto-fit,minmax(0,1fr))}`;document.head.appendChild(st)})();

// ===================== TOUCH PAD: out of the way, and a floating joystick =====================
// With the phone sideways, the A / B / ☰ buttons float over the screen and covered answer boxes in battles,
// the house tabs and shop prices. Those screens are all tap-to-use, so the pad hides while they're open.
setInterval(()=>{const sh=$('#shop'),hide=state==='battle'||state==='house'||(sh&&!sh.classList.contains('hidden'));
 document.body.classList.toggle('czNoPad',!!hide)},150);
// Floating joystick: put your thumb down anywhere on the left half of the map and the stick appears under it.
// A quick tap still does tap-to-move (the map ignores drags over 12px, and the stick ignores tiny wiggles).
(()=>{const cvs=document.getElementById('cv');if(!cvs)return;
 let pid=null,ox=0,oy=0,cur=null;const fs=document.createElement('div');fs.id='czFStick';fs.innerHTML='<div class="czFKnob"></div>';document.body.appendChild(fs);
 const st=()=>fs,kn=()=>fs.firstChild;
 const setCur=d=>{if(d===cur)return;if(cur)setDir(cur,0);cur=d;if(d)setDir(d,1)};
 const end=e=>{if(e.pointerId!==pid)return;pid=null;setCur(null);const s=st();if(s){s.classList.remove('czFloat');kn().style.transform='';document.body.classList.remove('czFloating')}};
 cvs.addEventListener('pointerdown',e=>{if(pid!==null||!document.body.classList.contains('touch')||state!=='world'||e.pointerType==='mouse')return;
  if(e.clientX>innerWidth*.5)return;const s=st();if(!s)return;pid=e.pointerId;ox=e.clientX;oy=e.clientY;
  try{cvs.setPointerCapture(pid)}catch(_){}
  s.classList.add('czFloat');document.body.classList.add('czFloating');s.style.left=ox+'px';s.style.top=oy+'px'});
 cvs.addEventListener('pointermove',e=>{if(e.pointerId!==pid)return;const s=st();if(state!=='world'){end(e);return}
  const R=s.offsetWidth*.36;let dx=e.clientX-ox,dy=e.clientY-oy;const m=Math.hypot(dx,dy);
  // drag past the edge and the stick follows your thumb
  if(m>R*1.6){const k=(m-R*1.6)/m;ox+=dx*k;oy+=dy*k;s.style.left=ox+'px';s.style.top=oy+'px';dx=e.clientX-ox;dy=e.clientY-oy}
  const mm=Math.hypot(dx,dy),c=Math.min(1,R/mm||0);kn().style.transform=`translate(${dx*c}px,${dy*c}px)`;
  if(mm<s.offsetWidth*.12)setCur(null);else setCur(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'))});
 ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>cvs.addEventListener(ev,end));
 const sty=document.createElement('style');sty.textContent=`
body.touch.czNoPad:not(.portrait) #touch{display:none}
#czFStick{display:none;position:fixed;width:132px;height:132px;margin:-66px 0 0 -66px;border-radius:50%;z-index:30;pointer-events:none;opacity:.8;background:radial-gradient(circle,rgba(59,47,92,.35) 0,rgba(59,47,92,.6) 70%);border:3px solid #0b0816;box-shadow:inset 0 0 0 6px rgba(255,255,255,.08)}
#czFStick.czFloat{display:block}
#czFStick .czFKnob{position:absolute;left:50%;top:50%;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#6a5a9a,#3b2f5c);border:3px solid #0b0816}
body.czFloating #stick{opacity:.25}`;document.head.appendChild(sty)})();
