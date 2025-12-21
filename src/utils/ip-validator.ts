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
  const firstOctet = parts[0];
  const secondOctet = parts[1];
  
  if (firstOctet === undefined) return false;
  
  // 10.0.0.0/8
  if (firstOctet === 10) return true;
  
  // 172.16.0.0/12
  if (firstOctet === 172 && secondOctet !== undefined && secondOctet >= 16 && secondOctet <= 31) return true;
  
  // 192.168.0.0/16
  if (firstOctet === 192 && secondOctet !== undefined && secondOctet === 168) return true;
  
  // 127.0.0.0/8 (localhost)
  if (firstOctet === 127) return true;
  
  // 169.254.0.0/16 (link-local)
  if (firstOctet === 169 && secondOctet !== undefined && secondOctet === 254) return true;
  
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
  const parts = trimmed.split(':');
  const withoutPort = parts[0];
  
  if (!withoutPort || !isValidIp(withoutPort)) return null;
  
  return withoutPort;
}
