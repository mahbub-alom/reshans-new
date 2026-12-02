// Global in-memory presence hub for real-time product viewer counts (zero DB overhead)

interface ViewerEntry {
  connections: number;
  lastSeen: number;
}

type ViewerCountListener = (count: number) => void;

const STALE_TIMEOUT_MS = 60 * 1000; // 60s safety timeout for dropped connections

class ProductViewersManager {
  private viewersByProduct: Map<string, Map<string, ViewerEntry>> = new Map();
  private listenersByProduct: Map<string, Set<ViewerCountListener>> = new Map();

  private pruneStale(productId: string) {
    const map = this.viewersByProduct.get(productId);
    if (!map) return false;

    const now = Date.now();
    let changed = false;
    for (const [viewerId, entry] of map.entries()) {
      if (entry.connections <= 0 || now - entry.lastSeen > STALE_TIMEOUT_MS) {
        map.delete(viewerId);
        changed = true;
      }
    }

    if (map.size === 0) {
      this.viewersByProduct.delete(productId);
    }

    return changed;
  }

  public getCount(productId: string): number {
    this.pruneStale(productId);
    return this.viewersByProduct.get(productId)?.size ?? 0;
  }

  private broadcast(productId: string) {
    const listeners = this.listenersByProduct.get(productId);
    if (!listeners || listeners.size === 0) return;

    const count = this.getCount(productId);
    for (const listener of listeners) {
      try {
        listener(count);
      } catch (err) {
        console.warn('Error broadcasting product viewers count:', err);
      }
    }
  }

  public join(productId: string, viewerId: string): number {
    let map = this.viewersByProduct.get(productId);
    if (!map) {
      map = new Map();
      this.viewersByProduct.set(productId, map);
    }

    const existing = map.get(viewerId);
    if (existing) {
      existing.connections += 1;
      existing.lastSeen = Date.now();
    } else {
      map.set(viewerId, { connections: 1, lastSeen: Date.now() });
    }

    const count = this.getCount(productId);
    this.broadcast(productId);
    return count;
  }

  public heartbeat(productId: string, viewerId: string) {
    const entry = this.viewersByProduct.get(productId)?.get(viewerId);
    if (entry) {
      entry.lastSeen = Date.now();
    }
    if (this.pruneStale(productId)) {
      this.broadcast(productId);
    }
  }

  public leave(productId: string, viewerId: string): number {
    const map = this.viewersByProduct.get(productId);
    if (map) {
      const existing = map.get(viewerId);
      if (existing) {
        existing.connections -= 1;
        if (existing.connections <= 0) {
          map.delete(viewerId);
        }
      }
      if (map.size === 0) {
        this.viewersByProduct.delete(productId);
      }
    }

    const count = this.getCount(productId);
    this.broadcast(productId);
    return count;
  }

  public subscribe(productId: string, listener: ViewerCountListener) {
    let listeners = this.listenersByProduct.get(productId);
    if (!listeners) {
      listeners = new Set();
      this.listenersByProduct.set(productId, listeners);
    }
    listeners.add(listener);

    return () => {
      const current = this.listenersByProduct.get(productId);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        this.listenersByProduct.delete(productId);
      }
    };
  }
}

const globalForProductViewers = globalThis as unknown as {
  productViewersManager?: ProductViewersManager;
};

export const productViewers =
  globalForProductViewers.productViewersManager ?? new ProductViewersManager();

if (process.env.NODE_ENV !== 'production') {
  globalForProductViewers.productViewersManager = productViewers;
}
