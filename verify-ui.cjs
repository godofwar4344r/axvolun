const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const candidates=[
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
];
const browser=candidates.find(p=>fs.existsSync(p));
if(!browser){console.error('No installed Chrome or Edge found.');process.exit(1)}
const out=path.join(__dirname,'output','playwright');
fs.mkdirSync(out,{recursive:true});
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'aureon-preview-'));
const proc=spawn(browser,['--headless=new','--disable-gpu','--hide-scrollbars','--window-size=1600,900','--user-data-dir='+profile,'--virtual-time-budget=3000','--screenshot='+path.join(out,'sapphire-noir.png'),'http://127.0.0.1:4173/'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
let errors='';proc.stderr.on('data',b=>{if(errors.length<3000)errors+=b});
const timer=setTimeout(()=>proc.kill(),45000);
proc.on('close',code=>{clearTimeout(timer);console.log('Browser exit:',code,'Screenshot:',fs.existsSync(path.join(out,'sapphire-noir.png')));if(code)console.log(errors);try{fs.rmSync(profile,{recursive:true,force:true})}catch{}});
