import { useEffect, useMemo, useState } from "react";
import { Activity, AudioLines, Clapperboard, Cpu, Film, Gauge, Grid2X2, HardDrive, Image, Layers3, Mic2, MonitorPlay, Radio, Search, Settings2, Sparkles, TerminalSquare, WandSparkles, Waves, Zap, Upload, Play, Scissors, Download, Bot, Workflow, FolderOpen, Plus, SlidersHorizontal } from "lucide-react";

type MediaFile = { id: string; file: File; url: string; kind: "video" | "image" | "audio" };
const nav = [
  { title: "ראשי", icon: Grid2X2 },
  { title: "פרויקטים", icon: Layers3 },
  { title: "עריכת וידאו", icon: Clapperboard },
  { title: "מעבדת תמונות", icon: Image },
  { title: "מעבדת סאונד", icon: AudioLines },
  { title: "קריינות ודיבוב", icon: Mic2 },
  { title: "רדיו ופודקאסט", icon: Radio },
  { title: "מאגר נכסים", icon: HardDrive },
  { title: "מנועי AI", icon: Cpu },
  { title: "מסוף פקודות", icon: TerminalSquare },
  { title: "הגדרות", icon: Settings2 }
];

function App() {
  const [active, setActive] = useState("ראשי");
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [autoMode, setAutoMode] = useState("שיפור אוטומטי");
  const [projectName, setProjectName] = useState("פרויקט חדש");
  const selectedFile = files.find(f => f.id === selected) || files.find(f => f.kind === "video");
  const videos = files.filter(f => f.kind === "video");
  const images = files.filter(f => f.kind === "image");
  const audios = files.filter(f => f.kind === "audio");
  useEffect(() => () => files.forEach(f => URL.revokeObjectURL(f.url)), []);
  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const added = Array.from(list).filter(f => f.type.startsWith("video/") || f.type.startsWith("image/") || f.type.startsWith("audio/")).map(file => ({
      id: crypto.randomUUID(), file, url: URL.createObjectURL(file),
      kind: (file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : "audio") as MediaFile["kind"]
    }));
    setFiles(old => [...old, ...added]);
    if (added.length) setSelected(added[0].id);
  };
  const formatSize = (n: number) => n < 1024 * 1024 ? (n / 1024).toFixed(0) + " KB" : (n / 1024 / 1024).toFixed(1) + " MB";

  return <div className="app-shell" dir="rtl">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">ז</div><div><div className="brand-name">ZULA</div><div className="brand-sub">סטודיו יצירתי מבוסס בינה מלאכותית</div></div></div>
      <div className="system-state"><i/> המערכת המקומית מוכנה</div>
      <nav>{nav.map(item => <button key={item.title} className={active === item.title ? "nav-item active" : "nav-item"} onClick={() => setActive(item.title)}><item.icon size={17}/><span>{item.title}</span></button>)}</nav>
      <div className="sidebar-bottom"><span className="online-dot"/> תחנת עבודה מקומית <small>גרסה 0.1 · סביבת פיתוח</small></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb">ZULA <span>/</span> {active}</div><div className="top-actions"><span className="local-status"><i/> מצב מקומי</span><button className="icon-button" aria-label="חיפוש"><Search size={17}/></button><button className="icon-button" aria-label="הגדרות" onClick={() => setActive("הגדרות")}><Settings2 size={17}/></button></div></header>
      {active === "עריכת וידאו" ? <section className="editor-page">
        <div className="page-heading"><div><div className="eyebrow">סביבת הפקה · וידאו</div><h1>עריכת וידאו</h1><p>סביבת עבודה אחת לחומרי גלם, עריכה, שיפור ואוטומציות AI.</p></div><div className="heading-actions"><button className="btn secondary"><FolderOpen size={16}/> פתיחת פרויקט</button><button className="btn primary"><Plus size={16}/> פרויקט חדש</button></div></div>
        <div className="project-strip"><label>שם הפרויקט</label><input value={projectName} onChange={e=>setProjectName(e.target.value)}/><span className="project-state">נשמר מקומית לאחר חיבור מנגנון הפרויקטים</span></div>
        <div className="editor-layout">
          <section className="editor-main">
            <div className="preview-panel"><div className="panel-title"><b>תצוגה מקדימה</b><span>נגן מדיה</span></div><div className="preview-stage">{selectedFile?.kind === "video" ? <video src={selectedFile.url} controls /> : selectedFile?.kind === "image" ? <img src={selectedFile.url} /> : <div className="empty-preview"><MonitorPlay size={42}/><b>בחר קובץ להצגה</b><span>העלה סרטון או תמונה כדי להתחיל</span></div>}</div><div className="preview-controls"><span>{selectedFile?.file.name || "אין מדיה נבחרת"}</span><span>תצוגה מקדימה מקומית</span></div></div>
            <div className="timeline-panel"><div className="panel-title"><b>ציר זמן</b><div className="timeline-actions"><button className="mini-btn"><Scissors size={14}/> חיתוך</button><button className="mini-btn"><SlidersHorizontal size={14}/> התאמות</button><button className="mini-btn"><Play size={14}/> הפעלה</button></div></div><div className="ruler"><span>00:00</span><span>00:10</span><span>00:20</span><span>00:30</span><span>00:40</span><span>00:50</span></div>{[{name:"וידאו 1",items:videos,cls:"video-clip"},{name:"תמונות",items:images,cls:"image-clip"},{name:"אודיו",items:audios,cls:"audio-clip"}].map(track=><div className="track" key={track.name}><div className="track-label">{track.name}</div><div className="track-content">{track.items.map(f=><button key={f.id} className={track.cls} onClick={()=>setSelected(f.id)} title={f.file.name}>{f.file.name}</button>)}{!track.items.length && <span className="track-empty">גרור לכאן קבצים מהספרייה</span>}</div></div>)}</div>
          </section>
          <aside className="editor-side">
            <div className="side-card"><div className="panel-title"><b>ספריית מדיה</b><span>{files.length} קבצים</span></div><label className="upload-zone"><Upload size={23}/><b>העלאת תמונות וסרטונים</b><span>אפשר לבחור מספר קבצים יחד</span><input type="file" accept="video/*,image/*,audio/*" multiple onChange={e=>addFiles(e.target.files)}/></label><div className="media-list">{files.map(f=><button key={f.id} className={selected===f.id?"media-row chosen":"media-row"} onClick={()=>setSelected(f.id)}><span className="media-type">{f.kind==="video"?"וידאו":f.kind==="image"?"תמונה":"אודיו"}</span><span className="media-name">{f.file.name}<small>{formatSize(f.file.size)}</small></span></button>)}{!files.length && <div className="no-files">הקבצים שתעלה יופיעו כאן.</div>}</div></div>
            <div className="side-card ai-card"><div className="panel-title"><b><Bot size={16}/> סוכן AI לעריכה</b><span className="planned">ממשק ראשוני</span></div><p>בחר משימה לסוכן. הפעלת עיבוד בפועל תחובר למנועי ZULA ול-ComfyUI בשלבים הבאים.</p><select value={autoMode} onChange={e=>setAutoMode(e.target.value)}><option>שיפור אוטומטי</option><option>יצירת סרטון מתמונות</option><option>הסרת רקע</option><option>כתוביות ותמלול בעברית</option><option>עריכת סרטון לפי תיאור</option><option>התאמת צבע ותאורה</option><option>איתור וחיתוך רגעים חשובים</option><option>שיפור חדות והגדלה</option></select><textarea placeholder="תאר לסוכן מה תרצה ליצור או לשנות..."/><button className="btn primary full" disabled><Sparkles size={16}/> שליחת משימה לסוכן AI</button><small className="disabled-note">הסוכן יופעל לאחר חיבור מנוע המשימות והמודלים.</small></div>
          </aside>
        </div>
        <div className="automation-row"><div><Workflow size={19}/><div><b>אוטומציות הפקה</b><small>תבניות עבודה, פעולות סדרתיות ותור עיבוד</small></div></div><span>בתכנון חיבור למנוע האוטומציות</span><button className="btn secondary" disabled>ניהול תהליכים</button></div>
      </section> : <div className="content">
        <div className="eyebrow">סביבת עבודה יצירתית</div><section className="welcome"><div><h1>יוצרים. עורכים. <em>מפיקים.</em></h1><p>כל כלי היצירה שלך במקום אחד — בסביבת עבודה מקומית ומאוחדת.</p><button className="btn primary" onClick={()=>setActive("עריכת וידאו")}><Clapperboard size={16}/> פתיחת סביבת עריכת וידאו</button></div><div className="welcome-mark">Z</div></section>
        <div className="section-row"><div><div className="eyebrow">מחלקות היצירה</div><h2>כל הכלים במקום אחד</h2></div><span className="subtle">בחר מחלקה כדי להתחיל לעבוד</span></div>
        <div className="department-grid">{[{name:"עריכת וידאו",desc:"ציר זמן, חיתוך, קומפוזיציה ואוטומציות",icon:Film},{name:"מעבדת תמונות",desc:"יצירה, עיצוב, שיפור ועיבוד תמונה",icon:WandSparkles},{name:"מעבדת סאונד",desc:"עריכה, ניקוי, מיקס ומאסטרינג",icon:AudioLines},{name:"קריינות ודיבוב",desc:"הקלטה, תמלול, קריינות ודיבוב",icon:Mic2},{name:"רדיו ופודקאסט",desc:"הפקה, שידור ועריכת פרקים",icon:Radio},{name:"מנועי AI",desc:"ניהול מודלים וחיבור מנועי יצירה",icon:Cpu}].map(d=><button className="department" key={d.name} onClick={()=>setActive(d.name)}><d.icon size={20}/><span><b>{d.name}</b><small>{d.desc}</small></span><span className="arrow">←</span></button>)}</div>
        <div className="system-note"><Activity size={17}/><span><b>חיבורי מערכת</b><small>נתוני חומרה, ComfyUI ותור המשימות יוצגו לאחר חיבור שירותי הרקע. אין כאן נתוני ניטור מדומים.</small></span></div>
      </div>}
    </main>
  </div>;
}
export default App;
