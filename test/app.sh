#!/bin/sh
# Builds a fresh Expo app with this copy of Headwind for iOS, Android and web.
# Usage: npm run test:app [folder]   (the folder is kept, so you can start the app from it)
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
app=${1:-$(mktemp -d)/app}
npx --yes create-expo-app@latest "$app" --template blank --no-install
pack=$(cd "$root" && npm pack --silent --pack-destination "$(dirname "$app")")
cd "$app"
npm install --no-audit --no-fund "../$pack"
npx expo install babel-preset-expo react-dom react-native-web react-native-reanimated react-native-worklets react-native-safe-area-context expo-image @expo/vector-icons
npx react-native-headwind init
cp "$root"/example/*.js .
cat >> global.css <<'CSS'
@theme { --color-brand: #7c3aed; --animate-wobble: wobble 1s ease-in-out infinite;
  @keyframes wobble { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } } }
.theme-ocean { --color-brand: #0284c7; }
CSS
sed -i.bak "s|'react-native-headwind/babel'|['react-native-headwind/babel', { themes: true }]|" babel.config.js
cat > App.js <<'JS'
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import More from './MoreDemo';
import Animations from './AnimationsDemo';
import Feed from './FeedDemo';

const screens = [More, Animations, Feed];
export default function App() {
  const [n, setN] = useState(0);
  const Screen = screens[n];
  return (
    <SafeAreaProvider>
      <Screen />
      <Pressable accessibilityLabel="Next demo" className="absolute left-3 top-safe flex-row items-center gap-2 rounded-full bg-white p-2 shadow-md"
        onPress={() => setN((n + 1) % screens.length)}>
        <Ionicons name="albums" className="size-6 text-red-500" />
        <Image source={require('./assets/icon.png')} className="size-6 object-contain" />
        <View className="size-4 bg-brand animate-wobble" />
        <Text>Next</Text>
      </Pressable>
    </SafeAreaProvider>
  );
}
JS
CI=1 npx expo export --platform all
for folder in ios android; do test -d "dist/_expo/static/js/$folder"; done
test -f dist/index.html
echo "App ready in $app"
