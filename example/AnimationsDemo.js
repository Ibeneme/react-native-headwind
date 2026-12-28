import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

const GROUPS = {
  Main: ['animate-enter', 'animate-sheet-up', 'animate-modal-in', 'animate-toast-in'],
  Modern: ['animate-card-cascade', 'animate-save-pop', 'animate-fab-item', 'animate-glow'],
  Entrances: ['animate-fade-in', 'animate-fade-up', 'animate-fade-down', 'animate-slide-in-left', 'animate-slide-in-right',
    'animate-zoom-in', 'animate-pop', 'animate-flip-in', 'animate-blur-rise'],
  Attention: ['animate-shake', 'animate-wiggle', 'animate-tada', 'animate-jelly'],
  Loops: ['animate-spin', 'animate-pulse', 'animate-bounce', 'animate-float', 'animate-heartbeat', 'animate-ping'],
};
const PRESSES = ['press', 'press-lift', 'press-zoom', 'transition active:scale-90 active:bg-violet-700'];

const Title = ({ children }) => <Text className="mt-8 mb-3 text-lg font-bold text-slate-900 dark:text-white">{children}</Text>;

export default function AnimationsDemo() {
  const [run, setRun] = useState(0);
  const [liked, setLiked] = useState(true);
  const [tab, setTab] = useState(0);
  return (
    <View className="flex-1 bg-slate-50 dark:bg-slate-950">
      <ScrollView className="flex-1" contentContainerClassName="px-5 pt-16 pb-28">
        <Text className="text-3xl font-bold text-slate-900 dark:text-white">Animations</Text>

        {Object.entries(GROUPS).map(([group, names]) => (
          <View key={group}>
            <Title>{group}</Title>
            <View className="flex-row flex-wrap gap-3">
              {names.map((name) => (
                <View key={name} className="h-28 w-[31%] items-center justify-between overflow-hidden rounded-2xl bg-white p-3 dark:bg-slate-900">
                  <View className="flex-1 justify-center">
                    <View animated key={run} className={`size-10 rounded-xl bg-violet-500 ${name}`} />
                  </View>
                  <Text className="text-xs text-slate-500">{name.replace('animate-', '')}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}

        <Title>Shimmer</Title>
        <View className="gap-3">
          <View className="animate-shimmer h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <View className="animate-shimmer h-4 w-2/3 rounded-full bg-slate-200 dark:bg-slate-800" />
        </View>

        <Title>Like burst, tab pill and dots</Title>
        <View className="flex-row items-center justify-between">
          <Pressable accessibilityRole="button" accessibilityLabel="Like" onPress={() => setLiked(!liked)}
            className={`size-14 items-center justify-center ${liked ? 'animate-like-burst' : ''}`}>
            <Text className={`text-4xl ${liked ? 'text-rose-500' : 'text-slate-300'}`}>♥</Text>
          </Pressable>
          <View className="h-10 w-48 flex-row rounded-full bg-slate-200 dark:bg-slate-800">
            <View className="animate-tab-pill absolute h-10 w-16 rounded-full bg-violet-500" style={{ transform: [{ translateX: tab * 64 }] }} />
            {['One', 'Two', 'Three'].map((label, i) => (
              <Pressable key={label} accessibilityRole="tab" onPress={() => setTab(i)} className="w-16 items-center justify-center">
                <Text className={`transition-colors text-sm font-bold ${tab === i ? 'text-white' : 'text-slate-500'}`}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <View className="flex-row gap-1">
            {[0, 1, 2].map((i) => (
              <View key={i} className={`animate-dot-stretch h-2 rounded-full ${tab === i ? 'w-6 bg-violet-500' : 'w-2 bg-slate-300'}`} />
            ))}
          </View>
        </View>

        <Title>Hold these</Title>
        <View className="gap-3">
          {PRESSES.map((name) => (
            <Pressable animated key={name} accessibilityRole="button" className={`rounded-2xl bg-violet-500 p-4 ${name}`}>
              <Text className="text-center font-bold text-white">{name}</Text>
            </Pressable>
          ))}
        </View>

        <Title>Staggered list</Title>
        <View className="gap-2">
          {Array.from({ length: 10 }, (_, index) => (
            <View key={`${run}-${index}`} className="animate-enter rounded-2xl bg-white p-4 dark:bg-slate-900"
              style={{ animationDelay: Math.min(index, 7) * 60 }}>
              <Text className="text-slate-700 dark:text-slate-200">Row {index + 1}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <Pressable accessibilityRole="button" onPress={() => setRun(run + 1)}
        className="press absolute bottom-10 self-center rounded-full bg-slate-900 px-8 py-4 dark:bg-white">
        <Text className="font-bold text-white dark:text-slate-900">Replay</Text>
      </Pressable>
    </View>
  );
}
