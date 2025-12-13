/**
 * Caching service using Cloudflare Cache API
 */

import type { CacheEntry } from './types';

export class CacheService {
	private readonly CACHE_NAME = 'osm-council-cache';
	private readonly DEFAULT_TTL = 86400000; // 24 hours in milliseconds
	private readonly COUNCILS_TTL = 604800000; // 7 days in milliseconds

	/**
	 * Get cached data by key
	 * @param key Cache key
	 * @returns Promise<T | null> Cached data or null if not found/expired
	 */
	async get<T>(key: string): Promise<T | null> {
		const cache = await caches.open(this.CACHE_NAME);
		const cacheUrl = this.getCacheUrl(key);
		const response = await cache.match(cacheUrl);

		if (!response) {
			return null;
		}

		const entry: CacheEntry<T> = await response.json();
		const now = Date.now();

		// Check if cache entry has expired
		if (now - entry.timestamp > entry.ttl) {
			await cache.delete(cacheUrl);
			return null;
		}

		return entry.data;
	}

	/**
	 * Set cached data with TTL
	 * @param key Cache key
	 * @param data Data to cache
	 * @param ttl Time to live in milliseconds (optional)
	 */
	async set<T>(key: string, data: T, ttl?: number): Promise<void> {
		const cache = await caches.open(this.CACHE_NAME);
		const cacheUrl = this.getCacheUrl(key);

		const entry: CacheEntry<T> = {
			data,
			timestamp: Date.now(),
			ttl: ttl || this.DEFAULT_TTL,
		};

		const response = new Response(JSON.stringify(entry), {
			headers: {
				'Content-Type': 'application/json',
				'Cache-Control': `max-age=${Math.floor((ttl || this.DEFAULT_TTL) / 1000)}`,
			},
		});

		await cache.put(cacheUrl, response);
	}

	/**
	 * Delete cached data by key
	 * @param key Cache key
	 */
	async delete(key: string): Promise<boolean> {
		const cache = await caches.open(this.CACHE_NAME);
		const cacheUrl = this.getCacheUrl(key);
		return await cache.delete(cacheUrl);
	}

	/**
	 * Get councils cache TTL
	 */
	getCouncilsTTL(): number {
		return this.COUNCILS_TTL;
	}

	/**
	 * Generate cache URL from key
	 * @param key Cache key
	 * @returns string Cache URL
	 */
	private getCacheUrl(key: string): string {
		return `https://cache.local/${encodeURIComponent(key)}`;
	}
}
