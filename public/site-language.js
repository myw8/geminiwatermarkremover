(function initializeClearFrameLanguage() {
  const storageKey = 'clearframe-language';
  const chineseCountries = new Set(['CN', 'HK', 'MO', 'SG', 'TW']);
  const copy = {
    en: { imageTool: 'Image tool', howItWorks: 'How it works', videoTool: 'Video tool', heroTitle: 'Remove Gemini<br><em>watermarks locally.</em>', heroText: 'Drop in an image or video. ClearFrame processes supported Gemini and Veo watermarks in your browser, so your original files stay on your device.', trustLocal: '✓ Local in-browser processing', trustBatch: '✓ Batch image support', dropTitle: 'Drop a file here, or choose one', dropText: 'Images are processed here. Video opens the dedicated video tool.', chooseFile: 'Choose file', dropNote: 'Image limit 20 MB · Your files never leave this device', result: 'Result', processed: 'Processed', original: 'Original', copyResult: 'Copy result', download: 'Download', chooseAnother: 'Choose another', batchProcessing: 'Batch processing', howTitle: 'As simple as a drop.', step1Title: 'Choose media', step1Text: 'Drop in one image, a batch of images, or a video.', step2Title: 'Process locally', step2Text: 'The engine analyzes watermark structure on your device.', step3Title: 'Save your result', step3Text: 'Compare versions, then copy or download the result.', footerText: 'Built for cleaner frames. Your files stay on your device.', privacy: 'Privacy', openSource: 'Open source', processing: 'Processing your file…' },
    zh: { imageTool: '图片工具', howItWorks: '使用方式', videoTool: '视频工具', heroTitle: '在本地清理 Gemini<br><em>图片与视频水印。</em>', heroText: '拖入图片或视频即可开始。ClearFrame 在浏览器本地处理支持的 Gemini 与 Veo 水印，原始文件不会上传。', trustLocal: '✓ 浏览器本地处理', trustBatch: '✓ 支持批量图片', dropTitle: '拖入文件，或点击选择', dropText: '图片会在当前页面处理；视频将进入专用处理流程。', chooseFile: '选择文件', dropNote: '最大图片大小 20 MB · 文件不会离开你的设备', result: '处理结果', processed: '处理后', original: '原图', copyResult: '复制结果', download: '下载结果', chooseAnother: '更换文件', batchProcessing: '批量处理', howTitle: '简单得像一次拖拽。', step1Title: '选择素材', step1Text: '拖入一张图片、多张图片或一个视频。', step2Title: '本地分析', step2Text: '引擎仅在你的设备上分析水印结构。', step3Title: '保存结果', step3Text: '对比处理前后，再复制或下载结果。', footerText: '让画面更干净，文件始终留在你的设备上。', privacy: '隐私说明', openSource: '开源项目', processing: '正在处理你的文件…' }
  };
  function detectLanguage() {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'en' || saved === 'zh') return saved;
    const country = typeof window.__CLEARFRAME_COUNTRY__ === 'string' ? window.__CLEARFRAME_COUNTRY__.trim().toUpperCase() : '';
    if (chineseCountries.has(country)) return 'zh';
    return (navigator.languages || [navigator.language || 'en']).some((language) => String(language).toLowerCase().startsWith('zh')) ? 'zh' : 'en';
  }
  function applyLanguage(language) {
    const strings = copy[language] || copy.en;
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
    document.querySelectorAll('[data-i18n]').forEach((element) => { if (strings[element.dataset.i18n]) element.textContent = strings[element.dataset.i18n]; });
    document.querySelectorAll('[data-i18n-html]').forEach((element) => { if (strings[element.dataset.i18nHtml]) element.innerHTML = strings[element.dataset.i18nHtml]; });
    document.querySelectorAll('[data-language-toggle]').forEach((button) => { button.textContent = language === 'zh' ? 'English' : '中文'; button.setAttribute('aria-label', language === 'zh' ? 'Switch to English' : '切换至中文'); });
    document.dispatchEvent(new CustomEvent('clearframe-language-change', { detail: { language, strings } }));
  }
  function setLanguage(language, persist = true) { if (persist) localStorage.setItem(storageKey, language); applyLanguage(language); }
  window.ClearFrameLanguage = { detectLanguage, setLanguage, get language() { return document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'; } };
  document.addEventListener('DOMContentLoaded', () => { setLanguage(detectLanguage(), false); document.querySelectorAll('[data-language-toggle]').forEach((button) => button.addEventListener('click', () => setLanguage(window.ClearFrameLanguage.language === 'zh' ? 'en' : 'zh'))); });
}());
