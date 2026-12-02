import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AccountRecord,
  EXPENSE_CATEGORIES,
  ImageQualityReport,
  ReceiptItem,
  TransactionRecord,
} from '../types/fintrack';
import {
  analyzeGrayscalePixels,
  formatHryvnia,
  parseMoneyToCents,
  predictCategoryML,
} from '../utils/finance';
import { getCategoryVisual } from '../utils/categoryMeta';

interface ReceiptScanViewProps {
  accounts: AccountRecord[];
  history: TransactionRecord[];
  onSaveReceipt: (tx: Omit<TransactionRecord, 'id'>) => void;
}

type OcrEngine = 'local-ocr' | 'cloud-ai' | 'local-ollama';

function generateSampleReceiptImage(mode: 'good' | 'bad'): string {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 560;
  const ctx = canvas.getContext('2d')!;

  if (mode === 'bad') {
    ctx.fillStyle = '#1b1d1c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#2d302e';
    ctx.font = '18px sans-serif';
    ctx.fillText('...нечіткий текст у темряві...', 90, 260);
    return canvas.toDataURL('image/jpeg', 0.4);
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#d1d5db';
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('ТОВ "АТБ-МАРКЕТ"', 115, 64);
  ctx.font = '15px monospace';
  ctx.fillText('ФІСКАЛЬНИЙ ЧЕК № 40812', 128, 94);
  ctx.fillText('--------------------------------------', 42, 122);

  const lines = [
    ['Молоко Галичина 2.5%', '48.90'],
    ['Хліб Бородинський', '32.50'],
    ['Сир Комо Голландський', '94.20'],
    ['Яблука Голден 1.2кг', '56.40'],
    ['Кава мелена Jacobs', '189.00'],
  ];
  let y = 165;
  for (const [name, price] of lines) {
    ctx.fillText(name, 42, y);
    ctx.fillText(price, 360, y);
    y += 46;
  }

  ctx.fillText('--------------------------------------', 42, y + 12);
  ctx.font = 'bold 22px monospace';
  ctx.fillText('ДО СПЛАТИ:', 42, y + 52);
  ctx.fillText('421.00 ГРН', 295, y + 52);

  return canvas.toDataURL('image/png');
}

function extractMimeType(dataUrl: string): string {
  const match = dataUrl.match(/^data:([^;]+);base64,/);
  return match ? match[1] : 'image/jpeg';
}

function runCanvasQualityCheck(dataUrl: string): Promise<ImageQualityReport> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const targetW = 320;
      const targetH = Math.max(
        90,
        Math.round((img.height / Math.max(1, img.width)) * targetW)
      );
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const { data } = ctx.getImageData(0, 0, targetW, targetH);
      const gray = new Uint8Array(targetW * targetH);
      for (let i = 0; i < targetW * targetH; i++) {
        const p = i * 4;
        gray[i] = Math.round(
          0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]
        );
      }
      resolve(analyzeGrayscalePixels(gray, targetW, targetH));
    };
    img.onerror = () => {
      resolve({
        isOk: false,
        brightness: 0,
        sharpness: 0,
        reason: 'both',
        message: 'Не вдалося прочитати зображення.',
      });
    };
    img.src = dataUrl;
  });
}

export function ReceiptScanView({
  accounts,
  history,
  onSaveReceipt,
}: ReceiptScanViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [ocrEngine, setOcrEngine] = useState<OcrEngine>('local-ocr');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState('');

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [qualityReport, setQualityReport] = useState<ImageQualityReport | null>(
    null
  );
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');
  const [partialNotice, setPartialNotice] = useState('');
  const [rawOcrText, setRawOcrText] = useState('');

  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState<string>('Продукти');
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id ?? '');
  const [items, setItems] = useState<ReceiptItem[]>([]);
  const [savedNotice, setSavedNotice] = useState('');

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      setCameraStream(null);
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      setCameraStream(stream);
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setCameraError(
        'Камера недоступна у браузері або доступ заборонено. Завантажте фото чека з файлу або скористайтесь тестовими прикладами.'
      );
    }
  };

  const captureFromCamera = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    stopCamera();
    await processReceiptImage(dataUrl);
  };

  const processReceiptImage = async (
    dataUrl: string,
    ignoreQuality = false
  ) => {
    setSavedNotice('');
    setParseError('');
    setPartialNotice('');
    setRawOcrText('');
    setPreviewUrl(dataUrl);
    setItems([]);

    const report = await runCanvasQualityCheck(dataUrl);
    setQualityReport(report);

    if (!report.isOk && !ignoreQuality) {
      return;
    }

    setParsing(true);
    try {
      if (ocrEngine === 'local-ollama') {
        const blobRes = await fetch(dataUrl);
        const blob = await blobRes.blob();
        const formData = new FormData();
        formData.append('file', blob, 'receipt.jpg');
        const res = await fetch('http://localhost:8000/check-receipt', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (!res.ok || data.ok === false) {
          setParseError(
            data.error ||
              'Локальний сервер Ollama (localhost:8000) не зміг розпізнати чек.'
          );
          return;
        }
        applyParsedResult(data);
        return;
      }

      const endpoint =
        ocrEngine === 'cloud-ai' ? '/api/receipt/parse' : '/api/receipt/ocr';
      const mimeType = extractMimeType(dataUrl);

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setParseError(data.error || 'Не вдалося розпізнати чек.');
        return;
      }

      if (data.isReadable === false) {
        setQualityReport({
          isOk: false,
          brightness: report.brightness,
          sharpness: report.sharpness,
          reason: 'too_blurry',
          message:
            data.qualityMessage ||
            'Не вдалося прочитати текст на чеку. Зробіть чіткіше фото.',
        });
        return;
      }

      if (typeof data.rawText === 'string') {
        setRawOcrText(data.rawText);
      }

      applyParsedResult(data);
    } catch {
      setParseError(
        ocrEngine === 'local-ollama'
          ? 'Не вдалося підключитися до http://localhost:8000/check-receipt. Запустіть Python FastAPI сервер.'
          : 'Помилка з’єднання під час розпізнавання чека.'
      );
    } finally {
      setParsing(false);
    }
  };

  const applyParsedResult = (data: {
    merchant?: string;
    suggestedCategory?: string;
    category?: string;
    rawText?: string;
    isPartial?: boolean;
    items?: Array<{ name?: string; price?: number }>;
  }) => {
    const parsedMerchant = data.merchant || 'Чек з магазину';
    setMerchant(parsedMerchant);

    let parsedItems: ReceiptItem[] = Array.isArray(data.items)
      ? data.items.map((it, idx) => ({
          id: `item-${Date.now()}-${idx}`,
          name: it.name || `Товар ${idx + 1}`,
          price: typeof it.price === 'number' ? it.price.toFixed(2) : '0.00',
        }))
      : [];

    const hasAnyText =
      Boolean(data.rawText && data.rawText.trim().length > 0) ||
      Boolean(data.merchant && data.merchant.trim().length > 0);

    if (parsedItems.length === 0 && hasAnyText) {
      const firstLine = (data.rawText || '')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .find((s) => s.length >= 2);
      parsedItems = [
        {
          id: `item-${Date.now()}-0`,
          name: firstLine || parsedMerchant || 'Позиція з чека',
          price: '0.00',
        },
      ];
    }

    if (data.isPartial || (parsedItems.length > 0 && parsedItems.every((i) => i.price === '0.00'))) {
      setPartialNotice(
        'Зчитано частину чека. Відредагуйте назву або ціну позиції вручну чи додайте ще товари.'
      );
    }

    setItems(parsedItems);

    const catFromRes = data.suggestedCategory || data.category;
    if (
      catFromRes &&
      EXPENSE_CATEGORIES.includes(
        catFromRes as (typeof EXPENSE_CATEGORIES)[number]
      )
    ) {
      setCategory(catFromRes);
    } else {
      const combinedText = `${parsedMerchant} ${parsedItems
        .map((i) => i.name)
        .join(' ')}`;
      setCategory(predictCategoryML(combinedText, history).category);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void processReceiptImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleTestSample = (mode: 'good' | 'bad') => {
    stopCamera();
    const url = generateSampleReceiptImage(mode);
    void processReceiptImage(url);
  };

  const updateItem = (id: string, field: 'name' | 'price', val: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: val } : item))
    );
  };

  const addEmptyItem = () => {
    setItems((prev) => [
      ...prev,
      { id: `item-${Date.now()}`, name: '', price: '0.00' },
    ]);
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const totalCents = items.reduce((sum, item) => {
    const cents = parseMoneyToCents(item.price) ?? 0;
    return sum + cents;
  }, 0);

  const handleAddToCategory = () => {
    if (totalCents <= 0) {
      setParseError('Додайте принаймні один товар із ціною більше 0.');
      return;
    }
    const acc = accounts.find((a) => a.id === accountId);
    const itemsSummary = items
      .map((i) => i.name.trim())
      .filter(Boolean)
      .join(', ');

    onSaveReceipt({
      title: merchant.trim() || `Чек (${category})`,
      category,
      amountCents: totalCents,
      type: 'expense',
      date: new Date().toISOString(),
      accountId: acc?.id,
      accountName: acc?.name,
      comment: itemsSummary,
    });

    setSavedNotice(
      `Додано ${formatHryvnia(totalCents)} у категорію «${category}»!`
    );
    setItems([]);
    setMerchant('');
    setPreviewUrl(null);
    setQualityReport(null);
    setRawOcrText('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1F2937]">
            Сканувати чек
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Перевірка якості фото, OCR-зчитування товарів і додавання в категорію
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-[#E5E5E5] rounded-xl">
          {(
            [
              { id: 'local-ocr', label: 'Локальний OCR' },
              { id: 'cloud-ai', label: 'Cloud AI' },
              { id: 'local-ollama', label: 'Ollama (8000)' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setOcrEngine(mode.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                ocrEngine === mode.id
                  ? 'bg-[#1D4D3E] text-white'
                  : 'text-[#6B7280] hover:text-[#1F2937]'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Camera / Upload / Quality Check */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#E5E5E5] p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={cameraActive ? stopCamera : startCamera}
              className="flex-1 min-w-[130px] py-2.5 px-3 rounded-xl bg-[#1D4D3E] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#163B2F] cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>{cameraActive ? 'Вимкнути камеру' : 'Зробити фото'}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 min-w-[130px] py-2.5 px-3 rounded-xl bg-[#E8F4EE] text-[#1D4D3E] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#D4EED8] cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Обрати файл</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-[#6B7280]">
              Тестові приклади:
            </span>
            <button
              type="button"
              onClick={() => handleTestSample('good')}
              className="px-2.5 py-1 rounded-lg bg-[#F3F5F4] text-[11px] font-bold text-[#1D4D3E] hover:bg-[#E8F4EE] cursor-pointer"
            >
              Чіткий чек (АТБ)
            </button>
            <button
              type="button"
              onClick={() => handleTestSample('bad')}
              className="px-2.5 py-1 rounded-lg bg-[#FFF0F2] text-[11px] font-bold text-[#E11D48] hover:bg-[#FFE4E6] cursor-pointer"
            >
              Темне / розмите фото
            </button>
          </div>

          {cameraError && (
            <p className="text-xs font-medium text-[#E11D48] bg-[#FFF0F2] p-3 rounded-xl">
              {cameraError}
            </p>
          )}

          {cameraActive && (
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3]">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              </div>
              <button
                type="button"
                onClick={captureFromCamera}
                className="w-full py-2.5 rounded-xl bg-[#059669] text-white text-sm font-bold cursor-pointer"
              >
                Сфотографувати чек
              </button>
            </div>
          )}

          {previewUrl && !cameraActive && (
            <div className="rounded-xl overflow-hidden border border-[#E5E5E5] bg-[#F3F5F4]">
              <img
                src={previewUrl}
                alt="Попередній перегляд чека"
                className="w-full max-h-72 object-contain mx-auto"
              />
            </div>
          )}

          {qualityReport && !qualityReport.isOk && (
            <div
              role="alert"
              className="rounded-xl bg-[#FFF0F2] border border-[#FECDD3] p-4 space-y-2.5"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#E11D48] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#9F1239]">
                    Недостатня якість фото
                  </p>
                  <p className="text-xs text-[#BE123C] leading-relaxed">
                    {qualityReport.message}
                  </p>
                  <p className="text-[11px] font-mono-num text-[#9F1239]/80">
                    Яскравість: {qualityReport.brightness}/255 · Чіткість:{' '}
                    {qualityReport.sharpness}
                  </p>
                </div>
              </div>
              {previewUrl && (
                <button
                  type="button"
                  onClick={() => void processReceiptImage(previewUrl, true)}
                  className="text-xs font-bold text-[#9F1239] underline cursor-pointer"
                >
                  Все одно спробувати розпізнати
                </button>
              )}
            </div>
          )}

          {qualityReport && qualityReport.isOk && (
            <div className="rounded-xl bg-[#E8F4EE] p-3 flex items-center gap-2.5 text-xs font-semibold text-[#1D4D3E]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {qualityReport.message} (Яскравість: {qualityReport.brightness},
                Чіткість: {qualityReport.sharpness})
              </span>
            </div>
          )}
        </section>

        {/* Right: Editable Items List & Add to Category */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-[#E5E5E5] p-5 space-y-5">
          {savedNotice && (
            <div className="rounded-xl bg-[#D5F8E8] p-3.5 text-sm font-bold text-[#065F46] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          {parsing && (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-sm font-semibold text-[#1D4D3E]">
              <Loader2 className="w-7 h-7 animate-spin" />
              <span>Зчитуємо товари та ціни з чека...</span>
            </div>
          )}

          {(parseError || partialNotice) && (
            <div className="space-y-2">
              {parseError && (
                <p className="text-xs font-semibold text-[#E11D48] bg-[#FFF0F2] p-3 rounded-xl">
                  {parseError}
                </p>
              )}
              {partialNotice && (
                <p className="text-xs font-semibold text-[#92400E] bg-[#FFF8E3] p-3 rounded-xl">
                  {partialNotice}
                </p>
              )}
              {rawOcrText && (
                <details className="rounded-xl bg-[#F3F5F4] p-3 text-xs text-[#4B5563]">
                  <summary className="font-bold cursor-pointer">
                    Показати зчитаний OCR текст
                  </summary>
                  <pre className="mt-2 whitespace-pre-wrap font-mono text-[11px]">
                    {rawOcrText}
                  </pre>
                </details>
              )}
            </div>
          )}

          {!parsing && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="receipt-merchant"
                    className="block text-xs font-bold text-[#4B5563] mb-1"
                  >
                    Магазин
                  </label>
                  <input
                    id="receipt-merchant"
                    type="text"
                    value={merchant}
                    onChange={(e) => setMerchant(e.target.value)}
                    placeholder="Наприклад: Сільпо або АТБ"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-sm font-semibold"
                  />
                </div>

                <div>
                  <label
                    htmlFor="receipt-account"
                    className="block text-xs font-bold text-[#4B5563] mb-1"
                  >
                    Рахунок списання
                  </label>
                  <select
                    id="receipt-account"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-sm font-medium"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Editable Products List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#1F2937]">
                    Товари та ціни (можна редагувати)
                  </h2>
                  <button
                    type="button"
                    onClick={addEmptyItem}
                    className="text-xs font-bold text-[#1D4D3E] flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Додати позицію</span>
                  </button>
                </div>

                {items.length === 0 ? (
                  <div className="rounded-xl bg-[#F3F5F4] p-6 text-center text-xs text-[#6B7280]">
                    Зробіть фото чека, завантажте файл або натисніть «Чіткий чек (АТБ)», щоб побачити розпізнаний список товарів.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {items.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 bg-[#F3F5F4] rounded-xl p-2"
                      >
                        <input
                          type="text"
                          value={item.name}
                          aria-label={`Назва товару ${idx + 1}`}
                          onChange={(e) =>
                            updateItem(item.id, 'name', e.target.value)
                          }
                          placeholder={`Товар ${idx + 1}`}
                          className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-white border border-[#E5E5E5] text-sm font-medium"
                        />
                        <div className="relative w-28 shrink-0">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={item.price}
                            aria-label={`Ціна товару ${idx + 1}`}
                            onChange={(e) =>
                              updateItem(item.id, 'price', e.target.value)
                            }
                            className="w-full pl-2.5 pr-7 py-1.5 rounded-lg bg-white border border-[#E5E5E5] text-sm font-bold font-mono-num text-right"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#6B7280]">
                            ₴
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Видалити ${item.name || 'позицію'}`}
                          className="w-8 h-8 rounded-lg text-[#9CA3AF] hover:text-[#E11D48] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Category Picker + Total + Add to Category CTA */}
              <div className="pt-3 border-t border-[#F0F2F1] space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label
                      htmlFor="receipt-category"
                      className="block text-xs font-bold text-[#4B5563] mb-1"
                    >
                      Категорія бюджету
                    </label>
                    <select
                      id="receipt-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F3F5F4] border border-[#E5E5E5] text-sm font-semibold"
                    >
                      {EXPENSE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {getCategoryVisual(cat).emoji} {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-xl bg-[#F3F5F4] px-4 py-2.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#6B7280]">
                      Разом:
                    </span>
                    <span className="text-lg font-extrabold font-mono-num text-[#1F2937]">
                      {formatHryvnia(totalCents)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCategory}
                  disabled={totalCents <= 0}
                  className="w-full py-3 rounded-xl bg-[#1D4D3E] text-white text-sm font-bold hover:bg-[#163B2F] disabled:opacity-45 transition-colors cursor-pointer"
                >
                  Додати в категорію «{category}»
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
