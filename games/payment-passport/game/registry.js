/* Payment Passport: country registry.
   Edit this file to add, remove, reorder or regroup markets. The game reads it at start-up,
   so no engine change is needed. A market becomes a playable World Tour stop only when the
   question bank holds at least CONFIG.minCountryQuestions published questions for it.
   `route` sets World Tour order among playable markets (lower first).
   `lat`/`lon` place the pin on the route map; `nx`/`ny` nudge crowded pins (map units). */
(function (root) {
  const PP = (root.PP = root.PP || {});

  PP.CONFIG = {
    gameId: 'payment-passport',
    storageKey: 'paymentPassport.v1',
    minCountryQuestions: 10,
    countryQuestions: 10,
    stampThresholds: { bronze: 6, silver: 8, gold: 10 },
    shareUrl: 'https://putik.ai/games/payment-passport/'
  };

  PP.REGIONS = [
    { id: 'mea', name: 'Middle East & Africa', short: 'MEA' },
    { id: 'apac', name: 'Asia-Pacific', short: 'APAC' },
    { id: 'europe', name: 'Europe', short: 'EUR' },
    { id: 'americas', name: 'Americas', short: 'AMER' }
  ];

  PP.COUNTRIES = [
    { code: 'ae', name: 'United Arab Emirates', short: 'UAE', region: 'mea', currency: 'AED', city: 'Dubai', iata: 'DXB', lat: 25.2, lon: 55.3, nx: 13, ny: 3, route: 1, accent: '#b5452f', motif: 'tower', stamp: 'circle' },
    { code: 'sa', name: 'Saudi Arabia', short: 'Saudi Arabia', region: 'mea', currency: 'SAR', city: 'Riyadh', iata: 'RUH', lat: 24.7, lon: 46.7, nx: -9, ny: 11, route: 2, accent: '#1f7a4d', motif: 'palm', stamp: 'rect' },
    { code: 'kw', name: 'Kuwait', short: 'Kuwait', region: 'mea', currency: 'KWD', city: 'Kuwait City', iata: 'KWI', lat: 29.4, lon: 48.0, nx: -6, ny: -14, accent: '#2a6f8f', motif: 'tower', stamp: 'oval' },
    { code: 'qa', name: 'Qatar', short: 'Qatar', region: 'mea', currency: 'QAR', city: 'Doha', iata: 'DOH', lat: 25.3, lon: 51.5, nx: 4, ny: 20, accent: '#7a1f3d', motif: 'dome', stamp: 'hex' },
    { code: 'bh', name: 'Bahrain', short: 'Bahrain', region: 'mea', currency: 'BHD', city: 'Manama', iata: 'BAH', lat: 26.2, lon: 50.6, nx: -3, ny: -8, accent: '#a3332b', motif: 'wave', stamp: 'circle' },
    { code: 'eg', name: 'Egypt', short: 'Egypt', region: 'mea', currency: 'EGP', city: 'Cairo', iata: 'CAI', lat: 30.0, lon: 31.2, nx: -4, ny: 6, accent: '#b07a2a', motif: 'pyramid', stamp: 'rect' },
    { code: 'jo', name: 'Jordan', short: 'Jordan', region: 'mea', currency: 'JOD', city: 'Amman', iata: 'AMM', lat: 31.9, lon: 35.9, nx: 6, ny: -6, accent: '#8a4a2f', motif: 'arch', stamp: 'oval' },
    { code: 'sg', name: 'Singapore', short: 'Singapore', region: 'apac', currency: 'SGD', city: 'Singapore', iata: 'SIN', lat: 1.35, lon: 103.8, nx: 8, ny: 8, route: 4, accent: '#c8323c', motif: 'skyline', stamp: 'hex' },
    { code: 'my', name: 'Malaysia', short: 'Malaysia', region: 'apac', currency: 'MYR', city: 'Kuala Lumpur', iata: 'KUL', lat: 3.1, lon: 101.7, nx: -8, ny: -8, accent: '#1f4f8a', motif: 'tower', stamp: 'circle' },
    { code: 'au', name: 'Australia', short: 'Australia', region: 'apac', currency: 'AUD', city: 'Sydney', iata: 'SYD', lat: -33.9, lon: 151.2, accent: '#2f6d8a', motif: 'wave', stamp: 'rect' },
    { code: 'hk', name: 'Hong Kong', short: 'Hong Kong', region: 'apac', currency: 'HKD', city: 'Hong Kong', iata: 'HKG', lat: 22.3, lon: 114.2, accent: '#b8323c', motif: 'skyline', stamp: 'oval' },
    { code: 'kr', name: 'South Korea', short: 'South Korea', region: 'apac', currency: 'KRW', city: 'Seoul', iata: 'ICN', lat: 37.6, lon: 127.0, accent: '#27477a', motif: 'pagoda', stamp: 'circle' },
    { code: 'jp', name: 'Japan', short: 'Japan', region: 'apac', currency: 'JPY', city: 'Tokyo', iata: 'HND', lat: 35.7, lon: 139.7, accent: '#b5302f', motif: 'sun', stamp: 'circle' },
    { code: 'in', name: 'India', short: 'India', region: 'apac', currency: 'INR', city: 'Mumbai', iata: 'BOM', lat: 19.1, lon: 72.9, route: 3, accent: '#d9822b', motif: 'arch', stamp: 'oval' },
    { code: 'th', name: 'Thailand', short: 'Thailand', region: 'apac', currency: 'THB', city: 'Bangkok', iata: 'BKK', lat: 13.8, lon: 100.5, nx: 0, ny: -4, accent: '#7a3f8f', motif: 'pagoda', stamp: 'hex' },
    { code: 'gb', name: 'United Kingdom', short: 'UK', region: 'europe', currency: 'GBP', city: 'London', iata: 'LHR', lat: 51.5, lon: -0.1, route: 5, accent: '#27477a', motif: 'bridge', stamp: 'rect' },
    { code: 'tr', name: 'Türkiye', short: 'Türkiye', region: 'europe', currency: 'TRY', city: 'Istanbul', iata: 'IST', lat: 41.0, lon: 29.0, accent: '#b5302f', motif: 'dome', stamp: 'circle' },
    { code: 'br', name: 'Brazil', short: 'Brazil', region: 'americas', currency: 'BRL', city: 'São Paulo', iata: 'GRU', lat: -23.5, lon: -46.6, route: 6, accent: '#2f8a3e', motif: 'mountain', stamp: 'hex' },
    { code: 'us', name: 'United States', short: 'USA', region: 'americas', currency: 'USD', city: 'New York', iata: 'JFK', lat: 40.7, lon: -74.0, accent: '#27477a', motif: 'skyline', stamp: 'rect' }
  ];

  PP.countryByCode = function (code) {
    return PP.COUNTRIES.find((c) => c.code === code) || null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
