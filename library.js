const libraryKey='music-playlists-v1';
let playlists=[];
try{playlists=JSON.parse(localStorage.getItem(libraryKey)||'[]');if(!Array.isArray(playlists))playlists=[]}catch{}
const uid=()=>crypto.randomUUID();
function notifyLib(text){
  const el=typeof $==='function'?$('libraryStatus'):null;
  if(el)el.textContent=text;
  if(typeof status==='function')status(text);
  if(typeof window!=='undefined'&&window.showToast)window.showToast(text);
}
function persistLibrary(){
  try{localStorage.setItem(libraryKey,JSON.stringify(playlists));return true}
  catch{importMessage('Browser storage is full. Download a backup.');return false}
}
function importMessage(text){
  $('importStatus').textContent=text;
  if(typeof window!=='undefined'&&window.showToast)window.showToast(text);
}
function savedTrack(t){
  const {type,title,artist,art,url,videoId,playlistId,fileId,source,embedKind,spotifyId,seconds,origTitle,origArtist,origSeconds,origSource}=t;
  return {type,title,artist,art,url:type==='local'?undefined:url,videoId,playlistId,fileId,source,embedKind,spotifyId,seconds,origTitle,origArtist,origSeconds,origSource};
}
function createPlaylist(name,tracks=[]){
  const p={id:uid(),name:name.trim().slice(0,120)||'Playlist',tracks:tracks.map(savedTrack)};
  playlists.push(p);persistLibrary();renderLibrary();return p;
}
function button(label,fn){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b;
}
function renderLibrary(){
  const root=$('playlists');root.replaceChildren();
  for(const p of playlists){
    const card=document.createElement('details');card.className='playlist-card';
    const summary=document.createElement('summary');summary.textContent=p.name+' · '+p.tracks.length;card.append(summary);
    const actions=document.createElement('div');actions.className='playlist-actions';
    const download=button('Download MP3s',()=>downloadPlaylist(p));
    if(p.tracks.some(t=>t.type==='spotify-embed'||t.type==='youtube-playlist')){
      download.disabled=true;download.title='Expand playlists or match Spotify tracks first before exporting MP3.';
    }
    const hasSpotifyOrigin=p.tracks.some(t=>t.spotifyId||t.type==='spotify'||t.origTitle);
    actions.append(
      button('Play',()=>{if(!p.tracks.length)return;if(typeof setQueueAndPlay==='function')setQueueAndPlay(p.tracks,0);else{queue=p.tracks.map(t=>({...t}));renderQueue();loadTrack(0)}}),
      button('Add to queue',()=>{queue.push(...p.tracks.map(t=>({...t})));renderQueue();notifyLib('Playlist added to queue.')}),
      download,
      ...(hasSpotifyOrigin?[button('Fix matches',()=>{
        let fixed=0;
        for(const t of p.tracks){
          if(t.spotifyId||t.origTitle){
            t.type='spotify';delete t.videoId;
            if(t.origTitle)t.title=t.origTitle;
            if(t.origArtist)t.artist=t.origArtist;
            if(t.origSeconds)t.seconds=t.origSeconds;
            if(t.origSource)t.source=t.origSource;
            fixed++;
          }
        }
        persistLibrary();renderLibrary();
        notifyLib('Reset '+fixed+' track'+(fixed===1?'':'s')+' — click Play to match original versions (no remixes).');
      })]:[]),
      button('Add current',()=>{if(index<0){importMessage('Play a song first.');return}p.tracks.push(savedTrack(queue[index]));persistLibrary();renderLibrary();importMessage('Added to '+p.name)}),
      button('Rename',()=>{const name=prompt('Playlist name',p.name);if(name?.trim()){p.name=name.trim().slice(0,120);persistLibrary();renderLibrary()}}),
      button('Delete',()=>{if(confirm('Delete this local playlist?')){playlists=playlists.filter(x=>x.id!==p.id);persistLibrary();renderLibrary()}})
    );card.append(actions);
    p.tracks.forEach((t,i)=>{
      const row=trackRow(t,()=>{if(typeof setQueueAndPlay==='function')setQueueAndPlay(p.tracks,i);else{queue=p.tracks.map(x=>({...x}));renderQueue();loadTrack(i)}},'Play',()=>{p.tracks.splice(i,1);persistLibrary();renderLibrary()},'Remove');
      if(t.source){const a=document.createElement('a');a.href=t.source;a.target='_blank';a.rel='noopener noreferrer';a.textContent=t.source.includes('spotify.com')?'Spotify':'YouTube';row.append(a)}
      card.append(row);
    });
    root.append(card);
  }
}
$('playlistForm').onsubmit=e=>{e.preventDefault();createPlaylist($('playlistName').value);$('playlistName').value='';importMessage('Playlist created.')};
$('saveQueue').onclick=()=>{
  if(!queue.length){notifyLib('Queue is empty.');return}
  const name=prompt('Playlist name','My playlist');if(name?.trim()){createPlaylist(name,queue);importMessage('Queue saved as playlist.')}
};
function openFilesDB(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('music-local-files',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('files');
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
}
async function fileStore(id,blob){
  const db=await openFilesDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('files',blob?'readwrite':'readonly');
    const req=blob?tx.objectStore('files').put(blob,id):tx.objectStore('files').get(id);
    tx.oncomplete=()=>{db.close();resolve(req.result)};tx.onerror=()=>{db.close();reject(tx.error)};
  });
}
$('files').onchange=async()=>{
  const files=Array.from($('files').files);$('files').value='';
  for(const file of files){
    const fileId=uid();
    try{await fileStore(fileId,file);add({type:'local',fileId,title:file.name.replace(/\.[^.]+$/,''),artist:'Local audio',url:URL.createObjectURL(file)},index<0);notifyLib('Added '+file.name)}
    catch{notifyLib('Could not save this audio file in browser storage.')}
  }
};
const originalLoadTrack=loadTrack;
const originalStopMedia=stopMedia;
stopMedia=function(...args){
  $('spotifyEmbed').replaceChildren();$('spotifyEmbed').hidden=true;$('art').hidden=false;
  if($('artStack'))$('artStack').hidden=false;
  $('play').disabled=false;$('volume').disabled=false;$('mute').disabled=false;$('seek').disabled=false;
  return originalStopMedia(...args);
};
loadTrack=async function(i){
  const track=queue[i];if(!track)return;
  if(track.type==='spotify-embed'){
    ++loadToken;stopMedia();index=i;mode='spotify-embed';
    updateCover(track);$('art').hidden=true;if($('artStack'))$('artStack').hidden=true;$('spotifyEmbed').hidden=false;
    const frame=document.createElement('iframe');
    frame.src='https://open.spotify.com/embed/'+track.embedKind+'/'+track.spotifyId+'?theme=0';
    frame.style.width='100%';frame.style.maxWidth='100%';frame.style.border='0';frame.style.borderRadius='12px';
    frame.height=track.embedKind==='track'?'152':track.embedCompact?'152':'352';
    frame.title='Spotify player';frame.allow='autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';frame.loading='eager';
    $('spotifyEmbed').append(frame);
    $('play').disabled=true;$('volume').disabled=true;$('mute').disabled=true;$('seek').disabled=true;
    notifyLib('Use the Spotify controls to listen. Playback availability is controlled by Spotify.');
    renderQueue();$('spotifyEmbed').scrollIntoView({behavior:'smooth',block:'nearest'});return;
  }
  if(track.type==='local'&&!track.url){
    try{const blob=await fileStore(track.fileId);if(!blob)throw Error();track.url=URL.createObjectURL(blob)}
    catch{notifyLib('This local file is missing. Add it again.');return}
  }
  if(track.type==='spotify'){
    const key=$('apiKey').value.trim();
    const oTitle=track.origTitle||track.title;
    const oArtist=track.origArtist||track.artist;
    const oSecs=track.origSeconds||track.seconds||0;
    const query=(oTitle+' '+(oArtist==='Spotify'?'':oArtist)).trim();
    try{
      notifyLib('Matching original "'+oTitle+'"…');
      const matches=key?await searchYoutube(query,key):(typeof searchLocal==='function'?await searchLocal(query):[]);
      if(!matches.length)throw Error('No playable match found for "'+oTitle+'".');
      const hit=(typeof window!=='undefined'&&window.pickBestTrackMatch)
        ?window.pickBestTrackMatch(matches,{title:oTitle,artist:oArtist,seconds:oSecs})
        :matches[0];
      const prevSrc=track.source;
      track.origTitle=oTitle;track.origArtist=oArtist;track.origSeconds=oSecs;track.origSource=track.origSource||prevSrc;
      track.type='youtube';track.videoId=hit.videoId;track.art=track.art||hit.art;track.seconds=oSecs||hit.seconds||0;
      track.source='https://www.youtube.com/watch?v='+hit.videoId;
      // Persist matched YouTube ID back into saved playlists while preserving original Spotify metadata for re-matching!
      let changed=false;
      for(const pl of playlists){
        for(const pt of pl.tracks){
          if(pt.type==='spotify'&&((track.spotifyId&&pt.spotifyId===track.spotifyId)||(prevSrc&&pt.source===prevSrc)||(pt.title===oTitle&&pt.artist===oArtist))){
            pt.origTitle=oTitle;pt.origArtist=oArtist;pt.origSeconds=oSecs;pt.origSource=pt.origSource||prevSrc;
            pt.type='youtube';pt.videoId=hit.videoId;pt.art=pt.art||hit.art;pt.seconds=oSecs||hit.seconds||0;pt.source=track.source;changed=true;
          }
        }
      }
      if(changed){persistLibrary();renderLibrary()}
    }catch(err){
      notifyLib(err.message||'Could not find a playable match.');
      if($('youtubeSearchLink')){$('youtubeSearchLink').href='https://www.youtube.com/results?'+new URLSearchParams({search_query:query});$('youtubeSearchLink').hidden=false}
      return;
    }
  }
  return originalLoadTrack(i);
};
function saveFile(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function dlBase(){
  return (typeof window!=='undefined'&&window.downloadServerBase)?window.downloadServerBase():'';
}
function webBase(){
  return (typeof window!=='undefined'&&window.apiBaseUrl)?window.apiBaseUrl():'';
}
function extFromMime(mime,fallback='mp3'){
  const m=String(mime||'').split(';')[0].trim().toLowerCase();
  const map={'audio/mpeg':'mp3','audio/mp3':'mp3','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/aac':'aac','audio/wav':'wav','audio/x-wav':'wav','audio/ogg':'ogg','audio/flac':'flac','audio/webm':'webm','audio/opus':'opus'};
  return map[m]||fallback;
}
async function getMp3(t){
  if(t.type==='spotify'||t.type==='spotify-embed'||t.source?.includes('spotify.com'))throw Error('Spotify streams cannot be exported as MP3.');
  if(t.type==='youtube-playlist')throw Error('Expand this YouTube playlist with an API key first to export individual MP3s.');
  if(t.type==='youtube'){
    const response=await fetch(dlBase()+'/youtube-mp3',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:t.videoId})});
    if(response.status===501||response.status===404){
      const err=Error('DESKTOP_MP3_REQUIRED');err.code='DESKTOP_MP3_REQUIRED';throw err;
    }
    if(!response.ok){
      let msg='';try{const txt=await response.text();try{msg=JSON.parse(txt).error||txt}catch{msg=txt}}catch{}
      if(/desktop_required/i.test(msg)){const err=Error('DESKTOP_MP3_REQUIRED');err.code='DESKTOP_MP3_REQUIRED';throw err}
      throw Error(msg||'YouTube download failed.');
    }
    return {blob:await response.blob(),ext:'mp3'};
  }
  const blob=t.type==='local'?await fileStore(t.fileId):await (async()=>{
    const response=await fetch(t.url);if(!response.ok)throw Error('DIRECT_OPEN_FALLBACK');return response.blob();
  })();
  if(!blob)throw Error('Audio file is missing.');
  const origExt=extFromMime(blob.type,'mp3');
  if(origExt==='mp3')return {blob,ext:'mp3'};
  try{
    const response=await fetch(dlBase()+'/convert',{method:'POST',body:blob});
    if(response.ok)return {blob:await response.blob(),ext:'mp3'};
  }catch{}
  // Graceful Web/Android fallback: save the real original audio blob offline with no fake conversion!
  return {blob,ext:origExt};
}
function safeFilename(name){return (name||'Song').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,160)}
function canDownloadTrack(t){
  return !!t&&(t.type==='youtube'||t.type==='local'||t.type==='audio')&&!t.source?.includes('spotify.com');
}
function openDownloadModal(t){
  if(typeof document==='undefined'||!$('downloadModal'))return false;
  const clean=(typeof window!=='undefined'&&window.cleanTitle)?window.cleanTitle(t.title):t.title;
  const ytUrl=t.source||('https://www.youtube.com/watch?v='+t.videoId);
  $('dlModalTrack').textContent=clean;
  $('dlModalOpenYt').href=ytUrl;
  $('dlModalServer').value=(()=>{try{return localStorage.getItem('axvolun-server-url')||''}catch{return ''}})();
  $('dlModalCopy').onclick=async()=>{
    try{await navigator.clipboard.writeText(ytUrl);notifyLib('Link copied')}
    catch{notifyLib(ytUrl)}
  };
  $('dlServerForm').onsubmit=e=>{
    e.preventDefault();
    const val=$('dlModalServer').value.trim().replace(/\/+$/,'');
    try{val?localStorage.setItem('axvolun-server-url',val):localStorage.removeItem('axvolun-server-url')}catch{}
    if($('downloadServerUrl'))$('downloadServerUrl').value=val;
    $('downloadModal').hidden=true;
    downloadTrackMp3(t);
  };
  $('downloadModal').hidden=false;
  return true;
}
async function downloadTrackMp3(t,btn){
  if(!t){notifyLib('Play a song first.');return}
  if(!canDownloadTrack(t)){notifyLib('Only YouTube songs, local audio, and direct audio links can be exported as MP3.');return}
  if(btn){btn.disabled=true;btn.setAttribute('aria-busy','true')}
  const clean=(typeof window!=='undefined'&&window.cleanTitle)?window.cleanTitle(t.title):t.title;
  notifyLib('Preparing download: '+safeFilename(clean)+'…');
  try{
    const res=await getMp3(t);
    const outName=safeFilename(clean)+'.'+(res.ext||'mp3');
    saveFile(res.blob,outName);
    notifyLib((res.ext==='mp3'?'MP3 download started: ':'Audio download started: ')+outName);
  }catch(err){
    if(err&&(err.code==='DESKTOP_MP3_REQUIRED'||err.message==='DESKTOP_MP3_REQUIRED')){
      if(!openDownloadModal(t))notifyLib('YouTube MP3 export runs in the axvolun Windows app.');
      else notifyLib('Choose a download option in the dialog.');
    }else if(err&&err.message==='DIRECT_OPEN_FALLBACK'&&t.url&&typeof window!=='undefined'){
      window.open(t.url,'_blank','noopener,noreferrer');
      notifyLib('Opened direct audio link to save in your browser.');
    }else{
      notifyLib(err?.message||'Download failed.');
    }
  }finally{if(btn){btn.disabled=false;btn.removeAttribute('aria-busy')}}
}
if(typeof window!=='undefined'){window.downloadTrackMp3=downloadTrackMp3;window.canDownloadTrack=canDownloadTrack}
$('downloadAudio').onclick=()=>downloadTrackMp3(queue[index],$('downloadAudio'));
if($('downloadCurrent'))$('downloadCurrent').onclick=()=>downloadTrackMp3(queue[index],$('downloadCurrent'));
if($('downloadDock'))$('downloadDock').onclick=()=>downloadTrackMp3(queue[index],$('downloadDock'));
const crcTable=Uint32Array.from({length:256},(_,n)=>{
  let c=n;for(let i=0;i<8;i++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;
});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
async function zipFiles(files){
  const parts=[],central=[];let offset=0,centralSize=0;
  const encoder=new TextEncoder();
  for(const file of files){
    const name=encoder.encode(file.name),bytes=new Uint8Array(await file.blob.arrayBuffer()),crc=crc32(bytes);
    if(offset+bytes.length>0xffffffff)throw Error('Playlist is too large for a ZIP.');
    const local=new Uint8Array(30+name.length),l=new DataView(local.buffer);
    l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint16(12,33,true);
    l.setUint32(14,crc,true);l.setUint32(18,bytes.length,true);l.setUint32(22,bytes.length,true);l.setUint16(26,name.length,true);local.set(name,30);
    const entry=new Uint8Array(46+name.length),v=new DataView(entry.buffer);
    v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint16(14,33,true);
    v.setUint32(16,crc,true);v.setUint32(20,bytes.length,true);v.setUint32(24,bytes.length,true);v.setUint16(28,name.length,true);v.setUint32(42,offset,true);entry.set(name,46);
    parts.push(local,bytes);central.push(entry);offset+=local.length+bytes.length;centralSize+=entry.length;
  }
  const end=new Uint8Array(22),e=new DataView(end.buffer);
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
  return new Blob([...parts,...central,end],{type:'application/zip'});
}
async function downloadPlaylist(p){
  if(!p.tracks.length){importMessage('Playlist is empty.');return}
  if(p.tracks.some(t=>t.type==='spotify'||t.type==='spotify-embed'||t.source?.includes('spotify.com'))){importMessage('Spotify tracks cannot be exported as MP3.');return}
  const files=[];
  try{
    for(let i=0;i<p.tracks.length;i++){
      importMessage('Preparing track '+(i+1)+' of '+p.tracks.length+'…');
      const t=p.tracks[i],res=await getMp3(t);
      files.push({name:String(i+1).padStart(2,'0')+' - '+safeFilename(t.title)+'.'+(res.ext||'mp3'),blob:res.blob});
    }
    saveFile(await zipFiles(files),safeFilename(p.name)+'.zip');importMessage('Playlist ZIP download started.');
  }catch(err){
    if(err&&err.code==='DESKTOP_MP3_REQUIRED'){
      openDownloadModal(p.tracks.find(t=>t.type==='youtube')||p.tracks[0]);
      importMessage('Connect a Companion Server or use the Windows app for YouTube playlist MP3 export.');
    }else importMessage(err.message||'Playlist download failed.');
  }
}
function parseMusicLink(text){
  try{
    const raw=String(text||'').trim();
    const uri=raw.match(/^spotify:(track|album|playlist):([A-Za-z0-9]{22})$/);
    if(uri)return {service:'spotify',kind:uri[1],id:uri[2]};
    const u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw),host=u.hostname.toLowerCase().replace(/^www\./,'');
    if(['youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(host)){
      const list=u.searchParams.get('list');
      if(list&&/^[\w-]+$/.test(list))return {service:'youtube',kind:'playlist',id:list};
      const id=youtubeId(raw);
      if(id&&/^[\w-]{11}$/.test(id))return {service:'youtube',kind:'track',id};
    }
    if(host==='open.spotify.com'){
      const match=u.pathname.match(/\/(track|album|playlist)\/([A-Za-z0-9]{22})(?:\/|$)/);
      if(match)return {service:'spotify',kind:match[1],id:match[2]};
    }
  }catch{}
  return null;
}
async function youtubeRequest(resource,params){
  const key=$('apiKey').value.trim();
  if(!key)throw Error('Enter a YouTube Data API key in Music service settings.');
  const response=await fetch('https://www.googleapis.com/youtube/v3/'+resource+'?'+new URLSearchParams({...params,key}));
  if(!response.ok)throw Error('YouTube import failed. Check your key, quota and playlist access.');
  return response.json();
}
async function spotifyRequest(resource){
  const token=$('spotifyToken').value.trim();
  if(!token)throw Error('Enter a Spotify access token in Music service settings.');
  const response=await fetch('https://api.spotify.com/v1/'+resource,{headers:{Authorization:'Bearer '+token}});
  if(response.status===401)throw Error('Spotify token expired or invalid. Update it in Music service settings, or clear it to use the Spotify player.');
  if(response.status===429)throw Error('Spotify rate limit reached. Try again later.');
  if(!response.ok)throw Error('Spotify denied access to this item. Check your app access or clear the token to use the Spotify player.');
  return response.json();
}
function spotifyTrack(t){
  if(!t||t.type!=='track'||!t.id)return null;
  return {type:'spotify',title:t.name,artist:(t.artists||[]).map(a=>a.name).join(', '),art:t.album?.images?.at(-1)?.url,source:'https://open.spotify.com/track/'+t.id};
}
async function spotifyEmbedTrack(link){
  const response=await fetch(webBase()+'/spotify-oembed?'+new URLSearchParams({type:link.kind,id:link.id}));
  if(!response.ok)throw Error(await response.text()||'Spotify link could not be loaded.');
  const data=await response.json();
  return {type:'spotify-embed',title:data.title||'Spotify '+link.kind,artist:'Spotify · '+link.kind,art:data.art,
    embedKind:link.kind,spotifyId:link.id,source:'https://open.spotify.com/'+link.kind+'/'+link.id};
}
async function spotifyPublicImport(link){
  const res=await fetch(webBase()+'/api/spotify/import?'+new URLSearchParams({type:link.kind,id:link.id}));
  if(!res.ok)throw Error('SPOTIFY_IMPORT_FALLBACK');
  return res.json();
}
async function importMusic(text){
  const link=parseMusicLink(text);
  if(!link)throw Error('Paste a supported YouTube or Spotify song or playlist link.');
  let name='Imported songs',tracks=[];
  if(link.service==='youtube'){
    if(link.kind==='track'){
      let title='YouTube '+link.id,art='https://i.ytimg.com/vi/'+link.id+'/hqdefault.jpg';
      if($('apiKey').value.trim()){
        const data=await youtubeRequest('videos',{part:'snippet',id:link.id});
        if(data.items?.[0]){title=data.items[0].snippet.title;art=data.items[0].snippet.thumbnails?.default?.url||art}
      }
      tracks=[{type:'youtube',videoId:link.id,title,artist:'YouTube',art,source:'https://www.youtube.com/watch?v='+link.id}];name=title;
    }else if(!$('apiKey').value.trim()){
      name='YouTube playlist '+link.id.slice(0,6);
      tracks=[{type:'youtube-playlist',playlistId:link.id,title:name,artist:'YouTube · Playlist',art:'assets/cover-2.jpg',source:'https://www.youtube.com/playlist?list='+link.id}];
    }else{
      const info=await youtubeRequest('playlists',{part:'snippet',id:link.id});
      if(!info.items?.length)throw Error('Playlist unavailable.');
      name=info.items[0].snippet.title;
      let pageToken='';
      do{
        const data=await youtubeRequest('playlistItems',{part:'snippet,contentDetails',playlistId:link.id,maxResults:'50',...(pageToken?{pageToken}:{})});
        for(const item of data.items||[]){
          const s=item.snippet,id=item.contentDetails?.videoId;
          if(!id||['Private video','Deleted video'].includes(s.title))continue;
          tracks.push({type:'youtube',videoId:id,title:s.title,artist:s.videoOwnerChannelTitle||'YouTube',art:s.thumbnails?.default?.url,source:'https://www.youtube.com/watch?v='+id});
        }
        pageToken=data.nextPageToken||'';
      }while(pageToken);
    }
  }else if(!$('spotifyToken').value.trim()){
    let pub=null;
    try{pub=await spotifyPublicImport(link)}catch{pub=null}
    if(pub&&Array.isArray(pub.tracks)&&pub.tracks.length){
      name=pub.title||('Spotify '+link.kind);
      tracks=pub.tracks;
    }else if(pub&&pub.empty){
      if(pub.isPersonalized){
        throw Error('Spotify locks personalized "Made for You" / Wrapped playlists ("'+(pub.title||'Your Top Songs')+'") so no app or embed can read their songs. Quick fix (10 sec): in Spotify, open it → ⋯ → Add to other playlist → New playlist (set Public), then paste that new link here — axvolun imports every song automatically!');
      }
      throw Error('Spotify returned 0 readable tracks for "'+(pub.title||'this link')+'". Make sure the playlist is Public (or copy its songs to a new public playlist), then paste it again.');
    }else{
      const embed=await spotifyEmbedTrack(link);
      tracks=[embed];name=embed.title;
    }
  }else if(link.kind==='track'){
    const t=spotifyTrack(await spotifyRequest('tracks/'+link.id));
    if(t){tracks=[t];name=t.title}
  }else if(link.kind==='album'){
    const album=await spotifyRequest('albums/'+link.id);name=album.name;
    let offset=0,total=Infinity;
    while(offset<total){
      const data=await spotifyRequest('albums/'+link.id+'/tracks?limit=50&offset='+offset);
      const items=data.items||[];total=data.total??offset+items.length;
      for(const item of items){const t=spotifyTrack({...item,album});if(t)tracks.push(t)}
      if(!items.length)break;
      offset+=items.length;
    }
  }else{
    const info=await spotifyRequest('playlists/'+link.id);
    name=info.name;
    let offset=0,total=Infinity;
    while(offset<total){
      const data=await spotifyRequest('playlists/'+link.id+'/items?limit=50&offset='+offset);
      const items=data.items||[];total=data.total??offset+items.length;
      for(const item of items){const t=spotifyTrack(item.item||item.track);if(t)tracks.push(t)}
      if(!items.length)break;
      offset+=items.length;
    }
  }
  if(!tracks.length)throw Error('No available songs were found.');
  createPlaylist(name,tracks);return tracks.length;
}
$('importForm').onsubmit=async e=>{
  e.preventDefault();importMessage('Importing…');
  try{
    const raw=$('importLink').value.trim();
    const link=parseMusicLink(raw);
    const count=await importMusic(raw);
    const last=playlists[playlists.length-1];
    if(last&&last.tracks[0]?.type==='spotify'){
      importMessage('Imported '+count+' song'+(count===1?'':'s')+' from Spotify — click any song or Play to listen (auto-matches full audio).');
    }else if(link?.service==='spotify'&&last?.tracks[0]?.type==='spotify-embed'){
      importMessage('Saved Spotify embed. Expand it and select Play to use the Spotify player.');
    }else if(link?.service==='youtube'&&link.kind==='playlist'&&!$('apiKey').value.trim()){
      importMessage('Saved YouTube playlist for instant playback. Add a YouTube API key only to expand individual tracks for MP3 export.');
    }else{
      importMessage('Imported '+count+' song'+(count===1?'':'s')+'.');
    }
    const cards=$('playlists').children;if(cards.length)cards[cards.length-1].open=true;
    $('importLink').value='';
  }
  catch(err){importMessage(err.message)}
};
$('searchForm').addEventListener('submit',async e=>{
  const q=$('query').value.trim(),link=parseMusicLink(q);
  if(!link||link.service!=='spotify')return;
  if(typeof window!=='undefined'&&window.showMusicView)window.showMusicView('library');
  e.preventDefault();e.stopImmediatePropagation();importMessage('Importing Spotify link…');
  try{
    const count=await importMusic(q);
    const last=playlists[playlists.length-1];
    importMessage(last?.tracks[0]?.type==='spotify'
      ?'Imported '+count+' Spotify song'+(count===1?'':'s')+'. Click any song to play full audio!'
      :'Saved Spotify link. Expand it and select Play to use the Spotify player.');
    const cards=$('playlists').children;if(cards.length)cards[cards.length-1].open=true;
    $('playlists').scrollIntoView({behavior:'smooth'});
  }
  catch(err){importMessage(err.message);$('importStatus').scrollIntoView({behavior:'smooth'})}
},true);
renderLibrary();
