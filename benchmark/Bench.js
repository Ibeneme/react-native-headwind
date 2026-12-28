// Put this file in an app that uses Headwind, NativeWind or Uniwind, show <Bench lib="name" />, and start with --no-dev --minify.
import { useLayoutEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
const N = 400, RUNS = 12, SKIP = 2;
const st = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0' },
  dot: { width: 40, height: 40, borderRadius: 9999, backgroundColor: '#3b82f6' }, col: { flex: 1 }, title: { fontSize: 16, lineHeight: 24, fontWeight: '700', color: '#0f172a' }, sub: { fontSize: 14, lineHeight: 20, color: '#64748b' } });
const Plain = ({ i }) => <View style={st.row}><View style={st.dot} /><View style={st.col}><Text style={st.title}>Row {i}</Text><Text style={st.sub}>Subtitle</Text></View></View>;
const Fixed = ({ i }) => <View className="flex-row items-center gap-3 rounded-xl border border-slate-200 bg-white p-3"><View className="h-10 w-10 rounded-full bg-blue-500" /><View className="flex-1"><Text className="text-base font-bold text-slate-900">Row {i}</Text><Text className="text-sm text-slate-500">Subtitle</Text></View></View>;
const Dark = ({ i }) => <View className="flex-row items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:bg-slate-900"><View className="h-10 w-10 rounded-full bg-blue-500 dark:bg-blue-400" /><View className="flex-1"><Text className="text-base font-bold text-slate-900 dark:text-white">Row {i}</Text><Text className="text-sm text-slate-500 dark:text-slate-400">Subtitle</Text></View></View>;
const Box = ({ className, children }) => <View className={className}>{children}</View>;
const Label = ({ className, children }) => <Text className={className}>{children}</Text>;
const Passed = ({ i }) => <Box className="flex-row items-center gap-3 rounded-xl border border-slate-200 bg-white p-3"><Box className="h-10 w-10 rounded-full bg-blue-500" /><Box className="flex-1"><Label className="text-base font-bold text-slate-900">Row {i}</Label><Label className="text-sm text-slate-500">Subtitle</Label></Box></Box>;
const KINDS = { Plain, Fixed, Dark, Passed };
const names = Object.keys(KINDS);
const list = Array.from({ length: N }, (_, i) => i);
export default function Bench({ lib }) {
  const [step, setStep] = useState(0);
  const start = useRef(0);
  const times = useRef({ Plain: [], Fixed: [], Dark: [], Passed: [] });
  const shown = step % 2 === 1; // odd: mounted, even: empty
  const turn = Math.floor(step / 2);
  const name = names[(turn + Math.floor(turn / names.length)) % names.length]; // rotate the order, so no kind always follows the same one
  const done = turn >= RUNS * names.length;
  const mid = (a) => { const s = a.slice(SKIP).sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const result = () => `RESULT ${lib} dev=${__DEV__} ` + names.map((n) => `${n}=${mid(times.current[n]).toFixed(1)}`).join(' ');
  useLayoutEffect(() => {
    if (shown) times.current[name].push(performance.now() - start.current);
    if (done) { console.log(result()); return; }
    const t = setTimeout(() => { start.current = performance.now(); setStep(step + 1); }, 60);
    return () => clearTimeout(t);
  }, [step]);
  const Row = KINDS[name];
  return <View style={{ flex: 1, paddingTop: 100 }}>
    <Text>{lib} {done ? 'done' : turn}</Text>
    {done ? names.map((n) => { const R = KINDS[n]; return <R key={n} i={n} />; }) : null}
    {shown && !done ? <ScrollView>{list.map((i) => <Row key={i} i={i} />)}</ScrollView> : null}</View>;
}
