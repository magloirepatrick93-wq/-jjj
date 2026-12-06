import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Database,
  ShoppingBag,
  TrendingUp,
  Truck,
} from 'lucide-react';
import { formatCurrency, formatDate, formatQuantity } from '../data/sampleData';
import { BrandLogo } from './BrandLogo';
import {
  CurrencyCode,
  Delivery,
  Product,
  Sale,
  ScreenId,
} from '../types/inventory';
import { FastSellingInsight, StockAlertItem } from '../utils/salesAnalytics';

interface AccueilViewProps {
  products: Product[];
  deliveries: Delivery[];
  sales: Sale[];
  currency: CurrencyCode;
  stockAlerts: StockAlertItem[];
  fastSellingInsights: FastSellingInsight[];
  onNavigate: (screen: ScreenId, preselectProductId?: string) => void;
  onLoadExamples: () => void;
}

export function AccueilView({
  products,
  deliveries,
  sales,
  currency,
  stockAlerts,
  fastSellingInsights,
  onNavigate,
  onLoadExamples,
}: AccueilViewProps) {
  const stockValue = products.reduce(
    (sum, p) => sum + p.stock * p.prixAchatUnitaire,
    0,
  );
  const potentialRetailValue = products.reduce(
    (sum, p) => sum + p.stock * p.prixVenteUnitaire,
    0,
  );
  const revenue = sales.reduce((sum, s) => sum + s.total, 0);
  const estimatedProfit = sales.reduce(
    (sum, s) => sum + (s.prixUnitaire - s.prixAchatSnapshot) * s.quantite,
    0,
  );
  const marginRate = revenue > 0 ? (estimatedProfit / revenue) * 100 : 0;

  const recentDeliveries = [...deliveries]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const recentSales = [...sales]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const isEmpty =
    products.length === 0 && deliveries.length === 0 && sales.length === 0;

  if (isEmpty) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto mt-8">
        <div className="flex justify-center mx-auto mb-5">
          <BrandLogo size="lg" showWordmark={false} />
        </div>
        <h2 className="text-xl font-semibold text-slate-900 mb-2">
          Votre tableau de bord est prêt
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto mb-6 leading-relaxed">
          Commencez par ajouter vos produits ou chargez un jeu de données
          d’exemple pour explorer les livraisons, les ventes et les alertes de
          stock.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onLoadExamples}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Database className="w-4 h-4" />
            <span>Charger des exemples</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('produits')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>Créer un produit</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* KPI Strip */}
      <section aria-label="Indicateurs principaux">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 mb-2">
              Valeur du stock (au coût d’achat)
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatCurrency(stockValue, currency)}
            </p>
            <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
              {products.length} produit{products.length > 1 ? 's' : ''} · Valeur
              vente {formatCurrency(potentialRetailValue, currency)}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 mb-2">
              Chiffre d’affaires
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatCurrency(revenue, currency)}
            </p>
            <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
              {sales.length} vente{sales.length > 1 ? 's' : ''} enregistrée
              {sales.length > 1 ? 's' : ''}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 mb-2">
              Bénéfice estimé
            </p>
            <p
              className={`text-2xl font-bold font-mono tabular-nums ${
                estimatedProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {formatCurrency(estimatedProfit, currency)}
            </p>
            <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
              Marge brute : {marginRate.toFixed(1).replace('.', ',')} %
            </p>
          </div>
        </div>
      </section>

      {/* Alertes avant rupture définitive */}
      <section
        aria-label="Alertes avant rupture définitive"
        className={`bg-white rounded-xl overflow-hidden border ${
          stockAlerts.some((a) => a.severity === 'out')
            ? 'border-red-300'
            : stockAlerts.length > 0
              ? 'border-amber-300'
              : 'border-slate-200'
        }`}
      >
        <div
          className={`px-5 py-4 border-b flex items-center justify-between gap-4 ${
            stockAlerts.some((a) => a.severity === 'out')
              ? 'bg-red-50/70 border-red-200'
              : stockAlerts.length > 0
                ? 'bg-amber-50/70 border-amber-200'
                : 'border-slate-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {stockAlerts.length > 0 && (
              <AlertTriangle
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  stockAlerts.some((a) => a.severity === 'out')
                    ? 'text-red-700'
                    : 'text-amber-700'
                }`}
              />
            )}
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Alertes avant rupture (prévention obligatoire entre 2 et 3)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {stockAlerts.length > 0
                  ? 'Alerte systématique entre 2 et 3 unités restantes, au seuil minimal et si autonomie ≤ 5 jours pour anticiper avant 0.'
                  : 'Aucun produit menacé de rupture actuellement.'}
              </p>
            </div>
          </div>
          <span
            className={`text-xs font-mono tabular-nums font-bold ${
              stockAlerts.some((a) => a.severity === 'out')
                ? 'text-red-800'
                : stockAlerts.length > 0
                  ? 'text-amber-800'
                  : 'text-slate-600'
            }`}
          >
            {stockAlerts.length} alerte{stockAlerts.length > 1 ? 's' : ''}
          </span>
        </div>

        {stockAlerts.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            Aucun produit proche de la rupture ou sous le seuil d’alerte
            actuellement.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Produit</th>
                  <th className="py-2.5 px-4">Alerte pré-rupture</th>
                  <th className="py-2.5 px-4 text-right">Stock actuel</th>
                  <th className="py-2.5 px-4 text-right">Seuil minimal</th>
                  <th className="py-2.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {stockAlerts.map((alert) => {
                  const { product, severity } = alert;
                  const isOut = severity === 'out';
                  const isImminent = severity === 'imminent';
                  return (
                    <tr
                      key={product.id}
                      className={`transition-colors ${
                        isOut
                          ? 'bg-red-50/60 hover:bg-red-50'
                          : isImminent
                            ? 'bg-amber-50/55 hover:bg-amber-50/90'
                            : 'bg-amber-50/25 hover:bg-amber-50/55'
                      }`}
                    >
                      <td className="py-2.5 px-5 font-semibold text-slate-900">
                        {product.nom}
                      </td>
                      <td className="py-2.5 px-4">
                        <div
                          className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                            isOut ? 'text-red-700' : 'text-amber-800'
                          }`}
                        >
                          {isOut ? (
                            <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{alert.headline}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {alert.detail}
                        </div>
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                          isOut ? 'text-red-700' : 'text-amber-900'
                        }`}
                      >
                        {formatQuantity(product.stock)} {product.unite}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatQuantity(product.seuilAlerte)} {product.unite}
                      </td>
                      <td className="py-2.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => onNavigate('livraisons', product.id)}
                          className={`text-xs font-bold hover:underline whitespace-nowrap ${
                            isOut
                              ? 'text-red-700 hover:text-red-900'
                              : 'text-teal-700 hover:text-teal-900'
                          }`}
                        >
                          Approvisionner
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Produits à vente rapide (calcul automatique) */}
      <section
        aria-label="Produits à vente rapide"
        className={`bg-white rounded-xl overflow-hidden border ${
          fastSellingInsights.length > 0
            ? 'border-indigo-200'
            : 'border-slate-200'
        }`}
      >
        <div
          className={`px-5 py-4 border-b flex items-center justify-between gap-4 ${
            fastSellingInsights.length > 0
              ? 'bg-indigo-50/60 border-indigo-200'
              : 'border-slate-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <TrendingUp
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                fastSellingInsights.length > 0
                  ? 'text-indigo-700'
                  : 'text-slate-400'
              }`}
            />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Produits à vente rapide (détection automatique)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Calculé automatiquement selon votre rythme de ventes, la part de
                stock écoulée et l’autonomie restante.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono tabular-nums font-bold text-indigo-800">
            {fastSellingInsights.length} détecté
            {fastSellingInsights.length > 1 ? 's' : ''}
          </span>
        </div>

        {fastSellingInsights.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            Enregistrez des ventes pour que l’application détecte
            automatiquement les produits les plus rapides.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Produit</th>
                  <th className="py-2.5 px-4">Constat calculé</th>
                  <th className="py-2.5 px-4 text-right">Vendu (période)</th>
                  <th className="py-2.5 px-4 text-right">Rythme / jour</th>
                  <th className="py-2.5 px-4 text-right">Stock restant</th>
                  <th className="py-2.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {fastSellingInsights.map((item) => (
                  <tr
                    key={item.product.id}
                    className="hover:bg-indigo-50/30 transition-colors"
                  >
                    <td className="py-2.5 px-5">
                      <div className="font-semibold text-slate-900">
                        {item.product.nom}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.product.categorie} · Prix :{' '}
                        <span className="font-mono tabular-nums">
                          {formatCurrency(
                            item.product.prixVenteUnitaire,
                            currency,
                          )}{' '}
                          / {item.product.unite}
                        </span>
                        {item.product.prixVenteDetail &&
                          item.product.prixVenteDetail > 0 && (
                            <span className="font-mono tabular-nums text-slate-600">
                              {' '}
                              · 1 {item.product.uniteDetail || 'produit'} :{' '}
                              {formatCurrency(
                                item.product.prixVenteDetail,
                                currency,
                              )}
                            </span>
                          )}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      <span
                        className={`font-semibold ${
                          item.isUrgentDepletion
                            ? 'text-red-700'
                            : 'text-indigo-800'
                        }`}
                      >
                        {item.reasonLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatQuantity(item.recentSoldQty)}{' '}
                      {item.product.unite} ({item.observationDays} j)
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-indigo-800 whitespace-nowrap">
                      {formatQuantity(Number(item.dailyRate.toFixed(1)))}{' '}
                      {item.product.unite}/j
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        item.product.stock <= 0
                          ? 'text-red-700'
                          : item.isUrgentDepletion
                            ? 'text-amber-800'
                            : 'text-slate-900'
                      }`}
                    >
                      {formatQuantity(item.product.stock)} {item.product.unite}
                    </td>
                    <td className="py-2.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate('livraisons', item.product.id)
                        }
                        className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline whitespace-nowrap"
                      >
                        Approvisionner
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Dernières livraisons & Dernières ventes */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <section
          aria-label="Dernières livraisons"
          className="bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-slate-400 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900">
                Dernières livraisons
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('livraisons')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 hover:underline whitespace-nowrap"
            >
              Tout voir
            </button>
          </div>

          {recentDeliveries.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500">
              Aucune livraison enregistrée.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">Date / Établissement</th>
                    <th className="py-2.5 px-4">Produit</th>
                    <th className="py-2.5 px-4 text-right">Qté</th>
                    <th className="py-2.5 px-4 text-right">Prix unitaire</th>
                    <th className="py-2.5 px-5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentDeliveries.map((liv) => (
                    <tr key={liv.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-5">
                        <div className="font-medium text-slate-900 truncate max-w-[180px]">
                          {liv.etablissement}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {formatDate(liv.date)}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {liv.produitNomSnapshot}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        +{formatQuantity(liv.quantite)} {liv.uniteSnapshot}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        <div>
                          {formatCurrency(liv.prixUnitaire, currency)} /{' '}
                          {liv.uniteSnapshot}
                        </div>
                        {liv.prixDetailSnapshot &&
                          liv.prixDetailSnapshot > 0 && (
                            <div className="text-[11px] text-slate-500">
                              1 {liv.uniteDetailSnapshot || 'produit'} :{' '}
                              {formatCurrency(liv.prixDetailSnapshot, currency)}
                            </div>
                          )}
                      </td>
                      <td className="py-2.5 px-5 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatCurrency(liv.total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          aria-label="Dernières ventes"
          className="bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-slate-400 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900">
                Dernières ventes
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ventes')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 hover:underline whitespace-nowrap"
            >
              Tout voir
            </button>
          </div>

          {recentSales.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500">
              Aucune vente enregistrée.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">Date / Client</th>
                    <th className="py-2.5 px-4">Produit</th>
                    <th className="py-2.5 px-4 text-right">Qté</th>
                    <th className="py-2.5 px-4 text-right">Prix unitaire</th>
                    <th className="py-2.5 px-5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentSales.map((sale) => {
                    const linkedProduct = products.find(
                      (p) => p.id === sale.produitId,
                    );
                    return (
                      <tr key={sale.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-5">
                          <div className="font-medium text-slate-900 truncate max-w-[180px]">
                            {sale.client?.trim() || 'Client comptoir'}
                          </div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            {formatDate(sale.date)}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">
                          {sale.produitNomSnapshot}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatQuantity(sale.quantite)} {sale.uniteSnapshot}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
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
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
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
    </div>
  );
}
