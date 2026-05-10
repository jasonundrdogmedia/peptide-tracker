'use client';

import { useState, useEffect } from 'react';

const COPPER = '#c46a32';
const COPPER_LIGHT = '#d47a3e';
const BG = '#1a1d21';
const CARD = '#22262b';
const CARD_INNER = '#282d33';
const BORDER = '#2e3338';
const TEXT = '#e2e4e8';
const TEXT_MID = '#8892a0';
const TEXT_DIM = '#555d68';
const TEXT_FAINT = '#3c434d';

const PEPTIDES = [
  { id: 'tesa', label: 'Tesamorelin',   abbr: 'TESA', color: COPPER,    unit: 'mcg', schedule: 'Mon–Fri' },
  { id: 'kiss', label: 'Kisspeptin-10', abbr: 'KISS', color: '#b8662e', unit: 'mcg', schedule: 'Mon–Fri' },
  { id: 'reta', label: 'Retatrutide',   abbr: 'RETA', color: '#9e5c2a', unit: 'mg',  schedule: 'Mon · Wed · Fri' },
  { id: 'ss31', label: 'SS-31',         abbr: 'SS31', color: '#7a4e22', unit: 'mg',  schedule: 'Daily' },
];

type Config = { peptide_id: string; vial_mg: number; bac_water_ml: number; dose_amount: number; vials_started: number; };
type LogEntry = { id: number; peptide_id: string; timestamp: string; doses: number; note: string; };

const calcConc = (cfg: Config, unit: string) => unit === 'mg' ? cfg.vial_mg / cfg.bac_water_ml : (cfg.vial_mg * 1000) / cfg.bac_water_ml;
const calcVol  = (cfg: Config, unit: string) => { const c = calcConc(cfg, unit); return c && cfg.dose_amount ? cfg.dose_amount / c : 0; };
const calcUnits = (cfg: Config, unit: string) => calcVol(cfg, unit) * 100;
const calcRemainPct = (cfg: Config, unit: string, log: LogEntry[], pid: string) => {
  const used = log.filter(e => e.peptide_id === pid).reduce((s,e) => s + e.doses, 0);
  const vol = calcVol(cfg, unit), total = cfg.bac_water_ml * cfg.vials_started;
  if (!total || !vol) return 100;
  return Math.max(0, Math.min(100, ((total - used * vol) / total) * 100));
};
const calcRemainDoses = (cfg: Config, unit: string, log: LogEntry[], pid: string) => {
  const used = log.filter(e => e.peptide_id === pid).reduce((s,e) => s + e.doses, 0);
  const vol = calcVol(cfg, unit), total = cfg.bac_water_ml * cfg.vials_started;
  if (!vol) return 0;
  return Math.max(0, Math.floor((total - used * vol) / vol));
};
const getWeekNum = () => Math.floor((Date.now() - new Date(2026,3,13).getTime()) / (1000*60*60*24*7)) + 1;
const fmtDate = (iso: string) => { const d = new Date(iso); return d.toLocaleDateString('en-CA',{month:'short',day:'numeric'})+' '+d.toLocaleTimeString('en-CA',{hour:'2-digit',minute:'2-digit'}); };
const getWeekLabel = (iso: string) => { const wk = Math.floor((new Date(iso).getTime() - new Date(2026,3,13).getTime())/(1000*60*60*24*7))+1; return wk>0?`W${wk}`:''; };

export default function App() {
  const [configs, setConfigs] = useState<Record<string, Config>>({});
  const [log, setLog]         = useState<LogEntry[]>([]);
  const [loaded, setLoaded]   = useState(false);
  const [activeTab, setActiveTab]     = useState('dashboard');
  const [editingPeptide, setEditingPeptide] = useState<string|null>(null);
  const [logNote, setLogNote] = useState<Record<string,string>>({});
  const [toast, setToast]     = useState<string|null>(null);
  const [logFilter, setLogFilter]     = useState('all');

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 2500); };

  useEffect(() => {
    (async () => {
      try {
        await fetch('/api/init');
        const [cfgRes, logRes] = await Promise.all([fetch('/api/configs'), fetch('/api/logs')]);
        const cfgArr: Config[] = await cfgRes.json();
        const logArr: LogEntry[] = await logRes.json();
        const cfgMap: Record<string,Config> = {};
        cfgArr.forEach(c => { cfgMap[c.peptide_id] = c; });
        setConfigs(cfgMap); setLog(logArr);
      } catch(e) { console.error(e); }
      setLoaded(true);
    })();
  }, []);

  const logDose = async (pid: string) => {
    const res = await fetch('/api/logs', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ peptideId: pid, note: logNote[pid]||'' }) });
    const entry: LogEntry = await res.json();
    setLog(prev => [entry, ...prev]);
    setLogNote(n => ({...n, [pid]:''}));
    showToast(`${PEPTIDES.find(p=>p.id===pid)?.abbr} dose logged`);
  };

  const deleteLog = async (id: number) => {
    await fetch(`/api/logs/${id}`, { method:'DELETE' });
    setLog(prev => prev.filter(e => e.id !== id));
  };

  const updateConfig = async (pid: string, field: string, value: string) => {
    const num = parseFloat(value)||0;
    await fetch('/api/configs', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ peptideId:pid, field, value:num }) });
    setConfigs(prev => ({...prev, [pid]: {...prev[pid], [field]: num}}));
  };

  const filteredLog = logFilter==='all' ? log : log.filter(e => e.peptide_id===logFilter);

  if (!loaded) return (
    <div style={{background:BG,minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center'}}>
      <span style={{color:COPPER,fontFamily:'monospace',letterSpacing:'0.2em',fontSize:13}}>LOADING...</span>
    </div>
  );

  return (
    <div style={{background:BG,minHeight:'100vh',fontFamily:"'DM Sans','Helvetica Neue',sans-serif",color:TEXT,paddingBottom:60}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=DM+Mono:wght@400;500&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none;}
        input{background:${BG}!important;border:1px solid ${BORDER}!important;color:${TEXT}!important;padding:9px 12px;font-family:'DM Mono',monospace;font-size:13px;outline:none;width:100%;border-radius:4px;transition:border-color 0.2s;}
        input:focus{border-color:${COPPER}!important;box-shadow:0 0 0 2px rgba(196,106,50,0.15);}
        input::placeholder{color:${TEXT_DIM};}
        .tab-btn{background:none;border:none;cursor:pointer;font-family:'DM Sans',sans-serif;font-size:12px;font-weight:500;letter-spacing:0.08em;padding:12px 18px;color:${TEXT_DIM};transition:all 0.2s;border-bottom:2px solid transparent;text-transform:uppercase;}
        .tab-btn.active{color:${COPPER};border-bottom-color:${COPPER};}
        .tab-btn:hover{color:${TEXT_MID};}
        .dose-btn{border:none;cursor:pointer;font-family:'DM Sans',sans-serif;font-size:11px;font-weight:600;letter-spacing:0.06em;padding:9px 16px;border-radius:4px;transition:all 0.15s;text-transform:uppercase;}
        .delete-btn{background:none;border:none;cursor:pointer;color:${TEXT_FAINT};font-size:14px;padding:4px 8px;transition:color 0.2s;border-radius:4px;}
        .delete-btn:hover{color:${COPPER};}
        .edit-toggle{background:transparent;border:1px solid ${BORDER};color:${TEXT_DIM};cursor:pointer;font-family:'DM Sans',sans-serif;font-size:11px;font-weight:500;padding:5px 14px;border-radius:4px;transition:all 0.2s;text-transform:uppercase;letter-spacing:0.06em;}
        .edit-toggle.active{border-color:${COPPER};color:${COPPER};}
        .card{background:${CARD};border:1px solid ${BORDER};border-radius:8px;overflow:hidden;}
        .filter-btn{background:transparent;border:1px solid ${BORDER};cursor:pointer;font-family:'DM Sans',sans-serif;font-size:11px;font-weight:500;padding:5px 12px;border-radius:20px;color:${TEXT_DIM};transition:all 0.2s;}
        .filter-btn.active{background:${COPPER};border-color:${COPPER};color:#fff;}
        .filter-btn:hover:not(.active){border-color:${TEXT_DIM};color:${TEXT_MID};}
        .toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:${COPPER};color:#fff;padding:10px 24px;font-family:'DM Sans',sans-serif;font-size:13px;font-weight:600;border-radius:6px;z-index:999;animation:fadeUp 0.3s ease;letter-spacing:0.04em;}
        @keyframes fadeUp{from{opacity:0;transform:translateX(-50%) translateY(10px);}to{opacity:1;transform:translateX(-50%) translateY(0);}}
        .progress-bar{height:3px;background:${BORDER};border-radius:3px;overflow:hidden;}
        .progress-fill{height:100%;border-radius:3px;transition:width 0.5s ease;}
        .stat-box{background:${CARD_INNER};border:1px solid ${BORDER};border-radius:5px;padding:10px 12px;}
        .stat-label{font-size:9px;color:${TEXT_DIM};letter-spacing:0.1em;font-weight:500;margin-bottom:3px;text-transform:uppercase;}
        .stat-val{font-family:'DM Mono',monospace;font-size:13px;font-weight:500;color:${TEXT_MID};}
      `}</style>

      {/* Header */}
      <div style={{background:CARD,borderBottom:`1px solid ${BORDER}`,padding:'16px 20px',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div>
          <div style={{fontSize:18,fontWeight:700,color:TEXT,letterSpacing:'0.08em',textTransform:'uppercase'}}>
            Peptide <span style={{color:COPPER}}>Tracker</span>
          </div>
          <div style={{fontSize:11,color:TEXT_DIM,marginTop:2,letterSpacing:'0.06em'}}>Jason Harding · Week {getWeekNum()}</div>
        </div>
        <div style={{textAlign:'right',fontSize:11,color:TEXT_DIM}}>
          {new Date().toLocaleDateString('en-CA',{weekday:'long',month:'short',day:'numeric'})}
          <div style={{fontSize:10,color:TEXT_FAINT,marginTop:1}}>Kelowna, BC</div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{background:CARD,borderBottom:`1px solid ${BORDER}`,display:'flex',padding:'0 8px'}}>
        {[['dashboard','Dashboard'],['log','History'],['config','Setup']].map(([id,label]) => (
          <button key={id} className={`tab-btn ${activeTab===id?'active':''}`} onClick={() => setActiveTab(id)}>{label}</button>
        ))}
      </div>

      <div style={{padding:'18px 16px',maxWidth:640,margin:'0 auto'}}>

        {/* DASHBOARD */}
        {activeTab==='dashboard' && (
          <div>
            <div className="card" style={{padding:'12px 16px',marginBottom:14,display:'flex',justifyContent:'space-between',alignItems:'center'}}>
              <div>
                <div style={{fontSize:10,color:TEXT_DIM,fontWeight:500,letterSpacing:'0.1em',textTransform:'uppercase'}}>Today's Schedule</div>
                <div style={{fontSize:13,color:TEXT_MID,marginTop:3,letterSpacing:'0.04em'}}>
                  {[1,2,3,4,5].includes(new Date().getDay())
                    ? <>TESA + KISS + SS31{[1,3,5].includes(new Date().getDay())?' + RETA':''}</>
                    : <span style={{color:TEXT_DIM}}>SS31 only (weekend)</span>}
                </div>
              </div>
              <div style={{display:'flex',gap:6}}>
                {PEPTIDES.map(p => {
                  const done = log.some(e => e.peptide_id===p.id && new Date(e.timestamp).toDateString()===new Date().toDateString());
                  return (
                    <div key={p.id} style={{width:32,height:32,borderRadius:6,background:done?COPPER:CARD_INNER,border:done?'none':`1px solid ${BORDER}`,color:done?'#fff':TEXT_FAINT,display:'flex',alignItems:'center',justifyContent:'center',fontSize:9,fontWeight:700}}>
                      {done?'✓':p.abbr.charAt(0)}
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{display:'grid',gap:10}}>
              {PEPTIDES.map(peptide => {
                const cfg = configs[peptide.id]; if(!cfg) return null;
                const conc=calcConc(cfg,peptide.unit), vol=calcVol(cfg,peptide.unit), units=calcUnits(cfg,peptide.unit);
                const pct=calcRemainPct(cfg,peptide.unit,log,peptide.id), rem=calcRemainDoses(cfg,peptide.unit,log,peptide.id);
                const last=log.find(e=>e.peptide_id===peptide.id);
                return (
                  <div key={peptide.id} className="card">
                    <div style={{padding:'14px 16px'}}>
                      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14}}>
                        <div style={{display:'flex',alignItems:'center',gap:10}}>
                          <div style={{width:36,height:36,borderRadius:6,background:`${peptide.color}18`,border:`1px solid ${peptide.color}30`,display:'flex',alignItems:'center',justifyContent:'center'}}>
                            <span style={{fontSize:12,fontWeight:700,color:peptide.color,letterSpacing:'0.04em'}}>{peptide.abbr.substring(0,2)}</span>
                          </div>
                          <div>
                            <div style={{fontSize:14,fontWeight:600,color:TEXT}}>{peptide.label}</div>
                            <div style={{fontSize:11,color:TEXT_FAINT}}>{peptide.schedule}</div>
                          </div>
                        </div>
                        <div style={{textAlign:'right'}}>
                          <div style={{fontFamily:"'DM Mono',monospace",fontSize:20,fontWeight:600,color:TEXT,lineHeight:1}}>
                            {cfg.dose_amount}<span style={{fontSize:11,color:TEXT_DIM,fontWeight:400,marginLeft:2}}>{peptide.unit}</span>
                          </div>
                          <div style={{fontSize:10,color:TEXT_FAINT,marginTop:2}}>per dose</div>
                        </div>
                      </div>
                      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:6,marginBottom:14}}>
                        {[['Concentration',`${conc.toFixed(peptide.unit==='mg'?2:0)} ${peptide.unit}/ml`],['Draw Volume',`${vol.toFixed(3)} ml`],['Syringe',`${units.toFixed(1)} units`]].map(([l,v]) => (
                          <div key={l} className="stat-box"><div className="stat-label">{l}</div><div className="stat-val">{v}</div></div>
                        ))}
                      </div>
                      <div style={{marginBottom:12}}>
                        <div style={{display:'flex',justifyContent:'space-between',fontSize:11,marginBottom:6}}>
                          <span style={{color:TEXT_DIM,fontWeight:500,letterSpacing:'0.06em',textTransform:'uppercase',fontSize:10}}>Vial remaining</span>
                          <span style={{color:pct<20?COPPER_LIGHT:TEXT_MID,fontWeight:500,fontFamily:"'DM Mono',monospace",fontSize:11}}>{pct.toFixed(0)}% · {rem} doses</span>
                        </div>
                        <div className="progress-bar"><div className="progress-fill" style={{width:`${pct}%`,background:pct<20?COPPER_LIGHT:COPPER}}/></div>
                      </div>
                      {last && <div style={{fontSize:11,color:TEXT_FAINT,marginBottom:12}}>Last: {fmtDate(last.timestamp)}{last.note?` · ${last.note}`:''}</div>}
                      <div style={{display:'flex',gap:8}}>
                        <input type="text" placeholder="Add a note..." value={logNote[peptide.id]||''} onChange={e=>setLogNote(n=>({...n,[peptide.id]:e.target.value}))} style={{fontSize:12}}/>
                        <button className="dose-btn" onClick={()=>logDose(peptide.id)} style={{background:COPPER,color:'#fff',whiteSpace:'nowrap'}}>+ Log</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="card" style={{marginTop:12}}>
              <div style={{padding:'14px 16px'}}>
                <div style={{fontSize:10,color:TEXT_DIM,fontWeight:500,letterSpacing:'0.1em',marginBottom:12,textTransform:'uppercase'}}>Protocol Totals</div>
                <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:12}}>
                  {PEPTIDES.map(p => (
                    <div key={p.id} style={{textAlign:'center'}}>
                      <div style={{fontFamily:"'DM Mono',monospace",fontSize:24,fontWeight:600,color:COPPER}}>{log.filter(e=>e.peptide_id===p.id).length}</div>
                      <div style={{fontSize:10,color:TEXT_DIM,fontWeight:500,marginTop:2}}>{p.abbr}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* HISTORY */}
        {activeTab==='log' && (
          <div>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
              <div style={{fontSize:14,fontWeight:600,color:COPPER,letterSpacing:'0.1em',textTransform:'uppercase'}}>History</div>
              <div style={{display:'flex',gap:4,flexWrap:'wrap'}}>
                {[{id:'all',label:'All'},...PEPTIDES.map(p=>({id:p.id,label:p.abbr}))].map(f => (
                  <button key={f.id} className={`filter-btn ${logFilter===f.id?'active':''}`} onClick={()=>setLogFilter(f.id)}>{f.label}</button>
                ))}
              </div>
            </div>
            {filteredLog.length===0
              ? <div style={{color:TEXT_DIM,fontSize:13,textAlign:'center',padding:'50px 0'}}>No injections logged yet</div>
              : (() => { let lastWeek=''; return filteredLog.map(entry => {
                  const peptide=PEPTIDES.find(p=>p.id===entry.peptide_id)!;
                  const cfg=configs[entry.peptide_id];
                  const units=cfg?calcUnits(cfg,peptide.unit):0;
                  const wk=getWeekLabel(entry.timestamp);
                  const showHeader=wk!==lastWeek; if(showHeader) lastWeek=wk;
                  return (
                    <div key={entry.id}>
                      {showHeader && <div style={{fontSize:10,fontWeight:600,color:COPPER,letterSpacing:'0.1em',padding:'14px 0 6px'}}>WEEK {wk.replace('W','')}</div>}
                      <div style={{background:CARD,border:`1px solid ${BORDER}`,borderRadius:6,padding:'10px 14px',display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:4}}>
                        <div style={{display:'flex',alignItems:'center',gap:10}}>
                          <div style={{width:5,height:5,borderRadius:3,background:peptide.color,flexShrink:0}}/>
                          <div>
                            <div style={{display:'flex',alignItems:'center',gap:8}}>
                              <span style={{fontSize:11,fontWeight:600,color:peptide.color,letterSpacing:'0.06em'}}>{peptide.abbr}</span>
                              <span style={{fontSize:11,color:TEXT_DIM}}>{fmtDate(entry.timestamp)}</span>
                            </div>
                            <div style={{fontSize:11,color:TEXT_FAINT,marginTop:1,fontFamily:"'DM Mono',monospace"}}>
                              {cfg?.dose_amount} {peptide.unit} · {units.toFixed(1)}U
                              {entry.note&&<span style={{fontFamily:"'DM Sans',sans-serif",color:TEXT_FAINT}}> · {entry.note}</span>}
                            </div>
                          </div>
                        </div>
                        <button className="delete-btn" onClick={()=>deleteLog(entry.id)}>✕</button>
                      </div>
                    </div>
                  );
                }); })()}
          </div>
        )}

        {/* SETUP */}
        {activeTab==='config' && (
          <div>
            <div style={{fontSize:14,fontWeight:600,color:COPPER,letterSpacing:'0.1em',textTransform:'uppercase',marginBottom:14}}>Reconstitution Setup</div>
            <div style={{display:'grid',gap:10}}>
              {PEPTIDES.map(peptide => {
                const cfg=configs[peptide.id]; if(!cfg) return null;
                const isEditing=editingPeptide===peptide.id;
                const conc=calcConc(cfg,peptide.unit), vol=calcVol(cfg,peptide.unit), units=calcUnits(cfg,peptide.unit);
                return (
                  <div key={peptide.id} className="card">
                    <div style={{padding:'12px 16px',background:`${peptide.color}0a`,borderBottom:`1px solid ${BORDER}`,display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                      <div style={{display:'flex',alignItems:'center',gap:8}}>
                        <span style={{fontSize:13,fontWeight:600,color:peptide.color,letterSpacing:'0.06em'}}>{peptide.abbr}</span>
                        <span style={{fontSize:12,color:TEXT_DIM}}>{peptide.label}</span>
                      </div>
                      <button className={`edit-toggle ${isEditing?'active':''}`} onClick={()=>setEditingPeptide(isEditing?null:peptide.id)}>{isEditing?'Done':'Edit'}</button>
                    </div>
                    <div style={{padding:'14px 16px'}}>
                      {isEditing ? (
                        <div style={{display:'grid',gap:12}}>
                          {([['vial_mg','Vial size (mg)'],['bac_water_ml','BAC water added (ml)'],['dose_amount',`Dose per injection (${peptide.unit})`],['vials_started','Vials in current batch']] as [keyof Config,string][]).map(([field,label]) => (
                            <div key={field}>
                              <div style={{fontSize:11,color:TEXT_DIM,fontWeight:500,marginBottom:5,letterSpacing:'0.04em'}}>{label}</div>
                              <input type="number" defaultValue={cfg[field] as number} key={`${peptide.id}-${field}-${cfg[field]}`} step="any" onChange={e=>updateConfig(peptide.id,field,e.target.value)}/>
                            </div>
                          ))}
                          <div style={{padding:'10px 12px',background:CARD_INNER,border:`1px solid ${BORDER}`,borderRadius:5,fontSize:12,color:TEXT_DIM,lineHeight:1.8}}>
                            <span style={{fontWeight:600,color:TEXT_MID}}>Preview: </span>
                            <span style={{fontFamily:"'DM Mono',monospace"}}>
                              {conc.toFixed(peptide.unit==='mg'?2:0)} {peptide.unit}/ml → {vol.toFixed(3)} ml → <span style={{color:COPPER,fontWeight:600}}>{units.toFixed(1)} units</span>
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:4}}>
                          {[['Vial',`${cfg.vial_mg} mg`],['BAC Water',`${cfg.bac_water_ml} ml`],['Dose',`${cfg.dose_amount} ${peptide.unit}`],['Concentration',`${conc.toFixed(peptide.unit==='mg'?2:0)} ${peptide.unit}/ml`],['Volume/dose',`${vol.toFixed(3)} ml`],['Syringe',`${units.toFixed(1)} units`]].map(([l,v]) => (
                            <div key={l} style={{display:'flex',justifyContent:'space-between',padding:'6px 0',borderBottom:`1px solid ${BG}`}}>
                              <span style={{fontSize:11,color:TEXT_DIM}}>{l}</span>
                              <span style={{fontSize:13,fontWeight:500,color:TEXT_MID,fontFamily:"'DM Mono',monospace"}}>{v}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {toast && <div className="toast">✓ {toast}</div>}
    </div>
  );
}
