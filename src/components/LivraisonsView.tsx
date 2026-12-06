import {
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Info,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  formatCurrency,
  formatDate,
  formatQuantity,
  getCurrencyOption,
  getTodayDateString,
} from '../data/sampleData';
import {
  CurrencyCode,
  Delivery,
  Product,
  ScreenId,
  Supplier,
} from '../types/inventory';

interface LivraisonsViewProps {
  products: Product[];
  suppliers: Supplier[];
  deliveries: Delivery[];
  currency: CurrencyCode;
  preselectedProductId?: string | null;
  onAddDelivery: (input: {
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
  }) => void;
  onSaveSupplier: (
    data: Omit<Supplier, 'id' | 'updatedAt'>,
    existingId?: string,
  ) => void;
  onDeleteSupplier: (id: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

type LivraisonsTab = 'deliveries' | 'suppliers';

interface SupplierFormState {
  nom: string;
  contactNom: string;
  telephone: string;
  email: string;
  adresse: string;
}

const EMPTY_SUPPLIER_FORM: SupplierFormState = {
  nom: '',
  contactNom: '',
  telephone: '',
  email: '',
  adresse: '',
};

export function LivraisonsView({
  products,
  suppliers,
  deliveries,
  currency,
  preselectedProductId,
  onAddDelivery,
  onSaveSupplier,
  onDeleteSupplier,
  onNavigate,
}: LivraisonsViewProps) {
  const currencyCfg = getCurrencyOption(currency);
  const [activeTab, setActiveTab] = useState<LivraisonsTab>('deliveries');

  // Delivery form state
  const [etablissement, setEtablissement] = useState('');
  const [date, setDate] = useState(getTodayDateString);
  const [produitId, setProduitId] = useState<string>('');
  const [quantite, setQuantite] = useState('');
  const [prixUnitaire, setPrixUnitaire] = useState('');
  const [prixDetail, setPrixDetail] = useState('');
  const [showInlineContact, setShowInlineContact] = useState(false);
  const [inlineContactNom, setInlineContactNom] = useState('');
  const [inlineTelephone, setInlineTelephone] = useState('');
  const [inlineEmail, setInlineEmail] = useState('');
  const [inlineAdresse, setInlineAdresse] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Suppliers directory & drawer state
  const [supplierSearch, setSupplierSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supplierForm, setSupplierForm] =
    useState<SupplierFormState>(EMPTY_SUPPLIER_FORM);
  const [supplierFormError, setSupplierFormError] = useState<string | null>(
    null,
  );
  const [confirmDeleteSupplier, setConfirmDeleteSupplier] = useState(false);

  const sortedProducts = useMemo(
    () => [...products].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    [products],
  );

  const sortedSuppliers = useMemo(
    () => [...suppliers].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    [suppliers],
  );

  const supplierById = useMemo(
    () => new Map(suppliers.map((s) => [s.id, s])),
    [suppliers],
  );

  const supplierByLowerName = useMemo(
    () => new Map(suppliers.map((s) => [s.nom.trim().toLowerCase(), s])),
    [suppliers],
  );

  const matchedSupplier = useMemo(() => {
    const key = etablissement.trim().toLowerCase();
    if (!key) return null;
    return supplierByLowerName.get(key) ?? null;
  }, [etablissement, supplierByLowerName]);

  const deliveryCountBySupplier = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of deliveries) {
      const matched =
        (d.supplierId && supplierById.get(d.supplierId)) ||
        supplierByLowerName.get(d.etablissement.trim().toLowerCase());
      if (matched) {
        counts.set(matched.id, (counts.get(matched.id) ?? 0) + 1);
      }
    }
    return counts;
  }, [deliveries, supplierById, supplierByLowerName]);

  const resolveDefaultDetailPrice = (prod: Product): string => {
    if (prod.prixAchatDetail && prod.prixAchatDetail > 0) {
      return String(prod.prixAchatDetail);
    }
    if (
      prod.unitesParConditionnement &&
      prod.unitesParConditionnement > 1
    ) {
      return String(
        Number(
          (prod.prixAchatUnitaire / prod.unitesParConditionnement).toFixed(
            currencyCfg.decimals,
          ),
        ),
      );
    }
    return '';
  };

  // Apply preselection when navigated from an alert
  useEffect(() => {
    if (!preselectedProductId) return;
    const target = products.find((p) => p.id === preselectedProductId);
    if (target) {
      setProduitId(target.id);
      setPrixUnitaire(String(target.prixAchatUnitaire));
      setPrixDetail(resolveDefaultDetailPrice(target));
      setActiveTab('deliveries');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedProductId]);

  // Ensure a valid product is selected when catalog updates
  useEffect(() => {
    if (sortedProducts.length === 0) {
      if (produitId) setProduitId('');
      return;
    }
    const stillExists = sortedProducts.some((p) => p.id === produitId);
    if (!stillExists) {
      setProduitId(sortedProducts[0].id);
      setPrixUnitaire(String(sortedProducts[0].prixAchatUnitaire));
      setPrixDetail(resolveDefaultDetailPrice(sortedProducts[0]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortedProducts, produitId]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === produitId) ?? null,
    [products, produitId],
  );

  const isPackagedSelectedProduct = useMemo(() => {
    if (!selectedProduct) return false;
    const u = selectedProduct.unite.trim().toLowerCase();
    return Boolean(
      (selectedProduct.unitesParConditionnement &&
        selectedProduct.unitesParConditionnement > 1) ||
        selectedProduct.prixAchatDetail ||
        ['carton', 'pack', 'caisse', 'sac', 'lot', 'palette'].includes(u),
    );
  }, [selectedProduct]);

  const handleProductChange = (newId: string) => {
    setProduitId(newId);
    const prod = products.find((p) => p.id === newId);
    if (prod) {
      setPrixUnitaire(String(prod.prixAchatUnitaire));
      setPrixDetail(resolveDefaultDetailPrice(prod));
    }
    setError(null);
  };

  const handleToggleInlineContact = () => {
    const next = !showInlineContact;
    setShowInlineContact(next);
    if (next && matchedSupplier) {
      setInlineContactNom(matchedSupplier.contactNom ?? '');
      setInlineTelephone(matchedSupplier.telephone ?? '');
      setInlineEmail(matchedSupplier.email ?? '');
      setInlineAdresse(matchedSupplier.adresse ?? '');
    }
  };

  const parsedQty = Number(quantite.replace(',', '.'));
  const hasPriceInput = prixUnitaire.trim() !== '';
  const parsedPrice = hasPriceInput ? Number(prixUnitaire.replace(',', '.')) : NaN;
  const hasDetailPriceInput = prixDetail.trim() !== '';
  const parsedDetailPrice = hasDetailPriceInput
    ? Number(prixDetail.replace(',', '.'))
    : NaN;
  const previewTotal =
    Number.isFinite(parsedQty) &&
    parsedQty > 0 &&
    Number.isFinite(parsedPrice) &&
    parsedPrice > 0
      ? parsedQty * parsedPrice
      : 0;

  const filteredDeliveries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...deliveries]
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
      )
      .filter((d) => {
        if (!q) return true;
        const sup =
          (d.supplierId && supplierById.get(d.supplierId)) ||
          supplierByLowerName.get(d.etablissement.trim().toLowerCase());
        const tel = d.fournisseurTelSnapshot || sup?.telephone || '';
        const contact = sup?.contactNom || '';
        return (
          d.etablissement.toLowerCase().includes(q) ||
          d.produitNomSnapshot.toLowerCase().includes(q) ||
          d.date.includes(q) ||
          tel.toLowerCase().includes(q) ||
          contact.toLowerCase().includes(q)
        );
      });
  }, [deliveries, search, supplierById, supplierByLowerName]);

  const filteredSuppliers = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return sortedSuppliers;
    return sortedSuppliers.filter((s) =>
      [s.nom, s.contactNom, s.telephone, s.email, s.adresse]
        .filter(Boolean)
        .some((field) => field!.toLowerCase().includes(q)),
    );
  }, [sortedSuppliers, supplierSearch]);

  const totalDeliveriesAmount = useMemo(
    () => filteredDeliveries.reduce((sum, d) => sum + d.total, 0),
    [filteredDeliveries],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!etablissement.trim()) {
      setError("Veuillez indiquer l'établissement qui livre.");
      return;
    }
    if (!date) {
      setError('Veuillez choisir une date.');
      return;
    }
    if (!selectedProduct) {
      setError('Veuillez sélectionner un produit.');
      return;
    }
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setError('La quantité livrée doit être strictement supérieure à 0.');
      return;
    }
    if (!hasPriceInput || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError(
        `Veuillez préciser le prix unitaire d’achat par ${selectedProduct.unite} (supérieur à 0).`,
      );
      return;
    }

    if (
      hasDetailPriceInput &&
      (!Number.isFinite(parsedDetailPrice) || parsedDetailPrice <= 0)
    ) {
      setError(
        `Le prix d’1 ${selectedProduct.uniteDetail || 'produit'} doit être supérieur à 0.`,
      );
      return;
    }

    const resolvedDetailPrice =
      Number.isFinite(parsedDetailPrice) && parsedDetailPrice > 0
        ? parsedDetailPrice
        : selectedProduct.unitesParConditionnement &&
            selectedProduct.unitesParConditionnement > 1
          ? Number(
              (
                parsedPrice / selectedProduct.unitesParConditionnement
              ).toFixed(currencyCfg.decimals),
            )
          : undefined;

    if (
      isPackagedSelectedProduct &&
      (!resolvedDetailPrice || resolvedDetailPrice <= 0)
    ) {
      setError(
        `Veuillez aussi préciser le prix d’achat d’1 ${selectedProduct.uniteDetail || 'produit'} (pas du ${selectedProduct.unite} seulement).`,
      );
      return;
    }

    onAddDelivery({
      etablissement: etablissement.trim(),
      date,
      produitId: selectedProduct.id,
      quantite: parsedQty,
      prixUnitaire: parsedPrice,
      prixDetail: resolvedDetailPrice,
      contactNom: showInlineContact ? inlineContactNom : undefined,
      telephone: showInlineContact ? inlineTelephone : undefined,
      email: showInlineContact ? inlineEmail : undefined,
      adresse: showInlineContact ? inlineAdresse : undefined,
    });

    const savedContact =
      showInlineContact &&
      (inlineContactNom.trim() ||
        inlineTelephone.trim() ||
        inlineEmail.trim() ||
        inlineAdresse.trim());

    setSuccessMsg(
      `Livraison enregistrée : +${formatQuantity(parsedQty)} ${selectedProduct.unite} de ${selectedProduct.nom} à ${formatCurrency(parsedPrice, currency)} / ${selectedProduct.unite}${resolvedDetailPrice ? ` (1 ${selectedProduct.uniteDetail || 'produit'} : ${formatCurrency(resolvedDetailPrice, currency)})` : ''}${savedContact ? ' · contact fournisseur mis à jour' : ''}.`,
    );
    setEtablissement('');
    setQuantite('');
    setShowInlineContact(false);
    setInlineContactNom('');
    setInlineTelephone('');
    setInlineEmail('');
    setInlineAdresse('');
  };

  // Supplier drawer helpers
  const openCreateSupplierDrawer = (prefillName = '') => {
    setEditingSupplier(null);
    setSupplierForm({
      ...EMPTY_SUPPLIER_FORM,
      nom: prefillName,
    });
    setSupplierFormError(null);
    setConfirmDeleteSupplier(false);
    setDrawerOpen(true);
  };

  const openEditSupplierDrawer = (supplier: Supplier) => {
    setEditingSupplier(supplier);
    setSupplierForm({
      nom: supplier.nom,
      contactNom: supplier.contactNom ?? '',
      telephone: supplier.telephone ?? '',
      email: supplier.email ?? '',
      adresse: supplier.adresse ?? '',
    });
    setSupplierFormError(null);
    setConfirmDeleteSupplier(false);
    setDrawerOpen(true);
  };

  const closeSupplierDrawer = () => {
    setDrawerOpen(false);
    setEditingSupplier(null);
    setSupplierFormError(null);
    setConfirmDeleteSupplier(false);
  };

  const handleSaveSupplierSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSupplierFormError(null);

    const nom = supplierForm.nom.trim();
    if (!nom) {
      setSupplierFormError("Le nom de l'établissement fournisseur est obligatoire.");
      return;
    }

    onSaveSupplier(
      {
        nom,
        contactNom: supplierForm.contactNom.trim() || undefined,
        telephone: supplierForm.telephone.trim() || undefined,
        email: supplierForm.email.trim() || undefined,
        adresse: supplierForm.adresse.trim() || undefined,
      },
      editingSupplier?.id,
    );
    closeSupplierDrawer();
  };

  const handleStartDeliveryForSupplier = (supplierName: string) => {
    setEtablissement(supplierName);
    setShowInlineContact(false);
    setError(null);
    setSuccessMsg(null);
    setActiveTab('deliveries');
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation between Livraisons and Contacts fournisseurs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
          role="tablist"
          aria-label="Sous-sections des livraisons"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'deliveries'}
            onClick={() => setActiveTab('deliveries')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'deliveries'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Livraisons ({deliveries.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'suppliers'}
            onClick={() => setActiveTab('suppliers')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'suppliers'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Contacts fournisseurs ({suppliers.length})</span>
          </button>
        </div>

        {activeTab === 'suppliers' && (
          <button
            type="button"
            onClick={() => openCreateSupplierDrawer()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau fournisseur</span>
          </button>
        )}
      </div>

      {activeTab === 'deliveries' ? (
        products.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto">
            <Truck className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <h2 className="text-base font-semibold text-slate-900 mb-1.5">
              Créez d’abord au moins un produit
            </h2>
            <p className="text-sm text-slate-500 mb-5">
              Une livraison augmente automatiquement le stock d’un produit
              existant dans votre catalogue.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('produits')}
              className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
            >
              Aller aux produits
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Formulaire Nouvelle Livraison */}
            <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Enregistrer une livraison
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Le stock du produit sélectionné augmente automatiquement.
                </p>
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-800">
                  {error}
                </div>
              )}

              {successMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="liv-etab"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Établissement qui livre
                  </label>
                  <input
                    id="liv-etab"
                    type="text"
                    list="liv-suppliers-list"
                    required
                    value={etablissement}
                    onChange={(e) => setEtablissement(e.target.value)}
                    placeholder="Ex. : Grossiste Central"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <datalist id="liv-suppliers-list">
                    {sortedSuppliers.map((sup) => (
                      <option key={sup.id} value={sup.nom} />
                    ))}
                  </datalist>

                  {matchedSupplier && (
                    <div className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800">
                          Contact enregistré
                        </span>
                        <button
                          type="button"
                          onClick={() => openEditSupplierDrawer(matchedSupplier)}
                          className="text-teal-700 hover:text-teal-900 font-medium hover:underline whitespace-nowrap"
                        >
                          Fiche contact
                        </button>
                      </div>
                      <div className="text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {matchedSupplier.contactNom && (
                          <span>{matchedSupplier.contactNom}</span>
                        )}
                        {matchedSupplier.contactNom &&
                          matchedSupplier.telephone && (
                            <span className="text-slate-300">·</span>
                          )}
                        {matchedSupplier.telephone && (
                          <a
                            href={`tel:${matchedSupplier.telephone}`}
                            className="font-mono tabular-nums text-teal-800 hover:underline"
                          >
                            {matchedSupplier.telephone}
                          </a>
                        )}
                        {!matchedSupplier.contactNom &&
                          !matchedSupplier.telephone &&
                          (matchedSupplier.email ||
                            matchedSupplier.adresse ||
                            'Aucun numéro renseigné')}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleToggleInlineContact}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900"
                  >
                    {showInlineContact ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {matchedSupplier
                        ? 'Mettre à jour les contacts de ce fournisseur'
                        : 'Enregistrer les contacts de ce fournisseur'}
                    </span>
                  </button>

                  {showInlineContact && (
                    <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label
                            htmlFor="liv-sup-tel"
                            className="block text-[11px] font-medium text-slate-600 mb-1"
                          >
                            Téléphone
                          </label>
                          <input
                            id="liv-sup-tel"
                            type="tel"
                            value={inlineTelephone}
                            onChange={(e) => setInlineTelephone(e.target.value)}
                            placeholder="+237 6..."
                            className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="liv-sup-contact"
                            className="block text-[11px] font-medium text-slate-600 mb-1"
                          >
                            Interlocuteur
                          </label>
                          <input
                            id="liv-sup-contact"
                            type="text"
                            value={inlineContactNom}
                            onChange={(e) => setInlineContactNom(e.target.value)}
                            placeholder="Nom du contact"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label
                            htmlFor="liv-sup-email"
                            className="block text-[11px] font-medium text-slate-600 mb-1"
                          >
                            Email (facultatif)
                          </label>
                          <input
                            id="liv-sup-email"
                            type="email"
                            value={inlineEmail}
                            onChange={(e) => setInlineEmail(e.target.value)}
                            placeholder="contact@..."
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="liv-sup-adresse"
                            className="block text-[11px] font-medium text-slate-600 mb-1"
                          >
                            Adresse / Ville
                          </label>
                          <input
                            id="liv-sup-adresse"
                            type="text"
                            value={inlineAdresse}
                            onChange={(e) => setInlineAdresse(e.target.value)}
                            placeholder="Quartier, ville..."
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="liv-date"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Date de livraison
                  </label>
                  <input
                    id="liv-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="liv-produit"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Produit
                  </label>
                  <select
                    id="liv-produit"
                    value={produitId}
                    onChange={(e) => handleProductChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {sortedProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nom} ({formatQuantity(p.stock)} {p.unite})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="liv-qty"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Quantité{selectedProduct ? ` (${selectedProduct.unite})` : ''}
                    </label>
                    <input
                      id="liv-qty"
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={quantite}
                      onChange={(e) => {
                        setQuantite(e.target.value);
                        setError(null);
                      }}
                      placeholder="0"
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="liv-prix"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Prix / {selectedProduct ? selectedProduct.unite : 'unité'}{' '}
                      ({currencyCfg.symbol})
                    </label>
                    <input
                      id="liv-prix"
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={prixUnitaire}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPrixUnitaire(val);
                        if (
                          selectedProduct?.unitesParConditionnement &&
                          selectedProduct.unitesParConditionnement > 1
                        ) {
                          const pNum = Number(val.replace(',', '.'));
                          if (Number.isFinite(pNum) && pNum > 0) {
                            setPrixDetail(
                              String(
                                Number(
                                  (
                                    pNum /
                                    selectedProduct.unitesParConditionnement
                                  ).toFixed(currencyCfg.decimals),
                                ),
                              ),
                            );
                          }
                        }
                        setError(null);
                      }}
                      placeholder="Ex. : 15000"
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>

                {selectedProduct && isPackagedSelectedProduct && (
                  <div>
                    <label
                      htmlFor="liv-prix-detail"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Prix d’achat d’1 {selectedProduct.uniteDetail || 'produit'}{' '}
                      ({currencyCfg.symbol})
                      {selectedProduct.unitesParConditionnement &&
                      selectedProduct.unitesParConditionnement > 1
                        ? ` · ${formatQuantity(selectedProduct.unitesParConditionnement)} par ${selectedProduct.unite}`
                        : ''}
                    </label>
                    <input
                      id="liv-prix-detail"
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={prixDetail}
                      onChange={(e) => {
                        setPrixDetail(e.target.value);
                        setError(null);
                      }}
                      placeholder="Ex. : 1250"
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                )}

                {/* Live Summary */}
                {selectedProduct && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Prix par {selectedProduct.unite}</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {Number.isFinite(parsedPrice) && parsedPrice > 0
                          ? `${formatCurrency(parsedPrice, currency)} / ${selectedProduct.unite}`
                          : 'À préciser'}
                      </span>
                    </div>
                    {(isPackagedSelectedProduct ||
                      (Number.isFinite(parsedDetailPrice) &&
                        parsedDetailPrice > 0)) && (
                      <div className="flex items-center justify-between text-slate-600">
                        <span>
                          Prix d’1 {selectedProduct.uniteDetail || 'produit'}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {Number.isFinite(parsedDetailPrice) &&
                          parsedDetailPrice > 0
                            ? formatCurrency(parsedDetailPrice, currency)
                            : 'À préciser'}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Montant estimé</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatCurrency(previewTotal, currency)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Stock après livraison</span>
                      <span className="font-mono tabular-nums font-semibold text-teal-800">
                        {formatQuantity(selectedProduct.stock)} →{' '}
                        {formatQuantity(
                          selectedProduct.stock +
                            (Number.isFinite(parsedQty) && parsedQty > 0
                              ? parsedQty
                              : 0),
                        )}{' '}
                        {selectedProduct.unite}
                      </span>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  Enregistrer la livraison
                </button>
              </form>

              <div className="pt-2 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500 leading-relaxed">
                <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>
                  Les livraisons enregistrées ne peuvent pas être modifiées.
                  Pour corriger une erreur, ajustez le stock dans la fiche du
                  produit.
                </span>
              </div>
            </section>

            {/* Historique des livraisons */}
            <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Historique des livraisons
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                    {filteredDeliveries.length} opération
                    {filteredDeliveries.length > 1 ? 's' : ''} · Total{' '}
                    {formatCurrency(totalDeliveriesAmount, currency)}
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filtrer fournisseur, tél., produit..."
                    className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              {filteredDeliveries.length === 0 ? (
                <div className="px-5 py-12 text-center text-sm text-slate-500">
                  {deliveries.length === 0
                    ? 'Aucune livraison enregistrée pour le moment.'
                    : 'Aucune livraison ne correspond à votre recherche.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                        <th className="py-3 px-5">Date</th>
                        <th className="py-3 px-4">Fournisseur</th>
                        <th className="py-3 px-4">Produit</th>
                        <th className="py-3 px-4 text-right">Quantité</th>
                        <th className="py-3 px-4 text-right">Prix unitaire</th>
                        <th className="py-3 px-5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredDeliveries.map((liv) => {
                        const sup =
                          (liv.supplierId &&
                            supplierById.get(liv.supplierId)) ||
                          supplierByLowerName.get(
                            liv.etablissement.trim().toLowerCase(),
                          );
                        const phone =
                          sup?.telephone || liv.fournisseurTelSnapshot;

                        return (
                          <tr key={liv.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-5 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                              {formatDate(liv.date)}
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="font-medium text-slate-900">
                                {liv.etablissement}
                              </div>
                              {(phone || sup?.contactNom) && (
                                <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-1.5">
                                  {sup?.contactNom && (
                                    <span>{sup.contactNom}</span>
                                  )}
                                  {sup?.contactNom && phone && (
                                    <span className="text-slate-300">·</span>
                                  )}
                                  {phone && (
                                    <a
                                      href={`tel:${phone}`}
                                      className="font-mono tabular-nums text-teal-700 hover:underline"
                                    >
                                      {phone}
                                    </a>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-slate-700">
                              {liv.produitNomSnapshot}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-emerald-700 whitespace-nowrap">
                              +{formatQuantity(liv.quantite)}{' '}
                              {liv.uniteSnapshot}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                              <div>
                                {formatCurrency(liv.prixUnitaire, currency)} /{' '}
                                {liv.uniteSnapshot}
                              </div>
                              {liv.prixDetailSnapshot &&
                                liv.prixDetailSnapshot > 0 && (
                                  <div className="text-[11px] text-slate-500">
                                    1 {liv.uniteDetailSnapshot || 'produit'} :{' '}
                                    {formatCurrency(
                                      liv.prixDetailSnapshot,
                                      currency,
                                    )}
                                  </div>
                                )}
                            </td>
                            <td className="py-2.5 px-5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                              {formatCurrency(liv.total, currency)}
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
        )
      ) : (
        /* Répertoire des contacts fournisseurs */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={supplierSearch}
                onChange={(e) => setSupplierSearch(e.target.value)}
                placeholder="Rechercher établissement, interlocuteur, téléphone, ville..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <p className="text-xs text-slate-500">
              Retrouvez et appelez rapidement vos fournisseurs depuis chaque
              réception.
            </p>
          </div>

          {suppliers.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
                <Building2 className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-slate-900 mb-1.5">
                Aucun fournisseur enregistré
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
                Enregistrez les coordonnées (téléphone, interlocuteur, email,
                adresse) de chacun de vos fournisseurs pour faciliter vos
                commandes et livraisons.
              </p>
              <button
                type="button"
                onClick={() => openCreateSupplierDrawer()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter un fournisseur</span>
              </button>
            </div>
          ) : filteredSuppliers.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              Aucun fournisseur ne correspond à votre recherche.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                      <th className="py-3 px-5">Établissement</th>
                      <th className="py-3 px-4">Interlocuteur</th>
                      <th className="py-3 px-4">Téléphone</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">Adresse</th>
                      <th className="py-3 px-4 text-right">Livraisons</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredSuppliers.map((sup) => {
                      const count = deliveryCountBySupplier.get(sup.id) ?? 0;
                      return (
                        <tr
                          key={sup.id}
                          onClick={() => openEditSupplierDrawer(sup)}
                          className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-5 font-semibold text-slate-900">
                            {sup.nom}
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {sup.contactNom || (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td
                            className="py-3 px-4 whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {sup.telephone ? (
                              <a
                                href={`tel:${sup.telephone}`}
                                className="inline-flex items-center gap-1.5 font-mono tabular-nums text-xs font-medium text-teal-800 hover:underline"
                              >
                                <Phone className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                                <span>{sup.telephone}</span>
                              </a>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td
                            className="py-3 px-4 text-xs"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {sup.email ? (
                              <a
                                href={`mailto:${sup.email}`}
                                className="text-slate-700 hover:text-teal-800 hover:underline"
                              >
                                {sup.email}
                              </a>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            {sup.adresse || (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                            {count}
                          </td>
                          <td
                            className="py-3 px-5 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  handleStartDeliveryForSupplier(sup.nom)
                                }
                                className="text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline"
                              >
                                Livrer
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditSupplierDrawer(sup)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Modifier</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Slide-over Fiche Fournisseur */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-slate-900/35"
          onClick={closeSupplierDrawer}
          role="dialog"
          aria-modal="true"
          aria-labelledby="supplier-drawer-title"
        >
          <div
            className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2
                  id="supplier-drawer-title"
                  className="text-base font-semibold text-slate-900"
                >
                  {editingSupplier
                    ? 'Fiche fournisseur'
                    : 'Nouveau fournisseur'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Coordonnées utilisées lors de l’enregistrement des livraisons.
                </p>
              </div>
              <button
                type="button"
                onClick={closeSupplierDrawer}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveSupplierSubmit}
              className="flex-1 p-6 space-y-5"
            >
              {supplierFormError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-800">
                  {supplierFormError}
                </div>
              )}

              <div>
                <label
                  htmlFor="sup-nom"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Nom de l’établissement
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="sup-nom"
                    type="text"
                    required
                    value={supplierForm.nom}
                    onChange={(e) =>
                      setSupplierForm((prev) => ({
                        ...prev,
                        nom: e.target.value,
                      }))
                    }
                    placeholder="Ex. : Grossiste Central"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sup-contact"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Nom du contact / interlocuteur
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="sup-contact"
                    type="text"
                    value={supplierForm.contactNom}
                    onChange={(e) =>
                      setSupplierForm((prev) => ({
                        ...prev,
                        contactNom: e.target.value,
                      }))
                    }
                    placeholder="Ex. : M. Jean-Paul Ndong"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sup-tel"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Téléphone
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="sup-tel"
                    type="tel"
                    value={supplierForm.telephone}
                    onChange={(e) =>
                      setSupplierForm((prev) => ({
                        ...prev,
                        telephone: e.target.value,
                      }))
                    }
                    placeholder="Ex. : +237 6 77 45 12 89"
                    className="w-full pl-9 pr-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sup-email"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Adresse email (facultatif)
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="sup-email"
                    type="email"
                    value={supplierForm.email}
                    onChange={(e) =>
                      setSupplierForm((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    placeholder="Ex. : commandes@fournisseur.com"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sup-adresse"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Adresse / Ville (facultatif)
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="sup-adresse"
                    type="text"
                    value={supplierForm.adresse}
                    onChange={(e) =>
                      setSupplierForm((prev) => ({
                        ...prev,
                        adresse: e.target.value,
                      }))
                    }
                    placeholder="Ex. : Quartier Akwa, Douala"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="pt-4 flex items-center gap-3">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  {editingSupplier
                    ? 'Enregistrer le contact'
                    : 'Ajouter le fournisseur'}
                </button>
                <button
                  type="button"
                  onClick={closeSupplierDrawer}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  Annuler
                </button>
              </div>

              {editingSupplier && (
                <div className="pt-5 border-t border-slate-200">
                  {!confirmDeleteSupplier ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSupplier(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-900"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer ce contact fournisseur</span>
                    </button>
                  ) : (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg space-y-2">
                      <p className="text-xs text-red-800">
                        Confirmer la suppression de « {editingSupplier.nom} » ?
                        L’historique des livraisons passées reste conservé.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteSupplier(editingSupplier.id);
                            closeSupplierDrawer();
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md"
                        >
                          Supprimer
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSupplier(false)}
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
