/**
 * TypeScript type definitions for the OSM Council Query application
 */

/**
 * Represents a Scottish council with boundary data
 */
export interface Council {
	id: number;
	name: string;
	type: string;
	tags: {
		name: string;
		'name:gd'?: string;
		boundary: string;
		admin_level: string;
		designation?: string;
		ref?: string;
		[key: string]: string | undefined;
	};
	bounds: {
		minlat: number;
		minlon: number;
		maxlat: number;
		maxlon: number;
	};
	geometry: CouncilGeometry[];
}

/**
 * Geometry data for council boundaries
 */
export interface CouncilGeometry {
	type: 'way' | 'node';
	id: number;
	lat?: number;
	lon?: number;
	role: string;
	geometry?: Array<{
		lat: number;
		lon: number;
	}>;
}

/**
 * Response from the Overpass API
 */
export interface OverpassResponse {
	version: number;
	generator: string;
	osm3s: {
		timestamp_osm_base: string;
		copyright: string;
	};
	elements: OverpassElement[];
}

/**
 * Individual element in Overpass response
 */
export interface OverpassElement {
	type: string;
	id: number;
	bounds?: {
		minlat: number;
		minlon: number;
		maxlat: number;
		maxlon: number;
	};
	members?: Array<{
		type: string;
		ref: number;
		role: string;
		lat?: number;
		lon?: number;
		geometry?: Array<{
			lat: number;
			lon: number;
		}>;
	}>;
	tags?: Record<string, string>;
}

/**
 * Cache entry with TTL
 */
export interface CacheEntry<T> {
	data: T;
	timestamp: number;
	ttl: number;
}

/**
 * Query parameters for council-specific queries
 */
export interface CouncilQueryParams {
	council: string;
	query?: string;
}

/**
 * Error response structure
 */
export interface ErrorResponse {
	error: string;
	message: string;
	status: number;
}
