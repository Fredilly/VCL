export type DescriptionProduct = {
  id: string;
  title: string;
  colour: string;
  price: string;
  currency: string;
  image: string;
  destination: string;
};

// Add new rosters here or in a database later. The extension asks the API for
// these by content_ref; it does not bundle per-video rosters.
export const DESCRIPTION_PRODUCTS: Record<string, readonly DescriptionProduct[]> = {
  'youtube:e-gL5lGyx6Q': [
    {
      id: '46296019828906',
      title: 'Mongolian Cashmere Crewneck Sweater',
      colour: 'Heather Grey',
      price: '50.00',
      currency: 'USD',
      image: 'https://images.quince.com/6raQtTk7L6V5MruegXEimT/5e495f76b34a5054d2e16416f83c0cf1/W-HKT-3-HGRY-01_EDITED.jpg?fm=webp&q=90',
      destination: 'https://www.quince.com/women/cashmere/cashmere-crewneck-sweater?color=heather-grey&gender=women&size=xl&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=Pfn72KYZ',
    },
    {
      id: '472399207163621',
      title: 'Mongolian Cashmere Shrunken Cable Tee',
      colour: 'Ivory',
      price: '60.00',
      currency: 'USD',
      image: 'https://images.quince.com/2joPEH5JFiCPWyvZ7k9cLL/9c7b9f9301b4bb5ff792dbe615e39707/W-SWT-226-IVO_01_EDITED.jpg?fm=webp&q=90',
      destination: 'https://www.quince.com/women/women-s-mongolian-cashmere-cable-tee?color=ivory&gender=women&size=xl&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=r5C6cCW1',
    },
    {
      id: '46325614903466',
      title: 'Lightweight Cotton Cashmere Link-Stitch Dolman Sweater',
      colour: 'Mocha Heather',
      price: '39.90',
      currency: 'USD',
      image: 'https://images.quince.com/3PsEZoMgqJfelyP143S5Yh/0e00f77eecc02ff4dcb33188f49bc22c/W-SWT-40-MCHHEA-01_EDITED.jpg?fm=webp&q=90',
      destination: 'https://www.quince.com/women/lightweight-cotton-cashmere-dolman-sleeve-sweater?color=mocha-heather&gender=women&size=l&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=oZqQ1jPT',
    },
    {
      id: '472399207183563',
      title: '100% Organic Cotton Cropped Cable Crew Sweater',
      colour: 'Chocolate Plum Brown',
      price: '55.00',
      currency: 'USD',
      image: 'https://images.quince.com/4i12k8nOsLoJFPE8DZfwyC/175c32d5c9dbec143ca66f71c6812364/W-SWT-61-CHOCPLBR-01_EDITED.jpg?fm=webp&q=90',
      destination: 'https://www.quince.com/women/100-organic-cotton-cropped-cable-sweater?color=chocolate-plum-brown&gender=women&size=l&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=Ofc6JRgN',
    },
    {
      id: '472399207182023',
      title: 'Cashmere Silk Boucle Relaxed Crewneck',
      colour: 'Doe Brown',
      price: '110.00',
      currency: 'USD',
      image: 'https://images.quince.com/4uKrR6ln3Cr1yMdj6exPAp/8b7f537086bd9c423b892deb6b870df8/W-SWT-251-DOEBROW_01_EDITED.jpg?fm=webp&q=90',
      destination: 'https://www.quince.com/women/cashmere-silk-boucle-relaxed-crewneck?color=doe-brown&gender=women&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=WkbVeSj4',
    },
  ],
};

export function descriptionProductsFor(contentRef: string | null): readonly DescriptionProduct[] {
  return contentRef ? DESCRIPTION_PRODUCTS[contentRef] ?? [] : [];
}
