
import { GoogleGenAI, Modality } from "@google/genai";

const decode = (base64: string) => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

const decodeAudioData = async (
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> => {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
};

export const getChapterVerseCount = async (bookName: string, chapter: number): Promise<number> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  const prompt = `أجب برقم فقط: كم عدد الآيات في سفر ${bookName}، الأصحاح ${chapter}؟
  تأكد من الدقة التاريخية والكنسية (ترجمة فاندايك أو المشتركة).`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: [{ text: prompt }] }],
  });

  const text = response.text?.trim() || "";
  // Extract the first number found in the text to be safe
  const match = text.match(/\d+/);
  const count = match ? parseInt(match[0]) : 0;
  
  return isNaN(count) || count === 0 ? 30 : count;
};

export const generateBibleAudio = async (
  bookName: string,
  chapter: number,
  startVerse: number,
  endVerse: number
): Promise<{ buffer: AudioBuffer; text: string }> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  
  // Step 1: Fetch the actual text with full Tashkeel (diacritics)
  const textPrompt = `أريد نص الكتاب المقدس (الترجمة العربية المشتركة أو فاندايك) لسفر ${bookName}، الأصحاح ${chapter}، من الآية ${startVerse} إلى الآية ${endVerse}.
  يجب أن يكون النص مشكلاً تشكيلاً كاملاً ودقيقاً (بالحركات) لضمان النطق الصحيح.
  أعطني النص فقط بدون أي مقدمات أو هوامش.`;

  const textResponse = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: [{ text: textPrompt }] }],
  });

  const bibleText = textResponse.text?.trim() || "";
  if (!bibleText) {
    throw new Error("فشل في استرجاع نص الآيات");
  }

  // Step 2: Generate audio from the fetched text
  const audioPrompt = `أقرأ النص التالي من الكتاب المقدس بصوت واضح وطبيعي. 
  الأسلوب: قراءة هادئة ومباشرة، مع مراعاة التشكيل ومخارج الحروف بدقة عالية. 
  تجنب الإطالة في الكلام أو المبالغة في العمق، واجعل النطق طبيعياً وسلساً كما في القراءة اليومية الوقورة.
  
  النص المراد قراءته:
  ${bibleText}`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: audioPrompt }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Charon' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error("لم يتم استلام بيانات صوتية من الخادم");
  }

  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  const audioData = decode(base64Audio);
  const buffer = await decodeAudioData(audioData, audioContext, 24000, 1);
  
  return { buffer, text: bibleText };
};
