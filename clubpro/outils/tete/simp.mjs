import {MeshoptSimplifier as S} from 'meshoptimizer';import fs from 'fs';
await S.ready;const b=fs.readFileSync('../tete_v1.bin'),n=b.readUInt32LE(0),H=JSON.parse(b.subarray(4,4+n)),B=b.buffer.slice(b.byteOffset+4+n,b.byteOffset+b.length);
const pos=Float32Array.from(new Int16Array(B,H.pos[0],H.pos[1]),x=>x/1000),pe=Uint32Array.from(new Uint16Array(B,H.idx.peau[0],H.idx.peau[1])),uv=Float32Array.from(new Uint16Array(B,H.uv[0],H.uv[1]),x=>x/65535);
console.log('peau',pe.length/3,'max y',Math.max(...pos.filter((_,i)=>i%3==1)));const ex=[];let bin=[Buffer.from(B)],off=B.byteLength;while(off%4){bin.push(Buffer.alloc(1));off++;}
const verr=new Uint8Array(pos.length/3);let nv=0;for(let i=0;i<verr.length;i++){const s=pos[i*3]>0?1:-1,d=Math.hypot(pos[i*3]-3.09*s,pos[i*3+1]-3.61,pos[i*3+2]-7.84);if(d<1.62&&pos[i*3+2]>8){verr[i]=1;nv++;}}console.log('verrou',nv);
for(const [k,t] of[['moy',9000],['bas',3600]]){const [i,e]=S.simplifyWithAttributes(pe,pos,3,uv,2,[.6,.6],k==='bas'?verr:null,t*3,1,[]);console.log(k,i.length/3,e);const u=Uint16Array.from(i);H.idx[k]=[off,u.length,'u16'];const q=Buffer.from(u.buffer);bin.push(q);off+=q.length;while(off%4){bin.push(Buffer.alloc(1));off++;}}
let h=Buffer.from(JSON.stringify(H));while(h.length%4)h=Buffer.concat([h,Buffer.from(' ')]);const l=Buffer.alloc(4);l.writeUInt32LE(h.length);fs.writeFileSync('../tete2.bin',Buffer.concat([l,h,...bin]));
