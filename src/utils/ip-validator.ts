/**
 * IP Address validation and utilities
 */

/**
 * Validate if a string is a valid IP address (IPv4)
 */
export function isValidIpv4(ip: string): boolean {
  const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  return ipv4Regex.test(ip);
}

/**
 * Validate if a string is a valid IP address (IPv4 or IPv6)
 */
export function isValidIp(ip: string): boolean {
  if (isValidIpv4(ip)) return true;
  
  // Basic IPv6 validation (simplified)
  const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^::$/;
  return ipv6Regex.test(ip);
}

/**
 * Check if an IP address is a private/local address
 */
export function isPrivateIp(ip: string): boolean {
  if (!isValidIpv4(ip)) return false;
  
  const parts = ip.split('.').map(Number);
  
  // 10.0.0.0/8
  if (parts[0] === 10) return true;
  
  // 172.16.0.0/12
  if (parts[0] === 172 && parts[1] !== undefined && parts[1] >= 16 && parts[1] <= 31) return true;
  
  // 192.168.0.0/16
  if (parts[0] === 192 && parts[1] !== undefined && parts[1] === 168) return true;
  
  // 127.0.0.0/8 (localhost)
  if (parts[0] === 127) return true;
  
  // 169.254.0.0/16 (link-local)
  if (parts[0] === 169 && parts[1] !== undefined && parts[1] === 254) return true;
  
  return false;
}

/**
 * Check if an IP address is likely invalid for pNode connectivity
 * (e.g., localhost, private IPs that shouldn't be used for public pNodes)
 */
export function isLikelyInvalidForPNode(ip: string): boolean {
  if (!ip || !isValidIp(ip)) return true;
  
  // Localhost addresses are invalid for remote pNodes
  if (ip === '127.0.0.1' || ip === 'localhost' || ip === '::1') return true;
  
  // Empty or whitespace
  if (ip.trim() === '') return true;
  
  return false;
}

/**
 * Sanitize and validate an IP address
 */
export function sanitizeIp(ip: string | null | undefined): string | null {
  if (!ip) return null;
  
  const trimmed = ip.trim();
  
  // Remove port if included (e.g., "192.168.1.1:6000" -> "192.168.1.1")
  const withoutPort = trimmed.split(':')[0];
  
  if (!withoutPort || !isValidIp(withoutPort)) return null;
  
  return withoutPort;
}
