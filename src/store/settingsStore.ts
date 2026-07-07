import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AISettings } from '@/types/log.types';

interface SettingsState {
  aiSettings: AISettings;
  theme: 'dark'; // only dark for now
  showRawLogs: boolean;
  autoAnalyze: boolean;

  setAISettings: (s: Partial<AISettings>) => void;
  setShowRawLogs: (v: boolean) => void;
  setAutoAnalyze: (v: boolean) => void;
}

const DEFAULT_SETTINGS: AISettings = {
  provider: 'gemini',
  geminiApiKey: '',
  openaiApiKey: '',
  model: 'gemini-1.5-flash',
  useProxy: false,
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      aiSettings: DEFAULT_SETTINGS,
      theme: 'dark',
      showRawLogs: false,
      autoAnalyze: false,

      setAISettings: (s) =>
        set((state) => ({
          aiSettings: { ...state.aiSettings, ...s },
        })),

      setShowRawLogs: (v) => set({ showRawLogs: v }),
      setAutoAnalyze: (v) => set({ autoAnalyze: v }),
    }),
    {
      name: 'log-insight-settings',
      // Don't persist API keys in plaintext for production; fine for local dev
      partialize: (state) => ({
        aiSettings: state.aiSettings,
        showRawLogs: state.showRawLogs,
        autoAnalyze: state.autoAnalyze,
      }),
    }
  )
);
