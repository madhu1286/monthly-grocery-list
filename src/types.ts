export type GroceryUnit = 'kg' | 'g' | 'L' | 'ml' | 'items' | 'packs' | 'dozen';

export interface GroceryItem {
  id: string;
  name: string;
  quantity: number;
  unit: GroceryUnit;
  cost: string; // Stored as string for smooth numeric input editing
  bought: boolean;
  createdAt: number;
}

export interface MonthlyGroceryList {
  monthKey: string; // Format: YYYY-MM
  items: GroceryItem[];
  budget?: string;
}

export type FilterMode = 'all' | 'remaining' | 'bought';

export interface AppState {
  activeMonth: string;
  lists: Record<string, MonthlyGroceryList>;
  currency: string;
}
