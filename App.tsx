
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Testament, AppState, AudioState } from './types';
import { BIBLE_BOOKS } from './constants';
import { generateBibleAudio, getChapterVerseCount } from './geminiService';

// Icons as functional components
const CrossIcon = () => (
  <svg className="w-8 h-8 text-white opacity-90" viewBox="0 0 24 24" fill="currentColor">
    <path d="M11 2h2v7h7v2h-7v11h-2v-11h-7v-2h7v-7z" />
  </svg>
);

const PlayIcon = () => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
    <path d="M8 5v14l11-7z" />
  </svg>
);

const StopIcon = () => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
    <path d="M6 6h12v12H6z" />
  </svg>
);

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    testament: 'New',
    selectedBookId: BIBLE_BOOKS.find(b => b.testament === 'New')?.id || 'matthew',
    chapter: 1,
    startVerse: 1,
    endVerse: 1
  });

  const [maxVerses, setMaxVerses] = useState<number>(30);
  const [isFetchingVerses, setIsFetchingVerses] = useState<boolean>(false);

  const [audio, setAudio] = useState<AudioState & { currentText?: string }>({
    isPlaying: false,
    isLoading: false,
    error: null,
    progress: 0,
    currentText: ''
  });

  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  const filteredBooks = BIBLE_BOOKS.filter(b => b.testament === state.testament);
  const currentBook = BIBLE_BOOKS.find(b => b.id === state.selectedBookId) || filteredBooks[0];

  useEffect(() => {
    const fetchVerseCount = async () => {
      setIsFetchingVerses(true);
      try {
        const count = await getChapterVerseCount(currentBook.name, state.chapter);
        setMaxVerses(count);
        // Reset verses if they exceed new max
        if (state.startVerse > count) setState(prev => ({ ...prev, startVerse: 1 }));
        if (state.endVerse > count) setState(prev => ({ ...prev, endVerse: 1 }));
      } catch (err) {
        console.error("Error fetching verse count:", err);
        setMaxVerses(30);
      } finally {
        setIsFetchingVerses(false);
      }
    };
    fetchVerseCount();
  }, [state.selectedBookId, state.chapter, currentBook.name]);

  const handleGenerateAudio = async () => {
    if (state.endVerse < state.startVerse) {
      setAudio(prev => ({ ...prev, error: "يجب أن تكون آية النهاية أكبر من أو تساوي آية البداية" }));
      return;
    }

    // Stop existing audio if any
    stopAudio();

    setAudio({ isPlaying: false, isLoading: true, error: null, progress: 0, currentText: '' });

    try {
      const { buffer, text } = await generateBibleAudio(
        currentBook.name,
        state.chapter,
        state.startVerse,
        state.endVerse
      );

      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = audioContextRef.current.createBufferSource();
      source.buffer = buffer;
      source.connect(audioContextRef.current.destination);
      
      source.onended = () => {
        setAudio(prev => ({ ...prev, isPlaying: false }));
      };

      source.start(0);
      sourceNodeRef.current = source;
      setAudio({ isPlaying: true, isLoading: false, error: null, progress: 100, currentText: text });
    } catch (err: any) {
      console.error(err);
      setAudio({ 
        isPlaying: false, 
        isLoading: false, 
        error: "فشل في إنشاء الصوت. يرجى التحقق من الاتصال والمحاولة لاحقاً.",
        progress: 0,
        currentText: ''
      });
    }
  };

  const stopAudio = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (e) {}
      sourceNodeRef.current = null;
    }
    setAudio(prev => ({ ...prev, isPlaying: false }));
  };

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col items-center">
      {/* Header */}
      <header className="w-full bg-emerald-900 text-white py-8 px-4 shadow-xl flex flex-col items-center relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-800 rounded-full -mr-16 -mt-16 opacity-50 blur-2xl"></div>
        <div className="absolute bottom-0 left-0 w-40 h-40 bg-emerald-800 rounded-full -ml-20 -mb-20 opacity-30 blur-3xl"></div>
        
        <CrossIcon />
        <h1 className="text-4xl md:text-5xl font-spiritual font-bold mt-4 tracking-wide text-center">
          قراءة الكتاب المقدس
        </h1>
        <p className="text-stone-300 mt-2 text-sm md:text-base font-light">تأمل في كلمة الله بصوت نقي</p>
      </header>

      <main className="w-full max-w-lg p-6 flex flex-col gap-6 -mt-4 mb-20">
        <div className="bg-white rounded-3xl shadow-2xl p-6 md:p-8 space-y-6 border border-stone-200">
          
          {/* Testament Toggle */}
          <div className="flex bg-stone-100 p-1 rounded-2xl">
            <button 
              onClick={() => {
                const firstOld = BIBLE_BOOKS.find(b => b.testament === 'Old');
                setState(prev => ({ ...prev, testament: 'Old', selectedBookId: firstOld?.id || '', chapter: 1 }));
              }}
              className={`flex-1 py-3 rounded-xl transition-all font-semibold ${state.testament === 'Old' ? 'bg-emerald-700 text-white shadow-md' : 'text-emerald-900 opacity-60'}`}
            >
              العهد القديم
            </button>
            <button 
              onClick={() => {
                const firstNew = BIBLE_BOOKS.find(b => b.testament === 'New');
                setState(prev => ({ ...prev, testament: 'New', selectedBookId: firstNew?.id || '', chapter: 1 }));
              }}
              className={`flex-1 py-3 rounded-xl transition-all font-semibold ${state.testament === 'New' ? 'bg-emerald-700 text-white shadow-md' : 'text-emerald-900 opacity-60'}`}
            >
              العهد الجديد
            </button>
          </div>

          {/* Book Selector */}
          <div>
            <label className="block text-emerald-900 text-sm font-bold mb-2 mr-2">اختر السفر</label>
            <select 
              value={state.selectedBookId}
              onChange={(e) => setState(prev => ({ ...prev, selectedBookId: e.target.value, chapter: 1, startVerse: 1, endVerse: 1 }))}
              className="w-full bg-stone-50 border-2 border-stone-200 rounded-2xl py-4 px-4 text-lg focus:border-emerald-700 outline-none transition-all cursor-pointer"
            >
              {filteredBooks.map(book => (
                <option key={book.id} value={book.id}>{book.name}</option>
              ))}
            </select>
          </div>

          {/* Chapter Selector */}
          <div>
            <label className="block text-emerald-900 text-sm font-bold mb-2 mr-2">الأصحاح</label>
            <div className="flex items-center gap-4">
               <input 
                type="range"
                min="1"
                max={currentBook.chapters}
                value={state.chapter}
                onChange={(e) => setState(prev => ({ ...prev, chapter: parseInt(e.target.value), startVerse: 1, endVerse: 1 }))}
                className="flex-1 accent-emerald-700 h-2 bg-stone-200 rounded-lg appearance-none cursor-pointer"
              />
              <span className="bg-emerald-50 text-emerald-900 font-bold px-4 py-2 rounded-xl min-w-[50px] text-center border border-emerald-100">
                {state.chapter}
              </span>
            </div>
          </div>

          {/* Verses Range */}
          <div className="grid grid-cols-2 gap-4 relative">
            {isFetchingVerses && (
              <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] z-10 flex items-center justify-center rounded-2xl">
                <div className="w-5 h-5 border-2 border-emerald-700/30 border-t-emerald-700 rounded-full animate-spin"></div>
              </div>
            )}
            <div>
              <label className="block text-emerald-900 text-sm font-bold mb-2 mr-2">من آية</label>
              <select 
                value={state.startVerse}
                onChange={(e) => setState(prev => ({ ...prev, startVerse: parseInt(e.target.value) }))}
                className="w-full bg-stone-50 border-2 border-stone-200 rounded-2xl py-3 px-4 text-center text-lg focus:border-emerald-700 outline-none"
              >
                {Array.from({ length: maxVerses }, (_, i) => i + 1).map(v => (
                  <option key={`start-${v}`} value={v}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-emerald-900 text-sm font-bold mb-2 mr-2">إلى آية</label>
              <select 
                value={state.endVerse}
                onChange={(e) => setState(prev => ({ ...prev, endVerse: parseInt(e.target.value) }))}
                className="w-full bg-stone-50 border-2 border-stone-200 rounded-2xl py-3 px-4 text-center text-lg focus:border-emerald-700 outline-none"
              >
                {Array.from({ length: maxVerses }, (_, i) => i + 1).map(v => (
                  <option key={`end-${v}`} value={v}>{v}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Error Message */}
          {audio.error && (
            <div className="bg-red-50 text-red-700 p-4 rounded-2xl text-sm font-medium border border-red-100 animate-pulse">
              {audio.error}
            </div>
          )}

          {/* Action Button */}
          <button 
            disabled={audio.isLoading}
            onClick={audio.isPlaying ? stopAudio : handleGenerateAudio}
            className={`w-full py-5 rounded-3xl font-bold text-xl transition-all shadow-lg flex items-center justify-center gap-3 active:scale-95 ${
              audio.isLoading 
                ? 'bg-stone-300 text-stone-500 cursor-not-allowed' 
                : audio.isPlaying
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-emerald-700 text-white hover:bg-emerald-800'
            }`}
          >
            {audio.isLoading ? (
              <>
                <div className="w-6 h-6 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
                جاري التحضير...
              </>
            ) : audio.isPlaying ? (
              <>
                <StopIcon />
                إيقاف القراءة
              </>
            ) : (
              <>
                <PlayIcon />
                إنشاء الصوت
              </>
            )}
          </button>

          {/* Display Text */}
          {audio.currentText && (
            <div className="mt-8 p-6 bg-emerald-50/50 rounded-3xl border border-emerald-100/50 animate-in fade-in slide-in-from-bottom-4 duration-700">
              <h3 className="text-emerald-900/40 text-xs font-bold mb-4 tracking-widest uppercase text-center">النص المقدس</h3>
              <p className="text-emerald-950 text-2xl md:text-3xl font-spiritual leading-relaxed text-center whitespace-pre-wrap">
                {audio.currentText}
              </p>
            </div>
          )}
        </div>

        {/* Spiritual Footer / Quote */}
        <div className="text-center p-4">
          <p className="text-emerald-900 font-spiritual italic text-lg opacity-70 border-t-2 border-[#dc1628] pt-4">
            "لَيْسَ بِالْخُبْزِ وَحْدَهُ يَحْيَا الإِنْسَانُ، بَلْ بِكُلِّ كَلِمَةٍ تَخْرُجُ مِنْ فَمِ اللهِ"
          </p>
          <span className="text-stone-400 text-xs mt-2 block">(متى 4: 4)</span>
        </div>
      </main>

      {/* Floating Audio Status */}
      {audio.isLoading && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur px-8 py-4 rounded-full shadow-2xl border border-stone-200 flex items-center gap-3 z-50">
          <div className="w-5 h-5 border-3 border-emerald-900/30 border-t-emerald-900 rounded-full animate-spin"></div>
          <span className="text-emerald-900 font-bold">جاري استلام البركة...</span>
        </div>
      )}
    </div>
  );
};

export default App;
