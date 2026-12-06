import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { CURRENCIES } from '../data/sampleData';
import { CurrencyCode, InventoryState, ScreenId } from '../types/inventory';
import {
  downloadLogoPng,
  downloadLogoSvg,
  ExportDataset,
  exportDatasetCsv,
} from '../utils/exportUtils';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
  alertCount: number;
  productCount: number;
  hasAnyData: boolean;
  inventoryState: InventoryState;
  currency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onLoadExamples: () => void;
  onClearAllData: () => void;
}

const NAV_ITEMS: Array<{
  id: ScreenId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'accueil', label: 'Accueil', icon: LayoutDashboard },
  { id: 'produits', label: 'Produits', icon: Package },
  { id: 'livraisons', label: 'Livraisons', icon: Truck },
  { id: 'ventes', label: 'Ventes', icon: ShoppingBag },
];

export function Sidebar({
  activeScreen,
  onSelectScreen,
  alertCount,
  productCount,
  hasAnyData,
  inventoryState,
  currency,
  onChangeCurrency,
  onLoadExamples,
  onClearAllData,
}: SidebarProps) {
  const [confirmAction, setConfirmAction] = useState<'examples' | 'clear' | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleLoadExamplesClick = () => {
    if (!hasAnyData) {
      onLoadExamples();
      return;
    }
    setConfirmAction('examples');
  };

  const openExportModal = () => {
    setExportFeedback(null);
    setExportError(null);
    setExportModalOpen(true);
  };

  const handleExportCsv = (dataset: ExportDataset, label: string) => {
    setExportError(null);
    const count = exportDatasetCsv(dataset, inventoryState);
    setExportFeedback(
      `Export CSV téléchargé : ${label} (${count} ligne${count > 1 ? 's' : ''}).`,
    );
  };

  const handleExportAllCsv = () => {
    setExportError(null);
    let exportedFiles = 0;
    const jobs: Array<{ key: ExportDataset; count: number }> = [
      { key: 'products', count: inventoryState.products.length },
      { key: 'deliveries', count: inventoryState.deliveries.length },
      { key: 'sales', count: inventoryState.sales.length },
      { key: 'suppliers', count: inventoryState.suppliers.length },
    ];
    for (const job of jobs) {
      if (job.count > 0) {
        exportDatasetCsv(job.key, inventoryState);
        exportedFiles += 1;
      }
    }
    setExportFeedback(
      `${exportedFiles} fichier${exportedFiles > 1 ? 's' : ''} CSV téléchargé${exportedFiles > 1 ? 's' : ''}.`,
    );
  };

  const handleDownloadLogoPng = async (variant: 'icon' | 'full') => {
    setExportError(null);
    try {
      await downloadLogoPng(variant);
      setExportFeedback(
        variant === 'icon'
          ? 'Logo icône PNG (512 × 512) téléchargé.'
          : 'Logo complet PNG avec nom StockClair téléchargé.',
      );
    } catch {
      setExportError('Impossible de générer l’image PNG dans ce navigateur.');
    }
  };

  const handleDownloadLogoSvg = () => {
    setExportError(null);
    downloadLogoSvg();
    setExportFeedback('Logo vectoriel SVG téléchargé.');
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-20">
        <div className="h-16 flex items-center px-5 border-b border-slate-200">
          <button
            type="button"
            onClick={() => onSelectScreen('accueil')}
            className="flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            aria-label="StockClair — Retour à l’accueil"
          >
            <BrandLogo size="md" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Navigation principale">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectScreen(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>

                {item.id === 'accueil' && alertCount > 0 && (
                  <span
                    className="flex items-center gap-1 text-xs font-mono tabular-nums text-amber-700"
                    title={`${alertCount} alerte(s) de réapprovisionnement`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {alertCount}
                  </span>
                )}
                {item.id === 'produits' && productCount > 0 && (
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {productCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div>
            <label
              htmlFor="desktop-currency-select"
              className="block text-[11px] font-medium text-slate-500 mb-1"
            >
              Monnaie
            </label>
            <select
              id="desktop-currency-select"
              value={currency}
              onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
              className="w-full px-2.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} — {c.label}
                </option>
              ))}
            </select>
          </div>

          {confirmAction === null ? (
            <>
              <button
                type="button"
                onClick={openExportModal}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <Download className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span>Exporter (CSV &amp; Logo)</span>
              </button>

              <button
                type="button"
                onClick={handleLoadExamplesClick}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <Database className="w-3.5 h-3.5 shrink-0" />
                <span>Charger des exemples</span>
              </button>

              {hasAnyData && (
                <button
                  type="button"
                  onClick={() => setConfirmAction('clear')}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Vider les données</span>
                </button>
              )}
            </>
          ) : (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
              <p className="text-xs text-slate-700 leading-relaxed">
                {confirmAction === 'examples'
                  ? 'Remplacer les données actuelles par les exemples ?'
                  : 'Supprimer tous les produits, livraisons et ventes ?'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (confirmAction === 'examples') {
                      onLoadExamples();
                    } else {
                      onClearAllData();
                    }
                    setConfirmAction(null);
                  }}
                  className={`flex-1 px-2.5 py-1.5 text-xs font-semibold text-white rounded-md transition-colors whitespace-nowrap ${
                    confirmAction === 'examples'
                      ? 'bg-teal-700 hover:bg-teal-800'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  Confirmer
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="flex-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
                >
                  Annuler
                </button>
              </div>
            </div>
          )}

          <p className="text-[11px] text-slate-400 leading-snug pt-0.5">
            Données enregistrées localement dans ce navigateur.
          </p>
        </div>
      </aside>

      {/* Mobile Top Bar & Navigation */}
      <div className="lg:hidden sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="flex items-center justify-between gap-2 px-4 h-12">
          <button
            type="button"
            onClick={() => onSelectScreen('accueil')}
            className="flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            aria-label="StockClair — Retour à l’accueil"
          >
            <BrandLogo size="sm" />
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Monnaie"
              value={currency}
              onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
              className="px-2 py-1 text-xs font-medium bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} ({c.code})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={openExportModal}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              aria-label="Exporter les données et le logo"
            >
              <Download className="w-3 h-3 text-teal-700 shrink-0" />
              <span>Exporter</span>
            </button>

            <button
              type="button"
              onClick={handleLoadExamplesClick}
              className="px-2.5 py-1 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0"
            >
              Exemples
            </button>
          </div>
        </div>

        {confirmAction === 'examples' && (
          <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-700">Remplacer les données actuelles ?</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onLoadExamples();
                  setConfirmAction(null);
                }}
                className="px-2.5 py-1 text-xs font-semibold text-white bg-teal-700 rounded"
              >
                Confirmer
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded"
              >
                Annuler
              </button>
            </div>
          </div>
        )}

        <nav
          className="flex items-center border-t border-slate-100 px-2 overflow-x-auto"
          aria-label="Navigation mobile"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectScreen(item.id)}
                className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                  isActive
                    ? 'border-teal-700 text-teal-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Export Modal (Données CSV & Logo StockClair) */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40"
          onClick={() => setExportModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-modal-title"
        >
          <div
            className="w-full max-w-lg bg-white border border-slate-200 rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2
                  id="export-modal-title"
                  className="text-base font-semibold text-slate-900"
                >
                  Exporter vos données &amp; le logo
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Téléchargez vos tableaux pour Excel (CSV) ou le logo officiel
                  StockClair.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {exportError && (
                <div
                  role="alert"
                  className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-800"
                >
                  {exportError}
                </div>
              )}

              {exportFeedback && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{exportFeedback}</span>
                </div>
              )}

              {/* Section 1 : Exports CSV / Excel */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-teal-700 shrink-0" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Données Excel / CSV
                    </h3>
                  </div>
                  {hasAnyData && (
                    <button
                      type="button"
                      onClick={handleExportAllCsv}
                      className="text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline whitespace-nowrap shrink-0"
                    >
                      Tout exporter
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={inventoryState.products.length === 0}
                    onClick={() => handleExportCsv('products', 'Produits')}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs font-medium bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    <span>Catalogue produits</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {inventoryState.products.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={inventoryState.deliveries.length === 0}
                    onClick={() => handleExportCsv('deliveries', 'Livraisons')}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs font-medium bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    <span>Livraisons</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {inventoryState.deliveries.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={inventoryState.sales.length === 0}
                    onClick={() => handleExportCsv('sales', 'Ventes')}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs font-medium bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    <span>Ventes</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {inventoryState.sales.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={inventoryState.suppliers.length === 0}
                    onClick={() =>
                      handleExportCsv('suppliers', 'Fournisseurs')
                    }
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs font-medium bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    <span>Fournisseurs</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {inventoryState.suppliers.length}
                    </span>
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-teal-700 shrink-0" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Logo StockClair
                    </h3>
                  </div>
                  <BrandLogo size="sm" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleDownloadLogoPng('icon')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>Icône PNG</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadLogoPng('full')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    <span>Complet PNG</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadLogoSvg}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    <span>Vectoriel SVG</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
