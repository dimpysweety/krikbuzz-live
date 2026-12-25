import { useState, useEffect } from 'react';
import { Trophy, MessageSquare, HelpCircle, Activity, ShieldAlert, Send, User, LogOut, Zap, Award, Play, Radio, ChevronRight } from 'lucide-react';

async function api(path, body, token) {
  const r = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body && JSON.stringify(body)
  });
  let d = {}; try { d = await r.json(); } catch { /* empty body */ }
  if (!r.ok) throw new Error(d.error || 'Request failed');
  return d;
}
const saved = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const card = 'bg-slate-900/50 border border-slate-800 rounded-3xl p-6';
const input = 'w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500';
const btn = 'bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg shadow-emerald-600/30 transition text-sm flex items-center justify-center gap-2';

export default function App() {
  const [token, setToken] = useState(saved('kb_token') || '');
  const [user, setUser] = useState(saved('kb_user'));
  const [tab, setTab] = useState('match');
  const [modal, setModal] = useState(false);
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [authErr, setAuthErr] = useState('');
  const [balls, setBalls] = useState([]);
  const [open, setOpen] = useState(null);
  const [conn, setConn] = useState('connecting');
  const [board, setBoard] = useState([]);
  const [chat, setChat] = useState([]);
  const [summary, setSummary] = useState(null);
  const [bucket, setBucket] = useState('6-10');
  const [chatText, setChatText] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [asking, setAsking] = useState(false);
  const [toast, setToast] = useState(null);

  const say = (type, message) => { setToast({ type, message }); setTimeout(() => setToast(null), 4000); };
  const need = fn => async e => {
    e.preventDefault();
    if (!token) return setModal(true);
    try { await fn(); } catch (x) { say('error', x.message); }
  };

  async function refresh() {
    try {
      const [m] = await api('/api/matches'); setOpen(m.openOver);
      setBoard((await api('/api/matches/demo/leaderboard')).leaderboard);
    } catch { /* retried on next ball */ }
  }

  useEffect(() => {
    let ws, timer, dead = false, since = null;
    const connect = async () => {
      try {
        if (since === null) { const [m] = await api('/api/matches'); since = Math.max(0, m.lastSeq - 40); }
      } catch { timer = setTimeout(connect, 2000); return; }
      // Reconnects send the last seq we saw, so the server replays exactly what we missed
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?matchId=demo&since=${since}`);
      ws.onopen = () => { setConn('live'); refresh(); api('/api/matches/demo/summary').then(d => d.highlights.length && setSummary(d)).catch(() => {}); };
      ws.onclose = () => { setConn('reconnecting'); if (!dead) timer = setTimeout(connect, 1000); };
      ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.type === 'ball') {
          if (m.seq <= since) return;
          since = m.seq; setBalls(p => [...p, m].slice(-150));
          if (m.overEnd || m.ball === 1) refresh();
        } else if (m.type === 'commentary') setBalls(p => p.map(b => b.seq === m.seq ? { ...b, commentary: m.text } : b));
        else if (m.type === 'summary') setSummary(m);
        else if (m.type === 'chat') setChat(p => p.some(x => x.id === m.id) ? p : [...p, m].slice(-100));
      };
    };
    connect();
    return () => { dead = true; clearTimeout(timer); ws?.close(); };
  }, []);

  const auth = async e => {
    e.preventDefault(); setAuthErr('');
    try {
      const d = await api('/api/auth/' + mode, form);
      setToken(d.token); setUser(d.user);
      localStorage.setItem('kb_token', d.token); localStorage.setItem('kb_user', JSON.stringify(d.user));
      setModal(false); say('success', `Welcome, ${d.user.name}!`);
    } catch (x) { setAuthErr(x.message); }
  };
  const logout = () => { setToken(''); setUser(null); localStorage.removeItem('kb_token'); localStorage.removeItem('kb_user'); say('success', 'Logged out'); };

  const last = balls.at(-1), sc = last?.score;
  const tabs = [['match', 'Match Feed', Activity], ['predict', 'Predictions', Trophy], ['chat', 'Live Chat', MessageSquare], ['ask', 'Ask the Match', HelpCircle], ...(user?.role === 'admin' ? [['admin', 'Admin', ShieldAlert]] : [])];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans antialiased">
      {toast && (
        <div role="status" className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-2xl text-sm font-medium border animate-fadeIn ${toast.type === 'success' ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200' : 'bg-rose-950/90 border-rose-500/50 text-rose-200'}`}>{toast.message}</div>
      )}

      <header className="bg-slate-900/80 backdrop-blur-md border-b border-slate-800 sticky top-0 z-40 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-tr from-emerald-600 to-teal-400 p-2 rounded-xl"><Radio className="w-6 h-6 text-white" aria-hidden /></div>
          <div>
            <h1 className="text-lg font-black tracking-wider flex items-center gap-2">KRIKBUZZ LIVE
              <span className={`text-[10px] uppercase px-2 py-0.5 rounded-full font-bold tracking-widest ${conn === 'live' ? 'bg-red-600 animate-pulse' : 'bg-amber-600'}`}>{conn === 'live' ? 'LIVE' : conn}</span>
            </h1>
            <p className="text-xs text-slate-400">Real-Time Cricket Match Centre</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
        <div className="hidden sm:flex items-center gap-1.5 bg-slate-800/80 px-2.5 py-1 rounded-full text-xs border border-slate-700">
          <span className={`w-2 h-2 rounded-full ${conn === 'live' ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`}></span>
          <span className="text-slate-300 capitalize">{conn === 'live' ? 'connected' : conn}</span>
        </div>
        {user ? (
          <div className="flex items-center gap-3 bg-slate-800/60 px-3 py-1.5 rounded-xl border border-slate-700">
            <div className="w-7 h-7 rounded-full bg-emerald-600/30 border border-emerald-500/50 flex items-center justify-center text-emerald-300 font-bold text-xs">{user.name[0].toUpperCase()}</div>
            <span className="hidden md:block text-xs font-semibold">{user.name} <span className="text-emerald-400 uppercase text-[10px]">{user.role}</span></span>
            <button onClick={logout} aria-label="Log out" className="text-slate-400 hover:text-rose-400"><LogOut className="w-4 h-4" /></button>
          </div>
        ) : (
          <button onClick={() => { setMode('login'); setModal(true); }} className={btn + ' text-xs px-4 py-2'}><User className="w-4 h-4" />Sign In</button>
        )}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 flex flex-col gap-6 pb-24">
        {!sc ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center animate-pulse text-slate-400">Loading live match feed…</div>
        ) : (
          <section aria-label="Scoreboard" className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none"></div>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <span className="text-xs font-bold text-emerald-400 tracking-widest uppercase bg-emerald-950/60 px-3 py-1 rounded-full border border-emerald-800/40">Live demo match</span>
                <h2 className="text-xl md:text-2xl font-extrabold mt-2">Mumbai vs Hyderabad</h2>
              </div>
              <div className="flex items-center bg-slate-950/60 px-4 py-2 rounded-2xl border border-slate-800">
                <div className="text-center px-3 border-r border-slate-800"><p className="text-[10px] text-slate-400 uppercase tracking-wider">Run Rate</p><p className="text-lg font-black text-emerald-400">{sc.runRate}</p></div>
                <div className="text-center px-3"><p className="text-[10px] text-slate-400 uppercase tracking-wider">Overs</p><p className="text-lg font-black">{sc.overs}</p></div>
              </div>
            </div>
            <div className="grid md:grid-cols-3 gap-6 items-center bg-slate-950/40 border border-slate-800/80 rounded-2xl p-6">
              <div className="text-center md:text-left">
                <p className="text-xs text-slate-400 uppercase font-bold tracking-widest">{last.team} · Innings {last.innings}</p>
                <p aria-live="polite" aria-label={`${sc.runs} for ${sc.wickets}`} className="mt-1 flex items-baseline justify-center md:justify-start gap-2">
                  <span className="text-4xl md:text-5xl font-black tabular-nums">{sc.runs}</span><span className="text-2xl font-bold text-slate-400">/ {sc.wickets}</span>
                </p>
              </div>
              <div className="space-y-2 border-y md:border-y-0 md:border-x border-slate-800 py-4 md:py-0 md:px-6 text-xs">
                <p className="flex justify-between"><span className="text-slate-400">Batting</span><b className="text-emerald-300">{last.batter}</b></p>
                <p className="flex justify-between"><span className="text-slate-400">Bowling</span><b className="text-rose-300">{last.bowler}</b></p>
              </div>
              <div className="text-center md:text-right">
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-950/60 px-3 py-1.5 rounded-xl border border-emerald-800/40"><Zap className="w-3.5 h-3.5" aria-hidden />{sc.target ? `Target ${sc.target}` : 'New ball every 2.5s'}</span>
              </div>
            </div>
            {summary?.highlights?.length > 0 && (
              <div className="mt-6 bg-emerald-950/30 border border-emerald-500/30 rounded-2xl p-5">
                <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2 mb-3"><Award className="w-4 h-4" aria-hidden />AI Innings Summary</h3>
                <ul className="space-y-2 text-sm text-slate-300">{summary.highlights.map((h, i) => <li key={i} className="flex gap-2"><ChevronRight className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden />{h}</li>)}</ul>
              </div>
            )}
          </section>
        )}

        <div role="tablist" className="flex overflow-x-auto gap-2 bg-slate-900/60 p-1.5 rounded-2xl border border-slate-800">
          {tabs.map(([id, label, Icon]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold shrink-0 transition ${tab === id ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}><Icon className="w-4 h-4" aria-hidden />{label}</button>
          ))}
        </div>

        {tab === 'match' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className={card + ' lg:col-span-2 flex flex-col h-[600px]'} aria-label="Ball by ball feed">
            <h3 className="text-sm font-bold flex items-center gap-2 pb-4 border-b border-slate-800 mb-4"><Activity className="w-4 h-4 text-emerald-400" aria-hidden />Ball-by-ball commentary</h3>
            <div className="flex-1 overflow-y-auto space-y-3 pr-2" aria-live="polite">
              {balls.length === 0 ? <p className="text-center py-16 text-slate-500 text-sm">Waiting for live deliveries…</p> : [...balls].reverse().map(b => {
                const tone = b.kind === 'wicket' ? 'bg-rose-950/60 border-rose-500/50 text-rose-300' : b.kind === 'wide' ? 'bg-amber-950/60 border-amber-500/50 text-amber-300' : b.runs >= 4 ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300' : 'bg-slate-900 border-slate-800 text-slate-300';
                return (
                  <div key={b.seq} className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 flex gap-4 hover:border-slate-700 transition">
                    <div className={`w-12 h-12 rounded-2xl flex flex-col items-center justify-center font-black text-sm shrink-0 border ${tone}`}>
                      <span>{b.kind === 'wicket' ? 'W' : b.kind === 'wide' ? 'Wd' : b.runs}</span>
                      <span className="text-[9px] uppercase opacity-70">{b.kind === 'run' ? 'runs' : b.kind}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex justify-between text-xs mb-1"><b className="text-slate-300">Over {b.over}.{b.ball} &bull; {b.batter} vs {b.bowler}</b><span className="text-[10px] text-slate-500">Seq #{b.seq}</span></p>
                      <p className="text-sm text-slate-200 font-medium leading-relaxed">{b.commentary}</p>
                      {b.kind === 'wicket' && <span className="inline-block mt-2 text-[11px] bg-rose-950/80 text-rose-300 px-2.5 py-0.5 rounded-md border border-rose-800/40 font-semibold">Wicket: {b.batter} is out</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <aside className={card + ' flex flex-col justify-between'} aria-label="Match quick stats">
            <div>
              <h3 className="text-sm font-bold mb-4 flex items-center gap-2"><Activity className="w-4 h-4 text-emerald-400" aria-hidden />Match quick stats</h3>
              <div className="space-y-4 text-sm">
                {[['Total overs', sc?.overs ?? '–', 'text-white'], ['Total wickets', sc?.wickets ?? '–', 'text-rose-400'], ['Run rate', sc?.runRate ?? '–', 'text-emerald-400'], ['Deliveries shown', balls.length, 'text-white']].map(([k, v, c]) => (
                  <div key={k} className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800 flex justify-between"><span className="text-slate-400">{k}</span><b className={c}>{v}</b></div>
                ))}
              </div>
            </div>
            <div className="mt-6 bg-emerald-950/20 border border-emerald-500/20 rounded-2xl p-4 text-center">
              <p className="text-xs text-emerald-300 font-medium">Connected over WebSocket. If you drop off, missed balls are replayed in order.</p>
            </div>
          </aside>
          </div>
        )}

        {tab === 'predict' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <form onSubmit={need(async () => { await api('/api/matches/demo/predictions', { innings: open.innings, over: open.over, bucket }, token); say('success', `Locked in ${bucket} for over ${open.over}`); refresh(); })} className={card + ' space-y-6'}>
              <h3 className="text-base font-bold flex items-center gap-2"><Trophy className="w-5 h-5 text-amber-400" aria-hidden />Over runs prediction</h3>
              <p className="text-xs text-slate-400">Predict the runs in <b>over {open?.over ?? '…'}</b> (innings {open?.innings ?? '…'}). 10 points for the right bucket, 3 for the one next to it. It locks when the over starts.</p>
              <div>
                <label htmlFor="target" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">Target over</label>
                <input id="target" disabled value={open ? `Over ${open.over} (innings ${open.innings})` : 'Loading…'} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-400 text-sm font-bold cursor-not-allowed" />
              </div>
              <p className="block text-xs font-semibold text-slate-300 uppercase tracking-wider -mb-3">Select runs bucket</p>
              <div className="grid grid-cols-3 gap-3">
                {[['0-5', '0 - 5 Runs', 'Low scoring'], ['6-10', '6 - 10 Runs', 'Moderate'], ['11+', '11+ Runs', 'Explosive']].map(([b, label, desc]) => (
                  <button key={b} type="button" aria-pressed={bucket === b} onClick={() => setBucket(b)} className={`p-4 rounded-2xl border font-black text-base transition ${bucket === b ? 'bg-emerald-600/20 border-emerald-500 text-white shadow-lg shadow-emerald-600/20' : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'}`}><span className="block">{label}</span><span className="block text-[10px] opacity-70 font-normal mt-1">{desc}</span></button>
                ))}
              </div>
              <button type="submit" disabled={!open} className={btn + ' w-full py-3.5'}><Trophy className="w-4 h-4" aria-hidden />Lock in prediction</button>
            </form>
            <section className={card} aria-label="Leaderboard">
              <h3 className="text-base font-bold flex items-center gap-2 mb-4"><Award className="w-5 h-5 text-emerald-400" aria-hidden />Live leaderboard</h3>
              {board.length === 0 ? <p className="text-center py-16 text-slate-500 text-sm">No predictions yet. Be the first!</p> : (
                <ol className="space-y-3">{board.map((p, i) => (
                  <li key={i} className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 flex items-center justify-between">
                    <span className="flex items-center gap-3"><b className={`w-8 h-8 rounded-xl text-xs flex items-center justify-center border ${i === 0 ? 'border-amber-500 text-amber-300 bg-amber-500/20' : 'border-slate-800 text-slate-400 bg-slate-900'}`}>#{i + 1}</b><span className="font-bold text-sm">{p.name}</span></span>
                    <span className="text-lg font-black text-emerald-400">{p.points} <span className="text-[10px] text-slate-500 uppercase">pts</span></span>
                  </li>))}</ol>
              )}
            </section>
          </div>
        )}

        {tab === 'chat' && (
          <section className={card + ' flex flex-col h-[600px]'} aria-label="Fan chat">
            <h3 className="text-sm font-bold flex items-center gap-2 pb-2"><MessageSquare className="w-4 h-4 text-emerald-400" aria-hidden />Fan chat</h3>
            <p className="text-xs text-slate-400 pb-4 border-b border-slate-800 mb-4">5 messages per 10 seconds · AI moderated</p>
            <div className="flex-1 overflow-y-auto space-y-3 pr-2 mb-4" aria-live="polite">
              {chat.length === 0 ? <p className="text-center py-20 text-slate-500 text-sm">No messages yet. Start the conversation!</p> : chat.map(m => (
                <div key={m.id} className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5">
                  <p className="flex justify-between text-xs mb-1"><b className="text-emerald-400">{m.name}</b><span className="text-[10px] text-slate-500">{new Date(m.at).toLocaleTimeString()}</span></p>
                  <p className="text-sm text-slate-200 break-words">{m.text}</p>
                </div>))}
            </div>
            <form onSubmit={need(async () => { await api('/api/matches/demo/chat', { text: chatText }, token); setChatText(''); })} className="flex gap-3">
              <input aria-label="Chat message" maxLength={200} value={chatText} onChange={e => setChatText(e.target.value)} placeholder={token ? 'Type a message…' : 'Sign in to chat…'} className={input + ' flex-1'} required />
              <button className={btn + ' px-6'}>Send<Send className="w-4 h-4" aria-hidden /></button>
            </form>
          </section>
        )}

        {tab === 'ask' && (
          <section className={card + ' max-w-3xl mx-auto w-full'} aria-label="Ask the match">
            <div className="text-center mb-6">
              <div className="inline-flex p-3 rounded-2xl bg-emerald-600/20 border border-emerald-500/30 text-emerald-400 mb-3"><HelpCircle className="w-8 h-8" aria-hidden /></div>
              <h3 className="text-xl font-extrabold">Ask the match</h3>
              <p className="text-xs text-slate-400 mt-1">AI works out what you are asking; server code calculates the numbers from stored balls. It never guesses.</p>
            </div>
            <form onSubmit={need(async () => { setAsking(true); setAnswer(''); try { setAnswer((await api('/api/matches/demo/ask', { question }, token)).answer); } finally { setAsking(false); } })} className="space-y-4">
              <textarea aria-label="Your question" rows={3} maxLength={200} value={question} onChange={e => setQuestion(e.target.value)} placeholder="e.g. Who is the top scorer? What is the score?" className={input} required />
              <button disabled={asking} className={btn + ' w-full py-3.5'}><Zap className="w-4 h-4" aria-hidden />{asking ? 'Checking the scorebook…' : 'Ask'}</button>
            </form>
            {answer && <div role="status" className="mt-6 bg-slate-950/80 border border-emerald-500/40 rounded-2xl p-6 animate-fadeIn"><h4 className="text-xs font-bold text-emerald-400 uppercase tracking-widest mb-2">Answer</h4><p className="text-base font-medium">{answer}</p></div>}
          </section>
        )}

        {tab === 'admin' && user?.role === 'admin' && (
          <section className={card + ' max-w-3xl mx-auto w-full'}>
            <h3 className="text-lg font-extrabold flex items-center gap-2 mb-4"><ShieldAlert className="w-5 h-5 text-rose-400" aria-hidden />Admin controls</h3>
            <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800 flex items-center justify-between gap-4">
              <p className="text-sm text-slate-300">Bowl one extra ball right now.</p>
              <button onClick={() => api('/api/matches/demo/simulate', {}, token).then(() => say('success', 'Ball bowled')).catch(x => say('error', x.message))} className={btn + ' px-4 py-2.5 text-xs'}><Play className="w-4 h-4" aria-hidden />Simulate ball</button>
            </div>
          </section>
        )}
      </main>

      {modal && (
        <div role="dialog" aria-modal="true" aria-label="Sign in" className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={auth} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-extrabold">{mode === 'login' ? 'Sign in to Krikbuzz Live' : 'Create fan account'}</h3>
              <button type="button" onClick={() => setModal(false)} aria-label="Close" className="text-slate-400 hover:text-white text-xl px-2">×</button>
            </div>
            {mode === 'signup' && <input aria-label="Full name" className={input} placeholder="Full name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required autoFocus />}
            <input aria-label="Email" type="email" className={input} placeholder="name@example.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required autoFocus={mode === 'login'} />
            <input aria-label="Password" type="password" className={input} placeholder="Password (6+ characters)" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
            {authErr && <p role="alert" className="text-xs text-rose-400 bg-rose-950/40 p-3 rounded-xl border border-rose-800/40">{authErr}</p>}
            <button className={btn + ' w-full py-3.5'}>{mode === 'login' ? 'Sign in' : 'Create account'}</button>
            <button type="button" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} className="block mx-auto text-xs text-emerald-400 hover:underline">{mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}</button>
          </form>
        </div>
      )}
    </div>
  );
}
