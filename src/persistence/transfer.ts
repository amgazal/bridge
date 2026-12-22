import { STATE_VERSION } from '../state/initialState';
import { hydrate, personalSnapshot, type PersonalSnapshot } from './codec';
import { browserRepository, sameFields } from './repository';

export interface GuestCopy {
  revision: string;
  data: PersonalSnapshot;
}
export function guestCopy(): GuestCopy | null {
  // Read only. Opening the account panel must never rewrite a guest record.
  try {
    const raw = JSON.parse(localStorage.getItem('bridge.state') ?? 'null');
    if (raw?.version !== STATE_VERSION || typeof raw.revision !== 'string') return null;
    const state = hydrate(raw);
    if (!state) return null;
    const data = personalSnapshot(state);
    if (!sameFields({ ...data, revision: raw.revision }, raw)) return null;
    return { revision: raw.revision, data };
  } catch {
    return null;
  }
}

// A repeat import into the same account must produce identical IDs, including inactive attempts.
export async function forAccount(copy: GuestCopy, owner: string) {
  const data = structuredClone(copy.data);
  data.profileId = owner;
  for (const item of [data.cpt, ...data.otherInstances]) {
    item.ownerId = owner;
    const bytes = new Uint8Array(
      await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(owner + '/' + copy.revision + '/' + item.instanceId),
      ),
    );
    bytes[6] = (bytes[6] & 15) | 128;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
    item.instanceId = [
      hex.slice(0, 8),
      hex.slice(8, 12),
      hex.slice(12, 16),
      hex.slice(16, 20),
      hex.slice(20),
    ].join('-');
  }
  // SQL stores numeric fields as integers.
  if (data.profile.fullTimeSemestersCompleted)
    data.profile.fullTimeSemestersCompleted = String(
      Number(data.profile.fullTimeSemestersCompleted),
    );
  for (const item of [data.cpt, ...data.otherInstances])
    if (item.internship.hoursPerWeek)
      item.internship.hoursPerWeek = String(Number(item.internship.hoursPerWeek));
  return data;
}

export async function removeVerified(
  copy: GuestCopy,
  verified: PersonalSnapshot,
  signal: AbortSignal,
) {
  const expected = await forAccount(copy, verified.profileId);
  if (signal.aborted || !sameFields(expected, verified) || !sameFields(copy, guestCopy()))
    return false;
  return (await browserRepository().clear()).ok;
}
