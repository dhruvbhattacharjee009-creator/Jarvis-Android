"use client";
import {useEffect,useRef,useState} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
const starter=[{role:"assistant",content:"Hello. I'm JARVIS. What would you like to work on today?"}];
const suggestions=[["⌕","Research a topic","Explore a subject and understand the key ideas."],["⌘","Write or create","Draft, plan, code, or develop an idea."],["⌁","Solve a problem","Break a complex problem into clear steps."],["▤","Learn something","Get a structured explanation at your level."]];
export default function Home(){
 const [chats,setChats]=useState([]),[active,setActive]=useState(""),[messages,setMessages]=useState(starter),[input,setInput]=useState(""),[busy,setBusy]=useState(false),[listening,setListening]=useState(false),[sidebar,setSidebar]=useState(true);
 const feed=useRef(null),rec=useRef(null);
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem("jarvis-chats")||"[]");if(saved.length){setChats(saved);setActive(saved[0].id);setMessages(saved[0].messages)}}catch{}},[]);
 useEffect(()=>{if(chats.length)localStorage.setItem("jarvis-chats",JSON.stringify(chats))},[chats]);
 useEffect(()=>{feed.current?.scrollTo({top:feed.current.scrollHeight,behavior:"smooth"})},[messages,busy]);
 function newChat(){setActive("");setMessages(starter);setInput("")}
 function choose(c){setActive(c.id);setMessages(c.messages)}
 async function send(value=input){
  const q=value.trim();if(!q||busy)return;
  const userMsg={role:"user",content:q};
  const id=active||crypto.randomUUID();
  const next=[...messages,userMsg,{role:"assistant",content:""}];
  setMessages(next);setInput("");setBusy(true);setActive(id);
  let answer="";
  const save=(content)=>{
   const updated=[...next.slice(0,-1),{role:"assistant",content}];
   setMessages(updated);
   setChats(old=>[{id,title:q.slice(0,42),messages:updated,updatedAt:Date.now()},...old.filter(c=>c.id!==id)].slice(0,30));
  };
  try{
   const r=await fetch("/api/chat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({message:q,history:messages.slice(-10)})});
   if(!r.ok)throw new Error("Request failed ("+r.status+")");
   const type=r.headers.get("content-type")||"";
   if(!type.includes("text/event-stream")){
    const d=await r.json();answer=d.reply||d.error||"I couldn't complete that request.";save(answer);
   }else{
    if(!r.body)throw new Error("Streaming is unavailable in this browser.");
    const reader=r.body.getReader(),decoder=new TextDecoder();let buffer="";
    while(true){
     const {value,done}=await reader.read();
     if(done)break;
     buffer+=decoder.decode(value,{stream:true});
     const events=buffer.split("\n\n");buffer=events.pop()||"";
     for(const raw of events){
      const line=raw.split("\n").find(part=>part.startsWith("data:"));
      if(!line)continue;
      const payload=line.slice(5).trim();
      if(payload==="[DONE]")continue;
      try{
       const data=JSON.parse(payload);
       if(data.error)answer+="\n\n"+data.error;
       if(typeof data.token==="string")answer+=data.token;
       save(answer);
      }catch{}
     }
    }
    if(!answer)answer="The provider returned an empty response.";
    save(answer);
   }
  }catch(error){
   answer=error.message==="Failed to fetch"?"I couldn't reach the assistant service. Please try again.":(error.message||"I couldn't complete that request.");
   save(answer);
  }finally{setBusy(false)}
 }
 function voice(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){alert("Speech recognition isn't available in this browser.");return}if(listening){rec.current?.stop();setListening(false);return}const r=new SR();rec.current=r;r.lang="en-IN";r.onresult=e=>send(e.results[0][0].transcript);r.onend=()=>setListening(false);r.onerror=()=>setListening(false);r.start();setListening(true)}
 const welcome=messages.length===1&&!active;
 return <main className="app-shell">
 {sidebar&&<aside className="sidebar"><div className="side-brand"><div className="brand-mark">J</div><span>JARVIS<small>PERSONAL AI</small></span><button className="icon-button side-close" onClick={()=>setSidebar(false)}>‹</button></div><button className="new-chat" onClick={newChat}><b>＋</b> New chat</button><button className="side-link">⌕ <span>Search chats</span><kbd>⌘ K</kbd></button><div className="side-label">WORKSPACE</div><button className="side-link">▦ <span>Explore capabilities</span></button><button className="side-link">▤ <span>Saved</span></button><div className="history-label">RECENT</div><div className="history-list">{chats.map(c=><button key={c.id} className={"history-item "+(active===c.id?"active":"")} onClick={()=>choose(c)}>{c.title}</button>)}</div><div className="side-bottom"><div className="profile-avatar">D</div><div className="profile-copy">Operator<small>Personal workspace</small></div><button className="icon-button">•••</button></div></aside>}
 <section className="main-panel"><header className="topbar"><div className="top-left"><button className="icon-button menu-toggle" onClick={()=>setSidebar(!sidebar)}>☰</button><span className="crumb">JARVIS <span>/</span> {active?"Conversation":"New conversation"}</span></div><div className="top-right"><span className="model-pill"><i/> Assistant <span>⌄</span></span><button className="icon-button">⋯</button></div></header>
 <div className="conversation" ref={feed}>{welcome?<div className="welcome"><div className="welcome-symbol"><span>J</span></div><div className="eyebrow">YOUR PERSONAL ASSISTANT</div><h1>What can I help you with?</h1><p>Think through ideas, solve problems, create things, or simply ask.</p><div className="suggestions">{suggestions.map(([icon,title,desc])=><button key={title} className="suggestion" onClick={()=>setInput(title+": ")}><span className="suggestion-icon">{icon}</span><b>{title}</b><small>{desc}</small><span className="suggestion-arrow">↗</span></button>)}</div></div>:<div className="message-list">{messages.map((m,i)=><div className={"message-row "+m.role} key={i}>{m.role==="assistant"?<div className="assistant-avatar">J</div>:null}<div className="message-content"><div className="message-author">{m.role==="assistant"?"JARVIS":"You"}</div><div className="message-text"><ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown></div></div></div>)}{busy&&<div className="message-row assistant"><div className="assistant-avatar">J</div><div className="message-content"><div className="message-author">JARVIS</div><div className="typing"><i/><i/><i/></div></div></div>}</div>}</div>
 <div className="composer-wrap"><form className="composer" onSubmit={e=>{e.preventDefault();send()}}><textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send()}}} placeholder="Message JARVIS…" rows={1}/><div className="composer-tools"><div className="tool-left"><button type="button" className="tool-button" title="Attachments (coming soon)" onClick={()=>alert("File attachments are not enabled yet.")}>＋ <span>Attach</span></button><button type="button" className="tool-button" title="Tools (coming soon)">⌘ <span>Tools</span></button></div><div className="tool-right"><button type="button" className={"voice-button "+(listening?"recording":"")} onClick={voice} title="Voice input">⌁</button><button className="send-button" disabled={!input.trim()||busy} aria-label="Send message">↑</button></div></div></form><div className="disclaimer">JARVIS can make mistakes. Verify important information.</div></div>
 </section></main>
}