import { useMemo } from 'react';
import useChat from './useChat';
import useChatApi from './useChatApi';
import useWebSearchApi from './useWebSearchApi';
import { ShownMessage, WebSearchResult } from 'generative-ai-use-cases';
import { findModelByModelId } from './useModel';
import { getPrompter } from '../prompts';
import { useTranslation } from 'react-i18next';

// Hook dedicated to the Web Search Chat feature.
// Follows the same flow as the existing useRag.ts (Kendra version) — "search, then set the
// evidence as system context, then send as a normal chat message" — but swaps the search
// backend for the Tavily Web Search API (useWebSearchApi).
// id: the page path (used as the key for a new chat with no history yet)
// chatId: the conversation ID when resuming from chat history (if present, useChat
// automatically restores the past messages)
const useWebSearchChat = (id: string, chatId?: string) => {
  const { t } = useTranslation();

  const {
    getModelId,
    messages,
    postChat,
    clear,
    loading,
    writing,
    setLoading,
    updateSystemContext,
    popMessage,
    pushMessage,
    isEmpty,
  } = useChat(id, chatId);

  const modelId = getModelId();
  const { search } = useWebSearchApi();
  const { predict } = useChatApi();
  const prompter = useMemo(() => {
    return getPrompter(modelId);
  }, [modelId]);

  return {
    isEmpty,
    clear,
    loading,
    writing,
    messages,
    postMessage: async (content: string) => {
      const model = findModelByModelId(modelId);

      if (!model) {
        console.error(`model not found for ${modelId}`);
        return;
      }

      const prevQueries = messages
        .filter((m) => m.role === 'user')
        .map((m) => m.content);

      // Show a dedicated indicator message while the web search is running
      setLoading(true);
      pushMessage('user', content);
      pushMessage('assistant', t('webSearchChat.searching'));

      // 1. Have the LLM generate a search query from the user's input
      let query = '';
      try {
        query = await predict({
          model: model,
          messages: [
            {
              role: 'user',
              content: prompter.webSearchPrompt({
                promptType: 'GENERATE_QUERY',
                searchQueries: [...prevQueries, content],
              }),
            },
          ],
          id: id,
        });
      } catch (error) {
        console.error(error);
        popMessage();
        pushMessage('assistant', t('webSearchChat.errorSearch'));
        setLoading(false);
        return;
      }

      // 2. Call the Tavily Web Search API with the generated query
      let results: WebSearchResult[] = [];
      try {
        const searchResponse = await search(query);
        results = searchResponse.data.results ?? [];
      } catch (error) {
        console.error(error);
        popMessage();
        pushMessage('assistant', t('webSearchChat.errorSearch'));
        setLoading(false);
        return;
      }

      if (results.length === 0) {
        popMessage();
        pushMessage('assistant', t('webSearchChat.noResults'));
        setLoading(false);
        return;
      }

      // 3. Set the search results as the system context
      updateSystemContext(
        prompter.webSearchPrompt({
          promptType: 'SYSTEM_CONTEXT',
          searchResults: results,
        })
      );

      // Clear the indicator message, then run the normal chat-send flow
      popMessage();
      popMessage();
      postChat(
        content,
        false,
        (messages: ShownMessage[]) => {
          // Citation numbers (footnotes) are reattached every time, so strip them first
          return messages.map((message) => ({
            ...message,
            content: message.content
              .replace(/\[\^0\]:[\s\S]*/s, '')
              .replace(/\[\^(\d+)\]/g, '')
              .trim(),
          }));
        },
        (message: string) => {
          // After the answer is generated, append the references (number, title, and URL)
          const footnote = results
            .map((item, idx) => {
              if (!message.includes(`[^${idx}]`)) {
                return '';
              }
              const dateLabel = item.publishedDate
                ? `${item.publishedDate} `
                : '';
              return `[^${idx}]: ${dateLabel}[${item.title}](${item.url})`;
            })
            .filter((x) => x)
            .join('\n');
          return footnote ? `${message}\n\n${footnote}` : message;
        }
      );
    },
  };
};

export default useWebSearchChat;
