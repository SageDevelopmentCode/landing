import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { StripeProvider } from '@stripe/stripe-react-native';
import { DancingScript_700Bold } from '@expo-google-fonts/dancing-script';
import { Merriweather_400Regular, Merriweather_700Bold, useFonts } from '@expo-google-fonts/merriweather';
import { Poppins_400Regular, Poppins_600SemiBold } from '@expo-google-fonts/poppins';
import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
} from '@expo-google-fonts/nunito';
import { GochiHand_400Regular } from '@expo-google-fonts/gochi-hand';
import { Stack, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as Sentry from '@sentry/react-native';
import { useCallback, useEffect, useRef } from 'react';
import { Alert, AppState, Linking, Text, useColorScheme } from 'react-native';
import * as Device from 'expo-device';
import * as SecureStore from 'expo-secure-store';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import SplashView from '@/components/SplashView';
import { supabase } from '@/lib/supabase';
import { AuthProvider } from '@/contexts/AuthContext';
import { useAppUpdatePrompt } from '@/hooks/useAppUpdatePrompt';
import { registerForPushNotificationsAsync, isExpoGo } from '@/lib/notifications';
import { STRIPE_PUBLISHABLE_KEY, STRIPE_URL_SCHEME } from '@/constants/stripe';

SplashScreen.preventAutoHideAsync();

// Upper bound on how long the native splash can stay up while we route.
const SPLASH_TIMEOUT_MS = 8_000;

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  environment: __DEV__ ? 'development' : 'production',
  tracesSampleRate: 0.2,
});

// Get this device's Expo push token and save it for the signed-in user.
// Runs outside the auth listener (see the note in RootLayout).
// Resolves true only once the token is saved; false means no token was
// obtained (no permission, timeout, etc.) and the caller may try again later.
// Throws if saving the token fails.
async function registerPushToken(): Promise<boolean> {
  const token = await registerForPushNotificationsAsync();
  if (token) {
    const { error: tokenSaveError } = await supabase.functions.invoke('save-push-token', {
      body: { push_token: token },
    });
    if (tokenSaveError) {
      console.error('[push-token] save error:', tokenSaveError.message);
      throw tokenSaveError;
    }
    return true;
  }
  if (!Device.isDevice || isExpoGo) return false;
  const Notifs = require('expo-notifications') as typeof import('expo-notifications');
  const { status } = await Notifs.getPermissionsAsync();
  console.log('[push-token] registration returned null, permission status:', status);
  if (status !== 'denied') return false;
  const shown = await SecureStore.getItemAsync('notif_prompt_v1');
  if (shown) return false;
  await SecureStore.setItemAsync('notif_prompt_v1', '1');
  setTimeout(() => {
    Alert.alert(
      'Enable Notifications',
      "You'll miss messages if notifications are turned off. Tap Open Settings to enable them for Sagefield.",
      [
        { text: 'Later', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]
    );
  }, 1500);
  return false;
}

function RootLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const pathname = usePathname();
  // Refs so routeFromSession stays stable and the startup effect runs once.
  const routerRef = useRef(router);
  routerRef.current = router;
  const userRoleRef = useRef<string | null>(null);
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const routingRef = useRef(false);
  // User whose push token is saved, and user with a registration in flight.
  const pushRegisteredForRef = useRef<string | null>(null);
  const pushRegisteringForRef = useRef<string | null>(null);
  const [fontsLoaded, fontError] = useFonts({
    DancingScript_700Bold,
    Merriweather_400Regular,
    Merriweather_700Bold,
    Poppins_400Regular,
    Poppins_600SemiBold,
    // Garden design system (parent Home previews)
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    GochiHand_400Regular,
  });

  useAppUpdatePrompt();

  // A font failure must not block startup; fall back to system fonts.
  const fontsReady = fontsLoaded || !!fontError;

  // Route a signed-in user from the Welcome screen to their home. Returns
  // false when there is no session, so the caller can leave them on Welcome.
  const routeFromSession = useCallback(async (): Promise<boolean> => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return false;
    const { data } = await supabase
      .schema('admin')
      .from('users')
      .select('role')
      .eq('id', session.user.id)
      .single();
    userRoleRef.current = data?.role ?? null;
    Sentry.setUser({ id: session.user.id, email: session.user.email ?? undefined });
    Sentry.addBreadcrumb({ message: `Authenticated as ${data?.role ?? 'unknown'}`, category: 'auth' });
    if (data?.role === 'parent') {
      const { data: grant } = await supabase
        .schema('parent_app')
        .from('dashboard_access_grants')
        .select('owner_id')
        .eq('grantee_id', session.user.id)
        .eq('status', 'active')
        .maybeSingle();
      if (grant) {
        routerRef.current.replace('/(tabs)/home');
      } else {
        const { data: enrolled } = await supabase
          .schema('parent_app')
          .from('applications')
          .select('id')
          .eq('user_id', session.user.id)
          .eq('status', 'enrolled')
          .limit(1);
        if ((enrolled?.length ?? 0) > 0) {
          routerRef.current.replace('/(tabs)/home');
        } else {
          routerRef.current.replace('/not-enrolled');
        }
      }
    } else {
      routerRef.current.replace('/(staff)/home');
    }
    // Push registration runs from the onAuthStateChange listener below
    // (INITIAL_SESSION), so it never holds up the splash screen.
    return true;
  }, []);

  useEffect(() => {
    if (!fontsReady) return;
    let cancelled = false;
    // Safety net: never leave the user on the native splash, even if a
    // network/native call below hangs.
    const splashTimeout = setTimeout(() => {
      Sentry.captureMessage('Startup routing timed out; hiding splash', {
        level: 'warning',
        tags: { area: 'startup' },
      });
      void SplashScreen.hideAsync().catch(() => {});
    }, SPLASH_TIMEOUT_MS);

    routingRef.current = true;
    routeFromSession()
      .catch((error) => {
        if (cancelled) return;
        console.error('[startup] routing failed:', error);
        Sentry.captureException(error, { tags: { area: 'startup' } });
      })
      .finally(() => {
        routingRef.current = false;
        clearTimeout(splashTimeout);
        void SplashScreen.hideAsync().catch(() => {});
      });

    return () => {
      cancelled = true;
      clearTimeout(splashTimeout);
    };
  }, [fontsReady, routeFromSession]);

  // If the session couldn't be read at cold start (e.g. the app launched in the
  // background while the phone was locked), the user is left on Welcome even
  // though their tokens are still stored. Check again whenever the app comes
  // to the foreground while Welcome is showing.
  useEffect(() => {
    if (!fontsReady) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || routingRef.current) return;
      if (pathnameRef.current !== '/') return;
      routingRef.current = true;
      routeFromSession()
        .then((routed) => {
          if (routed) {
            Sentry.addBreadcrumb({ message: 'Restored session on foreground', category: 'auth' });
          }
        })
        .catch((error) => {
          Sentry.captureException(error, { tags: { area: 'startup', reason: 'foreground-retry' } });
        })
        .finally(() => {
          routingRef.current = false;
        });
    });
    return () => sub.remove();
  }, [fontsReady, routeFromSession]);

  useEffect(() => {
    // IMPORTANT: keep this callback synchronous and never await a Supabase call
    // in it. auth-js awaits listeners while it holds its startup lock, and any
    // Supabase request needs that lock (via getSession), so awaiting one here
    // deadlocks every request in the app. Defer the work with setTimeout.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        Sentry.setUser(null);
        pushRegisteredForRef.current = null;
        pushRegisteringForRef.current = null;
        return;
      }
      // TOKEN_REFRESHED fires periodically while the app is open, so a failed
      // registration gets retried without needing a fresh sign-in.
      if (
        (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') &&
        session
      ) {
        const userId = session.user.id;
        if (pushRegisteredForRef.current === userId) return;
        if (pushRegisteringForRef.current === userId) return;
        pushRegisteringForRef.current = userId;
        setTimeout(() => {
          registerPushToken()
            .then((saved) => {
              // Only a saved token counts; otherwise the next auth event retries.
              if (saved && pushRegisteringForRef.current === userId) {
                pushRegisteredForRef.current = userId;
              }
            })
            .catch((error) => {
              Sentry.captureException(error, { tags: { area: 'push-token-save' } });
            })
            .finally(() => {
              if (pushRegisteringForRef.current === userId) {
                pushRegisteringForRef.current = null;
              }
            });
        }, 0);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (isExpoGo) return;
    const Notifications = require('expo-notifications') as typeof import('expo-notifications');
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as {
        conversationId?: string;
        postId?: string;
        activityId?: string;
        channelId?: string;
        role?: string;
        todoId?: string;
        assigneeId?: string;
      };
      if (data.todoId) {
        router.push({
          pathname: '/(staff)/todos',
          params: { person: data.assigneeId ?? '', todoId: data.todoId },
        });
        return;
      }
      if (data.postId) {
        router.push({ pathname: '/(tabs)/feed/[postId]', params: { postId: data.postId } });
        return;
      }
      if (data.activityId) {
        router.push({
          pathname: '/(tabs)/home',
          params: { activityId: data.activityId },
        });
        return;
      }
      if (data.channelId) {
        const role = data.role ?? userRoleRef.current;
        if (role === 'parent') {
          router.push({
            pathname: '/(tabs)/messages/channel/[channelId]',
            params: { channelId: data.channelId },
          });
        } else {
          router.push({
            pathname: '/(staff)/messages/channel/[channelId]',
            params: { channelId: data.channelId },
          });
        }
        return;
      }
      if (!data?.conversationId) return;
      const role = data.role ?? userRoleRef.current;
      if (role === 'parent') {
        router.push({ pathname: '/(tabs)/messages/[id]', params: { id: data.conversationId } });
      } else {
        router.push({ pathname: '/(staff)/messages/[id]', params: { id: data.conversationId } });
      }
    });
    return () => sub.remove();
  }, []);

  if (!fontsReady) return <SplashView />;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <AuthProvider>
        <StripeProvider
          publishableKey={STRIPE_PUBLISHABLE_KEY}
          urlScheme={STRIPE_URL_SCHEME}
        >
          <Sentry.ErrorBoundary fallback={<Text style={{ padding: 32 }}>Something went wrong. Please restart the app.</Text>}>
            <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: '#ffffff' } }}>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
                <Stack.Screen name="(staff)" options={{ gestureEnabled: false }} />
                <Stack.Screen
                  name="interested"
                  options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }}
                />
                <Stack.Screen name="impersonate-parent" options={{ headerShown: false }} />
              </Stack>
            </ThemeProvider>
          </Sentry.ErrorBoundary>
        </StripeProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

export default Sentry.wrap(RootLayout);
