import { WebSearchRequest, WebSearchResponse } from 'generative-ai-use-cases';
import { AxiosResponse } from 'axios';
import useHttp from './useHttp';

// API calls dedicated to the Web Search Chat feature.
// Hits an endpoint independent from the existing genU API (chat/predict, etc.).
const useWebSearchApi = () => {
  const http = useHttp();

  return {
    search: async (
      query: string
    ): Promise<AxiosResponse<WebSearchResponse>> => {
      return await http.api.get<WebSearchResponse>(
        `web-search?query=${encodeURIComponent(query)}`
      );
    },
  };
};

export default useWebSearchApi;

// Re-export the request type for convenience where needed
export type { WebSearchRequest };
