import { useCallback, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, FileText, Archive, X, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { nanoid } from 'nanoid';
import { clsx } from 'clsx';
import { processFile, isAcceptedFile } from '@/features/upload/fileProcessor';
import { groupErrors } from '@/features/parser/ErrorGrouper';
import { useLogStore } from '@/store/logStore';
import { formatBytes } from '@/utils/metrics';
import type { UploadedFile } from '@/types/log.types';

export function FileUploadZone() {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { uploadedFiles, addUploadedFile, updateUploadedFile, addEntries, setErrorGroups } = useLogStore();

  const processFiles = useCallback(
    async (files: File[]) => {
      const accepted = files.filter(isAcceptedFile);
      if (!accepted.length) return;

      for (const file of accepted) {
        const fileId = nanoid();
        const uploadedFile: UploadedFile = {
          id: fileId,
          name: file.name,
          size: file.size,
          type: file.type,
          detectedFormat: null,
          lineCount: 0,
          parsedCount: 0,
          errorCount: 0,
          status: 'parsing',
        };
        addUploadedFile(uploadedFile);

        try {
          const results = await processFile(file, (pct) => {
            // progress callback (could drive a per-file progress bar)
            void pct;
          });

          let totalLines = 0;
          let totalParsed = 0;
          let totalErrors = 0;
          const allEntries: ReturnType<typeof results[0]['entries']> = [];

          for (const r of results) {
            totalLines += r.lineCount;
            totalParsed += r.parsedCount;
            totalErrors += r.errorCount;
            allEntries.push(...r.entries);
          }

          addEntries(allEntries);

          // Re-group after adding entries
          const allCurrentEntries = useLogStore.getState().entries;
          const groups = groupErrors(allCurrentEntries);
          setErrorGroups(groups);

          updateUploadedFile(fileId, {
            status: 'done',
            detectedFormat: results[0]?.detectedFormat ?? null,
            lineCount: totalLines,
            parsedCount: totalParsed,
            errorCount: totalErrors,
          });
        } catch (err) {
          updateUploadedFile(fileId, {
            status: 'error',
            error: err instanceof Error ? err.message : 'Unknown error',
          });
        }
      }
    },
    [addUploadedFile, updateUploadedFile, addEntries, setErrorGroups]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = Array.from(e.dataTransfer.files);
      processFiles(files);
    },
    [processFiles]
  );

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    processFiles(files);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Drop Zone */}
      <motion.div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        animate={{ borderColor: isDragging ? 'rgba(99,102,241,0.6)' : 'rgba(255,255,255,0.08)' }}
        className={clsx(
          'relative cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-all duration-200',
          'hover:border-brand-500/40 hover:bg-brand-950/20',
          isDragging && 'bg-brand-950/30 border-brand-500/60 scale-[1.01]'
        )}
        style={{ background: isDragging ? 'rgba(99,102,241,0.05)' : 'rgba(19,19,31,0.5)' }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".log,.txt,.json,.jsonl,.ndjson,.csv,.zip,.out,.err,.trace,.syslog"
          className="hidden"
          onChange={onFileChange}
        />

        <motion.div
          animate={{ scale: isDragging ? 1.15 : 1 }}
          className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl"
          style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.2) 0%, rgba(139,92,246,0.2) 100%)' }}
        >
          <Upload size={28} className="text-brand-400" />
        </motion.div>

        <h3 className="mb-2 text-base font-semibold text-white">
          {isDragging ? 'Drop your log files here' : 'Upload Log Files'}
        </h3>
        <p className="mb-4 text-sm text-white/40">
          Drag & drop or click to browse · ZIP archives supported
        </p>

        <div className="flex flex-wrap justify-center gap-2">
          {['.log', '.txt', '.json', '.jsonl', '.csv', '.zip', '+20 more'].map((ext) => (
            <span
              key={ext}
              className="rounded-md border border-white/8 bg-white/4 px-2 py-1 font-mono text-[0.7rem] text-white/50"
            >
              {ext}
            </span>
          ))}
        </div>
      </motion.div>

      {/* File List */}
      <AnimatePresence>
        {uploadedFiles.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-2"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-white/30">
              Uploaded Files ({uploadedFiles.length})
            </p>
            {uploadedFiles.map((file) => (
              <FileRow key={file.id} file={file} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FileRow({ file }: { file: UploadedFile }) {
  const isZip = file.name.endsWith('.zip');

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      className="glass-card flex items-center gap-3 px-4 py-3"
    >
      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-white/5">
        {isZip ? (
          <Archive size={16} className="text-brand-400" />
        ) : (
          <FileText size={16} className="text-white/50" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{file.name}</p>
        <div className="flex items-center gap-3 text-xs text-white/40">
          <span>{formatBytes(file.size)}</span>
          {file.status === 'done' && (
            <>
              <span>{file.parsedCount.toLocaleString()} entries</span>
              {file.errorCount > 0 && (
                <span className="text-severity-high">{file.errorCount} errors</span>
              )}
              {file.detectedFormat && (
                <span className="rounded bg-brand-950/50 px-1.5 py-0.5 font-mono text-brand-400">
                  {file.detectedFormat}
                </span>
              )}
            </>
          )}
          {file.status === 'error' && (
            <span className="text-severity-critical">{file.error}</span>
          )}
        </div>
      </div>

      <div className="flex-shrink-0">
        {file.status === 'parsing' && <Loader2 size={16} className="animate-spin text-brand-400" />}
        {file.status === 'done' && <CheckCircle size={16} className="text-severity-low" />}
        {file.status === 'error' && <AlertCircle size={16} className="text-severity-critical" />}
      </div>
    </motion.div>
  );
}
