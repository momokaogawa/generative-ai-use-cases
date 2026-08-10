import { useMemo } from 'react';
// import existing hooks for chat, chat API, and web search API
import useChat from './useChat';
import useChatApi from './useChatApi';
// import all the necessary types from genu
import useWebSearchApi from './useWebSearchApi';
import { ShownMessage, WebSearchResult } from 'generative-ai-use-cases';
import { findModelByModelId } from './useModel';
import { getPrompter } from '../prompts';
import { useTranslation } from 'react-i18next';

// {t} is used for internationalization, to translate the text in the UI based on the user's language preference. 
// id: the page path (used as the key for a new chat with no history yet)
// chatId: the conversation ID when resuming from chat history (if present, useChat automatically restores the past messages)
const useWebSearchChat = (id: string, chatId?: string) => {
  const { t } = useTranslation();

  const {
    getModelId,
    // current messages in the chat
    messages,
    // function to send a message to the chat
    postChat,
    clear,
    // loading and writing states for the chat
    loading,
    writing,
    // function to set the loading state
    setLoading,
    updateSystemContext,
    popMessage,
    pushMessage,
    isEmpty,
    // useChat hook includes everythingto manage chat
  } = useChat(id, chatId);

  // current modelID(claude sonnet, gpt-4, etc.) used for the chat
  const modelId = getModelId();
  // get search function from useWebSearchApi hook to call the web search API with a query string
  const { search } = useWebSearchApi();
  // get predict function from useChatApi hook to call the chat API with a query string(tomake search query from bedrock)
  const { predict } = useChatApi();
  // use multiple prompts for different models,
  const prompter = useMemo(() => {
    return getPrompter(modelId);
  }, [modelId]);

  return {
    isEmpty,
    clear,
    loading,
    writing,
    messages,
    // content is current input from user, postMessage is the function to send a message to the chat
    postMessage: async (content: string) => {
      const model = findModelByModelId(modelId);

      if (!model) {
        // if couldn't find the model, log an error and return
        console.error(`model not found for ${modelId}`);
        return;
      }
// save the previous user queries to use as context for generating a new search query
      const prevQueries = messages
        .filter((m) => m.role === 'user')
        // choose context from queries to generate a new search query
        .map((m) => m.content);

      // Show a dedicated indicator message while the web search is running
      //which message is on goiong
      // push message to chat that user send
      // add fake message to chat that assistant is searching
      setLoading(true);
      pushMessage('user', content);
      pushMessage('assistant', t('webSearchChat.searching'));

      // 1. Have the LLM generate a search query from the user's input
      // 1st challenge to call AI 
      let query = '';
      try {
        query = await predict({
          model: model,
          messages: [
            {
              role: 'user',
              // promptType: 'GENERATE_QUERY' is used to generate a search query from the user's input and previous queries
              content: prompter.webSearchPrompt({
                promptType: 'GENERATE_QUERY',
                // its gonna be preveious queries and current content to generate a new search query
                searchQueries: [...prevQueries, content],
              }),
            },
          ],
          id: id,
        });
        // if it fails to generate a search query, log an error and return
        // popMessage will be null and pushMessage will be error message to the chat that the search failed
      } catch (error) {
        console.error(error);
        popMessage();
        pushMessage('assistant', t('webSearchChat.errorSearch'));
        setLoading(false);
        return;
      }

      // 2. Call the Tavily API with the generated query
      //prepare with empty array to store the search results
      let results: WebSearchResult[] = [];
      try {
        // waiting for response from Tavily, search(query) is response from tavilyAPI
        const searchResponse = await search(query);
        // if the response is null, return an empty array
        // or return results from data(title, url, snippet, publishedDate) from the response
        results = searchResponse.data.results ?? [];
      } catch (error) {
        console.error(error);
        popMessage();
        pushMessage('assistant', t('webSearchChat.errorSearch'));
        setLoading(false);
        return;
      }
      // how many elements in the results array, if its 0, push message its 0
      if (results.length === 0) {
        popMessage();
        pushMessage('assistant', t('webSearchChat.noResults'));
        setLoading(false);
        return;
      }

      // 3. Set the search results as the system context
      // save the search results to the SYSTEM_CONTEXT, which will be used to generate the final answer
      updateSystemContext(
        prompter.webSearchPrompt({
          promptType: 'SYSTEM_CONTEXT',
          searchResults: results,
        })
      );

      // Clear the indicator message, then run the normal chat-send flow since the system context is now set
      popMessage();
      popMessage();
      postChat(
        // question that user asked
        content,
        // don't ignore the system context, so that the final answer can be generated based on the search results
        false,
        (messages: ShownMessage[]) => {
          // remove the footnotes from the message content, which are in the format of [^0], [^1], etc.
          return messages.map((message) => ({
            ...message,
            content: message.content
              // Footnote definitions only exist for SourceIds that were actually
              // cited, so the block may start at [^0]:, [^1]:, etc. depending on
              // which sources the model referenced. Match any footnote number.
              .replace(/\[\^\d+\]:[\s\S]*/s, '')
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
