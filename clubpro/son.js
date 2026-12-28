/* Son : vrais enregistrements de tribunes, mélangés en direct. La rumeur suit le danger, les chants reviennent dans les temps calmes,
   chaque choc de ballon est placé dans l'espace et renvoyé par les tribunes. Entrées : son.play(nom), son.at(nom,x,z), son.update(). */
let ac=null,B={},out=null,echo=null,amb=null,ten=null,chG=null,ready=false,chant=null,nextC=9,last=-1,raw=null,clap=0;
const cl=(v,a,b)=>v<a?a:v>b?b:v,rnd=(a,b)=>a+Math.random()*(b-a);
export const son={mute:false,log:null,get ok(){return ready;},
  preload(){raw=raw||fetch('sons.json').then(r=>r.json()).then(async j=>{const X=window.OfflineAudioContext||window.webkitOfflineAudioContext,o=new X(1,32000,32000);for(const [k,v] of Object.entries(j)){const s=atob(v),y=new Uint8Array(s.length);for(let i=0;i<s.length;i++)y[i]=s.charCodeAt(i);B[k]=await new Promise((a,b)=>{const p=o.decodeAudioData(y.buffer,a,b);if(p&&p.catch)p.catch(b);});await new Promise(r=>setTimeout(r,8));}return true;}).catch(e=>{console.warn('son',e&&e.message);return null;});},
  start(){
    try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume();}catch(e){return;}
    if(out)return;const cp=ac.createDynamicsCompressor();cp.threshold.value=-14;cp.ratio.value=3.5;cp.attack.value=.006;cp.release.value=.22;out=ac.createGain();out.gain.value=1.15;out.connect(cp);cp.connect(ac.destination);
    const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2300;echo=ac.createGain();echo.gain.value=.5;const mg=ac.createChannelMerger(2);echo.connect(lp);
    for(const [t,g,c] of[[.071,.5,0],[.104,.44,1],[.163,.34,1],[.219,.27,0]]){const d=ac.createDelay(.4),q=ac.createGain();d.delayTime.value=t;q.gain.value=g;lp.connect(d);d.connect(q);q.connect(mg,0,c);const f=ac.createGain();f.gain.value=.3;d.connect(f);f.connect(d);}mg.connect(out);
    this.preload();raw.then(ok=>{if(!ok)return;
      amb=this.loop('amb');ten=this.loop('tension');chG=ac.createGain();chG.gain.value=.8;chG.connect(out);ready=true;}).catch(e=>console.warn('son',e.message));
  },
  veille(v){if(ac)(v?ac.suspend():ac.resume()).catch(()=>{});},get ctx(){return ac;},get bus(){return out;},
  loop(k){const s=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter();s.buffer=B[k];s.loop=true;s.loopStart=.12;s.loopEnd=.12+22;f.type='lowpass';f.frequency.value=6000;g.gain.value=0;s.connect(f);f.connect(g);g.connect(out);s.start(0,rnd(.2,20));return {g:g.gain,f:f.frequency};},
  play(k,o={}){if(this.log)this.log.push([k,o.v??1]);if(!ready||!B[k]||this.mute)return null;const s=ac.createBufferSource(),g=ac.createGain(),t=ac.currentTime+(o.d||0);s.buffer=B[k];s.playbackRate.value=o.r||1;g.gain.setValueAtTime(o.v??1,t);let n=s;if(o.lp){const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=o.lp;n.connect(f);n=f;}n.connect(g);let e=g;if(o.pan!=null&&ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=cl(o.pan,-1,1);g.connect(p);e=p;}e.connect(o.to||out);if(o.e){const q=ac.createGain();q.gain.value=o.e;e.connect(q);q.connect(echo);}s.start(t);if(o.stop)s.stop(t+o.stop);return {s,g};},
  /* son du terrain : plus loin, donc plus faible, plus sourd, plus d'écho */
  cam:null,at(k,x,z,v=1,r=1){let pan=0,d=14;const c=this.cam;if(c){const e=c.matrixWorld.elements,dx=x-e[12],dy=.3-e[13],dz=z-e[14];d=Math.hypot(dx,dy,dz)||1;pan=(dx*e[0]+dz*e[2])/d*1.1;}const a=cl(11/(d+3),.16,1.15);return this.play(k,{v:v*a,r:r*rnd(.965,1.035),pan,lp:cl(16000-d*230,3800,16000),e:.16+.22*v*Math.sqrt(a)});},
  frappe(v,x,z){const k=v>16?'tir'+(Math.random()*3|0):'passe'+(Math.random()*4|0);this.at(k,x,z,cl(.32+v*.05,.35,1.5),v>16?1:cl(1.12-v*.008,.95,1.12));},
  sifflet(n){this.play(['sifc','sifc','sif2','siff'][n]||'sifl',{v:.42,e:.35,r:rnd(.985,1.015)});},
  foule(k,v=1,o={}){this.play(k,{v,...o});if(ready&&chant&&/but|ooh|boo/.test(k)&&v>.5){chant.gain.setTargetAtTime(0,ac.currentTime,.25);chant=null;nextC=rnd(9,16);}},
  /* danger 0-1, fièvre 0-1 ; menu : rumeur lointaine */
  update(dt,s){if(!ready)return;const t=ac.currentTime,m=this.mute?0:1,q=s.menu?.22:s.pause?.3:1;
    amb.g.setTargetAtTime(m*q*(1.05+.3*s.ex),t,.5);amb.f.setTargetAtTime(s.menu?1500:3200+4500*s.ex,t,.5);
    ten.g.setTargetAtTime(m*q*cl(s.danger*1.1+s.ex*.4-.12,0,1.25),t,s.danger>.5?.35:.9);ten.f.setTargetAtTime(1800+5500*s.danger,t,.4);
    if(s.menu||s.pause){if(chant){chant.gain.setTargetAtTime(0,t,.4);chant=null;}return;}
    nextC-=dt*(s.danger>.6?.25:1);if(nextC<=0){let i;do i=1+(Math.random()*6|0);while(i===last);last=i;const k='chant'+i,L=B[k].duration-1.9,n=L<7?3:2,pan=rnd(-.45,.45),v=rnd(.42,.72);const G=ac.createGain();G.connect(chG);chant=G;for(let j=0;j<n;j++){const c=this.play(k,{v:.001,d:j*L,pan,to:G});if(!c)break;const a=t+j*L;c.g.gain.setValueAtTime(j?v:.001,a);if(!j){c.g.gain.linearRampToValueAtTime(v,a+1.6);}}nextC=L*n+rnd(6,17);}
  }};
