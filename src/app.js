import { zipSync } from 'fflate';
import {
    WatermarkEngine,
    detectWatermarkConfig,
    calculateWatermarkPosition
} from './core/watermarkEngine.js';
import { WatermarkWorkerClient, canUseWatermarkWorker } from './core/workerClient.js';
import {
    isConfirmedWatermarkDecision,
    resolveDisplayWatermarkInfo,
    resolveProcessedStatusPresentation
} from './core/watermarkDisplay.js';
import { canvasToBlob } from './core/canvasBlob.js';
import {
    loadImage,
    setStatusMessage,
    showLoading,
    hideLoading
} from './utils.js';
import {
    consumeDebugFileHandoff,
    getDebugFileKind,
    saveDebugFileHandoff
} from './shared/debugFileHandoff.js';

const TEXT = {
    loading: 'Loading resources... / 正在加载资源...',
    size: 'Size / 尺寸',
    watermark: 'Detected watermark / 检测到的水印',
    position: 'Position / 位置',
    status: 'Status / 状态',
    removed: 'Watermark removed / 水印已移除',
    skipped: 'No removable watermark detected; the original was preserved. / 未检测到可移除水印，已保留原图。',
    visibleResidual: 'Processed. Check the watermark area for a faint mark. / 已处理，右下角可能有残影，可对比原图。',
    possibleContentDamage: 'Best result created. Please review the watermark area. / 已生成最佳结果，请检查水印区域。',
    mixedQualityWarning: 'Best result created; residuals or local distortion may remain. / 已生成最佳结果，可能有残影或局部失真。',
    unsupported: 'Your browser does not support image copying. / 浏览器不支持复制图片。',
    copied: 'Copied! / 已复制！',
    copy: 'Copy result / 复制结果',
    copyFailed: 'Copy failed / 复制失败',
    unsupportedFile: 'Choose a JPG, PNG, WebP image, or MP4/WebM/MOV video. / 请选择 JPG、PNG、WebP 图片，或 MP4/WebM/MOV 视频。',
    fileTooLarge: 'Images over 20 MB cannot be processed here. Video opens the video tool. / 图片超过 20 MB 无法在此处理，视频会进入视频工具。',
    skippedLargeImages: 'Images over 20 MB were skipped. / 已跳过超过 20 MB 的图片。',
    skippedUnsupportedFiles: 'Only JPG, PNG and WebP images are included. / 只处理 JPG、PNG 和 WebP 图片。',
    handoffVideo: 'Opening the video tool... / 正在进入视频工具...',
    progress: 'Progress / 已检查',
    ready: 'ready / 可下载',
    pending: 'Waiting / 等待处理',
    loadingImage: 'Loading image... / 读取图片...',
    processing: 'Processing... / 正在处理...',
    processFailed: 'Could not process this image. / 无法处理这张图片。',
    loadingSample: 'Loading the sample… / 正在加载示例…',
    sampleFailed: 'Could not load the sample. You can choose your own images. / 无法加载示例，可以选择自己的图片。',
    zipFailed: 'Could not create the ZIP. Download the images individually below. / 无法生成 ZIP，可在下方逐张下载。',
    original: 'Original / 原图',
    processed: 'Processed / 处理后',
    download: 'Download PNG / 下载 PNG'
};

let enginePromise = null;
let workerClient = null;
let currentItem = null;
let imageQueue = [];
let processedCount = 0;
let activeBatchId = 0;
let pendingSample = null;

const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const singlePreview = document.getElementById('singlePreview');
const multiPreview = document.getElementById('multiPreview');
const imageList = document.getElementById('imageList');
const progressText = document.getElementById('progressText');
const originalImage = document.getElementById('originalImage');
const processedImage = document.getElementById('processedImage');
const originalInfo = document.getElementById('originalInfo');
const processedInfo = document.getElementById('processedInfo');
const downloadBtn = document.getElementById('downloadBtn');
const copyBtn = document.getElementById('copyBtn');
const resetBtn = document.getElementById('resetBtn');
const batchResetBtn = document.getElementById('batchResetBtn');
const processedOverlay = document.getElementById('processedOverlay');
const sliderHandle = document.getElementById('sliderHandle');
const comparisonSlider = document.getElementById('comparisonSlider');
const imageViewOptions = document.getElementById('imageViewOptions');
const imageComparisonStage = document.getElementById('imageComparisonStage');
const trySampleBtn = document.getElementById('trySampleBtn');
const batchDownloadBtn = document.getElementById('batchDownloadBtn');

function label(key) {
    const message = TEXT[key];
    const language = window.ClearFrameLanguage?.language;
    return language ? message.split(' / ')[language === 'zh' ? 1 : 0] : message;
}

function trackImageAction(event, details = {}) {
    if (trySampleBtn && Array.isArray(window.dataLayer)) {
        window.dataLayer.push({ event, ...details });
    }
}

async function getEngine() {
    if (!enginePromise) {
        enginePromise = WatermarkEngine.create().catch((error) => {
            enginePromise = null;
            throw error;
        });
    }
    return enginePromise;
}

function getEstimatedWatermarkInfo(item) {
    if (!item?.originalImg) return null;
    const { width, height } = item.originalImg;
    const config = detectWatermarkConfig(width, height);
    const position = calculateWatermarkPosition(width, height, config);
    return {
        size: config.logoSize,
        position,
        config
    };
}

function disableWorkerClient(reason) {
    if (!workerClient) return;
    console.warn('disable worker path, fallback to main thread:', reason);
    workerClient.dispose();
    workerClient = null;
}

function cleanupCurrentItem() {
    if (!currentItem) return;
    if (currentItem.originalUrl) URL.revokeObjectURL(currentItem.originalUrl);
    if (currentItem.processedUrl) URL.revokeObjectURL(currentItem.processedUrl);
    currentItem = null;
}

function cleanupBatchItems() {
    activeBatchId++;
    imageQueue.forEach((item) => {
        if (item.originalUrl) URL.revokeObjectURL(item.originalUrl);
        if (item.processedUrl) URL.revokeObjectURL(item.processedUrl);
    });
    imageQueue = [];
    processedCount = 0;
}

async function init() {
    try {
        showLoading(TEXT.loading);

        if (canUseWatermarkWorker()) {
            try {
                workerClient = new WatermarkWorkerClient({
                    workerUrl: './workers/watermark-worker.js'
                });
            } catch (workerError) {
                console.warn('worker unavailable, fallback to main thread:', workerError);
                workerClient = null;
            }
        }

        if (!workerClient) {
            getEngine().catch((error) => {
                console.warn('main thread engine warmup failed:', error);
            });
        }

        hideLoading();
        setupEventListeners();
        setupSlider();
        await consumePendingImageHandoff();
    } catch (error) {
        hideLoading();
        console.error('initialize error:', error);
    }
}

function setupEventListeners() {
    const chooseControl = uploadArea.querySelector('.choose-button') || uploadArea;
    chooseControl.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', handleFileSelect);
    trySampleBtn?.addEventListener('click', trySample);
    batchDownloadBtn?.addEventListener('click', downloadBatch);
    document.addEventListener('clearframe-language-change', () => {
        renderSingleImageMeta(currentItem);
        if (currentItem?.processedBlob) renderSingleProcessedMeta(currentItem);
        imageQueue.forEach((item) => {
            const card = document.getElementById(`card-${item.id}`);
            card.querySelectorAll('[data-result-copy]').forEach((element) => {
                element.textContent = label(element.dataset.resultCopy);
            });
            renderImageCardStatus(item);
        });
        updateProgress();
    });

    document.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('border-primary', 'bg-emerald-50');
    });

    document.addEventListener('dragleave', (e) => {
        if (e.clientX === 0 && e.clientY === 0) {
            uploadArea.classList.remove('border-primary', 'bg-emerald-50');
        }
    });

    document.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('border-primary', 'bg-emerald-50');
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleFiles(Array.from(e.dataTransfer.files));
        }
    });

    document.addEventListener('paste', (e) => {
        const items = e.clipboardData.items;
        const files = [];
        for (let i = 0; i < items.length; i++) {
            if (items[i].kind === 'file') {
                files.push(items[i].getAsFile());
            }
        }
        if (files.length > 0) handleFiles(files);
    });

    const chooseNewFiles = imageViewOptions ? () => fileInput.click() : reset;
    resetBtn.addEventListener('click', chooseNewFiles);
    batchResetBtn.addEventListener('click', chooseNewFiles);
    window.addEventListener('beforeunload', () => {
        cleanupBatchItems();
        disableWorkerClient('beforeunload');
    });
}

function reset() {
    pendingSample?.abort();
    cleanupCurrentItem();
    cleanupBatchItems();
    singlePreview.style.display = 'none';
    multiPreview.style.display = 'none';
    fileInput.value = '';
    imageList.innerHTML = '';
    updateProgress();
    clearSinglePreview();
    setStatusMessage('');
    uploadArea.scrollIntoView({ block: 'center' });
    uploadArea.querySelector('.choose-button')?.focus({ preventScroll: true });
}

function clearSinglePreview() {
    originalImage.removeAttribute('src');
    processedImage.removeAttribute('src');
    originalInfo.innerHTML = '';
    processedInfo.innerHTML = '';
    processedInfo.style.display = 'none';
    processedOverlay.style.display = 'none';
    sliderHandle.style.display = 'none';
    copyBtn.style.display = 'none';
    downloadBtn.style.display = 'none';
    if (imageViewOptions) {
        imageViewOptions.hidden = true;
        imageComparisonStage.hidden = true;
        setImageView('original');
    }
}

function handleFileSelect(e) {
    const files = Array.from(e.target.files);
    e.target.value = '';
    if (files.length) handleFiles(files);
}

async function trySample() {
    const controller = new AbortController();
    pendingSample = controller;
    trySampleBtn.disabled = true;
    setStatusMessage(label('loadingSample'));
    trackImageAction('clearframe_sample_open');
    try {
        const response = await fetch('demo/gemini-sample.webp', { signal: controller.signal });
        if (!response.ok) throw new Error(`Sample request failed: ${response.status}`);
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        pendingSample = null;
        await handleFiles([new File([blob], 'gemini-sample.webp', { type: 'image/webp' })], 'sample');
    } catch (error) {
        if (!controller.signal.aborted) setStatusMessage(label('sampleFailed'), 'warn');
    } finally {
        if (pendingSample === controller) pendingSample = null;
        trySampleBtn.disabled = false;
    }
}

async function handleFiles(files, source = 'file') {
    pendingSample?.abort();
    setStatusMessage('');

    const list = Array.from(files || []).filter(Boolean);
    const videoFile = list.find((file) => getDebugFileKind(file) === 'video');
    if (videoFile) {
        await routeVideoFile(videoFile);
        return;
    }

    const imageFiles = list.filter((file) => getDebugFileKind(file) === 'image');
    if (imageFiles.length === 0) {
        setStatusMessage(label('unsupportedFile'), 'warn');
        return;
    }

    const validImageFiles = imageFiles.filter((file) => file.size <= 20 * 1024 * 1024);
    if (validImageFiles.length === 0) {
        setStatusMessage(label('fileTooLarge'), 'warn');
        return;
    }

    const skipped = [
        validImageFiles.length < imageFiles.length && label('skippedLargeImages'),
        imageFiles.length < list.length && label('skippedUnsupportedFiles')
    ].filter(Boolean);
    if (skipped.length) setStatusMessage(skipped.join(' '), 'warn');

    const mode = validImageFiles.length > 1 ? 'batch' : 'single';
    trackImageAction('clearframe_images_selected', { source, mode });
    if (mode === 'batch') {
        processBatch(validImageFiles);
        return;
    }

    const validFile = validImageFiles[0];
    cleanupCurrentItem();
    cleanupBatchItems();
    multiPreview.style.display = 'none';
    imageList.innerHTML = '';
    clearSinglePreview();
    currentItem = {
        id: Date.now(),
        source,
        file: validFile,
        name: validFile.name,
        originalImg: null,
        processedMeta: null,
        processedBlob: null,
        originalUrl: null,
        processedUrl: null
    };

    singlePreview.style.display = 'block';
    await processSingle(currentItem);
}

function createDebugImageItem(file, index) {
    return {
        id: `${Date.now()}-${index}`,
        file,
        name: file.name,
        status: 'pending',
        originalImg: null,
        processedMeta: null,
        processedBlob: null,
        originalUrl: null,
        processedUrl: null
    };
}

function processBatch(files) {
    cleanupCurrentItem();
    cleanupBatchItems();

    imageQueue = files.map(createDebugImageItem);
    singlePreview.style.display = 'none';
    multiPreview.style.display = 'block';
    imageList.innerHTML = '';
    updateProgress();
    imageQueue.forEach((item) => createImageCard(item));
    multiPreview.scrollIntoView({ behavior: 'smooth', block: 'start' });

    const batchId = activeBatchId;
    processQueue(batchId);
}

async function routeVideoFile(file) {
    try {
        showLoading(TEXT.handoffVideo);
        await saveDebugFileHandoff(file, 'video');
        window.location.assign('./video-preview.html?fileHandoff=1');
    } catch (error) {
        hideLoading();
        console.error(error);
        setStatusMessage(error.message || '无法进入视频调试流程，请打开视频页后重新选择文件。', 'warn');
    }
}

async function consumePendingImageHandoff() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('fileHandoff') !== '1') return;

    try {
        const record = await consumeDebugFileHandoff('image');
        if (!record?.file) return;
        await handleFiles([record.file]);
        window.history.replaceState(null, '', window.location.pathname);
    } catch (error) {
        console.warn('image handoff unavailable:', error);
        setStatusMessage(error.message || '读取图片暂存失败，请重新选择文件。', 'warn');
    }
}

function renderSingleImageMeta(item) {
    if (!item?.originalImg) return;

    if (trySampleBtn) {
        const dimensions = `${item.originalImg.width} × ${item.originalImg.height}`;
        originalInfo.textContent = item.source === 'sample' ? dimensions : `${item.name} · ${dimensions}`;
        return;
    }

    const watermarkInfo = resolveDisplayWatermarkInfo(
        item,
        getEstimatedWatermarkInfo(item)
    );
    if (!watermarkInfo) return;

    originalInfo.innerHTML = `
        <p>${TEXT.size}: ${item.originalImg.width}x${item.originalImg.height}</p>
        <p>${TEXT.watermark}: ${watermarkInfo.size}x${watermarkInfo.size}</p>
        <p>${TEXT.position}: (${watermarkInfo.position.x},${watermarkInfo.position.y})</p>
    `;
}

function getProcessedStatusPresentation(item) {
    const presentation = resolveProcessedStatusPresentation(item);
    return {
        label: label(presentation.messageKey),
        tone: presentation.tone
    };
}

function renderSingleProcessedMeta(item) {
    if (!item?.originalImg) return;

    const statusPresentation = getProcessedStatusPresentation(item);
    if (trySampleBtn) {
        processedInfo.textContent = statusPresentation.label;
        processedInfo.classList.toggle('text-warning', statusPresentation.tone === 'warning');
        return;
    }

    const watermarkInfo = resolveDisplayWatermarkInfo(
        item,
        getEstimatedWatermarkInfo(item)
    );
    const showWatermarkInfo = watermarkInfo && isConfirmedWatermarkDecision(item);
    processedInfo.innerHTML = `
        <p>${TEXT.size}: ${item.originalImg.width}x${item.originalImg.height}</p>
        ${showWatermarkInfo ? `<p>${TEXT.watermark}: ${watermarkInfo.size}x${watermarkInfo.size}</p>` : ''}
        ${showWatermarkInfo ? `<p>${TEXT.position}: (${watermarkInfo.position.x},${watermarkInfo.position.y})</p>` : ''}
        <p class="${statusPresentation.tone === 'warning' ? 'text-warning' : ''}">${TEXT.status}: ${statusPresentation.label}</p>
    `;
}

async function processSingle(item) {
    try {
        const img = await loadImage(item.file);
        if (currentItem !== item) return;
        item.originalImg = img;
        item.originalUrl = img.src;

        originalImage.src = img.src;
        if (imageViewOptions) {
            imageComparisonStage.hidden = false;
            processedInfo.textContent = label('processing');
            processedInfo.classList.remove('text-warning');
            processedInfo.style.display = 'block';
        }
        renderSingleImageMeta(item);
        singlePreview.scrollIntoView({ block: 'start' });
        document.getElementById('result-title')?.focus({ preventScroll: true });

        const processed = await processImageWithBestPath(item.file, img);
        if (currentItem !== item) return;
        item.processedMeta = processed.meta;
        item.processedBlob = processed.blob;
        item.processedUrl = URL.createObjectURL(processed.blob);

        processedImage.src = item.processedUrl;
        if (imageViewOptions) {
            imageViewOptions.hidden = false;
            if (item.source === 'sample') {
                const watermark = item.processedMeta?.position;
                const divider = watermark
                    ? Math.round((watermark.x + watermark.width / 2) * 100 / img.width)
                    : undefined;
                setImageView('compare', divider);
            } else {
                setImageView('processed');
            }
        } else {
            processedOverlay.style.display = 'block';
            sliderHandle.style.display = 'flex';
        }
        processedInfo.style.display = 'block';

        copyBtn.style.display = 'flex';
        copyBtn.onclick = () => copyImage(item);

        downloadBtn.style.display = 'flex';
        downloadBtn.onclick = () => downloadImage(item);

        renderSingleProcessedMeta(item);
        trackImageAction('clearframe_result_ready', { source: item.source, mode: 'single' });
    } catch (error) {
        if (currentItem !== item) return;
        processedInfo.textContent = label('processFailed');
        processedInfo.classList.add('text-warning');
        processedInfo.style.display = 'block';
        singlePreview.scrollIntoView({ block: 'start' });
        console.error(error);
    }
}

function createImageCard(item) {
    const card = document.createElement('div');
    card.id = `card-${item.id}`;
    card.className = 'batch-card';
    card.innerHTML = `
        <div class="batch-comparison">
            <div class="batch-pane original">
                <span class="batch-pane-label" data-result-copy="original">${label('original')}</span>
                <img id="original-${item.id}" class="batch-image" draggable="false" alt="" />
            </div>
            <div class="batch-pane processed">
                <span class="batch-pane-label" data-result-copy="processed">${label('processed')}</span>
                <img id="processed-${item.id}" class="batch-image" draggable="false" alt="" />
            </div>
        </div>
        <div class="batch-main">
            <h4 class="batch-title"></h4>
            <div class="batch-status" id="status-${item.id}"></div>
        </div>
        <div class="batch-actions">
            <button id="copy-${item.id}" class="batch-button primary" style="display: none;">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m-1 10H8m4-3H8m1.5 6H8"></path></svg>
                <span data-result-copy="copy">${label('copy')}</span>
            </button>
            <button id="download-${item.id}" class="batch-button secondary" style="display: none;">
                <span data-result-copy="download">${label('download')}</span>
            </button>
        </div>
    `;
    imageList.appendChild(card);

    const title = card.querySelector('.batch-title');
    title.textContent = typeof item.name === 'string' ? item.name : '';
    title.title = title.textContent;
    renderImageCardStatus(item);
}

function renderImageCardStatus(item) {
    const statusEl = document.getElementById(`status-${item.id}`);
    if (!statusEl) return;

    statusEl.classList.remove('text-primary', 'text-warning');
    if (item.status === 'completed') {
        const presentation = getProcessedStatusPresentation(item);
        statusEl.textContent = presentation.label;
        statusEl.classList.add(presentation.tone === 'warning' ? 'text-warning' : 'text-primary');
        return;
    }

    const labels = {
        pending: label('pending'),
        loading: label('loadingImage'),
        processing: label('processing'),
        error: label('processFailed')
    };
    statusEl.textContent = labels[item.status] || label('pending');
}

function updateProgress() {
    const total = imageQueue.length;
    if (batchDownloadBtn && processedCount === total) {
        const readyCount = imageQueue.filter((item) => item.processedBlob).length;
        progressText.textContent = `${readyCount}/${total} ${label('ready')}`;
        batchDownloadBtn.disabled = readyCount === 0;
        return;
    }

    progressText.textContent = `${label('progress')} · ${processedCount}/${total}`;
    if (batchDownloadBtn) batchDownloadBtn.disabled = true;
}

async function processQueue(batchId) {
    const concurrency = 3;
    for (let i = 0; i < imageQueue.length; i += concurrency) {
        if (batchId !== activeBatchId) return;

        await Promise.all(imageQueue.slice(i, i + concurrency).map(async (item) => {
            if (batchId !== activeBatchId || item.status !== 'pending') return;

            item.status = 'loading';
            renderImageCardStatus(item);

            try {
                const img = await loadImage(item.file);
                if (batchId !== activeBatchId) return;

                item.originalImg = img;
                item.originalUrl = img.src;
                const originalPreview = document.getElementById(`original-${item.id}`);
                const processedPreview = document.getElementById(`processed-${item.id}`);
                if (originalPreview) originalPreview.src = img.src;

                item.status = 'processing';
                renderImageCardStatus(item);

                const processed = await processImageWithBestPath(item.file, img);
                if (batchId !== activeBatchId) return;

                item.processedMeta = processed.meta;
                item.processedBlob = processed.blob;
                item.processedUrl = URL.createObjectURL(processed.blob);
                if (processedPreview) processedPreview.src = item.processedUrl;

                item.status = 'completed';
                renderImageCardStatus(item);

                const itemCopyBtn = document.getElementById(`copy-${item.id}`);
                if (itemCopyBtn) {
                    itemCopyBtn.style.display = 'inline-flex';
                    itemCopyBtn.onclick = () => copyImage(item, itemCopyBtn);
                }

                const itemDownloadBtn = document.getElementById(`download-${item.id}`);
                if (itemDownloadBtn) {
                    itemDownloadBtn.style.display = 'inline-flex';
                    itemDownloadBtn.onclick = () => downloadImage(item);
                }
            } catch (error) {
                if (batchId !== activeBatchId) return;
                item.status = 'error';
                renderImageCardStatus(item);
                console.error(error);
            } finally {
                if (batchId === activeBatchId) {
                    processedCount++;
                    updateProgress();
                }
            }
        }));
    }
    if (batchId === activeBatchId && imageQueue.some((item) => item.processedBlob)) {
        trackImageAction('clearframe_result_ready', { source: 'file', mode: 'batch' });
    }
}

async function processImageWithBestPath(file, fallbackImage, options = {}) {
    if (workerClient) {
        try {
            return await workerClient.processBlob(file, options);
        } catch (error) {
            console.warn('worker process failed, fallback to main thread:', error);
            disableWorkerClient(error);
        }
    }

    const engine = await getEngine();
    const canvas = await engine.removeWatermarkFromImage(fallbackImage, options);
    const blob = await canvasToBlob(canvas);
    return {
        blob,
        meta: canvas.__watermarkMeta || null
    };
}

async function copyImage(item, targetBtn = copyBtn) {
    if (!navigator.clipboard || !window.ClipboardItem) {
        setStatusMessage(label('unsupported'), 'warn');
        return;
    }

    try {
        if (!item.processedBlob) return;
        const data = [new ClipboardItem({ [item.processedBlob.type]: item.processedBlob })];
        await navigator.clipboard.write(data);

        const text = targetBtn.querySelector('span') || targetBtn;
        text.textContent = label('copied');

        setTimeout(() => {
            text.textContent = label('copy');
        }, 2000);
    } catch (err) {
        console.error('Failed to copy image: ', err);
        setStatusMessage(label('copyFailed'), 'warn');
    }
}

function pngFilename(item) {
    const base = item.name.replace(/\.[^.]+$/, '').replace(/[\/\\:*?"<>|]/g, '_');
    return `unwatermarked_${base}.png`;
}

function downloadUrl(url, filename) {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
}

function downloadImage(item) {
    downloadUrl(item.processedUrl, pngFilename(item));
    trackImageAction('clearframe_download', { format: 'png', source: item.source || 'file' });
}

async function downloadBatch() {
    const batchId = activeBatchId;
    const available = imageQueue.filter((item) => item.processedBlob);
    if (!available.length || batchDownloadBtn.disabled) return;

    batchDownloadBtn.disabled = true;
    try {
        const entries = Object.create(null);
        const usedNames = new Set();
        for (const item of available) {
            const filename = pngFilename(item);
            let uniqueName = filename;
            let copy = 2;
            while (usedNames.has(uniqueName.toLowerCase())) {
                uniqueName = `${filename.slice(0, -4)}-${copy++}.png`;
            }
            usedNames.add(uniqueName.toLowerCase());
            const buffer = await item.processedBlob.arrayBuffer();
            if (batchId !== activeBatchId) return;
            entries[uniqueName] = new Uint8Array(buffer);
        }
        const archive = zipSync(entries, { level: 0 });
        const url = URL.createObjectURL(new Blob([archive], { type: 'application/zip' }));
        downloadUrl(url, 'clearframe-images.zip');
        setTimeout(() => URL.revokeObjectURL(url), 30_000);
        trackImageAction('clearframe_download', { format: 'zip', source: 'file' });
    } catch (error) {
        if (batchId === activeBatchId) {
            setStatusMessage(label('zipFailed'), 'warn');
            console.error(error);
        }
    } finally {
        if (batchId === activeBatchId) updateProgress();
    }
}

function setImageView(view, divider = 65) {
    const compare = view === 'compare';
    comparisonSlider.hidden = !compare;
    sliderHandle.style.display = compare ? 'flex' : 'none';
    processedOverlay.style.display = view === 'original' ? 'none' : 'block';
    comparisonSlider.value = String(compare ? divider : 100);
    comparisonSlider.dispatchEvent(new Event('input'));
    comparisonSlider.parentElement.dataset.view = view;
    imageViewOptions.querySelectorAll('button').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.imageView === view));
    });
}

function setupSlider() {
    const sampleSlider = document.getElementById('sampleSlider');
    sampleSlider?.addEventListener('input', () => {
        sampleSlider.parentElement.style.setProperty('--sample-position', `${sampleSlider.value}%`);
    });

    const container = document.getElementById('comparisonContainer');
    if (comparisonSlider) {
        comparisonSlider.addEventListener('input', () => {
            const position = `${comparisonSlider.value}%`;
            container.style.setProperty('--compare', position);
            sliderHandle.style.left = position;
        });
        imageViewOptions.addEventListener('click', (event) => {
            if (event.target.dataset.imageView) setImageView(event.target.dataset.imageView);
        });
        return;
    }

    let isDown = false;

    function move(e) {
        if (!isDown) return;
        const rect = container.getBoundingClientRect();
        const clientX = e.clientX || (e.touches && e.touches[0].clientX);
        if (!clientX) return;

        const x = clientX - rect.left;
        const percent = Math.min(Math.max(x / rect.width, 0), 1) * 100;

        processedOverlay.style.width = `${percent}%`;
        sliderHandle.style.left = `${percent}%`;
    }

    container.addEventListener('mousedown', (e) => {
        isDown = true;
        move(e);
    });
    window.addEventListener('mouseup', () => { isDown = false; });
    window.addEventListener('mousemove', move);

    container.addEventListener('touchstart', (e) => {
        isDown = true;
        move(e);
    });
    window.addEventListener('touchend', () => { isDown = false; });
    window.addEventListener('touchmove', move);
}

init();
