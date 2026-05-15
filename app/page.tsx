"use client";

import { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react";

const OrbitalScene = lazy(() => import("./OrbitalScene"));

const MONTHS = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
const MONTH_DAYS = [31,28,31,30,31,30,31,31,30,31,30,31];

function dayToDate(day: number) {
  let d = Math.round(day) % 365;
  if (d < 0) d += 365;
  let m = 0;
  while (d >= MONTH_DAYS[m] && m < 11) { d -= MONTH_DAYS[m]; m++; }
  return { day: d + 1, month: m, monthName: MONTHS[m] };
}

function formatKm(km: number): string {
  if (km < 1e6) return Math.round(km).toLocaleString() + " km";
  return (km / 1e6).toFixed(3) + "M km";
}

interface LogEntry { time: string; msg: string; level: "info" | "warn" | "alert" }

export default function Home() {
  const [day, setDay] = useState(80);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [distKm, setDistKm] = useState(150000000);
  const [logs, setLogs] = useState<LogEntry[]>([
    { time: "00:00:00", msg: "SYSTEM INITIALIZED — APOPHIS TRACKING ONLINE", level: "info" },
    { time: "00:00:01", msg: "JPL HORIZONS DATA LOADED — EPOCH 2029.0", level: "info" },
    { time: "00:00:02", msg: "ORBITAL MECHANICS MODULE ACTIVE", level: "info" },
    { time: "00:00:03", msg: "MONITORING 99942 APOPHIS — CLOSE APPROACH: 13-APR-2029", level: "warn" },
  ]);
  const playRef = useRef(false);
  const dayRef = useRef(day);
  const speedRef = useRef(speed);
  const frameRef = useRef<number>(0);
  const lastLogDay = useRef(-1);

  dayRef.current = day;
  speedRef.current = speed;
  playRef.current = playing;

  const addLog = useCallback((msg: string, level: LogEntry["level"] = "info") => {
    const now = new Date();
    const t = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}:${String(now.getSeconds()).padStart(2,"0")}`;
    setLogs(prev => [...prev.slice(-29), { time: t, msg, level }]);
  }, []);

  const handleDistanceUpdate = useCallback((km: number) => {
    setDistKm(km);
  }, []);

  useEffect(() => {
    let last = performance.now();
    function loop(now: number) {
      frameRef.current = requestAnimationFrame(loop);
      if (!playRef.current) { last = now; return; }
      const dt = (now - last) / 1000;
      last = now;
      setDay(prev => (prev + dt * speedRef.current * 4) % 365);
    }
    frameRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameRef.current);
  }, []);

  useEffect(() => {
    const d = Math.round(day);
    if (d === 103 && lastLogDay.current !== 103) {
      lastLogDay.current = 103;
      addLog("!! MINIMUM APPROACH — 31,600 KM — WITHIN GEO BELT !!", "alert");
    } else if (d === 90 && lastLogDay.current !== 90) {
      lastLogDay.current = 90;
      addLog("APOPHIS ENTERING INNER APPROACH CORRIDOR", "warn");
    }
  }, [day, addLog]);

  const dateInfo = dayToDate(day);
  const isClose = distKm < 300000;
  const isVeryClose = distKm < 60000;
  const progressPct = (day / 365) * 100;
  const velocity = (30.73 + (day > 90 && day < 120 ? (1 - Math.abs(day - 103) / 30) * 2.5 : 0)).toFixed(2);
  const magnitude = isVeryClose ? 3.1 : isClose ? 3.5 : 5.8;

  return (
    <div style={{ minHeight: "100vh", background: "var(--nasa-black)", display: "flex", flexDirection: "column", fontFamily: "var(--font-mono)" }}>
      {/* Top bar */}
      <div style={{ background: "#030c1a", borderBottom: "1px solid #0d2540", padding: "8px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0, flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
              <circle cx="14" cy="14" r="13" stroke="#00a8ff" strokeWidth="1.5"/>
              <circle cx="14" cy="14" r="6" stroke="#00a8ff" strokeWidth="1"/>
              <line x1="14" y1="1" x2="14" y2="5" stroke="#00a8ff" strokeWidth="1.5"/>
              <line x1="14" y1="23" x2="14" y2="27" stroke="#00a8ff" strokeWidth="1.5"/>
              <line x1="1" y1="14" x2="5" y2="14" stroke="#00a8ff" strokeWidth="1.5"/>
              <line x1="23" y1="14" x2="27" y2="14" stroke="#00a8ff" strokeWidth="1.5"/>
              <circle cx="14" cy="14" r="2" fill="#00a8ff"/>
            </svg>
            <span style={{ fontFamily: "var(--font-display)", fontSize: 11, fontWeight: 700, color: "#00a8ff", letterSpacing: "0.12em" }}>NASA JPL</span>
          </div>
          <div style={{ width: 1, height: 18, background: "#0d2540" }}/>
          <span style={{ fontFamily: "var(--font-display)", fontSize: 9, color: "#8ab4cc", letterSpacing: "0.15em" }}>DEEP SPACE TRACKING CONSOLE</span>
          <div style={{ width: 1, height: 18, background: "#0d2540" }}/>
          <span style={{ fontFamily: "var(--font-display)", fontSize: 9, color: "#cce8ff", letterSpacing: "0.12em" }}>OBJECT: 99942 APOPHIS</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span className={`status-dot ${isVeryClose ? "danger" : isClose ? "warn" : "green"}`}/>
            <span style={{ fontSize: 9, color: isVeryClose ? "#ff2244" : isClose ? "#ff6b00" : "#00ff88", fontFamily: "var(--font-display)" }}>
              {isVeryClose ? "CRITICAL" : isClose ? "WATCHLIST" : "NOMINAL"}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span className="status-dot blue"/>
            <span style={{ fontSize: 9, color: "#8ab4cc" }}>TRACKING ACTIVE</span>
          </div>
        </div>
      </div>

      {/* Main grid */}
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "200px 1fr 200px", overflow: "hidden", minHeight: 0 }}>

        {/* Left panel */}
        <div style={{ borderRight: "1px solid #0d2540", display: "flex", flexDirection: "column", overflow: "auto" }}>
          <div style={{ margin: 10, marginBottom: 6, padding: "10px 12px", background: "#061220", border: "1px solid #0d2540", borderRadius: 2 }}>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 8, color: "#4a8ab4", letterSpacing: "0.15em", marginBottom: 6 }}>TARGET OBJECT</div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 13, color: "#00ffcc", fontWeight: 700, letterSpacing: "0.08em" }}>99942 APOPHIS</div>
            <div style={{ fontSize: 9, color: "#8ab4cc", marginTop: 2 }}>Aten-class NEA</div>
            <div style={{ marginTop: 8, display: "flex", gap: 4 }}>
              {["PHO","NEO","PHA"].map(tag => (
                <span key={tag} style={{ fontSize: 8, padding: "2px 5px", background: "rgba(0,168,255,0.1)", border: "1px solid rgba(0,168,255,0.25)", color: "#00a8ff", borderRadius: 2, fontFamily: "var(--font-display)", letterSpacing: "0.06em" }}>{tag}</span>
              ))}
            </div>
          </div>

          <div style={{ margin: "0 10px 6px", padding: "0 0 4px", background: "#061220", border: "1px solid #0d2540", borderRadius: 2 }}>
            <div style={{ padding: "7px 12px", borderBottom: "1px solid #0d2540", fontFamily: "var(--font-display)", fontSize: 8, color: "#00a8ff", letterSpacing: "0.15em" }}>ORBITAL ELEMENTS</div>
            <div style={{ padding: "6px 12px", display: "flex", flexDirection: "column", gap: 3 }}>
              {[
                ["Semi-major axis","0.9224 AU"],["Eccentricity","0.1914"],["Inclination","3.33°"],
                ["RAAN Ω","203.93°"],["Arg. of peri. ω","126.39°"],["Period","323.6 days"],
                ["Perihelion q","0.7462 AU"],["Aphelion Q","1.0986 AU"],
              ].map(([l,v]) => (
                <div key={l} style={{ display: "flex", justifyContent: "space-between", fontSize: 9, paddingBottom: 2, borderBottom: "1px solid rgba(13,37,64,0.4)" }}>
                  <span style={{ color: "#4a7a9a" }}>{l}</span>
                  <span style={{ color: "#cce8ff" }}>{v}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ margin: "0 10px 10px", padding: "0 0 4px", background: "#061220", border: "1px solid #0d2540", borderRadius: 2 }}>
            <div style={{ padding: "7px 12px", borderBottom: "1px solid #0d2540", fontFamily: "var(--font-display)", fontSize: 8, color: "#00a8ff", letterSpacing: "0.15em" }}>PHYSICAL DATA</div>
            <div style={{ padding: "6px 12px", display: "flex", flexDirection: "column", gap: 3 }}>
              {[["Diameter","~370 m"],["Mass","6.1×10¹⁰ kg"],["Albedo","0.30"],["Type","Sq"],["H magnitude","19.7"]].map(([l,v]) => (
                <div key={l} style={{ display: "flex", justifyContent: "space-between", fontSize: 9, paddingBottom: 2, borderBottom: "1px solid rgba(13,37,64,0.3)" }}>
                  <span style={{ color: "#4a7a9a" }}>{l}</span>
                  <span style={{ color: "#cce8ff" }}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Center */}
        <div style={{ display: "flex", flexDirection: "column", overflow: "hidden", minHeight: 0 }}>
          <div style={{ padding: "6px 14px", borderBottom: "1px solid #0d2540", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
            <span style={{ fontFamily: "var(--font-display)", fontSize: 8, color: "#4a8ab4", letterSpacing: "0.15em" }}>INNER SOLAR SYSTEM — J2000 ECLIPTIC · drag to rotate · scroll to zoom</span>
            <span style={{ fontFamily: "var(--font-display)", fontSize: 9, color: "#00ffcc", letterSpacing: "0.1em" }}>{dateInfo.day.toString().padStart(2,"0")} {dateInfo.monthName} 2029</span>
          </div>

          <div style={{ flex: 1, position: "relative", minHeight: 0 }} className="grid-bg">
            <Suspense fallback={
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12 }}>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 11, color: "#00a8ff", letterSpacing: "0.15em" }}>LOADING ORBITAL ENGINE...</div>
                <div style={{ width: 200, height: 2, background: "#0d2540", borderRadius: 1 }}/>
              </div>
            }>
              <OrbitalScene dayOfYear={day} onDistanceUpdate={handleDistanceUpdate} />
            </Suspense>

            {/* HUD */}
            <div style={{ position: "absolute", top: 10, left: 10, pointerEvents: "none", background: "rgba(3,12,24,0.85)", border: "1px solid #0d2540", padding: "8px 12px", borderRadius: 2 }}>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 8, color: "#4a8ab4", letterSpacing: "0.15em", marginBottom: 6 }}>LIVE TELEMETRY</div>
              {[
                { l: "DISTANCE", v: formatKm(distKm), c: isVeryClose ? "#ff2244" : isClose ? "#ff6b00" : "#00ffcc" },
                { l: "VELOCITY", v: velocity + " km/s", c: "#cce8ff" },
                { l: "APP. MAG.", v: magnitude.toFixed(1), c: "#cce8ff" },
              ].map(({ l, v, c }) => (
                <div key={l} style={{ display: "flex", justifyContent: "space-between", gap: 16, fontSize: 10, marginBottom: 3 }}>
                  <span style={{ color: "#4a7a9a" }}>{l}</span>
                  <span style={{ color: c }}>{v}</span>
                </div>
              ))}
            </div>

            {isVeryClose && (
              <div style={{ position: "absolute", top: "40%", left: "50%", transform: "translate(-50%,-50%)", pointerEvents: "none", textAlign: "center" }}>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 900, color: "#ff2244", letterSpacing: "0.1em", textShadow: "0 0 30px #ff2244", animation: "blink 0.8s step-end infinite" }}>⚠ CLOSE APPROACH ⚠</div>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 10, color: "#ff6b00", letterSpacing: "0.12em", marginTop: 4 }}>{formatKm(distKm)} FROM EARTH</div>
              </div>
            )}

            {["tl","tr","bl","br"].map(pos => (
              <div key={pos} style={{ position: "absolute", [pos.includes("t")?"top":"bottom"]: 8, [pos.includes("l")?"left":"right"]: 8, width: 14, height: 14,
                borderTop: pos.includes("t") ? "1px solid rgba(0,168,255,0.35)" : "none",
                borderBottom: pos.includes("b") ? "1px solid rgba(0,168,255,0.35)" : "none",
                borderLeft: pos.includes("l") ? "1px solid rgba(0,168,255,0.35)" : "none",
                borderRight: pos.includes("r") ? "1px solid rgba(0,168,255,0.35)" : "none",
                pointerEvents: "none" }}/>
            ))}
          </div>

          {/* Controls */}
          <div style={{ padding: "10px 16px", borderTop: "1px solid #0d2540", background: "rgba(3,8,18,0.95)", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
              <button onClick={() => { setPlaying(p => !p); addLog(playing ? "SIMULATION PAUSED" : "SIMULATION RESUMED"); }}
                style={{ fontFamily: "var(--font-display)", fontSize: 9, padding: "5px 12px", background: playing ? "rgba(255,107,0,0.12)" : "rgba(0,168,255,0.12)", border: `1px solid ${playing ? "#ff6b00" : "#00a8ff"}`, color: playing ? "#ff6b00" : "#00a8ff", cursor: "pointer", letterSpacing: "0.1em", borderRadius: 2 }}>
                {playing ? "⏸ PAUSE" : "▶ PLAY"}
              </button>
              <button onClick={() => { setDay(103); setPlaying(false); addLog("JUMPED TO CLOSE APPROACH — 13-APR-2029", "warn"); }}
                style={{ fontFamily: "var(--font-display)", fontSize: 9, padding: "5px 12px", background: "rgba(255,34,68,0.1)", border: "1px solid rgba(255,34,68,0.4)", color: "#ff2244", cursor: "pointer", letterSpacing: "0.1em", borderRadius: 2 }}>
                ⊛ CLOSE APPROACH
              </button>
              <button onClick={() => { setDay(0); setPlaying(false); addLog("RESET TO EPOCH START"); }}
                style={{ fontFamily: "var(--font-display)", fontSize: 9, padding: "5px 12px", background: "rgba(0,255,136,0.07)", border: "1px solid rgba(0,255,136,0.25)", color: "#00ff88", cursor: "pointer", letterSpacing: "0.1em", borderRadius: 2 }}>
                ↺ RESET
              </button>
              <div style={{ flex: 1 }}/>
              <span style={{ fontSize: 9, color: "#4a7a9a" }}>SPEED:</span>
              {[0.5,1,5,20].map(s => (
                <button key={s} onClick={() => setSpeed(s)}
                  style={{ fontFamily: "var(--font-display)", fontSize: 8, padding: "4px 7px", background: speed===s?"rgba(0,168,255,0.18)":"transparent", border:`1px solid ${speed===s?"#00a8ff":"#0d2540"}`, color: speed===s?"#00a8ff":"#4a7a9a", cursor:"pointer", borderRadius:2 }}>{s}×</button>
              ))}
            </div>
            <div style={{ position: "relative" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                {[{l:"JAN 2029",p:0},{l:"APR 13 ⚠",p:(103/365)*100},{l:"DEC 2029",p:100}].map(({l,p}) => (
                  <span key={l} style={{ fontSize: 8, color: l.includes("⚠")?"#ff6b00":"#4a7a9a", fontFamily:"var(--font-display)" }}>{l}</span>
                ))}
              </div>
              <div style={{ height: 4, background: "#0d2540", borderRadius: 2, position: "relative", marginBottom: 2 }}>
                <div style={{ position: "absolute", left:0, top:0, height:"100%", width:`${progressPct}%`, background:"linear-gradient(90deg,#00a8ff,#00ffcc)", borderRadius:2, transition:"width 0.05s linear" }}/>
                <div style={{ position:"absolute", left:`${(103/365)*100}%`, top:-3, width:2, height:10, background:"#ff2244", transform:"translateX(-50%)", boxShadow:"0 0 6px #ff2244" }}/>
              </div>
              <input type="range" min={0} max={365} step={0.5} value={day}
                onChange={e => { setDay(parseFloat(e.target.value)); setPlaying(false); }}
                style={{ position:"absolute", top:16, left:0, width:"100%", opacity:0, cursor:"pointer", height:20 }}/>
              <div style={{ display:"flex", justifyContent:"center", marginTop:2 }}>
                <span style={{ fontFamily:"var(--font-display)", fontSize:9, color:"#cce8ff", letterSpacing:"0.1em" }}>
                  DAY {Math.round(day).toString().padStart(3,"0")} / 365 — {dateInfo.day.toString().padStart(2,"0")} {dateInfo.monthName} 2029
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right panel */}
        <div style={{ borderLeft: "1px solid #0d2540", display: "flex", flexDirection: "column", overflow: "auto" }}>
          {/* Distance */}
          <div style={{ margin: 10, marginBottom: 6, padding: "10px 12px", background: "#061220", border: "1px solid #0d2540", borderRadius: 2 }}>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 8, color: "#00a8ff", letterSpacing: "0.15em", marginBottom: 6 }}>PROXIMITY GAUGE</div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 15, fontWeight: 700, color: isVeryClose ? "#ff2244" : isClose ? "#ff6b00" : "#00ffcc", letterSpacing: "0.05em", marginBottom: 2 }}>
              {formatKm(distKm)}
            </div>
            <div style={{ fontSize: 9, color: "#4a7a9a", marginBottom: 8 }}>APOPHIS ↔ EARTH</div>
            {[{l:"GEO BELT",km:42000,c:"#ff2244"},{l:"LUNAR DIST",km:384400,c:"#ff6b00"},{l:"1M KM",km:1000000,c:"#ffcc00"}].map(({l,km,c}) => (
              <div key={l} style={{ marginBottom: 5 }}>
                <div style={{ display:"flex", justifyContent:"space-between", fontSize:9, marginBottom:2 }}>
                  <span style={{ color:"#4a7a9a" }}>{l}</span>
                  <span style={{ color: distKm<km?c:"#4a7a9a" }}>{distKm<km?"INSIDE":"OUTSIDE"}</span>
                </div>
                <div style={{ height:2, background:"#0d2540", borderRadius:1 }}>
                  <div style={{ height:"100%", width:`${Math.min(100,Math.max(0,(1-distKm/km)*100))}%`, background:c, borderRadius:1, opacity:distKm<km?1:0.2 }}/>
                </div>
              </div>
            ))}
          </div>

          {/* Timeline */}
          <div style={{ margin: "0 10px 6px", padding: "0 0 8px", background: "#061220", border: "1px solid #0d2540", borderRadius: 2 }}>
            <div style={{ padding: "7px 12px", borderBottom: "1px solid #0d2540", fontFamily: "var(--font-display)", fontSize: 8, color: "#00a8ff", letterSpacing: "0.15em", marginBottom: 0 }}>MISSION TIMELINE</div>
            <div style={{ padding: "8px 12px", display: "flex", flexDirection: "column", gap: 6 }}>
              {[{d:"13 APR 2029",l:"Close Approach",v:"31,600 km",c:"#ff2244"},{d:"14 APR 2029",l:"Min. distance",v:"0.000212 AU",c:"#ff6b00"},{d:"20 APR 2029",l:"Visibility peak",v:"Mag. +3.1",c:"#ffcc00"},{d:"Q3 2029",l:"Radar observations",v:"Arecibo+GBT",c:"#00ff88"}].map(({d,l,v,c}) => (
                <div key={l} style={{ display:"flex", gap:8, alignItems:"flex-start" }}>
                  <div style={{ width:2, background:c, alignSelf:"stretch", borderRadius:1, flexShrink:0, marginTop:2 }}/>
                  <div>
                    <div style={{ fontSize:8, color:"#4a7a9a", marginBottom:1 }}>{d}</div>
                    <div style={{ fontSize:9, color:"#cce8ff" }}>{l}</div>
                    <div style={{ fontSize:9, color:c, marginTop:1 }}>{v}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Impact assessment */}
          <div style={{ margin: "0 10px 6px", padding: "0 0 8px", background: "#061220", border: "1px solid #0d2540", borderRadius: 2 }}>
            <div style={{ padding: "7px 12px", borderBottom: "1px solid #0d2540", fontFamily: "var(--font-display)", fontSize: 8, color: "#00a8ff", letterSpacing: "0.15em" }}>IMPACT ASSESSMENT</div>
            <div style={{ padding: "8px 12px" }}>
              {[{l:"Torino Scale",v:"0",b:0,c:"#00ff88"},{l:"Palermo Scale",v:"–3.9",b:5,c:"#00ff88"},{l:"Collision Prob.",v:"< 1:150k",b:1,c:"#00ff88"}].map(({l,v,b,c}) => (
                <div key={l} style={{ marginBottom:5 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", fontSize:9, marginBottom:2 }}>
                    <span style={{ color:"#4a7a9a" }}>{l}</span>
                    <span style={{ color:c }}>{v}</span>
                  </div>
                  <div style={{ height:2, background:"#0d2540", borderRadius:1 }}><div style={{ height:"100%", width:`${b}%`, background:c, borderRadius:1 }}/></div>
                </div>
              ))}
              <div style={{ marginTop:8, padding:"5px 8px", background:"rgba(0,255,136,0.06)", border:"1px solid rgba(0,255,136,0.2)", borderRadius:2 }}>
                <div style={{ fontSize:8, color:"#00ff88", fontFamily:"var(--font-display)", letterSpacing:"0.1em" }}>✓ NO IMPACT RISK</div>
                <div style={{ fontSize:8, color:"#4a8a6a", marginTop:1 }}>Confirmed NASA/ESA/JAXA</div>
              </div>
            </div>
          </div>

          {/* Log */}
          <div style={{ margin: "0 10px 10px", flex:1, minHeight:80, background:"#061220", border:"1px solid #0d2540", borderRadius:2, display:"flex", flexDirection:"column", overflow:"hidden" }}>
            <div style={{ padding:"6px 12px", borderBottom:"1px solid #0d2540", fontFamily:"var(--font-display)", fontSize:8, color:"#00a8ff", letterSpacing:"0.15em", display:"flex", alignItems:"center", gap:6, flexShrink:0 }}>
              <span className="status-dot green" style={{ width:5, height:5 }}/>
              MISSION LOG
            </div>
            <div style={{ flex:1, overflow:"auto", padding:"6px 12px", display:"flex", flexDirection:"column", gap:2 }}>
              {logs.slice(-15).map((log, i) => (
                <div key={i} style={{ fontSize:8, lineHeight:1.5, opacity: 0.5 + (i/15)*0.5 }}>
                  <span style={{ color:"#1a5a7a" }}>[{log.time}] </span>
                  <span style={{ color: log.level==="alert"?"#ff2244":log.level==="warn"?"#ff6b00":"#8ab4cc" }}>{log.msg}</span>
                </div>
              ))}
              <div style={{ display:"flex", alignItems:"center", gap:3 }}>
                <span style={{ color:"#00a8ff", fontSize:10 }}>▸</span>
                <span className="blink" style={{ width:5, height:10, background:"#00a8ff", display:"inline-block" }}/>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom */}
      <div style={{ borderTop:"1px solid #0d2540", background:"#030c1a", padding:"4px 16px", display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:8 }}>
        <div style={{ display:"flex", gap:20, flexWrap:"wrap" }}>
          {[["DATA SOURCE","NASA JPL HORIZONS"],["EPOCH","2029-JAN-01 00:00 UTC"],["FRAME","J2000 ECLIPTIC"],["MODEL","KEPLERIAN MECHANICS"]].map(([l,v]) => (
            <div key={l} style={{ display:"flex", gap:5, fontSize:8 }}>
              <span style={{ color:"#1a4a6a" }}>{l}:</span>
              <span style={{ color:"#6a9ab4" }}>{v}</span>
            </div>
          ))}
        </div>
        <span style={{ fontSize:8, color:"#1a4a6a" }}>Built with Next.js + Three.js · JPL Small Body DB</span>
      </div>
    </div>
  );
}
