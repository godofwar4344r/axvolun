const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const code=fs.readFileSync(__dirname+'/library.js','utf8');
function makeApp(fetcher){
  class Element{
    constructor(){this.value='';this.children=[];this.hidden=false;this.style={};this.classList={toggle(){}}}
    append(...x){this.children.push(...x)}
    replaceChildren(...x){this.children=x}
    addEventListener(){}
    scrollIntoView(){}
    setAttribute(){}
  }
  const elements=new Map(),storage=new Map();
  const context=vm.createContext({
    $:id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)},
    document:{createElement:()=>new Element()},
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
    crypto:{randomUUID},URL,URLSearchParams,Uint32Array,Uint8Array,DataView,TextEncoder,Blob,
    fetch:fetcher,console,setTimeout,clearTimeout,
    youtubeId:s=>new URL(s).searchParams.get('v'),
    loadTrack(){},stopMedia(){},trackRow:()=>new Element(),renderQueue(){},
    queue:[],index:-1,loadToken:0,mode:'audio',status(){},updateCover(){},originalLoadTrack(){},fileStore(){}
  });
  vm.runInContext(code,context);
  return {context,run:s=>vm.runInContext(s,context),elements};
}
test('Spotify album URLs, locale links and URIs are recognized',()=>{
  const app=makeApp(()=>{});
  for(const link of [
    'https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy?si=abc',
    'https://open.spotify.com/intl-en/album/4aawyAB9vmqN3uQ7FjRGTy',
    'spotify:album:4aawyAB9vmqN3uQ7FjRGTy'
  ]){
    app.context.link=link;
    const parsed=app.run('parseMusicLink(link)');
    assert.equal(parsed.kind,'album');assert.equal(parsed.id,'4aawyAB9vmqN3uQ7FjRGTy');
  }
});
test('Public Spotify playlist expands all individual tracks without a token',async()=>{
  const app=makeApp(async url=>{
    assert.match(url,/\/api\/spotify\/import/);
    return {ok:true,json:async()=>({title:'My Hits',art:'https://example.com/p.jpg',isPersonalized:false,empty:false,tracks:[
      {type:'spotify',spotifyId:'1111111111111111111111',title:'Song 1',artist:'Artist 1',seconds:200,source:'https://open.spotify.com/track/1111111111111111111111'},
      {type:'spotify',spotifyId:'2222222222222222222222',title:'Song 2',artist:'Artist 2',seconds:180,source:'https://open.spotify.com/track/2222222222222222222222'}
    ]})};
  });
  const n=await app.run("importMusic('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M')");
  assert.equal(n,2);
  assert.equal(app.run('playlists[0].tracks[0].type'),'spotify');
  assert.equal(app.run('playlists[0].tracks[1].title'),'Song 2');
});
test('Personalized empty Wrapped playlist explains the 10-second public copy fix',async()=>{
  const app=makeApp(async()=>({ok:true,json:async()=>({title:"Yash's Top Songs 2026",isPersonalized:true,empty:true,tracks:[]})}));
  await assert.rejects(
    app.run("importMusic('https://open.spotify.com/playlist/37i9dQZEVXgGkRWE5ujRhK?si=9e751d0f5049429e')"),
    /Add to other playlist/
  );
});
test('Album import falls back to official embed when public import API is unavailable',async()=>{
  const app=makeApp(async url=>{
    if(url.includes('/api/spotify/import'))return {ok:false};
    assert.match(url,/spotify-oembed/);
    return {ok:true,json:async()=>({title:'Test album',art:'https://example.com/cover.jpg'})};
  });
  await app.run("importMusic('https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy')");
  assert.equal(app.run('playlists[0].tracks[0].type'),'spotify-embed');
  app.run("queue.push({...playlists[0].tracks[0]})");
  await app.run('loadTrack(0)');
  assert.equal(app.run('mode'),'spotify-embed');
  const frame=app.elements.get('spotifyEmbed').children[0];
  assert.match(frame.src,/open\.spotify\.com\/embed\/album\/4aawyAB9vmqN3uQ7FjRGTy/);
});
test('Album import with a token expands paginated tracks',async()=>{
  const app=makeApp(async url=>{
    const data=url.includes('/tracks?')
      ?{total:2,items:[{type:'track',id:url.includes('offset=0')?'first':'second',name:'Song',artists:[{name:'Artist'}]}]}
      :{name:'Album',images:[]};
    return {ok:true,json:async()=>data};
  });
  app.context.$('spotifyToken').value='test-token';
  await app.run("importMusic('https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy')");
  assert.equal(app.run('playlists[0].tracks.length'),2);
});
test('Invalid links fail clearly',async()=>{
  const app=makeApp(()=>{});
  await assert.rejects(app.run("importMusic('https://example.com/album/4aawyAB9vmqN3uQ7FjRGTy')"),/supported/);
});
