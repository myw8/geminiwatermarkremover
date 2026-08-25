(function () {
  const copy = {
    en: {
      title: 'Local video processing', intro: 'Decode, process, and export MP4 in your browser. Original files are not uploaded.', scope: 'For supported Gemini / Veo-style bottom-right watermarks. Video is re-encoded; audio is preserved when supported.', compare: 'Before / after', waiting: 'Waiting for video', original: 'Choose or drop media', result: 'Your result appears here after export', choose: 'Choose file', drop: 'Video is processed here; images return to the image tool. Short videos and 1080p MP4 usually work best.', automatic: 'Automatic processing', cleanup: 'Automatic watermark cleanup', cleanupText: 'Watermarks are detected after selection and cleaned locally during export.', detect: 'Detect', reset: 'Reset', export: 'Export clean video', download: 'Download', details: 'Video details', detection: 'Detection', note: 'Export re-encodes the video track and preserves the audio track when the MP4 codec is supported.'
    },
    zh: {
      title: '视频本地处理', intro: '在浏览器内解码、处理并导出 MP4。原始文件不会上传。', scope: '适用于支持的 Gemini / Veo 风格右下角水印。视频会重新编码，支持时保留音频轨。', compare: '处理前后对比', waiting: '等待视频', original: '选择或拖入媒体文件', result: '导出完成后在此查看结果', choose: '选择文件', drop: '视频会在本页处理，图片会回到图片工具。短视频和 1080p MP4 通常有更好的浏览器兼容性。', automatic: '自动处理', cleanup: '自动水印清理', cleanupText: '选择视频后自动检测水印，并在导出时于本地完成处理。', detect: '检测', reset: '重置', export: '导出处理后的视频', download: '下载结果', details: '视频信息', detection: '检测结果', note: '导出会重新编码视频轨，并在支持时保留音频轨。'
    }
  };
  function apply(language) {
    const text = copy[language] || copy.en;
    const set = (selector, value) => { const element = document.querySelector(selector); if (element) element.textContent = value; };
    set('.video-brand + h1', text.title); set('.video-brand + h1 + p', text.intro);
    const headerCopy = document.querySelector('.shell > header > p'); if (headerCopy) headerCopy.textContent = text.scope;
    set('.workspace .panel-head > span:first-child', text.compare); set('#progressText', text.waiting); set('#originalEmpty', text.original); set('#processedEmpty', text.result);
    set('#dropzone strong', text.choose); set('#dropzone .muted', text.drop); set('.side .panel-head', text.automatic);
    set('#autoPresetSummary strong', text.cleanup); set('#autoPresetSummary span', text.cleanupText); set('#detectBtn', text.detect); set('#resetBtn', text.reset); set('#processBtn', text.export); set('#downloadBtn', text.download);
    const heads = document.querySelectorAll('.side .panel > .panel-head'); if (heads[1]) heads[1].textContent = text.details; if (heads[2]) heads[2].textContent = text.detection;
    set('.note', text.note);
  }
  document.addEventListener('clearframe-language-change', (event) => apply(event.detail.language));
  document.addEventListener('DOMContentLoaded', () => setTimeout(() => apply(window.ClearFrameLanguage?.language || 'en'), 0));
}());
