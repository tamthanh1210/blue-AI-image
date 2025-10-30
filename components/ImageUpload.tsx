import React, { useState, useRef, useCallback, useEffect } from 'react';
import { fileToBase64, imageUrlToBase64 } from '../services/geminiService';
import { UploadIcon, PencilIcon, TrashIcon } from './Icons';
import Spinner from './Spinner';

interface ImageUploadProps {
  onImageUpload: (base64: string, mimeType: string) => void;
  onImageDelete: () => void;
  imageNumber: number;
}

const ImageUpload: React.FC<ImageUploadProps> = ({ onImageUpload, onImageDelete, imageNumber }) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const errorTimeoutRef = useRef<number | null>(null);

  const clearError = useCallback(() => {
    if (errorTimeoutRef.current) {
      clearTimeout(errorTimeoutRef.current);
    }
    setError(null);
  }, []);

  const showError = useCallback((message: string) => {
    clearError();
    setError(message);
    errorTimeoutRef.current = window.setTimeout(() => {
      setError(null);
    }, 5000);
  }, [clearError]);

  useEffect(() => {
    return () => {
      if (errorTimeoutRef.current) {
        clearTimeout(errorTimeoutRef.current);
      }
    };
  }, []);


  const handleFileChange = useCallback(async (files: FileList | null) => {
    if (files && files[0]) {
      setIsProcessing(true);
      clearError();
      try {
        const { base64, mimeType } = await fileToBase64(files[0]);
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
        }
        setPreviewUrl(URL.createObjectURL(files[0]));
        onImageUpload(base64, mimeType);
      } catch (err) {
        console.error("Lỗi chuyển đổi tệp:", err);
        showError("Lỗi xử lý tệp.");
      } finally {
        setIsProcessing(false);
      }
    }
  }, [onImageUpload, previewUrl, clearError, showError]);

  const handleDrag = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    handleFileChange(e.dataTransfer.files);
  }, [handleFileChange]);

  const handleUrlPaste = useCallback(async (url: string) => {
    setIsProcessing(true);
    clearError();
    try {
        const { base64, mimeType } = await imageUrlToBase64(url);
        
        const fetchRes = await fetch(`data:${mimeType};base64,${base64}`);
        const blob = await fetchRes.blob();

        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
        }
        setPreviewUrl(URL.createObjectURL(blob));
        onImageUpload(base64, mimeType);
    } catch (err) {
        console.error("Lỗi tải ảnh từ URL:", err);
        showError(err instanceof Error ? err.message : "Đã xảy ra lỗi không xác định.");
    } finally {
        setIsProcessing(false);
    }
  }, [onImageUpload, previewUrl, clearError, showError]);

  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLDivElement>) => {
    if (isProcessing || previewUrl) return;
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    const urlRegex = /^(https?:\/\/[^\s$.?#].[^\s]*)$/i;
    if (pastedText && urlRegex.test(pastedText)) {
      handleUrlPaste(pastedText);
    } else {
        showError('Clipboard không chứa link hợp lệ.');
    }
  }, [handleUrlPaste, isProcessing, previewUrl, showError]);

  const onButtonClick = () => {
    inputRef.current?.click();
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    clearError();
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    onImageDelete();
  };
  
  const handleChangeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onButtonClick();
  };
  
  const baseStyle = "relative w-full aspect-square rounded-lg flex flex-col items-center justify-center text-center p-1 transition-all duration-300 group outline-none focus:ring-2 focus:ring-blue-400";
  const neumorphismNormal = "shadow-[5px_5px_10px_#a3b1c6,_-5px_-5px_10px_#ffffff] dark:shadow-[5px_5px_10px_#1e293b,_-5px_-5px_10px_#475569]";
  const neumorphismInset = "shadow-[inset_5px_5px_10px_#a3b1c6,inset_-5px_-5px_10px_#ffffff] dark:shadow-[inset_5px_5px_10px_#1e293b,inset_-5px_-5px_10px_#475569]";
  const hoverStyle = !previewUrl && !dragActive ? "hover:shadow-[2px_2px_5px_#a3b1c6,_-2px_-2px_5px_#ffffff] dark:hover:shadow-[2px_2px_5px_#1e293b,_-2px_-2px_5px_#475569]" : "";


  return (
    <div
      onDragEnter={handleDrag}
      onDragLeave={handleDrag}
      onDragOver={handleDrag}
      onDrop={handleDrop}
      onPaste={handlePaste}
      onClick={!previewUrl && !isProcessing ? onButtonClick : undefined}
      tabIndex={0}
      className={`${baseStyle} ${dragActive ? neumorphismInset : neumorphismNormal} ${hoverStyle} ${!previewUrl && !isProcessing ? 'cursor-pointer' : ''}`}
    >
      <span className="absolute top-1.5 left-1.5 bg-blue-600 text-white text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full z-10 shadow">{imageNumber}</span>
      <input
        ref={inputRef}
        type="file"
        accept="image/png, image/jpeg, image/webp"
        className="hidden"
        onChange={(e) => handleFileChange(e.target.files)}
      />
      {previewUrl ? (
        <>
          <img src={previewUrl} alt="Xem trước" className="w-full h-full object-contain rounded-md p-1" />
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-lg">
            <button title="Thay đổi" onClick={handleChangeClick} className="flex items-center justify-center text-white bg-black/50 w-9 h-9 rounded-full hover:bg-black/70">
              <PencilIcon />
            </button>
            <button title="Xóa" onClick={handleDelete} className="flex items-center justify-center text-white bg-black/50 w-9 h-9 rounded-full hover:bg-black/70">
              <TrashIcon />
            </button>
          </div>
        </>
      ) : isProcessing ? (
          <div className="flex flex-col items-center text-slate-500 dark:text-slate-400 p-2">
            <Spinner />
            <p className="mt-2 font-semibold text-xs leading-tight">Đang xử lý...</p>
          </div>
      ) : (
        <div className="flex flex-col items-center text-slate-500 dark:text-slate-400 p-2">
          {error ? (
              <p className="text-xs text-red-500 font-semibold text-center">{error}</p>
          ) : (
            <>
              <UploadIcon />
              <p className="mt-2 font-semibold text-xs leading-tight text-center">Nhấn, kéo thả, hoặc dán link</p>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default ImageUpload;