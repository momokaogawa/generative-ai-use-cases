export type HiddenUseCases = {
  generate?: boolean;
  summarize?: boolean;
  writer?: boolean;
  translate?: boolean;
  webContent?: boolean;
  webSearchChat?: boolean;
  image?: boolean;
  video?: boolean;
  videoAnalyzer?: boolean;
  diagram?: boolean;
  meetingMinutes?: boolean;
  voiceChat?: boolean;
  transcribe?: boolean;
};

export type HiddenUseCasesKeys = keyof HiddenUseCases;
