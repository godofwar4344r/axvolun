const heartSvg='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21 3.5 12.7a5.8 5.8 0 0 1 8.5-7.9 5.8 5.8 0 0 1 8.5 7.9z"/></svg>';
$('featureSave').innerHTML=heartSvg;
$('likeCurrent').insertAdjacentHTML('afterbegin',heartSvg);
$('nowQueue').innerHTML=icon('queue');

const QUICK_CHIPS=['Arijit Singh','Karan Aujla','AP Dhillon','Diljit Dosanjh','Talwiinder','Honey Singh','Jubin Nautiyal','Punjabi','Lo-fi'];
const collections=[
  {name:'Blue Reverie',kind:'Ambient · Explore',query:'ambient instrumental music',art:0},
  {name:'Silver Hours',kind:'Focus · Explore',query:'focus instrumental music',art:1},
  {name:'Deep Signal',kind:'Electronic · Explore',query:'deep house music mix',art:2},
  {name:'Northern Lights',kind:'Chill · Explore',query:'chill atmospheric music',art:3},
  {name:'Azure Drift',kind:'Downtempo · Explore',query:'downtempo music mix',art:4},
  {name:'Velvet Waves',kind:'Soul · Explore',query:'smooth soul music mix',art:5},
  {name:'After Midnight',kind:'Late night · Explore',query:'late night jazz music',art:6},
  {name:'Glass Horizon',kind:'Instrumental · Explore',query:'cinematic instrumental music',art:7}
];
const viewIds={home:'homeView',discover:'discoverView',radio:'radioView',search:'searchPanel',link:'linkView',glide:'glideView',library:'libraryPanel',liked:'likedView',queue:'queuePanel'};
let activeView='home',topLoaded=false,debounceTimer=null,miniMode=false;

function readSaved(key,fallback){
  try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}
function writeSaved(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
let likedSongs=readSaved('aureon-likes',[]);
let recentSongs=readSaved('aureon-recent',[]);
let recentLinks=readSaved('aureon-links-v1',[]);
let savedFeature=readSaved('aureon-feature-saved',false);
let miniPos=readSaved('aureon-mini-pos-v1',null);
if(!Array.isArray(likedSongs))likedSongs=[];
if(!Array.isArray(recentSongs))recentSongs=[];
if(!Array.isArray(recentLinks))recentLinks=[];

function trackKey(t){return t?([t.type,t.videoId||t.playlistId||t.fileId||t.source||t.url||t.title].join(':')):''}

function makeHeadActions(tracks){
  const wrap=document.createDocumentFragment();
  if(!tracks.length)return wrap;
  const shuf=document.createElement('button');shuf.type='button';shuf.className='pill-btn';shuf.title='Shuffle all';shuf.setAttribute('aria-label','Shuffle all');shuf.innerHTML=icon('shuffle');
  shuf.onclick=()=>setQueueAndPlay(tracks,0,true);
  const play=document.createElement('button');play.type='button';play.className='pill-solid';play.title='Play all';play.setAttribute('aria-label','Play all');play.innerHTML=icon('play');
  play.onclick=()=>setQueueAndPlay(tracks,0,false);
  wrap.append(shuf,play);return wrap;
}
window.renderSearchActions=tracks=>{
  $('searchActions').replaceChildren(makeHeadActions(tracks));
};

function renderChips(){
  const root=$('quickChips');root.replaceChildren();
  const currentQ=$('query').value.trim().toLowerCase();
  QUICK_CHIPS.forEach(label=>{
    const b=document.createElement('button');b.type='button';b.className='chip'+(currentQ===label.toLowerCase()?' active':'');
    b.textContent=label;
    b.onclick=()=>{
      const next=currentQ===label.toLowerCase()?'':label;
      $('query').value=next;$('clearSearch').hidden=!next;
      renderChips();showMusicView('search');runSearch(next);
    };
    root.append(b);
  });
}

function showMusicView(view){
  if(!viewIds[view])return;
  activeView=view;
  for(const [name,id] of Object.entries(viewIds))$(id).hidden=name!==view;
  document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('selected',b.dataset.view===view));
  $('mainPanel').scrollTop=0;
  document.querySelector('.app-layout').classList.remove('show-now');
  renderSidebar();
  if(view==='search'){renderChips();if(!topLoaded&&!$('query').value.trim()){topLoaded=true;runSearch('')}}
  if(view==='link'){renderLinks();updateLinkValidity()}
  if(view==='liked')renderLiked();
  if(view==='queue')renderQueue();
  if(view==='glide'){if(window.startGlideGame)window.startGlideGame()}
  else{if(window.stopGlideGame)window.stopGlideGame()}
}
window.showMusicView=showMusicView;

function runCollection(query){
  showMusicView('search');$('query').value=query;$('clearSearch').hidden=!query;renderChips();runSearch(query);
}
function playSelection(tracks,i){setQueueAndPlay(tracks,i)}
function makeCollectionCard(c){
  const b=document.createElement('button');b.className='collection-card';b.type='button';
  const image=document.createElement('div');image.className='collection-image';
  const img=document.createElement('img');img.src='assets/cover-'+c.art+'.jpg';img.alt='';
  const play=document.createElement('span');play.className='card-play';play.innerHTML='<i class="inline-play"></i>';
  image.append(img,play);
  const name=document.createElement('strong');name.textContent=c.name;
  const sub=document.createElement('small');sub.textContent=c.kind;
  b.append(image,name,sub);b.onclick=()=>runCollection(c.query);return b;
}
function fillCollections(){
  $('collectionGrid').replaceChildren(...collections.slice(0,4).map(makeCollectionCard));
  $('discoverGrid').replaceChildren(...collections.map(makeCollectionCard));
  $('radioGrid').replaceChildren(...collections.slice(0,6).map(makeCollectionCard));
}
function sideItem(name,sub,art,action,selected=false){
  const b=document.createElement('button');b.type='button';b.className='side-item'+(selected?' selected':'');
  const img=document.createElement('img');img.src='assets/cover-'+art+'.jpg';img.alt='';
  const copy=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('span');
  title.textContent=name;detail.textContent=sub;copy.append(title,detail);b.append(img,copy);b.onclick=action;return b;
}
function renderSidebar(){
  const root=$('sideLibrary');root.replaceChildren();
  root.append(sideItem('Liked songs',likedSongs.length+' songs',1,()=>{renderLiked();showMusicView('liked')},activeView==='liked'));
  playlists.slice(0,12).forEach((p,i)=>root.append(sideItem(p.name,p.tracks.length+' songs',(i+2)%8,()=>{
    showMusicView('library');
    const card=$('playlists').children[i];if(card){card.open=true;card.scrollIntoView({block:'nearest'})}
  })));
  if(savedFeature)root.append(sideItem('Midnight Tides','Saved collection',0,()=>runCollection('midnight ambient music')));
  if(!playlists.length){
    collections.slice(0,4).forEach(c=>root.append(sideItem(c.name,'Suggested mix',c.art,()=>runCollection(c.query))));
  }
}
function renderLiked(){
  $('likedActions').replaceChildren(makeHeadActions(likedSongs));
  const root=$('likedList');root.replaceChildren();
  if(!likedSongs.length){const p=document.createElement('p');p.className='empty';p.textContent='Like a song while it is playing to save it here.';root.append(p);return}
  likedSongs.forEach((t,i)=>root.append(trackRow(t,()=>playSelection(likedSongs,i),'Play',()=>{
    likedSongs.splice(i,1);writeSaved('aureon-likes',likedSongs);renderLiked();renderSidebar();syncNow();
  },'Remove',{dur:t.seconds,isCurrent:trackKey(t)===trackKey(queue[index])})));
}
function renderLinks(){
  $('linksActions').replaceChildren(makeHeadActions(recentLinks));
  const root=$('recentLinksList');root.replaceChildren();
  if(!recentLinks.length){const p=document.createElement('p');p.className='empty';p.textContent='Links you play will appear here.';root.append(p);return}
  recentLinks.forEach((t,i)=>root.append(trackRow(t,()=>playSelection(recentLinks,i),'Play',()=>{
    recentLinks.splice(i,1);writeSaved('aureon-links-v1',recentLinks);renderLinks();
  },'Remove',{isCurrent:trackKey(t)===trackKey(queue[index])})));
}
function isValidDirectAudio(s){
  try{const u=new URL(s);return /^https?:$/.test(u.protocol)&&/\.(mp3|wav|ogg|m4a|aac|flac|opus)(?:$|\?)/i.test(u.pathname+u.search)}catch{return false}
}
function updateLinkValidity(){
  const val=$('quickLinkInput').value.trim();
  const ok=!!parseMusicLink(val)||isValidDirectAudio(val);
  $('quickLinkPlay').disabled=!ok;
}
$('quickLinkInput').oninput=()=>{$('linkStatus').textContent='';updateLinkValidity()};
$('pasteLinkBtn').onclick=async()=>{
  try{
    const txt=(await navigator.clipboard.readText()).trim();
    if(txt){$('quickLinkInput').value=txt;updateLinkValidity();showToast('Link pasted')}
  }catch{$('quickLinkInput').focus();$('linkStatus').textContent='Press Ctrl+V to paste your link.'}
};
$('quickLinkForm').onsubmit=async e=>{
  e.preventDefault();
  const raw=$('quickLinkInput').value.trim();
  if(!raw)return;
  $('linkStatus').textContent='Opening link…';
  try{
    let track=null;
    const parsed=parseMusicLink(raw);
    if(parsed&&parsed.service==='spotify'){
      track=await spotifyEmbedTrack(parsed);
    }else if(parsed&&parsed.service==='youtube'&&parsed.kind==='playlist'){
      track={type:'youtube-playlist',playlistId:parsed.id,title:'YouTube playlist',artist:'YouTube · Playlist',art:'assets/cover-2.jpg',source:'https://www.youtube.com/playlist?list='+parsed.id};
    }else if(parsed&&parsed.service==='youtube'&&parsed.kind==='track'){
      track={type:'youtube',videoId:parsed.id,title:'YouTube song',artist:'YouTube',art:'https://i.ytimg.com/vi/'+parsed.id+'/hqdefault.jpg',source:'https://www.youtube.com/watch?v='+parsed.id};
    }else if(isValidDirectAudio(raw)){
      const u=new URL(raw);
      track={type:'audio',url:raw,title:decodeURIComponent(u.pathname.split('/').pop()),artist:'Audio link',source:raw};
    }else throw Error('That is not a supported YouTube, Spotify, or audio link.');
    recentLinks=[savedTrack(track),...recentLinks.filter(x=>trackKey(x)!==trackKey(track))].slice(0,12);
    writeSaved('aureon-links-v1',recentLinks);renderLinks();
    $('linkStatus').textContent='';add(track,true);showToast('Now loading link');
  }catch(err){$('linkStatus').textContent=err.message||'Could not open link.'}
};

function burstHeart(){
  const b=$('likeBurst');b.replaceChildren();
  for(let i=0;i<8;i++){const sp=document.createElement('i');sp.style.setProperty('--r',(i*45)+'deg');b.append(sp)}
}
function toggleLikeCurrent(){
  const t=queue[index];if(!t)return;
  const key=trackKey(t),i=likedSongs.findIndex(x=>trackKey(x)===key);
  if(i>=0){likedSongs.splice(i,1);showToast('Removed from Liked')}
  else{likedSongs.unshift(savedTrack(t));likedSongs=likedSongs.slice(0,300);burstHeart();showToast('Added to Liked')}
  writeSaved('aureon-likes',likedSongs);renderSidebar();renderLiked();syncNow();
}
$('likeCurrent').onclick=toggleLikeCurrent;
$('floatLike').onclick=toggleLikeCurrent;

function syncNow(){
  const track=queue[index];
  $('drawer').classList.toggle('has-track',!!track);
  const nice=track?cleanTitle(track.title):'Nothing playing';
  const sub=track?(track.artist||'Audio'):'axvolun';
  $('miniTitle').textContent=nice;$('miniSubtitle').textContent=sub;
  $('floatTitle').textContent=nice;$('floatArtist').textContent=sub;
  const bg=track&&track.art?'url('+JSON.stringify(track.art)+')':'';
  $('miniArt').style.backgroundImage=bg;$('floatArt').style.backgroundImage=bg;
  const isLiked=!!track&&likedSongs.some(t=>trackKey(t)===trackKey(track));
  $('likeCurrent').classList.toggle('liked',isLiked);$('likeCurrent').setAttribute('aria-pressed',String(isLiked));
  $('likeCurrent').title=isLiked?'Unlike song':'Like song';
  $('floatLike').classList.toggle('liked',isLiked);$('floatLike').setAttribute('aria-pressed',String(isLiked));
  const dlOk=!!(window.canDownloadTrack&&window.canDownloadTrack(track));
  const dlReason=!track?'Play a song to download MP3':dlOk?'Download MP3 · 320 kbps':'Spotify streams and playlists cannot be exported as MP3';
  for(const id of ['downloadCurrent','downloadDock']){
    const btn=$(id);if(!btn)continue;
    if(btn.getAttribute('aria-busy')!=='true')btn.disabled=!dlOk;
    btn.title=dlReason;
  }
  const nextTrack=queue[index+1];
  if(nextTrack&&nextTrack.art&&mode!=='spotify-embed'){
    $('artBack').hidden=false;$('coverBack').src=nextTrack.art;
  }else $('artBack').hidden=true;
  const next=$('upNext');next.replaceChildren();
  const upcoming=queue.map((t,i)=>({t,i})).filter(x=>x.i>index).slice(0,3);
  if(!upcoming.length){const p=document.createElement('p');p.className='empty';p.textContent=queue.length>1&&repeat===1?'Loops back to start.':'Your queue is empty.';next.append(p)}
  else upcoming.forEach(({t,i})=>{
    const row=trackRow(t,()=>loadTrack(i),'Play',()=>{queue.splice(i,1);const bi=baseQueue.findIndex(x=>trackKey(x)===trackKey(t));if(bi>=0)baseQueue.splice(bi,1);if(i<index)index--;renderQueue();showToast('Removed from queue')},'Remove',{dur:t.seconds,hideDl:true});
    next.append(row);
  });
}

const originalUiRenderLibrary=renderLibrary;
renderLibrary=function(){originalUiRenderLibrary();renderSidebar()};
const originalUiRenderQueue=renderQueue;
renderQueue=function(){originalUiRenderQueue();syncNow()};
const originalUiLoadTrack=loadTrack;
loadTrack=async function(i){
  const selected=queue[i];await originalUiLoadTrack(i);
  if(selected&&queue[index]===selected){
    recentSongs=[savedTrack(selected),...recentSongs.filter(t=>trackKey(t)!==trackKey(selected))].slice(0,30);
    writeSaved('aureon-recent',recentSongs);renderRecent();
  }
  syncNow();
};
function renderRecent(){
  const actions=makeHeadActions(recentSongs);
  if(recentSongs.length){
    const clr=document.createElement('button');clr.type='button';clr.className='text-button clear-recent-btn';clr.textContent='Clear';
    clr.title='Clear recently played';
    clr.onclick=()=>{recentSongs=[];writeSaved('aureon-recent',recentSongs);renderRecent();showToast('Cleared recently played')};
    actions.append(clr);
  }
  $('recentActions').replaceChildren(actions);
  const root=$('recentList');root.replaceChildren();
  if(!recentSongs.length){const p=document.createElement('p');p.className='empty';p.textContent='Your listening history will appear here.';root.append(p);return}
  recentSongs.slice(0,6).forEach((t,i)=>root.append(trackRow(t,()=>playSelection(recentSongs,i),'Play',()=>{
    queueNext(t);
  },'Add to queue',{
    dur:t.seconds,
    isCurrent:trackKey(t)===trackKey(queue[index]),
    removeLabel:'Remove from recently played',
    onRemove:()=>{
      recentSongs.splice(i,1);writeSaved('aureon-recent',recentSongs);renderRecent();
      showToast('Removed '+cleanTitle(t.title));
    }
  })));
}

/* Swipeable Cover Card Stack (±70px Next / Prev) */
let swipeStart=null,swipeDx=0;
const artStack=$('artStack'),artFront=$('art');
artStack.addEventListener('pointerdown',e=>{
  if(index<0||(e.pointerType!=='touch'&&e.button!==0)||videoVisible)return;
  swipeStart=e.clientX;swipeDx=0;artFront.classList.add('is-dragging');
  try{artStack.setPointerCapture(e.pointerId)}catch{}
});
artStack.addEventListener('pointermove',e=>{
  if(swipeStart===null)return;
  swipeDx=e.clientX-swipeStart;
  artFront.style.transform='translateX('+swipeDx+'px) rotate('+(swipeDx/22)+'deg)';
});
function endSwipe(){
  if(swipeStart===null)return;
  const dx=swipeDx;swipeStart=null;swipeDx=0;
  artFront.classList.remove('is-dragging');artFront.style.transform='';
  if(dx<-70)move(1);else if(dx>70)prevTrack();
}
artStack.addEventListener('pointerup',endSwipe);
artStack.addEventListener('pointercancel',endSwipe);

/* Floating Draggable Mini-Player */
const miniEl=$('miniPlayer');
function clampMiniPos(x,y){
  const w=miniEl.offsetWidth||270,h=miniEl.offsetHeight||140;
  return {x:Math.round(Math.min(Math.max(8,x),window.innerWidth-w-8)),y:Math.round(Math.min(Math.max(8,y),window.innerHeight-h-8))};
}
function applyMiniPos(){
  if(miniPos&&typeof miniPos.x==='number'&&typeof miniPos.y==='number'){
    const p=clampMiniPos(miniPos.x,miniPos.y);
    miniEl.style.left=p.x+'px';miniEl.style.top=p.y+'px';miniEl.style.right='auto';miniEl.style.bottom='auto';
  }else{miniEl.style.left='';miniEl.style.top='';miniEl.style.right='';miniEl.style.bottom=''}
}
function toggleMiniMode(on){
  miniMode=typeof on==='boolean'?on:!miniMode;
  miniEl.hidden=!miniMode;
  if(miniMode)applyMiniPos();
}
window.toggleMiniMode=toggleMiniMode;
$('miniToggle').onclick=()=>toggleMiniMode();
$('floatExpand').onclick=()=>{toggleMiniMode(false);$('drawer').hidden=false;$('open').hidden=true};
miniEl.ondblclick=()=>{miniPos=null;writeSaved('aureon-mini-pos-v1',null);applyMiniPos();showToast('Mini-player position reset')};
let dragState=null;
miniEl.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest('button'))return;
  const r=miniEl.getBoundingClientRect();
  dragState={dx:e.clientX-r.left,dy:e.clientY-r.top};
  try{miniEl.setPointerCapture(e.pointerId)}catch{}
});
miniEl.addEventListener('pointermove',e=>{
  if(!dragState)return;
  miniPos=clampMiniPos(e.clientX-dragState.dx,e.clientY-dragState.dy);applyMiniPos();
});
miniEl.addEventListener('pointerup',()=>{if(dragState){dragState=null;if(miniPos)writeSaved('aureon-mini-pos-v1',miniPos)}});
window.addEventListener('resize',()=>{if(miniMode&&miniPos)applyMiniPos()});

/* Live YouTube/Spotify-style search autocomplete + debounced search */
let suggestTimer=null,suggestAbort=null,suggestIdx=-1,suggestItems=[];
const suggestBox=$('searchSuggest');
const searchMagSvg='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
function hideSuggest(){
  if(!suggestBox)return;
  suggestBox.hidden=true;suggestIdx=-1;suggestItems=[];
  $('query').setAttribute('aria-expanded','false');
}
function renderSuggest(list){
  if(!suggestBox)return;
  suggestItems=list;suggestIdx=-1;
  if(!list.length){hideSuggest();return}
  suggestBox.replaceChildren();
  list.forEach((text,i)=>{
    const b=document.createElement('button');b.type='button';b.role='option';
    b.innerHTML=searchMagSvg;
    const sp=document.createElement('span');sp.textContent=text;b.append(sp);
    b.onmousedown=e=>{e.preventDefault()};
    b.onclick=()=>{
      $('query').value=text;$('clearSearch').hidden=false;hideSuggest();
      showMusicView('search');renderChips();runSearch(text);
    };
    suggestBox.append(b);
  });
  suggestBox.hidden=false;$('query').setAttribute('aria-expanded','true');
}
async function fetchSuggest(q){
  if(suggestAbort)suggestAbort.abort();
  suggestAbort=new AbortController();
  try{
    const base=(window.apiBaseUrl?window.apiBaseUrl():'');
    const r=await fetch(base+'/api/music/suggest?'+new URLSearchParams({q}),{signal:suggestAbort.signal});
    if(!r.ok)return;
    const d=await r.json();
    if($('query').value.trim()===q&&document.activeElement===$('query'))renderSuggest(d.suggestions||[]);
  }catch{}
}
$('query').addEventListener('input',()=>{
  const v=$('query').value.trim();
  $('clearSearch').hidden=!v;
  if(activeView==='search')renderChips();
  clearTimeout(debounceTimer);clearTimeout(suggestTimer);
  if(!v||/^https?:\/\//i.test(v)||/^spotify:/i.test(v)){hideSuggest();return}
  suggestTimer=setTimeout(()=>fetchSuggest(v),160);
  debounceTimer=setTimeout(()=>{showMusicView('search');runSearch(v)},360);
});
$('query').addEventListener('keydown',e=>{
  if(!suggestBox||suggestBox.hidden||!suggestItems.length)return;
  const btns=Array.from(suggestBox.querySelectorAll('button'));
  if(e.key==='ArrowDown'){e.preventDefault();suggestIdx=(suggestIdx+1)%btns.length;btns.forEach((b,i)=>b.classList.toggle('active',i===suggestIdx));$('query').value=suggestItems[suggestIdx]}
  else if(e.key==='ArrowUp'){e.preventDefault();suggestIdx=(suggestIdx-1+btns.length)%btns.length;btns.forEach((b,i)=>b.classList.toggle('active',i===suggestIdx));$('query').value=suggestItems[suggestIdx]}
  else if(e.key==='Escape'){hideSuggest()}
});
$('query').addEventListener('blur',()=>setTimeout(hideSuggest,140));
$('searchForm').addEventListener('submit',()=>hideSuggest(),true);
$('clearSearch').onclick=()=>{$('query').value='';$('clearSearch').hidden=true;hideSuggest();renderChips();if(activeView==='search')runSearch('')};
$('goToLinkBtn').onclick=()=>showMusicView('link');

document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>showMusicView(b.dataset.view)));
$('brandHome').onclick=()=>showMusicView('home');
$('viewAll').onclick=()=>showMusicView('discover');
$('playlistTab').onclick=()=>showMusicView('library');
$('newPlaylist').onclick=()=>{showMusicView('library');$('playlistName').focus()};
$('featurePlay').onclick=()=>runCollection('midnight ambient music');
function updateFeatureSave(){
  $('featureSave').setAttribute('aria-pressed',String(savedFeature));
  $('featureSave').title=savedFeature?'Remove saved mix':'Save mix';
}
$('featureSave').onclick=()=>{savedFeature=!savedFeature;writeSaved('aureon-feature-saved',savedFeature);updateFeatureSave();renderSidebar();showToast(savedFeature?'Saved Midnight Tides':'Removed saved mix')};
$('searchForm').addEventListener('submit',()=>{const v=$('query').value.trim();if(!parseMusicLink(v)||parseMusicLink(v).service!=='spotify')showMusicView('search')},true);
$('nowQueue').onclick=()=>{renderQueue();showMusicView('queue')};
$('showNow').onclick=()=>{
  if(matchMedia('(max-width:850px)').matches){
    const layout=document.querySelector('.app-layout');
    const opening=layout.classList.toggle('show-now');
    if(opening){const ni=document.querySelector('.now-inner');if(ni)ni.scrollTop=0}
    if(window.positionInlineVideo)requestAnimationFrame(()=>window.positionInlineVideo());
  }else $('art').scrollIntoView({block:'nearest'});
};
$('closeNow').onclick=()=>{document.querySelector('.app-layout').classList.remove('show-now');if(window.positionInlineVideo)window.positionInlineVideo()};

/* Mobile Android-style icons, bottom nav & full-screen Now Playing sheet controls */
const mobIcons={
  home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>',
  library:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 5v14M9 5v14M14 6l6 13"/></svg>',
  glide:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 18 6-9 4 5 3-4 5 8z"/></svg>',
  link:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L11.8 5.5M14 11a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/></svg>'
};
if($('mnHome'))$('mnHome').innerHTML=mobIcons.home;
if($('mnSearch'))$('mnSearch').innerHTML=mobIcons.search;
if($('mnLibrary'))$('mnLibrary').innerHTML=mobIcons.library;
if($('mnGlide'))$('mnGlide').innerHTML=mobIcons.glide;
if($('mnClock'))$('mnClock').innerHTML=icon('clock');
if($('mobClockBtn'))$('mobClockBtn').innerHTML=icon('clock');
if($('mobQueueBtn'))$('mobQueueBtn').innerHTML=icon('queue');
if($('mobLinkBtn'))$('mobLinkBtn').innerHTML=mobIcons.link;
if($('mobShuffle'))$('mobShuffle').innerHTML=icon('shuffle');
if($('mobPrev'))$('mobPrev').innerHTML=icon('prev');
if($('mobPlay'))$('mobPlay').innerHTML=icon('play');
if($('mobNext'))$('mobNext').innerHTML=icon('next');
if($('mobRepeatIcon'))$('mobRepeatIcon').innerHTML=icon('repeat');
if(window.syncShuffleUi)window.syncShuffleUi();
if(window.syncRepeatUi)window.syncRepeatUi();
if($('mobClockBtn'))$('mobClockBtn').onclick=()=>window.openAxvolunScreensaver?.(false);
if($('mnClockBtn'))$('mnClockBtn').onclick=()=>window.openAxvolunScreensaver?.(false);
if($('mobOpenClock'))$('mobOpenClock').onclick=()=>{document.querySelector('.app-layout').classList.remove('show-now');window.openAxvolunScreensaver?.(false)};
if($('mobQueueBtn'))$('mobQueueBtn').onclick=()=>{renderQueue();showMusicView('queue')};
if($('mobOpenQueue'))$('mobOpenQueue').onclick=()=>{document.querySelector('.app-layout').classList.remove('show-now');renderQueue();showMusicView('queue')};
if($('mobLinkBtn'))$('mobLinkBtn').onclick=()=>showMusicView('link');
if($('mobTimerBtn'))$('mobTimerBtn').onclick=e=>{e.stopPropagation();if(window.toggleTimerMenu)window.toggleTimerMenu($('mobTimerBtn'))};
if($('mobPlay'))$('mobPlay').onclick=togglePlayPause;
if($('mobPrev'))$('mobPrev').onclick=prevTrack;
if($('mobNext'))$('mobNext').onclick=()=>move(1);
if($('mobShuffle'))$('mobShuffle').onclick=()=>$('shuffle').click();
if($('mobRepeat'))$('mobRepeat').onclick=()=>$('repeat').click();
if($('mobSeek')){
  $('mobSeek').oninput=()=>{seekPreviewSec=duration()*+$('mobSeek').value/100;updateProgress()};
  const cSeek=()=>{if(seekPreviewSec!==null){seekTo(seekPreviewSec);seekPreviewSec=null;updateProgress()}};
  $('mobSeek').onchange=cSeek;$('mobSeek').onpointerup=cSeek;$('mobSeek').onkeyup=cSeek;
  $('mobSeek').onblur=()=>{seekPreviewSec=null};
}
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('query').focus();$('query').select();return}
  if(e.key==='Escape'){$('timerMenu').hidden=true;$('sleep').setAttribute('aria-expanded','false');document.querySelector('.app-layout').classList.remove('show-now');return}
  const tag=e.target?.tagName;
  if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||tag==='BUTTON')return;
  if(window.isGlideRunning&&window.isGlideRunning())return;
  if(e.code==='Space'&&index>=0){e.preventDefault();playing?pause():start()}
});

/* Remote / Local Update Alert Checker */
const APP_VERSION='1.0.4';
const UPDATE_URL_KEY='axvolun-update-url';
const DISMISS_VER_KEY='axvolun-dismissed-version';
const DEFAULT_UPDATE_URL='https://axvolun.vercel.app/version.json';
function compareVersions(a,b){
  const pa=String(a||'0').split('.').map(n=>parseInt(n,10)||0);
  const pb=String(b||'0').split('.').map(n=>parseInt(n,10)||0);
  for(let i=0;i<Math.max(pa.length,pb.length);i++){
    if((pa[i]||0)>(pb[i]||0))return 1;
    if((pa[i]||0)<(pb[i]||0))return -1;
  }
  return 0;
}
function getUpdateUrl(){
  try{return localStorage.getItem(UPDATE_URL_KEY)||DEFAULT_UPDATE_URL}catch{return DEFAULT_UPDATE_URL}
}
async function checkForUpdates(manual=false){
  const url=getUpdateUrl();
  const statusEl=$('updateStatus');
  if(manual&&statusEl)statusEl.textContent='Checking…';
  try{
    const res=await fetch(url,{cache:'no-store'});
    if(!res.ok)throw Error('Feed HTTP '+res.status);
    const data=await res.json();
    if(!data||!data.version)throw Error('Invalid version feed');
    const dismissed=(()=>{try{return localStorage.getItem(DISMISS_VER_KEY)||''}catch{return ''}})();
    if(compareVersions(data.version,APP_VERSION)>0){
      if(statusEl)statusEl.textContent='Update '+data.version+' available!';
      if(manual||dismissed!==data.version){
        $('updateTitle').textContent=data.title||('axvolun '+data.version+' is available');
        $('updateNotes').textContent=data.notes||'';
        const isAndroid=/android/i.test(navigator.userAgent);
        $('updateDownload').href=(isAndroid&&data.androidUrl)||data.windowsUrl||data.downloadUrl||'#';
        $('updateBanner').hidden=false;
        $('updateDismiss').onclick=()=>{$('updateBanner').hidden=true;try{localStorage.setItem(DISMISS_VER_KEY,data.version)}catch{}};
      }
      if(manual)showToast('Update '+data.version+' available');
    }else{
      if(statusEl)statusEl.textContent='Up to date (v'+APP_VERSION+')';
      if(manual)showToast('You are on the latest version');
    }
  }catch{
    if(statusEl)statusEl.textContent='v'+APP_VERSION+(manual?' · Could not reach update feed':'');
    if(manual)showToast('Could not check updates');
  }
}
if($('bgPlaybackToggle')){
  $('bgPlaybackToggle').checked=window.isBgPlaybackEnabled?window.isBgPlaybackEnabled():true;
  $('bgPlaybackToggle').onchange=()=>{
    if(window.setBgPlaybackEnabled)window.setBgPlaybackEnabled($('bgPlaybackToggle').checked);
    showToast($('bgPlaybackToggle').checked?'Background & notification player ON':'Background player OFF');
  };
}
if($('updateFeedUrl')){
  $('updateFeedUrl').value=getUpdateUrl()===DEFAULT_UPDATE_URL?'':getUpdateUrl();
  $('updateFeedUrl').onchange=()=>{
    const v=$('updateFeedUrl').value.trim();
    try{v?localStorage.setItem(UPDATE_URL_KEY,v):localStorage.removeItem(UPDATE_URL_KEY)}catch{}
  };
}
if($('checkUpdatesBtn'))$('checkUpdatesBtn').onclick=()=>checkForUpdates(true);
setTimeout(()=>checkForUpdates(false),1800);

/* Companion Download Server setting + Capabilities status */
if($('dlModalClose'))$('dlModalClose').onclick=()=>{$('downloadModal').hidden=true};
if($('downloadModal'))$('downloadModal').addEventListener('click',e=>{if(e.target===$('downloadModal'))$('downloadModal').hidden=true});
if($('downloadServerUrl')){
  try{$('downloadServerUrl').value=localStorage.getItem('axvolun-server-url')||''}catch{}
  $('downloadServerUrl').onchange=()=>{
    const v=$('downloadServerUrl').value.trim().replace(/\/+$/,'');
    try{v?localStorage.setItem('axvolun-server-url',v):localStorage.removeItem('axvolun-server-url')}catch{}
    checkCapabilities();
  };
}
async function checkCapabilities(){
  const el=$('capStatus');if(!el)return;
  try{
    const r=await fetch(downloadServerBase()+'/api/system/capabilities',{cache:'no-store'});
    if(!r.ok)throw Error();
    const c=await r.json();
    if(window.setLocalStreamReady)window.setLocalStreamReady(!!(c.streamReady||c.ytDlp));
    el.textContent=(c.ytDlp?'yt-dlp ✓':'yt-dlp missing')+' · '+(c.ffmpeg?'FFmpeg ✓':'FFmpeg missing')+(c.streamReady?' · Direct stream ready':'')+(c.mp3Ready?' · 320 kbps MP3 export ready':' · Run: winget install yt-dlp.yt-dlp Gyan.FFmpeg');
  }catch{
    if(window.setLocalStreamReady)window.setLocalStreamReady(false);
    el.textContent='Web / Mobile mode · Local & direct audio downloads work directly. Connect an axvolun Windows PC server for YouTube MP3 conversion & blocked-song streaming.';
  }
}
window.checkCapabilities=checkCapabilities;
checkCapabilities();

/* Register PWA service worker on HTTPS / localhost (skipped in file://, Capacitor native, or iframe tests) */
if('serviceWorker' in navigator&&location.protocol.startsWith('http')&&!window.Capacitor?.isNativePlatform?.()&&window.top===window){
  navigator.serviceWorker.register('sw.js').catch(()=>{});
}

new MutationObserver(syncNow).observe($('title'),{childList:true,subtree:true,characterData:true});
fillCollections();renderChips();renderSidebar();renderLiked();renderRecent();renderLinks();syncNow();updateFeatureSave();
if(window.tryRestoreResume)window.tryRestoreResume();
