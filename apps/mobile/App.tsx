import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryProvider } from './src/providers/query-provider';
import { COLORS } from './src/theme';
import { useAuthStore } from './src/store/auth-store';
import DashboardScreen from './src/screens/DashboardScreen';
import TasksScreen from './src/screens/TasksScreen';
import SessionsScreen from './src/screens/SessionsScreen';
import AnalyticsScreen from './src/screens/AnalyticsScreen';
import TimerScreen from './src/screens/TimerScreen';
import BlocklistScreen from './src/screens/BlocklistScreen';
import NewTaskScreen from './src/screens/NewTaskScreen';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import { Spinner } from './src/components/ui/Spinner';
import Ionicons from '@expo/vector-icons/Ionicons';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TITLE_COLORS: Record<string, string> = {
  Dashboard: COLORS.accent,
  Tasks: COLORS.blue,
  Focus: COLORS.purple,
  Sessions: COLORS.accent,
  Analytics: COLORS.amber,
};

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

function TabIcon({
  focused,
  active,
  inactive,
  size,
  color,
}: {
  focused: boolean;
  active: IoniconName;
  inactive: IoniconName;
  size: number;
  color: string;
}) {
  return <Ionicons name={focused ? active : inactive} size={size} color={color} />;
}

function tabIcon(active: IoniconName, inactive: IoniconName) {
  return ({ focused, size, color }: { focused: boolean; size: number; color: string }) => (
    <TabIcon focused={focused} active={active} inactive={inactive} size={size} color={color} />
  );
}

function ProfileButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Open profile"
      style={styles.profileButton}
      hitSlop={8}
    >
      <Ionicons name="person-circle-outline" size={24} color={COLORS.muted} />
    </Pressable>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route, navigation }) => ({
        headerStyle: { backgroundColor: COLORS.bg },
        headerTintColor: COLORS.text,
        headerTitleStyle: { fontWeight: '700' },
        headerRight: () => (
          <ProfileButton onPress={() => navigation.navigate('Profile')} />
        ),
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
        },
        tabBarActiveTintColor: TITLE_COLORS[route.name] ?? COLORS.accent,
        tabBarInactiveTintColor: COLORS.muted,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
      })}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ tabBarIcon: tabIcon('grid', 'grid-outline') }}
      />
      <Tab.Screen
        name="Tasks"
        component={TasksScreen}
        options={{ tabBarIcon: tabIcon('checkbox', 'checkbox-outline') }}
      />
      <Tab.Screen
        name="Focus"
        component={TimerScreen}
        options={{
          headerShown: false,
          tabBarIcon: tabIcon('timer', 'timer-outline'),
        }}
      />
      <Tab.Screen
        name="Sessions"
        component={SessionsScreen}
        options={{ tabBarIcon: tabIcon('hourglass', 'hourglass-outline') }}
      />
      <Tab.Screen
        name="Analytics"
        component={AnalyticsScreen}
        options={{ tabBarIcon: tabIcon('bar-chart', 'bar-chart-outline') }}
      />
    </Tab.Navigator>
  );
}

function AuthScreens() {
  const [screen, setScreen] = useState<'login' | 'register'>('login');

  return screen === 'login' ? (
    <LoginScreen onSwitchToRegister={() => setScreen('register')} />
  ) : (
    <RegisterScreen onSwitchToLogin={() => setScreen('login')} />
  );
}

export default function App() {
  const token = useAuthStore((state) => state.token);
  const hydrated = useAuthStore((state) => state.hydrated);
  const hydrate = useAuthStore((state) => state.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <QueryProvider>
      <SafeAreaProvider>
        <StatusBar style="light" />
        {!hydrated ? (
          <View style={styles.loading}>
            <Spinner />
          </View>
        ) : !token ? (
          <AuthScreens />
        ) : (
          <NavigationContainer>
            <Stack.Navigator
              screenOptions={{
                headerStyle: { backgroundColor: COLORS.card },
                headerTintColor: COLORS.text,
                contentStyle: { backgroundColor: COLORS.bg },
              }}
            >
              <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
              <Stack.Screen
                name="Blocklist"
                component={BlocklistScreen}
                options={{ title: 'Apps bloqueadas', presentation: 'modal' }}
              />
              <Stack.Screen
                name="NewTask"
                component={NewTaskScreen}
                options={{ title: 'New Task', presentation: 'modal' }}
              />
              <Stack.Screen
                name="Profile"
                component={ProfileScreen}
                options={{ title: 'Profile' }}
              />
            </Stack.Navigator>
          </NavigationContainer>
        )}
      </SafeAreaProvider>
    </QueryProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bg,
  },
  profileButton: {
    marginRight: 16,
    padding: 2,
  },
});
