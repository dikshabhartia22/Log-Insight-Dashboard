import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, X, Eye, EyeOff, Key, Save } from 'lucide-react';
import { useSettingsStore } from '@/store/settingsStore';

export function SettingsPanel() {
  const [open, setOpen] = useState(false);
  const { aiSettings, setAISettings, showRawLogs, setShowRawLogs, autoAnalyze, setAutoAnalyze } = useSettingsStore();

  const [localKeys, setLocalKeys] = useState({
    gemini: aiSettings.geminiApiKey,
    openai: aiSettings.openaiApiKey,
  });
  const [showKeys, setShowKeys] = useState({ gemini: false, openai: false });

  const save = () => {
    setAISettings({ geminiApiKey: localKeys.gemini, openaiApiKey: localKeys.openai });
    setOpen(false);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="btn-secondary h-9 w-9 justify-center p-0"
        title="Settings"
      >
        <Settings size={16} />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, x: 64 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 64 }}
              className="fixed right-0 top-0 z-50 flex flex-col w-full max-w-sm shadow-2xl"
              style={{ background: '#0f0f1a', borderLeft: '1px solid rgba(255,255,255,0.08)', height: '100dvh', overflowY: 'auto' }}
            >
              <div className="p-5">
                <div className="mb-6 flex items-center justify-between">
                  <h2 className="font-semibold text-white">Settings</h2>
                  <button onClick={() => setOpen(false)} className="btn-secondary h-8 w-8 justify-center p-0">
                    <X size={14} />
                  </button>
                </div>

                {/* AI Provider */}
                <section className="mb-6">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/30">
                    AI Provider
                  </h3>
                  <div className="mb-3 flex gap-2">
                    {(['gemini', 'openai'] as const).map((p) => (
                      <button
                        key={p}
                        onClick={() => setAISettings({ provider: p })}
                        className={`flex-1 rounded-lg border py-2 text-sm font-medium transition-all ${
                          aiSettings.provider === p
                            ? 'border-brand-500/40 bg-brand-950/40 text-brand-300'
                            : 'border-white/8 bg-white/4 text-white/40 hover:text-white/70'
                        }`}
                      >
                        {p === 'gemini' ? '✦ Gemini' : '⬡ OpenAI'}
                      </button>
                    ))}
                  </div>

                  {/* Gemini Key */}
                  <div className="mb-3">
                    <label className="mb-1.5 block text-xs font-medium text-white/50">
                      <Key size={10} className="mr-1 inline" />
                      Gemini API Key
                    </label>
                    <div className="relative">
                      <input
                        type={showKeys.gemini ? 'text' : 'password'}
                        value={localKeys.gemini}
                        onChange={(e) => setLocalKeys((s) => ({ ...s, gemini: e.target.value }))}
                        placeholder="AIza..."
                        className="input-field pr-9 font-mono text-xs"
                      />
                      <button
                        onClick={() => setShowKeys((s) => ({ ...s, gemini: !s.gemini }))}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60"
                      >
                        {showKeys.gemini ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                    </div>
                  </div>

                  {/* OpenAI Key */}
                  <div className="mb-3">
                    <label className="mb-1.5 block text-xs font-medium text-white/50">
                      <Key size={10} className="mr-1 inline" />
                      OpenAI API Key
                    </label>
                    <div className="relative">
                      <input
                        type={showKeys.openai ? 'text' : 'password'}
                        value={localKeys.openai}
                        onChange={(e) => setLocalKeys((s) => ({ ...s, openai: e.target.value }))}
                        placeholder="sk-..."
                        className="input-field pr-9 font-mono text-xs"
                      />
                      <button
                        onClick={() => setShowKeys((s) => ({ ...s, openai: !s.openai }))}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60"
                      >
                        {showKeys.openai ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                    </div>
                  </div>

                  {/* Model */}
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-white/50">Model</label>
                    <select
                      value={aiSettings.model}
                      onChange={(e) => setAISettings({ model: e.target.value })}
                      className="input-field text-xs"
                    >
                      {aiSettings.provider === 'gemini' ? (
                        <>
                          <option value="gemini-1.5-flash">gemini-1.5-flash (fast)</option>
                          <option value="gemini-1.5-pro">gemini-1.5-pro (best)</option>
                          <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                        </>
                      ) : (
                        <>
                          <option value="gpt-4o-mini">gpt-4o-mini (fast)</option>
                          <option value="gpt-4o">gpt-4o (best)</option>
                          <option value="gpt-3.5-turbo">gpt-3.5-turbo</option>
                        </>
                      )}
                    </select>
                  </div>
                </section>

                {/* Display */}
                <section className="mb-6">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/30">
                    Display
                  </h3>
                  <Toggle
                    label="Show Raw Logs"
                    description="Display original log lines in error cards"
                    checked={showRawLogs}
                    onChange={setShowRawLogs}
                  />
                  <Toggle
                    label="Auto-Analyze"
                    description="Automatically run AI analysis after upload"
                    checked={autoAnalyze}
                    onChange={setAutoAnalyze}
                  />
                </section>

                {/* Privacy note */}
                <div className="mb-6 rounded-lg border border-severity-low/20 bg-severity-low/5 p-3 text-xs text-severity-low/70">
                  🔒 Your log data stays on-device. API keys are stored only in your browser's localStorage and never sent to our servers.
                </div>

                <button onClick={save} className="btn-primary w-full justify-center">
                  <Save size={14} />
                  Save Settings
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="mb-3 flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-white/70">{label}</p>
        <p className="text-xs text-white/30">{description}</p>
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 flex-shrink-0 rounded-full transition-colors duration-200 ${
          checked ? 'bg-brand-500' : 'bg-white/10'
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all duration-200 ${
            checked ? 'left-4.5' : 'left-0.5'
          }`}
          style={{ left: checked ? '18px' : '2px' }}
        />
      </button>
    </div>
  );
}
