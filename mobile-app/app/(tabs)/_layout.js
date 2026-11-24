import { useEffect } from 'react';
import { Tabs, router } from 'expo-router';
import { View, Text, TouchableOpacity, Alert, Platform, useWindowDimensions } from 'react-native';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { useAuth } from '../../src/context/AuthContext';
import { ensureSmsPermission, pollAndRelayPendingSms } from '../../src/utils/smsRelay';

function TabSvgIcon({ name, color, focused }) {
  return (
    <View
      style={{
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 999,
        backgroundColor: focused ? 'rgba(37, 99, 235, 0.12)' : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {name === 'dashboard' && (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <Rect x="3" y="3" width="7" height="7" rx="1.5" />
          <Rect x="14" y="3" width="7" height="7" rx="1.5" />
          <Rect x="14" y="14" width="7" height="7" rx="1.5" />
          <Rect x="3" y="14" width="7" height="7" rx="1.5" />
        </Svg>
      )}
      {name === 'issue' && (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <Path d="M14 2v6h6" />
          <Path d="M12 18v-6" />
          <Path d="M9 15h6" />
        </Svg>
      )}
      {name === 'tickets' && (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
          <Rect x="9" y="3" width="6" height="4" rx="1" />
          <Path d="M9 12h6" />
          <Path d="M9 16h6" />
        </Svg>
      )}
      {name === 'scan' && (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M3 7V5a2 2 0 0 1 2-2h2" />
          <Path d="M17 3h2a2 2 0 0 1 2 2v2" />
          <Path d="M21 17v2a2 2 0 0 1-2 2h-2" />
          <Path d="M7 21H5a2 2 0 0 1-2-2v-2" />
          <Circle cx="12" cy="12" r="3" />
        </Svg>
      )}
      {name === 'account' && (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <Circle cx="12" cy="7" r="4" />
        </Svg>
      )}
    </View>
  );
}

export default function TabLayout() {
  const { signOut } = useAuth();
  const { width } = useWindowDimensions();
  const isIpadPro = width >= 720;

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
        headerStyle: {
          backgroundColor: '#0B192C',
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: 'rgba(255,255,255,0.08)',
        },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: isIpadPro ? 19 : 17,
          letterSpacing: -0.3,
        },
        headerRight: () => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginRight: 16 }}>
            {isIpadPro && (
              <View
                style={{
                  backgroundColor: 'rgba(16, 185, 129, 0.18)',
                  borderWidth: 1,
                  borderColor: 'rgba(16, 185, 129, 0.35)',
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                }}
              >
                <Text style={{ color: '#A7F3D0', fontSize: 11.5, fontWeight: '700' }}>
                  ● Bongabong TMO · iPad Pro Canvas
                </Text>
              </View>
            )}
            <TouchableOpacity
              onPress={handleHeaderSignOut}
              style={{
                paddingVertical: 6,
                paddingHorizontal: 14,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.14)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.18)',
              }}
              accessibilityRole="button"
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 12.5 }}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        ),
        tabBarActiveTintColor: '#2563EB',
        tabBarInactiveTintColor: '#64748B',
        tabBarLabelStyle: {
          fontSize: isIpadPro ? 12.5 : 11,
          fontWeight: '600',
          marginTop: 2,
        },
        tabBarStyle: {
          height: isIpadPro ? 74 : 66,
          paddingTop: 6,
          paddingBottom: isIpadPro ? 12 : 9,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: 'rgba(15, 23, 42, 0.08)',
          elevation: 12,
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.06,
          shadowRadius: 12,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Officer Command Center',
          tabBarLabel: 'Dashboard',
          tabBarIcon: ({ color, focused }) => <TabSvgIcon name="dashboard" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="issue"
        options={{
          title: 'Issue Citation Ticket',
          tabBarLabel: 'Issue Ticket',
          tabBarIcon: ({ color, focused }) => <TabSvgIcon name="issue" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="tickets"
        options={{
          title: 'Issued Citations',
          tabBarLabel: 'My Tickets',
          tabBarIcon: ({ color, focused }) => <TabSvgIcon name="tickets" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'AI License & ID Scanner',
          tabBarLabel: 'AI Scan',
          tabBarIcon: ({ color, focused }) => <TabSvgIcon name="scan" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="register"
        options={{
          href: null,
          title: 'Register Driver',
          tabBarLabel: 'Register',
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Officer Profile & System',
          tabBarLabel: 'Account',
          tabBarIcon: ({ color, focused }) => <TabSvgIcon name="account" color={color} focused={focused} />,
        }}
      />
    </Tabs>
  );
}
