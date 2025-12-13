# GitHub Copilot Agents Configuration

## Project Overview

This is a Cloudflare Workers TypeScript project for querying the OpenStreetMap Overpass API by council area in Scotland.

**Project Structure:**
- `src/` - Worker backend code (TypeScript)
- `public/` - Static site files (HTML, CSS, JS)
- Cloudflare Workers platform for serverless execution

## Technical Stack

### Backend
- **Runtime:** Cloudflare Workers
- **Language:** TypeScript
- **API:** OpenStreetMap Overpass API
- **Caching:** Server-side caching using Cloudflare Workers Cache API or KV

### Frontend
- **Framework:** Bootstrap 5
- **Mapping:** Leaflet.js
- **Language:** Vanilla JavaScript (ES6+)
- **Styling:** Custom CSS in separate files

## Architecture Guidelines

### Backend (src/)

1. **Worker Structure**
   - Main worker file should handle routing and requests
   - Separate module for Overpass API queries
   - Implement server-side caching for API responses
   - Use TypeScript types for all data structures

2. **Overpass API Integration**
   - Create a dedicated service/class for Overpass queries
   - Cache council boundary data (fetched once on initialization or with long TTL)
   - Accept council name/ID as parameter for queries
   - Return properly typed JSON responses

3. **Caching Strategy**
   - Use Cloudflare Cache API or KV storage
   - Cache council boundaries data (rarely changes)
   - Implement TTL for dynamic query results
   - Add cache headers to responses

4. **API Endpoints**
   - `GET /api/councils` - Return list of Scottish councils with boundaries
   - `GET /api/query? council={name}` - Query Overpass API for specific council
   - Include proper error handling and CORS headers

### Frontend (public/)

1. **File Organization**
   - `public/index.html` - Main HTML file
   - `public/css/style.css` - Custom styles
   - `public/js/app.js` - Main application JavaScript
   - `public/js/map.js` - Leaflet map functionality (if needed)
   - NO inline CSS or JavaScript

2. **HTML Structure**
   - Include Bootstrap 5 CDN
   - Include Leaflet.js CDN (CSS and JS)
   - Link to custom CSS and JS files
   - Use semantic HTML5 elements

3. **UI Components**
   - Bootstrap dropdown/select for council selection
   - Leaflet map container
   - Loading indicators for API requests
   - Error message display area

4. **JavaScript Guidelines**
   - Use modern ES6+ syntax (async/await, arrow functions, etc.)
   - Fetch council list on page load
   - Populate dropdown dynamically
   - Handle map initialization and updates
   - Display query results on the map
   - Implement error handling for API failures

5. **Leaflet Integration**
   - Initialize map centered on Scotland
   - Display council boundaries as polygons/paths
   - Highlight selected council area
   - Show query results as markers or overlays
   - Include zoom controls and layer switching

## Scottish Councils Data

**Initial Query for Council Boundaries:**
```overpass
[out:json][timeout:25];

area["ISO3166-2"="GB-SCT"]["admin_level"="4"]->.searchArea;

relation
  ["admin_level"="6"]
  ["boundary"="administrative"]
  ["designation"="scottish_council"]
  (area.searchArea);

out geom;
```

This query should be executed by the backend to fetch and cache all Scottish council boundaries.

## Code Style Preferences

### TypeScript/JavaScript
- Use `const` and `let`, avoid `var`
- Prefer async/await over promises
- Use arrow functions where appropriate
- Add JSDoc comments for functions
- Type everything in TypeScript (no `any`)

### CSS
- Use CSS custom properties (variables) for theming
- Follow BEM naming convention where appropriate
- Keep Bootstrap overrides minimal and specific
- Mobile-first responsive design

### HTML
- Semantic HTML5 elements
- Accessible markup (ARIA labels where needed)
- No inline styles or scripts

## Development Workflow

1. **Backend First Approach**
   - Implement Worker routing
   - Set up Overpass API service
   - Implement caching layer
   - Test API endpoints

2. **Frontend Integration**
   - Create static HTML structure
   - Style with Bootstrap and custom CSS
   - Implement JavaScript for API consumption
   - Integrate Leaflet map
   - Connect council selector to map updates

## Security & Performance

- Validate all user inputs
- Implement rate limiting if possible
- Use appropriate cache TTLs
- Minimize API calls to Overpass (use cache)
- Optimize bundle sizes (use CDNs for libraries)
- Set proper CORS headers

## Example Use Case

1. User visits the site
2. Frontend loads and fetches list of councils from `/api/councils`
3. Dropdown is populated with council names
4. User selects a council (e.g., "Glasgow City")
5. Frontend requests `/api/query?council=Glasgow+City`
6. Backend checks cache, queries Overpass if needed, returns results
7. Frontend displays results on Leaflet map with council boundary highlighted

## Testing Considerations

- Test Worker endpoints locally with Wrangler
- Verify caching behavior
- Test error handling (API failures, network issues)
- Cross-browser testing for frontend
- Mobile responsiveness testing

## Deployment

- Deploy via Cloudflare Workers CLI (Wrangler)
- Configure environment variables if needed
- Set up custom domain if required
