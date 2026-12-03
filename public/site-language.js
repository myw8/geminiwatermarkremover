(function initializeClearFrameLanguage() {
  const storageKey = 'clearframe-language';
  const chineseCountries = new Set(['CN', 'HK', 'MO', 'SG', 'TW']);
  const copy = {
    en: {
      howItWorks: 'Guide',
      imagesNav: 'Images',
      videosNav: 'Video',
      compareView: 'Compare',
      heroTitle: 'Gemini image watermark remover',
      heroText: 'Remove the star from saved Gemini images and keep their original size.',
      chooseFile: 'Choose images',
      trySample: 'Try a sample',
      dropTitle: 'Drop or paste images here.',
      dropNote: 'JPG, PNG, WebP · 20 MB per image',
      localBatch: 'Choose one or several. Your files stay on this device.',
      sampleCaption: 'Drag the handle to compare the same spot before and after.',
      sampleCompareLabel: 'Compare the original and processed sample',
      sampleOriginal: 'With watermark',
      sampleProcessed: 'After removal',
      sampleBefore: 'Pale Gemini sparkle on a dark, textured surface',
      sampleAfter: 'The same textured surface after removing the sparkle',
      result: 'Image preview',
      processed: 'Result',
      original: 'Original',
      copyResult: 'Copy result',
      download: 'Download PNG',
      downloadZip: 'Download ZIP',
      compareImages: 'Compare original and processed image',
      chooseAnother: 'Choose new images',
      batchProcessing: 'Batch processing',
      howTitle: 'Removing a Gemini watermark',
      step1Text: 'Open a downloaded Gemini image and check the bottom-right corner in the result. Save it as a PNG, or select several images to download a ZIP.',
      newImagesTitle: 'Can I turn off the logo for new images?',
      newImagesText: 'In Gemini, look under Settings → Media watermark. If you can turn it off there, it applies to images you make from that point on.',
      googleHelp: 'See Google’s watermark settings',
      watermarkScopeTitle: 'Which watermark does ClearFrame handle?',
      watermarkScopeText: 'ClearFrame works on supported visible Gemini logos. Some backgrounds may show a faint trace. You can still compare and save your result. Gemini uses a separate, invisible marker called SynthID.',
      videoGuide: 'Remove a visible Gemini or Veo watermark from a video',
      privacy: 'Privacy',
      privacyIntro: 'ClearFrame processes the files you select in your browser. Your images, videos, and results stay on your device.',
      privacyStorageTitle: 'What the browser keeps',
      privacyStorage: "Your language preference is saved in this browser. If you open an image in the video tool, or a video in the image tool, the browser holds a local copy until the other tool reads it. You can clear any copy left behind by removing this site's data in your browser settings.",
      privacyUseTitle: 'What you can process',
      privacyUse: 'Use files you own or have permission to edit. ClearFrame is designed for supported visible Gemini and Veo watermarks.',
      openSource: 'Open source',
      processing: 'Processing your file…'
    },
    zh: {
      howItWorks: '使用指南',
      imagesNav: '图片',
      videosNav: '视频',
      compareView: '对比',
      heroTitle: 'Gemini 图片去水印',
      heroText: '去除已下载图片上的 Gemini 星形水印，保留原图尺寸。',
      chooseFile: '选择图片',
      trySample: '试用示例',
      dropTitle: '也可以拖进来，或粘贴图片。',
      dropNote: 'JPG、PNG、WebP · 每张最大 20 MB',
      localBatch: '可以一次选多张，图片留在这台设备上。',
      sampleCaption: '拖动分隔线，看同一处去水印前后的变化。',
      sampleCompareLabel: '对比示例图去水印前后的效果',
      sampleOriginal: '带水印',
      sampleProcessed: '去除后',
      sampleBefore: '深色纹理上可见浅色的 Gemini 星形水印',
      sampleAfter: '同一处深色纹理，星形水印已去除',
      result: '图片预览',
      processed: '处理后',
      original: '原图',
      copyResult: '复制结果',
      download: '下载 PNG',
      downloadZip: '下载 ZIP',
      compareImages: '对比原图和处理后图片',
      chooseAnother: '换一批图片',
      batchProcessing: '批量处理',
      howTitle: '怎么去掉已保存图片上的 Gemini 水印？',
      step1Text: '选一张从 Gemini 下载的图片，看看处理前后右下角的变化，再保存为 PNG。一次选多张可以打包成 ZIP。',
      newImagesTitle: '新生成的图片可以关掉水印吗？',
      newImagesText: '在 Gemini 中打开「设置 → 媒体水印」。如果你的账号提供这个选项，就可以关掉可见水印。该设置适用于之后生成的图片，已下载的图片可以用上面的工具处理。',
      googleHelp: '查看 Google 官方设置说明',
      watermarkScopeTitle: 'ClearFrame 能处理哪些水印？',
      watermarkScopeText: 'ClearFrame 处理支持的 Gemini 可见水印。有些底纹会留下淡淡的痕迹，你可以先对比再保存。Gemini 还有一种看不见的来源标记，叫 SynthID。',
      videoGuide: '去除 Gemini 或 Veo 视频上的可见水印',
      privacy: '隐私说明',
      privacyIntro: 'ClearFrame 在浏览器里处理你选的文件。图片、视频和处理结果都留在你的设备上。',
      privacyStorageTitle: '浏览器会保留什么',
      privacyStorage: '语言偏好会保存在当前浏览器。如果你在视频工具里选了图片，或在图片工具里选了视频，浏览器会临时保留一份文件，交给对应工具读取。如果中途关闭了页面，可以在浏览器设置里清除本站数据。',
      privacyUseTitle: '可以处理哪些文件',
      privacyUse: '请处理你拥有或有权编辑的文件。ClearFrame 支持部分 Gemini 和 Veo 的可见水印。',
      openSource: '开源项目',
      processing: '正在处理你的文件…'
    }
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
    for (const attribute of ['alt', 'aria-label']) {
      document.querySelectorAll(`[data-i18n-${attribute}]`).forEach((element) => {
        const value = strings[element.getAttribute(`data-i18n-${attribute}`)];
        if (value) element.setAttribute(attribute, value);
      });
    }
    document.querySelectorAll('[data-language-toggle]').forEach((button) => { button.textContent = language === 'zh' ? 'English' : '中文'; button.setAttribute('aria-label', language === 'zh' ? 'Switch to English' : '切换至中文'); });
    document.dispatchEvent(new CustomEvent('clearframe-language-change', { detail: { language, strings } }));
  }
  function setLanguage(language, persist = true) { if (persist) localStorage.setItem(storageKey, language); applyLanguage(language); }
  window.ClearFrameLanguage = { detectLanguage, setLanguage, get language() { return document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'; } };
  document.addEventListener('DOMContentLoaded', () => { setLanguage(detectLanguage(), false); document.querySelectorAll('[data-language-toggle]').forEach((button) => button.addEventListener('click', () => setLanguage(window.ClearFrameLanguage.language === 'zh' ? 'en' : 'zh'))); });
}());
