// The family streak API (see worker/). Without EXPO_PUBLIC_FAMILY_API the feature is hidden.

const API = process.env.EXPO_PUBLIC_FAMILY_API;

export const FAMILY_ENABLED = !!API;

export interface Family {
  code: string;
  streak: number; // days in a row, ending on lastDay
  lastDay: string | null;
  members: { name: string; lastDay: string | null; isMe: boolean }[];
}

export class FamilyError extends Error {}

async function request<T>(method: string, path: string, token?: string, body?: object): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new FamilyError(data?.error ?? 'server_error');
  return data;
}

export const startFamily = (name: string) => request<{ token: string }>('POST', '/families', undefined, { name });
export const joinFamily = (name: string, code: string) =>
  request<{ token: string }>('POST', '/families/join', undefined, { name, code });
export const getFamily = (token: string) => request<Family>('GET', '/family', token);
export const sendDay = (token: string, day: string) => request<Family>('POST', '/family/days', token, { day });
export const leaveFamily = (token: string) => request<unknown>('DELETE', '/family', token);

const MESSAGES: Record<string, string> = {
  no_such_family: 'এই কোডের কোনো পরিবার পাওয়া যায়নি। কোডটি আরেকবার দেখুন।',
  family_full: 'এই পরিবারে আর জায়গা নেই।',
  slow_down: 'অনেকবার চেষ্টা হয়েছে। এক মিনিট পরে আবার করুন।',
  bad_name: 'নামটি ১ থেকে ৩০ অক্ষরের মধ্যে লিখুন।',
};

export const familyErrorMessage = (err: unknown) =>
  (err instanceof FamilyError && MESSAGES[err.message]) || 'সংযোগ করা যাচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।';
