const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const browser=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(p=>fs.existsSync(p));
if(!browser)throw Error('Chrome or Edge is required.');
const testPage=`<!doctype html><pre id="result">Pending</pre><iframe id="app" src="/"></iframe><script>
document.getElementById('app').onload=()=>{
  const d=document.getElementById('app').contentDocument,checks=[];
  const check=(ok,name)=>{if(!ok)throw Error(name);checks.push(name)};
  try{
    check(!d.getElementById('homeView').hidden,'Home view');
    check(d.querySelectorAll('#collectionGrid .collection-card').length===4,'Collection cards');
    d.querySelector('[data-view="discover"]').click();
    check(!d.getElementById('discoverView').hidden,'Discover navigation');
    d.getElementById('newPlaylist').click();
    check(!d.getElementById('libraryPanel').hidden,'Library navigation');
    d.getElementById('playlistName').value='Test mix';
    d.getElementById('playlistForm').requestSubmit();
    check(d.getElementById('playlists').textContent.includes('Test mix'),'Playlist creation');
    check(d.getElementById('sideLibrary').textContent.includes('Test mix'),'Sidebar update');
    d.getElementById('queueToggle').click();
    check(!d.getElementById('queuePanel').hidden,'Queue navigation');
    d.getElementById('brandHome').click();
    check(!d.getElementById('homeView').hidden,'Return home');
    document.getElementById('result').textContent='PASS: '+checks.join(', ');
  }catch(e){document.getElementById('result').textContent='FAIL: '+e.message}
};
</script>`;
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg'};
const allowed=new Set(['index.html','style.css','app.js','library.js','ui.js','assets/midnight-tides.jpg',...Array.from({length:8},(_,i)=>'assets/cover-'+i+'.jpg')]);
const server=http.createServer((req,res)=>{
  if(req.url==='/test'){res.setHeader('Content-Type','text/html');res.end(testPage);return}
  const name=req.url==='/'?'index.html':req.url.slice(1);
  if(!allowed.has(name)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',types[path.extname(name)]);fs.createReadStream(path.join(__dirname,name)).pipe(res);
});
server.listen(0,'127.0.0.1',()=>{
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'aureon-test-'));
  const proc=spawn(browser,['--headless=new','--disable-gpu','--user-data-dir='+profile,'--virtual-time-budget=5000','--dump-dom','http://127.0.0.1:'+server.address().port+'/test'],{windowsHide:true,stdio:['ignore','pipe','ignore']});
  let out='';proc.stdout.on('data',b=>out+=b);
  const timer=setTimeout(()=>proc.kill(),60000);
  proc.on('close',code=>{
    clearTimeout(timer);server.close();
    const result=out.match(/<pre id="result">([^<]*)<\/pre>/)?.[1]||'No test result';
    console.log(result);if(!result.startsWith('PASS:'))process.exitCode=1;
    try{fs.rmSync(profile,{recursive:true,force:true})}catch{}
  });
});
