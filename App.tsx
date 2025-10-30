import React, { useState, useCallback, useEffect } from 'react';
import { generateTryOnImage } from './services/geminiService';
import { AspectRatio, PhotoStyle } from './types';
import ImageUpload from './components/ImageUpload';
import SelectInput from './components/SelectInput';
import TextAreaInput from './components/TextAreaInput';
import Spinner from './components/Spinner';
import ImagePreviewModal from './components/ImagePreviewModal';
import { SparklesIcon, PhotoIcon, DownloadIcon, ExpandIcon, RefreshIcon, SunIcon, MoonIcon } from './components/Icons';

const MAX_IMAGES = 10;
const INITIAL_MODEL_DESCRIPTION = 'Người mẫu nữ cao 1m65, tóc dài, mặc áo từ ảnh 1';
const INITIAL_PHOTO_STYLE: PhotoStyle = 'Chụp studio';
const INITIAL_ASPECT_RATIO: AspectRatio = '3:4';

type Theme = 'light' | 'dark';

const ThemeToggle: React.FC<{ theme: Theme; toggleTheme: () => void }> = ({ theme, toggleTheme }) => (
  <button
    onClick={toggleTheme}
    className="absolute top-4 right-4 sm:top-6 sm:right-6 p-2 rounded-full text-blue-700 dark:text-blue-300 bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm hover:bg-white/80 dark:hover:bg-slate-700/80 transition-colors"
    aria-label={`Chuyển sang chế độ ${theme === 'light' ? 'tối' : 'sáng'}`}
  >
    {theme === 'light' ? <MoonIcon /> : <SunIcon />}
  </button>
);

const App: React.FC = () => {
  const [originalImages, setOriginalImages] = useState<( { base64: string; mimeType: string; } | null)[]>(Array(MAX_IMAGES).fill(null));
  const [modelDescription, setModelDescription] = useState<string>(INITIAL_MODEL_DESCRIPTION);
  const [photoStyle, setPhotoStyle] = useState<PhotoStyle>(INITIAL_PHOTO_STYLE);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(INITIAL_ASPECT_RATIO);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  const [resetKey, setResetKey] = useState(0);
  const [theme, setTheme] = useState<Theme>('light');
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    const isDarkMode = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    setTheme(isDarkMode ? 'dark' : 'light');
  }, []);

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
  };

  const handleImageUpload = (index: number, base64: string, mimeType: string) => {
    setOriginalImages(prev => {
      const newImages = [...prev];
      newImages[index] = { base64, mimeType };
      return newImages;
    });
    setGeneratedImage(null);
    setError(null);
  };

  const handleImageDelete = (index: number) => {
    setOriginalImages(prev => {
      const newImages = [...prev];
      newImages[index] = null;
      return newImages;
    });
    if (originalImages.every(img => img === null)) {
        setGeneratedImage(null);
    }
    setError(null);
  };

  const handleReset = () => {
    setOriginalImages(Array(MAX_IMAGES).fill(null));
    setModelDescription(INITIAL_MODEL_DESCRIPTION);
    setPhotoStyle(INITIAL_PHOTO_STYLE);
    setAspectRatio(INITIAL_ASPECT_RATIO);
    setGeneratedImage(null);
    setError(null);
    setIsLoading(false);
    setHistory([]);
    setResetKey(prev => prev + 1);
  };

  const constructPrompt = useCallback(() => {
    return `Nhiệm vụ của bạn là tạo ra một bức ảnh thời trang chân thực.
- **Đầu vào:** Bạn sẽ nhận được một hoặc nhiều hình ảnh, mỗi hình ảnh được đánh số và chứa một món đồ quần áo (ví dụ: áo, quần, váy).
- **Hướng dẫn:**
  1.  **Phân tích mô tả:** Đọc kỹ "Mô tả người mẫu và trang phục" để hiểu cách kết hợp các món đồ từ các ảnh đã cho. Ví dụ: "mặc áo từ ảnh 1 và quần từ ảnh 2".
  2.  **Tạo người mẫu:** Dựa vào mô tả để tạo ra người mẫu (ví dụ: chiều cao, kiểu tóc, dáng người).
  3.  **Kết hợp trang phục:** "Mặc" cho người mẫu các món đồ từ ảnh tương ứng. Chỉ tập trung vào món đồ, bỏ qua nền của ảnh gốc.
  4.  **Áp dụng phong cách:** Dàn dựng toàn bộ bức ảnh theo "Phong cách chụp ảnh" đã chọn (ví dụ: Chụp studio, Street style).
  5.  **Tạo kết quả:** Xuất ra một bức ảnh duy nhất, chất lượng cao, với tỷ lệ khung hình ${aspectRatio}. Người mẫu phải trông tự nhiên và trang phục phải hiển thị rõ ràng.

---
**CHI TIẾT YÊU CẦU:**
- **Mô tả người mẫu và trang phục:** ${modelDescription}
- **Phong cách chụp ảnh:** ${photoStyle}`;
  }, [modelDescription, photoStyle, aspectRatio]);

  const handleGenerateClick = async () => {
    const uploadedImages = originalImages.filter((img): img is { base64: string; mimeType: string; } => img !== null);

    if (uploadedImages.length === 0) {
      setError('Vui lòng tải lên ít nhất một ảnh quần áo.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setGeneratedImage(null);

    try {
      const prompt = constructPrompt();
      const result = await generateTryOnImage(uploadedImages, prompt);
      setGeneratedImage(result);
      setHistory(prevHistory => [result, ...prevHistory]);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Đã xảy ra lỗi không xác định. Vui lòng thử lại.');
    } finally {
      setIsLoading(false);
    }
  };

  const aspectRatioClasses: Record<AspectRatio, string> = {
    '1:1': 'aspect-square',
    '3:4': 'aspect-[3/4]',
    '16:9': 'aspect-video',
  };
  
  const promptSuggestions = [
    'Người mẫu nữ châu Á, tóc đen dài, mặc áo sơ mi từ ảnh 1 và chân váy từ ảnh 2.',
    'Người mẫu nam da trắng, dáng thể thao, mặc áo phông từ ảnh 1 và quần jean từ ảnh 2.',
    'Tạo lookbook với người mẫu nữ cao 1m70, mặc chiếc váy từ ảnh 1, tạo dáng trên đường phố Paris.',
    'Người mẫu phi giới tính, tóc ngắn, mặc áo khoác từ ảnh 1 và quần từ ảnh 2 theo phong cách tối giản.',
  ];
  
  const neumorphismButton = "transition-all duration-200 shadow-[5px_5px_10px_#a3b1c6,_-5px_-5px_10px_#ffffff] dark:shadow-[5px_5px_10px_#1e293b,_-5px_-5px_10px_#475569] hover:shadow-[2px_2px_5px_#a3b1c6,_-2px_-2px_5px_#ffffff] dark:hover:shadow-[2px_2px_5px_#1e293b,_-2px_-2px_5px_#475569] active:shadow-[inset_5px_5px_10px_#a3b1c6,inset_-5px_-5px_10px_#ffffff] dark:active:shadow-[inset_5px_5px_10px_#1e293b,inset_-5px_-5px_10px_#475569]";
  const glassmorphismPanel = "bg-white/40 dark:bg-blue-950/40 backdrop-blur-xl border border-white/30 dark:border-blue-800/40 shadow-2xl rounded-2xl p-6 flex flex-col gap-6";

  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-blue-200 to-cyan-200 dark:from-blue-900 dark:to-slate-900 text-slate-800 dark:text-slate-200 p-4 sm:p-6 lg:p-8 transition-colors duration-300">
        <div className="max-w-7xl mx-auto relative">
          <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
          <header className="text-center mb-8">
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">AI Fashion Studio By Tâm Thanh 22TH</h1>
            <p className="mt-2 text-lg text-slate-600 dark:text-slate-400">Biến sự sáng tạo của bạn thành những bức ảnh lookbook chuyên nghiệp.</p>
          </header>

          <main className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Cột điều khiển */}
            <div className={glassmorphismPanel}>
              <div>
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2 block">Tải lên bộ quần áo gốc (Tối đa 10 ảnh)</label>
                <div key={resetKey} className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4">
                  {Array.from({ length: MAX_IMAGES }).map((_, index) => (
                    <ImageUpload
                      key={index}
                      imageNumber={index + 1}
                      onImageUpload={(base64, mimeType) => handleImageUpload(index, base64, mimeType)}
                      onImageDelete={() => handleImageDelete(index)}
                    />
                  ))}
                </div>
              </div>

              <TextAreaInput
                id="model-description"
                label="Mô tả người mẫu và trang phục"
                value={modelDescription}
                onChange={(e) => setModelDescription(e.target.value)}
                placeholder="VD: Cho người mẫu mặc áo từ ảnh 1 và quần từ ảnh 2..."
                rows={3}
              />
              
              <div>
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Gợi ý mô tả</h3>
                <div className="flex flex-wrap gap-2">
                  {promptSuggestions.map((suggestion, index) => (
                    <button
                      key={index}
                      onClick={() => setModelDescription(suggestion)}
                      className={`text-xs text-slate-800 dark:text-slate-200 px-3 py-1.5 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-400 ${neumorphismButton}`}
                      aria-label={`Sử dụng gợi ý: ${suggestion}`}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>

              <SelectInput
                id="photo-style"
                label="Phong cách của bức ảnh"
                value={photoStyle}
                onChange={(e) => setPhotoStyle(e.target.value as PhotoStyle)}
                options={['Chụp studio', 'Street style', 'Lookbook nghệ thuật', 'Chụp ngoại cảnh', 'Phong cách cổ điển']}
              />
              
              <SelectInput
                id="aspect-ratio"
                label="Tỷ lệ ảnh"
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                options={['1:1', '3:4', '16:9']}
              />

              <div className="flex items-stretch gap-3 mt-2">
                 <button
                  onClick={handleGenerateClick}
                  disabled={!originalImages.some(img => img !== null) || isLoading}
                  className={`flex-grow flex items-center justify-center gap-2 bg-blue-600 text-white font-semibold py-3 px-4 rounded-lg shadow-md hover:bg-blue-700 disabled:bg-slate-400 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105`}
                >
                  {isLoading ? (
                    <>
                      <Spinner />
                      Đang xử lý...
                    </>
                  ) : (
                    <>
                      <SparklesIcon />
                      Tạo ảnh thử đồ
                    </>
                  )}
                </button>
                <button
                  onClick={handleReset}
                  disabled={isLoading}
                  className={`flex-shrink-0 flex items-center justify-center p-3 rounded-lg text-slate-700 dark:text-slate-200 disabled:opacity-50 disabled:cursor-not-allowed ${neumorphismButton}`}
                  title="Làm mới tất cả"
                  aria-label="Làm mới tất cả cài đặt và ảnh"
                >
                  <RefreshIcon />
                </button>
              </div>
            </div>

            {/* Cột kết quả */}
            <div className={`${glassmorphismPanel} items-center justify-start`}>
              <div className="w-full max-w-lg flex flex-col items-center">
                <div className={`w-full rounded-lg overflow-hidden relative transition-all duration-300 ${aspectRatioClasses[aspectRatio]} shadow-[inset_8px_8px_16px_#a3b1c6,inset_-8px_-8px_16px_#ffffff] dark:shadow-[inset_8px_8px_16px_#1e293b,inset_-8px_-8px_16px_#475569]`}>
                  {isLoading && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/30 dark:bg-slate-900/30 z-10 backdrop-blur-md">
                      <Spinner />
                      <p className="mt-2 font-medium text-slate-700 dark:text-slate-200">AI đang sáng tạo, vui lòng đợi...</p>
                    </div>
                  )}
                  {error && (
                    <div className="absolute inset-0 flex items-center justify-center p-4">
                      <p className="text-center text-red-600 font-medium">{error}</p>
                    </div>
                  )}
                  {!isLoading && !generatedImage && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-slate-500 dark:text-slate-400">
                        <PhotoIcon />
                        <p className="mt-2 font-medium text-center">Ảnh đã tạo sẽ xuất hiện ở đây</p>
                    </div>
                  )}
                  {generatedImage && (
                    <img
                      src={generatedImage}
                      alt="Ảnh thử đồ được tạo bởi AI"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                {generatedImage && !isLoading && (
                  <div className="mt-4 flex items-center justify-center gap-4">
                    <button
                      onClick={() => setIsPreviewOpen(true)}
                      className={`flex items-center gap-2 py-2 px-4 rounded-lg text-slate-700 dark:text-slate-200 ${neumorphismButton}`}
                    >
                      <ExpandIcon />
                      Xem trước
                    </button>
                    <a
                      href={generatedImage}
                      download={`ai-thoi-trang-${Date.now()}.png`}
                      className={`flex items-center gap-2 py-2 px-4 rounded-lg text-slate-700 dark:text-slate-200 ${neumorphismButton}`}
                    >
                      <DownloadIcon />
                      Tải về
                    </a>
                  </div>
                )}
                
                {/* Lịch sử kết quả */}
                {history.length > 0 && (
                  <div className="mt-8 w-full">
                    <h3 className="text-base font-semibold text-slate-700 dark:text-slate-300 mb-3">Lịch sử kết quả</h3>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                      {history.map((imgUrl, index) => (
                        <button 
                          key={index} 
                          onClick={() => setGeneratedImage(imgUrl)}
                          className="aspect-square rounded-lg overflow-hidden focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white/40 dark:focus:ring-offset-blue-950/40 focus:ring-blue-500"
                          aria-label={`Xem lại ảnh kết quả ${index + 1}`}
                        >
                          <img
                            src={imgUrl}
                            alt={`Lịch sử ảnh ${index + 1}`}
                            className="w-full h-full object-cover transition-transform duration-200 hover:scale-105"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </main>
        </div>
      </div>
      {isPreviewOpen && generatedImage && (
        <ImagePreviewModal imageUrl={generatedImage} onClose={() => setIsPreviewOpen(false)} />
      )}
    </>
  );
};

export default App;
