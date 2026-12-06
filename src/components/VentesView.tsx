import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Info,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  TableProperties,
} from 'lucide-react';
import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  formatCurrency,
  formatDate,
  formatQuantity,
  getCurrencyOption,
  getTodayDateString,
} from '../data/sampleData';
import { CurrencyCode, Product, Sale, ScreenId } from '../types/inventory';
import { StockAlertItem } from '../utils/salesAnalytics';

interface SaleInput {
  date: string;
  produitId: string;
  quantite: number;
  prixUnitaire: number;
  uniteSold?: string;
  stockDeductionQty?: number;
  prixAchatOverride?: number;
  client?: string;
}

interface VentesViewProps {
  products: Product[];
  sales: Sale[];
  currency: CurrencyCode;
  stockAlerts: StockAlertItem[];
  onAddSale: (input: SaleInput) => { ok: boolean; error?: string };
  onAddBatchSales: (
    entries: SaleInput[],
  ) => { ok: boolean; count?: number; error?: string };
  onNavigate: (screen: ScreenId) => void;
}

type EntryMode = 'tableau' | 'unitaire';

export function VentesView({
  products,
  sales,
  currency,
  stockAlerts,
  onAddSale,
  onAddBatchSales,
  onNavigate,
}: VentesViewProps) {
  const alertMap = useMemo(
    () => new Map(stockAlerts.map((a) => [a.product.id, a])),
    [stockAlerts],
  );
  const currencyCfg = getCurrencyOption(currency);
  const [entryMode, setEntryMode] = useState<EntryMode>('tableau');

  // --- Mode 1: Tableau journalier par catégorie ---
  const [dailyDate, setDailyDate] = useState(getTodayDateString);
  const [dailyClient, setDailyClient] = useState('');
  const [dailyCategoryFilter, setDailyCategoryFilter] = useState<string>('all');
  const [dailyQuantities, setDailyQuantities] = useState<Record<string, string>>(
    {},
  );
  const [dailyPrices, setDailyPrices] = useState<Record<string, string>>({});
  const [dailyUnitMode, setDailyUnitMode] = useState<
    Record<string, 'pack' | 'detail'>
  >({});
  const [dailyError, setDailyError] = useState<string | null>(null);
  const [dailySuccess, setDailySuccess] = useState<string | null>(null);

  // --- Mode 2: Vente unitaire rapide ---
  const [date, setDate] = useState(getTodayDateString);
  const [produitId, setProduitId] = useState<string>('');
  const [saleUnitMode, setSaleUnitMode] = useState<'pack' | 'detail'>('pack');
  const [quantite, setQuantite] = useState('1');
  const [prixUnitaire, setPrixUnitaire] = useState('');
  const [client, setClient] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // --- Historique & Filtres ---
  const [search, setSearch] = useState('');
  const [historyCategoryFilter, setHistoryCategoryFilter] =
    useState<string>('all');

  const sortedProducts = useMemo(
    () => [...products].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    [products],
  );

  const productCategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => set.add(p.categorie || 'Autres'));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [products]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of sortedProducts) {
      const cat = p.categorie || 'Autres';
      if (dailyCategoryFilter !== 'all' && cat !== dailyCategoryFilter) {
        continue;
      }
      const list = map.get(cat) ?? [];
      list.push(p);
      map.set(cat, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) =>
      a.localeCompare(b, 'fr'),
    );
  }, [sortedProducts, dailyCategoryFilter]);

  useEffect(() => {
    if (sortedProducts.length === 0) {
      if (produitId) setProduitId('');
      return;
    }
    const stillExists = sortedProducts.some((p) => p.id === produitId);
    if (!stillExists) {
      const firstInStock =
        sortedProducts.find((p) => p.stock > 0) ?? sortedProducts[0];
      setProduitId(firstInStock.id);
      setSaleUnitMode('pack');
      setPrixUnitaire(String(firstInStock.prixVenteUnitaire));
    }
  }, [sortedProducts, produitId]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === produitId) ?? null,
    [products, produitId],
  );

  const canSellByDetail = (prod: Product | null): boolean => {
    if (!prod) return false;
    const u = prod.unite.trim().toLowerCase();
    return Boolean(
      (prod.prixVenteDetail && prod.prixVenteDetail > 0) ||
        (prod.unitesParConditionnement && prod.unitesParConditionnement > 1) ||
        ['carton', 'pack', 'caisse', 'sac', 'lot', 'palette'].includes(u),
    );
  };

  const selectedSupportsDetail = canSellByDetail(selectedProduct);

  const handleProductChange = (newId: string) => {
    setProduitId(newId);
    setSaleUnitMode('pack');
    const prod = products.find((p) => p.id === newId);
    if (prod) {
      setPrixUnitaire(String(prod.prixVenteUnitaire));
    }
    setError(null);
    setSuccessMsg(null);
  };

  const handleSaleUnitModeChange = (mode: 'pack' | 'detail') => {
    setSaleUnitMode(mode);
    if (selectedProduct) {
      if (mode === 'detail') {
        setPrixUnitaire(
          selectedProduct.prixVenteDetail && selectedProduct.prixVenteDetail > 0
            ? String(selectedProduct.prixVenteDetail)
            : '',
        );
      } else {
        setPrixUnitaire(String(selectedProduct.prixVenteUnitaire));
      }
    }
    setError(null);
    setSuccessMsg(null);
  };

  // --- Daily Table helpers ---
  const getRowMode = (product: Product): 'pack' | 'detail' => {
    if (!canSellByDetail(product)) return 'pack';
    return dailyUnitMode[product.id] ?? 'pack';
  };

  const getRowUnitLabel = (product: Product): string => {
    return getRowMode(product) === 'detail'
      ? product.uniteDetail || 'produit'
      : product.unite;
  };

  const getRowPackFactor = (product: Product): number => {
    if (getRowMode(product) !== 'detail') return 1;
    return product.unitesParConditionnement &&
      product.unitesParConditionnement > 1
      ? product.unitesParConditionnement
      : 1;
  };

  const getRowQty = (prodId: string): number => {
    const raw = dailyQuantities[prodId];
    if (!raw) return 0;
    const n = Number(raw.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const getRowPrice = (product: Product): number => {
    const raw = dailyPrices[product.id];
    const mode = getRowMode(product);
    if (raw === undefined) {
      if (mode === 'detail') {
        return product.prixVenteDetail && product.prixVenteDetail > 0
          ? product.prixVenteDetail
          : NaN;
      }
      return product.prixVenteUnitaire;
    }
    if (raw.trim() === '') return NaN;
    const n = Number(raw.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : NaN;
  };

  const toggleRowMode = (product: Product, mode: 'pack' | 'detail') => {
    setDailyUnitMode((prev) => ({ ...prev, [product.id]: mode }));
    setDailyPrices((prev) => {
      const next = { ...prev };
      if (mode === 'detail') {
        next[product.id] =
          product.prixVenteDetail && product.prixVenteDetail > 0
            ? String(product.prixVenteDetail)
            : '';
      } else {
        next[product.id] = String(product.prixVenteUnitaire);
      }
      return next;
    });
    setDailyError(null);
    setDailySuccess(null);
  };

  const setRowQtyValue = (prodId: string, val: string) => {
    setDailyQuantities((prev) => ({ ...prev, [prodId]: val }));
    setDailyError(null);
    setDailySuccess(null);
  };

  const stepRowQty = (product: Product, delta: number) => {
    const current = getRowQty(product.id);
    const next = Math.max(0, Number((current + delta).toFixed(2)));
    setRowQtyValue(product.id, next === 0 ? '' : String(next));
  };

  const dailySummary = useMemo(() => {
    let linesCount = 0;
    let totalUnits = 0;
    let grandTotal = 0;
    let estimatedProfit = 0;
    let exceededLinesCount = 0;

    const categoryTotals = new Map<
      string,
      { qty: number; amount: number; lines: number }
    >();

    for (const p of products) {
      const qty = getRowQty(p.id);
      const price = getRowPrice(p);
      if (qty > 0) {
        const mode = getRowMode(p);
        const factor = getRowPackFactor(p);
        const stockDeduction = qty / factor;
        const unitCost =
          mode === 'detail'
            ? p.prixAchatDetail ?? p.prixAchatUnitaire / factor
            : p.prixAchatUnitaire;

        const validPrice = Number.isFinite(price) && price > 0 ? price : 0;
        linesCount += 1;
        totalUnits += qty;
        const lineTotal = qty * validPrice;
        grandTotal += lineTotal;
        estimatedProfit += (validPrice - unitCost) * qty;
        if (stockDeduction > p.stock) exceededLinesCount += 1;

        const cat = p.categorie || 'Autres';
        const prev = categoryTotals.get(cat) ?? { qty: 0, amount: 0, lines: 0 };
        categoryTotals.set(cat, {
          qty: prev.qty + qty,
          amount: prev.amount + lineTotal,
          lines: prev.lines + 1,
        });
      }
    }

    return {
      linesCount,
      totalUnits,
      grandTotal,
      estimatedProfit,
      exceededLinesCount,
      categoryTotals,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, dailyQuantities, dailyPrices, dailyUnitMode]);

  const handleResetDailySheet = () => {
    setDailyQuantities({});
    setDailyPrices({});
    setDailyUnitMode({});
    setDailyError(null);
    setDailySuccess(null);
  };

  const handleSubmitDailySheet = (e: React.FormEvent) => {
    e.preventDefault();
    setDailyError(null);
    setDailySuccess(null);

    if (!dailyDate) {
      setDailyError('Veuillez sélectionner la date de la journée.');
      return;
    }

    const entries: SaleInput[] = [];
    for (const p of products) {
      const rawQty = dailyQuantities[p.id];
      if (!rawQty || rawQty.trim() === '') continue;
      const qty = Number(rawQty.replace(',', '.'));
      if (!Number.isFinite(qty) || qty < 0) {
        setDailyError(`Quantité invalide pour ${p.nom}.`);
        return;
      }
      if (qty === 0) continue;

      const mode = getRowMode(p);
      const unitLabel = getRowUnitLabel(p);
      const factor = getRowPackFactor(p);
      const price = getRowPrice(p);
      if (!Number.isFinite(price) || price <= 0) {
        setDailyError(
          `Veuillez préciser le prix d’1 ${unitLabel} (supérieur à 0) pour ${p.nom}.`,
        );
        return;
      }

      const stockDeductionQty = Number((qty / factor).toFixed(4));
      const prixAchatOverride =
        mode === 'detail'
          ? p.prixAchatDetail ?? Number((p.prixAchatUnitaire / factor).toFixed(2))
          : p.prixAchatUnitaire;

      entries.push({
        date: dailyDate,
        produitId: p.id,
        quantite: qty,
        prixUnitaire: price,
        uniteSold: unitLabel,
        stockDeductionQty,
        prixAchatOverride,
        client: dailyClient.trim() || undefined,
      });
    }

    if (entries.length === 0) {
      setDailyError(
        'Saisissez au moins une quantité vendue dans le tableau avant de valider.',
      );
      return;
    }

    const deductionByProd = new Map<string, number>();
    for (const entry of entries) {
      deductionByProd.set(
        entry.produitId,
        (deductionByProd.get(entry.produitId) ?? 0) +
          (entry.stockDeductionQty ?? entry.quantite),
      );
    }

    const exceededNames = Array.from(deductionByProd.entries())
      .filter(([pid, ded]) => {
        const prod = products.find((p) => p.id === pid);
        return prod ? ded > prod.stock : false;
      })
      .map(([pid]) => products.find((p) => p.id === pid)!.nom);

    const hitZeroNames = Array.from(deductionByProd.entries())
      .filter(([pid, ded]) => {
        const prod = products.find((p) => p.id === pid);
        return prod ? ded <= prod.stock && prod.stock - ded <= 0 : false;
      })
      .map(([pid]) => products.find((p) => p.id === pid)!.nom);

    const res = onAddBatchSales(entries);
    if (!res.ok) {
      setDailyError(res.error ?? 'Impossible d’enregistrer les ventes du jour.');
      return;
    }

    const alertNotes: string[] = [];
    if (exceededNames.length > 0) {
      alertNotes.push(
        `Alerte dépassement de stock pour ${exceededNames.join(', ')} (stock ramené à 0 — mettez à jour vos livraisons)`,
      );
    }
    if (hitZeroNames.length > 0) {
      alertNotes.push(
        `Alerte stock à 0 pour ${hitZeroNames.join(', ')} — réapprovisionnez rapidement`,
      );
    }

    setDailySuccess(
      `${res.count} ligne${(res.count ?? 0) > 1 ? 's' : ''} de vente enregistrée${(res.count ?? 0) > 1 ? 's' : ''} pour le ${formatDate(dailyDate)} (${formatCurrency(dailySummary.grandTotal, currency)}) et souscrite${(res.count ?? 0) > 1 ? 's' : ''} dans chaque catégorie.${alertNotes.length > 0 ? ` ${alertNotes.join(' · ')}.` : ''}`,
    );
    setDailyQuantities({});
    setDailyPrices({});
    setDailyUnitMode({});
    setDailyClient('');
  };

  // --- Single sale helpers ---
  const activeMode: 'pack' | 'detail' =
    selectedSupportsDetail && saleUnitMode === 'detail' ? 'detail' : 'pack';
  const activeUnitLabel = selectedProduct
    ? activeMode === 'detail'
      ? selectedProduct.uniteDetail || 'produit'
      : selectedProduct.unite
    : 'unité';
  const activePackFactor =
    selectedProduct &&
    activeMode === 'detail' &&
    selectedProduct.unitesParConditionnement &&
    selectedProduct.unitesParConditionnement > 1
      ? selectedProduct.unitesParConditionnement
      : 1;

  const parsedQty = Number(quantite.replace(',', '.'));
  const parsedStockDeduction =
    Number.isFinite(parsedQty) && parsedQty > 0
      ? Number((parsedQty / activePackFactor).toFixed(4))
      : 0;
  const hasSinglePriceInput = prixUnitaire.trim() !== '';
  const parsedPrice = hasSinglePriceInput
    ? Number(prixUnitaire.replace(',', '.'))
    : NaN;
  const calculatedTotal =
    Number.isFinite(parsedQty) &&
    parsedQty > 0 &&
    Number.isFinite(parsedPrice) &&
    parsedPrice > 0
      ? parsedQty * parsedPrice
      : 0;

  const isInsufficientStock = Boolean(
    selectedProduct &&
      parsedStockDeduction > 0 &&
      parsedStockDeduction > selectedProduct.stock,
  );

  const wouldHitZeroStock = Boolean(
    selectedProduct &&
      parsedStockDeduction > 0 &&
      parsedStockDeduction <= selectedProduct.stock &&
      selectedProduct.stock - parsedStockDeduction <= 0,
  );

  const handleSubmitSingle = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!date) {
      setError('Veuillez choisir une date.');
      return;
    }
    if (!selectedProduct) {
      setError('Veuillez sélectionner un produit.');
      return;
    }
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setError('La quantité vendue doit être strictement supérieure à 0.');
      return;
    }
    if (
      !hasSinglePriceInput ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice <= 0
    ) {
      setError(
        `Veuillez préciser le prix de vente d’1 ${activeUnitLabel} (supérieur à 0).`,
      );
      return;
    }

    const exceededStock = parsedStockDeduction > selectedProduct.stock;
    const remainingAfterSale = Number(
      Math.max(0, selectedProduct.stock - parsedStockDeduction).toFixed(4),
    );
    const prixAchatOverride =
      activeMode === 'detail'
        ? selectedProduct.prixAchatDetail ??
          Number((selectedProduct.prixAchatUnitaire / activePackFactor).toFixed(2))
        : selectedProduct.prixAchatUnitaire;

    const result = onAddSale({
      date,
      produitId: selectedProduct.id,
      quantite: parsedQty,
      prixUnitaire: parsedPrice,
      uniteSold: activeUnitLabel,
      stockDeductionQty: parsedStockDeduction,
      prixAchatOverride,
      client: client.trim() || undefined,
    });

    if (!result.ok) {
      setError(result.error ?? 'Impossible d’enregistrer cette vente.');
      return;
    }

    const postSaleAlertSuffix = exceededStock
      ? ` Alerte : quantité vendue supérieure au stock (${formatQuantity(selectedProduct.stock)} ${selectedProduct.unite} disponible(s)) — stock ramené à 0, pensez à réapprovisionner.`
      : remainingAfterSale <= 0
        ? ' Alerte : stock à 0 — réapprovisionnez rapidement.'
        : remainingAfterSale <= 3
          ? ` Prévention (2–3) : il reste ${formatQuantity(remainingAfterSale)} ${selectedProduct.unite}.`
          : '';

    setSuccessMsg(
      `Vente enregistrée : ${formatQuantity(parsedQty)} ${activeUnitLabel} de ${selectedProduct.nom} à ${formatCurrency(parsedPrice, currency)} / ${activeUnitLabel} (${formatCurrency(calculatedTotal, currency)}).${postSaleAlertSuffix}`,
    );
    setQuantite('1');
    setClient('');
  };

  // --- Category Sales Rollup (across all recorded sales) ---
  const salesByCategorySummary = useMemo(() => {
    const map = new Map<
      string,
      { count: number; qty: number; ca: number; profit: number }
    >();
    for (const sale of sales) {
      const cat = sale.categorieSnapshot || 'Autres';
      const prev = map.get(cat) ?? { count: 0, qty: 0, ca: 0, profit: 0 };
      map.set(cat, {
        count: prev.count + 1,
        qty: prev.qty + sale.quantite,
        ca: prev.ca + sale.total,
        profit:
          prev.profit + (sale.prixUnitaire - sale.prixAchatSnapshot) * sale.quantite,
      });
    }
    return Array.from(map.entries()).sort((a, b) => b[1].ca - a[1].ca);
  }, [sales]);

  const historyCategories = useMemo(() => {
    const set = new Set<string>();
    sales.forEach((s) => set.add(s.categorieSnapshot || 'Autres'));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [sales]);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...sales]
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
      )
      .filter((s) => {
        if (
          historyCategoryFilter !== 'all' &&
          (s.categorieSnapshot || 'Autres') !== historyCategoryFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          s.produitNomSnapshot.toLowerCase().includes(q) ||
          (s.categorieSnapshot || '').toLowerCase().includes(q) ||
          (s.client ?? '').toLowerCase().includes(q) ||
          s.date.includes(q)
        );
      });
  }, [sales, search, historyCategoryFilter]);

  const filteredTotals = useMemo(() => {
    const ca = filteredSales.reduce((sum, s) => sum + s.total, 0);
    const profit = filteredSales.reduce(
      (sum, s) => sum + (s.prixUnitaire - s.prixAchatSnapshot) * s.quantite,
      0,
    );
    return { ca, profit };
  }, [filteredSales]);

  if (products.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto mt-6">
        <ShoppingBag className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h2 className="text-base font-semibold text-slate-900 mb-1.5">
          Créez d’abord au moins un produit
        </h2>
        <p className="text-sm text-slate-500 mb-5">
          Les ventes déduisent automatiquement le stock d’un produit et
          s’imputent dans sa catégorie.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('produits')}
          className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
        >
          Aller aux produits
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start"
          role="tablist"
          aria-label="Mode d’enregistrement des ventes"
        >
          <button
            type="button"
            onClick={() => setEntryMode('tableau')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              entryMode === 'tableau'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TableProperties className="w-3.5 h-3.5 shrink-0" />
            <span>Tableau des ventes journalières</span>
          </button>
          <button
            type="button"
            onClick={() => setEntryMode('unitaire')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              entryMode === 'unitaire'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span>Vente unitaire rapide</span>
          </button>
        </div>

        <p className="text-xs text-slate-500">
          Chaque vente validée est automatiquement déduite du stock et classée
          dans sa catégorie.
        </p>
      </div>

      {/* MODE 1: TABLEAU JOURNALIER PAR CATÉGORIE */}
      {entryMode === 'tableau' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <form onSubmit={handleSubmitDailySheet}>
            {/* Sheet Header Controls */}
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-end justify-between gap-4 bg-slate-50/50">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Saisie générale des ventes journalières par catégorie
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Renseignez les quantités vendues sur la journée : elles seront
                  directement souscrites dans chaque catégorie de produit.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="daily-date"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Date de la journée
                  </label>
                  <input
                    id="daily-date"
                    type="date"
                    required
                    value={dailyDate}
                    onChange={(e) => setDailyDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="daily-cat"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Catégorie affichée
                  </label>
                  <select
                    id="daily-cat"
                    value={dailyCategoryFilter}
                    onChange={(e) => setDailyCategoryFilter(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="all">Toutes les catégories</option>
                    {productCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="daily-client"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Client / Note (facultatif)
                  </label>
                  <input
                    id="daily-client"
                    type="text"
                    value={dailyClient}
                    onChange={(e) => setDailyClient(e.target.value)}
                    placeholder="Ex. : Caisse du jour"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
            </div>

            {dailyError && (
              <div
                role="alert"
                className="mx-5 mt-4 p-3 bg-red-50 border border-red-300 rounded-lg text-xs font-medium text-red-900 flex items-start gap-2"
              >
                <AlertOctagon className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <span>{dailyError}</span>
              </div>
            )}

            {dailySuccess && (
              <div className="mx-5 mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{dailySuccess}</span>
              </div>
            )}

            {/* Grouped Table */}
            <div className="overflow-x-auto mt-2">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-y border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">Produit</th>
                    <th className="py-2.5 px-4 text-right">Stock dispo</th>
                    <th className="py-2.5 px-4 text-right">
                      Prix unitaire ({currencyCfg.symbol})
                    </th>
                    <th className="py-2.5 px-4 text-center">Quantité vendue</th>
                    <th className="py-2.5 px-5 text-right">Total ligne</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {groupedByCategory.map(([category, catProducts]) => {
                    const catSub = dailySummary.categoryTotals.get(category);
                    return (
                      <Fragment key={category}>
                        <tr className="bg-slate-100/80 border-y border-slate-200">
                          <td
                            colSpan={3}
                            className="py-2 px-5 text-xs font-bold text-slate-800"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Layers className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                              <span>{category}</span>
                              <span className="font-normal text-slate-500">
                                · {catProducts.length} produit
                                {catProducts.length > 1 ? 's' : ''}
                              </span>
                            </span>
                          </td>
                          <td className="py-2 px-4 text-center text-xs font-mono tabular-nums text-slate-600">
                            {catSub
                              ? `${formatQuantity(catSub.qty)} vendu(s)`
                              : '—'}
                          </td>
                          <td className="py-2 px-5 text-right text-xs font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                            {catSub
                              ? formatCurrency(catSub.amount, currency)
                              : formatCurrency(0, currency)}
                          </td>
                        </tr>

                        {catProducts.map((product) => {
                          const qty = getRowQty(product.id);
                          const mode = getRowMode(product);
                          const unitLabel = getRowUnitLabel(product);
                          const factor = getRowPackFactor(product);
                          const stockDeduction = qty / factor;
                          const price = getRowPrice(product);
                          const hasValidPrice =
                            Number.isFinite(price) && price > 0;
                          const lineTotal = hasValidPrice ? qty * price : 0;
                          const alert = alertMap.get(product.id);
                          const isOut = product.stock <= 0;
                          const isLow = Boolean(alert && !isOut);
                          const exceedsStock = stockDeduction > product.stock;
                          const remainingAfter = product.stock - stockDeduction;
                          const wouldHitZero =
                            !exceedsStock && qty > 0 && remainingAfter <= 0;
                          const triggersPostSaleAlert =
                            !exceedsStock &&
                            qty > 0 &&
                            (remainingAfter <= 3 ||
                              remainingAfter <= product.seuilAlerte);
                          const supportsDetail = canSellByDetail(product);

                          return (
                            <tr
                              key={product.id}
                              className={`transition-colors ${
                                exceedsStock
                                  ? 'bg-red-50/70'
                                  : wouldHitZero
                                    ? 'bg-amber-50/70'
                                    : qty > 0
                                      ? 'bg-teal-50/35'
                                      : isOut
                                        ? 'bg-slate-50/60'
                                        : 'hover:bg-slate-50/60'
                              }`}
                            >
                              <td className="py-2.5 px-5">
                                <div className="font-medium text-slate-900">
                                  {product.nom}
                                </div>
                                {supportsDetail && (
                                  <div className="flex flex-wrap items-center gap-2 mt-1">
                                    <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          toggleRowMode(product, 'pack')
                                        }
                                        className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                                          mode === 'pack'
                                            ? 'bg-white text-slate-900 shadow-xs'
                                            : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                      >
                                        Par {product.unite}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          toggleRowMode(product, 'detail')
                                        }
                                        className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                                          mode === 'detail'
                                            ? 'bg-white text-slate-900 shadow-xs'
                                            : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                      >
                                        Par {product.uniteDetail || 'produit'}
                                      </button>
                                    </div>
                                    {product.unitesParConditionnement &&
                                      product.unitesParConditionnement > 1 && (
                                        <span className="text-[11px] text-slate-500">
                                          (1 {product.unite} ={' '}
                                          {formatQuantity(
                                            product.unitesParConditionnement,
                                          )}{' '}
                                          {product.uniteDetail || 'produits'})
                                        </span>
                                      )}
                                  </div>
                                )}
                                {isOut && qty === 0 ? (
                                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 mt-0.5">
                                    <AlertOctagon className="w-3 h-3 shrink-0" />
                                    <span>Stock à 0 — réapprovisionner</span>
                                  </div>
                                ) : exceedsStock ? (
                                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 mt-0.5">
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                    <span>
                                      Alerte dépassement (+
                                      {formatQuantity(
                                        Number(
                                          (
                                            stockDeduction - product.stock
                                          ).toFixed(2),
                                        ),
                                      )}{' '}
                                      {product.unite}) — vente autorisée
                                    </span>
                                  </div>
                                ) : wouldHitZero ? (
                                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 mt-0.5">
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                    <span>
                                      Alerte : cette vente ramène le stock à 0 —
                                      réapprovisionnez
                                    </span>
                                  </div>
                                ) : triggersPostSaleAlert ? (
                                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 mt-0.5">
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                    <span>
                                      {remainingAfter <= 3
                                        ? `Prévention (2–3) : restera ${formatQuantity(remainingAfter)} ${product.unite} avant 0`
                                        : `Après vente : ${formatQuantity(remainingAfter)} ${product.unite} (seuil ${formatQuantity(product.seuilAlerte)})`}
                                    </span>
                                  </div>
                                ) : isLow && alert ? (
                                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 mt-0.5">
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                    <span>{alert.headline}</span>
                                  </div>
                                ) : null}
                              </td>

                              <td
                                className={`py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                                  isOut
                                    ? 'text-red-700 font-bold'
                                    : isLow
                                      ? 'text-amber-800 font-bold'
                                      : 'text-slate-700 font-medium'
                                }`}
                              >
                                <div>
                                  {formatQuantity(product.stock)} {product.unite}
                                </div>
                                {product.unitesParConditionnement &&
                                  product.unitesParConditionnement > 1 && (
                                    <div className="text-[11px] font-normal text-slate-500">
                                      soit{' '}
                                      {formatQuantity(
                                        product.stock *
                                          product.unitesParConditionnement,
                                      )}{' '}
                                      {product.uniteDetail || 'produits'}
                                    </div>
                                  )}
                              </td>

                              <td className="py-2.5 px-4 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <input
                                    type="number"
                                    step="any"
                                    min="0.01"
                                    aria-label={`Prix par ${unitLabel} pour ${product.nom}`}
                                    value={
                                      dailyPrices[product.id] ??
                                      (mode === 'detail'
                                        ? product.prixVenteDetail &&
                                          product.prixVenteDetail > 0
                                          ? String(product.prixVenteDetail)
                                          : ''
                                        : String(product.prixVenteUnitaire))
                                    }
                                    onChange={(e) => {
                                      setDailyPrices((prev) => ({
                                        ...prev,
                                        [product.id]: e.target.value,
                                      }));
                                      setDailyError(null);
                                    }}
                                    placeholder="Prix unit."
                                    className={`w-28 px-2.5 py-1.5 text-right text-xs font-mono tabular-nums bg-white border rounded-md text-slate-900 focus:outline-none focus:ring-2 ${
                                      qty > 0 && !hasValidPrice
                                        ? 'border-red-400 focus:ring-red-600'
                                        : 'border-slate-200 focus:ring-teal-600'
                                    }`}
                                  />
                                  <span className="text-[11px] text-slate-500 whitespace-nowrap">
                                    / {unitLabel}
                                  </span>
                                </div>
                                {mode === 'pack' &&
                                  product.prixVenteDetail &&
                                  product.prixVenteDetail > 0 && (
                                    <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                                      1 {product.uniteDetail || 'produit'} :{' '}
                                      {formatCurrency(
                                        product.prixVenteDetail,
                                        currency,
                                      )}
                                    </div>
                                  )}
                                {mode === 'detail' && (
                                  <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                                    1 {product.unite} :{' '}
                                    {formatCurrency(
                                      product.prixVenteUnitaire,
                                      currency,
                                    )}
                                  </div>
                                )}
                              </td>

                              <td className="py-2.5 px-4">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    disabled={qty <= 0}
                                    onClick={() => stepRowQty(product, -1)}
                                    className="p-1.5 border border-slate-200 rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    aria-label={`Diminuer quantité pour ${product.nom}`}
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    aria-label={`Quantité vendue pour ${product.nom}`}
                                    value={dailyQuantities[product.id] ?? ''}
                                    onChange={(e) =>
                                      setRowQtyValue(product.id, e.target.value)
                                    }
                                    placeholder="0"
                                    className={`w-20 px-2 py-1.5 text-center text-xs font-mono tabular-nums bg-white border rounded-md focus:outline-none focus:ring-2 ${
                                      exceedsStock
                                        ? 'border-amber-400 text-amber-900 font-bold focus:ring-amber-600'
                                        : 'border-slate-200 text-slate-900 focus:ring-teal-600'
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => stepRowQty(product, 1)}
                                    className="p-1.5 border border-slate-200 rounded-md text-slate-600 hover:bg-slate-100 transition-colors"
                                    aria-label={`Augmenter quantité pour ${product.nom}`}
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <p className="text-[10px] text-slate-500 text-center mt-0.5">
                                  {unitLabel}
                                </p>
                                {exceedsStock && (
                                  <p className="text-[11px] font-semibold text-amber-800 text-center mt-0.5">
                                    Stock : {formatQuantity(product.stock)}{' '}
                                    {product.unite} (alerte)
                                  </p>
                                )}
                              </td>

                              <td className="py-2.5 px-5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                {qty > 0 ? (
                                  formatCurrency(lineTotal, currency)
                                ) : (
                                  <span className="text-slate-400 font-normal">
                                    —
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {dailySummary.exceededLinesCount > 0 && (
              <div
                role="alert"
                className="mx-5 my-3 p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs font-medium text-amber-950 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  <strong>
                    Alerte dépassement de stock ({dailySummary.exceededLinesCount}{' '}
                    produit{dailySummary.exceededLinesCount > 1 ? 's' : ''}) :
                  </strong>{' '}
                  les quantités saisies dépassent le stock actuel. Ces ventes
                  restent autorisées et seront enregistrées (pensez à ajuster ou
                  enregistrer vos livraisons).
                </span>
              </div>
            )}

            {/* Daily Summary Footer */}
            <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs">
                <div>
                  <span className="text-slate-500">Produits saisis : </span>
                  <span className="font-mono tabular-nums font-bold text-slate-900">
                    {dailySummary.linesCount}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Total journée : </span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                    {formatCurrency(dailySummary.grandTotal, currency)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Bénéfice estimé : </span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-700">
                    {formatCurrency(dailySummary.estimatedProfit, currency)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {dailySummary.linesCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetDailySheet}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Vider la saisie</span>
                  </button>
                )}

                <button
                  type="submit"
                  disabled={dailySummary.linesCount === 0}
                  className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  Enregistrer les ventes du jour
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* MODE 2: VENTE UNITAIRE RAPIDE */}
      {entryMode === 'unitaire' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 max-w-2xl space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Enregistrer une vente unitaire
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Le total est calculé automatiquement, le stock diminue et la vente
              est imputée dans la catégorie du produit.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-800 flex items-start gap-2"
            >
              <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!error && isInsufficientStock && selectedProduct && (
            <div
              role="alert"
              className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs font-medium text-amber-950 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                <strong>Alerte stock dépassé :</strong> seulement{' '}
                <span className="font-mono tabular-nums font-semibold">
                  {formatQuantity(selectedProduct.stock)}{' '}
                  {selectedProduct.unite}
                </span>{' '}
                disponible(s) en stock. La vente reste autorisée (le stock sera
                ramené à 0 — pensez à réapprovisionner).
              </span>
            </div>
          )}

          {!error &&
            !isInsufficientStock &&
            wouldHitZeroStock &&
            selectedProduct && (
              <div
                role="alert"
                className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs font-medium text-amber-950 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  <strong>Alerte stock à 0 :</strong> cette vente va ramener le
                  stock de <strong>{selectedProduct.nom}</strong> à 0. Elle reste
                  autorisée, mais prévoyez un réapprovisionnement immédiat.
                </span>
              </div>
            )}

          {!error &&
            !isInsufficientStock &&
            !wouldHitZeroStock &&
            selectedProduct &&
            selectedProduct.stock > 0 &&
            (alertMap.has(selectedProduct.id) ||
              (parsedStockDeduction > 0 &&
                (selectedProduct.stock - parsedStockDeduction <= 3 ||
                  selectedProduct.stock - parsedStockDeduction <=
                    selectedProduct.seuilAlerte))) && (
              <div
                role="alert"
                className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs font-medium text-amber-950 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  {parsedStockDeduction > 0 &&
                  selectedProduct.stock - parsedStockDeduction <= 3 ? (
                    <>
                      <strong>Prévention rupture (2–3 unités) :</strong> après
                      cette vente, il ne restera que{' '}
                      <span className="font-mono tabular-nums font-bold">
                        {formatQuantity(
                          selectedProduct.stock - parsedStockDeduction,
                        )}{' '}
                        {selectedProduct.unite}
                      </span>{' '}
                      — réapprovisionnez avant 0.
                    </>
                  ) : alertMap.has(selectedProduct.id) ? (
                    <>
                      <strong>{alertMap.get(selectedProduct.id)!.headline} :</strong>{' '}
                      {alertMap.get(selectedProduct.id)!.detail}.
                    </>
                  ) : (
                    <>
                      <strong>Alerte avant rupture :</strong> après cette
                      vente, il ne restera que{' '}
                      <span className="font-mono tabular-nums font-bold">
                        {formatQuantity(
                          selectedProduct.stock - parsedStockDeduction,
                        )}{' '}
                        {selectedProduct.unite}
                      </span>{' '}
                      (seuil minimal :{' '}
                      {formatQuantity(selectedProduct.seuilAlerte)}{' '}
                      {selectedProduct.unite}).
                    </>
                  )}
                </span>
              </div>
            )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmitSingle} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="vte-date"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Date de la vente
                </label>
                <input
                  id="vte-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="vte-client"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Client{' '}
                  <span className="text-slate-400 font-normal">
                    (facultatif)
                  </span>
                </label>
                <input
                  id="vte-client"
                  type="text"
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                  placeholder="Ex. : Café du Marché"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="vte-produit"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Produit
              </label>
              <select
                id="vte-produit"
                value={produitId}
                onChange={(e) => handleProductChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {sortedProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.categorie}] {p.nom} — Stock : {formatQuantity(p.stock)}{' '}
                    {p.unite}
                  </option>
                ))}
              </select>
            </div>

            {selectedProduct && selectedSupportsDetail && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <span className="text-xs font-medium text-slate-700">
                  Vendre au prix du :
                </span>
                <div className="inline-flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
                  <button
                    type="button"
                    onClick={() => handleSaleUnitModeChange('pack')}
                    className={`px-3 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                      activeMode === 'pack'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {selectedProduct.unite} (
                    {formatCurrency(selectedProduct.prixVenteUnitaire, currency)})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaleUnitModeChange('detail')}
                    className={`px-3 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                      activeMode === 'detail'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    1 {selectedProduct.uniteDetail || 'produit'}
                    {selectedProduct.prixVenteDetail &&
                    selectedProduct.prixVenteDetail > 0
                      ? ` (${formatCurrency(selectedProduct.prixVenteDetail, currency)})`
                      : ''}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="vte-qty"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Quantité ({activeUnitLabel})
                </label>
                <input
                  id="vte-qty"
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={quantite}
                  onChange={(e) => {
                    setQuantite(e.target.value);
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  placeholder="1"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="vte-prix"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Prix de vente / {activeUnitLabel} ({currencyCfg.symbol})
                </label>
                <input
                  id="vte-prix"
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={prixUnitaire}
                  onChange={(e) => {
                    setPrixUnitaire(e.target.value);
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  placeholder="Ex. : 2500"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            {selectedProduct && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Prix / {activeUnitLabel} précisé</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {Number.isFinite(parsedPrice) && parsedPrice > 0
                      ? `${formatCurrency(parsedPrice, currency)} / ${activeUnitLabel}`
                      : 'À préciser'}
                  </span>
                </div>
                {activeMode === 'pack' &&
                  selectedProduct.prixVenteDetail &&
                  selectedProduct.prixVenteDetail > 0 && (
                    <div className="flex items-center justify-between text-slate-600">
                      <span>
                        Prix d’1 {selectedProduct.uniteDetail || 'produit'}
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-800">
                        {formatCurrency(
                          selectedProduct.prixVenteDetail,
                          currency,
                        )}
                      </span>
                    </div>
                  )}
                {activeMode === 'detail' && (
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Prix par {selectedProduct.unite}</span>
                    <span className="font-mono tabular-nums font-medium text-slate-800">
                      {formatCurrency(
                        selectedProduct.prixVenteUnitaire,
                        currency,
                      )}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-medium">Total calculé</span>
                  <span className="text-sm font-mono tabular-nums font-bold text-slate-900">
                    {formatCurrency(calculatedTotal, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Catégorie / Stock disponible</span>
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      isInsufficientStock || wouldHitZeroStock
                        ? 'text-amber-800'
                        : 'text-slate-900'
                    }`}
                  >
                    {selectedProduct.categorie} ·{' '}
                    {formatQuantity(selectedProduct.stock)}{' '}
                    {selectedProduct.unite}
                    {parsedStockDeduction > 0
                      ? ` → ${formatQuantity(Math.max(0, Number((selectedProduct.stock - parsedStockDeduction).toFixed(2))))} ${selectedProduct.unite}`
                      : ''}
                  </span>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              Valider la vente
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500 leading-relaxed">
            <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
            <span>
              Les ventes enregistrées ne peuvent pas être annulées. Ajustez le
              stock dans la fiche du produit si nécessaire.
            </span>
          </div>
        </section>
      )}

      {/* SYNTHÈSE DES VENTES PAR CATÉGORIE */}
      {salesByCategorySummary.length > 0 && (
        <section
          aria-label="Ventes souscrites par catégorie"
          className="bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-slate-400 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">
                Synthèse des ventes par catégorie de produit
              </h2>
            </div>
            {historyCategoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setHistoryCategoryFilter('all')}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Afficher toutes les catégories
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Catégorie</th>
                  <th className="py-2.5 px-4 text-right">Opérations</th>
                  <th className="py-2.5 px-4 text-right">Unités vendues</th>
                  <th className="py-2.5 px-4 text-right">Chiffre d’affaires</th>
                  <th className="py-2.5 px-5 text-right">Bénéfice estimé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {salesByCategorySummary.map(([cat, stats]) => {
                  const isSelected = historyCategoryFilter === cat;
                  return (
                    <tr
                      key={cat}
                      onClick={() =>
                        setHistoryCategoryFilter(isSelected ? 'all' : cat)
                      }
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-2.5 px-5 font-medium text-slate-900">
                        {cat}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {stats.count}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatQuantity(stats.qty)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatCurrency(stats.ca, currency)}
                      </td>
                      <td className="py-2.5 px-5 text-right font-mono tabular-nums font-medium text-emerald-700 whitespace-nowrap">
                        {formatCurrency(stats.profit, currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* HISTORIQUE DES VENTES */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Historique des ventes
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {filteredSales.length} vente{filteredSales.length > 1 ? 's' : ''}{' '}
              · CA {formatCurrency(filteredTotals.ca, currency)} · Bénéfice{' '}
              {formatCurrency(filteredTotals.profit, currency)}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {historyCategories.length > 0 && (
              <select
                aria-label="Filtrer l’historique par catégorie"
                value={historyCategoryFilter}
                onChange={(e) => setHistoryCategoryFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="all">Toutes les catégories</option>
                {historyCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            )}

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrer client, produit..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>
        </div>

        {filteredSales.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-slate-500">
            {sales.length === 0
              ? 'Aucune vente enregistrée pour le moment.'
              : 'Aucune vente ne correspond à votre recherche.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Catégorie</th>
                  <th className="py-3 px-4">Produit</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4 text-right">Quantité</th>
                  <th className="py-3 px-4 text-right">Prix unitaire</th>
                  <th className="py-3 px-5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredSales.map((sale) => {
                  const linkedProduct = products.find(
                    (p) => p.id === sale.produitId,
                  );
                  return (
                    <tr key={sale.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-5 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(sale.date)}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {sale.categorieSnapshot || 'Autres'}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {sale.produitNomSnapshot}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {sale.client?.trim() || (
                          <span className="text-slate-400">Client comptoir</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatQuantity(sale.quantite)} {sale.uniteSnapshot}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        <div>
                          {formatCurrency(sale.prixUnitaire, currency)} /{' '}
                          {sale.uniteSnapshot}
                        </div>
                        {linkedProduct?.prixVenteDetail &&
                          linkedProduct.prixVenteDetail > 0 &&
                          sale.uniteSnapshot === linkedProduct.unite && (
                            <div className="text-[11px] text-slate-500">
                              1 {linkedProduct.uniteDetail || 'produit'} :{' '}
                              {formatCurrency(
                                linkedProduct.prixVenteDetail,
                                currency,
                              )}
                            </div>
                          )}
                      </td>
                      <td className="py-2.5 px-5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatCurrency(sale.total, currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
