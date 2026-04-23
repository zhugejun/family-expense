'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Settings,
  Upload,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Slider } from '@/components/ui/slider';
import { CategoryManager } from './category-manager';
import { exportAll, importAll, type ExportPayload } from '@/lib/db/idb';
import { clearApiKey, getApiKey, setApiKey } from '@/lib/api-key';

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  familyMembers: string[];
  defaultRatio: Record<string, number>;
  onUpdateDefaultRatio: (member: string, value: string) => void;
  categories: string[];
  onAddCategory: (name: string) => Promise<void>;
  onUpdateCategory: (oldName: string, newName: string) => Promise<void>;
  onDeleteCategory: (name: string) => Promise<void>;
}

export function SettingsDialog({
  open,
  onOpenChange,
  familyMembers,
  defaultRatio,
  onUpdateDefaultRatio,
  categories,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}: SettingsDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<'saved' | 'unsaved'>('unsaved');

  useEffect(() => {
    if (open) {
      const existing = getApiKey();
      setApiKeyInput(existing ?? '');
      setKeyStatus(existing ? 'saved' : 'unsaved');
      setShowKey(false);
    }
  }, [open]);

  const handleSaveKey = () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) return;
    setApiKey(trimmed);
    setKeyStatus('saved');
  };

  const handleClearKey = () => {
    if (!confirm('Remove your saved API key from this browser?')) return;
    clearApiKey();
    setApiKeyInput('');
    setKeyStatus('unsaved');
  };

  const maskKey = (key: string) => {
    if (key.length <= 8) return key;
    return `${key.slice(0, 4)}…${key.slice(-4)}`;
  };

  const handleExport = async () => {
    try {
      setBusy('export');
      const data = await exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const today = new Date().toISOString().slice(0, 10);
      a.download = `family-budget-${today}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. See console for details.');
    } finally {
      setBusy(null);
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ok = confirm(
      'Importing will REPLACE all existing data (expenses, categories, settings, recurring). Continue?',
    );
    if (!ok) return;

    try {
      setBusy('import');
      const text = await file.text();
      const payload = JSON.parse(text) as ExportPayload;
      await importAll(payload);
      alert('Import complete. The page will reload.');
      window.location.reload();
    } catch (error) {
      console.error('Import failed:', error);
      alert(
        `Import failed: ${
          error instanceof Error ? error.message : 'Invalid file'
        }`,
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-w-2xl max-h-[90vh] overflow-hidden flex flex-col'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-3'>
            <div className='w-10 h-10 bg-linear-to-br from-stone-600 to-stone-700 rounded-xl flex items-center justify-center'>
              <Settings className='w-5 h-5 text-white' />
            </div>
            <span>Settings</span>
          </DialogTitle>
          <DialogDescription>
            Manage your default split ratio and expense categories
          </DialogDescription>
        </DialogHeader>

        <div className='flex-1 overflow-y-auto pr-2 space-y-6'>
          {/* Default Split Ratio Section */}
          <div className='bg-linear-to-r from-amber-50 to-orange-50 rounded-xl p-6 border border-amber-200'>
            <h3 className='text-lg font-semibold text-stone-800 mb-2'>
              Default Split Ratio
            </h3>
            <p className='text-sm text-stone-600 mb-4'>
              Set the default split percentage for new expenses. You can always
              customize individual items.
            </p>

            {/* Single Slider with both members */}
            <div className='space-y-4'>
              {/* Member labels and percentages */}
              <div className='flex items-center justify-between'>
                <div className='text-center'>
                  <p className='text-sm font-medium text-stone-600 mb-1'>
                    {familyMembers[0]}
                  </p>
                  <p className='text-2xl font-bold text-emerald-600'>
                    {defaultRatio[familyMembers[0]]}%
                  </p>
                </div>
                <div className='text-center'>
                  <p className='text-sm font-medium text-stone-600 mb-1'>
                    {familyMembers[1]}
                  </p>
                  <p className='text-2xl font-bold text-violet-600'>
                    {defaultRatio[familyMembers[1]]}%
                  </p>
                </div>
              </div>

              {/* Slider */}
              <Slider
                value={[defaultRatio[familyMembers[0]]]}
                onValueChange={(value) =>
                  onUpdateDefaultRatio(familyMembers[0], value[0].toString())
                }
                min={0}
                max={100}
                step={1}
                className='w-full'
              />

              {/* Visual guide */}
              <div className='flex justify-between text-xs text-stone-400'>
                <span>← More for {familyMembers[0]}</span>
                <span>More for {familyMembers[1]} →</span>
              </div>
            </div>

            {/* Example Preview */}
            <div className='mt-4 p-3 bg-white/80 rounded-lg border border-amber-200'>
              <p className='text-xs text-stone-500 mb-2'>
                Split Example (for $100 expense):
              </p>
              <div className='flex justify-between text-sm'>
                <span className='text-emerald-700'>
                  {familyMembers[0]}: $
                  {((defaultRatio[familyMembers[0]] / 100) * 100).toFixed(2)}
                </span>
                <span className='text-violet-700'>
                  {familyMembers[1]}: $
                  {((defaultRatio[familyMembers[1]] / 100) * 100).toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* API Key Section */}
          <div className='bg-stone-50 rounded-xl p-6 border border-stone-200'>
            <h3 className='text-lg font-semibold text-stone-800 mb-2 flex items-center gap-2'>
              <KeyRound className='w-5 h-5 text-stone-600' />
              Anthropic API Key
            </h3>
            <p className='text-sm text-stone-600 mb-4'>
              Bring your own key to scan receipts. Your key is stored in this
              browser&apos;s localStorage and sent with each scan request —
              don&apos;t save it on a shared device. Get one at{' '}
              <a
                href='https://console.anthropic.com/settings/keys'
                target='_blank'
                rel='noreferrer'
                className='text-amber-700 underline hover:text-amber-800'
              >
                console.anthropic.com
              </a>
              .
            </p>
            <div className='flex flex-col sm:flex-row gap-2'>
              <div className='relative flex-1'>
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKeyInput}
                  onChange={(e) => {
                    setApiKeyInput(e.target.value);
                    setKeyStatus('unsaved');
                  }}
                  placeholder='sk-ant-...'
                  className='w-full px-3 py-2.5 pr-10 bg-white border border-stone-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent'
                />
                <button
                  type='button'
                  onClick={() => setShowKey((v) => !v)}
                  className='absolute right-2 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700'
                  aria-label={showKey ? 'Hide key' : 'Show key'}
                >
                  {showKey ? (
                    <EyeOff className='w-4 h-4' />
                  ) : (
                    <Eye className='w-4 h-4' />
                  )}
                </button>
              </div>
              <button
                onClick={handleSaveKey}
                disabled={!apiKeyInput.trim() || keyStatus === 'saved'}
                className='px-4 py-2.5 bg-stone-800 hover:bg-stone-900 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors'
              >
                Save
              </button>
              <button
                onClick={handleClearKey}
                disabled={keyStatus !== 'saved'}
                className='px-4 py-2.5 bg-white hover:bg-stone-100 disabled:opacity-50 disabled:cursor-not-allowed text-stone-700 font-medium rounded-lg border border-stone-300 transition-colors'
              >
                Clear
              </button>
            </div>
            {keyStatus === 'saved' && (
              <p className='mt-3 text-xs text-emerald-700'>
                ✓ Key saved ({maskKey(apiKeyInput)})
              </p>
            )}
          </div>

          {/* Category Management Section */}
          <div className='bg-stone-50 rounded-xl p-6 border border-stone-200'>
            <h3 className='text-lg font-semibold text-stone-800 mb-4'>
              Category Management
            </h3>
            <CategoryManager
              categories={categories}
              onAddCategory={onAddCategory}
              onUpdateCategory={onUpdateCategory}
              onDeleteCategory={onDeleteCategory}
            />
          </div>

          {/* Data Management Section */}
          <div className='bg-stone-50 rounded-xl p-6 border border-stone-200'>
            <h3 className='text-lg font-semibold text-stone-800 mb-2'>
              Data Management
            </h3>
            <p className='text-sm text-stone-600 mb-4'>
              Export all your data as a JSON file you can back up or move to
              another device. Import will replace everything currently stored
              here.
            </p>
            <div className='flex flex-col sm:flex-row gap-3'>
              <button
                onClick={handleExport}
                disabled={busy !== null}
                className='flex items-center justify-center gap-2 px-4 py-2.5 bg-stone-800 hover:bg-stone-900 disabled:opacity-50 text-white font-medium rounded-lg transition-colors'
              >
                <Download className='w-4 h-4' />
                {busy === 'export' ? 'Exporting…' : 'Export data'}
              </button>
              <button
                onClick={handleImportClick}
                disabled={busy !== null}
                className='flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-stone-100 disabled:opacity-50 text-stone-800 font-medium rounded-lg border border-stone-300 transition-colors'
              >
                <Upload className='w-4 h-4' />
                {busy === 'import' ? 'Importing…' : 'Import data'}
              </button>
              <input
                ref={fileInputRef}
                type='file'
                accept='application/json,.json'
                onChange={handleImportFile}
                className='hidden'
              />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
