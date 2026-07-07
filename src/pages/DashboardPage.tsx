import { useState, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Loader2, Search, Filter, X, Layers } from 'lucide-react';
import { FileUploadZone } from '@/features/upload/FileUploadZone';
import { MetricsGrid } from '@/features/dashboard/MetricsGrid';
import { ErrorTimeline } from '@/features/dashboard/ErrorTimeline';
import { SeverityBreakdown } from '@/features/dashboard/SeverityBreakdown';
import { ErrorCard } from '@/features/dashboard/ErrorCard';
import { useLogStore } from '@/store/logStore';
import { useSettingsStore } from '@/store/settingsStore';
import { analyzeErrorGroup } from '@/features/analysis/AnalysisService';
import type { Severity } from '@/types/log.types';

const SEVERITY_OPTIONS: Severity[] = ['critical', 'high', 'medium', 'low', 'info'];

export function DashboardPage() {
  const errorGroups = useLogStore((s) => s.errorGroups);
  const filters = useLogStore((s) => s.filters);
  const isAnalyzing = useLogStore((s) => s.isAnalyzing);
  const analysisProgress = useLogStore((s) => s.analysisProgress);
  const setFilter = useLogStore((s) => s.setFilter);
  const setIsAnalyzing = useLogStore((s) => s.setIsAnalyzing);
  const setAnalysisProgress = useLogStore((s) => s.setAnalysisProgress);
  const updateErrorGroup = useLogStore((s) => s.updateErrorGroup);

  const { aiSettings, showRawLogs, autoAnalyze } = useSettingsStore();

  const filteredGroups = useMemo(() => {
    return errorGroups.filter((g) => {
      if (!filters.severity.includes(g.severity)) return false;
      if (filters.sourceFile && !g.sourceFiles.includes(filters.sourceFile)) return false;
      if (
        filters.searchQuery &&
        !g.title.toLowerCase().includes(filters.searchQuery.toLowerCase()) &&
        !g.template.toLowerCase().includes(filters.searchQuery.toLowerCase())
      )
        return false;
      return true;
    });
  }, [errorGroups, filters]);

  const abortRef = useRef<AbortController | null>(null);
  const hasEntries = useLogStore((s) => s.entries.length > 0);
  const [showFilters, setShowFilters] = useState(false);


  const handleAnalyzeGroup = useCallback(
    async (groupId: string) => {
      const group = useLogStore.getState().errorGroups.find((g) => g.id === groupId);
      if (!group) return;

      updateErrorGroup(groupId, { analyzing: true });
      try {
        const analysis = await analyzeErrorGroup(group, aiSettings);
        updateErrorGroup(groupId, { analysis, analyzing: false });
      } catch (err) {
        updateErrorGroup(groupId, { analyzing: false });
        console.error('Analysis failed:', err);
      }
    },
    [aiSettings, updateErrorGroup]
  );

  const handleAnalyzeAll = useCallback(async () => {
    const groups = useLogStore.getState().errorGroups.filter((g) => g.severity !== 'info' && g.severity !== 'low');
    if (!groups.length) return;

    abortRef.current = new AbortController();
    setIsAnalyzing(true);
    setAnalysisProgress(0);

    for (let i = 0; i < groups.length; i++) {
      if (abortRef.current.signal.aborted) break;
      const g = groups[i];
      updateErrorGroup(g.id, { analyzing: true });
      setAnalysisProgress(Math.round((i / groups.length) * 100));
      try {
        const analysis = await analyzeErrorGroup(g, aiSettings);
        updateErrorGroup(g.id, { analysis, analyzing: false });
      } catch (err) {
        console.error(`Analysis failed for group ${g.id}:`, err);
        updateErrorGroup(g.id, { analyzing: false });
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    setAnalysisProgress(100);
    setIsAnalyzing(false);
  }, [aiSettings, updateErrorGroup, setIsAnalyzing, setAnalysisProgress]);


  const toggleSeverityFilter = (s: Severity) => {
    const current = filters.severity;
    const next = current.includes(s) ? current.filter((x) => x !== s) : [...current, s];
    if (next.length > 0) setFilter({ severity: next });
  };

  return (
    <div className="min-h-screen grid-bg">
      <div className="mx-auto max-w-screen-2xl px-5 py-6 space-y-6">

        {/* Upload Zone — always shown until entries loaded */}
        <AnimatePresence>
          {!hasEntries && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
            >
              {/* Hero */}
              <div className="mb-8 text-center">
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-500/20 bg-brand-950/30 px-4 py-1.5"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-400 animate-pulse" />
                  <span className="text-xs font-medium text-brand-300">AI-Powered Log Analysis</span>
                </motion.div>
                <h1 className="mb-3 text-4xl font-bold tracking-tight text-white">
                  Turn raw logs into{' '}
                  <span className="text-gradient">actionable insights</span>
                </h1>
                <p className="mx-auto max-w-xl text-sm text-white/40">
                  Upload log files in 25+ formats. AI groups similar errors, explains root causes,
                  and suggests step-by-step solutions — all processed on-device.
                </p>
              </div>
              <div className="mx-auto max-w-2xl">
                <FileUploadZone />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dashboard — shown after entries loaded */}
        <AnimatePresence>
          {hasEntries && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-5"
            >
              {/* Upload more (collapsed) */}
              <details className="glass-card p-4">
                <summary className="cursor-pointer text-sm font-medium text-white/60 hover:text-white/80">
                  + Upload more files
                </summary>
                <div className="mt-4">
                  <FileUploadZone />
                </div>
              </details>

              {/* Metrics */}
              <MetricsGrid />

              {/* Charts Row */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="lg:col-span-2">
                  <ErrorTimeline />
                </div>
                <SeverityBreakdown />
              </div>

              {/* Error Groups */}
              <div className="space-y-3">
                {/* Toolbar */}
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-semibold text-white">
                    Error Groups
                    <span className="ml-2 text-sm font-normal text-white/30">
                      ({filteredGroups.length} of {errorGroups.length})
                    </span>
                  </h2>

                  <div className="ml-auto flex items-center gap-2">
                    {/* Search */}
                    <div className="relative">
                      <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/30" />
                      <input
                        type="text"
                        placeholder="Search errors…"
                        value={filters.searchQuery}
                        onChange={(e) => setFilter({ searchQuery: e.target.value })}
                        className="input-field h-8 pl-8 pr-3 text-xs w-48"
                      />
                      {filters.searchQuery && (
                        <button
                          onClick={() => setFilter({ searchQuery: '' })}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60"
                        >
                          <X size={11} />
                        </button>
                      )}
                    </div>

                    {/* Filter toggle */}
                    <button
                      onClick={() => setShowFilters(!showFilters)}
                      className={`btn-secondary h-8 gap-1.5 px-3 text-xs ${showFilters ? 'border-brand-500/40 text-brand-300' : ''}`}
                    >
                      <Filter size={12} />
                      Filter
                    </button>

                    {/* Analyze All */}
                    <button
                      onClick={handleAnalyzeAll}
                      disabled={isAnalyzing}
                      className="btn-primary h-8 gap-1.5 px-3 text-xs disabled:opacity-60"
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 size={12} className="animate-spin" />
                          {analysisProgress}%
                        </>
                      ) : (
                        <>
                          <Sparkles size={12} />
                          Analyze All
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Severity filter chips */}
                <AnimatePresence>
                  {showFilters && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="flex flex-wrap gap-2 pb-1">
                        {SEVERITY_OPTIONS.map((s) => (
                          <button
                            key={s}
                            onClick={() => toggleSeverityFilter(s)}
                            className={`badge capitalize transition-all ${
                              filters.severity.includes(s) ? `badge-${s}` : 'bg-white/5 text-white/30 border border-white/8'
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Cards */}
                {filteredGroups.length === 0 ? (
                  <div className="glass-card flex flex-col items-center justify-center py-16 text-center">
                    <Layers size={40} className="mb-3 text-white/10" />
                    <p className="text-sm text-white/30">No error groups match the current filters</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <AnimatePresence mode="popLayout">
                      {filteredGroups.map((group) => (
                        <ErrorCard
                          key={group.id}
                          group={group}
                          onAnalyze={handleAnalyzeGroup}
                          showRawLogs={showRawLogs}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
