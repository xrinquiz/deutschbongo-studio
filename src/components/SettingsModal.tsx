import React, { useState } from 'react';
import { X, Sparkles, KeyRound, Keyboard } from 'lucide-react';

interface SettingsModalProps {
  open: boolean;
  darkMode: boolean;
  geminiKey: string;
  onSaveKey: (key: string) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  darkMode,
  geminiKey,
  onSaveKey,
  onClose,
}) => {
  const [draft, setDraft] = useState(geminiKey);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl ${
          darkMode ? 'border-slate-700 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-500" />
            <h3 className="text-lg font-extrabold">AI Tutor & স্টাডি সেটিংস</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          <div
            className={`rounded-xl border p-3.5 ${
              darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <label className="flex items-center gap-1.5 font-bold text-sm">
              <KeyRound className="h-4 w-4 text-amber-500" />
              <span>ঐচ্ছিক Gemini API Key (লাইভ ডায়ালগ ও বাক্য চেকার)</span>
            </label>
            <p className="font-bn mt-1 text-slate-400 leading-relaxed">
              ওয়েবসাইটের ৫,৪৬৫টি শব্দ, ছবি, A1/A2/B2 বাক্য, অডিও এবং ফ্ল্যাশকার্ড কোনো API Key ছাড়াই ১০০% অফলাইনে চলে। তবে আপনি যদি লাইভ কনভার্সেশন ডায়ালগ বা নিজের লেখা বাক্য AI টিউটর দিয়ে যাচাই করতে চান, আপনার ফ্রি Google AI Studio Gemini Key এখানে সেভ করতে পারেন (শুধু আপনার ব্রাউজারেই থাকবে)।
            </p>
            <input
              type="password"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="AIza..."
              className={`mt-3 w-full rounded-xl border px-3 py-2 text-xs outline-none focus:border-indigo-500 ${
                darkMode ? 'border-slate-700 bg-slate-900 text-white' : 'border-slate-200 bg-white'
              }`}
            />
          </div>

          <div
            className={`rounded-xl border p-3.5 ${
              darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-1.5 font-bold text-sm mb-2">
              <Keyboard className="h-4 w-4 text-indigo-500" />
              <span>কীবোর্ড শর্টকাট (Flashcards & Search)</span>
            </div>
            <ul className="space-y-1 text-slate-400">
              <li><kbd className="font-mono-code font-bold text-indigo-500">Ctrl + K</kbd> — যেকোনো শব্দ খুঁজুন (৫,৪৬৫ শব্দ)</li>
              <li><kbd className="font-mono-code font-bold text-indigo-500">Space</kbd> — ফ্ল্যাশকার্ড উল্টে উত্তর দেখুন</li>
              <li><kbd className="font-mono-code font-bold text-indigo-500">A</kbd> — জার্মান উচ্চারণ শুনুন</li>
              <li><kbd className="font-mono-code font-bold text-indigo-500">← / →</kbd> — আগের কার্ড (Before) / পরের কার্ড (Next)</li>
              <li><kbd className="font-mono-code font-bold text-indigo-500">1</kbd> — ভুল হয়েছে / নিড প্র্যাকটিস</li>
              <li><kbd className="font-mono-code font-bold text-indigo-500">2</kbd> — ঠিক আছে / পেরেছি</li>
            </ul>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className={`rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer ${
              darkMode ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-600'
            }`}
          >
            বন্ধ করুন
          </button>
          <button
            onClick={() => {
              onSaveKey(draft);
              onClose();
            }}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-500 cursor-pointer"
          >
            সেভ করুন
          </button>
        </div>
      </div>
    </div>
  );
};
