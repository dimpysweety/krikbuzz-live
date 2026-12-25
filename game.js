export const TEAMS = [
  { name: 'Mumbai', bat: ['Arjun','Rohan','Kabir','Dev','Ishan','Vivaan','Aditya','Neel','Yash','Om','Parth'] },
  { name: 'Hyderabad', bat: ['Sai','Kiran','Imran','Varun','Teja','Nikhil','Rahul','Farhan','Ajay','Manoj','Ravi'] }];
export const OVERS = 20;
export const bucketOf = r => r <= 5 ? '0-5' : r <= 10 ? '6-10' : '11+';
const ORDER = ['0-5','6-10','11+'];
// "3 for the next one" is read as: the neighbouring bucket
export const points = (pick, runs) => {
  const d = Math.abs(ORDER.indexOf(pick) - ORDER.indexOf(bucketOf(runs)));
  return d === 0 ? 10 : d === 1 ? 3 : 0;
};
const fresh = (game, innings, target = null) => ({ game, innings, target, runs: 0, wickets: 0, legal: 0,
  striker: 0, other: 1, over: 1, done: false });

// Derives the next delivery from the last stored ball, so a restart resumes correctly
export function nextBall(last, rnd = Math.random) {
  let s = !last ? fresh(1, 1) : !last.state.done ? { ...last.state }
    : last.innings === 1 ? fresh(last.game, 2, last.state.runs + 1) : fresh(last.game + 1, 1);
  const bat = TEAMS[s.innings - 1], bowl = TEAMS[2 - s.innings];
  const over = s.over, ball = (s.legal % 6) + 1;
  const batter = bat.bat[s.striker], bowler = bowl.bat[10 - ((over - 1) % 5)];
  const x = rnd();
  const kind = x < .04 ? 'wide' : x < .09 ? 'wicket' : 'run';
  const runs = kind === 'wide' ? 1 : kind === 'wicket' ? 0
    : [0,0,0,1,1,1,1,2,2,3,4,4,6][Math.floor(rnd() * 13)];
  s.runs += runs;
  if (kind !== 'wide') s.legal++;
  if (kind === 'wicket') { s.wickets++; s.striker = Math.min(s.wickets + 1, 10); }
  if (kind === 'run' && runs % 2) [s.striker, s.other] = [s.other, s.striker];
  const overEnd = kind !== 'wide' && s.legal % 6 === 0;
  if (overEnd) { [s.striker, s.other] = [s.other, s.striker]; s.over++; }
  s.done = s.wickets === 10 || s.legal === OVERS * 6 || (s.target !== null && s.runs >= s.target);
  return { game: s.game, innings: s.innings, over, ball, batter, bowler, team: bat.name, kind, runs,
    overEnd: overEnd || s.done, score: { runs: s.runs, wickets: s.wickets, overs: `${Math.floor(s.legal / 6)}.${s.legal % 6}`,
      runRate: s.legal ? +(s.runs * 6 / s.legal).toFixed(2) : 0, target: s.target }, state: s };
}

// The only over fans may predict: the next one that has not started
export function openOver(last) {
  if (!last) return { game: 1, innings: 1, over: 1 };
  const { game, innings, state } = last;
  if (state.done) return { game: innings === 2 ? game + 1 : game, innings: innings === 2 ? 1 : 2, over: 1 };
  const started = !last.overEnd;
  const over = started ? state.over + 1 : state.over;
  if (over > OVERS) return { game: innings === 2 ? game + 1 : game, innings: innings === 2 ? 1 : 2, over: 1 };
  return { game, innings, over };
}

export function makeLimiter(max = 5, ms = 10000) {
  const hits = new Map();
  return (key, now = Date.now()) => {
    const recent = (hits.get(key) || []).filter(t => now - t < ms);
    const ok = recent.length < max;
    if (ok) recent.push(now);
    hits.set(key, recent);
    return ok;
  };
}

// Every number in an answer is computed here, never by the LLM
export function answer(intent, player, balls) {
  const no = "I can't answer that from the match data.";
  const last = balls.at(-1);
  if (!last) return no;
  const inn = balls.filter(b => b.innings === last.innings);
  const tally = (list, key, val) => list.reduce((m, b) => (m[b[key]] = (m[b[key]] || 0) + val(b), m), {});
  const bat = tally(balls, 'batter', b => b.kind === 'run' ? b.runs : 0);
  const top = m => Object.entries(m).sort((a, b) => b[1] - a[1])[0];
  const s = last.score;
  if (intent === 'score') return `${last.team} are ${s.runs}/${s.wickets} after ${s.overs} overs.`;
  if (intent === 'run_rate') return `${last.team}'s run rate is ${s.runRate}.`;
  if (intent === 'top_scorer') { const [n, r] = top(bat); return `${n} is the top scorer this match with ${r} runs.`; }
  if (intent === 'player_runs' && Object.hasOwn(bat, player)) return `${player} has ${bat[player]} runs this match.`;
  if (intent === 'top_wicket_taker') {
    const w = top(tally(balls, 'bowler', b => b.kind === 'wicket' ? 1 : 0));
    return w[1] ? `${w[0]} has the most wickets this match: ${w[1]}.` : 'No wickets have fallen yet.';
  }
  if (intent === 'sixes') return `${inn.filter(b => b.kind === 'run' && b.runs === 6).length} sixes in this innings.`;
  if (intent === 'last_wicket') {
    const w = balls.findLast(b => b.kind === 'wicket');
    return w ? `${w.batter} was out to ${w.bowler}.` : 'No wickets have fallen yet.';
  }
  return no;
}

// Deterministic innings highlights: every number comes from the stored balls
export function highlights(inn) {
  const last = inn.at(-1), sc = last.score;
  const bat = {}, overs = {};
  for (const b of inn) {
    if (b.kind === 'run') bat[b.batter] = (bat[b.batter] || 0) + b.runs;
    overs[b.over] = (overs[b.over] || 0) + b.runs;
  }
  const [who, runs] = Object.entries(bat).sort((a, b) => b[1] - a[1])[0] || ['Nobody', 0];
  const [ov, ovRuns] = Object.entries(overs).sort((a, b) => b[1] - a[1])[0];
  const count = n => inn.filter(b => b.kind === 'run' && b.runs === n).length;
  return [`${last.team} finished on ${sc.runs}/${sc.wickets} after ${sc.overs} overs.`,
    `${who} top-scored with ${runs} runs.`,
    `Over ${ov} was the costliest with ${ovRuns} runs, and the innings had ${count(6)} sixes and ${count(4)} fours.`];
}
