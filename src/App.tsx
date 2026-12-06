import { AlertOctagon, AlertTriangle, TrendingUp } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AccueilView } from './components/AccueilView';
import { LivraisonsView } from './components/LivraisonsView';
import { ProduitsView } from './components/ProduitsView';
import { Sidebar } from './components/Sidebar';
import { VentesView } from './components/VentesView';
import {
  createSampleInventoryState,
  CURRENCIES,
  formatQuantity,
} from './data/sampleData';
import {
  CurrencyCode,
  Delivery,
  InventoryState,
  Product,
  Sale,
  ScreenId,
  Supplier,
} from './types/inventory';
import {
  computeFastSellingInsights,
  computeStockAlerts,
} from './utils/salesAnalytics';

const STORAGE_KEY = 'stockclair_mvp_v1';

const EMPTY_STATE: InventoryState = {
  currency: 'XAF',
  products: [],
  suppliers: [],
  deliveries: [],
  sales: [],
};

function isValidCurrency(code: unknown): code is CurrencyCode {
  return (
    typeof code === 'string' && CURRENCIES.some((c) => c.code === code)
  );
}

function loadInitialState(): InventoryState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw) as Partial<InventoryState>;
    const products: Product[] = Array.isArray(parsed.products)
      ? parsed.products.map((p) => ({
          ...p,
          categorie:
            typeof p.categorie === 'string' && p.categorie.trim()
              ? p.categorie
              : 'Autres',
        }))
      : [];
    const prodCategoryMap = new Map(
      products.map((p) => [p.id, p.categorie]),
    );
    const sales: Sale[] = Array.isArray(parsed.sales)
      ? parsed.sales.map((s) => ({
          ...s,
          categorieSnapshot:
            typeof s.categorieSnapshot === 'string' &&
            s.categorieSnapshot.trim()
              ? s.categorieSnapshot
              : prodCategoryMap.get(s.produitId) ?? 'Autres',
        }))
      : [];
    return {
      currency: isValidCurrency(parsed.currency) ? parsed.currency : 'XAF',
      products,
      suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : [],
      deliveries: Array.isArray(parsed.deliveries) ? parsed.deliveries : [],
      sales,
    };
  } catch {
    return EMPTY_STATE;
  }
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const SCREEN_TITLES: Record<ScreenId, { title: string; subtitle: string }> = {
  accueil: {
    title: 'Accueil',
    subtitle: 'Valeur du stock, chiffre d’affaires, bénéfice estimé et alertes',
  },
  produits: {
    title: 'Produits',
    subtitle: 'Catalogue, tarifs unitaires, seuils d’alerte et ajustement du stock',
  },
  livraisons: {
    title: 'Livraisons',
    subtitle: 'Réception fournisseurs, contacts et mise à jour automatique du stock',
  },
  ventes: {
    title: 'Ventes',
    subtitle: 'Enregistrement des ventes avec alerte automatique sur le stock disponible',
  },
};

export default function App() {
  const [state, setState] = useState<InventoryState>(loadInitialState);
  const [activeScreen, setActiveScreen] = useState<ScreenId>('accueil');
  const [preselectedProductId, setPreselectedProductId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  const stockAlerts = useMemo(
    () => computeStockAlerts(state.products, state.sales),
    [state.products, state.sales],
  );

  const alertStats = useMemo(() => {
    const outAlerts = stockAlerts.filter((a) => a.severity === 'out');
    const preRuptureAlerts = stockAlerts.filter(
      (a) => a.severity === 'imminent' || a.severity === 'approaching',
    );
    return {
      total: stockAlerts.length,
      outCount: outAlerts.length,
      preRuptureCount: preRuptureAlerts.length,
      criticalNames: stockAlerts.slice(0, 3).map((a) => a.product.nom),
    };
  }, [stockAlerts]);

  const alertCount = alertStats.total;

  const fastSellingInsights = useMemo(
    () => computeFastSellingInsights(state.products, state.sales),
    [state.products, state.sales],
  );

  const hasAnyData =
    state.products.length > 0 ||
    state.suppliers.length > 0 ||
    state.deliveries.length > 0 ||
    state.sales.length > 0;

  const handleNavigate = (screen: ScreenId, productId?: string) => {
    setPreselectedProductId(productId ?? null);
    setActiveScreen(screen);
  };

  const handleChangeCurrency = (currency: CurrencyCode) => {
    setState((prev) => ({ ...prev, currency }));
  };

  const handleLoadExamples = () => {
    setState((prev) => createSampleInventoryState(prev.currency));
    setPreselectedProductId(null);
  };

  const handleClearAllData = () => {
    setState((prev) => ({
      ...EMPTY_STATE,
      currency: prev.currency,
    }));
    setPreselectedProductId(null);
  };

  const handleSaveProduct = (
    data: Omit<Product, 'id' | 'updatedAt'>,
    existingId?: string,
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      if (existingId) {
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === existingId ? { ...p, ...data, updatedAt: nowIso } : p,
          ),
        };
      }
      const newProduct: Product = {
        ...data,
        id: generateId('prod'),
        updatedAt: nowIso,
      };
      return {
        ...prev,
        products: [...prev.products, newProduct],
      };
    });
  };

  const handleDeleteProduct = (id: string) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
  };

  const handleSaveSupplier = (
    data: Omit<Supplier, 'id' | 'updatedAt'>,
    existingId?: string,
  ) => {
    const nowIso = new Date().toISOString();
    const cleanedNom = data.nom.trim();
    const cleanedData: Omit<Supplier, 'id' | 'updatedAt'> = {
      nom: cleanedNom,
      contactNom: data.contactNom?.trim() || undefined,
      telephone: data.telephone?.trim() || undefined,
      email: data.email?.trim() || undefined,
      adresse: data.adresse?.trim() || undefined,
    };

    setState((prev) => {
      if (existingId) {
        return {
          ...prev,
          suppliers: prev.suppliers.map((s) =>
            s.id === existingId ? { ...s, ...cleanedData, updatedAt: nowIso } : s,
          ),
        };
      }
      const existingByName = prev.suppliers.find(
        (s) => s.nom.trim().toLowerCase() === cleanedNom.toLowerCase(),
      );
      if (existingByName) {
        return {
          ...prev,
          suppliers: prev.suppliers.map((s) =>
            s.id === existingByName.id
              ? {
                  ...s,
                  nom: cleanedData.nom,
                  contactNom: cleanedData.contactNom ?? s.contactNom,
                  telephone: cleanedData.telephone ?? s.telephone,
                  email: cleanedData.email ?? s.email,
                  adresse: cleanedData.adresse ?? s.adresse,
                  updatedAt: nowIso,
                }
              : s,
          ),
        };
      }
      const newSupplier: Supplier = {
        ...cleanedData,
        id: generateId('fourn'),
        updatedAt: nowIso,
      };
      return {
        ...prev,
        suppliers: [...prev.suppliers, newSupplier],
      };
    });
  };

  const handleDeleteSupplier = (id: string) => {
    setState((prev) => ({
      ...prev,
      suppliers: prev.suppliers.filter((s) => s.id !== id),
    }));
  };

  const handleAddDelivery = (input: {
    etablissement: string;
    date: string;
    produitId: string;
    quantite: number;
    prixUnitaire: number;
    prixDetail?: number;
    contactNom?: string;
    telephone?: string;
    email?: string;
    adresse?: string;
  }) => {
    setState((prev) => {
      const product = prev.products.find((p) => p.id === input.produitId);
      if (!product || input.quantite <= 0) return prev;

      const nowIso = new Date().toISOString();
      const etabTrimmed = input.etablissement.trim();
      const existingSupplier = prev.suppliers.find(
        (s) => s.nom.trim().toLowerCase() === etabTrimmed.toLowerCase(),
      );

      const contactNom = input.contactNom?.trim();
      const telephone = input.telephone?.trim();
      const email = input.email?.trim();
      const adresse = input.adresse?.trim();
      const hasAnyContactInput = Boolean(
        contactNom || telephone || email || adresse,
      );

      let updatedSuppliers = prev.suppliers;
      let resolvedSupplierId = existingSupplier?.id;
      let resolvedTel = telephone || existingSupplier?.telephone;

      if (hasAnyContactInput) {
        if (existingSupplier) {
          updatedSuppliers = prev.suppliers.map((s) =>
            s.id === existingSupplier.id
              ? {
                  ...s,
                  contactNom: contactNom || s.contactNom,
                  telephone: telephone || s.telephone,
                  email: email || s.email,
                  adresse: adresse || s.adresse,
                  updatedAt: nowIso,
                }
              : s,
          );
        } else {
          const createdSupplier: Supplier = {
            id: generateId('fourn'),
            nom: etabTrimmed,
            contactNom: contactNom || undefined,
            telephone: telephone || undefined,
            email: email || undefined,
            adresse: adresse || undefined,
            updatedAt: nowIso,
          };
          resolvedSupplierId = createdSupplier.id;
          resolvedTel = createdSupplier.telephone;
          updatedSuppliers = [...prev.suppliers, createdSupplier];
        }
      }

      const computedDetailPrice =
        input.prixDetail && input.prixDetail > 0
          ? input.prixDetail
          : product.unitesParConditionnement &&
              product.unitesParConditionnement > 1
            ? Number(
                (input.prixUnitaire / product.unitesParConditionnement).toFixed(
                  2,
                ),
              )
            : product.prixAchatDetail;

      const total = Number((input.quantite * input.prixUnitaire).toFixed(2));
      const newDelivery: Delivery = {
        id: generateId('liv'),
        etablissement: etabTrimmed,
        supplierId: resolvedSupplierId,
        fournisseurTelSnapshot: resolvedTel || undefined,
        date: input.date,
        produitId: product.id,
        produitNomSnapshot: product.nom,
        uniteSnapshot: product.unite,
        uniteDetailSnapshot:
          product.uniteDetail ||
          (computedDetailPrice ? 'produit' : undefined),
        prixDetailSnapshot: computedDetailPrice,
        quantite: input.quantite,
        prixUnitaire: input.prixUnitaire,
        total,
        createdAt: nowIso,
      };

      const updatedProducts = prev.products.map((p) =>
        p.id === product.id
          ? {
              ...p,
              stock: Number((p.stock + input.quantite).toFixed(4)),
              prixAchatDetail: computedDetailPrice ?? p.prixAchatDetail,
              updatedAt: nowIso,
            }
          : p,
      );

      return {
        ...prev,
        products: updatedProducts,
        suppliers: updatedSuppliers,
        deliveries: [newDelivery, ...prev.deliveries],
      };
    });
  };

  const handleAddSale = (input: {
    date: string;
    produitId: string;
    quantite: number;
    prixUnitaire: number;
    uniteSold?: string;
    stockDeductionQty?: number;
    prixAchatOverride?: number;
    client?: string;
  }): { ok: boolean; error?: string } => {
    const targetProduct = state.products.find((p) => p.id === input.produitId);
    if (!targetProduct) {
      return { ok: false, error: 'Produit introuvable.' };
    }
    if (input.quantite <= 0) {
      return { ok: false, error: 'La quantité doit être supérieure à 0.' };
    }

    const deduction =
      input.stockDeductionQty && input.stockDeductionQty > 0
        ? input.stockDeductionQty
        : input.quantite;

    const total = Number((input.quantite * input.prixUnitaire).toFixed(2));
    const newSale: Sale = {
      id: generateId('vte'),
      date: input.date,
      produitId: targetProduct.id,
      produitNomSnapshot: targetProduct.nom,
      categorieSnapshot: targetProduct.categorie || 'Autres',
      uniteSnapshot: input.uniteSold || targetProduct.unite,
      quantite: input.quantite,
      prixUnitaire: input.prixUnitaire,
      prixAchatSnapshot:
        input.prixAchatOverride ?? targetProduct.prixAchatUnitaire,
      total,
      client: input.client,
      createdAt: new Date().toISOString(),
    };

    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === targetProduct.id
          ? {
              ...p,
              stock: Math.max(0, Number((p.stock - deduction).toFixed(4))),
              updatedAt: nowIso,
            }
          : p,
      ),
      sales: [newSale, ...prev.sales],
    }));

    return { ok: true };
  };

  const handleAddBatchSales = (
    entries: Array<{
      date: string;
      produitId: string;
      quantite: number;
      prixUnitaire: number;
      uniteSold?: string;
      stockDeductionQty?: number;
      prixAchatOverride?: number;
      client?: string;
    }>,
  ): { ok: boolean; count?: number; error?: string } => {
    if (entries.length === 0) {
      return {
        ok: false,
        error: 'Saisissez au moins une quantité supérieure à 0.',
      };
    }

    // Aggregate quantities per product to deduct stock cleanly
    const qtyByProduct = new Map<string, number>();
    for (const entry of entries) {
      if (entry.quantite <= 0) {
        return { ok: false, error: 'Chaque quantité saisie doit être > 0.' };
      }
      if (entry.prixUnitaire < 0) {
        return { ok: false, error: 'Les prix unitaires doivent être >= 0.' };
      }
      const deduction =
        entry.stockDeductionQty && entry.stockDeductionQty > 0
          ? entry.stockDeductionQty
          : entry.quantite;
      qtyByProduct.set(
        entry.produitId,
        (qtyByProduct.get(entry.produitId) ?? 0) + deduction,
      );
    }

    for (const prodId of qtyByProduct.keys()) {
      const product = state.products.find((p) => p.id === prodId);
      if (!product) {
        return { ok: false, error: 'Un produit sélectionné est introuvable.' };
      }
    }

    const nowIso = new Date().toISOString();
    const newSales: Sale[] = entries.map((entry, idx) => {
      const product = state.products.find((p) => p.id === entry.produitId)!;
      const total = Number((entry.quantite * entry.prixUnitaire).toFixed(2));
      return {
        id: `${generateId('vte')}-${idx}`,
        date: entry.date,
        produitId: product.id,
        produitNomSnapshot: product.nom,
        categorieSnapshot: product.categorie || 'Autres',
        uniteSnapshot: entry.uniteSold || product.unite,
        quantite: entry.quantite,
        prixUnitaire: entry.prixUnitaire,
        prixAchatSnapshot:
          entry.prixAchatOverride ?? product.prixAchatUnitaire,
        total,
        client: entry.client,
        createdAt: nowIso,
      };
    });

    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => {
        const deducted = qtyByProduct.get(p.id);
        if (!deducted) return p;
        return {
          ...p,
          stock: Math.max(0, Number((p.stock - deducted).toFixed(4))),
          updatedAt: nowIso,
        };
      }),
      sales: [...newSales.reverse(), ...prev.sales],
    }));

    return { ok: true, count: newSales.length };
  };

  const screenMeta = SCREEN_TITLES[activeScreen];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeScreen={activeScreen}
        onSelectScreen={(s) => handleNavigate(s)}
        alertCount={alertCount}
        productCount={state.products.length}
        hasAnyData={hasAnyData}
        inventoryState={state}
        currency={state.currency}
        onChangeCurrency={handleChangeCurrency}
        onLoadExamples={handleLoadExamples}
        onClearAllData={handleClearAllData}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen">
        {/* Contextual Header */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-slate-900 truncate">
              {screenMeta.title}
            </h1>
            <p className="text-xs text-slate-500 truncate hidden sm:block">
              {screenMeta.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeScreen !== 'ventes' && state.products.length > 0 && (
              <button
                type="button"
                onClick={() => handleNavigate('ventes')}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Nouvelle vente
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 px-4 sm:px-8 py-6 max-w-7xl w-full mx-auto space-y-6">
          {alertCount > 0 && (
            <div
              role="alert"
              className={`rounded-xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                alertStats.outCount > 0
                  ? 'bg-red-50 border-red-300 text-red-950'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                {alertStats.outCount > 0 ? (
                  <AlertOctagon className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold tracking-tight">
                    {alertStats.outCount > 0
                      ? 'Alerte critique : produit(s) à 0 — réapprovisionnement urgent'
                      : 'Prévention avant rupture : stock entre 2 et 3 ou sous le seuil minimal'}
                  </p>
                  <p className="text-xs mt-0.5 opacity-90">
                    {alertStats.outCount > 0
                      ? `${alertStats.outCount} produit${alertStats.outCount > 1 ? 's' : ''} à 0`
                      : ''}
                    {alertStats.outCount > 0 && alertStats.preRuptureCount > 0
                      ? ' · '
                      : ''}
                    {alertStats.preRuptureCount > 0
                      ? `${alertStats.preRuptureCount} produit${alertStats.preRuptureCount > 1 ? 's' : ''} à réapprovisionner avant 0`
                      : ''}{' '}
                    ({alertStats.criticalNames.join(', ')}
                    {alertCount > 3 ? '…' : ''}).
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeScreen !== 'accueil' && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('accueil')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      alertStats.outCount > 0
                        ? 'bg-white border-red-300 text-red-800 hover:bg-red-100'
                        : 'bg-white border-amber-300 text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    Voir les alertes
                  </button>
                )}
                {activeScreen !== 'livraisons' && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('livraisons')}
                    className={`px-3 py-1.5 text-xs font-semibold text-white rounded-lg transition-colors whitespace-nowrap ${
                      alertStats.outCount > 0
                        ? 'bg-red-700 hover:bg-red-800'
                        : 'bg-amber-700 hover:bg-amber-800'
                    }`}
                  >
                    Réapprovisionner
                  </button>
                )}
              </div>
            </div>
          )}

          {fastSellingInsights.length > 0 && (
            <div
              role="status"
              className="rounded-xl border border-indigo-200 bg-indigo-50/80 text-indigo-950 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <TrendingUp className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-bold tracking-tight">
                    Alerte automatique : {fastSellingInsights.length} produit
                    {fastSellingInsights.length > 1 ? 's' : ''} à vente rapide
                  </p>
                  <p className="text-xs mt-0.5 text-indigo-900">
                    D’après vos ventes calculées :{' '}
                    {fastSellingInsights
                      .slice(0, 3)
                      .map(
                        (item) =>
                          `${item.product.nom} (${formatQuantity(Number(item.dailyRate.toFixed(1)))} ${item.product.unite}/j${item.estimatedDaysLeft !== null ? ` · ~${Math.max(1, Math.round(item.estimatedDaysLeft))} j d’autonomie` : ' · rupture'})`,
                      )
                      .join(' · ')}
                    {fastSellingInsights.length > 3 ? '…' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeScreen !== 'accueil' && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('accueil')}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border bg-white border-indigo-200 text-indigo-900 hover:bg-indigo-100 transition-colors whitespace-nowrap"
                  >
                    Voir le détail
                  </button>
                )}
                {activeScreen !== 'livraisons' && (
                  <button
                    type="button"
                    onClick={() =>
                      handleNavigate(
                        'livraisons',
                        fastSellingInsights[0].product.id,
                      )
                    }
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Anticiper une livraison
                  </button>
                )}
              </div>
            </div>
          )}

          {activeScreen === 'accueil' && (
            <AccueilView
              products={state.products}
              deliveries={state.deliveries}
              sales={state.sales}
              currency={state.currency}
              stockAlerts={stockAlerts}
              fastSellingInsights={fastSellingInsights}
              onNavigate={handleNavigate}
              onLoadExamples={handleLoadExamples}
            />
          )}

          {activeScreen === 'produits' && (
            <ProduitsView
              products={state.products}
              currency={state.currency}
              stockAlerts={stockAlerts}
              fastSellingInsights={fastSellingInsights}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onLoadExamples={handleLoadExamples}
            />
          )}

          {activeScreen === 'livraisons' && (
            <LivraisonsView
              products={state.products}
              suppliers={state.suppliers}
              deliveries={state.deliveries}
              currency={state.currency}
              preselectedProductId={preselectedProductId}
              onAddDelivery={handleAddDelivery}
              onSaveSupplier={handleSaveSupplier}
              onDeleteSupplier={handleDeleteSupplier}
              onNavigate={(s) => handleNavigate(s)}
            />
          )}

          {activeScreen === 'ventes' && (
            <VentesView
              products={state.products}
              sales={state.sales}
              currency={state.currency}
              stockAlerts={stockAlerts}
              onAddSale={handleAddSale}
              onAddBatchSales={handleAddBatchSales}
              onNavigate={(s) => handleNavigate(s)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
