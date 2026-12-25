import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ImageBackground, StyleSheet, Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Toast from 'react-native-toast-message';
import * as SplashScreen from "expo-splash-screen"
import * as Notifications from 'expo-notifications';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import WelcomePage from './src/screens/auth/WelcomePage';
import LoginPage from './src/screens/auth/LoginPage';
import SignupPage from './src/screens/auth/SignupPage';
import ForgotPasswordPage from './src/screens/auth/ForgotPasswordPage';
import OtpPage from './src/screens/auth/OtpPage';
import BottomTabs from './BottomTabs';
import { FavoritesProvider } from './src/context/FavoritesContext';
import { PaymentMethodsProvider } from './src/context/PaymentMethodsContext';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import React from 'react';
import { getTokens } from '@/utils/tokens';
import CustomSplashScreen from './src/screens/Main/SplashScreen';
import { navigationRef } from './src/navigation/navigationRef';
import { AccessGateProvider } from './src/context/AccessGateContext';


const queryClient = new QueryClient();

const Stack = createNativeStackNavigator();
SplashScreen.preventAutoHideAsync()
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function App() {
  const [isAppReady, setIsAppReady] = useState(false)
  const [initialScreen, setInitialScreen] = useState('Welcome');
  const lastNotificationResponse = Notifications.useLastNotificationResponse();
  const handledNotificationId = React.useRef<string | null>(null);

  React.useEffect(() => {
    const prepareApp = async () => {
      try {
        const { accessToken, refreshToken } = await getTokens();
        if (accessToken && refreshToken) {
          setInitialScreen('Splash');
        } else {
          // No tokens found, user is not authenticated
          setInitialScreen('Welcome');
        }
      } catch (error: any) {
        setInitialScreen('Welcome');
      } finally {
        setIsAppReady(true);
      }
    }
    prepareApp();
  }, [])

  React.useEffect(() => {
    if (!lastNotificationResponse) {
      return;
    }

    const request = lastNotificationResponse.notification.request;
    if (handledNotificationId.current === request.identifier) {
      return;
    }
    handledNotificationId.current = request.identifier;

    const data = request.content.data as {
      type?: string;
      temp_order_id?: string;
      cart_id?: string;
      cartId?: string;
      payment_method?: string;
      delivery_address_gps_location?: { lat?: number; lng?: number };
    };

    if (data?.type === 'pending-payment' && data.temp_order_id) {
      const navigateToPayment = () => {
        (navigationRef as any).navigate('Main', {
          screen: 'Cart',
          params: {
            screen: 'Payment',
            params: {
              paymentType: data.payment_method || 'mobile-money',
              tempOrderId: data.temp_order_id,
              cartId: data.cart_id || data.cartId,
              deliveryLat: data.delivery_address_gps_location?.lat,
              deliveryLng: data.delivery_address_gps_location?.lng,
            },
          },
        });
      };

      if (navigationRef.isReady()) {
        navigateToPayment();
        Notifications.clearLastNotificationResponse();
      } else {
        // Cold start: wait for the navigation container to mount.
        const timeout = setTimeout(() => {
          navigateToPayment();
          Notifications.clearLastNotificationResponse();
        }, 750);
        return () => clearTimeout(timeout);
      }
      return;
    }

    Notifications.clearLastNotificationResponse();
  }, [lastNotificationResponse])

  React.useEffect(() => {
    if (isAppReady) {
      SplashScreen.hideAsync();
    }
  }, [isAppReady]);

  if (!isAppReady) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          <AccessGateProvider>
            <FavoritesProvider>
              <PaymentMethodsProvider>
                <NavigationContainer ref={navigationRef}>

                  <Stack.Navigator
                    initialRouteName={initialScreen}
                    screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
                  >
                    <Stack.Screen name="Welcome" component={WelcomePage} />
                    <Stack.Screen name="Login" component={LoginPage} />
                    <Stack.Screen name="Signup" component={SignupPage} />
                    <Stack.Screen name="ForgotPassword" component={ForgotPasswordPage} />
                    <Stack.Screen name="Otp" component={OtpPage} />
                    <Stack.Screen name="Splash" component={CustomSplashScreen} />
                    <Stack.Screen name="Main" component={BottomTabs} />
                  </Stack.Navigator>
                  <Toast />
                </NavigationContainer>
              </PaymentMethodsProvider>
            </FavoritesProvider>
          </AccessGateProvider>
        </QueryClientProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
