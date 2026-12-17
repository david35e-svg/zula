import { useState } from "react";
import { Activity, AudioLines, Clapperboard, Command, Cpu, Film, Gauge, Grid2X2, HardDrive, Image, Layers3, Mic2, MonitorPlay, Moon, Radio, Search, Settings2, ShieldAlert, Sparkles, TerminalSquare, WandSparkles, Waves, Zap } from "lucide-react";

const nav = [
  { section: "COMMAND", items: [{ label: "Overview", icon: Grid2X2 }, { label: "Projects", icon: Layers3 }, { label: "AI Engines", icon: Cpu }] },
  { section: "PRODUCTION", items: [{ label: "Film Factory", icon: Clapperboard }, { label: "Visual Lab", icon: Image }, { label: "Sound Lab", icon: AudioLines }, { label: "Voice & Dubbing", icon: Mic2 }, { label: "Radio / Podcast", icon: Radio }] },
  { section: "SYSTEM", items: [{ label: "Asset Vault", icon: HardDrive }, { label: "Terminal", icon: TerminalSquare }, { label: "Settings", icon: Settings2 }] }
];

function App() {
  const [active, setActive] = useState("Overview");
  const [command, setCommand] = useState("");
  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><span>Z</span></div><div><div className="brand-name">ZULA<span className="brand-dot">.</span></div><div className="brand-sub">CREATIVE COMMAND</div></div></div>
      <div className="system-state"><span className="pulse" /> SYSTEM ONLINE <span className="state-code">SYS/001</span></div>
      <div className="nav-scroll">{nav.map(group => <div className="nav-group" key={group.section}><div className="nav-heading">{group.section}</div>{group.items.map(item => <button key={item.label} onClick={() => setActive(item.label)} className={active === item.label ? "nav-item active" : "nav-item"}><item.icon size={17}/><span>{item.label}</span>{item.label === "Sound Lab" && <i className="nav-live"/>}</button>)}</div>)}</div>
      <div className="sidebar-bottom"><div className="operator"><div className="operator-avatar">OP</div><div><b>OPERATOR</b><small>LOCAL WORKSTATION</small></div><span className="online-dot"/></div><div className="version">ZULA CORE <span>v0.1.0 // PRE-ALPHA</span></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb"><span>ROOT</span><b>/</b>{active.toUpperCase()}</div><div className="top-actions"><div className="clock-status"><span className="pulse"/> LOCAL NODE ACTIVE</div><button className="icon-button" aria-label="Search"><Search size={17}/></button><button className="icon-button" aria-label="Settings"><Settings2 size={17}/></button><div className="top-avatar">Z</div></div></header>
      <div className="content">
        <div className="eyebrow"><span className="eyebrow-line"/> CENTRAL OPERATIONS <span className="eyebrow-id">NO. 0001 / CONTROL ROOM</span></div>
        <section className="hero">
          <div className="hero-copy"><div className="hero-tag"><ShieldAlert size={13}/> RESTRICTED CREATIVE ENVIRONMENT</div><h1>MAKE THE<br/><em>IMPOSSIBLE</em><br/>REAL.</h1><p className="hero-description">One command center. Every medium. Absolute creative control.</p><div className="hero-buttons"><button className="primary-button" onClick={() => setActive("Projects")}><Sparkles size={15}/> NEW PRODUCTION <span>↗</span></button><button className="secondary-button" onClick={() => setActive("AI Engines")}><Activity size={15}/> SYSTEM DIAGNOSTICS</button></div></div>
          <div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="sigil"><div className="sigil-inner">Z</div><div className="sigil-cross"/></div><div className="art-label art-top">FIG. 001 — THE CORE</div><div className="art-label art-bottom">CREATION IS CONTROL</div><div className="art-coordinate">31°46' N<br/>35°12' E</div></div>
        </section>
        <div className="section-row"><div><div className="section-kicker">LIVE TELEMETRY</div><h2>System overview<span>.</span></h2></div><div className="updated"><span className="pulse"/> MONITORING LOCAL ENVIRONMENT</div></div>
        <section className="metrics">
          <div className="metric-card"><div className="metric-top"><span>PROCESSING CORE</span><Cpu size={16}/></div><div className="metric-value">--<small>%</small></div><div className="metric-foot"><span className="muted">Awaiting hardware bridge</span><span className="metric-icon"><Gauge size={14}/></span></div><div className="meter"><i style={{width:"8%"}}/></div></div>
          <div className="metric-card"><div className="metric-top"><span>GPU MEMORY</span><Zap size={16}/></div><div className="metric-value">--<small> GB</small></div><div className="metric-foot"><span className="muted">RTX detection pending</span><span className="metric-icon"><Activity size={14}/></span></div><div className="meter"><i style={{width:"4%"}}/></div></div>
          <div className="metric-card"><div className="metric-top"><span>ACTIVE JOBS</span><Waves size={16}/></div><div className="metric-value">00<small> / 08</small></div><div className="metric-foot"><span className="muted">Queue is standing by</span><span className="metric-icon"><Layers3 size={14}/></span></div><div className="meter"><i style={{width:"0%"}}/></div></div>
          <div className="metric-card"><div className="metric-top"><span>LOCAL STORAGE</span><HardDrive size={16}/></div><div className="metric-value">--<small> TB</small></div><div className="metric-foot"><span className="muted">Storage scan pending</span><span className="metric-icon"><MonitorPlay size={14}/></span></div><div className="meter"><i style={{width:"0%"}}/></div></div>
        </section>
        <section className="lower-grid"><div className="panel activity-panel"><div className="panel-heading"><div><span className="section-kicker">PRODUCTION PIPELINE</span><h3>Launch a department</h3></div><span className="panel-index">01—06</span></div><div className="department-grid">{[{name:"Film Factory",desc:"Cinematic production",icon:Film,code:"VID"},{name:"Visual Lab",desc:"Image generation & design",icon:WandSparkles,code:"IMG"},{name:"Sound Lab",desc:"Audio, music & mastering",icon:AudioLines,code:"SND"},{name:"Voice & Dubbing",desc:"Hebrew voice intelligence",icon:Mic2,code:"VOX"},{name:"Radio / Podcast",desc:"Broadcast & spoken media",icon:Radio,code:"AIR"},{name:"Presentations",desc:"Motion & storytelling",icon:Clapperboard,code:"MOT"}].map(d=><button className="department" key={d.code} onClick={()=>setActive(d.name)}><div className="department-icon"><d.icon size={19}/></div><div className="department-copy"><b>{d.name}</b><small>{d.desc}</small></div><span className="department-code">{d.code}</span><span className="department-arrow">↗</span></button>)}</div></div>
          <div className="panel terminal-panel"><div className="panel-heading"><div><span className="section-kicker">DIRECT ACCESS</span><h3>Command terminal</h3></div><TerminalSquare size={18}/></div><div className="terminal-window"><div className="terminal-bar"><span/><span/><span/><small>ZULA SHELL // LOCAL</small></div><div className="terminal-body"><div className="terminal-line"><b>zula@local</b>:~$ <span>system ready</span></div><div className="terminal-muted">Type a command to explore the interface.</div><form onSubmit={e=>{e.preventDefault();if(command.trim()){setActive(command.trim());setCommand("");}}}><label>zula@local:~$ </label><input value={command} onChange={e=>setCommand(e.target.value)} placeholder="enter command..." aria-label="Terminal command"/><button aria-label="Run command">↵</button></form></div></div><div className="terminal-note"><span className="pulse"/> VISUAL SHELL PREVIEW — ENGINE NOT CONNECTED</div></div></section>
        <footer><span>ZULA // CREATIVE COMMAND</span><span>BUILT FOR THE OBSESSED <b>✳</b></span><span>LOCAL FIRST · CLOUD WHEN NEEDED</span></footer>
      </div>
    </main>
  </div>;
}
export default App;