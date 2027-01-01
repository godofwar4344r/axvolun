const $ = id => document.getElementById(id);
const paths = {
  note:'<path d="M9 18V5l12-2v13M9 8l12-2"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="18" cy="16" rx="3" ry="3"/>',
  shuffle:'<path d="M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 4-3 5-5m2-3c2-3 3-4 5-4h3m-4-4 4 4-4 4"/>',
  repeat:'<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>',
  prev:'<path fill="currentColor" stroke="none" d="M5 5h3v14H5zm15 0L8 12l12 7z"/>',
  next:'<path fill="currentColor" stroke="none" d="M16 5h3v14h-3zM4 5l12 7-12 7z"/>',
  play:'<path fill="currentColor" stroke="none" d="M7 3a1 1 0 0 1 1.5-.8l14 8.9a1 1 0 0 1 0 1.8l-14 8.9A1 1 0 0 1 7 21z"/>',
  pause:'<path fill="currentColor" stroke="none" d="M6 3h5v18H6zm9 0h5v18h-5z"/>',
  mute:'<path fill="currentColor" stroke="none" d="M3 9h4l5-5v16l-5-5H3z"/>',
  loud:'<path fill="currentColor" stroke="none" d="M2 9h4l5-5v16l-5-5H2z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  silent:'<path fill="currentColor" stroke="none" d="M2 9h4l5-5v16l-5-5H2z"/><path d="m16 9 6 6m0-6-6 6"/>',
  sleep:'<path fill="currentColor" stroke="none" d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z"/>',
  queue:'<path d="M3 5h15M3 10h15M3 15h9m6-1v7m-3-3 3 3 3-3"/>',
  video:'<rect x="2.5" y="5" width="14" height="14" rx="2.5"/><path d="m16.5 10 5-3v10l-5-3z"/>',
  mini:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><rect x="11" y="11" width="7.5" height="6.5" rx="1" fill="currentColor" stroke="none"/>',
  expand:'<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  heart:'<path fill="currentColor" stroke="none" d="M12 21 3.5 12.7a5.8 5.8 0 0 1 8.5-7.9 5.8 5.8 0 0 1 8.5 7.9z"/>',
  download:'<path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4 19h16"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'
};
function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>';
}
for (const name of ['shuffle','prev','next','play','mute']) $(name).innerHTML=icon(name);
$('repeatIcon').innerHTML=icon('repeat');
$('sleepGlyph').innerHTML=icon('sleep');
$('note').innerHTML=icon('note');
$('loud').innerHTML=icon('loud');
$('queueToggle').innerHTML=icon('queue');
$('videoToggle').innerHTML=icon('video');
$('miniToggle').innerHTML=icon('mini');
$('downloadDock').innerHTML=icon('download');
$('dlCurrentIcon').innerHTML=icon('download');
if($('screensaverToggle'))$('screensaverToggle').innerHTML=icon('clock');
if($('screensaverNav'))$('screensaverNav').innerHTML=icon('clock');
$('floatPrev').innerHTML=icon('prev');
$('floatPlay').innerHTML=icon('play');
$('floatNext').innerHTML=icon('next');
$('floatLike').innerHTML=icon('heart');
$('floatExpand').innerHTML=icon('expand');

const PREFS_KEY='aureon-prefs-v1',RESUME_KEY='aureon-resume-v1',RESUME_TTL_MS=600000;
const REMOTE_WEB_ORIGIN='https://axvolun.vercel.app';
function isNativeMobile(){
  return typeof window!=='undefined'&&!!(window.Capacitor?.isNativePlatform?.()||location.protocol==='capacitor:'||location.protocol==='file:');
}
function apiBaseUrl(){
  if(isNativeMobile())return REMOTE_WEB_ORIGIN;
  return '';
}
function downloadServerBase(){
  try{
    const custom=(localStorage.getItem('axvolun-server-url')||'').trim().replace(/\/+$/,'');
    if(custom)return custom;
  }catch{}
  return apiBaseUrl();
}
window.apiBaseUrl=apiBaseUrl;
window.downloadServerBase=downloadServerBase;
function readPrefs(){
  try{
    const p=JSON.parse(localStorage.getItem(PREFS_KEY)||'null')||{};
    return {
      volume:typeof p.volume==='number'&&p.volume>=0&&p.volume<=100?p.volume:65,
      shuffle:p.shuffle===true,
      repeat:p.repeat===1||p.repeat===2?p.repeat:0
    };
  }catch{return {volume:65,shuffle:false,repeat:0}}
}
const prefs=readPrefs();
function savePrefs(){
  try{localStorage.setItem(PREFS_KEY,JSON.stringify({volume:+$('volume').value,shuffle,repeat}))}catch{}
}
const audio=$('audio'),wave=$('wave');
const WAVE_COUNT=52;
const bars=Array.from({length:WAVE_COUNT},()=>{const el=document.createElement('i');wave.append(el);return el});
function seedWave(seedStr){
  let h=0;const s=String(seedStr||'aureon');
  for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;
  bars.forEach((b,i)=>{
    h=(Math.imul(h,0x41c64e6d)+12345)>>>0;
    const shape=Math.max(0.22,(0.55*Math.sin(Math.PI*(i+0.5)/WAVE_COUNT)+0.45)*(0.42+(h%1000)/1600));
    b.style.height=Math.round(shape*100)+'%';
  });
}
seedWave('aureon');

function cleanTitle(raw){
  const t=String(raw||'Song').trim();
  const base=(t.split(/\s[|｜]\s?/)[0]||t)
    .replace(/[([](?:[^)\]]*\b(?:official|video|lyric|lyrics|audio|4k|hd|full song|music video|visualizer|mv)\b[^)\]]*)[)\]]/gi,'')
    .replace(/\s{2,}/g,' ').trim();
  return base||t;
}
window.cleanTitle=cleanTitle;

const VERSION_MODS=['remix','cover','orchestral','slowed','slow','reverb','sped up','speed up','nightcore','8d','mashup','drill','stutter','metal','bootleg','flip','karaoke','instrumental','acoustic','live','lofi','lo-fi','tribute','parody','reaction','tutorial',"but it's",'but its','extended','edit','version','raw'];
function normMatchText(s){
  return String(s||'').toLowerCase().replace(/[()[\]{}•·—–\-:|,/&+.'’"`?!]/g,' ').replace(/\s+/g,' ').trim();
}
function matchWords(s){
  const stop=new Set(['the','a','an','of','to','in','on','at','for','by','with','from','feat','ft','official','audio','video','music','lyrics','lyric','hd','4k','song']);
  return normMatchText(s).split(' ').filter(w=>w.length>1&&!stop.has(w));
}
function hasMod(text,mod){
  const re=new RegExp('(?:^|\\s)'+mod.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:\\s|$)','i');
  return re.test(normMatchText(text));
}
function scoreTrackMatch(cand,target){
  const cTitle=cleanTitle(cand.title||'');
  const cArtist=String(cand.artist||cand.channel||'');
  const tTitle=cleanTitle(target.origTitle||target.title||'');
  const tArtist=String(target.origArtist||target.artist||'').split(/[·•]/)[0].trim();
  const tDur=Number(target.origSeconds||target.seconds||0);
  const cDur=Number(cand.seconds||0);
  let score=0;
  // Title overlap & exact bonus
  const tw=matchWords(tTitle),cw=new Set(matchWords(cTitle));
  if(tw.length){
    const hit=tw.filter(w=>cw.has(w)).length;
    score+=(hit/tw.length)*48;
    if(hit===0)score-=50;
  }
  const nt=normMatchText(tTitle),nc=normMatchText(cTitle);
  if(nt&&nc===nt)score+=38;
  else if(nt&&nc.startsWith(nt+' '))score+=22;
  else if(nt&&nc.includes(nt))score+=12;
  // Artist match (primary artist before comma)
  const primaryArtist=tArtist.split(/[,&]|feat\.?/i)[0].trim();
  const paNorm=normMatchText(primaryArtist);
  const cMeta=normMatchText(cArtist+' '+cTitle);
  if(paNorm&&paNorm!=='spotify'&&paNorm!=='youtube'&&paNorm!=='audio'){
    if(normMatchText(cArtist).includes(paNorm))score+=36;
    else if(cMeta.includes(paNorm))score+=18;
    else score-=24;
  }
  // Duration match kills remixes, loops, snippets, slowed edits
  if(tDur>0&&cDur>0){
    const diff=Math.abs(cDur-tDur);
    if(diff<=3)score+=36;
    else if(diff<=8)score+=22;
    else if(diff<=18)score+=8;
    else if(diff>60)score-=78;
    else if(diff>30)score-=38;
  }else if(cDur>600){
    score-=40;
  }
  // Strict anti-remix / anti-cover / anti-slowed guard (unless the target itself asks for it!)
  for(const mod of VERSION_MODS){
    const want=hasMod(tTitle,mod);
    const got=hasMod(cTitle,mod)||hasMod(cArtist,mod);
    if(!want&&got){
      score-=mod==='version'?18:mod==='raw'?15:68;
    }else if(want&&got){
      score+=22;
    }
  }
  // Slight bonus for official square YouTube Music album tracks
  if(cand.isSquare)score+=10;
  return score;
}
function sortTrackMatches(cands,target){
  return [...(cands||[])].map(c=>({c,s:scoreTrackMatch(c,target)})).sort((a,b)=>b.s-a.s);
}
function pickBestTrackMatch(cands,target){
  const ranked=sortTrackMatches(cands,target);
  return ranked.length?ranked[0].c:null;
}
window.scoreTrackMatch=scoreTrackMatch;
window.sortTrackMatches=sortTrackMatches;
window.pickBestTrackMatch=pickBestTrackMatch;

function shuffleArray(list){
  const a=[...list];
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
window.shuffleArray=shuffleArray;

let toastHandle=null;
function showToast(msg){
  const el=$('toast');if(!el||!msg)return;
  el.textContent=msg;el.hidden=false;el.style.animation='none';void el.offsetWidth;el.style.animation='';
  clearTimeout(toastHandle);toastHandle=setTimeout(()=>{el.hidden=true},1900);
}
window.showToast=showToast;

let queue=[],baseQueue=[],index=-1,shuffle=prefs.shuffle,repeat=prefs.repeat,yt=null,ytReady=false;
let mode='audio',playing=false,userPaused=false,timerHandle=null,timerState=null,previousVolume=prefs.volume||65,loadToken=0;
let tapTimer=null,pendingSeek=null,seekPreviewSec=null,focusSeconds=0,videoVisible=false,lastSearchResults=[];
let searchAbort=null,searchVersion=0;
let hasLocalStream=false,activeYtId=null,audioFallbackActive=false;
const STREAM_CACHE_KEY='axvolun-stream-ids-v1';
const blockedEmbedIds=new Set((()=>{try{const a=JSON.parse(sessionStorage.getItem(STREAM_CACHE_KEY)||'[]');return Array.isArray(a)?a:[]}catch{return []}})());
const triedAltMap=new Map();
function markEmbedBlocked(id){
  if(!id)return;
  blockedEmbedIds.add(id);
  try{sessionStorage.setItem(STREAM_CACHE_KEY,JSON.stringify([...blockedEmbedIds].slice(-80)))}catch{}
}
window.setLocalStreamReady=v=>{hasLocalStream=!!v};
const EMBED_BLOCK_CODES=new Set([101,150,153]);

$('volume').value=String(prefs.volume);
$('volume').style.setProperty('--v',prefs.volume+'%');
function trackIdKey(t){return t?([t.type,t.videoId||t.playlistId||t.fileId||t.source||t.url||t.title].join(':')):''}
function status(message){if($('status'))$('status').textContent=message}
function format(t){t=Number.isFinite(t)?Math.max(0,Math.floor(t)):0;return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}
window.formatDuration=format;

function syncRepeatUi(){
  const labels=['Repeat off','Repeat all','Repeat this song'];
  for(const id of ['repeat','mobRepeat']){
    const btn=$(id);if(!btn)continue;
    btn.classList.toggle('active',repeat>0);
    btn.setAttribute('aria-pressed',String(repeat>0));
    btn.setAttribute('aria-label',labels[repeat]);btn.title=labels[repeat];
  }
  if($('repeatOne'))$('repeatOne').hidden=repeat!==2;
  if($('mobRepeatOne'))$('mobRepeatOne').hidden=repeat!==2;
}
function syncShuffleUi(){
  for(const id of ['shuffle','mobShuffle']){
    const btn=$(id);if(!btn)continue;
    btn.classList.toggle('active',shuffle);btn.setAttribute('aria-pressed',String(shuffle));
    btn.title=shuffle?'Shuffle on':'Shuffle off';
  }
}
window.syncRepeatUi=syncRepeatUi;
window.syncShuffleUi=syncShuffleUi;
syncShuffleUi();syncRepeatUi();

function setPlaying(value){
  const changed=playing!==value;
  playing=value;
  const playHtml=icon(value?'pause':'play'),label=value?'Pause':'Play';
  for(const id of ['play','floatPlay']){
    const b=$(id);if(!b)continue;
    if(changed||!b.firstChild)b.innerHTML=playHtml;
    b.setAttribute('aria-label',label);
    if(id==='play'){b.title=label;b.classList.toggle('active',value)}
  }
  const sb=$('ssPlay');
  if(sb&&(changed||!sb.firstChild)){sb.innerHTML=playHtml;sb.setAttribute('aria-label',label)}
  const mb=$('mobPlay');
  if(mb&&(changed||!mb.firstChild)){mb.innerHTML=playHtml;mb.setAttribute('aria-label',label);mb.classList.toggle('active',value)}
  $('drawer').classList.toggle('is-paused',!value);
  $('miniPlayer').classList.toggle('is-paused',!value);
  $('dockEq').hidden=index<0;
  updateMediaSession();
}
setPlaying(false);

function ytMatchesCurrent(){
  if(!ytReady||!yt||mode!=='youtube')return true;
  const curId=activeYtId||queue[index]?.videoId;
  const loadedId=yt.getVideoData?.()?.video_id||'';
  return !curId||!loadedId||loadedId===curId;
}
function currentTime(){
  if(mode==='youtube'||mode==='youtube-playlist'){
    if(!ytReady||!yt?.getCurrentTime||!ytMatchesCurrent())return 0;
    return yt.getCurrentTime()||0;
  }
  return audio.currentTime||0;
}
function duration(){
  if(mode==='youtube'||mode==='youtube-playlist'){
    if(!ytReady||!yt?.getDuration||!ytMatchesCurrent())return queue[index]?.seconds||0;
    return yt.getDuration()||queue[index]?.seconds||0;
  }
  return audio.duration||0;
}
let lastYtTime=0,lastYtId='';
function updateProgress(){
  const d=duration()||0;
  const rawCur=currentTime()||0;
  const t=seekPreviewSec!==null?seekPreviewSec:rawCur;
  const p=d>0?Math.min(100,Math.max(0,t/d*100)):0;
  if(seekPreviewSec===null)$('seek').value=p;
  $('elapsed').textContent=format(t);
  $('remaining').textContent='-'+format(Math.max(0,d-t));
  if($('mobElapsed'))$('mobElapsed').textContent=format(t);
  if($('mobRemaining'))$('mobRemaining').textContent='-'+format(Math.max(0,d-t));
  if($('mobSeek')){
    if(seekPreviewSec===null)$('mobSeek').value=p;
    $('mobSeek').style.setProperty('--p',p+'%');
  }
  const dockEl=document.querySelector('.player-dock');
  if(dockEl)dockEl.style.setProperty('--mob-prog',p+'%');
  bars.forEach((b,i)=>b.classList.toggle('heard',i/WAVE_COUNT*100<p));
  $('floatProg').style.width=p+'%';
  // Always reconcile Play/Pause UI & subtitle from real player state (bulletproof even if postMessage event is dropped)
  if(playing&&window.syncNativePlayback)window.syncNativePlayback(false);
  if((mode==='youtube'||mode==='youtube-playlist')&&ytReady&&yt&&index>=0){
    const cur=queue[index];
    const curId=cur?.videoId||'';
    if(curId!==lastYtId){lastYtId=curId;lastYtTime=rawCur}
    const advancing=rawCur>lastYtTime+0.08&&ytMatchesCurrent();
    if(rawCur!==lastYtTime)lastYtTime=rawCur;
    const st=yt.getPlayerState?.();
    if((st===1||advancing)&&!userPaused){
      clearTimeout(tapTimer);setLoading(false);
      if(cur&&($('subtitle').textContent==='Loading…'||$('subtitle').textContent==='Direct audio…'||$('subtitle').textContent==='Finding playable source…'||$('subtitle').textContent==='Press play to start')){
        $('subtitle').textContent=cur.artist||'Audio';
      }
      if(!playing)setPlaying(true);
    }else if(st===2&&playing){
      setLoading(false);setPlaying(false);
    }else if(st===3&&!userPaused&&!playing){
      setLoading(true);
    }
  }
  if(videoVisible)positionInlineVideo();
  if(timerState&&timerState!=='song'){
    const rem=Math.max(0,(timerState.end-Date.now())/1000);
    const arc=$('timerRingArc');
    arc.setAttribute('stroke-dashoffset',String((59.7*(1-rem/timerState.total)).toFixed(2)));
    $('timerLabel').textContent=format(rem);$('timerLabel').hidden=false;
    if($('mobTimerBtn')){$('mobTimerBtn').textContent=format(rem);$('mobTimerBtn').classList.add('active-toggle')}
    if(rem<=0){pause();setFocusTimer('off');showToast('Time for a break')}
  }
}
setInterval(updateProgress,250);
setInterval(()=>{
  if(playing){
    focusSeconds++;
    $('focusBadge').hidden=false;
    $('focusTime').textContent='Focus '+format(focusSeconds);
  }
},1000);

function pause(){
  userPaused=true;
  clearTimeout(tapTimer);
  setLoading(false);
  if((mode==='youtube'||mode==='youtube-playlist')&&ytReady){try{yt.pauseVideo()}catch{}}
  else audio.pause();
  setPlaying(false);
}
async function start(){
  if(index<0){
    if(window.showMusicView)window.showMusicView('search');
    $('query').focus();status('Pick a song or search below.');return;
  }
  userPaused=false;
  try{
    if(mode==='youtube'||mode==='youtube-playlist'){
      if(!ytReady){await loadTrack(index);return}
      const cur=queue[index];
      const targetId=activeYtId||cur?.videoId;
      const loadedId=yt.getVideoData?.()?.video_id||'';
      if(mode==='youtube'&&targetId&&loadedId&&loadedId!==targetId){
        yt.loadVideoById(targetId);
      }else{
        yt.playVideo();
      }
    }else await audio.play();
  }catch{setPlaying(false);showToast('Tap play to start audio')}
}
function togglePlayPause(){
  if(index<0){start();return}
  if(mode==='youtube'||mode==='youtube-playlist'){
    const st=ytReady&&yt?.getPlayerState?yt.getPlayerState():-1;
    // Treat PLAYING (1) and BUFFERING (3) as active unless user explicitly paused
    if(!userPaused&&(playing||st===1||st===3))pause();
    else start();
    return;
  }
  if(playing||!audio.paused)pause();
  else start();
}
// Position #youtubeHost over #art via fixed coordinates instead of reparenting the iframe (prevents Chrome reload!)
function positionInlineVideo(){
  const host=$('youtubeHost'),art=$('art'),panel=$('nowPanel');
  if(!host||!art)return;
  const panelVisible=panel&&getComputedStyle(panel).display!=='none';
  const r=panelVisible?art.getBoundingClientRect():{width:0,height:0,left:0,top:0};
  if(!videoVisible||!panelVisible||r.width<20||r.height<20){
    host.classList.remove('yt-inline');
    host.style.cssText='';
    return;
  }
  host.classList.add('yt-inline');
  host.style.left=Math.round(r.left)+'px';
  host.style.top=Math.round(r.top)+'px';
  host.style.width=Math.round(r.width)+'px';
  host.style.height=Math.round(r.height)+'px';
}
function dockYoutubeHost(inline){
  const art=$('art');
  if(art)art.classList.toggle('video-on',inline);
  $('cover').hidden=inline||!queue[index]?.art;
  $('note').hidden=inline||!!queue[index]?.art;
  if(inline){positionInlineVideo();requestAnimationFrame(()=>positionInlineVideo())}
  else{const host=$('youtubeHost');if(host){host.classList.remove('yt-inline');host.style.cssText=''}}
  $('videoToggle').setAttribute('aria-pressed',String(inline));
  $('videoToggle').classList.toggle('active-toggle',inline);
}
window.positionInlineVideo=positionInlineVideo;
window.addEventListener('resize',()=>{if(videoVisible)positionInlineVideo()});
window.addEventListener('orientationchange',()=>setTimeout(()=>{if(videoVisible)positionInlineVideo()},200));
document.addEventListener('scroll',()=>{if(videoVisible)positionInlineVideo()},true);
$('videoToggle').onclick=()=>{
  if(mode!=='youtube'&&mode!=='youtube-playlist')return;
  videoVisible=!videoVisible;dockYoutubeHost(videoVisible);
  if(ytReady&&yt?.setPlaybackQuality){try{yt.setPlaybackQuality(videoVisible?'default':'small')}catch{}}
  if(!videoVisible){const t=queue[index];if(t)updateCover(t)}
};

function setLoading(flag){
  $('play').classList.toggle('is-loading',!!flag);
  if($('mobPlay'))$('mobPlay').classList.toggle('is-loading',!!flag);
}
function stopMedia(keepYoutube=false){
  clearTimeout(tapTimer);
  if(audio.getAttribute('src')){audio.pause();audio.removeAttribute('src');audio.load()}
  if(!keepYoutube&&yt&&ytReady){try{yt.stopVideo()}catch{}}
  if(!keepYoutube){dockYoutubeHost(false);videoVisible=false;$('videoToggle').hidden=true}
  $('stopMusicBtn').hidden=true;
  setLoading(false);
  setPlaying(false);
}
let ambientTimer=null;
function setAmbientArt(artUrl){
  const bg=artUrl?'url('+JSON.stringify(artUrl)+')':'';
  $('amb1').style.backgroundImage=bg;$('amb2').style.backgroundImage=bg;
  $('floatBg').style.backgroundImage=bg;
}
function applyAmbientColor(track){
  clearTimeout(ambientTimer);
  if(!track){document.documentElement.style.setProperty('--qm-acc','32,62,112');setAmbientArt('');return}
  setAmbientArt(track.art||'');
  const src=track.videoId?(apiBaseUrl()+'/api/music/thumb?id='+encodeURIComponent(track.videoId)):track.art;
  if(!src)return;
  // Defer ambient color sampling slightly so audio buffering gets 100% network priority
  ambientTimer=setTimeout(()=>{
    const img=new Image();
    img.fetchPriority='low';
    if(!src.startsWith('/')||src.startsWith('http'))img.crossOrigin='anonymous';
    img.onload=()=>{
      try{
        const c=document.createElement('canvas');c.width=c.height=24;
        const ctx=c.getContext('2d');if(!ctx)return;
        ctx.drawImage(img,0,0,24,24);
        const d=ctx.getImageData(0,0,24,24).data;
        let best=null,score=-1;
        for(let i=0;i<d.length;i+=4){
          const r=d[i],g=d[i+1],b=d[i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b),avg=(r+g+b)/3;
          const sat=(mx?(mx-mn)/mx:0)*(avg>50&&avg<215?1:0.3);
          if(sat>score){score=sat;best=[r,g,b]}
        }
        if(best&&score>0.2)document.documentElement.style.setProperty('--qm-acc',best.join(','));
      }catch{}
    };
    img.src=src;
  },260);
}
function updateCover(track){
  const nice=cleanTitle(track.title);
  $('title').textContent=nice;$('title').title=track.title||nice;
  $('subtitle').textContent=track.artist||'Audio';
  const showArt=!!track.art&&!(videoVisible&&(mode==='youtube'||mode==='youtube-playlist'));
  $('cover').hidden=!showArt;$('note').hidden=showArt||videoVisible;
  if(track.art){
    $('cover').src=track.art;
    $('cover').classList.toggle('yt-crop',(track.type==='youtube'||track.type==='youtube-playlist')&&!track.isSquare&&!String(track.art).includes('googleusercontent.com'));
  }
  seedWave(track.videoId||track.playlistId||track.fileId||track.title);
  applyAmbientColor(track);
}
let bgPlaybackEnabled=(()=>{try{return localStorage.getItem('axvolun-bg-playback')!=='0'}catch{return true}})();
let lastNativeSyncMs=0;
function syncNativePlayback(force=true){
  if(typeof window==='undefined'||!window.AxvolunAndroid?.updatePlayback)return;
  const now=Date.now();
  if(!force&&now-lastNativeSyncMs<1000)return;
  lastNativeSyncMs=now;
  const t=queue[index];
  if(!t){
    if(force){try{window.AxvolunAndroid.stopNotification()}catch{}}
    return;
  }
  const title=cleanTitle(t.title);
  const artist=t.artist||'axvolun';
  const artUrl=t.art&&/^https?:\/\//i.test(t.art)?t.art:'';
  const posMs=Math.round((currentTime()||0)*1000);
  const durMs=Math.round((duration()||0)*1000);
  try{window.AxvolunAndroid.updatePlayback(title,artist,artUrl,!!playing,posMs,durMs)}catch{}
}
function setBgPlaybackEnabled(on){
  bgPlaybackEnabled=!!on;
  try{localStorage.setItem('axvolun-bg-playback',bgPlaybackEnabled?'1':'0')}catch{}
  try{window.AxvolunAndroid?.setBackgroundEnabled?.(bgPlaybackEnabled)}catch{}
  if(bgPlaybackEnabled){
    try{window.AxvolunAndroid?.requestNotificationPermission?.()}catch{}
    syncNativePlayback(true);
  }
}
window.syncNativePlayback=syncNativePlayback;
window.setBgPlaybackEnabled=setBgPlaybackEnabled;
window.isBgPlaybackEnabled=()=>bgPlaybackEnabled;
window.axvolunNativeAction=(action,seekMs)=>{
  if(action==='play')start();
  else if(action==='pause')pause();
  else if(action==='playpause')togglePlayPause();
  else if(action==='next')move(1);
  else if(action==='prev')prevTrack();
  else if(action==='seek'&&Number.isFinite(seekMs))seekTo(seekMs/1000);
  else if(action==='stop'){
    ++loadToken;userPaused=true;stopMedia(false);
    try{window.AxvolunAndroid?.stopNotification?.()}catch{}
    setPlaying(false);
  }
  setTimeout(()=>syncNativePlayback(true),120);
};
if(typeof window!=='undefined'&&window.AxvolunAndroid?.setBackgroundEnabled){
  try{window.AxvolunAndroid.setBackgroundEnabled(bgPlaybackEnabled)}catch{}
}
function updateMediaSession(){
  syncNativePlayback(true);
  if(typeof navigator==='undefined'||!('mediaSession' in navigator))return;
  const ms=navigator.mediaSession,t=queue[index];
  try{
    if(t){
      const artwork=t.art?[{src:t.art,sizes:'480x360',type:'image/jpeg'}]:[];
      ms.metadata=new MediaMetadata({title:cleanTitle(t.title),artist:t.artist||'axvolun',album:'axvolun',artwork});
    }
    ms.playbackState=playing?'playing':index>=0?'paused':'none';
    ms.setActionHandler('play',()=>start());
    ms.setActionHandler('pause',()=>pause());
    ms.setActionHandler('nexttrack',()=>move(1));
    ms.setActionHandler('previoustrack',()=>prevTrack());
    ms.setActionHandler('seekto',d=>{if(Number.isFinite(d.seekTime))seekTo(d.seekTime)});
  }catch{}
}
function saveResume(){
  try{
    const t=queue[index];if(!t){sessionStorage.removeItem(RESUME_KEY);return}
    const cleanQueue=queue.slice(0,100).map(x=>({type:x.type,title:x.title,artist:x.artist,art:x.art,url:x.type==='local'?undefined:x.url,videoId:x.videoId,playlistId:x.playlistId,fileId:x.fileId,source:x.source,seconds:x.seconds,embedKind:x.embedKind,spotifyId:x.spotifyId}));
    sessionStorage.setItem(RESUME_KEY,JSON.stringify({queue:cleanQueue,index,at:currentTime()||0,saved:Date.now()}));
  }catch{}
}
function tryRestoreResume(){
  let data=null;
  try{data=JSON.parse(sessionStorage.getItem(RESUME_KEY)||'null');sessionStorage.removeItem(RESUME_KEY)}catch{return}
  if(!data||!Array.isArray(data.queue)||!data.queue.length||Date.now()-data.saved>RESUME_TTL_MS)return;
  queue=data.queue;baseQueue=[...queue];
  const idx=Math.max(0,Math.min(queue.length-1,Number(data.index)||0));
  pendingSeek=Number(data.at)||0;
  renderQueue();loadTrack(idx);
}
window.tryRestoreResume=tryRestoreResume;
window.addEventListener('pagehide',saveResume);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveResume()});

let pendingInitialYt=null,ytInitialLoadedId=null;
function destroyYoutubePlayer(){
  try{yt?.destroy?.()}catch{}
  yt=null;ytReady=false;window.youtubePromise=null;ytInitialLoadedId=null;
  if($('youtube'))$('youtube').replaceChildren();
}
function isValidYtId(id){return typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id)}
async function playDirectStream(track,token){
  if(!track?.videoId||token!==loadToken)return false;
  stopMedia(false);
  audioFallbackActive=true;
  mode='audio';
  activeYtId=null;
  $('stopMusicBtn').hidden=false;
  $('videoToggle').hidden=true;
  setLoading(true);
  $('subtitle').textContent='Direct audio…';
  showToast('Playing direct audio stream…');
  const streamUrl=downloadServerBase()+'/api/music/stream?id='+encodeURIComponent(track.videoId);
  audio.src=streamUrl;
  audio.volume=+$('volume').value/100;
  try{
    await audio.play();
    if(token!==loadToken)return true;
    setLoading(false);
    $('subtitle').textContent=track.artist||'Audio';
    setPlaying(true);
    return true;
  }catch{
    if(token!==loadToken)return true;
    return false;
  }
}
async function tryAltOrSkip(track,token){
  if(!track||token!==loadToken)return;
  const origId=track.videoId;
  if(!origId){setLoading(false);setPlaying(false);return}
  let tried=triedAltMap.get(origId);
  if(!tried){tried=new Set([origId]);triedAltMap.set(origId,tried)}
  if(tried.size<5){
    setLoading(true);
    $('subtitle').textContent='Finding playable source…';
    try{
      const artistHint=(track.origArtist||track.artist||'').split(/[·•]/)[0].trim();
      const q=(cleanTitle(track.origTitle||track.title)+' '+(artistHint==='Spotify'?'':artistHint)).trim();
      const res=await fetch(apiBaseUrl()+'/api/music/alt?'+new URLSearchParams({id:origId,q,exclude:[...tried].join(',')}));
      if(token!==loadToken)return;
      if(res.ok){
        const data=await res.json();
        const pool=(data.results||[]).filter(r=>isValidYtId(r.id)&&!tried.has(r.id));
        const ranked=sortTrackMatches(pool,track).filter(x=>x.s>=12);
        const next=ranked.length?ranked[0].c:null;
        if(next){
          tried.add(next.id);
          activeYtId=next.id;
          audioFallbackActive=false;
          mode='youtube';
          if(ytReady&&yt){
            try{yt.loadVideoById(next.id);return}catch{}
          }
          await ensureYoutube(next.id);
          if(token!==loadToken)return;
          yt.setVolume(+$('volume').value);
          yt.playVideo();
          return;
        }
      }
    }catch{}
  }
  if(token!==loadToken)return;
  setLoading(false);setPlaying(false);
  if(queue.length>1&&index<queue.length-1){showToast('Video blocked — skipping');move(1);return}
  status('The owner of this video blocks embedded playback. Pick another song.');showToast('Embedding blocked by owner');
}
async function loadTrack(i){
  if(i<0||i>=queue.length)return;
  const token=++loadToken;
  const track=queue[i];
  const nextIsYt=track.type==='youtube'||track.type==='youtube-playlist';
  const wasYt=mode==='youtube'||mode==='youtube-playlist';
  userPaused=false;
  activeYtId=null;
  audioFallbackActive=false;
  stopMedia(nextIsYt&&wasYt);
  index=i;
  mode=track.type==='youtube-playlist'?'youtube-playlist':track.type==='youtube'?'youtube':'audio';
  updateCover(track);
  $('stopMusicBtn').hidden=false;
  $('videoToggle').hidden=!nextIsYt;
  renderQueue();status('');updateMediaSession();
  if(nextIsYt){
    if(mode==='youtube'&&!isValidYtId(track.videoId)){
      setLoading(false);status('Invalid YouTube video ID.');showToast('Invalid track ID');return;
    }
    if(mode==='youtube'&&hasLocalStream&&blockedEmbedIds.has(track.videoId)){
      const ok=await playDirectStream(track,token);
      if(!ok&&token===loadToken)await tryAltOrSkip(track,token);
      return;
    }
    setLoading(true);
    $('subtitle').textContent='Loading…';
    if(!ytReady&&track.type==='youtube')pendingInitialYt=track.videoId;
    try{
      await ensureYoutube(track.type==='youtube'?track.videoId:undefined);
      if(token!==loadToken)return;
      yt.setVolume(+$('volume').value);
      if(mode==='youtube-playlist'){
        yt.loadPlaylist({list:track.playlistId,listType:'playlist',index:0});
        try{yt.setShuffle(shuffle);yt.setLoop(repeat===1)}catch{}
      }else if(ytInitialLoadedId===track.videoId){
        ytInitialLoadedId=null;pendingInitialYt=null;
        try{yt.playVideo()}catch{}
      }else{
        pendingInitialYt=null;
        try{
          // Use documented plain string ID — object form with suggestedQuality throws "Invalid video id" in current www-widgetapi.js
          yt.loadVideoById(track.videoId);
        }catch{
          // Self-heal if YouTube player instance entered a bad state
          destroyYoutubePlayer();
          await ensureYoutube(track.videoId);
          if(token!==loadToken)return;
          yt.setVolume(+$('volume').value);
          ytInitialLoadedId=null;
          try{yt.playVideo()}catch{}
        }
      }
      clearTimeout(tapTimer);
      tapTimer=setTimeout(()=>{
        try{
          const s=yt?.getPlayerState?.();
          if(!userPaused&&s!==1&&s!==3&&index===i){setLoading(false);$('subtitle').textContent='Press play to start';showToast('Tap play to start')}
        }catch{}
      },4500);
    }catch{
      if(token!==loadToken)return;
      setLoading(false);status('YouTube playback is unavailable. Try another link or local audio.');showToast('YouTube could not load');
    }
  }else{
    audio.src=track.url;audio.volume=+$('volume').value/100;
    if(pendingSeek&&pendingSeek>3){const s=pendingSeek;pendingSeek=null;audio.addEventListener('loadedmetadata',()=>{try{audio.currentTime=s}catch{}},{once:true})}
    await start();
  }
}
function ensureYoutube(initialVideoId){
  if(ytReady&&yt)return Promise.resolve();
  if(window.youtubePromise)return window.youtubePromise;
  window.youtubePromise=new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>{window.youtubePromise=null;reject(Error('timeout'))},15000);
    const buildPlayer=()=>{
      const holder=$('youtube');holder.innerHTML='<div id="ytPlayer"></div>';
      const candidate=initialVideoId||pendingInitialYt||null;
      const firstId=isValidYtId(candidate)?candidate:null;
      ytInitialLoadedId=firstId;
      const pVars={autoplay:firstId?1:0,playsinline:1,rel:0,modestbranding:1,controls:0,enablejsapi:1,iv_load_policy:3,fs:0};
      if(/^https?:\/\//.test(location.origin))pVars.origin=location.origin;
      const cfg={
        width:'100%',height:'100%',
        playerVars:pVars,
        events:{
          onReady:()=>{clearTimeout(timeout);ytReady=true;resolve()},
          onStateChange:e=>{
            if(mode!=='youtube'&&mode!=='youtube-playlist')return;
            const cur=queue[index];
            const vd=e.target.getVideoData?.();
            const expectedId=activeYtId||cur?.videoId;
            // Drop stale state events from a previously playing video during track switch
            if(mode==='youtube'&&expectedId&&vd?.video_id&&vd.video_id!==expectedId){
              return;
            }
            if(vd?.video_id&&vd.title&&cur&&(cur.type==='youtube-playlist'||cur.title==='YouTube song'||cur.title.startsWith('YouTube '))){
              cur.title=vd.title;cur.artist=vd.author||cur.artist||'YouTube';cur.videoId=vd.video_id;
              cur.art='https://i.ytimg.com/vi/'+vd.video_id+'/hqdefault.jpg';
              updateCover(cur);renderQueue();
            }
            if(e.data===3){
              if(!userPaused)setLoading(true);
            }else if(e.data===1){
              if(userPaused){try{e.target.pauseVideo()}catch{}setLoading(false);setPlaying(false);return}
              clearTimeout(tapTimer);setLoading(false);
              if(cur&&($('subtitle').textContent==='Loading…'||$('subtitle').textContent==='Finding playable source…'))$('subtitle').textContent=cur.artist||'Audio';
              if(pendingSeek&&pendingSeek>3){const s=pendingSeek;pendingSeek=null;try{e.target.seekTo(s,true)}catch{}}
              setPlaying(true);
            }else if(e.data===2){
              setLoading(false);setPlaying(false);
            }else if(e.data===0){
              setLoading(false);ended();
            }
          },
          onError:e=>{
            clearTimeout(tapTimer);
            const cur=queue[index];
            const tok=loadToken;
            if(EMBED_BLOCK_CODES.has(e.data)){
              if(mode==='youtube-playlist'){try{yt.nextVideo();showToast('Skipped blocked track');return}catch{}}
              if(mode==='youtube'&&cur?.videoId){
                if(!activeYtId)markEmbedBlocked(cur.videoId);
                const runFallback=async()=>{
                  if(!hasLocalStream&&(location.hostname==='127.0.0.1'||location.hostname==='localhost')&&window.checkCapabilities){
                    try{await window.checkCapabilities()}catch{}
                  }
                  if(tokenStale())return;
                  if(hasLocalStream&&!audioFallbackActive){
                    const ok=await playDirectStream(cur,tok);
                    if(!ok&&tok===loadToken)await tryAltOrSkip(cur,tok);
                    return;
                  }
                  await tryAltOrSkip(cur,tok);
                };
                const tokenStale=()=>tok!==loadToken;
                runFallback();
                return;
              }
            }
            setLoading(false);setPlaying(false);
            status('This video could not be played here. Try another link.');showToast('Track unavailable');
          }
        }
      };
      // Only attach videoId when valid — omitting avoids "Uncaught Error: Invalid video id" in www-widgetapi.js
      if(firstId)cfg.videoId=firstId;
      yt=new YT.Player('ytPlayer',cfg);
    };
    if(window.YT&&window.YT.Player){buildPlayer();return}
    const prevReady=window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady=()=>{
      if(typeof prevReady==='function')prevReady();
      buildPlayer();
    };
    const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;
    script.onerror=()=>{clearTimeout(timeout);window.youtubePromise=null;reject(Error('network'))};document.head.append(script);
  });return window.youtubePromise;
}
// Warm up YouTube IFrame API in the background right after page load (no invalid videoId)
if(typeof window!=='undefined'&&location.protocol.startsWith('http')&&window.top===window){
  const warm=()=>{try{ensureYoutube().catch(()=>{})}catch{}};
  if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:1500});
  else setTimeout(warm,700);
}
function setQueueAndPlay(tracks,startIndex=0,forceShuffle=null){
  if(!tracks.length)return;
  if(typeof forceShuffle==='boolean'){shuffle=forceShuffle;syncShuffleUi();savePrefs()}
  baseQueue=tracks.map(t=>({...t}));
  if(shuffle&&tracks.length>1){
    if(forceShuffle===true){queue=shuffleArray(baseQueue);loadTrack(0);return}
    const chosen=baseQueue[startIndex];
    const rest=shuffleArray(baseQueue.filter((_,i)=>i!==startIndex));
    queue=[chosen,...rest];loadTrack(0);return;
  }
  queue=baseQueue.map(t=>({...t}));loadTrack(Math.max(0,Math.min(queue.length-1,startIndex)));
}
window.setQueueAndPlay=setQueueAndPlay;

function move(direction){
  if(!queue.length)return;
  if(index<0){loadTrack(0);return}
  if(mode==='youtube-playlist'&&ytReady){direction>0?yt.nextVideo():yt.previousVideo();return}
  if(direction>0){
    if(index<queue.length-1)loadTrack(index+1);
    else if(repeat===1)loadTrack(0);
    else setPlaying(false);
  }else{
    if(index>0)loadTrack(index-1);
    else if(repeat===1)loadTrack(queue.length-1);
    else seekTo(0);
  }
}
function prevTrack(){if(currentTime()>3)seekTo(0);else move(-1)}
function ended(){
  setPlaying(false);
  if(timerState==='song'){setFocusTimer('off');showToast('Time for a break');return}
  if(repeat===2){
    if(mode==='youtube'||mode==='youtube-playlist'){yt.seekTo(0,true);yt.playVideo()}
    else{audio.currentTime=0;start()}
    return;
  }
  if(mode==='youtube-playlist')return;
  if(index<queue.length-1){loadTrack(index+1);return}
  if(repeat===1&&queue.length>0){loadTrack(0);return}
}
audio.addEventListener('play',()=>{
  if(mode==='audio'){
    setLoading(false);
    const cur=queue[index];
    if(cur&&($('subtitle').textContent==='Direct audio…'||$('subtitle').textContent==='Loading…'))$('subtitle').textContent=cur.artist||'Audio';
    setPlaying(true);
  }
});
audio.addEventListener('waiting',()=>{if(mode==='audio'&&!userPaused)setLoading(true)});
audio.addEventListener('playing',()=>{if(mode==='audio'){setLoading(false);setPlaying(true)}});
audio.addEventListener('pause',()=>{if(mode==='audio'){setLoading(false);setPlaying(false)}});
audio.addEventListener('ended',ended);
audio.addEventListener('error',()=>{
  if(audio.getAttribute('src')){
    if(audioFallbackActive&&queue[index]?.type==='youtube'){
      const cur=queue[index];
      audioFallbackActive=false;
      tryAltOrSkip(cur,loadToken);
      return;
    }
    setLoading(false);status('Audio could not be loaded. Try another track.');showToast('Audio load failed');
  }
});

$('play').onclick=togglePlayPause;
$('prev').onclick=prevTrack;
$('next').onclick=()=>move(1);
$('floatPlay').onclick=togglePlayPause;
$('floatPrev').onclick=prevTrack;
$('floatNext').onclick=()=>move(1);
$('stopMusicBtn').onclick=()=>{++loadToken;userPaused=true;stopMedia(false);index=-1;mode='audio';$('cover').hidden=true;$('note').hidden=false;$('title').textContent='Pick a song';$('subtitle').textContent='Choose music to begin';document.documentElement.style.setProperty('--qm-acc','32,62,112');setAmbientArt('');try{window.AxvolunAndroid?.stopNotification?.()}catch{}renderQueue();showToast('Playback stopped')};

function seekTo(t){
  if(!Number.isFinite(t))return;
  if((mode==='youtube'||mode==='youtube-playlist')&&ytReady)yt.seekTo(t,true);
  else if(Number.isFinite(audio.duration))audio.currentTime=t;
}
$('seek').oninput=()=>{seekPreviewSec=duration()*+$('seek').value/100;updateProgress()};
function commitSeek(){
  if(seekPreviewSec!==null){seekTo(seekPreviewSec);seekPreviewSec=null;updateProgress()}
}
$('seek').onchange=commitSeek;$('seek').onpointerup=commitSeek;$('seek').onkeyup=commitSeek;
$('seek').onblur=()=>{seekPreviewSec=null};
wave.onclick=e=>{const rect=wave.getBoundingClientRect();seekTo(duration()*Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width)))};

$('shuffle').onclick=()=>{
  shuffle=!shuffle;syncShuffleUi();savePrefs();
  if(mode==='youtube-playlist'&&ytReady){try{yt.setShuffle(shuffle)}catch{}}
  else if(queue.length>1&&index>=0){
    const cur=queue[index];
    if(shuffle){
      const upcoming=shuffleArray(queue.slice(index+1));
      queue=[...queue.slice(0,index+1),...upcoming];
    }else if(baseQueue.length){
      const curKey=trackIdKey(cur),bi=baseQueue.findIndex(t=>trackIdKey(t)===curKey);
      if(bi>=0){queue=[...queue.slice(0,index+1),...baseQueue.slice(bi+1).map(t=>({...t}))]}
    }
    renderQueue();
  }
  showToast(shuffle?'Shuffle on':'Shuffle off');
};
$('repeat').onclick=()=>{
  repeat=(repeat+1)%3;syncRepeatUi();savePrefs();
  if(mode==='youtube-playlist'&&ytReady){try{yt.setLoop(repeat===1)}catch{}}
  showToast(['Repeat off','Repeat all','Repeat this song'][repeat]);
};

function setVolume(){
  const v=+$('volume').value;
  $('volume').style.setProperty('--v',v+'%');
  audio.volume=v/100;if(ytReady)yt.setVolume(v);
  $('mute').innerHTML=icon(v?'mute':'silent');
  savePrefs();
}
$('volume').oninput=setVolume;
$('mute').onclick=()=>{if(+$('volume').value){previousVolume=+$('volume').value;$('volume').value=0}else $('volume').value=previousVolume||65;setVolume()};

function setFocusTimer(choice){
  clearTimeout(timerHandle);$('timerMenu').hidden=true;$('sleep').setAttribute('aria-expanded','false');
  const btn=$('sleep'),arc=$('timerRingArc'),lbl=$('timerLabel'),off=$('timerOffBtn'),mb=$('mobTimerBtn');
  if(choice==='off'||!choice){
    timerState=null;btn.classList.remove('timer-on');arc.setAttribute('stroke-dashoffset','59.7');lbl.hidden=true;off.hidden=true;
    if(mb){mb.textContent='Timer';mb.classList.remove('active-toggle')}
    return;
  }
  off.hidden=false;btn.classList.add('timer-on');
  if(choice==='song'){
    timerState='song';arc.setAttribute('stroke-dashoffset','0');lbl.textContent='End';lbl.hidden=false;
    if(mb){mb.textContent='End of song';mb.classList.add('active-toggle')}
    showToast('Stops after this song');return;
  }
  const mins=Number(choice);
  timerState={end:Date.now()+mins*60000,total:mins*60};
  lbl.textContent=format(mins*60);lbl.hidden=false;
  if(mb){mb.textContent=format(mins*60);mb.classList.add('active-toggle')}
  showToast(mins===25?'Pomodoro · 25 min':'Music stops in '+mins+' min');
}
function toggleTimerMenu(anchorEl){
  const menu=$('timerMenu');if(!menu)return;
  const next=menu.hidden;
  menu.hidden=!next;
  $('sleep').setAttribute('aria-expanded',String(next));
  if(next){
    if(matchMedia('(max-width:760px)').matches){
      menu.style.left='';menu.style.right='';menu.style.top='';menu.style.bottom='';
    }else if(anchorEl){
      const r=anchorEl.getBoundingClientRect();
      menu.style.left='auto';menu.style.top='auto';
      menu.style.right=Math.max(12,Math.round(window.innerWidth-r.right-12))+'px';
      menu.style.bottom=Math.max(12,Math.round(window.innerHeight-r.top+10))+'px';
    }
  }
}
window.toggleTimerMenu=toggleTimerMenu;
$('sleep').onclick=e=>{e.stopPropagation();toggleTimerMenu($('sleep'))};
document.querySelectorAll('#timerMenu [data-timer]').forEach(b=>b.onclick=()=>setFocusTimer(b.dataset.timer));
document.addEventListener('click',e=>{
  if(!$('timerMenu').hidden&&!e.target.closest('.timer-anchor')&&!e.target.closest('#timerMenu')&&!e.target.closest('#mobTimerBtn')){
    $('timerMenu').hidden=true;$('sleep').setAttribute('aria-expanded','false');
  }
});

$('close').onclick=()=>{if(window.toggleMiniMode)window.toggleMiniMode(true);else{$('drawer').hidden=true;$('open').hidden=false}};
$('open').onclick=()=>{$('drawer').hidden=false;$('open').hidden=true};

function renderQueue(){
  const list=$('queueList');list.replaceChildren();
  if(!queue.length){const p=document.createElement('p');p.className='empty';p.textContent='Your queue is empty.';list.append(p);return}
  queue.forEach((track,i)=>list.append(trackRow(track,()=>loadTrack(i),i===index?'Playing':'Play',()=>{
    const removed=queue[i];
    if(i===index){++loadToken;userPaused=true;stopMedia(false);index=-1;mode='audio';$('cover').hidden=true;$('note').hidden=false;$('title').textContent='Pick a song';$('subtitle').textContent='Choose music to begin'}
    queue.splice(i,1);
    const bi=baseQueue.findIndex(x=>trackIdKey(x)===trackIdKey(removed));
    if(bi>=0)baseQueue.splice(bi,1);
    if(i<index)index--;
    renderQueue();
  },'Remove',{isCurrent:i===index,dur:track.seconds})));
}
function trackRow(track,action,verb,extra,extraLabel,opts={}){
  const row=document.createElement('div');row.className='track'+(opts.isCurrent?' is-current':'');
  if(opts.rank){const rk=document.createElement('span');rk.className='track-rank';rk.textContent=String(opts.rank);row.append(rk)}
  if(track.art){
    const img=document.createElement('img');img.src=track.art;img.alt='';img.loading='lazy';
    if((track.type==='youtube'||track.type==='youtube-playlist')&&!track.isSquare&&!String(track.art).includes('googleusercontent.com'))img.className='yt-crop';
    row.append(img);
  }
  const name=document.createElement('button');name.type='button';name.className='name';name.textContent=cleanTitle(track.title);name.title=track.title||'';
  const small=document.createElement('small');small.textContent=track.artist||verb;name.append(small);name.onclick=action;row.append(name);
  if(opts.isCurrent){const eq=document.createElement('span');eq.className='eq-bars';eq.innerHTML='<i></i><i></i><i></i>';row.append(eq)}
  else if(opts.dur>0){const d=document.createElement('span');d.className='track-dur';d.textContent=format(opts.dur);row.append(d)}
  const canDl=!opts.hideDl&&(track.type==='youtube'||track.type==='local'||track.type==='audio')&&!track.source?.includes('spotify.com');
  if(canDl){
    const dl=document.createElement('button');dl.type='button';dl.className='row-action row-dl';
    dl.innerHTML=icon('download');dl.title='Download MP3 · 320 kbps';
    dl.setAttribute('aria-label','Download '+cleanTitle(track.title)+' as MP3');
    dl.onclick=e=>{e.stopPropagation();if(window.downloadTrackMp3)window.downloadTrackMp3(track,dl)};
    row.append(dl);
  }
  const button=document.createElement('button');button.type='button';button.className='row-action'+(extraLabel==='Remove'?' row-remove':'');
  button.textContent=extraLabel==='Remove'?'×':'+';button.title=extraLabel;button.setAttribute('aria-label',extraLabel+' '+cleanTitle(track.title));button.onclick=extra;row.append(button);
  if(typeof opts.onRemove==='function'){
    const rm=document.createElement('button');rm.type='button';rm.className='row-action row-remove';
    rm.textContent='×';rm.title=opts.removeLabel||'Remove';rm.setAttribute('aria-label',(opts.removeLabel||'Remove')+' '+cleanTitle(track.title));
    rm.onclick=e=>{e.stopPropagation();opts.onRemove()};
    row.append(rm);
  }
  return row;
}
$('queueToggle').onclick=()=>{renderQueue();if(window.showMusicView)window.showMusicView('queue');else{$('queuePanel').hidden=!$('queuePanel').hidden}};
$('clearQueue').onclick=()=>{++loadToken;stopMedia();queue=[];baseQueue=[];index=-1;mode='audio';$('cover').hidden=true;$('note').hidden=false;$('title').textContent='Pick a song';$('subtitle').textContent='Choose music to begin';document.documentElement.style.setProperty('--qm-acc','32,62,112');setAmbientArt('');renderQueue();showToast('Queue cleared')};
function queueNext(track){
  const copy={...track,_queued:true};
  if(index<0||!queue.length){
    queue.push(copy);baseQueue.push({...track});renderQueue();loadTrack(queue.length-1);return;
  }
  let pos=index+1;
  while(pos<queue.length&&queue[pos]._queued)pos++;
  queue.splice(pos,0,copy);
  baseQueue.push({...track});
  renderQueue();
  showToast('Up next: '+cleanTitle(track.title));
}
window.queueNext=queueNext;
function add(track,play){
  if(!play){queueNext(track);return}
  const copy={...track};
  if(index>=0&&index<queue.length){queue.splice(index+1,0,copy);baseQueue.push({...track});renderQueue();loadTrack(index+1)}
  else{queue.push(copy);baseQueue.push({...track});renderQueue();loadTrack(queue.length-1)}
}
function youtubeId(value){
  try{const u=new URL(/^https?:\/\//i.test(value)?value:'https://'+value);const host=u.hostname.replace(/^www\./,'');
    if(host==='youtu.be')return u.pathname.split('/')[1];
    if(host==='youtube.com'||host==='m.youtube.com'||host==='music.youtube.com'){
      return u.searchParams.get('v')||(/^\/(shorts|embed|live)\//.test(u.pathname)?u.pathname.split('/')[2]:null);
    }
  }catch{}return null;
}
function youtubeListId(value){
  try{const u=new URL(/^https?:\/\//i.test(value)?value:'https://'+value);const host=u.hostname.replace(/^www\./,'');
    if(['youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(host)){
      const list=u.searchParams.get('list');if(list&&/^[A-Za-z0-9_-]{10,64}$/.test(list))return list;
    }
  }catch{}return null;
}
window.youtubeListId=youtubeListId;

async function searchYoutube(term,key){
  const params=new URLSearchParams({part:'snippet',type:'video',videoCategoryId:'10',videoEmbeddable:'true',maxResults:'20',q:term,key});
  const response=await fetch('https://www.googleapis.com/youtube/v3/search?'+params);
  if(!response.ok)throw Error('YouTube search failed. Check your API key and quota');
  const data=await response.json();
  return (data.items||[]).filter(r=>r.id.videoId).map(r=>({type:'youtube',videoId:r.id.videoId,title:r.snippet.title.replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"'),artist:r.snippet.channelTitle,art:r.snippet.thumbnails.default.url,seconds:0,source:'https://www.youtube.com/watch?v='+r.id.videoId}));
}
async function searchLocal(term,signal){
  const response=await fetch(apiBaseUrl()+'/api/music/search?'+new URLSearchParams({q:term||''}),{signal});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(data.error||'Search unavailable.');
  return (data.results||[]).map(r=>({type:'youtube',videoId:r.id,title:r.title,artist:r.channel||'YouTube Music',art:r.art||('https://i.ytimg.com/vi/'+r.id+'/hqdefault.jpg'),isSquare:!!r.isSquare,seconds:r.seconds||0,source:'https://www.youtube.com/watch?v='+r.id}));
}
function renderSearchResults(tracks,isTop=false){
  lastSearchResults=tracks;
  $('searchHeading').textContent=isTop?'Top songs':'Results';
  $('results').replaceChildren();
  if(window.renderSearchActions)window.renderSearchActions(tracks);
  if(!tracks.length){
    status('No songs found. Try another search or paste a YouTube link.');
    $('goToLinkBtn').hidden=false;return;
  }
  status(isTop?'Popular right now — click any song to play.':tracks.length+' songs found — click to play.');
  tracks.forEach((t,i)=>$('results').append(trackRow(t,()=>setQueueAndPlay(tracks,i),'Play',()=>add(t,false),'Add to queue',{
    rank:isTop?i+1:0,
    dur:t.seconds,
    isCurrent:queue[index]?.videoId===t.videoId,
    removeLabel:'Remove from results',
    onRemove:()=>{const next=tracks.filter((_,idx)=>idx!==i);renderSearchResults(next,isTop);showToast('Removed from results')}
  })));
}
async function runSearch(q){
  const v=++searchVersion;
  if(searchAbort)searchAbort.abort();
  searchAbort=new AbortController();
  $('youtubeSearchLink').hidden=true;$('goToLinkBtn').hidden=true;
  const term=String(q||'').trim();
  const isTop=!term;
  $('searchHeading').textContent=isTop?'Top songs':'Results';
  status(isTop?'Loading top songs…':'Searching…');
  try{
    const key=$('apiKey').value.trim();
    const tracks=(key&&term)?await searchYoutube(term,key):await searchLocal(term,searchAbort.signal);
    if(v!==searchVersion)return;
    renderSearchResults(tracks,isTop);
  }catch(err){
    if(err.name==='AbortError'||v!==searchVersion)return;
    status(err.message);
    if(term){
      $('youtubeSearchLink').href='https://www.youtube.com/results?'+new URLSearchParams({search_query:term+' official audio'});
      $('youtubeSearchLink').hidden=false;
    }
    $('goToLinkBtn').hidden=false;
  }
}
window.runSearch=runSearch;

$('searchForm').onsubmit=async e=>{
  e.preventDefault();const q=$('query').value.trim();
  const list=youtubeListId(q);
  if(list){add({type:'youtube-playlist',playlistId:list,title:'YouTube playlist',artist:'YouTube · Playlist',art:'assets/cover-2.jpg',source:q},true);return}
  const id=youtubeId(q);
  if(id&&/^[\w-]{11}$/.test(id)){add({type:'youtube',videoId:id,title:'YouTube song',artist:'YouTube',art:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',source:'https://www.youtube.com/watch?v='+id},true);return}
  if(/^https?:\/\//i.test(q)){
    try{const url=new URL(q);if(!/\.(mp3|wav|ogg|m4a|aac|flac|opus)(?:$|\?)/i.test(url.pathname+url.search)){status('Paste a YouTube video/playlist, Spotify link, or direct audio file link.');return}
      add({type:'audio',url:q,title:decodeURIComponent(url.pathname.split('/').pop()),artist:'Audio link'},true);return;
    }catch{status('Invalid link.');return}
  }
  runSearch(q);
};
$('files').onchange=()=>{
  for(const file of $('files').files){add({type:'audio',url:URL.createObjectURL(file),title:file.name.replace(/\.[^.]+$/,''),artist:'Local audio'},index<0)}
  $('files').value='';
};
