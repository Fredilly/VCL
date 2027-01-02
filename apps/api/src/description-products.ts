export type DescriptionProduct = {
  id: string;
  title: string;
  colour: string;
  price: string;
  currency: string;
  image: string;
  destination: string;
};

// Product links from the video description, resolved to current product pages.
// Add new rosters through the remote config admin API; this file is the bundled fallback.
export const DESCRIPTION_PRODUCTS: Record<string, readonly DescriptionProduct[]> = {
  'youtube:e-gL5lGyx6Q': [
    {
      id: '46296019828906',
      title: 'Mongolian Cashmere Crewneck Sweater',
      colour: 'Heather Grey',
      price: '50.00',
      currency: 'USD',
      image: 'https://images.quince.com/6raQtTk7L6V5MruegXEimT/5e495f76b34a5054d2e16416f83c0cf1/W-HKT-3-HGRY-01_EDITED.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/women/cashmere/cashmere-crewneck-sweater?color=heather-grey&gender=women&size=xl&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=Pfn72KYZ&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
    {
      id: '472399207163621',
      title: 'Mongolian Cashmere Shrunken Cable Tee',
      colour: 'Ivory',
      price: '60.00',
      currency: 'USD',
      image: 'https://images.quince.com/2joPEH5JFiCPWyvZ7k9cLL/9c7b9f9301b4bb5ff792dbe615e39707/W-SWT-226-IVO_01_EDITED.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/women/women-s-mongolian-cashmere-cable-tee?color=ivory&gender=women&size=xl&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=r5C6cCW1&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
    {
      id: '46325614903466',
      title: 'Lightweight Cotton Cashmere Link-Stitch Dolman Sweater',
      colour: 'Mocha Heather',
      price: '39.90',
      currency: 'USD',
      image: 'https://images.quince.com/3PsEZoMgqJfelyP143S5Yh/0e00f77eecc02ff4dcb33188f49bc22c/W-SWT-40-MCHHEA-01_EDITED.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/women/lightweight-cotton-cashmere-dolman-sleeve-sweater?color=mocha-heather&gender=women&size=l&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=oZqQ1jPT&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
    {
      id: '472399207183563',
      title: '100% Organic Cotton Cropped Cable Crew Sweater',
      colour: 'Chocolate Plum Brown',
      price: '55.00',
      currency: 'USD',
      image: 'https://images.quince.com/4i12k8nOsLoJFPE8DZfwyC/175c32d5c9dbec143ca66f71c6812364/W-SWT-61-CHOCPLBR-01_EDITED.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/women/100-organic-cotton-cropped-cable-sweater?color=chocolate-plum-brown&gender=women&size=l&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=Ofc6JRgN&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
    {
      id: '472399207182023',
      title: 'Cashmere Silk Boucle Relaxed Crewneck',
      colour: 'Doe Brown',
      price: '110.00',
      currency: 'USD',
      image: 'https://images.quince.com/4uKrR6ln3Cr1yMdj6exPAp/8b7f537086bd9c423b892deb6b870df8/W-SWT-251-DOEBROW_01_EDITED.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/women/cashmere-silk-boucle-relaxed-crewneck?color=doe-brown&gender=women&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=WkbVeSj4&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
    {
      id: '472399207184116',
      title: '100% Yak Soft Rib Crew Cardigan',
      colour: 'Coulis Red',
      price: '59.90',
      currency: 'USD',
      image: 'https://images.quince.com/c6h6uCVZUkP9zvoO2Rn8L/4d07d1648cf1cd0050ef0b556f461015/W-SWT-99-COULRED-01_EDITED.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/women/100-yak-soft-rib-crew-cardigan?color=coulis-red&gender=women&size=l&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=9cECxbDM&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
    {
      id: '472399207143097',
      title: 'Sutton Suede Small Shoulder Bag',
      colour: 'Chocolate Brown',
      price: '144.00',
      currency: 'USD',
      image: 'https://images.quince.com/6SWxS9FKlKry58GJAqG1No/2710ed18f338528f1f12af1982e20012/W-BAG-198-CHOC-237_EDITED.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/women/suede-small-shoulder-bag?color=chocolate-brown&gender=women&size=one-size&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=PxxnOtqh&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
    {
      id: '472399207183531',
      title: '100% Organic Cotton Poplin Smocked Midi Dress',
      colour: 'Chocolate Plum Brown',
      price: '69.90',
      currency: 'USD',
      image: 'https://images.quince.com/C4GEHvaedzC9eFv7VFued/927fbbfa9112db08e77fdf274e659768/W-DRS-29-CHOCPLBR-01_EDITED.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/women/100-organic-cotton-smocked-midi-dress?color=chocolate-plum-brown&gender=women&size=l&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=5ninMn1J&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
    {
      id: '46960690364586',
      title: 'Bella Stretch Relaxed Straight Jeans',
      colour: 'Atlantic Blue',
      price: '50.00',
      currency: 'USD',
      image: 'https://images.quince.com/581qCWZuuijqsWhHuXbUn7/75f11b0027f8b5f56356efccca8c31f3/W-PNT-110-MWSH_0013_EDITED_1.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/women/bella-stretch-relaxed-straight-jeans--32?utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=qS3xUsse&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
    {
      id: '472399207185576',
      title: 'CloudComfort Crewneck Sweatshirt',
      colour: 'Rich Mahogany Brown',
      price: '36.00',
      currency: 'USD',
      image: 'https://images.quince.com/7MHGagSxUcnotl7KP26tX7/611ac5716eea07d283bb772b3239f8ff/W-HKT-40-RMAHBRO-01_EDITED.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/women/cloudcomfort-crewneck-sweatshirt?utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=zqK1hqsi&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
    {
      id: '472399207194513',
      title: '100% Washable Silk Satin Pajama Long Sleeve Top',
      colour: 'Chocolate Plum Brown',
      price: '82.00',
      currency: 'USD',
      image: 'https://images.quince.com/1hYTynaVHfqLPnHevPjYzG/75631b8f25a59cd06e8dcbb37d011026/W-LGW-35-CHOCPLBR-01_EDITED.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/women/100-washable-silk-satin-pajama-long-sleeve-top-with-piping?utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=u9rSED2c&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
    {
      id: '46558387437738',
      title: '100% Washable Silk Satin Pajama Shorts',
      colour: 'Tiny Diamonds',
      price: '50.00',
      currency: 'USD',
      image: 'https://images.quince.com/3AriIJsQqeDI2b7ShEthaf/1b6dcbb03618bfab6614fcf407bf2420/W-LGW-43-TNYDIA-01_EDITED.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/women/100-washable-silk-satin-pajama-shorts?color=tiny-diamonds&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=ULcfitVp&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
    {
      id: '46834035425450',
      title: 'Calfskin Leather Penny Loafer',
      colour: 'Brunette',
      price: '135.00',
      currency: 'USD',
      image: 'https://images.quince.com/2vFIMwDlGLcpiddgKAGEKu/0ca73e930f12aebe7199073f8e7466a0/M-OTH-3-BRET-082_EDITED.jpg?fm=webP&q=90&w=1600',
      destination: 'https://www.quince.com/men/calfskin-leather-penny-loafer?color=brunette&gender=men&size=11&utm_campaign=Dana-Berez&utm_source=agentio&utm_medium=affiliate_youtube&utm_content=919I33B0&utm_campaignid=7c975ac7-6d23-4ee3-aa30-feea96a4c3e8&utm_advertiserid=05dd1086-4f0b-46aa-8aae-dcc1a2652455&utm_channelid=UCAHNAm34YmE_4k6iq9Ig0vg',
    },
  ],
};

export function descriptionProductsFor(contentRef: string | null): readonly DescriptionProduct[] {
  return contentRef ? DESCRIPTION_PRODUCTS[contentRef] ?? [] : [];
}
