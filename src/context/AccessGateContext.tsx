import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { AppState, Modal, View, type AppStateStatus } from 'react-native';
import * as Location from 'expo-location';

import { axiosInstance } from '@/utils/axios-instance';
import { getTokens } from '@/utils/tokens';
import AccessGateScreen from '@/components/AccessGateScreen';
import ReadOnlyBanner from '@/components/ReadOnlyBanner';
import { extractAccessGatePayload, subscribeToAccessGate, type GatePayload } from '@/utils/access-gate';

export type AccessStatus = 'unknown' | 'checking' | 'allowed' | 'blocked';

export type AccessState = {
    status: AccessStatus;
    reason?: string | null;
    audience?: string | null;
    level?: string | null;
    feature?: string | null;
    title?: string | null;
    message?: string | null;
    retryAfter?: number | null;
    endsAt?: string | null;
    metadata?: Record<string, any>;
};

type AccessGateContextValue = {
    state: AccessState;
    isBlocked: boolean;
    isReadOnly: boolean;
    canWrite: (feature?: string) => boolean;
    refresh: () => Promise<void>;
};

const AccessGateContext = createContext<AccessGateContextValue | null>(null);

const ALLOWED: AccessState = { status: 'allowed' };
const CHECK_INTERVAL_MS = 60_000;
const BLOCKED_RECHECK_MS = 30_000;

function blockedState(payload: GatePayload): AccessState {
    return {
        status: 'blocked',
        reason: payload.reason,
        audience: payload.audience,
        level: payload.level,
        feature: payload.feature,
        title: payload.title,
        message: payload.message,
        retryAfter: payload.retryAfter ?? null,
        endsAt: payload.endsAt ?? null,
        metadata: payload.metadata ?? {},
    };
}

async function currentCoordinates(prompt = false): Promise<{ lat: number; lng: number } | null> {
    try {
        const permission = prompt
            ? await Location.requestForegroundPermissionsAsync()
            : await Location.getForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
            return null;
        }

        const lastKnown = await Location.getLastKnownPositionAsync({
            maxAge: 120_000,
            requiredAccuracy: 1_000,
        });
        const position =
            lastKnown ??
            (await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
            }));

        if (!position) {
            return null;
        }

        return {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
        };
    } catch {
        return null;
    }
}

export function AccessGateProvider({ children }: { children: React.ReactNode }) {
    const [state, setState] = useState<AccessState>({ status: 'unknown' });
    const stateRef = useRef<AccessState>(state);
    const inFlight = useRef(false);

    useEffect(() => {
        stateRef.current = state;
    }, [state]);

    const refresh = useCallback(async () => {
        if (inFlight.current) {
            return;
        }
        inFlight.current = true;

        try {
            const { accessToken } = await getTokens();
            if (!accessToken) {
                setState(ALLOWED);
                return;
            }

            const coords = await currentCoordinates();

            try {
                const response = await axiosInstance.get('/access', {
                    params: coords ?? undefined,
                    timeout: 10_000,
                });

                let data = response.data;

                // A geofence restriction can only be evaluated with a location.
                // Ask for permission only at that point, not on every launch.
                if (data?.allowed === false && data?.reason === 'location_required') {
                    const precise = await currentCoordinates(true);
                    if (precise) {
                        const retry = await axiosInstance.get('/access', {
                            params: precise,
                            timeout: 10_000,
                        });
                        data = retry.data;
                    }
                }

                if (data?.allowed === false) {
                    setState(blockedState(data as GatePayload));
                } else {
                    setState(ALLOWED);
                }
            } catch (error: any) {
                const payload = extractAccessGatePayload(error);
                if (payload) {
                    setState(blockedState(payload));
                    return;
                }
                // Network failure: never lock a user out because we could not
                // reach the server. Keep an existing block, otherwise allow.
                setState(previous =>
                    previous.status === 'blocked' ? previous : ALLOWED,
                );
            }
        } finally {
            inFlight.current = false;
        }
    }, []);

    // Any gated API call can surface a restriction immediately.
    useEffect(() => {
        return subscribeToAccessGate(payload => {
            setState(blockedState(payload));
        });
    }, []);

    // Check on mount and whenever the app returns to the foreground.
    useEffect(() => {
        refresh();

        const onAppStateChange = (next: AppStateStatus) => {
            if (next === 'active') {
                refresh();
            }
        };

        const subscription = AppState.addEventListener('change', onAppStateChange);
        return () => subscription.remove();
    }, [refresh]);

    // Poll while authenticated so a restriction that starts mid-session is
    // picked up without waiting for a user action.
    useEffect(() => {
        const interval = setInterval(
            refresh,
            state.status === 'blocked' ? BLOCKED_RECHECK_MS : CHECK_INTERVAL_MS,
        );
        return () => clearInterval(interval);
    }, [refresh, state.status]);

    const value = useMemo<AccessGateContextValue>(() => {
        const isBlocked = state.status === 'blocked';

        return {
            state,
            isBlocked,
            isReadOnly: isBlocked && state.level === 'read_only',
            canWrite: (feature?: string) => {
                if (!isBlocked) {
                    return true;
                }
                if (state.level === 'read_only') {
                    return false;
                }
                if (state.level === 'feature') {
                    return !!feature && feature !== state.feature;
                }
                return false;
            },
            refresh,
        };
    }, [state, refresh]);

    const isSoftBlock =
        state.status === 'blocked' &&
        (state.level === 'read_only' || state.level === 'feature');

    return (
        <AccessGateContext.Provider value={value}>
            <View style={{ flex: 1 }}>
                {isSoftBlock ? <ReadOnlyBanner message={state.message} /> : null}
                {children}
                {state.status === 'blocked' && !isSoftBlock ? (
                    <Modal
                        visible
                        transparent={false}
                        animationType="fade"
                        onRequestClose={() => {}}
                    >
                        <AccessGateScreen state={state} onRetry={refresh} />
                    </Modal>
                ) : null}
            </View>
        </AccessGateContext.Provider>
    );
}

export function useAccessGate(): AccessGateContextValue {
    const context = useContext(AccessGateContext);
    if (!context) {
        throw new Error('useAccessGate must be used inside an AccessGateProvider');
    }
    return context;
}
