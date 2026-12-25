import React, { useEffect, useMemo, useState } from 'react';
import {
    Linking,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { handleUnauthorized } from '@/utils/logout';

type GateState = {
    reason?: string | null;
    title?: string | null;
    message?: string | null;
    level?: string | null;
    retryAfter?: number | null;
    endsAt?: string | null;
    metadata?: Record<string, any>;
};

type Props = {
    state: GateState;
    onRetry: () => Promise<void> | void;
};

const BRAND = '#801818';
const CREAM = '#FFF7F3';
const MUTED = '#7B6F6F';

const TITLES: Record<string, string> = {
    maintenance: "We're doing some maintenance",
    incident: "We're experiencing an issue",
    vacation: "We're on a break",
    campus_paused: 'Your campus is paused',
    out_of_region: "TapMark isn't available here",
    suspended: 'Your account is on hold',
    location_required: 'Turn on location to continue',
};

const MESSAGES: Record<string, string> = {
    maintenance:
        'TapMark is temporarily unavailable while we make improvements. Please check back soon.',
    incident:
        'TapMark is temporarily unavailable while we fix an issue. Please check back soon.',
    vacation: "TapMark is paused for now. We'll be back soon.",
    campus_paused:
        'TapMark is temporarily paused on your campus. Please check back soon.',
    out_of_region:
        "TapMark is only available inside your campus service area. Move closer to campus and try again.",
    suspended:
        'Your account has been suspended. Please contact support if you think this is a mistake.',
    location_required:
        "Enable location access so we can confirm you're inside your campus service area.",
};

const GLYPHS: Record<string, string> = {
    maintenance: '!',
    incident: '!',
    vacation: 'Z',
    campus_paused: 'II',
    out_of_region: 'o',
    suspended: 'X',
    location_required: 'o',
};

function formatDistance(value: unknown): string | null {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return null;
    }
    if (value >= 1000) {
        return `${(value / 1000).toFixed(1)} km`;
    }
    return `${Math.round(value)} m`;
}

function formatRemaining(deadline?: number | null): string | null {
    if (!deadline) {
        return null;
    }
    const remaining = deadline - Date.now();
    if (!Number.isFinite(remaining) || remaining <= 0) {
        return null;
    }
    const minutes = Math.ceil(remaining / 60_000);
    if (minutes < 60) {
        return `Back in about ${minutes} minute${minutes === 1 ? '' : 's'}`;
    }
    const hours = Math.ceil(minutes / 60);
    return `Back in about ${hours} hour${hours === 1 ? '' : 's'}`;
}

export default function AccessGateScreen({ state, onRetry }: Props) {
    const deadline = useMemo(() => {
        if (typeof state.retryAfter === 'number' && state.retryAfter > 0) {
            return Date.now() + state.retryAfter * 1000;
        }
        if (state.endsAt) {
            const parsed = new Date(state.endsAt).getTime();
            return Number.isFinite(parsed) ? parsed : null;
        }
        return null;
    }, [state.retryAfter, state.endsAt]);

    const [remaining, setRemaining] = useState(() => formatRemaining(deadline));
    const [retrying, setRetrying] = useState(false);

    const reason = state.reason ?? 'unknown';
    const title = state.title || TITLES[reason] || "Something's up";
    const message = state.message || MESSAGES[reason] || 'Please try again in a moment.';
    const glyph = GLYPHS[reason] ?? '!';
    const distance = formatDistance(state.metadata?.distanceMeters);

    useEffect(() => {
        setRemaining(formatRemaining(deadline));
        if (!deadline) {
            return;
        }
        const interval = setInterval(() => {
            setRemaining(formatRemaining(deadline));
        }, 30_000);
        return () => clearInterval(interval);
    }, [deadline]);

    const canRetry = reason !== 'suspended';
    const showsSettings = reason === 'location_required';

    const secondaryAction = useMemo(() => {
        if (reason === 'suspended') {
            return { label: 'Log out', onPress: () => handleUnauthorized() };
        }
        if (showsSettings) {
            return {
                label: 'Open settings',
                onPress: () => {
                    if (Platform.OS === 'ios') {
                        Linking.openURL('app-settings:');
                    } else {
                        Linking.openSettings();
                    }
                },
            };
        }
        return { label: 'Log out', onPress: () => handleUnauthorized() };
    }, [reason, showsSettings]);

    const retry = async () => {
        if (retrying) {
            return;
        }
        setRetrying(true);
        try {
            await onRetry();
        } finally {
            setRetrying(false);
        }
    };

    return (
        <View style={styles.overlay} accessibilityViewIsModal>
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.content}>
                    <View style={styles.iconCircle}>
                        <Text style={styles.iconGlyph}>{glyph}</Text>
                    </View>

                    <Text style={styles.title}>{title}</Text>
                    <Text style={styles.message}>{message}</Text>

                    {distance ? (
                        <Text style={styles.detail}>You are about {distance} from campus.</Text>
                    ) : null}
                    {remaining ? <Text style={styles.detail}>{remaining}</Text> : null}

                    {canRetry ? (
                        <Pressable
                            onPress={retry}
                            style={({ pressed }) => [
                                styles.primaryButton,
                                pressed && styles.primaryButtonPressed,
                            ]}
                        >
                            <Text style={styles.primaryButtonText}>
                                {retrying ? 'Checking...' : 'Try again'}
                            </Text>
                        </Pressable>
                    ) : null}

                    <Pressable onPress={secondaryAction.onPress} style={styles.secondaryButton}>
                        <Text style={styles.secondaryButtonText}>{secondaryAction.label}</Text>
                    </Pressable>
                </View>

                <Text style={styles.footer}>TapMark</Text>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    overlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: CREAM,
        zIndex: 9999,
        elevation: 9999,
    },
    safeArea: {
        flex: 1,
        paddingHorizontal: 28,
        justifyContent: 'center',
    },
    content: {
        alignItems: 'center',
    },
    iconCircle: {
        width: 88,
        height: 88,
        borderRadius: 44,
        backgroundColor: 'rgba(128, 24, 24, 0.08)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 24,
    },
    iconGlyph: {
        fontSize: 36,
        fontWeight: '800',
        color: BRAND,
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        color: '#2A1D1D',
        textAlign: 'center',
        marginBottom: 12,
    },
    message: {
        fontSize: 15,
        lineHeight: 22,
        color: MUTED,
        textAlign: 'center',
        maxWidth: 340,
    },
    detail: {
        fontSize: 14,
        lineHeight: 20,
        color: BRAND,
        textAlign: 'center',
        marginTop: 12,
        fontWeight: '600',
    },
    primaryButton: {
        marginTop: 28,
        backgroundColor: BRAND,
        paddingHorizontal: 40,
        paddingVertical: 14,
        borderRadius: 14,
        minWidth: 200,
        alignItems: 'center',
    },
    primaryButtonPressed: {
        opacity: 0.85,
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '700',
    },
    secondaryButton: {
        marginTop: 16,
        paddingVertical: 10,
        paddingHorizontal: 20,
    },
    secondaryButtonText: {
        color: MUTED,
        fontSize: 14,
        fontWeight: '600',
    },
    footer: {
        position: 'absolute',
        bottom: 24,
        alignSelf: 'center',
        color: 'rgba(42, 29, 29, 0.3)',
        fontSize: 12,
        fontWeight: '600',
        letterSpacing: 1,
    },
});
