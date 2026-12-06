import { getCurrencyOption, getTodayDateString } from '../data/sampleData';
import { InventoryState } from '../types/inventory';

export const STOCKCLAIR_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="512" height="512" fill="none">
  <defs>
    <linearGradient id="sc-bg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0F766E" />
      <stop offset="100%" stop-color="#115E59" />
    </linearGradient>
    <linearGradient id="sc-top" x1="18" y1="14" x2="46" y2="30" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="100%" stop-color="#CCFBF1" />
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#sc-bg)" />
  <path
    d="M32 13L49 22.5V41.5L32 51L15 41.5V22.5L32 13Z"
    fill="#134E4A"
    fill-opacity="0.38"
    stroke="#99F6E4"
    stroke-width="1.5"
    stroke-linejoin="round"
  />
  <path d="M32 13L49 22.5L32 32L15 22.5L32 13Z" fill="url(#sc-top)" />
  <path d="M15 22.5L32 32V51L15 41.5V22.5Z" fill="#5EEAD4" fill-opacity="0.88" />
  <path d="M49 22.5L32 32V51L49 41.5V22.5Z" fill="#2DD4BF" fill-opacity="0.48" />
  <path
    d="M36.5 36.5L40 40L46 31.5"
    stroke="#FFFFFF"
    stroke-width="2.75"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
  <path
    d="M19.5 30.5L27.5 35M19.5 36.5L25 39.6"
    stroke="#0F766E"
    stroke-width="2.25"
    stroke-linecap="round"
  />
</svg>`;

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadLogoSvg() {
  const blob = new Blob([STOCKCLAIR_ICON_SVG], {
    type: 'image/svg+xml;charset=utf-8',
  });
  triggerBlobDownload(blob, 'stockclair-logo.svg');
}

export function downloadLogoPng(variant: 'icon' | 'full'): Promise<void> {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([STOCKCLAIR_ICON_SVG], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const svgUrl = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        if (variant === 'icon') {
          canvas.width = 512;
          canvas.height = 512;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Contexte graphique indisponible.');
          }
          ctx.drawImage(img, 0, 0, 512, 512);
        } else {
          canvas.width = 960;
          canvas.height = 240;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Contexte graphique indisponible.');
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          const iconSize = 148;
          const iconX = 48;
          const iconY = (canvas.height - iconSize) / 2;
          ctx.drawImage(img, iconX, iconY, iconSize, iconSize);

          ctx.font =
            '700 96px "Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, sans-serif';
          ctx.textBaseline = 'middle';
          const textX = iconX + iconSize + 34;
          const textY = canvas.height / 2 + 4;

          ctx.fillStyle = '#0F172A';
          ctx.fillText('Stock', textX, textY);
          const stockWidth = ctx.measureText('Stock').width;

          ctx.fillStyle = '#0F766E';
          ctx.fillText('Clair', textX + stockWidth, textY);
        }

        canvas.toBlob((blob) => {
          URL.revokeObjectURL(svgUrl);
          if (!blob) {
            reject(new Error('Impossible de générer le fichier PNG.'));
            return;
          }
          triggerBlobDownload(
            blob,
            variant === 'icon'
              ? 'stockclair-logo-icone.png'
              : 'stockclair-logo-complet.png',
          );
          resolve();
        }, 'image/png');
      } catch (err) {
        URL.revokeObjectURL(svgUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(svgUrl);
      reject(new Error('Impossible de charger le logo vectoriel.'));
    };

    img.src = svgUrl;
  });
}

function escapeCsvCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  let str = String(value);
  if (/^[=@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[;"\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number | undefined | null>>,
): string {
  const lines = [
    headers.map((h) => escapeCsvCell(h)).join(';'),
    ...rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(';')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export type ExportDataset =
  | 'products'
  | 'deliveries'
  | 'sales'
  | 'suppliers';

export function exportDatasetCsv(
  dataset: ExportDataset,
  state: InventoryState,
): number {
  const today = getTodayDateString();
  const currencyCfg = getCurrencyOption(state.currency);
  const devLabel = `${currencyCfg.code} (${currencyCfg.symbol})`;

  if (dataset === 'products') {
    const headers = [
      'Produit',
      'Catégorie',
      'Unité',
      'Contenance par unité',
      'Unité produit seul',
      `Prix achat (${devLabel})`,
      `Prix vente (${devLabel})`,
      `Prix achat produit seul (${devLabel})`,
      `Prix vente produit seul (${devLabel})`,
      'Stock actuel',
      'Seuil alerte',
    ];
    const rows = state.products.map((p) => [
      p.nom,
      p.categorie,
      p.unite,
      p.unitesParConditionnement ?? '',
      p.uniteDetail ?? '',
      p.prixAchatUnitaire,
      p.prixVenteUnitaire,
      p.prixAchatDetail ?? '',
      p.prixVenteDetail ?? '',
      p.stock,
      p.seuilAlerte,
    ]);
    const csv = buildCsvContent(headers, rows);
    triggerBlobDownload(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      `stockclair-produits-${today}.csv`,
    );
    return rows.length;
  }

  if (dataset === 'deliveries') {
    const headers = [
      'Date',
      'Fournisseur',
      'Téléphone fournisseur',
      'Produit',
      'Quantité',
      'Unité',
      `Prix unitaire (${devLabel})`,
      'Unité produit seul',
      `Prix produit seul (${devLabel})`,
      `Total (${devLabel})`,
    ];
    const rows = state.deliveries.map((d) => [
      d.date,
      d.etablissement,
      d.fournisseurTelSnapshot ?? '',
      d.produitNomSnapshot,
      d.quantite,
      d.uniteSnapshot,
      d.prixUnitaire,
      d.uniteDetailSnapshot ?? '',
      d.prixDetailSnapshot ?? '',
      d.total,
    ]);
    const csv = buildCsvContent(headers, rows);
    triggerBlobDownload(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      `stockclair-livraisons-${today}.csv`,
    );
    return rows.length;
  }

  if (dataset === 'sales') {
    const headers = [
      'Date',
      'Catégorie',
      'Produit',
      'Client',
      'Quantité',
      'Unité vendue',
      `Prix unitaire vente (${devLabel})`,
      `Coût achat unitaire (${devLabel})`,
      `Total vente (${devLabel})`,
      `Bénéfice estimé (${devLabel})`,
    ];
    const rows = state.sales.map((s) => [
      s.date,
      s.categorieSnapshot || 'Autres',
      s.produitNomSnapshot,
      s.client?.trim() || 'Client comptoir',
      s.quantite,
      s.uniteSnapshot,
      s.prixUnitaire,
      s.prixAchatSnapshot,
      s.total,
      Number(((s.prixUnitaire - s.prixAchatSnapshot) * s.quantite).toFixed(2)),
    ]);
    const csv = buildCsvContent(headers, rows);
    triggerBlobDownload(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      `stockclair-ventes-${today}.csv`,
    );
    return rows.length;
  }

  const headers = [
    'Établissement',
    'Interlocuteur',
    'Téléphone',
    'Email',
    'Adresse',
  ];
  const rows = state.suppliers.map((sup) => [
    sup.nom,
    sup.contactNom ?? '',
    sup.telephone ?? '',
    sup.email ?? '',
    sup.adresse ?? '',
  ]);
  const csv = buildCsvContent(headers, rows);
  triggerBlobDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    `stockclair-fournisseurs-${today}.csv`,
  );
  return rows.length;
}
