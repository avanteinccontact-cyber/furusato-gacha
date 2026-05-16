import { PRODUCTS as dummyProducts, type Product } from './products';
// eslint-disable-next-line @typescript-eslint/no-require-imports
import rakutenRaw from './rakuten-products.json';

export type { Product };

// rakuten-products.json にデータがあればそちらを使用し、
// 空（スクリプト未実行）の場合はダミーデータへフォールバックする
const ALL_PRODUCTS: Product[] =
  (rakutenRaw as unknown[]).length > 0
    ? (rakutenRaw as unknown as Product[])
    : dummyProducts;

export const isUsingRealData = (rakutenRaw as unknown[]).length > 0;

export interface GachaResult {
  selectedItems: Product[];
  total: number;
  remaining: number;
  isPerfect: boolean;
  matchRate: number;
}

export function runGacha(budget: number): GachaResult {
  if (budget < 3000) {
    return { selectedItems: [], total: 0, remaining: budget, isPerfect: false, matchRate: 0 };
  }

  const ITERATIONS = 1000;
  let bestItems: Product[] = [];
  let bestTotal = 0;

  for (let i = 0; i < ITERATIONS; i++) {
    const shuffled = [...ALL_PRODUCTS].sort(() => Math.random() - 0.5);
    const selected: Product[] = [];
    let remaining = budget;

    for (const item of shuffled) {
      if (item.price <= remaining) {
        selected.push(item);
        remaining -= item.price;
      }
    }

    const total = budget - remaining;
    if (total > bestTotal) {
      bestTotal = total;
      bestItems = selected;
    }

    // ぴったり一致が見つかったら即終了
    if (remaining === 0) break;
  }

  const remaining = budget - bestTotal;
  return {
    selectedItems: bestItems,
    total: bestTotal,
    remaining,
    isPerfect: remaining === 0,
    matchRate: Math.round((bestTotal / budget) * 100),
  };
}
