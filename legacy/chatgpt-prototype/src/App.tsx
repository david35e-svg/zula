import { useEffect, useRef, useState } from "react";
import { Activity, AudioLines, Bot, Check, ChevronDown, Clapperboard, Clock3, Cpu, Download, Film, FolderOpen, Image, Layers3, Mic2, MoreHorizontal, Music2, Pause, Play, Plus, Radio, Redo2, Scissors, Search, Settings2, Sparkles, Square, Undo2, UploadCloud, WandSparkles, Workflow, ZoomIn, ZoomOut } from "lucide-react";

declare global { interface Window { zulaDesktop?: { isDesktop: boolean; getBackendHealth: () => Promise<{ status?: string; service?: string }> } } }
type Media = { id:string; file:File; url:string; kind:"video"|"image"|"audio"; duration?:number };
const sections = [
  {label:"ראשי",icon:Layers3},{label:"עריכת וידאו",icon:Clapperboard},{label:"יצירת תמונות",icon:Image},
  {label:"עריכת סאונד",icon:AudioLines},{label:"קריינות ודיבוב",icon:Mic2},{label:"רדיו ופודקאסט",icon:Radio},
  {label:"סוכני AI",icon:Bot},{label:"אוטומציות",icon:Workflow},{label:"פרויקטים",icon:FolderOpen},{label:"הגדרות",icon:Settings2}
];
const time = (s:number) => "00:"+String(Math.floor(s/60)).padStart(2,"0")+":"+String(Math.floor(s%60)).padStart(2,"0");
function App(){
  const [active,setActive]=useState("עריכת וידאו");
  const [backendStatus,setBackendStatus]=useState("בודק חיבור");
  const [media,setMedia]=useState<Media[]>([]);
  const [selected,setSelected]=useState("");
  const [playing,setPlaying]=useState(false);
  const [task,setTask]=useState("שיפור וידאו אוטומטי");
  const [prompt,setPrompt]=useState("");
  const [project,setProject]=useState("פרויקט חדש");
  const [zoom,setZoom]=useState(1);
  const [playhead,setPlayhead]=useState(7);
  const videoRef=useRef<HTMLVideoElement>(null);
  const chosen=media.find(x=>x.id===selected) || media.find(x=>x.kind==="video") || media[0];
  const videos=media.filter(x=>x.kind==="video"), images=media.filter(x=>x.kind==="image"), audios=media.filter(x=>x.kind==="audio");
  useEffect(()=>()=>media.forEach(x=>URL.revokeObjectURL(x.url)),[]);
  useEffect(()=>{let alive=true; const check=async()=>{try{const result=window.zulaDesktop?.isDesktop?await window.zulaDesktop.getBackendHealth():await fetch("http://127.0.0.1:8765/api/health").then(r=>r.json()); if(alive)setBackendStatus(result.status==="ok"?"מחובר":"ממתין");}catch{if(alive)setBackendStatus("לא מחובר");}}; void check(); const timer=window.setInterval(check,5000); return()=>{alive=false;window.clearInterval(timer)};},[]);
  const addFiles=(list:FileList|null)=>{
    if(!list)return;
    const next=Array.from(list).filter(f=>/^(video|image|audio)\//.test(f.type)).map(file=>({id:crypto.randomUUID(),file,url:URL.createObjectURL(file),kind:(file.type.startsWith("video/")?"video":file.type.startsWith("image/")?"image":"audio") as Media["kind"]}));
    setMedia(old=>[...old,...next]); if(next[0])setSelected(next[0].id);
  };
  const runPreview=()=>{if(!videoRef.current)return;if(playing){videoRef.current.pause();setPlaying(false)}else{void videoRef.current.play();setPlaying(true)}};
  const selectMedia=(m:Media)=>{setSelected(m.id);setPlayhead(0);setPlaying(false)};
  return <div className="zula" dir="rtl">
    <aside className="rail">
      <div className="logo"><span>ז</span><b>ZULA</b><small>סטודיו יצירתי</small></div>
      <div className="rail-status"><i/> מקומי</div>
      <nav>{sections.map(s=><button key={s.label} className={active===s.label?"rail-link active":"rail-link"} onClick={()=>setActive(s.label)}><s.icon size={18}/><span>{s.label}</span></button>)}</nav>
      <div className="rail-bottom"><span className="green-dot"/> סביבת עבודה מקומית <small>גרסה 0.1 · בפיתוח</small></div>
    </aside>
    <main className="workspace">
      <header className="topbar">
        <div className="top-left"><button className="new-project" onClick={()=>{setProject("פרויקט חדש");setMedia([]);setSelected("");}}><Plus size={16}/> יצירה חדשה</button><button className="top-action"><FolderOpen size={16}/> פתח</button><button className="top-action"><Download size={16}/> ייצוא</button><span className="top-separator"/><button className="square-action" title="ביטול"><Undo2 size={16}/></button><button className="square-action" title="ביצוע מחדש"><Redo2 size={16}/></button></div>
        <div className="project-title"><input value={project} onChange={e=>setProject(e.target.value)} aria-label="שם הפרויקט"/><ChevronDown size={14}/><small>פרויקט מקומי</small></div>
        <div className="hardware"><i/> {backendStatus==="מחובר"?"שירות מקומי מחובר":backendStatus==="לא מחובר"?"השירות המקומי לא מחובר":"מתחבר לשירות המקומי"} <span>●</span></div>
      </header>
      <div className="editor">
        <div className="editor-heading"><div><div className="eyebrow">סביבת הפקה / וידאו</div><h1>{active==="עריכת וידאו"?"עריכת וידאו":active}</h1></div><div className="heading-meta"><span><i/> סביבת עריכה מקומית</span><button className="square-action"><MoreHorizontal size={18}/></button></div></div>
        <div className="edit-grid">
          <section className="media-panel panel">
            <div className="panel-head"><b>ספריית מדיה</b><span>{media.length} קבצים</span></div>
            <label className="upload-button"><UploadCloud size={17}/> העלאת קבצים<input type="file" accept="video/*,image/*,audio/*" multiple onChange={e=>addFiles(e.target.files)}/></label>
            <div className="media-tabs"><span className="selected-tab">הכול</span><span>וידאו</span><span>תמונות</span><span>אודיו</span></div>
            <div className="media-items">{media.map(m=><button key={m.id} className={selected===m.id?"media-card picked":"media-card"} onClick={()=>selectMedia(m)}>{m.kind==="image"?<img src={m.url}/>:m.kind==="video"?<video src={m.url}/>:<div className="audio-thumb"><Music2 size={22}/></div>}<span>{m.file.name}</span><small>{(m.file.size/1048576).toFixed(1)} MB</small></button>)}
              {!media.length&&<div className="empty-library"><Image size={25}/><b>ספריית המדיה ריקה</b><span>העלה תמונות, סרטונים או קובצי קול כדי להתחיל</span></div>}</div>
            <div className="library-footer"><FolderOpen size={14}/> קבצים שנבחרו בפרויקט זה</div>
          </section>
          <section className="preview-column">
            <div className="preview-panel panel">
              <div className="panel-head"><b>תצוגה מקדימה</b><div className="preview-tools"><span>איכות תצוגה: מלאה</span><span>16:9⌄</span></div></div>
              <div className="preview-screen">{chosen?.kind==="video"?<video ref={videoRef} src={chosen.url} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onTimeUpdate={e=>setPlayhead(e.currentTarget.currentTime)} controls={false}/>:chosen?.kind==="image"?<img src={chosen.url}/>:<div className="preview-empty"><Film size={42}/><b>תצוגת הפרויקט</b><span>בחר סרטון או תמונה מספריית המדיה</span></div>}</div>
              <div className="player-controls"><span>{time(playhead)} / {chosen?.kind==="video"&&videoRef.current?time(videoRef.current.duration||0):"00:00:00"}</span><div><button onClick={()=>setPlayhead(0)}><Square size={14}/></button><button className="play-button" onClick={runPreview}>{playing?<Pause size={16}/>:<Play size={16}/>}</button><button onClick={()=>{if(videoRef.current)videoRef.current.currentTime+=5}}><span>+5</span></button></div><span className="preview-state">תצוגה מקומית</span></div>
            </div>
            <div className="properties-panel panel"><div className="panel-head"><b>מאפייני קליפ</b><span>התאמות בסיסיות</span></div><div className="property-grid"><label>מיקום X<input defaultValue="0"/></label><label>מיקום Y<input defaultValue="0"/></label><label>קנה מידה<input defaultValue="100%"/></label><label>סיבוב<input defaultValue="0°"/></label></div><div className="property-note">כלי שינוי מתקדמים יחוברו למנוע העריכה בהמשך.</div></div>
          </section>
          <aside className="ai-panel panel">
            <div className="panel-head"><b><Sparkles size={16}/> סוכן AI – העוזר החכם</b><span className="beta">בתהליך חיבור</span></div>
            <p>תאר מה תרצה ליצור או לשנות. הסוכן יוכל לתכנן רצף פעולות ולהפעיל כלים תואמים לאחר חיבור מנועי העיבוד.</p>
            <select value={task} onChange={e=>setTask(e.target.value)}><option>שיפור וידאו אוטומטי</option><option>יצירת סרטון מתמונות</option><option>הוספת כתוביות בעברית</option><option>איתור רגעים חשובים</option><option>הסרת רקע</option><option>תיקון צבע ותאורה</option><option>שיפור חדות והגדלה</option><option>עריכה לפי תיאור חופשי</option></select>
            <textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="לדוגמה: צור סרטון קצר וקצבי מהתמונות, הוסף מעברים וכתוביות בעברית..."/>
            <button className="ai-submit" disabled><Sparkles size={15}/> הכנת משימה לסוכן</button>
            <div className="ai-divider"/>
            <div className="panel-head"><b>כלי עבודה מהירים</b></div>
            {[["שיפור וידאו אוטומטי",WandSparkles],["יצירת סרטון מתמונות",Image],["כתוביות ותמלול",Mic2],["חיתוך והסרת קטעים",Scissors],["תיקון צבע ותאורה",Activity],["איתור רגעים חשובים",Clock3]].map(([name,Icon]:any)=><button className="quick-tool" key={name}><Icon size={15}/>{name}<span>›</span></button>)}
            <div className="ai-foot"><Bot size={15}/> פעולות AI יופעלו לאחר חיבור מנועי ZULA</div>
          </aside>
        </div>
        <section className="timeline-panel panel">
          <div className="timeline-head"><div><b>ציר זמן</b><small>עריכה רב־מסלולית</small></div><div className="timeline-tools"><button><Scissors size={14}/> חיתוך</button><button><Plus size={14}/> הוסף מסלול</button><button onClick={()=>setZoom(Math.min(1.8,zoom+.15))}><ZoomIn size={14}/></button><button onClick={()=>setZoom(Math.max(.6,zoom-.15))}><ZoomOut size={14}/></button></div></div>
          <div className="ruler"><div className="track-name">זמן</div><div className="ruler-marks">{Array.from({length:9},(_,i)=><span key={i}>{time(i*10)}</span>)}</div></div>
          {[{label:"וידאו 1",items:videos,cls:"clip-video",ico:Film},{label:"וידאו 2 / תמונות",items:images,cls:"clip-image",ico:Image},{label:"כותרות",items:[],cls:"clip-title",ico:Layers3},{label:"אודיו",items:audios,cls:"clip-audio",ico:Music2}].map((track,i)=><div className="track-row" key={track.label}><div className="track-name"><track.ico size={14}/>{track.label}</div><div className="track-lane">{track.items.map(m=><button key={m.id} className={track.cls} style={{width:Math.max(105,Math.min(260,m.file.size/15000))*zoom}} onClick={()=>selectMedia(m)} title={m.file.name}>{m.file.name}</button>)}{!track.items.length&&<span className="lane-placeholder">{i===2?"הוסף כותרת למסלול":"גרור לכאן קובץ מספריית המדיה"}</span>}</div></div>)}
          <div className="timeline-bottom"><span>סמן הזמן: {time(playhead)}</span><span>מסלולים: 4</span><span>זום: {Math.round(zoom*100)}%</span></div>
        </section>
        <div className="automation-bar"><div className="automation-title"><Workflow size={18}/><span><b>זרימת עבודה אוטומטית</b><small>ייבוא מדיה ← ניתוח AI ← עריכה ← בדיקה ← ייצוא</small></span></div><div className="automation-status"><i/> מנגנון האוטומציות טרם חובר</div><button disabled>ניהול תהליכים</button></div>
        <footer><span>ZULA · סביבת יצירה מקומית</span><span>כלי עריכה ומנועי AI יחוברו בשלבי הפיתוח הבאים</span><span>עברית · RTL</span></footer>
      </div>
    </main>
  </div>;
}
export default App;
