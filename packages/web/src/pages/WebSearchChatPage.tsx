import React, { useCallback, useMemo, useState } from 'react';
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
  setContent: (c: string) => void;
};

const useWebSearchChatPageState = create<StateType>((set) => {
  return {
    content: '',
    setContent: (s: string) => {
      set(() => ({
        content: s,
      }));
    },
  };
});

const WebSearchChatPage: React.FC = () => {
  const { t } = useTranslation();
  const { content, setContent } = useWebSearchChatPageState();
  const { pathname } = useLocation();
  const { chatId } = useParams();
  const { getModelId, setModelId, forceToStop } = useChat(pathname, chatId);
  const { postMessage, clear, loading, writing, messages, isEmpty } =
    useWebSearchChat(pathname, chatId);
  const { getChatTitle } = useChatList();
  const { scrollableContainer, setFollowing } = useFollow();
  const { modelIds: availableModels, modelDisplayName } = MODELS;
  const modelId = getModelId();
  const [initialized, setInitialized] = useState(false);

  const title = useMemo(() => {
    if (chatId) {
      return getChatTitle(chatId) || t('webSearchChat.title');
    }
    return t('webSearchChat.title');
  }, [chatId, getChatTitle, t]);

  useMemo(() => {
    if (!initialized && !modelId && availableModels.length > 0) {
      setModelId(availableModels[0]);
      setInitialized(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availableModels, modelId]);

  const onSend = useCallback(() => {
    setFollowing(true);
    postMessage(content);
    setContent('');
  }, [content, postMessage, setContent, setFollowing]);

  const onReset = useCallback(() => {
    clear();
    setContent('');
  }, [clear, setContent]);

  const onStop = useCallback(() => {
    forceToStop();
  }, [forceToStop]);

  return (
    <>
      <div className={`${!isEmpty ? 'screen:pb-48' : ''} relative`}>
        <div className="invisible my-0 flex h-0 items-center justify-center text-xl font-semibold lg:visible lg:my-5 lg:h-min print:visible print:my-5 print:h-min">
          {title}
        </div>

        <div className="mt-2 flex w-full items-end justify-center lg:mt-0 print:hidden">
          <Select
            value={modelId}
            onChange={setModelId}
            options={availableModels.map((m) => {
              return { value: m, label: modelDisplayName(m) };
            })}
          />
        </div>

        {isEmpty && (
          <div className="relative flex h-[calc(100vh-9rem)] flex-col items-center justify-center">
            <div className="flex items-center gap-x-3">
              <PiGlobe className="text-[64px] text-gray-400" />
              <PiPlus className="text-2xl text-gray-400" />
              <BedrockIcon className="fill-gray-400" />
            </div>
          </div>
        )}

        <div ref={scrollableContainer}>
          {messages.map((chat, idx) => (
            <div key={idx}>
              <ChatMessage
                idx={idx}
                chatContent={chat}
                loading={loading && idx === messages.length - 1}
              />
              <div className="w-full border-b border-gray-300"></div>
            </div>
          ))}
        </div>

        <div className="fixed right-4 top-[calc(50vh-2rem)] z-0 lg:right-8">
          <ScrollTopBottom />
        </div>

        <div className="fixed bottom-0 z-0 flex w-full items-end justify-center lg:pr-64 print:hidden">
          <InputChatContent
            content={content}
            disabled={loading && !writing}
            onChangeContent={setContent}
            onSend={() => {
              if (!loading) {
                onSend();
              } else {
                onStop();
              }
            }}
            onReset={onReset}
            canStop={writing}
          />
        </div>
      </div>
    </>
  );
};

export default WebSearchChatPage;
