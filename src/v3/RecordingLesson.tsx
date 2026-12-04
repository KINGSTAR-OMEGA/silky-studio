import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import type { Scene } from "./project";

const src = (name: string) => staticFile("screen-recording/" + name);
const smooth = (s: number, a: number, b: number) => {
  const p = Math.min(1, Math.max(0, (s-a)/(b-a)));
  return p*p*(3-2*p);
};
const cream = "#f8f6ef", ink = "#292922", orange = "#ae5037";
const full: React.CSSProperties = {position:"absolute",inset:0,overflow:"hidden"};
type Props = {sc: Scene};

export function RecordingPreview({sc}: Props) {
  const s = useCurrentFrame()/30, c=sc.cues;
  const starts=[c.raw,c.check,c.mark,c.zoom,c.inspect,c.late,c.sync,c.final,c.close];
  const active=starts.filter(a=>a<=s).pop();
  const t=active===undefined ? 0 : s-active;
  const pos=smooth(t,10/30,47/30);
  const pressed=t>=1.6;
  const cropped=smooth(s,c.cropStart,c.cropStart+1.4);
  const moving=s>=c.zoom;
  const push=moving ? smooth(t,.07,1.25)*(1-smooth(t,2,3.35)):0;
  const zoom=1+.71*cropped+.98*push;
  const x=960-185*push, y=540-78*push;
  const mark=s>=c.boundary && s<c.cropStart;
  return <div style={{...full,background:"#16181c"}}>
    <div style={{position:"absolute",width:1920,height:1080,left:"50%",top:"50%",transformOrigin:"0 0",transform:`scale(${.76*zoom}) translate(${-x}px,${-y}px)`}}>
      <Img src={src(pressed?"after.jpg":"before.jpg")} style={{width:1920,height:1080}}/>
      {mark && <div style={{position:"absolute",left:436,top:248,width:1048,height:584,border:"4px solid #f2c45e",opacity:smooth(s,c.boundary,c.boundary+.6),borderRadius:4}}/>}
      <svg width="32" height="38" viewBox="0 0 32 38" style={{position:"absolute",left:1340+(552-1340)*pos,top:730+(368-730)*pos,filter:"drop-shadow(0 2px 3px #0008)"}}><path d="M2 1 L5 28 L12 20 L18 32 L23 29 L17 18 L29 17 Z" fill="#18191a" stroke="white" strokeWidth="2"/></svg>
    </div>
    {s>=c.mark && s<c.mark+7.4 && <div style={{position:"absolute",bottom:18,right:20,background:"#181a20",color:"white",padding:"8px 16px",font:"22px Consolas"}}>00:01.60 · frame 48</div>}
  </div>;
}

export function RecordingFiles({sc}:Props){
  const s=useCurrentFrame()/30;
  const audio=s>=sc.cues.soundFile-1;
  return <div style={{...full,display:"flex",background:"#fafafa",color:ink,fontFamily:"Segoe UI, sans-serif"}}>
    <div style={{width:"20%",background:"#eae9e7",padding:"50px 28px",fontSize:23,color:"#6c6b69",lineHeight:2}}><b>Favorites</b><br/>Recents<br/>Desktop<br/>Documents<br/><br/><b>Project</b><br/>Public</div>
    <div style={{padding:"38px 45px",flex:1}}><div style={{fontSize:21,color:"#777"}}>screen-recording　›　public</div><h2 style={{fontSize:44,margin:"24px 0"}}>Project files</h2>
    <div style={{display:"flex",gap:23}}><div style={{background:audio?"#eee":"#e4edff",borderRadius:15,padding:15,width:"60%"}}><Img src={src("before.jpg")} style={{width:"100%",borderRadius:7}}/><div style={{fontSize:27,marginTop:8}}>screen.mp4</div><small style={{fontSize:18}}>Movie · 1920 × 1080</small></div>
    {audio && <div style={{alignSelf:"start",padding:"28px 20px",background:"#e4edff",borderRadius:14,fontSize:26}}>♫　press.wav</div>}</div></div></div>;
}

export function RecordingPrompt({sc}:Props){
  const s=useCurrentFrame()/30,c=sc.cues;
  const motion=s>=c.promptZoom-1;
  const text=motion?"At 00:01.60, I select Test frame. Start a gentle zoom just before that time. Settle as the pointer arrives, hold through the click, then ease back out to show the bottom of the window.":"Use screen.mp4 at its original speed. Crop around the render window and keep the entire window visible.";
  const start=motion?c.promptZoom:c.promptCrop;
  const n=Math.max(0,Math.min(text.length,Math.round((s-start)*text.length/(motion?10:7))));
  return <div style={{...full,background:cream,color:ink,display:"flex"}}>
    <aside style={{width:260,background:"#eeece3",padding:"38px 24px",fontSize:20,lineHeight:2.2,color:"#69685f"}}><b style={{color:ink}}>Claude Code</b><br/>Project history<br/><div style={{background:"#dedbcf",borderRadius:9,padding:"0 10px"}}>Screen recording</div></aside>
    <div style={{flex:1,padding:"48px 56px"}}><div style={{fontSize:19,color:"#726e62"}}>screen-recording　/　editing session</div><h2 style={{fontFamily:"Georgia",fontWeight:500,fontSize:48,margin:"34px 0 24px"}}>{motion?"Time the camera move":"Frame the recording"}</h2><div style={{border:"1px solid #cfccbf",background:"#fffefa",borderRadius:18,padding:25,minHeight:125,fontSize:31,lineHeight:1.48}}>{text.slice(0,n)}<span style={{color:orange}}>▏</span></div>
    {n===text.length && <p style={{fontSize:22,color:"#68675e"}}>↳　{motion?"Preview the move at normal speed.":"Preview the full render window."}</p>}</div></div>;
}

export function RecordingTimeline({sc}:Props){
  const s=useCurrentFrame()/30,c=sc.cues;
  const offset=100*(1-smooth(s,c.adjust,c.adjust+2));
  const wave=sc.wave??[];
  return <div style={{...full,padding:"38px 48px",background:"#192126",color:"#e8efed",fontFamily:"Segoe UI"}}>
    <div style={{fontSize:19,color:"#91a29d"}}>Audio editor · press.wav</div><h2 style={{fontSize:44,fontWeight:550,margin:"18px 0 24px"}}>Align the click</h2>
    <div style={{position:"relative",height:360,background:"repeating-linear-gradient(to right,#26353a 0px,#26353a 1px,transparent 1px,transparent 50px)",borderBlock:"1px solid #425253"}}>
      <div style={{position:"absolute",top:27,left:"43%",color:"#f3c96c",fontSize:22}}>00:01.60　·　pointer presses</div>
      <div style={{position:"absolute",left:"43%",height:"100%",width:3,background:"#f3c96c"}}/>
      <div style={{position:"absolute",top:110,left:`calc(43% + ${offset}px)`,width:360,height:125,background:"#254d4b",borderRadius:7,padding:12,boxSizing:"border-box",border:"1px solid #6dbab3"}}><div style={{fontSize:17}}>press.wav</div><svg viewBox="0 0 320 68" width="100%" height="68">{wave.map((v,i)=><line key={i} x1={i*320/wave.length} x2={i*320/wave.length} y1={34-32*v} y2={34+32*v} stroke="#8fdfcb" strokeWidth={2}/>)}</svg></div>
      <div style={{position:"absolute",bottom:18,left:14,fontSize:19,color:"#a5b8b4"}}>Screen recording　/　click track</div></div></div>;
}
