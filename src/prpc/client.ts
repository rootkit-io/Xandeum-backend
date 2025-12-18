import { config } from '../config/index.js';

// Known seed nodes for initial discovery (pNodes with open pRPC ports)
export const SEED_NODES = [
  '173.212.203.145',
  '173.212.220.65',
  '161.97.97.41',
  '192.190.136.36',
  '192.190.136.37',
  '192.190.136.38',
  '192.190.136.28',
  '192.190.136.29',
  '207.244.255.1',
] as const;

// Default pRPC port for pNodes v0.7.0+
export const DEFAULT_PRPC_PORT = 6000;

// Types for pRPC responses
export interface PodWithStats {
  address: string;           // "ip:port"
  is_public: boolean;
  last_seen_timestamp: number;
  pubkey: string;
  rpc_port: number;
  storage_committed: number; // bytes
  storage_usage_percent: number;
  storage_used: number;      // bytes
  uptime: number;            // seconds
  version: string;
}

export interface GetPodsWithStatsResponse {
  pods: PodWithStats[];
}

export interface PNodeVersion {
  version: string;
  commit?: string;
  buildTime?: string;
}

// JSON-RPC 2.0 request/response types
interface JsonRpcRequest {
  jsonrpc: '2.0';
  id: number | string;
  method: string;
  params?: unknown[] | undefined;
}

interface JsonRpcResponse<T> {
  jsonrpc: '2.0';
  id: number | string;
  result?: T;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export class PRPCClient {
  private host: string;
  private port: number;
  private requestId: number = 0;

  constructor(host: string, port: number = DEFAULT_PRPC_PORT) {
    this.host = host;
    this.port = port;
  }

  private get endpoint(): string {
    return `http://${this.host}:${this.port}/rpc`;
  }

  private async call<T>(method: string, params?: unknown[], timeoutMs: number = 10000): Promise<T> {
    const request: JsonRpcRequest = {
      jsonrpc: '2.0',
      id: ++this.requestId,
      method,
      params,
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`pRPC HTTP error: ${response.status} ${response.statusText}`);
      }

      const json = (await response.json()) as JsonRpcResponse<T>;

      if (json.error) {
        throw new Error(`pRPC error ${json.error.code}: ${json.error.message}`);
      }

      if (json.result === undefined) {
        throw new Error('pRPC response missing result');
      }

      return json.result;
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Get all pods with their stats from this pNode
   * This is the main method for v0.7.0+ pNodes
   */
  async getPodsWithStats(): Promise<PodWithStats[]> {
    const result = await this.call<PodWithStats[] | GetPodsWithStatsResponse>('get-pods-with-stats');
    
    // Handle both array response and object with pods property
    if (Array.isArray(result)) {
      return result;
    }
    return result.pods ?? [];
  }

  /**
   * Get the version of this pNode
   */
  async getVersion(): Promise<PNodeVersion> {
    return this.call<PNodeVersion>('get-version');
  }

  /**
   * Check if the pNode is reachable
   */
  async ping(): Promise<boolean> {
    try {
      await this.getPodsWithStats();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get the host address
   */
  getHost(): string {
    return this.host;
  }

  /**
   * Get the port
   */
  getPort(): number {
    return this.port;
  }
}

/**
 * Parse address string "ip:port" into components
 */
export function parseAddress(address: string): { ip: string; port: number } | null {
  const match = address.match(/^([^:]+):(\d+)$/);
  if (!match) return null;
  return {
    ip: match[1]!,
    port: parseInt(match[2]!, 10),
  };
}

/**
 * Query a specific pNode and get all pods with stats
 */
export async function queryPNode(ipAddress: string, port: number = DEFAULT_PRPC_PORT): Promise<{
  success: boolean;
  pods?: PodWithStats[];
  error?: string;
}> {
  const client = new PRPCClient(ipAddress, port);

  try {
    const pods = await client.getPodsWithStats();
    return {
      success: true,
      pods,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Query a single pNode for its own stats (find itself in the pods list)
 */
export async function queryPNodeStats(ipAddress: string, port: number = DEFAULT_PRPC_PORT): Promise<{
  success: boolean;
  stats?: PodWithStats;
  allPods?: PodWithStats[];
  error?: string;
}> {
  const client = new PRPCClient(ipAddress, port);

  try {
    const pods = await client.getPodsWithStats();
    
    // Try to find this node in the list by matching the IP
    const selfStats = pods.find((pod) => {
      const parsed = parseAddress(pod.address);
      return parsed?.ip === ipAddress;
    });

    return {
      success: true,
      stats: selfStats,
      allPods: pods,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Discover all pNodes by querying seed nodes
 */
export async function discoverFromSeedNodes(): Promise<{
  pods: PodWithStats[];
  queriedNodes: number;
  successfulNodes: number;
}> {
  const allPods = new Map<string, PodWithStats>();
  let successfulNodes = 0;

  // Query each seed node
  for (const seedIp of SEED_NODES) {
    try {
      const result = await queryPNode(seedIp);
      if (result.success && result.pods) {
        successfulNodes++;
        for (const pod of result.pods) {
          // Use pubkey as unique key to avoid duplicates
          if (!allPods.has(pod.pubkey)) {
            allPods.set(pod.pubkey, pod);
          }
        }
      }
    } catch (error) {
      console.error(`Failed to query seed node ${seedIp}:`, error);
    }
  }

  return {
    pods: Array.from(allPods.values()),
    queriedNodes: SEED_NODES.length,
    successfulNodes,
  };
}

/**
 * Convert PodWithStats to a normalized format for storage
 */
export function normalizePodStats(pod: PodWithStats): {
  pubkey: string;
  ipAddress: string;
  port: number;
  rpcPort: number;
  version: string;
  isPublic: boolean;
  lastSeenTimestamp: Date;
  storageCommitted: number;
  storageUsed: number;
  storageUsagePercent: number;
  uptimeSeconds: number;
} {
  const parsed = parseAddress(pod.address);
  
  return {
    pubkey: pod.pubkey,
    ipAddress: parsed?.ip ?? '',
    port: parsed?.port ?? 0,
    rpcPort: pod.rpc_port,
    version: pod.version,
    isPublic: pod.is_public,
    lastSeenTimestamp: new Date(pod.last_seen_timestamp * 1000),
    storageCommitted: pod.storage_committed,
    storageUsed: pod.storage_used,
    storageUsagePercent: pod.storage_usage_percent,
    uptimeSeconds: pod.uptime,
  };
}
