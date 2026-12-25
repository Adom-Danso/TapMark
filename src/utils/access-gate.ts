/**
 * Access gate plumbing shared by the API client and the UI.
 *
 * The backend tags every blocked response with `X-TapMark-Reason` (and puts the
 * same decision in the body), so any request can surface the gate without the
 * caller having to know about it.
 */

export type GateReason =
    | 'maintenance'
    | 'incident'
    | 'vacation'
    | 'campus_paused'
    | 'out_of_region'
    | 'suspended'
    | 'location_required'
    | (string & {});

export type GateLevel = 'block' | 'read_only' | 'feature';

export type GatePayload = {
    allowed: false;
    reason: GateReason;
    audience?: string | null;
    level?: GateLevel | null;
    feature?: string | null;
    title?: string | null;
    message?: string | null;
    retryAfter?: number | null;
    endsAt?: string | null;
    metadata?: Record<string, any>;
};

type Listener = (payload: GatePayload) => void;

let listener: Listener | null = null;

export function subscribeToAccessGate(callback: Listener): () => void {
    listener = callback;
    return () => {
        if (listener === callback) {
            listener = null;
        }
    };
}

export function reportAccessGate(payload: GatePayload): void {
    listener?.(payload);
}

export function extractAccessGatePayload(error: any): GatePayload | null {
    const response = error?.response;
    const body = response?.data;
    const headerReason =
        response?.headers?.['x-tapmark-reason'] ?? response?.headers?.['X-TapMark-Reason'];

    if (!body && !headerReason) {
        return null;
    }

    const detail = body?.detail && typeof body.detail === 'object' ? body.detail : body ?? {};
    const reason = detail?.reason ?? headerReason;

    if (!reason) {
        return null;
    }

    return {
        ...detail,
        allowed: false,
        reason,
    };
}
