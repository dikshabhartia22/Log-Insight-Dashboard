import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type {
  ParsedLogEntry,
  ErrorGroup,
  UploadedFile,
  DashboardMetrics,
  Severity,
  TimeBucket,
  TimelinePoint,
} from '@/types/log.types';
import { computeMetrics, buildTimeline } from '@/utils/metrics';

interface FilterState {
  severity: Severity[];
  searchQuery: string;
  sourceFile: string | null;
}

interface LogState {
  // Raw data
  entries: ParsedLogEntry[];
  errorGroups: ErrorGroup[];
  uploadedFiles: UploadedFile[];

  // Computed
  metrics: DashboardMetrics | null;
  timeline: TimelinePoint[];
  timeBucket: TimeBucket;

  // UI state
  filters: FilterState;
  isAnalyzing: boolean;
  analysisProgress: number; // 0-100
  selectedGroupId: string | null;

  // Actions
  addEntries: (entries: ParsedLogEntry[]) => void;
  setErrorGroups: (groups: ErrorGroup[]) => void;
  updateErrorGroup: (id: string, update: Partial<ErrorGroup>) => void;
  addUploadedFile: (file: UploadedFile) => void;
  updateUploadedFile: (id: string, update: Partial<UploadedFile>) => void;
  setTimeBucket: (bucket: TimeBucket) => void;
  setFilter: (filter: Partial<FilterState>) => void;
  setIsAnalyzing: (v: boolean) => void;
  setAnalysisProgress: (v: number) => void;
  setSelectedGroup: (id: string | null) => void;
  reset: () => void;
}

const initialFilters: FilterState = {
  severity: ['critical', 'high', 'medium', 'low', 'info'],
  searchQuery: '',
  sourceFile: null,
};

export const useLogStore = create<LogState>()(
  immer((set, get) => ({
    entries: [],
    errorGroups: [],
    uploadedFiles: [],
    metrics: null,
    timeline: [],
    timeBucket: '5m',
    filters: initialFilters,
    isAnalyzing: false,
    analysisProgress: 0,
    selectedGroupId: null,

    addEntries: (newEntries) =>
      set((state) => {
        state.entries.push(...newEntries);
        const all = state.entries;
        state.metrics = computeMetrics(all, state.uploadedFiles.length);
        state.timeline = buildTimeline(all, state.timeBucket);
      }),

    setErrorGroups: (groups) =>
      set((state) => {
        state.errorGroups = groups;
      }),

    updateErrorGroup: (id, update) =>
      set((state) => {
        const idx = state.errorGroups.findIndex((g) => g.id === id);
        if (idx !== -1) {
          Object.assign(state.errorGroups[idx], update);
        }
      }),

    addUploadedFile: (file) =>
      set((state) => {
        state.uploadedFiles.push(file);
      }),

    updateUploadedFile: (id, update) =>
      set((state) => {
        const idx = state.uploadedFiles.findIndex((f) => f.id === id);
        if (idx !== -1) {
          Object.assign(state.uploadedFiles[idx], update);
        }
        // Recompute metrics with updated file count
        const doneFiles = state.uploadedFiles.filter((f) => f.status === 'done').length;
        if (state.metrics) {
          state.metrics.filesAnalyzed = doneFiles;
        }
      }),

    setTimeBucket: (bucket) =>
      set((state) => {
        state.timeBucket = bucket;
        state.timeline = buildTimeline(state.entries, bucket);
      }),

    setFilter: (filter) =>
      set((state) => {
        Object.assign(state.filters, filter);
      }),

    setIsAnalyzing: (v) =>
      set((state) => {
        state.isAnalyzing = v;
      }),

    setAnalysisProgress: (v) =>
      set((state) => {
        state.analysisProgress = v;
      }),

    setSelectedGroup: (id) =>
      set((state) => {
        state.selectedGroupId = id;
      }),

    reset: () =>
      set((state) => {
        state.entries = [];
        state.errorGroups = [];
        state.uploadedFiles = [];
        state.metrics = null;
        state.timeline = [];
        state.filters = initialFilters;
        state.isAnalyzing = false;
        state.analysisProgress = 0;
        state.selectedGroupId = null;
      }),
  }))
);

// Selector helpers
export const selectFilteredGroups = (state: LogState) => {
  const { errorGroups, filters } = state;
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
};
