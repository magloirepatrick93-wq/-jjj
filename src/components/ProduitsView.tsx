import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Database,
  Edit3,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  COMMON_CATEGORIES,
  COMMON_UNITS,
  formatCurrency,
  formatQuantity,
  getCurrencyOption,
} from '../data/sampleData';
import { CurrencyCode, Product } from '../types/inventory';
import { FastSellingInsight, StockAlertItem } from '../utils/salesAnalytics';

interface ProduitsViewProps {
  products: Product[];
  currency: CurrencyCode;
  stockAlerts: StockAlertItem[];
  fastSellingInsights: FastSellingInsight[];
  onSaveProduct: (
    data: Omit<Product, 'id' | 'updatedAt'>,
    existingId?: string,
  ) => void;
  onDeleteProduct: (id: string) => void;
  onLoadExamples: () => void;
}

type StockFilter = 'all' | 'low' | 'out';

const STRICT_BULK_UNITS = new Set([
  'carton',
  'pack',
  'caisse',
  'lot',
  'palette',
]);

function isStrictBulkUnit(unite: string): boolean {
  return STRICT_BULK_UNITS.has(unite.trim().toLowerCase());
}

interface ProductFormState {
  nom: string;
  categorie: string;
  unite: string;
  prixAchatUnitaire: string;
  prixVenteUnitaire: string;
  unitesParConditionnement: string;
  uniteDetail: string;
  prixAchatDetail: string;
  prixVenteDetail: string;
  stock: string;
  seuilAlerte: string;
}

const EMPTY_FORM: ProductFormState = {
  nom: '',
  categorie: 'Épicerie',
  unite: 'pièce',
  prixAchatUnitaire: '',
  prixVenteUnitaire: '',
  unitesParConditionnement: '',
  uniteDetail: 'pièce',
  prixAchatDetail: '',
  prixVenteDetail: '',
  stock: '3',
  seuilAlerte: '3',
};

export function ProduitsView({
  products,
  currency,
  stockAlerts,
  fastSellingInsights,
  onSaveProduct,
  onDeleteProduct,
  onLoadExamples,
}: ProduitsViewProps) {
  const alertMap = useMemo(
    () => new Map(stockAlerts.map((a) => [a.product.id, a])),
    [stockAlerts],
  );
  const fastMap = useMemo(
    () => new Map(fastSellingInsights.map((i) => [i.product.id, i])),
    [fastSellingInsights],
  );
  const currencyCfg = getCurrencyOption(currency);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StockFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.categorie.trim()) set.add(p.categorie.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [products]);

  const allSuggestedCategories = useMemo(() => {
    const set = new Set<string>([...COMMON_CATEGORIES, ...availableCategories]);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [availableCategories]);

  const counts = useMemo(() => {
    const out = products.filter((p) => p.stock <= 2).length;
    const low = products.filter((p) => {
      const a = alertMap.get(p.id);
      return a && p.stock > 2;
    }).length;
    return { all: products.length, low, out };
  }, [products, alertMap]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        const a = alertMap.get(p.id);
        if (filter === 'out' && p.stock > 2) return false;
        if (filter === 'low' && (!a || p.stock <= 2)) return false;
        if (
          categoryFilter !== 'all' &&
          p.categorie !== categoryFilter
        )
          return false;
        if (!q) return true;
        return (
          p.nom.toLowerCase().includes(q) ||
          p.categorie.toLowerCase().includes(q) ||
          p.unite.toLowerCase().includes(q) ||
          (p.uniteDetail ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  }, [products, search, filter, categoryFilter, alertMap]);

  const openCreateDrawer = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setConfirmDelete(false);
    setDrawerOpen(true);
  };

  const openEditDrawer = (product: Product) => {
    setEditingProduct(product);
    setForm({
      nom: product.nom,
      categorie: product.categorie || 'Autres',
      unite: product.unite,
      prixAchatUnitaire: String(product.prixAchatUnitaire),
      prixVenteUnitaire: String(product.prixVenteUnitaire),
      unitesParConditionnement:
        product.unitesParConditionnement && product.unitesParConditionnement > 1
          ? String(product.unitesParConditionnement)
          : '',
      uniteDetail: product.uniteDetail || 'pièce',
      prixAchatDetail:
        product.prixAchatDetail && product.prixAchatDetail > 0
          ? String(product.prixAchatDetail)
          : '',
      prixVenteDetail:
        product.prixVenteDetail && product.prixVenteDetail > 0
          ? String(product.prixVenteDetail)
          : '',
      stock: String(product.stock),
      seuilAlerte: String(product.seuilAlerte),
    });
    setFormError(null);
    setConfirmDelete(false);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingProduct(null);
    setFormError(null);
    setConfirmDelete(false);
  };

  const adjustStockStep = (delta: number) => {
    const current = Number(form.stock);
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.max(0, Number((base + delta).toFixed(2)));
    setForm((prev) => ({ ...prev, stock: String(next) }));
  };

  const computeAutoDetailValue = (
    packPriceStr: string,
    countStr: string,
  ): string => {
    const packPrice = Number(packPriceStr.replace(',', '.'));
    const count = Number(countStr.replace(',', '.'));
    if (
      Number.isFinite(packPrice) &&
      packPrice > 0 &&
      Number.isFinite(count) &&
      count > 1
    ) {
      return String(Number((packPrice / count).toFixed(currencyCfg.decimals)));
    }
    return '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nom = form.nom.trim();
    const categorie = form.categorie.trim() || 'Autres';
    const unite = form.unite.trim();
    const prixAchat = Number(form.prixAchatUnitaire.replace(',', '.'));
    const prixVente = Number(form.prixVenteUnitaire.replace(',', '.'));
    const stock = Number(form.stock.replace(',', '.'));
    const seuil = Number(form.seuilAlerte.replace(',', '.'));

    const hasContenance = form.unitesParConditionnement.trim() !== '';
    const contenance = hasContenance
      ? Number(form.unitesParConditionnement.replace(',', '.'))
      : NaN;
    const uniteDetail = form.uniteDetail.trim() || 'pièce';
    const hasPrixAchatDetail = form.prixAchatDetail.trim() !== '';
    const parsedPrixAchatDetail = hasPrixAchatDetail
      ? Number(form.prixAchatDetail.replace(',', '.'))
      : NaN;
    const hasPrixVenteDetail = form.prixVenteDetail.trim() !== '';
    const parsedPrixVenteDetail = hasPrixVenteDetail
      ? Number(form.prixVenteDetail.replace(',', '.'))
      : NaN;

    if (!nom) {
      setFormError('Le nom du produit est obligatoire.');
      return;
    }
    if (!unite) {
      setFormError("L'unité est obligatoire (ex. : pièce, kg, L, carton).");
      return;
    }
    if (
      !form.prixAchatUnitaire.trim() ||
      !Number.isFinite(prixAchat) ||
      prixAchat <= 0
    ) {
      setFormError(
        `Veuillez préciser le prix d'achat par ${unite} (supérieur à 0).`,
      );
      return;
    }
    if (
      !form.prixVenteUnitaire.trim() ||
      !Number.isFinite(prixVente) ||
      prixVente <= 0
    ) {
      setFormError(
        `Veuillez préciser le prix de vente par ${unite} (supérieur à 0).`,
      );
      return;
    }

    if (hasContenance && (!Number.isFinite(contenance) || contenance <= 1)) {
      setFormError(
        `La contenance par ${unite} doit être strictement supérieure à 1.`,
      );
      return;
    }

    const requiresDetailPrice =
      isStrictBulkUnit(unite) ||
      (Number.isFinite(contenance) && contenance > 1);

    if (
      requiresDetailPrice &&
      (!hasPrixVenteDetail ||
        !Number.isFinite(parsedPrixVenteDetail) ||
        parsedPrixVenteDetail <= 0)
    ) {
      setFormError(
        `Veuillez aussi préciser le prix de vente d’1 ${uniteDetail} (pas du ${unite} seulement).`,
      );
      return;
    }

    if (
      hasPrixAchatDetail &&
      (!Number.isFinite(parsedPrixAchatDetail) || parsedPrixAchatDetail <= 0)
    ) {
      setFormError(
        `Le prix d’achat d’1 ${uniteDetail} doit être supérieur à 0.`,
      );
      return;
    }
    if (
      hasPrixVenteDetail &&
      (!Number.isFinite(parsedPrixVenteDetail) || parsedPrixVenteDetail <= 0)
    ) {
      setFormError(
        `Le prix de vente d’1 ${uniteDetail} doit être supérieur à 0.`,
      );
      return;
    }

    if (!Number.isFinite(stock) || stock < 0) {
      setFormError('Le stock doit être un nombre positif ou nul.');
      return;
    }
    if (!Number.isFinite(seuil) || seuil < 0) {
      setFormError("Le seuil d'alerte doit être un nombre positif ou nul.");
      return;
    }

    const validContenance =
      Number.isFinite(contenance) && contenance > 1 ? contenance : undefined;
    const resolvedPrixAchatDetail =
      Number.isFinite(parsedPrixAchatDetail) && parsedPrixAchatDetail > 0
        ? parsedPrixAchatDetail
        : validContenance
          ? Number((prixAchat / validContenance).toFixed(currencyCfg.decimals))
          : undefined;
    const resolvedPrixVenteDetail =
      Number.isFinite(parsedPrixVenteDetail) && parsedPrixVenteDetail > 0
        ? parsedPrixVenteDetail
        : undefined;
    const hasDetailConfig = Boolean(
      validContenance || resolvedPrixAchatDetail || resolvedPrixVenteDetail,
    );

    onSaveProduct(
      {
        nom,
        categorie,
        unite,
        prixAchatUnitaire: prixAchat,
        prixVenteUnitaire: prixVente,
        unitesParConditionnement: validContenance,
        uniteDetail: hasDetailConfig ? uniteDetail : undefined,
        prixAchatDetail: resolvedPrixAchatDetail,
        prixVenteDetail: resolvedPrixVenteDetail,
        stock,
        seuilAlerte: seuil,
      },
      editingProduct?.id,
    );
    closeDrawer();
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher produit, catégorie..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent"
            />
          </div>

          {availableCategories.length > 0 && (
            <select
              aria-label="Filtrer par catégorie"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">Toutes les catégories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}

          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
            role="tablist"
            aria-label="Filtrer par état de stock"
          >
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tous ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => setFilter('low')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === 'low'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              En alerte ({counts.low})
            </button>
            <button
              type="button"
              onClick={() => setFilter('out')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === 'out'
                  ? 'bg-white text-red-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Critique ≤ 2 ({counts.out})
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateDrawer}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <Plus className="w-4 h-4" />
          <span>Nouveau produit</span>
        </button>
      </div>

      {/* Product Table */}
      {products.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
            <Package className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 mb-1.5">
            Aucun produit dans le catalogue
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
            Ajoutez votre premier produit avec son prix d’achat, son prix de
            vente et son seuil d’alerte, ou chargez des exemples.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={openCreateDrawer}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Ajouter un produit</span>
            </button>
            <button
              type="button"
              onClick={onLoadExamples}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              <span>Charger des exemples</span>
            </button>
          </div>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          Aucun produit ne correspond aux critères de recherche.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Produit</th>
                  <th className="py-3 px-4">Catégorie</th>
                  <th className="py-3 px-4">Unité</th>
                  <th className="py-3 px-4 text-right">Prix d’achat unitaire</th>
                  <th className="py-3 px-4 text-right">Prix de vente unitaire</th>
                  <th className="py-3 px-4 text-right">Stock</th>
                  <th className="py-3 px-4 text-right">Seuil d’alerte</th>
                  <th className="py-3 px-4">État</th>
                  <th className="py-3 px-5 text-right">Fiche</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredProducts.map((product) => {
                  const alert = alertMap.get(product.id);
                  const isOut = product.stock <= 0;
                  const isCritical = product.stock > 0 && product.stock <= 2;
                  const isLow = Boolean(alert && !isOut && !isCritical);

                  return (
                    <tr
                      key={product.id}
                      onClick={() => openEditDrawer(product)}
                      className={`transition-colors cursor-pointer ${
                        isOut || isCritical
                          ? 'bg-red-50/60 hover:bg-red-50'
                          : isLow
                            ? 'bg-amber-50/45 hover:bg-amber-50/80'
                            : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3 px-5">
                        <div className="font-medium text-slate-900">
                          {product.nom}
                        </div>
                        {fastMap.has(product.id) && (
                          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 mt-0.5">
                            <TrendingUp className="w-3 h-3 shrink-0" />
                            <span>
                              Vente rapide (
                              {formatQuantity(
                                Number(
                                  fastMap.get(product.id)!.dailyRate.toFixed(1),
                                ),
                              )}{' '}
                              {product.unite}/j)
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {product.categorie}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        <div>{product.unite}</div>
                        {product.unitesParConditionnement &&
                          product.unitesParConditionnement > 1 && (
                            <div className="text-[11px] text-slate-500">
                              {formatQuantity(product.unitesParConditionnement)}{' '}
                              {product.uniteDetail || 'produits'}
                            </div>
                          )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        <div>
                          {formatCurrency(product.prixAchatUnitaire, currency)}{' '}
                          / {product.unite}
                        </div>
                        {product.prixAchatDetail &&
                          product.prixAchatDetail > 0 && (
                            <div className="text-[11px] text-slate-500">
                              1 {product.uniteDetail || 'produit'} :{' '}
                              {formatCurrency(product.prixAchatDetail, currency)}
                            </div>
                          )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        <div>
                          {formatCurrency(product.prixVenteUnitaire, currency)}{' '}
                          / {product.unite}
                        </div>
                        {product.prixVenteDetail &&
                          product.prixVenteDetail > 0 && (
                            <div className="text-[11px] font-normal text-slate-600">
                              1 {product.uniteDetail || 'produit'} :{' '}
                              {formatCurrency(product.prixVenteDetail, currency)}
                            </div>
                          )}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                          isOut || isCritical
                            ? 'text-red-700'
                            : isLow
                              ? 'text-amber-900'
                              : 'text-slate-900'
                        }`}
                      >
                        {formatQuantity(product.stock)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatQuantity(product.seuilAlerte)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isOut ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700">
                            <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                            Stock à 0 (réapprovisionner)
                          </span>
                        ) : isCritical ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700">
                            <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                            Critique ≤ 2 (avant 0)
                          </span>
                        ) : alert ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            {product.stock <= 3
                              ? 'Prévention (2–3 restants)'
                              : alert.estimatedDaysLeft !== null &&
                                  alert.estimatedDaysLeft <= 5
                                ? `Avant rupture (~${Math.max(1, Math.round(alert.estimatedDaysLeft))} j)`
                                : alert.severity === 'imminent'
                                  ? 'Avant rupture (seuil)'
                                  : 'Pré-alerte seuil'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Normal
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditDrawer(product);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Modifier</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 bg-slate-50/60 border-t border-slate-200 text-xs text-slate-500">
            Astuce : cliquez sur un produit pour ouvrir sa fiche et ajuster son
            stock ou ses tarifs.
          </div>
        </div>
      )}

      {/* Slide-over Fiche Produit / Création */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-slate-900/35"
          onClick={closeDrawer}
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-drawer-title"
        >
          <div
            className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2
                  id="product-drawer-title"
                  className="text-base font-semibold text-slate-900"
                >
                  {editingProduct ? 'Fiche produit' : 'Nouveau produit'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingProduct
                    ? 'Modifiez les informations ou ajustez le stock manuellement.'
                    : 'Renseignez les caractéristiques du produit.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 p-6 space-y-5">
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-800">
                  {formError}
                </div>
              )}

              {editingProduct && alertMap.has(editingProduct.id) && (
                <div
                  role="alert"
                  className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                    editingProduct.stock <= 0
                      ? 'bg-red-50 border-red-300 text-red-900'
                      : 'bg-amber-50 border-amber-300 text-amber-950'
                  }`}
                >
                  {editingProduct.stock <= 0 ? (
                    <AlertOctagon className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-bold">
                      {alertMap.get(editingProduct.id)!.headline}
                    </p>
                    <p className="mt-0.5">
                      Stock actuel : {formatQuantity(editingProduct.stock)}{' '}
                      {editingProduct.unite} ·{' '}
                      {alertMap.get(editingProduct.id)!.detail}.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="prod-nom"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Nom du produit
                </label>
                <input
                  id="prod-nom"
                  type="text"
                  required
                  value={form.nom}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, nom: e.target.value }))
                  }
                  placeholder="Ex. : Café Arabica Grains"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="prod-categorie"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Catégorie
                  </label>
                  <input
                    id="prod-categorie"
                    type="text"
                    list="common-categories-list"
                    required
                    value={form.categorie}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        categorie: e.target.value,
                      }))
                    }
                    placeholder="Boissons, Épicerie..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <datalist id="common-categories-list">
                    {allSuggestedCategories.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label
                    htmlFor="prod-unite"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Unité
                  </label>
                  <input
                    id="prod-unite"
                    type="text"
                    list="common-units-list"
                    required
                    value={form.unite}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, unite: e.target.value }))
                    }
                    placeholder="pièce, kg, L, carton..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <datalist id="common-units-list">
                    {COMMON_UNITS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="prod-prix-achat"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Prix d’achat / {form.unite.trim() || 'unité'} (
                    {currencyCfg.symbol})
                  </label>
                  <input
                    id="prod-prix-achat"
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    value={form.prixAchatUnitaire}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => {
                        const prevAuto = computeAutoDetailValue(
                          prev.prixAchatUnitaire,
                          prev.unitesParConditionnement,
                        );
                        const shouldAutoFill =
                          !prev.prixAchatDetail ||
                          prev.prixAchatDetail === prevAuto;
                        return {
                          ...prev,
                          prixAchatUnitaire: val,
                          prixAchatDetail: shouldAutoFill
                            ? computeAutoDetailValue(
                                val,
                                prev.unitesParConditionnement,
                              ) || prev.prixAchatDetail
                            : prev.prixAchatDetail,
                        };
                      });
                    }}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="prod-prix-vente"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Prix de vente / {form.unite.trim() || 'unité'} (
                    {currencyCfg.symbol})
                  </label>
                  <input
                    id="prod-prix-vente"
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    value={form.prixVenteUnitaire}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => {
                        const prevAuto = computeAutoDetailValue(
                          prev.prixVenteUnitaire,
                          prev.unitesParConditionnement,
                        );
                        const shouldAutoFill =
                          !prev.prixVenteDetail ||
                          prev.prixVenteDetail === prevAuto;
                        return {
                          ...prev,
                          prixVenteUnitaire: val,
                          prixVenteDetail: shouldAutoFill
                            ? computeAutoDetailValue(
                                val,
                                prev.unitesParConditionnement,
                              ) || prev.prixVenteDetail
                            : prev.prixVenteDetail,
                        };
                      });
                    }}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              {/* Prix d'un produit individuel (hors carton / conditionnement) */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div>
                  <h3 className="text-xs font-semibold text-slate-800">
                    Prix d’un produit individuel (pas du{' '}
                    {form.unite.trim() || 'carton'} seulement)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {isStrictBulkUnit(form.unite)
                      ? `Obligatoire pour un conditionnement en ${form.unite.trim()} : indiquez la contenance et le prix d’1 produit.`
                      : 'Indiquez si ce produit contient plusieurs unités revendues séparément.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="prod-contenance"
                      className="block text-[11px] font-medium text-slate-700 mb-1"
                    >
                      Contenance par {form.unite.trim() || 'unité'}
                    </label>
                    <input
                      id="prod-contenance"
                      type="number"
                      step="any"
                      min="2"
                      value={form.unitesParConditionnement}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => {
                          const prevAutoAchat = computeAutoDetailValue(
                            prev.prixAchatUnitaire,
                            prev.unitesParConditionnement,
                          );
                          const prevAutoVente = computeAutoDetailValue(
                            prev.prixVenteUnitaire,
                            prev.unitesParConditionnement,
                          );
                          const nextAutoAchat = computeAutoDetailValue(
                            prev.prixAchatUnitaire,
                            val,
                          );
                          const nextAutoVente = computeAutoDetailValue(
                            prev.prixVenteUnitaire,
                            val,
                          );
                          return {
                            ...prev,
                            unitesParConditionnement: val,
                            prixAchatDetail:
                              !prev.prixAchatDetail ||
                              prev.prixAchatDetail === prevAutoAchat
                                ? nextAutoAchat
                                : prev.prixAchatDetail,
                            prixVenteDetail:
                              !prev.prixVenteDetail ||
                              prev.prixVenteDetail === prevAutoVente
                                ? nextAutoVente
                                : prev.prixVenteDetail,
                          };
                        });
                      }}
                      placeholder="Ex. : 12"
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prod-unite-detail"
                      className="block text-[11px] font-medium text-slate-700 mb-1"
                    >
                      Unité du produit seul
                    </label>
                    <input
                      id="prod-unite-detail"
                      type="text"
                      value={form.uniteDetail}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          uniteDetail: e.target.value,
                        }))
                      }
                      placeholder="pièce, bouteille, kg..."
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="prod-prix-achat-detail"
                      className="block text-[11px] font-medium text-slate-700 mb-1"
                    >
                      Achat 1 {form.uniteDetail.trim() || 'produit'} (
                      {currencyCfg.symbol})
                    </label>
                    <input
                      id="prod-prix-achat-detail"
                      type="number"
                      step="any"
                      min="0.01"
                      value={form.prixAchatDetail}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          prixAchatDetail: e.target.value,
                        }))
                      }
                      placeholder={
                        computeAutoDetailValue(
                          form.prixAchatUnitaire,
                          form.unitesParConditionnement,
                        ) || 'Auto ou manuel'
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prod-prix-vente-detail"
                      className="block text-[11px] font-medium text-slate-700 mb-1"
                    >
                      Vente 1 {form.uniteDetail.trim() || 'produit'} (
                      {currencyCfg.symbol})
                    </label>
                    <input
                      id="prod-prix-vente-detail"
                      type="number"
                      step="any"
                      min="0.01"
                      required={
                        isStrictBulkUnit(form.unite) ||
                        Number(form.unitesParConditionnement.replace(',', '.')) >
                          1
                      }
                      value={form.prixVenteDetail}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          prixVenteDetail: e.target.value,
                        }))
                      }
                      placeholder={
                        computeAutoDetailValue(
                          form.prixVenteUnitaire,
                          form.unitesParConditionnement,
                        ) || 'Ex. : 1500'
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="prod-stock"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    {editingProduct ? 'Stock (ajustement)' : 'Stock initial'}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjustStockStep(-1)}
                      className="p-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
                      aria-label="Diminuer le stock de 1"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      id="prod-stock"
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={form.stock}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, stock: e.target.value }))
                      }
                      className="w-full px-2.5 py-2 text-sm text-center font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    <button
                      type="button"
                      onClick={() => adjustStockStep(1)}
                      className="p-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
                      aria-label="Augmenter le stock de 1"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="prod-seuil"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Seuil d’alerte
                  </label>
                  <input
                    id="prod-seuil"
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={form.seuilAlerte}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        seuilAlerte: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              {editingProduct && (
                <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                  Stock précédent :{' '}
                  <span className="font-mono tabular-nums font-medium text-slate-700">
                    {formatQuantity(editingProduct.stock)}{' '}
                    {editingProduct.unite}
                  </span>
                </div>
              )}

              <div className="pt-4 flex items-center gap-3">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  {editingProduct
                    ? 'Enregistrer les modifications'
                    : 'Ajouter le produit'}
                </button>
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  Annuler
                </button>
              </div>

              {editingProduct && (
                <div className="pt-5 border-t border-slate-200">
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-900"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer ce produit du catalogue</span>
                    </button>
                  ) : (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg space-y-2">
                      <p className="text-xs text-red-800">
                        Confirmer la suppression de « {editingProduct.nom} » ?
                        L’historique des opérations passées reste conservé.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteProduct(editingProduct.id);
                            closeDrawer();
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md"
                        >
                          Supprimer
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md"
                        >
                          Annuler
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
