import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';

// Dedicated endpoint for the Web Search Chat feature.
// Implemented independently from the existing agentSearchTool.ts (used by the agent
// feature), specifically for this use case.

export type WebSearchResult = {
  title: string;
  url: string;
  snippet: string;
  // Only present when Tavily returns it; fine to leave as undefined otherwise
  publishedDate?: string;
};

const TAVILY_SEARCH_URL = 'https://api.tavily.com/search';

// Note: CORS is handled centrally by the Express app's cors() middleware
// (see api/index.ts), which enforces ALLOWED_ORIGINS. Do not set
// Access-Control-Allow-Origin here — it would override that restriction
// with a wildcard for this route.
const commonHeaders = {
  'Content-Type': 'application/json',
};

// Calls the Tavily Web Search API and reshapes the results into an easier-to-use form
const searchWithTavily = async (
  query: string,
  apiKey: string
): Promise<WebSearchResult[]> => {
  // API spec: https://docs.tavily.com/documentation/api-reference/endpoint/search
  const response = await fetch(TAVILY_SEARCH_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query,
      search_depth: 'basic',
      include_answer: false,
      include_images: false,
      include_raw_content: false,
      max_results: 5,
    }),
  });

  if (!response.ok) {
    throw new Error(`Tavily API returned status ${response.status}`);
  }

  const data = await response.json();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data.results ?? []).map((result: any) => ({
    title: result.title,
    url: result.url,
    snippet: result.content,
    publishedDate: result.published_date || undefined,
  }));
};

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const query = event?.queryStringParameters?.query;

    if (!query) {
      return {
        statusCode: 400,
        headers: commonHeaders,
        body: JSON.stringify({ message: 'query is missing' }),
      };
    }

    // API key dedicated to this feature; expected to be passed in as an env var from cdk.json etc.
    const apiKey = process.env.WEB_SEARCH_API_KEY || '';

    if (!apiKey) {
      return {
        statusCode: 500,
        headers: commonHeaders,
        body: JSON.stringify({
          message: 'Web search is not configured (missing API key)',
        }),
      };
    }

    const results = await searchWithTavily(query, apiKey);

    return {
      statusCode: 200,
      headers: commonHeaders,
      body: JSON.stringify({ results }),
    };
  } catch (error) {
    // If the search fails, return a response that is clearly identifiable as an error so
    // the frontend can reflect "cannot be confirmed from search results" in its answer
    console.log(error);
    return {
      statusCode: 500,
      headers: commonHeaders,
      body: JSON.stringify({ message: 'Web search failed' }),
    };
  }
};
