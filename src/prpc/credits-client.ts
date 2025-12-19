import { config } from '../config/index.js';

// Types for pod credits API response
export interface PodCredit {
  pod_id: string;
  credits: number;
}

export interface PodCreditsResponse {
  status: string;
  pods_credits: PodCredit[];
}

export interface PodCreditsWithRank extends PodCredit {
  rank: number;
  creditsChange?: number;
}

export class PodCreditsClient {
  private endpoint: string;

  constructor(endpoint?: string) {
    this.endpoint = endpoint ?? config.podCreditsEndpoint;
  }

  /**
   * Fetch all pod credits from the API
   */
  async getPodCredits(): Promise<PodCreditsResponse> {
    // eslint-disable-next-line no-undef
    const response = await fetch(this.endpoint, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Pod Credits API error: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as PodCreditsResponse;

    if (data.status !== 'success') {
      throw new Error(`Pod Credits API returned status: ${data.status}`);
    }

    return data;
  }

  /**
   * Fetch pod credits with ranking information
   */
  async getPodCreditsWithRanks(): Promise<PodCreditsWithRank[]> {
    const data = await this.getPodCredits();

    // Sort by credits descending and add rank
    const sorted = [...data.pods_credits].sort((a, b) => b.credits - a.credits);

    return sorted.map((pod, index) => ({
      ...pod,
      rank: index + 1,
    }));
  }

  /**
   * Get credits for a specific pod by pubkey
   */
  async getCreditsForPod(pubkey: string): Promise<PodCredit | null> {
    const data = await this.getPodCredits();
    return data.pods_credits.find((pod) => pod.pod_id === pubkey) ?? null;
  }

  /**
   * Get top N pods by credits
   */
  async getTopPods(limit: number = 10): Promise<PodCreditsWithRank[]> {
    const ranked = await this.getPodCreditsWithRanks();
    return ranked.slice(0, limit);
  }

  /**
   * Get total network credits
   */
  async getTotalCredits(): Promise<{ total: number; count: number; average: number }> {
    const data = await this.getPodCredits();
    const total = data.pods_credits.reduce((sum, pod) => sum + pod.credits, 0);
    const count = data.pods_credits.length;

    return {
      total,
      count,
      average: count > 0 ? total / count : 0,
    };
  }
}

// Default client instance
export const podCreditsClient = new PodCreditsClient();

