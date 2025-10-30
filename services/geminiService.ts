import { GoogleGenAI, Modality, GenerateContentResponse } from "@google/genai";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY is not defined in environment variables");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

/**
 * Converts a File object to a base64 encoded string.
 * @param file The file to convert.
 * @returns A promise that resolves with the base64 string and mime type.
 */
export const fileToBase64 = (file: File): Promise<{ base64: string, mimeType: string }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve({ base64, mimeType: file.type });
    };
    reader.onerror = (error) => reject(error);
  });
};

/**
 * Fetches an image from a URL and converts it to a base64 encoded string.
 * @param url The URL of the image to fetch.
 * @returns A promise that resolves with the base64 string and mime type.
 */
export const imageUrlToBase64 = async (url: string): Promise<{ base64: string, mimeType: string }> => {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Không thể tải ảnh từ link (lỗi HTTP ${response.status}).`);
    }

    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) {
      throw new Error('Link cung cấp không phải là một tệp ảnh.');
    }
    
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(',')[1];
        resolve({ base64, mimeType: blob.type });
      };
      reader.onerror = (error) => reject(new Error('Lỗi khi đọc dữ liệu ảnh.'));
    });
  } catch (error) {
     console.error("Lỗi khi lấy hoặc xử lý ảnh từ URL:", error);
     if (error instanceof TypeError) { // Usually indicates CORS or network error
        throw new Error('Không thể tải link do lỗi mạng hoặc chính sách CORS. Vui lòng thử link khác.');
     }
     // Re-throw custom errors from the try block or a generic one
     if (error instanceof Error) {
        throw error;
     }
     throw new Error('Lỗi không xác định khi xử lý link ảnh.');
  }
};


/**
 * Generates a try-on image using original clothing images and a text prompt.
 * @param images An array of objects, each containing a base64 encoded image and its mime type.
 * @param prompt The text prompt describing the desired output.
 * @returns A promise that resolves with the base64 string of the generated image.
 */
export const generateTryOnImage = async (images: { base64: string; mimeType: string }[], prompt: string): Promise<string> => {
  try {
    const imageParts = images.map(image => ({
      inlineData: {
        data: image.base64,
        mimeType: image.mimeType,
      },
    }));

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          ...imageParts,
          {
            text: prompt,
          },
        ],
      },
      config: {
        responseModalities: [Modality.IMAGE],
      },
    });
    
    // Find the image part in the response
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        const generatedBase64 = part.inlineData.data;
        return `data:${part.inlineData.mimeType};base64,${generatedBase64}`;
      }
    }

    // If no image is found, check for text which might contain an error or explanation
    for (const part of response.candidates[0].content.parts) {
      if (part.text) {
        throw new Error(`AI did not return an image. Response: ${part.text}`);
      }
    }

    throw new Error('Không nhận được ảnh từ AI. Phản hồi không chứa dữ liệu ảnh.');

  } catch (error) {
    console.error("Lỗi khi gọi Gemini API:", error);
    throw new Error('Đã xảy ra sự cố khi tạo ảnh. Vui lòng kiểm tra lại thông tin và thử lại.');
  }
};