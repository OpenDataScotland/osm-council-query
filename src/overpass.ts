/**
 * Service for interacting with the OpenStreetMap Overpass API
 */

import type { Council, OverpassResponse, OverpassElement } from './types';

export class OverpassService {
	private readonly OVERPASS_API_URL = 'https://overpass-api.de/api/interpreter';
	private readonly TIMEOUT = 25;

	/**
	 * Query for all Scottish council boundaries
	 * @returns Promise<Council[]> Array of Scottish councils with boundary data
	 */
	async getScottishCouncils(): Promise<Council[]> {
		const query = `[out:json][timeout:${this.TIMEOUT}];
area["ISO3166-2"="GB-SCT"]["admin_level"="4"]->.searchArea;
relation["admin_level"="6"]["boundary"="administrative"](area.searchArea);
out geom;`;

		const response = await this.executeQuery(query);
		return this.parseCouncilsFromResponse(response);
	}

	/**
	 * Query Overpass API for specific council area
	 * @param councilName Name of the Scottish council
	 * @param customQuery Optional custom Overpass query (will be scoped to council area)
	 * @returns Promise<OverpassResponse> Raw Overpass response
	 */
	async queryByCouncil(councilName: string, customQuery?: string): Promise<OverpassResponse> {
		// First, get the council boundary to scope the query
		const councils = await this.getScottishCouncils();
		const council = councils.find(
			(c) => c.name.toLowerCase() === councilName.toLowerCase()
		);

		if (!council) {
			throw new Error(`Council not found: ${councilName}`);
		}

		// Use custom query or default to getting all nodes within council area
		const query = customQuery || this.getDefaultCouncilQuery(council.id);
		
		return await this.executeQuery(query);
	}

	/**
	 * Execute a query against the Overpass API
	 * @param query Overpass QL query string
	 * @returns Promise<OverpassResponse> Parsed JSON response
	 */
	private async executeQuery(query: string): Promise<OverpassResponse> {
		console.log('Executing Overpass query:', query);
		
		const response = await fetch(this.OVERPASS_API_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded',
			},
			body: `data=${encodeURIComponent(query.trim())}`,
		});

		console.log('Overpass response status:', response.status);
		console.log('Overpass response headers:', Object.fromEntries(response.headers.entries()));

		if (!response.ok) {
			const errorText = await response.text();
			console.error('Overpass API error response:', errorText);
			throw new Error(`Overpass API error: ${response.status} ${response.statusText} - ${errorText}`);
		}

		const jsonResponse = await response.json();
		console.log('Overpass response elements count:', jsonResponse.elements?.length || 0);
		console.log('First element sample:', jsonResponse.elements?.[0]);
		
		return jsonResponse;
	}

	/**
	 * Parse Overpass response into Council objects
	 * @param response Raw Overpass API response
	 * @returns Council[] Array of parsed councils
	 */
	private parseCouncilsFromResponse(response: OverpassResponse): Council[] {
		return response.elements
			.filter((element: OverpassElement) => element.type === 'relation')
			.map((element: OverpassElement) => ({
				id: element.id,
				name: element.tags?.name || 'Unknown',
				type: element.type,
				tags: element.tags || {},
				bounds: element.bounds || {
					minlat: 0,
					minlon: 0,
					maxlat: 0,
					maxlon: 0,
				},
				geometry: element.members?.map((member) => ({
					type: member.type as 'way' | 'node',
					id: member.ref,
					lat: member.lat,
					lon: member.lon,
					role: member.role,
					geometry: member.geometry,
				})) || [],
			}));
	}

	/**
	 * Generate a default query for a council area
	 * @param councilId OSM relation ID of the council
	 * @returns string Overpass QL query
	 */
	private getDefaultCouncilQuery(councilId: number): string {
		return `
			[out:json][timeout:${this.TIMEOUT}];
			area(${councilId + 3600000000})->.councilArea;
			(
				node(area.councilArea);
				way(area.councilArea);
				relation(area.councilArea);
			);
			out center;
		`;
	}
}
