import geoip from 'geoip-lite';

export interface GeoLocation {
  country: string;
  countryCode: string;
  city: string;
  region: string;
  latitude: number;
  longitude: number;
  flag: string;
}

const countryFlags: Record<string, string> = {
  US: '🇺🇸', CA: '🇨🇦', GB: '🇬🇧', DE: '🇩🇪', FR: '🇫🇷', NL: '🇳🇱',
  RO: '🇷🇴', LT: '🇱🇹', NZ: '🇳🇿', AU: '🇦🇺', JP: '🇯🇵', SG: '🇸🇬',
  IN: '🇮🇳', BR: '🇧🇷', RU: '🇷🇺', CN: '🇨🇳', KR: '🇰🇷', ES: '🇪🇸',
  IT: '🇮🇹', SE: '🇸🇪', NO: '🇳🇴', FI: '🇫🇮', DK: '🇩🇰', PL: '🇵🇱',
  UA: '🇺🇦', TR: '🇹🇷', IL: '🇮🇱', AE: '🇦🇪', SA: '🇸🇦', ZA: '🇿🇦',
  MX: '🇲🇽', AR: '🇦🇷', CL: '🇨🇱', CO: '🇨🇴', PE: '🇵🇪', VE: '🇻🇪',
  TH: '🇹🇭', VN: '🇻🇳', ID: '🇮🇩', MY: '🇲🇾', PH: '🇵🇭', HK: '🇭🇰',
  TW: '🇹🇼', AT: '🇦🇹', BE: '🇧🇪', CH: '🇨🇭', CZ: '🇨🇿', GR: '🇬🇷',
  HU: '🇭🇺', IE: '🇮🇪', PT: '🇵🇹', BG: '🇧🇬', HR: '🇭🇷', EE: '🇪🇪',
  LV: '🇱🇻', SK: '🇸🇰', SI: '🇸🇮',
};

function getCountryFlag(countryCode: string): string {
  return countryFlags[countryCode] || '🌐';
}

/**
 * Lookup geographic information for an IP address using local geoip-lite database
 */
export function lookupGeo(ip: string): GeoLocation | null {
  try {
    const geo = geoip.lookup(ip);
    
    if (!geo) {
      return null;
    }

    return {
      country: geo.country,
      countryCode: geo.country,
      city: geo.city || 'Unknown',
      region: geo.region || '',
      latitude: geo.ll?.[0] ?? 0,
      longitude: geo.ll?.[1] ?? 0,
      flag: getCountryFlag(geo.country),
    };
  } catch (error) {
    console.error(`[Geo] Failed to lookup IP ${ip}:`, error);
    return null;
  }
}

/**
 * Extract IP address from address string (format: "IP:PORT")
 */
export function extractIP(address: string): string {
  return address.split(':')[0] || address;
}

/**
 * Get geographic distribution from a list of nodes
 */
export function getGeographicDistribution(
  nodes: Array<{ country?: string | null; countryCode?: string | null }>
): Record<string, { count: number; flag: string }> {
  const distribution: Record<string, { count: number; flag: string }> = {};
  
  for (const node of nodes) {
    const country = node.country || node.countryCode || 'Unknown';
    if (!distribution[country]) {
      distribution[country] = { count: 0, flag: getCountryFlag(country) };
    }
    distribution[country].count++;
  }
  
  return distribution;
}
