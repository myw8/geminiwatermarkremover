(function () {
  const copy = {
    en: {
      title: 'Gemini video watermark remover',
      intro: 'Remove supported Gemini or Veo marks from a saved clip. Your video stays on this device.',
      choose: 'Choose a video',
      drop: 'You can also drag a video here.',
      formats: 'Short MP4 clips at 1080p work best.',
      actions: 'Video actions',
      preview: 'Video preview',
      original: 'Original',
      processed: 'Processed',
      both: 'Side by side',
      timeline: 'Video timeline',
      detect: 'Check for a watermark',
      replace: 'Choose another video',
      export: 'Process video',
      download: 'Download MP4',
      details: 'File details',
      note: 'The result is an MP4. Audio carries over when its format is compatible.',
      imageLink: 'Working with pictures? Use the image tool'
    },
    zh: {
      title: 'Gemini 视频去水印',
      intro: '处理已保存视频上的 Gemini 或 Veo 可见水印。视频留在这台设备上。',
      choose: '选择视频',
      drop: '也可以把视频拖到这里。',
      formats: '较短的 1080p MP4 视频更容易处理。',
      actions: '视频操作',
      preview: '视频预览',
      original: '原视频',
      processed: '处理后',
      both: '并排比较',
      timeline: '播放进度',
      detect: '检查水印',
      replace: '更换视频',
      export: '处理视频',
      download: '下载 MP4',
      details: '文件详情',
      note: '处理结果为 MP4。原音轨格式兼容时会一并保留。',
      imageLink: '要处理图片？打开图片工具'
    }
  };

  document.addEventListener('clearframe-language-change', ({ detail: { language } }) => {
    const strings = copy[language] || copy.en;
    document.querySelectorAll('[data-video-copy]').forEach((element) => {
      element.textContent = strings[element.dataset.videoCopy];
    });
    document.querySelectorAll('[data-video-aria]').forEach((element) => {
      element.setAttribute('aria-label', strings[element.dataset.videoAria]);
    });
  });
}());
