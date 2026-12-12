import { ProjectorPayload } from '../types/mun';

export const PROJECTOR_CHANNEL_NAME = 'rapporteur_projector_channel';
export const PROJECTOR_SNAPSHOT_KEY = 'rapporteur_projector_snapshot_v1';

let sharedChannel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  if (!sharedChannel) {
    sharedChannel = new BroadcastChannel(PROJECTOR_CHANNEL_NAME);
  }
  return sharedChannel;
}

export function broadcastProjectorPayload(
  payload: ProjectorPayload,
  targetWindow?: Window | null
): void {
  try {
    localStorage.setItem(PROJECTOR_SNAPSHOT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }

  if (targetWindow && !targetWindow.closed) {
    try {
      targetWindow.postMessage(payload, '*');
    } catch {
      // Ignore cross-window errors
    }
  }

  const ch = getChannel();
  if (ch) {
    try {
      ch.postMessage(payload);
    } catch {
      // Ignore closed channel errors
    }
  }
}

export function loadCachedProjectorPayload(): ProjectorPayload | null {
  try {
    const raw = localStorage.getItem(PROJECTOR_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProjectorPayload;
    if (parsed && parsed.type === 'RAPPORTEUR_PROJECTOR_SYNC' && parsed.state) {
      return parsed;
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

export function subscribeProjectorPayload(
  onPayload: (payload: ProjectorPayload) => void
): () => void {
  const handleWindowMessage = (event: MessageEvent) => {
    const data = event.data as ProjectorPayload | undefined;
    if (data && data.type === 'RAPPORTEUR_PROJECTOR_SYNC') {
      onPayload(data);
    }
  };
  window.addEventListener('message', handleWindowMessage);

  const ch = getChannel();
  const handleChannelMessage = (event: MessageEvent) => {
    const data = event.data as ProjectorPayload | undefined;
    if (data && data.type === 'RAPPORTEUR_PROJECTOR_SYNC') {
      onPayload(data);
    }
  };
  ch?.addEventListener('message', handleChannelMessage);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === PROJECTOR_SNAPSHOT_KEY && event.newValue) {
      try {
        const parsed = JSON.parse(event.newValue) as ProjectorPayload;
        if (parsed && parsed.type === 'RAPPORTEUR_PROJECTOR_SYNC') {
          onPayload(parsed);
        }
      } catch {
        // Ignore
      }
    }
  };
  window.addEventListener('storage', handleStorage);

  // Announce readiness so the Rapporteur console sends an immediate snapshot
  try {
    window.opener?.postMessage({ type: 'RAPPORTEUR_PROJECTOR_READY' }, '*');
  } catch {
    // Ignore
  }
  try {
    ch?.postMessage({ type: 'RAPPORTEUR_PROJECTOR_READY' });
  } catch {
    // Ignore
  }

  return () => {
    window.removeEventListener('message', handleWindowMessage);
    ch?.removeEventListener('message', handleChannelMessage);
    window.removeEventListener('storage', handleStorage);
  };
}
