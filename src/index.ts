/**
 * Cloudflare Worker for OSM Council Query
 * 
 * API Endpoints:
 * - GET /api/councils - Returns list of Scottish councils with boundaries
 * - GET /api/query?council={name} - Query Overpass API for specific council
 */

import { OverpassService } from './overpass';
import { CacheService } from './cache';
import type { Council, ErrorResponse } from './types';

export default {
	async fetch(request, env, ctx): Promise<Response> {
		const url = new URL(request.url);
		const overpassService = new OverpassService();
		const cacheService = new CacheService();

		// CORS headers
		const corsHeaders = {
			'Access-Control-Allow-Origin': '*',
			'Access-Control-Allow-Methods': 'GET, OPTIONS',
			'Access-Control-Allow-Headers': 'Content-Type',
		};

		// Handle CORS preflight
		if (request.method === 'OPTIONS') {
			return new Response(null, { headers: corsHeaders });
		}

		try {
			switch (url.pathname) {
				case '/api/councils':
					return await handleGetCouncils(overpassService, cacheService, corsHeaders);

				case '/api/query':
					return await handleQuery(url, overpassService, cacheService, corsHeaders);

				default:
					// Return 404 for API routes, otherwise let static assets be served
					if (url.pathname.startsWith('/api/')) {
						return jsonResponse(
							{ error: 'Not Found', message: 'API endpoint not found', status: 404 },
							404,
							corsHeaders
						);
					}
					return new Response('Not Found', { status: 404 });
			}
		} catch (error) {
			return handleError(error, corsHeaders);
		}
	},
} satisfies ExportedHandler<Env>;

/**
 * Handle GET /api/councils request
 */
async function handleGetCouncils(
	overpassService: OverpassService,
	cacheService: CacheService,
	corsHeaders: Record<string, string>
): Promise<Response> {
	const cacheKey = 'councils:all';

	// Try to get from cache
	const cached = await cacheService.get<Council[]>(cacheKey);
	if (cached) {
		return jsonResponse(cached, 200, {
			...corsHeaders,
			'X-Cache': 'HIT',
		});
	}

	// Fetch from Overpass API
	const councils = await overpassService.getScottishCouncils();

	// Cache the result with long TTL (councils rarely change)
	await cacheService.set(cacheKey, councils, cacheService.getCouncilsTTL());

	return jsonResponse(councils, 200, {
		...corsHeaders,
		'X-Cache': 'MISS',
	});
}

/**
 * Handle GET /api/query?council={name} request
 */
async function handleQuery(
	url: URL,
	overpassService: OverpassService,
	cacheService: CacheService,
	corsHeaders: Record<string, string>
): Promise<Response> {
	const councilName = url.searchParams.get('council');
	const customQuery = url.searchParams.get('query');

	if (!councilName) {
		return jsonResponse(
			{
				error: 'Bad Request',
				message: 'Missing required parameter: council',
				status: 400,
			},
			400,
			corsHeaders
		);
	}

	// Create cache key based on query parameters
	const cacheKey = `query:${councilName}:${customQuery || 'default'}`;

	// Try to get from cache
	const cached = await cacheService.get(cacheKey);
	if (cached) {
		return jsonResponse(cached, 200, {
			...corsHeaders,
			'X-Cache': 'HIT',
		});
	}

	// Query Overpass API
	const result = await overpassService.queryByCouncil(councilName, customQuery || undefined);

	// Cache the result
	await cacheService.set(cacheKey, result);

	return jsonResponse(result, 200, {
		...corsHeaders,
		'X-Cache': 'MISS',
	});
}

/**
 * Create JSON response with headers
 */
function jsonResponse(
	data: unknown,
	status: number,
	headers: Record<string, string>
): Response {
	return new Response(JSON.stringify(data, null, 2), {
		status,
		headers: {
			'Content-Type': 'application/json',
			...headers,
		},
	});
}

/**
 * Handle errors and return appropriate response
 */
function handleError(error: unknown, corsHeaders: Record<string, string>): Response {
	console.error('Worker error:', error);

	const errorResponse: ErrorResponse = {
		error: 'Internal Server Error',
		message: error instanceof Error ? error.message : 'An unexpected error occurred',
		status: 500,
	};

	// Handle specific error types
	if (error instanceof Error) {
		if (error.message.includes('Council not found')) {
			errorResponse.error = 'Not Found';
			errorResponse.status = 404;
		} else if (error.message.includes('Overpass API error')) {
			errorResponse.error = 'Bad Gateway';
			errorResponse.status = 502;
		}
	}

	return jsonResponse(errorResponse, errorResponse.status, corsHeaders);
}
