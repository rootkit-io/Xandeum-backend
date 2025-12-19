import { Socket } from 'net';
import { config } from '../config/index.js';

export interface PortCheckResult {
  host: string;
  port: number;
  reachable: boolean;
  error?: string;
  latency?: number;
}

/**
 * Check if a TCP port is reachable
 */
export async function checkTcpPort(
  host: string,
  port: number,
  timeout: number = 5000
): Promise<PortCheckResult> {
  const startTime = Date.now();
  
  return new Promise((resolve) => {
    const socket = new Socket();
    let resolved = false;

    const cleanup = () => {
      if (!resolved) {
        resolved = true;
        socket.destroy();
      }
    };

    const timeoutId = setTimeout(() => {
      cleanup();
      resolve({
        host,
        port,
        reachable: false,
        error: `Connection timeout after ${timeout}ms`,
      });
    }, timeout);

    socket.once('connect', () => {
      const latency = Date.now() - startTime;
      cleanup();
      clearTimeout(timeoutId);
      resolve({
        host,
        port,
        reachable: true,
        latency,
      });
    });

    socket.once('error', (err: Error) => {
      cleanup();
      clearTimeout(timeoutId);
      resolve({
        host,
        port,
        reachable: false,
        error: err.message,
      });
    });

    socket.connect(port, host);
  });
}

/**
 * Check pRPC port connectivity for a list of pNodes
 */
export async function checkPrpcPorts(
  pnodeIps: string[],
  port: number = config.prpcPort,
  timeout: number = 5000
): Promise<{
  total: number;
  reachable: number;
  unreachable: number;
  results: PortCheckResult[];
}> {
  const results = await Promise.all(
    pnodeIps.map((ip) => checkTcpPort(ip, port, timeout))
  );

  const reachable = results.filter((r) => r.reachable).length;
  const unreachable = results.filter((r) => !r.reachable).length;

  return {
    total: results.length,
    reachable,
    unreachable,
    results,
  };
}

/**
 * Quick check if a single pRPC endpoint is reachable
 */
export async function quickPrpcCheck(
  host: string,
  port: number = config.prpcPort
): Promise<boolean> {
  const result = await checkTcpPort(host, port, 3000); // 3 second timeout for quick check
  return result.reachable;
}
