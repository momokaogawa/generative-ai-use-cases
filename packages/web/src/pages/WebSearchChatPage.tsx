// import React and other necessary libraries
import React, { useCallback, useEffect, useMemo, useState } from 'react';
// react router for information about currrent URL
import { useLocation, useParams } from 'react-router-dom';
import { create } from 'zustand';
import InputChatContent from '../components/InputChatContent';
import useChat from '../hooks/useChat';
import useChatList from '../hooks/useChatList';
import useWebSearchChat from '../hooks/useWebSearchChat';
import ChatMessage from '../components/ChatMessage';
import Select from '../components/Select';
import ScrollTopBottom from '../components/ScrollTopBottom';
import useFollow from '../hooks/useFollow';
import BedrockIcon from '../assets/bedrock.svg?react';
import { PiGlobe, PiPlus } from 'react-icons/pi';
import { MODELS } from '../hooks/useModel';
import { useTranslation } from 'react-i18next';

type StateType = {
  content: string;
  // function to set the content state
  setContent: (c: string) => void;
};
// I used original code from the useChatPageState.tsx
const useWebSearchChatPageState = create<StateType>((set) => {
  return {
    // original state is empty
    content: '',
    setContent: (s: string) => {
      // don't allow new line and replace context it as s 
      set(() => ({
        content: s,
      }));
    },
  };
});

const WebSearchChatPage: React.FC = () => {
  // trasnlation hook
  const { t } = useTranslation();
  // typing and typed content for the chat
  const { content, setContent } = useWebSearchChatPageState();
  // current URL path and params for the chatId
  const { pathname } = useLocation();
  // get the chatId from the URL params, if present
  const { chatId } = useParams();
  const { getModelId, setModelId, forceToStop } = useChat(pathname, chatId);
  const { postMessage, clear, loading, writing, messages, isEmpty } =
  // useWebSearchChat hook to manage the chat state and actions
    useWebSearchChat(pathname, chatId);
  const { getChatTitle } = useChatList();
  const { scrollableContainer, setFollowing } = useFollow();
  const { modelIds: availableModels, modelDisplayName } = MODELS;
  const modelId = getModelId();
  // original state and set state for to rewrite
  const [initialized, setInitialized] = useState(false);

  const title = useMemo(() => {
    if (chatId) {
      // if chatId is present, get the title from the chat history, or use the default title for web search chat
      return getChatTitle(chatId) || t('webSearchChat.title');
    }
    // if chatId is not present, use the default title for web search chat
    return t('webSearchChat.title');
  }, [chatId, getChatTitle, t]);

  useEffect(() => {
    // if the modelId is not set and there are available models, set the modelId to the first available model
    if (!initialized && !modelId && availableModels.length > 0) {
      setModelId(availableModels[0]);
      setInitialized(true);
    }
  }, [availableModels, modelId, initialized, setModelId]);
// reuseCallback hook to memoize the onSend function, which is called when the user sends a message
  const onSend = useCallback(() => {
    //bring the new content to the top, get postMessage function, and if user sends a message, set to empty
    setFollowing(true);
    postMessage(content);
    setContent('');
  }, [content, postMessage, setContent, setFollowing]);
// to reset, clear chat and history
  const onReset = useCallback(() => {
    clear();
    setContent('');
  }, [clear, setContent]);
// To stop, stop message generation and set writing to false
  const onStop = useCallback(() => {
    forceToStop();
  }, [forceToStop]);

  return (
    <>
      {/* Bottom padding is added only when the chat isn't empty */}
      {/* relative positioning is always kept */}
      <div className={`${!isEmpty ? 'screen:pb-48' : ''} relative`}>
        <div className="invisible my-0 flex h-0 items-center justify-center text-xl font-semibold lg:visible lg:my-5 lg:h-min print:visible print:my-5 print:h-min">
          {/* show page title or defealut title for chat */}
          {title}
        </div>

        <div className="mt-2 flex w-full items-end justify-center lg:mt-0 print:hidden">
          {/* component to select the model for chat */}
          {/* {value, label} is used to display the model name in the dropdown */}
          <Select
            value={modelId}
            onChange={setModelId}
            // available model are chosen
            options={availableModels.map((m) => {
              return { value: m, label: modelDisplayName(m) };
            })}
          />
        </div>

        {/* if the chat is empty, show the placeholder with the globe, plus, and bedrock icons */}
        {/* this is shows the original screen when the user first opens the web search chat page, before they send any messages */}
        {isEmpty && (
          <div className="relative flex h-[calc(100vh-9rem)] flex-col items-center justify-center">
            <div className="flex items-center gap-x-3">
              <PiGlobe className="text-[64px] text-gray-400" />
              <PiPlus className="text-2xl text-gray-400" />
              <BedrockIcon className="fill-gray-400" />
            </div>
          </div>
        )}

        {/* ref is used for HTML element from Javascript, to scroll to the bottom of the chat when new messages are added */}
        <div ref={scrollableContainer}>
          {messages.map((chat, idx) => (
            // react key is used to identify each message in the chat using index
            <div key={idx}>
              <ChatMessage
              // idx is number to identify message in chat
                idx={idx}
                // content of the message
                chatContent={chat}
                // loading is true when the message is being generated, and false when the message is complete
                // also idx is matching the last message in the chat
                // cursole is shown and feedback buttons are shown or hide
                loading={loading && idx === messages.length - 1}
              />
              <div className="w-full border-b border-gray-300"></div>
            </div>
          ))}
        </div>

        <div className="fixed right-4 top-[calc(50vh-2rem)] z-0 lg:right-8">
          {/* scroll to top and bottom (side)buttons */}
          <ScrollTopBottom />
        </div>

        <div className="fixed bottom-0 z-0 flex w-full items-end justify-center lg:pr-64 print:hidden">
          <InputChatContent
            content={content}
            // about sending button
            // AI is searching= deactivate, AI starts writing=activate, AI stops writing=activate
            disabled={loading && !writing}
            onChangeContent={setContent}
            onSend={() => {
              if (!loading) {
                // if the AI is not writing, send the message
                onSend();
              } else {
                // if the AI is writing, stop the message generation
                onStop();
              }
            }}
            onReset={onReset}
            // writing is true when the message is being generated, and false when the message is complete
            canStop={writing}
          />
        </div>
      </div>
    </>
  );
};

export default WebSearchChatPage;
