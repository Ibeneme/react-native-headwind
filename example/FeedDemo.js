import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

const CARDS = [
  ['Clay studio', 'h-56', 'bg-orange-300'], ['Night swim', 'h-40', 'bg-sky-400'], ['Fern wall', 'h-44', 'bg-emerald-400'],
  ['Pink dunes', 'h-60', 'bg-rose-300'], ['Paper lamps', 'h-52', 'bg-amber-300'], ['Late train', 'h-40', 'bg-indigo-400'],
  ['Tide pool', 'h-44', 'bg-teal-400'], ['Plum season', 'h-56', 'bg-fuchsia-400'],
].map(([title, height, color], index) => ({ title, height, color, index }));
const TABS = ['For you', 'Following', 'Saved'];
const TAB_WIDTH = 104;
const ACTIONS = ['Photo', 'Board', 'Note'];

function Card({ card, onSave }) {
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <View className="animate-card-cascade" style={{ animationDelay: Math.min(card.index, 7) * 60 }}>
      <Pressable accessibilityRole="imagebutton" accessibilityLabel={card.title}
        className={`press-zoom rounded-3xl ${card.height} ${card.color}`} />
      <View className="flex-row items-center px-1 pt-1">
        <Text numberOfLines={1} className="flex-1 text-sm font-semibold text-zinc-800 dark:text-zinc-100">{card.title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Like ${card.title}`} accessibilityState={{ selected: liked }}
          onPress={() => setLiked(!liked)} className={`size-10 items-center justify-center ${liked ? 'animate-like-burst' : ''}`}>
          <Text className={`text-xl ${liked ? 'text-rose-500' : 'text-zinc-400'}`}>{liked ? '♥' : '♡'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Save ${card.title}`} accessibilityState={{ selected: saved }}
          onPress={() => { setSaved(!saved); if (!saved) onSave(card.title); }}
          className={`h-8 justify-center rounded-full px-3 ${saved ? 'animate-save-pop bg-zinc-900 dark:bg-white' : 'bg-zinc-200 dark:bg-zinc-800'}`}>
          <Text className={`text-xs font-bold ${saved ? 'text-white dark:text-zinc-900' : 'text-zinc-700 dark:text-zinc-200'}`}>{saved ? 'Saved' : 'Save'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function FeedDemo() {
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), 1200);
    return () => clearTimeout(timer);
  }, [tab]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 1800);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <View className="flex-1 bg-white dark:bg-zinc-950">
      <View className="items-center gap-3 pt-16 pb-3">
        <View className="h-11 flex-row rounded-full bg-zinc-100 dark:bg-zinc-900">
          <View className="animate-tab-pill absolute h-11 rounded-full bg-zinc-900 dark:bg-white"
            style={{ width: TAB_WIDTH, transform: [{ translateX: tab * TAB_WIDTH }] }} />
          {TABS.map((label, i) => (
            <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: tab === i }} onPress={() => setTab(i)}
              className="items-center justify-center" style={{ width: TAB_WIDTH }}>
              <Text className={`transition-colors text-sm font-bold ${tab === i ? 'text-white dark:text-zinc-900' : 'text-zinc-500'}`}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <View className="flex-row gap-1">
          {TABS.map((label, i) => (
            <View key={label} className={`animate-dot-stretch h-2 rounded-full ${tab === i ? 'w-6 bg-zinc-900 dark:bg-white' : 'w-2 bg-zinc-300 dark:bg-zinc-700'}`} />
          ))}
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="flex-row gap-3 px-3 pb-32">
        {[0, 1].map((column) => (
          <View key={column} className="flex-1 gap-3">
            {CARDS.filter((card) => card.index % 2 === column).map((card) => (loading
              ? <View key={card.title} className={`animate-shimmer rounded-3xl bg-zinc-200 dark:bg-zinc-800 ${card.height}`} />
              : <Card key={`${tab}-${card.title}`} card={card} onSave={setToast} />))}
          </View>
        ))}
      </ScrollView>

      {toast ? (
        <View key={toast} accessibilityLiveRegion="polite"
          className="animate-toast-in absolute top-36 self-center rounded-full bg-zinc-900 px-5 py-3 shadow-lg dark:bg-white">
          <Text className="font-bold text-white dark:text-zinc-900">Saved {toast}</Text>
        </View>
      ) : null}

      <View className="absolute right-5 bottom-10 items-end gap-3">
        {menu ? ACTIONS.map((label, i) => (
          <Pressable key={label} accessibilityRole="button" onPress={() => setMenu(false)}
            className="animate-fab-item press rounded-full bg-zinc-900 px-5 py-3 dark:bg-white"
            style={{ animationDelay: (ACTIONS.length - 1 - i) * 50 }}>
            <Text className="font-bold text-white dark:text-zinc-900">{label}</Text>
          </Pressable>
        )) : null}
        <Pressable accessibilityRole="button" accessibilityLabel={menu ? 'Close menu' : 'Create'} onPress={() => setMenu(!menu)}
          className="animate-glow press size-16 items-center justify-center rounded-full bg-rose-500">
          <Text className={`transition-transform duration-200 text-3xl text-white ${menu ? 'rotate-45' : 'rotate-0'}`}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}
