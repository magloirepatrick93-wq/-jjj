import {
  CurrencyCode,
  CurrencyOption,
  Delivery,
  InventoryState,
  Product,
  Sale,
  Supplier,
} from '../types/inventory';

export const CURRENCIES: CurrencyOption[] = [
  {
    code: 'XAF',
    symbol: 'FCFA',
    label: 'Franc CFA (CEMAC)',
    region: 'Cameroun, Congo, Gabon, Guinée éq., RCA, Tchad',
    decimals: 0,
    exampleMultiplier: 650,
  },
  {
    code: 'CDF',
    symbol: 'FC',
    label: 'Franc congolais',
    region: 'RD Congo',
    decimals: 0,
    exampleMultiplier: 2800,
  },
  {
    code: 'AOA',
    symbol: 'Kz',
    label: 'Kwanza angolais',
    region: 'Angola',
    decimals: 2,
    exampleMultiplier: 950,
  },
  {
    code: 'BIF',
    symbol: 'FBu',
    label: 'Franc burundais',
    region: 'Burundi',
    decimals: 0,
    exampleMultiplier: 3000,
  },
  {
    code: 'RWF',
    symbol: 'FRw',
    label: 'Franc rwandais',
    region: 'Rwanda',
    decimals: 0,
    exampleMultiplier: 1400,
  },
  {
    code: 'STN',
    symbol: 'Db',
    label: 'Dobra santoméen',
    region: 'Sao Tomé-et-Principe',
    decimals: 2,
    exampleMultiplier: 24.5,
  },
  {
    code: 'EUR',
    symbol: '€',
    label: 'Euro',
    region: 'International',
    decimals: 2,
    exampleMultiplier: 1,
  },
  {
    code: 'USD',
    symbol: '$',
    label: 'Dollar américain',
    region: 'International',
    decimals: 2,
    exampleMultiplier: 1.08,
  },
];

export function getCurrencyOption(code: CurrencyCode): CurrencyOption {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function formatCurrency(
  value: number,
  currencyCode: CurrencyCode = 'XAF',
): string {
  const cfg = getCurrencyOption(currencyCode);
  const hasFraction = Math.abs(value - Math.round(value)) > 0.001;
  const minDec = cfg.decimals === 0 ? 0 : 2;
  const maxDec = cfg.decimals === 0 ? (hasFraction ? 2 : 0) : 2;

  const formatted = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(value);

  return `${formatted} ${cfg.symbol}`;
}

export function formatQuantity(value: number): string {
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 1,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getRelativeDateString(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const COMMON_UNITS = [
  'pièce',
  'kg',
  'L',
  'carton',
  'sac',
  'boîte',
  'bouteille',
  'pack',
];

export const COMMON_CATEGORIES = [
  'Boissons',
  'Café & Thé',
  'Épicerie',
  'Boulangerie & Pâtisserie',
  'Produits frais',
  'Hygiène & Entretien',
  'Autres',
];

function scalePrice(baseEur: number, cfg: CurrencyOption): number {
  const raw = baseEur * cfg.exampleMultiplier;
  if (cfg.decimals === 0) {
    if (raw >= 5000) return Math.round(raw / 100) * 100;
    if (raw >= 1000) return Math.round(raw / 50) * 50;
    return Math.round(raw / 10) * 10 || Math.round(raw);
  }
  return Number(raw.toFixed(2));
}

export function createSampleInventoryState(
  currency: CurrencyCode = 'XAF',
): InventoryState {
  const nowIso = new Date().toISOString();
  const cfg = getCurrencyOption(currency);

  const p = (eur: number) => scalePrice(eur, cfg);

  const products: Product[] = [
    {
      id: 'prod-cafe',
      nom: 'Café Arabica Grains',
      categorie: 'Café & Thé',
      unite: 'kg',
      prixAchatUnitaire: p(14.5),
      prixVenteUnitaire: p(24.0),
      stock: 28,
      seuilAlerte: 10,
      updatedAt: nowIso,
    },
    {
      id: 'prod-huile',
      nom: 'Huile Végétale Raffinée',
      categorie: 'Épicerie',
      unite: 'L',
      prixAchatUnitaire: p(2.4),
      prixVenteUnitaire: p(3.8),
      stock: 6,
      seuilAlerte: 10,
      updatedAt: nowIso,
    },
    {
      id: 'prod-farine',
      nom: 'Farine de Blé T55 (25 kg)',
      categorie: 'Boulangerie & Pâtisserie',
      unite: 'sac',
      prixAchatUnitaire: p(16.0),
      prixVenteUnitaire: p(23.5),
      unitesParConditionnement: 25,
      uniteDetail: 'kg',
      prixAchatDetail: p(0.64),
      prixVenteDetail: p(1.0),
      stock: 14,
      seuilAlerte: 5,
      updatedAt: nowIso,
    },
    {
      id: 'prod-eau',
      nom: 'Eau Minérale 1,5L (x6)',
      categorie: 'Boissons',
      unite: 'pack',
      prixAchatUnitaire: p(2.1),
      prixVenteUnitaire: p(4.2),
      unitesParConditionnement: 6,
      uniteDetail: 'bouteille',
      prixAchatDetail: p(0.35),
      prixVenteDetail: p(0.8),
      stock: 42,
      seuilAlerte: 15,
      updatedAt: nowIso,
    },
    {
      id: 'prod-sucre',
      nom: 'Sucre de Canne Roux',
      categorie: 'Épicerie',
      unite: 'kg',
      prixAchatUnitaire: p(1.6),
      prixVenteUnitaire: p(2.8),
      stock: 3,
      seuilAlerte: 8,
      updatedAt: nowIso,
    },
    {
      id: 'prod-the',
      nom: 'Thé Vert à la Menthe',
      categorie: 'Café & Thé',
      unite: 'boîte',
      prixAchatUnitaire: p(3.8),
      prixVenteUnitaire: p(7.5),
      unitesParConditionnement: 20,
      uniteDetail: 'sachet',
      prixAchatDetail: p(0.19),
      prixVenteDetail: p(0.4),
      stock: 2,
      seuilAlerte: 6,
      updatedAt: nowIso,
    },
    {
      id: 'prod-chocolat',
      nom: 'Cacao en Poudre Supérieur (12 boîtes)',
      categorie: 'Boulangerie & Pâtisserie',
      unite: 'carton',
      prixAchatUnitaire: p(22.0),
      prixVenteUnitaire: p(36.0),
      unitesParConditionnement: 12,
      uniteDetail: 'boîte',
      prixAchatDetail: p(1.85),
      prixVenteDetail: p(3.2),
      stock: 9,
      seuilAlerte: 4,
      updatedAt: nowIso,
    },
  ];

  const byId = new Map(products.map((item) => [item.id, item]));

  const suppliers: Supplier[] = [
    {
      id: 'fourn-plateaux',
      nom: 'Torréfaction des Plateaux',
      contactNom: 'M. Jean-Paul Ndong',
      telephone: '+237 6 77 45 12 89',
      email: 'commandes@plateaux-cafe.cm',
      adresse: 'Quartier Akwa, Douala',
      updatedAt: nowIso,
    },
    {
      id: 'fourn-moulins',
      nom: 'Grands Moulins Centraux',
      contactNom: 'Mme Clarisse Mavoungou',
      telephone: '+242 06 618 34 20',
      email: 'commercial@moulins-centraux.cg',
      adresse: 'Zone industrielle Mpila, Brazzaville',
      updatedAt: nowIso,
    },
    {
      id: 'fourn-boissons',
      nom: 'DistriBoissons Équateur',
      contactNom: 'M. Franck Ondo',
      telephone: '+241 07 42 88 15',
      email: 'livraisons@distriboissons.ga',
      adresse: 'Oloumi, Libreville',
      updatedAt: nowIso,
    },
    {
      id: 'fourn-cacao',
      nom: 'Comptoir Cacao & Co',
      contactNom: 'Mme Nadia Kabongo',
      telephone: '+243 81 554 90 12',
      email: 'ventes@comptoircacao.cd',
      adresse: 'Gombe, Kinshasa',
      updatedAt: nowIso,
    },
  ];

  const deliveries: Delivery[] = [
    {
      id: 'liv-1',
      etablissement: 'Torréfaction des Plateaux',
      supplierId: 'fourn-plateaux',
      fournisseurTelSnapshot: '+237 6 77 45 12 89',
      date: getRelativeDateString(4),
      produitId: 'prod-cafe',
      produitNomSnapshot: 'Café Arabica Grains',
      uniteSnapshot: 'kg',
      quantite: 25,
      prixUnitaire: byId.get('prod-cafe')!.prixAchatUnitaire,
      total: Number((25 * byId.get('prod-cafe')!.prixAchatUnitaire).toFixed(2)),
      createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    },
    {
      id: 'liv-2',
      etablissement: 'Grands Moulins Centraux',
      supplierId: 'fourn-moulins',
      fournisseurTelSnapshot: '+242 06 618 34 20',
      date: getRelativeDateString(3),
      produitId: 'prod-farine',
      produitNomSnapshot: 'Farine de Blé T55 (25 kg)',
      uniteSnapshot: 'sac',
      uniteDetailSnapshot: 'kg',
      prixDetailSnapshot: byId.get('prod-farine')!.prixAchatDetail,
      quantite: 12,
      prixUnitaire: byId.get('prod-farine')!.prixAchatUnitaire,
      total: Number((12 * byId.get('prod-farine')!.prixAchatUnitaire).toFixed(2)),
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
    {
      id: 'liv-3',
      etablissement: 'DistriBoissons Équateur',
      supplierId: 'fourn-boissons',
      fournisseurTelSnapshot: '+241 07 42 88 15',
      date: getRelativeDateString(2),
      produitId: 'prod-eau',
      produitNomSnapshot: 'Eau Minérale 1,5L (x6)',
      uniteSnapshot: 'pack',
      uniteDetailSnapshot: 'bouteille',
      prixDetailSnapshot: byId.get('prod-eau')!.prixAchatDetail,
      quantite: 40,
      prixUnitaire: byId.get('prod-eau')!.prixAchatUnitaire,
      total: Number((40 * byId.get('prod-eau')!.prixAchatUnitaire).toFixed(2)),
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: 'liv-4',
      etablissement: 'Comptoir Cacao & Co',
      supplierId: 'fourn-cacao',
      fournisseurTelSnapshot: '+243 81 554 90 12',
      date: getRelativeDateString(1),
      produitId: 'prod-chocolat',
      produitNomSnapshot: 'Cacao en Poudre Supérieur (12 boîtes)',
      uniteSnapshot: 'carton',
      uniteDetailSnapshot: 'boîte',
      prixDetailSnapshot: byId.get('prod-chocolat')!.prixAchatDetail,
      quantite: 8,
      prixUnitaire: byId.get('prod-chocolat')!.prixAchatUnitaire,
      total: Number((8 * byId.get('prod-chocolat')!.prixAchatUnitaire).toFixed(2)),
      createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
    },
  ];

  const sales: Sale[] = [
    {
      id: 'vte-1',
      date: getRelativeDateString(3),
      produitId: 'prod-cafe',
      produitNomSnapshot: 'Café Arabica Grains',
      categorieSnapshot: 'Café & Thé',
      uniteSnapshot: 'kg',
      quantite: 8,
      prixUnitaire: byId.get('prod-cafe')!.prixVenteUnitaire,
      prixAchatSnapshot: byId.get('prod-cafe')!.prixAchatUnitaire,
      total: Number((8 * byId.get('prod-cafe')!.prixVenteUnitaire).toFixed(2)),
      client: 'Café du Marché',
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
    {
      id: 'vte-2',
      date: getRelativeDateString(2),
      produitId: 'prod-huile',
      produitNomSnapshot: 'Huile Végétale Raffinée',
      categorieSnapshot: 'Épicerie',
      uniteSnapshot: 'L',
      quantite: 6,
      prixUnitaire: byId.get('prod-huile')!.prixVenteUnitaire,
      prixAchatSnapshot: byId.get('prod-huile')!.prixAchatUnitaire,
      total: Number((6 * byId.get('prod-huile')!.prixVenteUnitaire).toFixed(2)),
      client: 'Restaurant L’Escale',
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: 'vte-3',
      date: getRelativeDateString(1),
      produitId: 'prod-eau',
      produitNomSnapshot: 'Eau Minérale 1,5L (x6)',
      categorieSnapshot: 'Boissons',
      uniteSnapshot: 'pack',
      quantite: 14,
      prixUnitaire: byId.get('prod-eau')!.prixVenteUnitaire,
      prixAchatSnapshot: byId.get('prod-eau')!.prixAchatUnitaire,
      total: Number((14 * byId.get('prod-eau')!.prixVenteUnitaire).toFixed(2)),
      client: '',
      createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
    },
    {
      id: 'vte-4',
      date: getRelativeDateString(1),
      produitId: 'prod-the',
      produitNomSnapshot: 'Thé Vert à la Menthe',
      categorieSnapshot: 'Café & Thé',
      uniteSnapshot: 'boîte',
      quantite: 5,
      prixUnitaire: byId.get('prod-the')!.prixVenteUnitaire,
      prixAchatSnapshot: byId.get('prod-the')!.prixAchatUnitaire,
      total: Number((5 * byId.get('prod-the')!.prixVenteUnitaire).toFixed(2)),
      client: 'Salon Oasis',
      createdAt: new Date(Date.now() - 1 * 86400000 + 3600000).toISOString(),
    },
    {
      id: 'vte-5',
      date: getRelativeDateString(0),
      produitId: 'prod-chocolat',
      produitNomSnapshot: 'Cacao en Poudre Supérieur (12 boîtes)',
      categorieSnapshot: 'Boulangerie & Pâtisserie',
      uniteSnapshot: 'carton',
      quantite: 3,
      prixUnitaire: byId.get('prod-chocolat')!.prixVenteUnitaire,
      prixAchatSnapshot: byId.get('prod-chocolat')!.prixAchatUnitaire,
      total: Number((3 * byId.get('prod-chocolat')!.prixVenteUnitaire).toFixed(2)),
      client: 'Boulangerie Centrale',
      createdAt: new Date().toISOString(),
    },
  ];

  return { currency, products, suppliers, deliveries, sales };
}
