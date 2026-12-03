import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

async function readText(relativePath) {
    return readFile(new URL(`../../${relativePath}`, import.meta.url), 'utf8');
}

test('ClearFrame home should be indexable at its production domain', async () => {
    const html = await readText('public/index.html');

    assert.match(html, /<meta\s+name="robots"\s+content="index\s*,\s*follow\b/i);
    assert.match(html, /<link\s+rel="canonical"\s+href="https:\/\/geminiwatermarkclear\.com\/"\s*\/?>/i);
    assert.match(html, /<script\s+src="app\.js"\s+defer><\/script>/i);
    assert.match(html, /href="\/video-preview"/i);
    assert.doesNotMatch(html, /href="[^"]*dev-preview\.html"/i);
});

test('video and privacy pages should use the public URLs already served by the host', async () => {
    const sitemap = await readText('public/sitemap.xml');
    for (const slug of ['video-preview', 'privacy']) {
        const html = await readText(`public/${slug}.html`);
        const publicUrl = `https://geminiwatermarkclear.com/${slug}`;
        assert.ok(html.includes(`rel="canonical" href="${publicUrl}"`));
        assert.ok(sitemap.includes(`<loc>${publicUrl}</loc>`));
        assert.ok(!sitemap.includes(`<loc>${publicUrl}.html</loc>`));
    }
});

test('internal dev preview page should retain the browser preview app entry', async () => {
    const html = await readText('public/dev-preview.html');

    assert.match(html, /id="uploadArea"/i);
    assert.match(html, /id="comparisonContainer"/i);
    assert.match(html, /<script\s+src="app\.js"><\/script>/i);
});

test('internal dev preview page should not depend on external Tailwind CDN', async () => {
    const html = await readText('public/dev-preview.html');

    assert.doesNotMatch(html, /cdn\.tailwindcss\.com/i);
    assert.doesNotMatch(html, /\btailwind\.config\b/i);
    assert.match(html, /href="dev-preview\.css"/i);
});

test('internal dev preview page should support multi-file image batches without old zip download UI', async () => {
    const html = await readText('public/dev-preview.html');

    assert.match(html, /<input[^>]+id="fileInput"[^>]+\bmultiple\b/i);
    assert.match(html, /id="multiPreview"/i);
    assert.match(html, /id="imageList"/i);
    assert.match(html, /id="progressText"/i);
    assert.doesNotMatch(html, /id="downloadAllBtn"/i);
});

test('internal dev preview page should not expose language switch, theme toggle, or html i18n hooks', async () => {
    const html = await readText('public/dev-preview.html');

    assert.doesNotMatch(html, /id="langSwitch"/i);
    assert.doesNotMatch(html, /id="themeToggle"/i);
    assert.doesNotMatch(html, /data-i18n="/i);
    assert.doesNotMatch(html, /\bdark:/i);
});
