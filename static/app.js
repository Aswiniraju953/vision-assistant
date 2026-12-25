const $=i=>document.getElementById(i);
{let h='';for(const [y,r,sp] of [[284,5,46],[362,8,66],[462,11,92]])for(let x=200-sp*5;x<=200+sp*5;x+=sp)h+=`<ellipse cx="${x+sp/2}" cy="${y}" rx="${r*1.5}" ry="${r*.8}"/>`;$('dots').innerHTML=h}

/* ---------- settings ---------- */
const S={name:'',rate:'1',auto:true,reader:false,met:false};
try{Object.assign(S,JSON.parse(localStorage.getItem('vision')||'{}'))}catch{}
const save=()=>{try{localStorage.setItem('vision',JSON.stringify(S))}catch{}};
const paint=()=>{$('name').value=S.name;$('rate').value=S.rate;$('auto').checked=S.auto;$('reader').checked=S.reader};
paint();
$('name').oninput=e=>{S.name=e.target.value.trim();save()};
$('rate').onchange=e=>{S.rate=e.target.value;save()};
$('auto').onchange=e=>{S.auto=e.target.checked;save()};
$('reader').onchange=e=>{S.reader=e.target.checked;save()};

/* ---------- state ---------- */
const LABEL={off:'Tap to start',starting:'Starting',ready:'Tap to ask',listening:'Listening',looking:'Looking',speaking:'Tap to stop'};
let state='off',turn=0,stream=null,photo=null,last='',history=[],rec=null,abort=null,hiddenAt=0;
const setState=(s,text)=>{state=s;$('stage').dataset.s=s;$('state').textContent=LABEL[s];if(text!=null){$('said').textContent=text;$('said').scrollTop=0}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- short sounds, so silence never means "is it broken?" ---------- */
let ac;
const beep=(f,d=.12)=>{try{ac??=new AudioContext();ac.resume();const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.frequency.value=f;g.gain.setValueAtTime(.16,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)}catch{}};

/* ---------- speaking: one sentence at a time, so the first is heard early ---------- */
const synth=window.speechSynthesis;let cur=null,cut=null;
const viaSynth=text=>new Promise(done=>{
  const u=cur=new SpeechSynthesisUtterance(text);u.lang='en-IN';u.rate=+S.rate;
  let began=false,over=false;const end=ok=>{if(over)return;over=true;clearTimeout(a);clearTimeout(b);done(ok)};
  const a=setTimeout(()=>{if(!began){synth.cancel();end(false)}},3000);
  const b=setTimeout(()=>end(true),8000+text.length*140/+S.rate);
  u.onstart=()=>began=true;u.onend=()=>end(true);u.onerror=()=>end(false);cut=()=>end(true);
  synth.speak(u);
});
const speakOne=text=>synth?viaSynth(text):Promise.resolve();
const hush=()=>{synth?.cancel();cut?.();cut=null;};
const speaker=my=>{
  let chain=Promise.resolve();
  return{add(t){t=t.trim();if(!t)return;
      if(S.reader){const p=document.createElement('p');p.textContent=t;$('live').append(p);return}
      chain=chain.then(()=>my===turn?speakOne(t,my):0)},
    done:()=>chain};
};
const say=async(text,after='ready')=>{
  const my=++turn;hush();$('live').textContent='';last=text;setState('speaking',text);
  const v=speaker(my);(text.match(/[^.!?]+[.!?]*\s*/g)||[text]).forEach(v.add);await v.done();
  if(my===turn)setState(after);
  return my===turn;
};

/* ---------- camera ---------- */
const openCam=async()=>{
  if(stream?.active)return true;
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}});
    $('cam').srcObject=stream;$('cam').hidden=false;$('art').style.display='none';$('shot').hidden=true;$('pick').hidden=true;photo=null;
    await $('cam').play().catch(()=>{});return true;
  }catch{$('pick').hidden=false;return false}
};
const closeCam=()=>{stream?.getTracks().forEach(t=>t.stop());stream=null;$('cam').srcObject=null;$('cam').hidden=true;if(!photo)$('art').style.display=''};
const draw=(src,w,h)=>{const k=Math.min(1,1024/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);c.getContext('2d').drawImage(src,0,0,c.width,c.height);return c};
const toBlob=c=>new Promise(r=>c.toBlob(r,'image/jpeg',.82));
const light=c=>{const t=document.createElement('canvas');t.width=t.height=16;const x=t.getContext('2d');x.drawImage(c,0,0,16,16);const d=x.getImageData(0,0,16,16).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i]+d[i+1]+d[i+2];return s/768};
const grab=async()=>{
  if(stream?.active){const v=$('cam');for(let i=0;i<30&&!v.videoWidth;i++)await wait(100);
    if(v.videoWidth){const c=draw(v,v.videoWidth,v.videoHeight);return{blob:await toBlob(c),dark:light(c)<10}}}
  return photo?{blob:photo,dark:false}:null;
};
$('photo').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const b=await createImageBitmap(f);photo=await toBlob(draw(b,b.width,b.height))}catch{say('I could not open that photo. Please take another one.');return}
  $('shot').src=URL.createObjectURL(photo);$('shot').hidden=false;$('art').style.display='none';history=[];ask('What is around me right now?');
};

/* ---------- greeting ---------- */
const hello=()=>{const h=new Date().getHours();return `Good ${h<4?'evening':h<12?'morning':h<17?'afternoon':'evening'}${S.name?', '+S.name:''}.`};
const start=async()=>{
  setState('starting','Opening the camera.');beep(520);
  const camP=openCam();const first=!S.met;
  const t0=turn;await Promise.race([camP,wait(1500)]);if(turn!==t0)return;
  const text=hello()+' Welcome to Vision Assistant.'+(first?' I can describe what is around you, but I can make mistakes. Keep using your cane, guide dog or guide, and do not use me to cross a road.':'');
  const ok=await say(text,'starting');if(!ok)return;
  const cam=await camP;if(state!=='starting')return;
  if(cam){S.met=true;save();if(await say('The camera is on. Hold the phone upright at chest height, facing forward. What would you like to know?')&&S.auto&&!S.reader)listen(true)}
  else say('I cannot use the camera yet. If a permission message is showing, choose allow, then tap to start again. Or use the take a photo button near the bottom of the screen.','off');
};

/* ---------- listening ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const NOVOICE='I cannot use the microphone here. Please use the three question buttons near the bottom of the screen, or type a question.';
let deaf=!SR;
const unhear=()=>{const r=rec;rec=null;try{r?.abort()}catch{}};
const listen=auto=>{
  if(deaf){say(NOVOICE);return}
  const my=++turn;hush();unhear();
  const r=rec=new SR();r.lang='en-IN';r.interimResults=true;r.continuous=false;
  let text='',err='';
  r.onresult=e=>{text=[...e.results].map(x=>x[0].transcript).join(' ').trim();if(my===turn)$('said').textContent=text};
  r.onerror=e=>err=e.error;
  r.onend=()=>{
    if(my!==turn)return;rec=null;
    if(text)return ask(text);
    if(err==='not-allowed'||err==='service-not-allowed'){deaf=true;say(NOVOICE+' If a permission message is showing, choose allow.');return}
    if(err==='audio-capture'||err==='network'){say(err==='network'?'Voice input needs the internet, and I cannot reach it.':'I cannot find a microphone.');return}
    if(auto){beep(300);setState('ready')}else say('I did not hear anything. Tap and try again.');
  };
  setState('listening',auto?null:'Ask your question now.');beep(880);
  try{r.start()}catch{rec=null;setState('ready')}
};

/* ---------- things it answers by itself ---------- */
const RATES=['0.8','1','1.3','1.7'];
const local=q=>{
  const t=q.toLowerCase().replace(/[.,!?]/g,'').trim();let m;
  if(/^(stop|be quiet|quiet|cancel|thank you|thanks|goodbye|bye)$/.test(t))return{quiet:1};
  if(/^(repeat|repeat that|say (that|it) again|again)$/.test(t))return{say:last||'There is nothing to repeat yet.',keep:1};
  if(/^(speak )?(faster|slower)$/.test(t)){const i=RATES.indexOf(S.rate)+(t.endsWith('faster')?1:-1);if(!RATES[i])return{say:'That is my limit.'};S.rate=RATES[i];save();paint();return{say:'Okay, this is my new speed.'}}
  if(/^what('?s| is)?( the)? time( is it)?( now)?$/.test(t))return{say:'It is '+new Date().toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'})+'.'};
  if(/^(hello|hi|good (morning|afternoon|evening))$/.test(t))return{say:hello()+' What would you like to know?'};
  if(/^help( me use this)?$/.test(t))return{say:'Tap the picture, wait for the sound, then ask. You can say, what is around me, is my path clear, read the text, or where is the door. Say repeat to hear an answer again. Tap while I am speaking to stop me.'};
  if(m=q.match(/^my name is ([\p{L}\p{M} .'-]{1,40})$/iu)){S.name=m[1].replace(/[. ]+$/,'');save();paint();return{say:`Nice to meet you, ${S.name}.`}}
};

/* ---------- asking about the picture ---------- */
// Sends the question and picture to server.py. The answer arrives in small pieces.
const askServer=async(q,blob,signal,onText)=>{
  const f=new FormData();f.append('question',q);f.append('history',JSON.stringify(history));f.append('image',blob,'view.jpg');
  let r;try{r=await fetch('/ask',{method:'POST',body:f,signal})}catch(e){throw{code:signal.aborted?'stopped':'no_server'}}
  if(!r.ok)throw{code:(await r.json().catch(()=>({}))).code};
  const rd=r.body.getReader(),dec=new TextDecoder();let text='';
  for(;;){const{done,value}=await rd.read();if(done)break;text+=dec.decode(value,{stream:true});
    if(text.includes('\u0000'))throw{code:'broken'};onText(text)}
  return text;
};
const ask=async q=>{
  const l=local(q);
  if(l){unhear();if(l.quiet){turn++;hush();abort?.abort();setState('ready','Tap anywhere on the picture when you need me.');return}
    const keep=last;if(await say(l.say)&&S.auto&&!S.reader&&!deaf)listen(true);if(!l.keep&&keep)last=keep;return}
  const my=++turn;hush();unhear();abort?.abort();$('live').textContent='';
  setState('looking','“'+q+'”');beep(660);
  if(!stream?.active&&!photo){if(!await openCam()){if(my===turn)say('I have no picture to look at. Use the take a photo button near the bottom of the screen.');return}await wait(500)}
  if(my!==turn)return;
  const pic=await grab();if(my!==turn)return;
  if(!pic){say('The camera did not give me a picture. Please try again.');return}
  if(pic.dark){say('The picture is almost completely black. Something may be covering the camera, or the lights are off. Please check and ask again.');return}
  if(!navigator.onLine){say('There is no internet connection, so I cannot look right now.');return}
  const tick=setInterval(()=>my===turn&&state==='looking'?beep(440,.06):clearInterval(tick),1600);
  const slow=setTimeout(()=>{if(my===turn&&state==='looking'&&!S.reader)speakOne('Still looking.',my)},9000);
  const ctl=abort=new AbortController();const v=speaker(my);let used=0;
  const feed=(full,end)=>{
    if(my!==turn)return;
    if(state==='looking'){clearTimeout(slow);setState('speaking','')}
    $('said').textContent=full;
    const rest=full.slice(used),re=/[^.!?]*[.!?]+(?=\s)/g;let m,n=0;
    while(m=re.exec(rest)){v.add(m[0]);n=re.lastIndex}
    used+=n;if(end){v.add(full.slice(used));used=full.length}
  };
  try{
    const full=await askServer(q,pic.blob,ctl.signal,t=>feed(t));
    if(my!==turn)return;
    const text=full.replace(/[*#_`]/g,'').trim();
    if(!text)throw{code:'empty'};
    used?feed(full,true):feed(text,true);
    last=text;history=[...history,{role:'user',content:q},{role:'assistant',content:text}].slice(-6);
    await v.done();if(my!==turn)return;
    setState('ready');if(S.auto&&!S.reader&&!deaf)listen(true);
  }catch(e){
    if(my!==turn)return;
    say(e?.code==='no_key'?'The Claude key is missing or wrong. Please check the dot env file.':e?.code==='no_server'?'I cannot reach the Vision Assistant server. Check that it is running.':e?.code==='day_limit'?'Vision Assistant has reached its limit of questions for today. Please try again tomorrow.':e?.code==='person_limit'?'You have reached the limit of questions for this hour. Please try again later.':e?.code==='rate_limited'?'Too many questions in a short time. Please wait a minute and ask again.':'Something went wrong and I could not finish looking. Please ask again.');
  }finally{clearInterval(tick);clearTimeout(slow)}
};

/* ---------- controls ---------- */
$('big').onclick=()=>{
  if(state==='off')start();
  else if(state==='ready')listen(false);
  else if(state==='listening'){try{rec?.stop()}catch{}}
  else if(state==='speaking'||state==='looking'){turn++;hush();abort?.abort();beep(300);setState('ready')}
};
document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>ask(b.dataset.q));
$('form').onsubmit=e=>{e.preventDefault();const q=$('q').value.trim();if(q){$('q').value='';ask(q)}};

/* Phone locked: release camera and mic. Unlocked with this page still open: greet again. */
document.addEventListener('visibilitychange',async()=>{
  if(document.hidden){if(state==='off')return;hiddenAt=Date.now();turn++;hush();unhear();abort?.abort();closeCam();setState('ready');return}
  if(!hiddenAt||state==='off')return;
  const away=Date.now()-hiddenAt;hiddenAt=0;const t0=turn;
  const cam=await openCam();if(turn!==t0||document.hidden)return;
  const ready=cam?'The camera is on.':'The camera is not on. Tap and ask, and I will try to open it.';
  if(await say(away>3e4?`${hello()} ${ready} What would you like to know?`:ready)&&cam&&S.auto&&!S.reader&&!deaf)listen(true);
});

/* ---------- installing on the phone ---------- */
navigator.serviceWorker?.register('/sw.js').catch(()=>{});
let install=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e;$('install').hidden=false});
addEventListener('appinstalled',()=>{$('install').hidden=true;say('Vision Assistant is now installed on this phone.',state==='off'?'off':'ready')});
$('install').onclick=async()=>{if(!install)return;install.prompt();await install.userChoice;install=null;$('install').hidden=true};
