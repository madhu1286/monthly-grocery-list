import { AppState, GroceryItem, GroceryUnit, MonthlyGroceryList } from './types';

const STORAGE_KEY = 'mom_monthly_grocery_v1';

export const UNIT_OPTIONS: { value: GroceryUnit; label: string }[] = [
  { value: 'kg', label: 'kg' },
  { value: 'g', label: 'g' },
  { value: 'items', label: 'items' },
  { value: 'packs', label: 'packs' },
  { value: 'L', label: 'L' },
  { value: 'ml', label: 'ml' },
  { value: 'dozen', label: 'dozen' },
];

export const QUICK_STAPLES: { name: string; quantity: number; unit: GroceryUnit }[] = [
  { name: 'Rice', quantity: 10, unit: 'kg' },
  { name: 'Wheat Flour (Atta)', quantity: 5, unit: 'kg' },
  { name: 'Toor Dal', quantity: 2, unit: 'kg' },
  { name: 'Cooking Oil', quantity: 2, unit: 'L' },
  { name: 'Sugar', quantity: 2, unit: 'kg' },
  { name: 'Tea / Coffee', quantity: 2, unit: 'packs' },
  { name: 'Onions', quantity: 3, unit: 'kg' },
  { name: 'Potatoes', quantity: 2, unit: 'kg' },
  { name: 'Tomatoes', quantity: 2, unit: 'kg' },
  { name: 'Milk', quantity: 2, unit: 'L' },
  { name: 'Eggs', quantity: 1, unit: 'dozen' },
  { name: 'Salt', quantity: 1, unit: 'packs' },
];

export function getCurrentMonthKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function getAdjacentMonthKey(monthKey: string, delta: number): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function parseCost(cost: string): number {
  const cleaned = cost.replace(/[^0-9.]/g, '');
  const num = parseFloat(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export function formatCurrency(amount: number, currency: string): string {
  return `${currency}${amount.toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function loadAppState(): AppState {
  const currentMonth = getCurrentMonthKey();
  const fallback: AppState = {
    activeMonth: currentMonth,
    currency: '₹',
    lists: {
      [currentMonth]: {
        monthKey: currentMonth,
        items: [],
        budget: '',
      },
    },
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const lists = parsed.lists && typeof parsed.lists === 'object' ? parsed.lists : {};
    const activeMonth = parsed.activeMonth || currentMonth;
    if (!lists[activeMonth]) {
      lists[activeMonth] = { monthKey: activeMonth, items: [], budget: '' };
    }
    return {
      activeMonth,
      lists,
      currency: parsed.currency || '₹',
    };
  } catch {
    return fallback;
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

interface SharePayload {
  m: string;
  c?: string;
  b?: string;
  i: Array<[string, number, GroceryUnit, string, 0 | 1]>;
}

export function encodeShareList(list: MonthlyGroceryList, currency: string): string {
  const payload: SharePayload = {
    m: list.monthKey,
    c: currency,
    b: list.budget || '',
    i: list.items.map((item) => [
      item.name,
      item.quantity,
      item.unit,
      item.cost,
      item.bought ? 1 : 0,
    ]),
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShareList(
  encoded: string
): { list: MonthlyGroceryList; currency: string } | null {
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const binary = atob(base64 + pad);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const payload = JSON.parse(json) as SharePayload;
    if (!payload || !payload.m || !Array.isArray(payload.i)) return null;

    const items: GroceryItem[] = payload.i.map((entry, index) => ({
      id: createId(),
      name: String(entry[0] || '').trim() || 'Item',
      quantity: Number(entry[1]) > 0 ? Number(entry[1]) : 1,
      unit: UNIT_OPTIONS.some((u) => u.value === entry[2]) ? entry[2] : 'items',
      cost: String(entry[3] || ''),
      bought: entry[4] === 1,
      createdAt: Date.now() + index,
    }));

    return {
      currency: payload.c || '₹',
      list: {
        monthKey: payload.m,
        budget: payload.b || '',
        items,
      },
    };
  } catch {
    return null;
  }
}

export function createSampleItems(): GroceryItem[] {
  const now = Date.now();
  return [
    { id: createId(), name: 'Sona Masoori Rice', quantity: 10, unit: 'kg', cost: '620', bought: true, createdAt: now },
    { id: createId(), name: 'Toor Dal', quantity: 2, unit: 'kg', cost: '310', bought: true, createdAt: now + 1 },
    { id: createId(), name: 'Sunflower Cooking Oil', quantity: 2, unit: 'L', cost: '290', bought: false, createdAt: now + 2 },
    { id: createId(), name: 'Wheat Flour (Atta)', quantity: 5, unit: 'kg', cost: '', bought: false, createdAt: now + 3 },
    { id: createId(), name: 'Bath Soap Pack', quantity: 4, unit: 'items', cost: '', bought: false, createdAt: now + 4 },
  ];
}
