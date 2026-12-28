// Only imported by files that use a *-safe class, so react-native-safe-area-context stays optional.
import { useContext } from 'react';
import { SafeAreaInsetsContext, initialWindowMetrics } from 'react-native-safe-area-context';

// Without a SafeAreaProvider, use the insets from when the app started.
export const useInsets = () => useContext(SafeAreaInsetsContext) ?? initialWindowMetrics?.insets;
