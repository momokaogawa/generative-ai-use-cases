// import the request and response types from generative-ai-use-cases
// import for the http client and axios response type
// wrap the http client with the useHttp hook

import { WebSearchRequest, WebSearchResponse } from 'generative-ai-use-cases';
import { AxiosResponse } from 'axios';
import useHttp from './useHttp';

// API calls dedicated to the Web Search Chat feature.
// import from useHttp to make the API calls to the backend (lambda) for the web search feature
// Hits an endpoint independent from the existing genU API (chat/predict, etc.).
const useWebSearchApi = () => {
  const http = useHttp();

  return {
    // search function to call the web search API with the query string
    search: async (
      query: string
    ): Promise<AxiosResponse<WebSearchResponse>> => {
      return await http.api.get<WebSearchResponse>(
        // encode the query string to be used in the URL(for example japanese characters)
        `web-search?query=${encodeURIComponent(query)}`
      );
    },
  };
};

// main file is useWebSearchApi.ts, which is a hook that provides a search function to call the web search API with a query string. It uses the useHttp hook to make the API calls to the backend (lambda) for the web search feature. The search function returns a promise that resolves to an AxiosResponse containing the WebSearchResponse type.
export default useWebSearchApi;

// Re-export the request type for convenience where needed
export type { WebSearchRequest };
