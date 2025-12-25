/**
 * Geolocation Service
 * 
 * Maps IP addresses to geographic locations using free APIs.
 * Results are cached in Redis to minimize API calls.
 */

import { getCache, setCache } from '../cache/redis.js';
import type { GeoLocation, GeoDistribution } from '../prpc/types.js';

// Cache key prefix for geolocation data
const GEO_CACHE_PREFIX = 'geo:ip:';
const GEO_CACHE_TTL = 86400 * 7; // 7 days - IPs rarely change location

// Rate limiting for API calls
const API_RATE_LIMIT_MS = 100; // Minimum ms between API calls
let lastApiCall = 0;

/**
 * Default geolocation for when lookup fails
 */
const UNKNOWN_LOCATION: GeoLocation = {
  country: 'Unknown',
  countryCode: 'XX',
  city: 'Unknown',
  region: 'Unknown',
  regionCode: '',
  latitude: 0,
  longitude: 0,
  isp: 'Unknown',
  org: 'Unknown',
  timezone: 'UTC',
};

/**
 * Geolocation Service class
 */
export class GeolocationService {
  private pendingRequests = new Map<string, Promise<GeoLocation>>();

  /**
   * Get geolocation for an IP address
   * Uses cache first, then falls back to API
   */
  async getLocation(ip: string): Promise<GeoLocation> {
    if (!ip || !this.isValidIp(ip)) {
      return UNKNOWN_LOCATION;
    }

    // Check cache first
    const cached = await getCache<GeoLocation>(`${GEO_CACHE_PREFIX}${ip}`);
    if (cached) {
      return cached;
    }

    // Check if there's already a pending request for this IP
    const pending = this.pendingRequests.get(ip);
    if (pending) {
      return pending;
    }

    // Make API request
    const promise = this.fetchLocation(ip);
    this.pendingRequests.set(ip, promise);

    try {
      const location = await promise;
      // Cache the result
      await setCache(`${GEO_CACHE_PREFIX}${ip}`, location, GEO_CACHE_TTL);
      return location;
    } finally {
      this.pendingRequests.delete(ip);
    }
  }

  /**
   * Get locations for multiple IPs (batch processing)
   */
  async getLocations(ips: string[]): Promise<Map<string, GeoLocation>> {
    const results = new Map<string, GeoLocation>();
    const uncachedIps: string[] = [];

    // Check cache for all IPs first
    for (const ip of ips) {
      const cached = await getCache<GeoLocation>(`${GEO_CACHE_PREFIX}${ip}`);
      if (cached) {
        results.set(ip, cached);
      } else {
        uncachedIps.push(ip);
      }
    }

    // Fetch uncached IPs with rate limiting
    for (const ip of uncachedIps) {
      const location = await this.getLocation(ip);
      results.set(ip, location);
    }

    return results;
  }

  /**
   * Fetch location from IP-API (free, no API key required)
   * Rate limited to 45 requests per minute
   */
  private async fetchLocation(ip: string): Promise<GeoLocation> {
    // Rate limiting
    const now = Date.now();
    const timeSinceLastCall = now - lastApiCall;
    if (timeSinceLastCall < API_RATE_LIMIT_MS) {
      await new Promise((resolve) => setTimeout(resolve, API_RATE_LIMIT_MS - timeSinceLastCall));
    }
    lastApiCall = Date.now();

    // eslint-disable-next-line no-undef
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
      
    try {
      // Using ip-api.com (free, 45 req/min)
      // eslint-disable-next-line no-undef
      const response = await fetch(
        `http://ip-api.com/json/${ip}?fields=status,message,country,countryCode,region,regionName,city,zip,lat,lon,timezone,isp,org`,
        { signal: controller.signal }
      );

      if (!response.ok) {
        console.error(`[Geolocation] API error for ${ip}: ${response.status}`);
        return UNKNOWN_LOCATION;
      }

      const data = await response.json() as {
        status: string;
        message?: string;
        country?: string;
        countryCode?: string;
        region?: string;
        regionName?: string;
        city?: string;
        zip?: string;
        lat?: number;
        lon?: number;
        timezone?: string;
        isp?: string;
        org?: string;
      };

      if (data.status !== 'success') {
        console.error(`[Geolocation] API failed for ${ip}: ${data.message}`);
        return UNKNOWN_LOCATION;
      }

      return {
        country: data.country ?? 'Unknown',
        countryCode: data.countryCode ?? 'XX',
        city: data.city ?? 'Unknown',
        region: data.regionName ?? 'Unknown',
        regionCode: data.region ?? '',
        latitude: data.lat ?? 0,
        longitude: data.lon ?? 0,
        isp: data.isp ?? 'Unknown',
        org: data.org ?? 'Unknown',
        timezone: data.timezone ?? 'UTC',
        postalCode: data.zip,
      };
    } catch (error) {
      console.error(`[Geolocation] Error fetching location for ${ip}:`, error);
      return UNKNOWN_LOCATION;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Validate IP address format
   */
  private isValidIp(ip: string): boolean {
    const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    return ipv4Regex.test(ip);
  }

  /**
   * Calculate geographic distribution from a list of locations
   */
  calculateDistribution(locations: GeoLocation[]): GeoDistribution[] {
    const countryMap = new Map<string, { code: string; count: number }>();

    for (const loc of locations) {
      const existing = countryMap.get(loc.country);
      if (existing) {
        existing.count++;
      } else {
        countryMap.set(loc.country, { code: loc.countryCode, count: 1 });
      }
    }

    const total = locations.length;
    const distribution: GeoDistribution[] = [];

    for (const [country, data] of countryMap) {
      distribution.push({
        country,
        countryCode: data.code,
        count: data.count,
        percentage: Math.round((data.count / total) * 1000) / 10, // 1 decimal place
      });
    }

    // Sort by count descending
    distribution.sort((a, b) => b.count - a.count);

    return distribution;
  }
}

// Singleton instance
export const geolocationService = new GeolocationService();
