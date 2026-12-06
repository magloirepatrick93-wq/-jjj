import { Product, Sale } from '../types/inventory';

export interface FastSellingInsight {
  product: Product;
  recentSoldQty: number;
  recentSalesCount: number;
  observationDays: number;
  dailyRate: number;
  sellThroughPct: number;
  estimatedDaysLeft: number | null; // null if stock <= 0
  reasonLabel: string;
  isUrgentDepletion: boolean;
}

export type StockAlertSeverity = 'out' | 'imminent' | 'approaching';

export interface StockAlertItem {
  product: Product;
  severity: StockAlertSeverity;
  dailyRate: number;
  estimatedDaysLeft: number | null; // null if no sales velocity or out of stock
  headline: string;
  detail: string;
}

function parseLocalDate(dateStr: string): Date | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return null;
  const [y, m, d] = parts;
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function getScopedSalesStats(sales: Sale[], products: Product[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 6);

  const productMap = new Map(products.map((p) => [p.id, p]));

  const recentSales = sales.filter((s) => {
    const d = parseLocalDate(s.date);
    if (!d) return false;
    return d >= sevenDaysAgo && d <= today;
  });

  const scopedSales = recentSales.length > 0 ? recentSales : sales;

  let earliestSaleDate: Date | null = null;
  for (const s of scopedSales) {
    const d = parseLocalDate(s.date);
    if (d && (!earliestSaleDate || d < earliestSaleDate)) {
      earliestSaleDate = d;
    }
  }

  const rawSpanDays = earliestSaleDate
    ? Math.floor((today.getTime() - earliestSaleDate.getTime()) / 86400000) + 1
    : 1;
  const observationDays = Math.max(1, Math.min(7, rawSpanDays));

  const aggMap = new Map<string, { qty: number; count: number }>();
  for (const s of scopedSales) {
    const prod = productMap.get(s.produitId);
    const isDetailUnitSale = Boolean(
      prod &&
        prod.unitesParConditionnement &&
        prod.unitesParConditionnement > 1 &&
        s.uniteSnapshot !== prod.unite &&
        s.uniteSnapshot === (prod.uniteDetail || 'produit'),
    );
    const normalizedQty =
      isDetailUnitSale && prod?.unitesParConditionnement
        ? s.quantite / prod.unitesParConditionnement
        : s.quantite;

    const prev = aggMap.get(s.produitId) ?? { qty: 0, count: 0 };
    aggMap.set(s.produitId, {
      qty: prev.qty + normalizedQty,
      count: prev.count + 1,
    });
  }

  return { observationDays, aggMap };
}

export const PREVENTIVE_ALERT_MIN = 2;
export const PREVENTIVE_ALERT_MAX = 3;

/**
 * Calcule les alertes de rupture de stock AVANT la fin définitive du produit :
 * - Stock à 0 (à éviter absolument)
 * - Prévention obligatoire entre 2 et 3 unités restantes (ou <= 2 critique)
 * - Rupture imminente avant épuisement (autonomie <= 5 jours au rythme actuel OU stock <= seuil minimal)
 * - Pré-alerte (stock proche du seuil minimal, <= 130 % du seuil)
 */
export function computeStockAlerts(
  products: Product[],
  sales: Sale[],
): StockAlertItem[] {
  if (products.length === 0) return [];

  const { observationDays, aggMap } = getScopedSalesStats(sales, products);
  const items: StockAlertItem[] = [];

  for (const product of products) {
    const agg = aggMap.get(product.id);
    const dailyRate = agg && agg.qty > 0 ? agg.qty / observationDays : 0;
    const estimatedDaysLeft =
      product.stock > 0 && dailyRate > 0 ? product.stock / dailyRate : null;

    if (product.stock <= 0) {
      items.push({
        product,
        severity: 'out',
        dailyRate,
        estimatedDaysLeft: null,
        headline: 'Stock épuisé (0) — Réapprovisionner d’urgence',
        detail: 'Pensez à anticiper dès 2 à 3 unités restantes',
      });
      continue;
    }

    const hitsCriticalFloor = product.stock <= PREVENTIVE_ALERT_MIN;
    const inPreventiveBand =
      product.stock > PREVENTIVE_ALERT_MIN &&
      product.stock <= PREVENTIVE_ALERT_MAX;
    const hitsThreshold = product.stock <= product.seuilAlerte;
    const rapidDepletion =
      estimatedDaysLeft !== null && estimatedDaysLeft <= 5;

    if (hitsCriticalFloor || inPreventiveBand || hitsThreshold || rapidDepletion) {
      let headline = 'Alerte avant rupture — Seuil minimal atteint';
      let detail = `Seuil minimal (${product.seuilAlerte} ${product.unite}) atteint avant 0`;

      if (hitsCriticalFloor) {
        headline = `Alerte critique (≤ 2) — Réapprovisionner avant 0`;
        detail =
          dailyRate > 0
            ? `Stock critique avant 0 · rythme ${dailyRate.toFixed(1).replace('.', ',')} ${product.unite}/j`
            : 'Ne jamais laisser le stock atteindre 0 — commandez immédiatement';
      } else if (inPreventiveBand) {
        headline = 'Prévention rupture (entre 2 et 3 restants)';
        detail =
          dailyRate > 0
            ? `Anticiper avant 0 · rythme ${dailyRate.toFixed(1).replace('.', ',')} ${product.unite}/j`
            : 'Seuil de prévention (2–3 unités) — réapprovisionnez avant 0';
      } else if (rapidDepletion && estimatedDaysLeft !== null) {
        const daysRounded = Math.max(1, Math.round(estimatedDaysLeft));
        headline = `Alerte avant rupture — Épuisement dans ~${daysRounded} j`;
        detail = hitsThreshold
          ? `Seuil minimal atteint · rythme ${dailyRate.toFixed(1).replace('.', ',')} ${product.unite}/j`
          : `Basé sur ${dailyRate.toFixed(1).replace('.', ',')} ${product.unite}/j — anticiper avant 0`;
      }

      items.push({
        product,
        severity: 'imminent',
        dailyRate,
        estimatedDaysLeft,
        headline,
        detail,
      });
      continue;
    }

    // Pré-alerte avant d'atteindre le seuil minimal ou la zone 2-3 (marge d'anticipation de 30 %)
    const approachingBuffer = Math.max(
      PREVENTIVE_ALERT_MAX,
      product.seuilAlerte > 0 ? Math.ceil(product.seuilAlerte * 1.3) : 0,
    );
    if (
      approachingBuffer > product.seuilAlerte &&
      product.stock <= approachingBuffer
    ) {
      items.push({
        product,
        severity: 'approaching',
        dailyRate,
        estimatedDaysLeft,
        headline: 'Pré-alerte avant rupture — Proche du seuil',
        detail: `Marge faible avant le seuil minimal (${product.seuilAlerte} ${product.unite})`,
      });
    }
  }

  const severityOrder: Record<StockAlertSeverity, number> = {
    out: 0,
    imminent: 1,
    approaching: 2,
  };

  return items.sort((a, b) => {
    if (severityOrder[a.severity] !== severityOrder[b.severity]) {
      return severityOrder[a.severity] - severityOrder[b.severity];
    }
    if (a.estimatedDaysLeft !== null && b.estimatedDaysLeft !== null) {
      return a.estimatedDaysLeft - b.estimatedDaysLeft;
    }
    return a.product.stock - b.product.stock;
  });
}

/**
 * Calcule automatiquement les produits à rotation rapide à partir des ventes
 * enregistrées sur les 7 derniers jours (ou la période observée).
 */
export function computeFastSellingInsights(
  products: Product[],
  sales: Sale[],
): FastSellingInsight[] {
  if (products.length === 0 || sales.length === 0) return [];

  const { observationDays, aggMap } = getScopedSalesStats(sales, products);

  const rates: number[] = [];
  for (const product of products) {
    const agg = aggMap.get(product.id);
    if (agg && agg.qty > 0) {
      rates.push(agg.qty / observationDays);
    }
  }
  const avgStoreDailyRate =
    rates.length > 0 ? rates.reduce((a, b) => a + b, 0) / rates.length : 0;

  const insights: FastSellingInsight[] = [];

  for (const product of products) {
    const agg = aggMap.get(product.id);
    if (!agg || agg.qty < 2) continue;

    const dailyRate = agg.qty / observationDays;
    const totalPool = product.stock + agg.qty;
    const sellThroughPct = totalPool > 0 ? (agg.qty / totalPool) * 100 : 0;
    const estimatedDaysLeft =
      product.stock <= 0
        ? null
        : dailyRate > 0
          ? product.stock / dailyRate
          : Infinity;

    const aboveStoreAvg =
      avgStoreDailyRate > 0 && dailyRate >= Math.max(2, avgStoreDailyRate * 1.15);
    const highSellThrough = sellThroughPct >= 25;
    const rapidDepletion =
      estimatedDaysLeft !== null && estimatedDaysLeft <= 5;

    if (!aboveStoreAvg && !highSellThrough && !rapidDepletion) continue;

    let reasonLabel = 'Rythme supérieur à la moyenne';
    if (product.stock <= 0) {
      reasonLabel = 'Forte demande — Stock déjà épuisé';
    } else if (rapidDepletion && estimatedDaysLeft !== null) {
      const daysRounded = Math.max(1, Math.round(estimatedDaysLeft));
      reasonLabel = `Écoulement rapide — ~${daysRounded} j d’autonomie`;
    } else if (highSellThrough) {
      reasonLabel = `${Math.round(sellThroughPct)} % du stock écoulé sur ${observationDays} j`;
    }

    insights.push({
      product,
      recentSoldQty: agg.qty,
      recentSalesCount: agg.count,
      observationDays,
      dailyRate,
      sellThroughPct,
      estimatedDaysLeft,
      reasonLabel,
      isUrgentDepletion:
        product.stock <= 0 ||
        (estimatedDaysLeft !== null && estimatedDaysLeft <= 5),
    });
  }

  return insights.sort((a, b) => {
    if (a.isUrgentDepletion !== b.isUrgentDepletion) {
      return a.isUrgentDepletion ? -1 : 1;
    }
    return b.dailyRate - a.dailyRate;
  });
}
