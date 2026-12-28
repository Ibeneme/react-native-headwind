// Shows brothers, groups, peers, grid, containers, before/after, and colors that change while the app runs.
// Needs @theme { --color-brand: #7c3aed; } in global.css.
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { setVars } from 'react-native-headwind';

// No special prop is needed when classes come from outside.
const Title = ({ className, children }) => <Text className={className}>{children}</Text>;
const Row = ({ className, children }) => <View className={className}><Text>{children}</Text></View>;
const COLORS = ['#7c3aed', '#0f766e', '#e11d48'];

export default function SelectorsDemo() {
  const [names, setNames] = useState(['Ada', 'Grace', 'Linus']);
  const [wide, setWide] = useState(true);
  const [look, setLook] = useState('text-slate-900');
  return (
    <ScrollView className="flex-1 bg-white" contentContainerClassName="gap-4 px-5 pt-28 pb-safe">
      <Title className={`text-lg font-bold truncate ${look}`}>This title gets all its classes from outside and is cut</Title>
      <View className="rounded-xl border border-slate-300">
        {names.map((name) => (
          <Row key={name} className="p-3 even:bg-slate-100 first:rounded-t-xl first:bg-amber-200 last:rounded-b-xl last:pb-6">{name}</Row>
        ))}
      </View>
      <View className="flex-row gap-2">
        <Pressable accessibilityRole="button" className="flex-1 rounded-full bg-brand p-3 hover:opacity-70"
          onPress={() => setNames((all) => [...all, `New ${all.length + 1}`])}>
          <Text className="text-center text-white">Add</Text>
        </Pressable>
        {COLORS.map((color) => (
          <Pressable key={color} accessibilityRole="button" accessibilityLabel={`Color ${color}`} className="size-11 rounded-full"
            style={{ backgroundColor: color }} onPress={() => setVars({ '--color-brand': color })} />
        ))}
      </View>
      <View>
        <TextInput accessibilityLabel="Name" placeholder="Focus me" className="peer rounded-xl border border-slate-300 p-3 focus:border-brand" />
        <Text className="pt-1 text-slate-400 peer-focus:text-brand">I change color when the input has focus</Text>
      </View>
      <Pressable accessibilityRole="button" className="group/card rounded-xl bg-brand/20 p-3" onPress={() => setLook('text-rose-600 animate-tada')}>
        <View className="group rounded-lg bg-white p-3">
          <Text className="group-active/card:text-rose-600">Named group: press the card. The title shakes.</Text>
        </View>
      </Pressable>
      <View className="grid grid-cols-3 gap-3">
        <View className="col-span-2 h-12 rounded-lg bg-brand" />
        {[1, 2, 3, 4].map((n) => <View key={n} className="h-12 rounded-lg bg-brand/50" />)}
        <View className="col-span-full h-6 rounded-lg bg-brand" />
      </View>
      <Pressable accessibilityRole="button" className={wide ? 'w-full' : 'w-1/2'} onPress={() => setWide(!wide)}>
        <View className="@container rounded-xl bg-slate-200 p-3">
          <View className="gap-2 @[300px]:flex-row">
            <Text className="@[300px]:font-bold">Container:</Text><Text>tap to resize</Text>
          </View>
        </View>
      </Pressable>
      <View className="flex-row items-center gap-2 before:size-3 before:rounded-full before:bg-brand after:content-['new'] after:text-brand">
        <Text>before and after</Text>
      </View>
      <View className="flex-row gap-2 *:rounded-md *:bg-slate-200 *:p-2"><Text>All</Text><Text>children</Text><Text>styled</Text></View>
    </ScrollView>
  );
}
