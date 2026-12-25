const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const https=require('node:https');
const {spawn}=require('node:child_process');
const files={
  '/':['index.html','text/html; charset=utf-8'],
  '/index.html':['index.html','text/html; charset=utf-8'],
  '/style.css':['style.css','text/css; charset=utf-8'],
  '/app.js':['app.js','text/javascript; charset=utf-8'],
  '/library.js':['library.js','text/javascript; charset=utf-8'],
  '/ui.js':['ui.js','text/javascript; charset=utf-8'],
  '/screensaver.js':['screensaver.js','text/javascript; charset=utf-8'],
  '/glide.js':['glide.js','text/javascript; charset=utf-8'],
  '/version.json':['version.json','application/json; charset=utf-8'],
  '/manifest.webmanifest':['manifest.webmanifest','application/manifest+json; charset=utf-8'],
  '/sw.js':['sw.js','text/javascript; charset=utf-8'],
  '/assets/axvolun-logo.png':['assets/axvolun-logo.png','image/png'],
  '/assets/axvolun-mark.png':['assets/axvolun-mark.png','image/png'],
  '/assets/axvolun-icon-512.png':['assets/axvolun-icon-512.png','image/png'],
  '/assets/axvolun-icon-192.png':['assets/axvolun-icon-192.png','image/png'],
  '/assets/axvolun-favicon.png':['assets/axvolun-favicon.png','image/png'],
  '/assets/axvolun-icon.ico':['assets/axvolun-icon.ico','image/x-icon']
};
for(const name of ['midnight-tides',...Array.from({length:8},(_,i)=>'cover-'+i)]){
  files['/assets/'+name+'.jpg']=['assets/'+name+'.jpg','image/jpeg'];
}
const port=Number(process.env.PORT||4173);
const bindHost=process.env.AXVOLUN_LAN==='1'?'0.0.0.0':'127.0.0.1';
function findBinary(name){
  const candidates=[name];
  if(process.resourcesPath)candidates.unshift(path.join(process.resourcesPath,'bin',name+'.exe'));
  const localApp=process.env.LOCALAPPDATA||'';
  if(process.platform==='win32'&&localApp){
    if(name==='ffmpeg'){
      candidates.push(path.join(localApp,'Microsoft','WinGet','Links','ffmpeg.exe'));
      const pkgs=path.join(localApp,'Microsoft','WinGet','Packages');
      try{
        for(const d of fs.readdirSync(pkgs)){
          if(/Gyan\.FFmpeg/i.test(d)){
            for(const sub of fs.readdirSync(path.join(pkgs,d))){
              const bin=path.join(pkgs,d,sub,'bin','ffmpeg.exe');
              if(fs.existsSync(bin))candidates.push(bin);
            }
          }
        }
      }catch{}
    }else if(name==='yt-dlp'){
      candidates.push(path.join(localApp,'Microsoft','WinGet','Links','yt-dlp.exe'));
      const pyDir=path.join(localApp,'Programs','Python');
      try{
        for(const d of fs.readdirSync(pyDir)){
          const exe=path.join(pyDir,d,'Scripts','yt-dlp.exe');
          if(fs.existsSync(exe))candidates.push(exe);
        }
      }catch{}
    }
  }
  for(const c of candidates){
    if(c.includes(path.sep)){if(fs.existsSync(c))return c}
  }
  return name;
}
function checkBin(cmd){
  return new Promise(resolve=>{
    try{
      const p=spawn(cmd,['--version'],{stdio:'ignore',windowsHide:true});
      const t=setTimeout(()=>{p.kill();resolve(false)},4000);
      p.on('error',()=>{clearTimeout(t);resolve(false)});
      p.on('close',code=>{clearTimeout(t);resolve(code===0)});
    }catch{resolve(false)}
  });
}
function checkFfmpeg(cmd){
  return new Promise(resolve=>{
    try{
      const p=spawn(cmd,['-version'],{stdio:'ignore',windowsHide:true});
      const t=setTimeout(()=>{p.kill();resolve(false)},4000);
      p.on('error',()=>{clearTimeout(t);resolve(false)});
      p.on('close',code=>{clearTimeout(t);resolve(code===0)});
    }catch{resolve(false)}
  });
}
const YTDLP_BIN=findBinary('yt-dlp');
const FFMPEG_BIN=findBinary('ffmpeg');
const FFMPEG_DIR=FFMPEG_BIN.includes(path.sep)?path.dirname(FFMPEG_BIN):'';
function corsHeaders(req){
  if(!req.headers.origin)return {};
  return {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
}
const searchCache=new Map(),searchPending=new Map();
const streamCache=new Map(),streamPending=new Map();
const STREAM_TTL_MS=2*60*60*1000;
const DEFAULT_TOP_QUERY='top hindi punjabi lofi songs official audio';
function normalizeQuery(q){return String(q||'').replace(/\s+/g,' ').trim().slice(0,150)}
function parseDurationStr(str){
  if(!str)return 0;
  const parts=String(str).split(':').map(n=>parseInt(n,10));
  if(parts.some(n=>!Number.isFinite(n)))return 0;
  return parts.reduce((acc,n)=>acc*60+n,0);
}
async function runInnerTubeSearch(term){
  const response=await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false',{
    method:'POST',
    headers:{'Content-Type':'application/json','User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','Accept-Language':'en-IN,en;q=0.9'},
    body:JSON.stringify({context:{client:{clientName:'WEB',clientVersion:'2.20250101.00.00',hl:'en',gl:'IN'}},query:term}),
    signal:AbortSignal.timeout(10000)
  });
  if(!response.ok)throw Error('HTTP '+response.status);
  const data=await response.json();
  const results=[],seen=new Set();
  const walk=node=>{
    if(!node||typeof node!=='object'||results.length>=20)return;
    if(node.videoRenderer&&node.videoRenderer.videoId){
      const v=node.videoRenderer,id=String(v.videoId);
      if(/^[A-Za-z0-9_-]{11}$/.test(id)&&!seen.has(id)){
        const title=(v.title?.runs||[]).map(x=>x.text).join('')||v.title?.simpleText||'Song';
        const channel=(v.ownerText?.runs||v.longBylineText?.runs||[]).map(x=>x.text).join('')||'YouTube';
        const seconds=parseDurationStr(v.lengthText?.simpleText||'');
        if(seconds<=14400){seen.add(id);results.push({id,title:title.slice(0,220),channel:channel.slice(0,120),seconds,art:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'})}
      }
      return;
    }
    if(Array.isArray(node)){for(const item of node)walk(item)}
    else{for(const k of Object.keys(node))walk(node[k])}
  };
  walk(data);
  if(!results.length)throw Error('No results');
  return results;
}
async function runYouTubeMusicSearch(term){
  const response=await fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false',{
    method:'POST',
    headers:{'Content-Type':'application/json','Origin':'https://music.youtube.com','Referer':'https://music.youtube.com/','User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','Accept-Language':'en-IN,en;q=0.9'},
    body:JSON.stringify({context:{client:{clientName:'WEB_REMIX',clientVersion:'1.20250101.01.00',hl:'en',gl:'IN'}},query:term,params:'EgWKAQIIAWoKEAMQBBAJEAoQBQ=='}),
    signal:AbortSignal.timeout(10000)
  });
  if(!response.ok)throw Error('YTM HTTP '+response.status);
  const data=await response.json();
  const results=[],seen=new Set();
  const walk=node=>{
    if(!node||typeof node!=='object'||results.length>=20)return;
    if(node.musicResponsiveListItemRenderer){
      const m=node.musicResponsiveListItemRenderer;
      const vid=m.playlistItemData?.videoId||m.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId;
      if(vid&&/^[A-Za-z0-9_-]{11}$/.test(vid)&&!seen.has(vid)){
        const cols=(m.flexColumns||[]).map(c=>(c.musicResponsiveListItemFlexColumnRenderer?.text?.runs||[]).map(x=>x.text).join(''));
        const title=(cols[0]||'Song').trim();
        const metaParts=(cols[1]||'').split('•').map(s=>s.trim()).filter(Boolean);
        let durText='';if(metaParts.length&&/^\d+:\d{2}(?::\d{2})?$/.test(metaParts[metaParts.length-1]))durText=metaParts.pop();
        const channel=metaParts.slice(0,2).join(' · ')||'YouTube Music';
        const thumbs=m.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails||[];
        const art=(thumbs.length?thumbs[thumbs.length-1].url:'')||('https://i.ytimg.com/vi/'+vid+'/hqdefault.jpg');
        seen.add(vid);results.push({id:vid,title:title.slice(0,220),channel:channel.slice(0,120),seconds:parseDurationStr(durText),art,isSquare:art.includes('googleusercontent.com')});
      }
      return;
    }
    if(Array.isArray(node)){for(const item of node)walk(item)}
    else{for(const k of Object.keys(node))walk(node[k])}
  };
  walk(data);
  if(!results.length)throw Error('No YTM results');
  return results;
}
async function handleSuggest(req,res,url){
  const q=normalizeQuery(url.searchParams.get('q')).slice(0,100);
  if(!q){res.writeHead(200,{...corsHeaders(req),'Content-Type':'application/json'});res.end('{"suggestions":[]}');return}
  try{
    const r=await fetch('https://music.youtube.com/youtubei/v1/music/get_search_suggestions?prettyPrint=false',{
      method:'POST',
      headers:{'Content-Type':'application/json','Origin':'https://music.youtube.com','User-Agent':'Mozilla/5.0 Chrome/131.0.0.0','Accept-Language':'en-IN,en;q=0.9'},
      body:JSON.stringify({context:{client:{clientName:'WEB_REMIX',clientVersion:'1.20250101.01.00',hl:'en',gl:'IN'}},input:q}),
      signal:AbortSignal.timeout(5000)
    });
    const data=await r.json();
    const list=[];
    const walk=o=>{
      if(!o||typeof o!=='object'||list.length>=7)return;
      if(o.searchSuggestionRenderer?.suggestion?.runs){
        const s=o.searchSuggestionRenderer.suggestion.runs.map(x=>x.text).join('').trim();
        if(s&&!list.includes(s))list.push(s);
      }
      if(Array.isArray(o))o.forEach(walk);else for(const k of Object.keys(o))walk(o[k]);
    };
    walk(data);
    res.writeHead(200,{...corsHeaders(req),'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({suggestions:list.slice(0,7)}));
  }catch{
    res.writeHead(200,{...corsHeaders(req),'Content-Type':'application/json'});res.end('{"suggestions":[]}');
  }
}
async function runFastSearch(term){
  try{return await runYouTubeMusicSearch(term)}
  catch{try{return await runInnerTubeSearch(term)}catch{return await runYtSearch(term)}}
}
function runYtDlpStreamInfo(id,useNodeRuntime=true){
  return new Promise((resolve,reject)=>{
    const args=['--ignore-config','--no-playlist','--no-warnings'];
    if(useNodeRuntime)args.push('--js-runtimes','node');
    args.push('-f','bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio','-J','--','https://www.youtube.com/watch?v='+id);
    const proc=spawn(YTDLP_BIN,args,{stdio:['ignore','pipe','pipe'],windowsHide:true});
    let out='',err='';
    const timeout=setTimeout(()=>{proc.kill();reject(Error('Audio stream lookup timed out.'))},35000);
    proc.stdout.on('data',c=>{if(out.length<12*1024*1024)out+=c});
    proc.stderr.on('data',c=>{if(err.length<8192)err+=c});
    proc.on('error',()=>{clearTimeout(timeout);reject(Error('yt-dlp is not available.'))});
    proc.on('close',code=>{
      clearTimeout(timeout);
      if(code!==0||!out.trim()){reject(Error(err.trim().slice(0,220)||'Could not resolve audio stream.'));return}
      try{
        const j=JSON.parse(out);
        if(!j.url)throw Error('No stream URL returned.');
        const u=new URL(j.url);
        if(u.protocol!=='https:'||!u.hostname.endsWith('.googlevideo.com'))throw Error('Unexpected stream host.');
        const mime=j.ext==='webm'?'audio/webm':j.ext==='ogg'?'audio/ogg':j.ext==='opus'?'audio/ogg':'audio/mp4';
        resolve({url:j.url,headers:j.http_headers||{},mime,duration:Number(j.duration)||0,at:Date.now()});
      }catch(e){reject(e)}
    });
  });
}
async function resolveAudioStream(id,forceRefresh=false){
  const cached=streamCache.get(id);
  if(!forceRefresh&&cached&&Date.now()-cached.at<STREAM_TTL_MS)return cached;
  let pending=!forceRefresh?streamPending.get(id):null;
  if(!pending){
    pending=(async()=>{
      try{return await runYtDlpStreamInfo(id,true)}
      catch{return await runYtDlpStreamInfo(id,false)}
    })().finally(()=>{if(streamPending.get(id)===pending)streamPending.delete(id)});
    streamPending.set(id,pending);
  }
  const info=await pending;
  if(streamCache.size>60)streamCache.delete(streamCache.keys().next().value);
  streamCache.set(id,info);
  return info;
}
function proxyStreamUrl(req,res,info,retried,id){
  const headers={};
  for(const [k,v] of Object.entries(info.headers||{})){
    if(v&&!/^(host|connection|content-length)$/i.test(k))headers[k]=String(v);
  }
  if(req.headers.range)headers.Range=req.headers.range;
  const upReq=https.request(info.url,{method:req.method==='HEAD'?'HEAD':'GET',headers,timeout:15000},upRes=>{
    const status=upRes.statusCode||502;
    if((status===403||status===410)&&!retried){
      upRes.resume();
      streamCache.delete(id);
      resolveAudioStream(id,true).then(fresh=>proxyStreamUrl(req,res,fresh,true,id)).catch(err=>{
        if(!res.headersSent){res.writeHead(502,{...corsHeaders(req),'Content-Type':'text/plain'});res.end(err.message)}
      });
      return;
    }
    const outHdrs={...corsHeaders(req),'Accept-Ranges':'bytes','Cache-Control':'no-store','Content-Type':upRes.headers['content-type']||info.mime||'audio/mp4'};
    if(upRes.headers['content-length'])outHdrs['Content-Length']=upRes.headers['content-length'];
    if(upRes.headers['content-range'])outHdrs['Content-Range']=upRes.headers['content-range'];
    res.writeHead(status,outHdrs);
    if(req.method==='HEAD'){upRes.resume();res.end();return}
    upRes.pipe(res);
    upRes.on('error',()=>{try{res.end()}catch{}});
  });
  upReq.on('timeout',()=>{upReq.destroy(Error('Upstream stream timeout'))});
  upReq.on('error',err=>{
    if(!res.headersSent){res.writeHead(502,{...corsHeaders(req),'Content-Type':'text/plain'});res.end(err.message||'Stream error')}
  });
  req.on('close',()=>{if(!res.writableEnded)upReq.destroy()});
  upReq.end();
}
async function handleStream(req,res,url){
  const id=url.searchParams.get('id')||'';
  if(!/^[A-Za-z0-9_-]{11}$/.test(id)){res.writeHead(400,corsHeaders(req));res.end('Invalid video ID.');return}
  try{
    const info=await resolveAudioStream(id,false);
    proxyStreamUrl(req,res,info,false,id);
  }catch(err){
    if(!res.headersSent){res.writeHead(502,{...corsHeaders(req),'Content-Type':'text/plain; charset=utf-8'});res.end(err.message||'Direct audio stream unavailable.')}
  }
}
async function handleSpotifyImport(req,res,url){
  const type=url.searchParams.get('type')||'',id=url.searchParams.get('id')||'';
  if(!['album','track','playlist'].includes(type)||!/^[A-Za-z0-9]{22}$/.test(id)){
    res.writeHead(400,{...corsHeaders(req),'Content-Type':'application/json'});res.end(JSON.stringify({error:'Invalid Spotify link.'}));return;
  }
  const isPersonalized=type==='playlist'&&id.startsWith('37i9dQZEVX');
  try{
    const embedUrl='https://open.spotify.com/embed/'+type+'/'+id;
    const response=await fetch(embedUrl,{
      headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','Accept-Language':'en-US,en;q=0.9'},
      signal:AbortSignal.timeout(12000)
    });
    if(!response.ok)throw Error('Spotify returned HTTP '+response.status);
    const html=await response.text();
    const match=html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    let title='Spotify '+type,art='',tracks=[];
    if(match){
      const data=JSON.parse(match[1]);
      const ent=data?.props?.pageProps?.state?.data?.entity||{};
      title=String(ent.name||ent.title||title).trim();
      art=ent.coverArt?.sources?.[0]?.url||ent.visualIdentity?.image?.[0]?.url||'';
      if(type==='track'){
        const artist=Array.isArray(ent.artists)?ent.artists.map(a=>a.name).filter(Boolean).join(', '):String(ent.subtitle||'Spotify').replace(/\u00a0/g,' ');
        tracks=[{type:'spotify',spotifyId:id,title,artist:artist||'Spotify',seconds:Math.round((ent.duration||0)/1000),art,source:'https://open.spotify.com/track/'+id}];
      }else if(Array.isArray(ent.trackList)&&ent.trackList.length){
        tracks=ent.trackList.map(item=>{
          const uri=String(item.uri||'');
          const tid=(uri.match(/spotify:track:([A-Za-z0-9]{22})/)||[])[1]||'';
          const tTitle=String(item.title||'').trim();
          if(!tTitle)return null;
          const artist=String(item.subtitle||'').replace(/\u00a0/g,' ').trim()||'Spotify';
          return {
            type:'spotify',
            spotifyId:tid||undefined,
            title:tTitle,
            artist,
            seconds:Math.round((item.duration||0)/1000),
            art,
            source:tid?('https://open.spotify.com/track/'+tid):('https://open.spotify.com/'+type+'/'+id)
          };
        }).filter(Boolean);
      }
    }
    if(!art){
      try{
        const oe=await fetch('https://open.spotify.com/oembed?'+new URLSearchParams({url:'https://open.spotify.com/'+type+'/'+id}),{signal:AbortSignal.timeout(6000)});
        if(oe.ok){const d=await oe.json();title=title||d.title;art=d.thumbnail_url||art}
      }catch{}
    }
    res.writeHead(200,{...corsHeaders(req),'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(JSON.stringify({title,art,type,id,isPersonalized,empty:tracks.length===0,tracks}));
  }catch(err){
    res.writeHead(502,{...corsHeaders(req),'Content-Type':'application/json'});
    res.end(JSON.stringify({error:err.message||'Spotify import unavailable.'}));
  }
}
const ALT_REJECT_WORDS=['remix','cover','orchestral','slowed','reverb','sped up','speed up','nightcore','8d','mashup','drill','stutter','metal','bootleg','karaoke','parody',"but it's",'but its'];
function isUnwantedAlt(title,q){
  const t=String(title||'').toLowerCase(),ql=String(q||'').toLowerCase();
  return ALT_REJECT_WORDS.some(w=>t.includes(w)&&!ql.includes(w));
}
async function handleAlt(req,res,url){
  const rawId=url.searchParams.get('id')||'';
  const q=normalizeQuery(url.searchParams.get('q'));
  const excludeSet=new Set((url.searchParams.get('exclude')||'').split(',').concat(rawId).filter(x=>/^[A-Za-z0-9_-]{11}$/.test(x)));
  if(!q){res.writeHead(200,{...corsHeaders(req),'Content-Type':'application/json'});res.end('{"results":[]}');return}
  try{
    const list=await runInnerTubeSearch(q+' official audio');
    const clean=list.filter(r=>!excludeSet.has(r.id)&&r.seconds>0&&r.seconds<=720&&!isUnwantedAlt(r.title,q));
    res.writeHead(200,{...corsHeaders(req),'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(JSON.stringify({results:clean.slice(0,8)}));
  }catch{
    res.writeHead(200,{...corsHeaders(req),'Content-Type':'application/json'});res.end('{"results":[]}');
  }
}
function runYtSearch(term){
  return new Promise((resolve,reject)=>{
    const args=['--ignore-config','--no-warnings','--flat-playlist','--dump-json','--','ytsearch12:'+term];
    const proc=spawn(YTDLP_BIN,args,{stdio:['ignore','pipe','pipe'],windowsHide:true});
    let out='',err='';
    const timeout=setTimeout(()=>{proc.kill();reject(Error('Search timed out.'))},25000);
    proc.stdout.on('data',c=>{if(out.length<2*1024*1024)out+=c});
    proc.stderr.on('data',c=>{if(err.length<4096)err+=c});
    proc.on('error',()=>{clearTimeout(timeout);reject(Error('yt-dlp is required for zero-key in-app search.'))});
    proc.on('close',code=>{
      clearTimeout(timeout);
      if(code!==0&&!out.trim()){reject(Error('Search failed. Check your connection or paste a YouTube link.'));return}
      const results=[],seen=new Set();
      for(const line of out.split(/\r?\n/)){
        if(!line.trim())continue;
        try{
          const item=JSON.parse(line);
          const id=typeof item.id==='string'?item.id:'';
          if(!/^[A-Za-z0-9_-]{11}$/.test(id)||seen.has(id))continue;
          const seconds=Number.isFinite(item.duration)&&item.duration>0?Math.round(item.duration):0;
          if(seconds>14400)continue;
          seen.add(id);
          results.push({
            id,
            title:String(item.title||'Song').slice(0,220),
            channel:String(item.channel||item.uploader||'YouTube').slice(0,120),
            seconds,
            art:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'
          });
        }catch{}
      }
      resolve(results);
    });
  });
}
async function handleSearch(req,res,url){
  const rawQ=normalizeQuery(url.searchParams.get('q'));
  const live=url.searchParams.get('live')==='1';
  const searched=rawQ.length>0;
  const term=searched?rawQ:DEFAULT_TOP_QUERY;
  const key=term.toLowerCase();
  const ttl=searched?600000:1800000;
  const cached=searchCache.get(key);
  if(!live&&cached&&Date.now()-cached.at<ttl){
    const body=JSON.stringify({results:cached.results,searched,few:cached.results.length<4,source:'youtube',cached:true});
    res.writeHead(200,{...corsHeaders(req),'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(body);return;
  }
  try{
    let pending=searchPending.get(key);
    if(!pending||live){
      pending=runFastSearch(term).finally(()=>{if(searchPending.get(key)===pending)searchPending.delete(key)});
      if(!live)searchPending.set(key,pending);
    }
    const results=await pending;
    if(results.length){
      if(searchCache.size>80)searchCache.delete(searchCache.keys().next().value);
      searchCache.set(key,{results,at:Date.now()});
    }
    const body=JSON.stringify({results,searched,few:results.length<4,source:'youtube',cached:false});
    res.writeHead(200,{...corsHeaders(req),'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(body);
  }catch(err){
    if(!res.headersSent){res.writeHead(502,{...corsHeaders(req),'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({error:err.message||'Search unavailable.',results:[],searched,few:!0}))}
  }
}
async function handleThumb(req,res,url){
  const id=url.searchParams.get('id')||'';
  if(!/^[A-Za-z0-9_-]{11}$/.test(id)){res.writeHead(400);res.end('Invalid video ID.');return}
  try{
    const response=await fetch('https://i.ytimg.com/vi/'+id+'/mqdefault.jpg',{signal:AbortSignal.timeout(10000)});
    if(!response.ok){res.writeHead(response.status);res.end('Thumbnail unavailable.');return}
    const data=Buffer.from(await response.arrayBuffer());
    res.writeHead(200,{'Content-Type':response.headers.get('content-type')||'image/jpeg','Content-Length':data.length,'Cache-Control':'public, max-age=86400'});
    res.end(data);
  }catch{if(!res.headersSent){res.writeHead(502);res.end('Thumbnail unavailable.')}}
}
async function convertAudio(req,res){
  let dir;
  try{
    dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'music-mp3-'));
    const input=path.join(dir,'input'),output=path.join(dir,'output.mp3');
    const file=await fs.promises.open(input,'w');
    let size=0;
    try{
      for await(const chunk of req){
        size+=chunk.length;
        if(size>512*1024*1024)throw Error('Audio exceeds the 512 MB limit.');
        await file.write(chunk);
      }
    }finally{await file.close()}
    await new Promise((resolve,reject)=>{
      const proc=spawn(FFMPEG_BIN,['-hide_banner','-loglevel','error','-y','-i',input,'-map','0:a:0','-vn','-c:a','libmp3lame','-b:a','320k','-compression_level','0','-id3v2_version','3',output],{stdio:['ignore','ignore','pipe'],windowsHide:true});
      proc.stderr.resume();
      proc.on('error',()=>reject(Error('FFmpeg is required for MP3 conversion. Install via: winget install Gyan.FFmpeg')));
      proc.on('close',code=>code===0?resolve():reject(Error('Could not convert this audio file.')));
    });
    const data=await fs.promises.readFile(output);
    res.writeHead(200,{...corsHeaders(req),'Content-Type':'audio/mpeg','Content-Length':data.length,'Content-Disposition':'attachment; filename="track.mp3"'});res.end(data);
  }catch(err){if(!res.headersSent){res.writeHead(400,{...corsHeaders(req),'Content-Type':'text/plain; charset=utf-8'});res.end(err.message)}}
  finally{if(dir)await fs.promises.rm(dir,{recursive:true,force:true}).catch(()=>{})}
}
async function youtubeMp3(req,res){
  let dir;
  try{
    let body='';
    for await(const chunk of req){body+=chunk;if(body.length>200)throw Error('Invalid request.')}
    const {id}=JSON.parse(body);
    if(typeof id!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(id))throw Error('Invalid YouTube video ID.');
    dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'music-youtube-'));
    await new Promise((resolve,reject)=>{
      const args=['--ignore-config','--no-playlist','--no-progress','--no-warnings','--js-runtimes','node',...(FFMPEG_DIR?['--ffmpeg-location',FFMPEG_DIR]:[]),'-f','bestaudio/best','-x','--audio-format','mp3','--audio-quality','320K','-o',path.join(dir,'track.%(ext)s'),'--','https://www.youtube.com/watch?v='+id];
      const proc=spawn(YTDLP_BIN,args,{stdio:['ignore','ignore','pipe'],windowsHide:true});
      proc.stderr.resume();
      const timeout=setTimeout(()=>{proc.kill();reject(Error('Download timed out.'))},300000);
      proc.on('error',()=>{clearTimeout(timeout);reject(Error('yt-dlp is required for YouTube MP3 downloads. Install via: winget install yt-dlp.yt-dlp Gyan.FFmpeg'))});
      proc.on('close',code=>{clearTimeout(timeout);code===0?resolve():reject(Error('YouTube download failed or is unavailable.'))});
    });
    const data=await fs.promises.readFile(path.join(dir,'track.mp3'));
    res.writeHead(200,{...corsHeaders(req),'Content-Type':'audio/mpeg','Content-Length':data.length,'Content-Disposition':'attachment; filename="'+id+'.mp3"'});res.end(data);
  }catch(err){if(!res.headersSent){res.writeHead(400,{...corsHeaders(req),'Content-Type':'text/plain; charset=utf-8'});res.end(err.message)}}
  finally{if(dir)await fs.promises.rm(dir,{recursive:true,force:true}).catch(()=>{})}
}
function createAppServer(){
  return http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(req.method==='OPTIONS'){
    res.writeHead(204,corsHeaders(req));res.end();return;
  }
  if(req.method==='GET'&&url.pathname==='/api/system/capabilities'){
    (async()=>{
      const [ytDlp,ffmpeg]=await Promise.all([checkBin(YTDLP_BIN),checkFfmpeg(FFMPEG_BIN)]);
      res.writeHead(200,{...corsHeaders(req),'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
      res.end(JSON.stringify({platform:process.platform,ytDlp,ffmpeg,streamReady:ytDlp,mp3Ready:ytDlp&&ffmpeg,lanMode:bindHost==='0.0.0.0',version:'1.0.3'}));
    })();return;
  }
  if(req.method==='GET'&&url.pathname==='/spotify-oembed'){
    const type=url.searchParams.get('type'),id=url.searchParams.get('id');
    if(!['album','track','playlist'].includes(type)||!/^\w{22}$/.test(id||'')){
      res.writeHead(400,corsHeaders(req));res.end('Invalid Spotify link.');return;
    }
    (async()=>{
      try{
        const target='https://open.spotify.com/'+type+'/'+id;
        const response=await fetch('https://open.spotify.com/oembed?'+new URLSearchParams({url:target}),{signal:AbortSignal.timeout(15000)});
        if(!response.ok){res.writeHead(response.status,corsHeaders(req));res.end('Spotify could not find this link.');return}
        const data=await response.json();
        res.writeHead(200,{...corsHeaders(req),'Content-Type':'application/json'});res.end(JSON.stringify({title:data.title,art:data.thumbnail_url}));
      }catch{res.writeHead(502,corsHeaders(req));res.end('Spotify is temporarily unavailable.')}
    })();return;
  }
  if(req.method==='GET'&&url.pathname==='/api/spotify/import'){handleSpotifyImport(req,res,url);return}
  if(req.method==='GET'&&url.pathname==='/api/music/search'){handleSearch(req,res,url);return}
  if(req.method==='GET'&&url.pathname==='/api/music/suggest'){handleSuggest(req,res,url);return}
  if(req.method==='GET'&&url.pathname==='/api/music/alt'){handleAlt(req,res,url);return}
  if((req.method==='GET'||req.method==='HEAD')&&url.pathname==='/api/music/stream'){handleStream(req,res,url);return}
  if(req.method==='GET'&&url.pathname==='/api/music/thumb'){handleThumb(req,res,url);return}
  if(req.method==='POST'&&url.pathname==='/convert'){convertAudio(req,res);return}
  if(req.method==='POST'&&url.pathname==='/youtube-mp3'){youtubeMp3(req,res);return}
  const entry=files[url.pathname];
  if(!entry){res.writeHead(404);res.end('Not found');return}
  fs.readFile(path.join(__dirname,entry[0]),(err,data)=>{
    if(err){res.writeHead(500);res.end('Unable to load file');return}
    res.writeHead(200,{'Content-Type':entry[1]});res.end(data);
  });
  });
}
function startServer(listenPort=port){
  return new Promise((resolve,reject)=>{
    const server=createAppServer();
    server.on('error',reject);
    server.listen(listenPort,bindHost,()=>{
      const addr=server.address();
      const actualPort=typeof addr==='object'&&addr?addr.port:listenPort;
      console.log('axvolun is running at http://localhost:'+actualPort+(bindHost==='0.0.0.0'?' (LAN enabled)':''));
      resolve({server,port:actualPort});
    });
  });
}
if(require.main===module){startServer(port)}
module.exports={startServer,createAppServer};
