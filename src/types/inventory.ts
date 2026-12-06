export type ScreenId = 'accueil' | 'produits' | 'livraisons' | 'ventes';

export type CurrencyCode =
  | 'XAF'
  | 'CDF'
  | 'AOA'
  | 'BIF'
  | 'RWF'
  | 'STN'
  | 'EUR'
  | 'USD';

export interface CurrencyOption {
  code: CurrencyCode;
  symbol: string;
  label: string;
  region: string;
  decimals: number;
  exampleMultiplier: number;
}

export interface Product {
  id: string;
  nom: string;
  categorie: string;
  unite: string;
  prixAchatUnitaire: number;
  prixVenteUnitaire: number;
  unitesParConditionnement?: number;
  uniteDetail?: string;
  prixAchatDetail?: number;
  prixVenteDetail?: number;
  stock: number;
  seuilAlerte: number;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  nom: string;
  contactNom?: string;
  telephone?: string;
  email?: string;
  adresse?: string;
  updatedAt: string;
}

export interface Delivery {
  id: string;
  etablissement: string;
  supplierId?: string;
  fournisseurTelSnapshot?: string;
  date: string; // YYYY-MM-DD
  produitId: string;
  produitNomSnapshot: string;
  uniteSnapshot: string;
  uniteDetailSnapshot?: string;
  prixDetailSnapshot?: number;
  quantite: number;
  prixUnitaire: number;
  total: number;
  createdAt: string;
}

export interface Sale {
  id: string;
  date: string; // YYYY-MM-DD
  produitId: string;
  produitNomSnapshot: string;
  categorieSnapshot: string;
  uniteSnapshot: string;
  quantite: number;
  prixUnitaire: number;
  prixAchatSnapshot: number;
  total: number;
  client?: string;
  createdAt: string;
}

export interface InventoryState {
  currency: CurrencyCode;
  products: Product[];
  suppliers: Supplier[];
  deliveries: Delivery[];
  sales: Sale[];
}
