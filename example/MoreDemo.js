// Shows states, themes, gradients, safe areas, exits, springs and the motion components.
// Needs react-native-reanimated, react-native-worklets and react-native-safe-area-context.
// The theme button needs this in global.css, and { themes: true } in babel.config.js:
//   @theme { --color-brand: #7c3aed; }
//   .theme-ocean { --color-brand: #0284c7; }
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { setTheme, useTheme } from 'react-native-headwind';
import { CountUp, MotionScroll, ScrollEffect, Swipe } from 'react-native-headwind/motion';

const long = 'A long sentence that keeps going and going until there is no more room left for it on the screen, so it has to be cut.';

function Section({ title, children }) {
  return (
    <ScrollEffect className="gap-3 bg-white px-5 py-4">
      <Text className="text-lg font-bold text-slate-900">{title}</Text>
      {children}
    </ScrollEffect>
  );
}

function Button({ label, ...props }) {
  return (
    <Pressable accessibilityRole="button" className="group press rounded-full bg-brand px-5 py-3 disabled:bg-slate-300" {...props}>
      <Text className="text-center font-semibold text-white group-active:text-yellow-200 group-disabled:text-slate-500">{label}</Text>
    </Pressable>
  );
}

export default function MoreDemo() {
  const theme = useTheme();
  const [shown, setShown] = useState(true);
  const [total, setTotal] = useState(1250);
  const [cards, setCards] = useState(['Swipe me away', 'Me too', 'And me']);
  return (
    <View className="flex-1 bg-white">
      <MotionScroll contentContainerClassName="pb-32">
        <ScrollEffect effect="parallax">
          <View className="h-[40vh] items-center justify-center bg-linear-to-br from-violet-600 via-fuchsia-500 to-orange-400 pt-safe">
            <CountUp to={total} format={(n) => `$${Math.round(n)}`} className="text-5xl font-bold tabular-nums text-white" />
          </View>
        </ScrollEffect>
        <Section title="States">
          <TextInput accessibilityLabel="Email" placeholder="Tap to focus"
            className="rounded-xl border-2 border-slate-200 p-4 placeholder-slate-400 focus:border-brand" />
          <Button label="Add $500" onPress={() => setTotal(total + 500)} />
          <Button label="Disabled" disabled />
        </Section>
        <Section title="Themes">
          <Button label={`Theme: ${theme ?? 'normal'}`} onPress={() => setTheme(theme ? null : 'ocean')} />
        </Section>
        <Section title="Exit animations and springs">
          <Button label={shown ? 'Hide' : 'Show'} onPress={() => setShown(!shown)} />
          <View className="h-16">
            {shown && (
              <View className="h-16 items-center justify-center rounded-2xl bg-emerald-400 animate-fade-up ease-spring-bouncy duration-700 exit-slide-right">
                <Text className="font-semibold">In with a spring, out to the right</Text>
              </View>
            )}
          </View>
        </Section>
        <Section title="Text and lists">
          <Text className="truncate text-slate-700">{long}</Text>
          <Text className="line-clamp-2 text-slate-700">{long}</Text>
          <View className="divide-y divide-slate-300 rounded-xl border border-slate-300">
            {['One', 'Two', 'Three'].map((name) => <Text key={name} className="p-3">{name}</Text>)}
          </View>
        </Section>
        <Section title="Swipe">
          <View className="min-h-48 gap-2">
            {cards.map((name) => (
              <Swipe key={name} onSwipe={() => setCards((all) => all.filter((c) => c !== name))}
                className="rounded-xl bg-white p-4 shadow-lg shadow-red-500/50">
                <Text>{name}</Text>
              </Swipe>
            ))}
          </View>
        </Section>
        <Section title="Effects">
          <View className="flex-row gap-4">
            <View className="size-16 rounded-xl bg-rose-500 outline-2 outline-offset-2 outline-dashed outline-rose-500" />
            <View className="size-16 rounded-xl bg-rose-500 brightness-50" />
            <View className="size-16 origin-top-left rotate-12 rounded-xl bg-rose-500" />
            <View className="size-16 rounded-full bg-radial from-yellow-200 to-rose-500" />
          </View>
        </Section>
      </MotionScroll>
      <View className="absolute inset-x-0 bottom-0 bg-slate-900 px-5 pt-3 pb-safe">
        <Text className="py-2 text-center text-white">This bar stays above the home bar</Text>
      </View>
    </View>
  );
}
