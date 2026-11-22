import { useEffect } from 'react';
import { Tabs, router } from 'expo-router';
import { Text, TouchableOpacity, Alert, Platform } from 'react-native';
import { useAuth } from '../../src/context/AuthContext';
import { ensureSmsPermission, pollAndRelayPendingSms } from '../../src/utils/smsRelay';

function Icon({ symbol }) {
  return <Text style={{ fontSize: 20 }}>{symbol}</Text>;
}

export default function TabLayout() {
  const { signOut } = useAuth();

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    ensureSmsPermission().then(() => {
      pollAndRelayPendingSms();
    });
    const timer = setInterval(() => {
      pollAndRelayPendingSms();
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  const handleHeaderSignOut = () => {
    const doLogout = async () => {
      try {
        await signOut();
        router.replace('/login');
      } catch (e) {
        console.error('Logout error:', e);
      }
    };

    if (Platform.OS === 'web') {
      const confirmed = typeof window !== 'undefined' && window.confirm
        ? window.confirm('Are you sure you want to sign out?')
        : true;
      if (confirmed) doLogout();
    } else {
      Alert.alert(
        'Sign Out',
        'Are you sure you want to sign out?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sign Out', style: 'destructive', onPress: doLogout },
        ]
      );
    }
  };

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#1B4FD8' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        headerRight: () => (
          <TouchableOpacity
            onPress={handleHeaderSignOut}
            style={{
              marginRight: 16,
              paddingVertical: 5,
              paddingHorizontal: 12,
              borderRadius: 6,
              backgroundColor: 'rgba(255,255,255,0.18)',
            }}
            accessibilityRole="button"
          >
            <Text style={{ color: '#fff', fontWeight: '600', fontSize: 13 }}>Sign out</Text>
          </TouchableOpacity>
        ),
        tabBarActiveTintColor: '#1B4FD8',
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarStyle: { borderTopWidth: 1, borderTopColor: '#E5E7EB' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarLabel: 'Dashboard',
          tabBarIcon: ({ color }) => <Icon symbol="◎" />,
        }}
      />
      <Tabs.Screen
        name="issue"
        options={{
          title: 'Issue Ticket',
          tabBarLabel: 'Issue Ticket',
          tabBarIcon: ({ color }) => <Icon symbol="▤" />,
        }}
      />
      <Tabs.Screen
        name="tickets"
        options={{
          title: 'My Tickets',
          tabBarLabel: 'My Tickets',
          tabBarIcon: ({ color }) => <Icon symbol="≡" />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'AI License Scanner',
          tabBarLabel: 'AI Scan',
          tabBarIcon: ({ color }) => <Icon symbol="📷" />,
        }}
      />
      <Tabs.Screen
        name="register"
        options={{
          href: null, title: 'Register Driver',
          tabBarLabel: 'Register',
          tabBarIcon: ({ color }) => <Icon symbol="+" />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Account',
          tabBarLabel: 'Account',
          tabBarIcon: ({ color }) => <Icon symbol="👤" />,
        }}
      />
    </Tabs>
  );
}
