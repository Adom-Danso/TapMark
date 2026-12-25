import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function ReadOnlyBanner({ message }: { message?: string | null }) {
    return (
        <View style={styles.container}>
            <View style={styles.badge}>
                <Text style={styles.badgeText}>i</Text>
            </View>
            <Text style={styles.text} numberOfLines={2}>
                {message || 'Browsing only right now — some actions are paused.'}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#FFF3D6',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#F0D79A',
    },
    badge: {
        width: 16,
        height: 16,
        borderRadius: 8,
        backgroundColor: '#8A5A00',
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeText: {
        color: '#FFFFFF',
        fontSize: 10,
        fontWeight: '800',
    },
    text: {
        flex: 1,
        color: '#8A5A00',
        fontSize: 12,
        lineHeight: 17,
        fontWeight: '600',
    },
});
