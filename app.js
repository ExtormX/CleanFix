(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  let sessionFiles = 0;
  let sessionBytesSaved = 0;
  function recordSession(savedBytes = 0) {
    sessionFiles += 1;
    sessionBytesSaved += Math.max(0, savedBytes);
    $('#stat-files-fixed').textContent = sessionFiles;
    $('#stat-mb-saved').textContent = formatBytes(sessionBytesSaved);
    
    // Celebration effect
    if (window.confetti) {
      window.confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#7c3aed', '#06b6d4', '#10b981']
      });
    }
  }

  function showToast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    
    // GSAP Animation for toast
    if (window.gsap) {
      gsap.fromTo(t, 
        { y: 50, opacity: 0 }, 
        { y: 0, opacity: 1, duration: 0.5, ease: "back.out(1.7)" }
      );
    }

    clearTimeout(t._timer);
    t._timer = setTimeout(() => {
      if (window.gsap) {
        gsap.to(t, { y: 20, opacity: 0, duration: 0.3, onComplete: () => t.classList.add('hidden') });
      } else {
        t.classList.add('hidden');
      }
    }, 3200);
  }

  async function copyTextToClipboard(text) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {}
    textarea.remove();
    return copied;
  }

  async function copyAndNotify(text, successMessage) {
    if (await copyTextToClipboard(text)) showToast(successMessage);
    else showToast('Clipboard access is unavailable in this browser.');
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function wireDropzone(zone, input, onFiles) {
    zone.addEventListener('click', () => input.click());
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('dragover'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault(); zone.classList.remove('dragover');
      if (e.dataTransfer.files?.length) onFiles(Array.from(e.dataTransfer.files));
    });
    input.addEventListener('change', () => {
      if (input.files?.length) onFiles(Array.from(input.files));
      input.value = '';
    });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
  }

  function switchMainTab(tabName, onReady) {
    const prevTab = $('.tab-btn.active')?.dataset.tab;
    if (prevTab === tabName) {
      if (onReady) onReady();
      return;
    }

    $$('.tab-btn').forEach((b) => {
      const isActive = b.dataset.tab === tabName;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', String(isActive));
    });
    
    const targetPanel = $(`#tab-${tabName}`);

    if (window.gsap) {
      const activePanel = $('.panel.active');
      if (activePanel) {
        gsap.to(activePanel, { 
          opacity: 0, 
          y: -20, 
          duration: 0.3, 
          onComplete: () => {
            activePanel.classList.remove('active');
            targetPanel.classList.add('active');
            gsap.fromTo(targetPanel, 
              { opacity: 0, y: 20 }, 
              { opacity: 1, y: 0, duration: 0.4, ease: "back.out(1.2)", onComplete: onReady }
            );
          }
        });
      } else {
        targetPanel.classList.add('active');
        if (onReady) onReady();
      }
    } else {
      $$('.panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
      if (onReady) onReady();
    }
  }

  $$('.tab-btn').forEach((btn) => btn.addEventListener('click', () => switchMainTab(btn.dataset.tab)));
  $$('[data-quick-jump]').forEach((btn) => btn.addEventListener('click', () => {
    const target = document.getElementById(btn.dataset.target);
    switchMainTab(btn.dataset.tab, () => {
      const subtab = btn.dataset.subtab ? $(btn.dataset.subtab) : null;
      if (subtab) subtab.click();
      window.setTimeout(() => {
        target.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          block: 'start'
        });
      }, subtab ? 350 : 0);
    });
  }));

  // =========================================================
  // COMMAND PALETTE (Ctrl+K)
  // =========================================================
  const toolsCatalog = [
    { name: 'Image Batch Compressor & Exact KB', cat: 'Image Studio', tab: 'image' },
    { name: 'Image Crop, Rotate, Filter & Watermark', cat: 'Image Studio', tab: 'image' },
    { name: 'Resize Images by Width and Height', cat: 'Image Studio', tab: 'image' },
    { name: 'Merge PDFs', cat: 'PDF Toolkit', tab: 'pdf', sub: '[data-pdf-mode="merge"]' },
    { name: 'Images to PDF', cat: 'PDF Toolkit', tab: 'pdf', sub: '[data-pdf-mode="img2pdf"]' },
    { name: 'PDF to Images (JPG / PNG / ZIP)', cat: 'PDF Toolkit', tab: 'pdf', sub: '[data-pdf-mode="pdf2img"]' },
    { name: 'Compress PDF', cat: 'PDF Toolkit', tab: 'pdf', sub: '[data-pdf-mode="compress"]' },
    { name: 'Extract / Split PDF Pages', cat: 'PDF Toolkit', tab: 'pdf', sub: '[data-pdf-mode="split"]' },
    { name: 'Rotate & Watermark PDF', cat: 'PDF Toolkit', tab: 'pdf', sub: '[data-pdf-mode="rotatewm"]' },
    { name: 'Add PDF Page Numbers', cat: 'PDF Toolkit', tab: 'pdf', sub: '[data-pdf-mode="number"]' },
    { name: 'Clear PDF Metadata', cat: 'PDF Toolkit', tab: 'pdf', sub: '[data-pdf-mode="metadata"]' },
    { name: 'Extract Text from PDF', cat: 'PDF Toolkit', tab: 'pdf', sub: '[data-pdf-mode="text"]' },
    { name: 'Reorder PDF Pages', cat: 'PDF Toolkit', tab: 'pdf', sub: '[data-pdf-mode="reorder"]' },
    { name: 'Video Frame Grabber (HD PNG)', cat: 'Video & Audio', tab: 'media', sub: '[data-media-mode="frame"]' },
    { name: 'Audio Trimmer (Waveform)', cat: 'Video & Audio', tab: 'media', sub: '[data-media-mode="audio"]' },
    { name: 'Voice Recorder (Microphone)', cat: 'Video & Audio', tab: 'media', sub: '[data-media-mode="mic"]' },
    { name: 'Permanent QR Code (URL / UPI / Wi-Fi / Contact)', cat: 'QR & Design', tab: 'design', sub: '[data-design-mode="qr"]' },
    { name: 'Image Color Palette Extractor', cat: 'QR & Design', tab: 'design', sub: '[data-design-mode="palette"]' },
    { name: 'App Icon / Favicon ZIP Generator', cat: 'QR & Design', tab: 'design', sub: '[data-design-mode="favicon"]' },
    { name: 'Scan QR Code from Image', cat: 'QR & Design', tab: 'design', sub: '[data-design-mode="reader"]' },
    { name: 'Batch QR Code Generator', cat: 'QR & Design', tab: 'design', sub: '[data-design-mode="batch"]' },
    { name: 'Image Meme Maker', cat: 'QR & Design', tab: 'design', sub: '[data-design-mode="meme"]' },
    { name: 'Word Counter, Cleaner & Find/Replace', cat: 'Text & Dev', tab: 'text', sub: '[data-text-mode="cleaner"]' },
    { name: 'Text Compare (Diff)', cat: 'Text & Dev', tab: 'text', sub: '[data-text-mode="diff"]' },
    { name: 'Markdown to HTML Preview', cat: 'Text & Dev', tab: 'text', sub: '[data-text-mode="markdown"]' },
    { name: 'Strong Password Generator', cat: 'Text & Dev', tab: 'text', sub: '[data-text-mode="password"]' },
    { name: 'JSON Formatter, Base64 & URL Encoder', cat: 'Text & Dev', tab: 'text', sub: '[data-text-mode="json"]' },
  ];

  const cmdModal = $('#cmd-modal');
  const cmdInput = $('#cmd-input');
  const cmdList = $('#cmd-list');

  function renderCmdList(query = '') {
    const q = query.trim().toLowerCase();
    const matches = toolsCatalog.filter((t) => t.name.toLowerCase().includes(q) || t.cat.toLowerCase().includes(q));
    cmdList.innerHTML = '';
    matches.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'cmd-item';
      li.innerHTML = `<strong>${item.name}</strong><span>${item.cat}</span>`;
      li.onclick = () => {
        switchMainTab(item.tab);
        if (item.sub) $(item.sub)?.click();
        cmdModal.classList.add('hidden');
      };
      cmdList.appendChild(li);
    });
  }

  function openCmd() {
    cmdModal.classList.remove('hidden');
    cmdInput.value = '';
    renderCmdList();
    
    if (window.gsap) {
      gsap.fromTo(".cmd-box", 
        { scale: 0.9, opacity: 0, y: -20 }, 
        { scale: 1, opacity: 1, y: 0, duration: 0.3, ease: "back.out(1.7)" }
      );
    }
    
    setTimeout(() => cmdInput.focus(), 20);
  }

  $('#quick-search-trigger').addEventListener('click', openCmd);
  cmdInput.addEventListener('input', () => renderCmdList(cmdInput.value));
  cmdModal.addEventListener('click', (e) => { if (e.target === cmdModal) cmdModal.classList.add('hidden'); });
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmd(); }
    if (e.key === 'Escape') cmdModal.classList.add('hidden');
  });

  // =========================================================
  // 1. IMAGE STUDIO
  // =========================================================
  let imgQueue = [];
  let processedImgOutputs = [];
  let createdUrls = [];

  $('#img-mode').addEventListener('change', () => {
    const isExact = $('#img-mode').value === 'exact';
    $('#exact-kb-group').classList.toggle('hidden', !isExact);
    $('#quality-group').classList.toggle('hidden', isExact);
  });
  $('#img-quality').addEventListener('input', () => { $('#img-quality-val').textContent = `${$('#img-quality').value}%`; });
  $$('.preset-chip').forEach((chip) => chip.addEventListener('click', () => { $('#img-target-kb').value = chip.dataset.kb; }));

  function addImagesToQueue(files) {
    const valid = files.filter((f) => f.type.startsWith('image/'));
    if (!valid.length) return showToast('Please drop valid image files.');
    imgQueue.push(...valid);
    $('#img-dropzone').classList.add('hidden');
    $('#img-editor').classList.remove('hidden');
    $('#img-count-label').textContent = `${imgQueue.length} image${imgQueue.length > 1 ? 's' : ''} ready`;
  }
  wireDropzone($('#img-dropzone'), $('#img-input'), addImagesToQueue);
  $('#img-add-more-btn').addEventListener('click', () => $('#img-input').click());

  $('#img-reset-btn').addEventListener('click', () => {
    imgQueue = []; processedImgOutputs = [];
    createdUrls.forEach((u) => URL.revokeObjectURL(u)); createdUrls = [];
    $('#img-results-list').innerHTML = '';
    $('#img-zip-btn').classList.add('hidden');
    $('#img-editor').classList.add('hidden');
    $('#img-dropzone').classList.remove('hidden');
  });

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function renderTransformedBlob(img, opts, quality, scaleFactor = 1) {
    const rot = opts.rotate;
    const swap = rot === 90 || rot === 270;

    let cropW = img.width, cropH = img.height;
    if (opts.crop !== 'original') {
      const [rw, rh] = opts.crop.split(':').map(Number);
      const targetRatio = swap ? rh / rw : rw / rh;
      if (img.width / img.height > targetRatio) cropW = img.height * targetRatio;
      else cropH = img.width / targetRatio;
    }
    const sx = (img.width - cropW) / 2;
    const sy = (img.height - cropH) / 2;

    const baseOutW = swap ? cropH : cropW;
    const baseOutH = swap ? cropW : cropH;
    const resizeScale = Math.min(
      1,
      opts.maxW ? opts.maxW / baseOutW : 1,
      opts.maxH ? opts.maxH / baseOutH : 1
    );
    const targetW = Math.max(16, Math.round(baseOutW * resizeScale * scaleFactor));
    const targetH = Math.max(16, Math.round(baseOutH * resizeScale * scaleFactor));

    const canvas = document.createElement('canvas');
    canvas.width = targetW; canvas.height = targetH;
    const ctx = canvas.getContext('2d');

    if (opts.mime === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, targetW, targetH); }
    if (opts.filter !== 'none') ctx.filter = opts.filter;

    ctx.save();
    ctx.translate(targetW / 2, targetH / 2);
    ctx.rotate((rot * Math.PI) / 180);
    if (opts.flip === 'h') ctx.scale(-1, 1);
    if (opts.flip === 'v') ctx.scale(1, -1);
    const drawW = swap ? targetH : targetW;
    const drawH = swap ? targetW : targetH;
    ctx.drawImage(img, sx, sy, cropW, cropH, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    if (opts.watermark) {
      ctx.filter = 'none';
      const fontSize = Math.max(14, Math.round(targetW * 0.04));
      ctx.font = `700 ${fontSize}px Inter, sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.textAlign = 'right';
      ctx.fillText(opts.watermark, targetW - 16, targetH - 16);
    }

    const blob = await canvasToBlob(canvas, opts.mime, quality);
    return { blob, width: targetW, height: targetH };
  }

  $('#img-process-btn').addEventListener('click', async () => {
    if (!imgQueue.length) return;
    const opts = {
      mime: $('#img-format').value,
      mode: $('#img-mode').value,
      targetBytes: Math.max(5, parseInt($('#img-target-kb').value, 10) || 50) * 1024,
      manualQ: parseInt($('#img-quality').value, 10) / 100,
      crop: $('#img-crop').value,
      rotate: parseInt($('#img-rotate').value, 10) || 0,
      flip: $('#img-flip').value,
      filter: $('#img-filter').value,
      maxW: parseInt($('#img-max-width').value, 10) || null,
      maxH: parseInt($('#img-max-height').value, 10) || null,
      watermark: $('#img-watermark').value.trim(),
    };

    const listEl = $('#img-results-list');
    listEl.innerHTML = '';
    processedImgOutputs = [];
    createdUrls.forEach((u) => URL.revokeObjectURL(u)); createdUrls = [];

    const progWrap = $('#img-progress');
    progWrap.classList.remove('hidden');

    for (let idx = 0; idx < imgQueue.length; idx++) {
      const file = imgQueue[idx];
      $('#img-progress-fill').style.width = `${Math.round(((idx + 1) / imgQueue.length) * 100)}%`;
      $('#img-progress-text').textContent = `Processing ${idx + 1} / ${imgQueue.length}...`;

      const img = await loadImageFromFile(file);
      let finalRes;
      if (opts.mode === 'quality') {
        finalRes = await renderTransformedBlob(img, opts, opts.manualQ, 1);
      } else {
        let low = 0.05, high = 0.96;
        let best = await renderTransformedBlob(img, opts, 0.8, 1);
        for (let i = 0; i < 8; i++) {
          const mid = (low + high) / 2;
          const attempt = await renderTransformedBlob(img, opts, mid, 1);
          if (attempt.blob.size <= opts.targetBytes) { best = attempt; low = mid; }
          else { high = mid; }
        }
        let scale = 0.85;
        while (best.blob.size > opts.targetBytes && scale >= 0.2) {
          best = await renderTransformedBlob(img, opts, 0.65, scale);
          scale -= 0.15;
        }
        finalRes = best;
      }

      recordSession(Math.max(0, file.size - finalRes.blob.size));
      const url = URL.createObjectURL(finalRes.blob);
      createdUrls.push(url);
      const ext = opts.mime.split('/')[1].replace('jpeg', 'jpg');
      const outName = `${file.name.replace(/\.[^.]+$/, '')}-cleanfix.${ext}`;
      processedImgOutputs.push({ name: outName, blob: finalRes.blob });

      const card = document.createElement('div');
      card.className = 'result-card';
      card.innerHTML = `
        <div class="preview-wrap"><img src="${url}" alt="preview" /></div>
        <div class="stat-row">
          <div class="stat"><span class="stat-label">File</span><strong>${file.name}</strong></div>
          <div class="stat"><span class="stat-label">Original</span><strong>${formatBytes(file.size)}</strong></div>
          <div class="stat-arrow">→</div>
          <div class="stat"><span class="stat-label">New Size</span><strong class="accent-green">${formatBytes(finalRes.blob.size)}</strong></div>
          <div class="stat"><span class="stat-label">Size</span><strong>${finalRes.width}×${finalRes.height}</strong></div>
        </div>
        <a class="btn btn-success" href="${url}" download="${outName}">Save</a>
      `;
      listEl.appendChild(card);

      if (window.gsap) {
        gsap.from(card, { opacity: 0, x: -20, duration: 0.4, delay: idx * 0.1, ease: "power2.out" });
      }
    }

    progWrap.classList.add('hidden');
    $('#img-zip-btn').classList.toggle('hidden', !(processedImgOutputs.length > 1 && window.JSZip));
    showToast(`Processed ${processedImgOutputs.length} image(s)!`);
  });

  $('#img-zip-btn').addEventListener('click', async () => {
    if (!window.JSZip || !processedImgOutputs.length) return;
    const zip = new window.JSZip();
    processedImgOutputs.forEach((item) => zip.file(item.name, item.blob));
    downloadBlob(await zip.generateAsync({ type: 'blob' }), 'cleanfix-images.zip');
  });

  // Generic Sub-tab Switcher
  function wireSubTabs(attr, prefix, panelClass) {
    $$(`[${attr}]`).forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute(attr);
        const targetId = `${prefix}-${mode}-panel`;
        const currentActive = $(`.${panelClass}.active`);
        const targetPanel = $(`#${targetId}`);

        if (currentActive === targetPanel) return;

        $$(`[${attr}]`).forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');

        if (window.gsap && currentActive) {
          gsap.to(currentActive, { 
            opacity: 0, 
            x: -10, 
            duration: 0.2, 
            onComplete: () => {
              currentActive.classList.remove('active');
              targetPanel.classList.add('active');
              gsap.fromTo(targetPanel, 
                { opacity: 0, x: 10 }, 
                { opacity: 1, x: 0, duration: 0.3, ease: "power2.out" }
              );
            }
          });
        } else {
          $$(`.${panelClass}`).forEach((p) => p.classList.remove('active'));
          targetPanel.classList.add('active');
        }
      });
    });
  }

  wireSubTabs('data-pdf-mode', 'pdf', 'pdf-subpanel');
  wireSubTabs('data-media-mode', 'media', 'media-subpanel');
  wireSubTabs('data-design-mode', 'design', 'design-subpanel');
  wireSubTabs('data-text-mode', 'text', 'text-subpanel');

  function renderFileList(listEl, items, onUpdate) {
    listEl.innerHTML = '';
    items.forEach((file, idx) => {
      const li = document.createElement('li');
      li.className = 'file-item';
      li.innerHTML = `
        <div><strong>${idx + 1}. ${file.name}</strong><span class="file-item-meta">${formatBytes(file.size)}</span></div>
        <div class="file-item-actions">
          <button type="button" class="mini-btn" data-act="up">↑</button>
          <button type="button" class="mini-btn" data-act="down">↓</button>
          <button type="button" class="mini-btn" data-act="del">✕</button>
        </div>
      `;
      li.querySelector('[data-act="up"]').onclick = () => { if (idx > 0) { [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]]; onUpdate(); } };
      li.querySelector('[data-act="down"]').onclick = () => { if (idx < items.length - 1) { [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]]; onUpdate(); } };
      li.querySelector('[data-act="del"]').onclick = () => { items.splice(idx, 1); onUpdate(); };
      listEl.appendChild(li);
    });
  }

  function downloadPdfBytes(bytes, filename) {
    downloadBlob(new Blob([bytes], { type: 'application/pdf' }), filename);
  }

  // Merge PDFs
  const mergeFiles = [];
  function refreshMerge() {
    renderFileList($('#pdf-merge-list'), mergeFiles, refreshMerge);
    $('#pdf-merge-btn').disabled = mergeFiles.length < 2;
  }
  wireDropzone($('#pdf-merge-dropzone'), $('#pdf-merge-input'), (files) => {
    files.filter((f) => f.type === 'application/pdf').forEach((f) => mergeFiles.push(f));
    refreshMerge();
  });
  $('#pdf-merge-clear').addEventListener('click', () => { mergeFiles.length = 0; refreshMerge(); });
  $('#pdf-merge-btn').addEventListener('click', async () => {
    if (!window.PDFLib) return showToast('PDF library still loading.');
    try {
      const merged = await window.PDFLib.PDFDocument.create();
      for (const file of mergeFiles) {
        const doc = await window.PDFLib.PDFDocument.load(await file.arrayBuffer());
        const pages = await merged.copyPages(doc, doc.getPageIndices());
        pages.forEach((p) => merged.addPage(p));
      }
      downloadPdfBytes(await merged.save(), 'cleanfix-merged.pdf');
      recordSession(0);
      showToast('Merged PDF downloaded!');
    } catch { showToast('Could not merge one of the PDFs.'); }
  });

  // Images -> PDF
  const img2pdfFiles = [];
  function refreshImg2Pdf() {
    renderFileList($('#img2pdf-list'), img2pdfFiles, refreshImg2Pdf);
    $('#img2pdf-btn').disabled = img2pdfFiles.length === 0;
  }
  wireDropzone($('#img2pdf-dropzone'), $('#img2pdf-input'), (files) => {
    files.filter((f) => f.type.startsWith('image/')).forEach((f) => img2pdfFiles.push(f));
    refreshImg2Pdf();
  });
  $('#img2pdf-clear').addEventListener('click', () => { img2pdfFiles.length = 0; refreshImg2Pdf(); });
  $('#img2pdf-btn').addEventListener('click', async () => {
    if (!window.PDFLib) return showToast('PDF library still loading.');
    try {
      const pdfDoc = await window.PDFLib.PDFDocument.create();
      for (const file of img2pdfFiles) {
        const buf = await file.arrayBuffer();
        let embedded;
        if (file.type === 'image/png') embedded = await pdfDoc.embedPng(buf);
        else if (file.type === 'image/jpeg') embedded = await pdfDoc.embedJpg(buf);
        else {
          const bitmap = await createImageBitmap(file);
          const c = document.createElement('canvas'); c.width = bitmap.width; c.height = bitmap.height;
          c.getContext('2d').drawImage(bitmap, 0, 0);
          const pngBlob = await canvasToBlob(c, 'image/png', 1);
          embedded = await pdfDoc.embedPng(await pngBlob.arrayBuffer());
        }
        const page = pdfDoc.addPage([embedded.width, embedded.height]);
        page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
      }
      downloadPdfBytes(await pdfDoc.save(), 'cleanfix-images.pdf');
      recordSession(0);
      showToast('PDF created!');
    } catch { showToast('Failed to convert images to PDF.'); }
  });

  // PDF -> Images & Compress
  async function loadPdfJsDoc(arrayBuffer) {
    if (!window.pdfjsLib) throw new Error('PDF.js not loaded');
    return window.pdfjsLib.getDocument({ data: arrayBuffer, disableWorker: true }).promise;
  }

  let pdf2ImgFile = null;
  let pdf2ImgOutputs = [];
  wireDropzone($('#pdf2img-dropzone'), $('#pdf2img-input'), (files) => {
    const f = files[0]; if (!f || f.type !== 'application/pdf') return;
    pdf2ImgFile = f; $('#pdf2img-info').textContent = `${f.name} (${formatBytes(f.size)})`;
    $('#pdf2img-btn').disabled = false;
  });

  $('#pdf2img-btn').addEventListener('click', async () => {
    if (!pdf2ImgFile) return;
    try {
      showToast('Converting PDF pages...');
      const doc = await loadPdfJsDoc(await pdf2ImgFile.arrayBuffer());
      const scale = parseFloat($('#pdf2img-scale').value) || 2;
      const mime = $('#pdf2img-format').value;
      const ext = mime === 'image/png' ? 'png' : 'jpg';
      const gallery = $('#pdf2img-gallery'); gallery.innerHTML = ''; pdf2ImgOutputs = [];

      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale });
        const canvas = document.createElement('canvas'); canvas.width = vp.width; canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        const blob = await canvasToBlob(canvas, mime, 0.9);
        const url = URL.createObjectURL(blob);
        const name = `page-${i}.${ext}`;
        pdf2ImgOutputs.push({ name, blob });
        const card = document.createElement('div');
        card.className = 'gallery-card';
        card.innerHTML = `<img src="${url}" alt="Page ${i}" /><a class="btn btn-success" href="${url}" download="${name}">Page ${i}</a>`;
        gallery.appendChild(card);
      }
      recordSession(0);
      $('#pdf2img-zip-btn').classList.toggle('hidden', pdf2ImgOutputs.length < 2);
      showToast(`Converted ${doc.numPages} page(s)!`);
    } catch { showToast('Could not convert PDF pages.'); }
  });

  $('#pdf2img-zip-btn').addEventListener('click', async () => {
    if (!window.JSZip || !pdf2ImgOutputs.length) return;
    const zip = new window.JSZip();
    pdf2ImgOutputs.forEach((p) => zip.file(p.name, p.blob));
    downloadBlob(await zip.generateAsync({ type: 'blob' }), 'cleanfix-pdf-pages.zip');
  });

  // Compress PDF
  let compPdfFile = null;
  wireDropzone($('#pdf-comp-dropzone'), $('#pdf-comp-input'), (files) => {
    const f = files[0]; if (!f || f.type !== 'application/pdf') return;
    compPdfFile = f; $('#pdf-comp-info').textContent = `${f.name} (${formatBytes(f.size)})`;
    $('#pdf-comp-btn').disabled = false;
  });

  $('#pdf-comp-btn').addEventListener('click', async () => {
    if (!compPdfFile || !window.PDFLib) return;
    try {
      showToast('Compressing PDF...');
      const quality = parseFloat($('#pdf-comp-level').value) || 0.5;
      const srcDoc = await loadPdfJsDoc(await compPdfFile.arrayBuffer());
      const outDoc = await window.PDFLib.PDFDocument.create();
      for (let i = 1; i <= srcDoc.numPages; i++) {
        const page = await srcDoc.getPage(i);
        const vp = page.getViewport({ scale: quality < 0.4 ? 1.1 : 1.4 });
        const canvas = document.createElement('canvas'); canvas.width = vp.width; canvas.height = vp.height;
        const ctx = canvas.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        const jpgBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
        const embedded = await outDoc.embedJpg(await jpgBlob.arrayBuffer());
        const outPage = outDoc.addPage([embedded.width, embedded.height]);
        outPage.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
      }
      const outBytes = await outDoc.save();
      recordSession(Math.max(0, compPdfFile.size - outBytes.byteLength));
      $('#pdf-comp-result').textContent = `Original: ${formatBytes(compPdfFile.size)} → Compressed: ${formatBytes(outBytes.byteLength)}`;
      downloadPdfBytes(outBytes, compPdfFile.name.replace(/\.pdf$/i, '') + '-compressed.pdf');
      showToast('Compressed PDF downloaded!');
    } catch { showToast('Failed to compress PDF.'); }
  });

  // Extract Pages
  let splitDoc = null, splitFileName = 'extracted.pdf';
  wireDropzone($('#pdf-split-dropzone'), $('#pdf-split-input'), async (files) => {
    const file = files[0]; if (!file || file.type !== 'application/pdf' || !window.PDFLib) return;
    try {
      splitDoc = await window.PDFLib.PDFDocument.load(await file.arrayBuffer());
      splitFileName = file.name.replace(/\.pdf$/i, '') + '-pages.pdf';
      const count = splitDoc.getPageCount();
      $('#pdf-split-info').textContent = `${file.name} (${count} pages)`;
      $('#pdf-split-pages').value = count > 1 ? `1-${Math.min(3, count)}` : '1';
      $('#pdf-split-btn').disabled = false;
    } catch { showToast('Could not read PDF.'); }
  });

  function parsePageRanges(str, maxPages) {
    const indices = new Set();
    str.split(',').forEach((part) => {
      const t = part.trim(); if (!t) return;
      if (t.includes('-')) {
        const [a, b] = t.split('-').map((n) => parseInt(n.trim(), 10));
        if (!isNaN(a) && !isNaN(b)) for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (i >= 1 && i <= maxPages) indices.add(i - 1);
      } else {
        const n = parseInt(t, 10); if (!isNaN(n) && n >= 1 && n <= maxPages) indices.add(n - 1);
      }
    });
    return Array.from(indices).sort((a, b) => a - b);
  }

  $('#pdf-split-btn').addEventListener('click', async () => {
    if (!splitDoc) return;
    const pagesToKeep = parsePageRanges($('#pdf-split-pages').value, splitDoc.getPageCount());
    if (!pagesToKeep.length) return showToast('Enter valid page numbers (e.g. 1-3, 5).');
    const newPdf = await window.PDFLib.PDFDocument.create();
    const copied = await newPdf.copyPages(splitDoc, pagesToKeep);
    copied.forEach((p) => newPdf.addPage(p));
    downloadPdfBytes(await newPdf.save(), splitFileName);
    recordSession(0);
    showToast(`Extracted ${pagesToKeep.length} page(s)!`);
  });

  // Rotate & Watermark PDF
  let rwFile = null;
  wireDropzone($('#pdf-rw-dropzone'), $('#pdf-rw-input'), (files) => {
    const f = files[0]; if (!f || f.type !== 'application/pdf') return;
    rwFile = f; $('#pdf-rw-info').textContent = `${f.name} (${formatBytes(f.size)})`;
    $('#pdf-rw-btn').disabled = false;
  });

  $('#pdf-rw-btn').addEventListener('click', async () => {
    if (!rwFile || !window.PDFLib) return;
    try {
      const doc = await window.PDFLib.PDFDocument.load(await rwFile.arrayBuffer());
      const rot = parseInt($('#pdf-rw-rot').value, 10) || 0;
      const wmText = $('#pdf-rw-text').value.trim();
      const font = wmText ? await doc.embedFont(window.PDFLib.StandardFonts.HelveticaBold) : null;

      doc.getPages().forEach((page) => {
        if (rot) page.setRotation(window.PDFLib.degrees((page.getRotation().angle + rot) % 360));
        if (wmText && font) {
          const { width, height } = page.getSize();
          page.drawText(wmText, {
            x: width * 0.2, y: height * 0.45, size: Math.min(48, width * 0.09),
            font, color: window.PDFLib.rgb(0.6, 0.6, 0.65), opacity: 0.3,
            rotate: window.PDFLib.degrees(35),
          });
        }
      });
      downloadPdfBytes(await doc.save(), rwFile.name.replace(/\.pdf$/i, '') + '-updated.pdf');
      recordSession(0);
      showToast('Updated PDF downloaded!');
    } catch { showToast('Could not modify PDF.'); }
  });

  // PDF page numbering
  let numberedPdfFile = null;
  wireDropzone($('#pdf-number-dropzone'), $('#pdf-number-input'), (files) => {
    const file = files[0];
    if (!file || file.type !== 'application/pdf') return showToast('Choose a valid PDF file.');
    numberedPdfFile = file;
    $('#pdf-number-info').textContent = `${file.name} (${formatBytes(file.size)})`;
    $('#pdf-number-btn').disabled = false;
  });
  $('#pdf-number-btn').addEventListener('click', async () => {
    if (!numberedPdfFile || !window.PDFLib) return showToast('PDF library still loading.');
    try {
      const doc = await window.PDFLib.PDFDocument.load(await numberedPdfFile.arrayBuffer());
      const font = await doc.embedFont(window.PDFLib.StandardFonts.Helvetica);
      const start = Math.max(1, parseInt($('#pdf-number-start').value, 10) || 1);
      const position = $('#pdf-number-position').value;
      doc.getPages().forEach((page, index) => {
        const { width, height } = page.getSize();
        const label = String(start + index);
        const size = 10;
        const textWidth = font.widthOfTextAtSize(label, size);
        const x = position === 'bottom-center' ? (width - textWidth) / 2 : width - textWidth - 28;
        const y = position === 'top-right' ? height - 24 : 18;
        page.drawText(label, { x, y, size, font, color: window.PDFLib.rgb(0.35, 0.35, 0.4) });
      });
      downloadPdfBytes(await doc.save(), numberedPdfFile.name.replace(/\.pdf$/i, '') + '-numbered.pdf');
      recordSession(0);
      showToast('Page numbers added!');
    } catch (error) { showToast(`Could not number this PDF: ${error.message}`); }
  });

  // Clear common PDF metadata fields
  let metadataPdfFile = null;
  wireDropzone($('#pdf-meta-dropzone'), $('#pdf-meta-input'), (files) => {
    const file = files[0];
    if (!file || file.type !== 'application/pdf') return showToast('Choose a valid PDF file.');
    metadataPdfFile = file;
    $('#pdf-meta-info').textContent = `${file.name} (${formatBytes(file.size)})`;
    $('#pdf-meta-btn').disabled = false;
  });
  $('#pdf-meta-btn').addEventListener('click', async () => {
    if (!metadataPdfFile || !window.PDFLib) return showToast('PDF library still loading.');
    try {
      const doc = await window.PDFLib.PDFDocument.load(await metadataPdfFile.arrayBuffer());
      doc.setTitle('');
      doc.setAuthor('');
      doc.setSubject('');
      doc.setKeywords([]);
      doc.setCreator('');
      doc.setProducer('');
      doc.setCreationDate(new Date(0));
      doc.setModificationDate(new Date(0));
      downloadPdfBytes(await doc.save(), metadataPdfFile.name.replace(/\.pdf$/i, '') + '-metadata-cleared.pdf');
      recordSession(0);
      showToast('Common PDF metadata cleared!');
    } catch (error) { showToast(`Could not clear PDF metadata: ${error.message}`); }
  });

  // Extract selectable text from PDF pages (not OCR)
  let pdfTextFile = null, extractedPdfText = '';
  wireDropzone($('#pdf-text-dropzone'), $('#pdf-text-input'), (files) => {
    const file = files[0];
    if (!file || file.type !== 'application/pdf') return showToast('Choose a valid PDF file.');
    pdfTextFile = file;
    $('#pdf-text-info').textContent = `${file.name} (${formatBytes(file.size)})`;
    $('#pdf-text-btn').disabled = false;
  });
  $('#pdf-text-btn').addEventListener('click', async () => {
    if (!pdfTextFile) return;
    try {
      const doc = await loadPdfJsDoc(await pdfTextFile.arrayBuffer());
      const pages = [];
      for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
        const page = await doc.getPage(pageNumber);
        const content = await page.getTextContent();
        const text = content.items.map((item) => item.str || '').filter(Boolean).join(' ');
        pages.push(`--- Page ${pageNumber} ---\n${text}`);
      }
      extractedPdfText = pages.join('\n\n');
      $('#pdf-text-output').value = extractedPdfText;
      $('#pdf-text-download').classList.toggle('hidden', !extractedPdfText);
      recordSession(0);
      showToast(extractedPdfText ? 'PDF text extracted!' : 'No selectable text found in this PDF.');
    } catch (error) { showToast(`Could not extract PDF text: ${error.message}`); }
  });
  $('#pdf-text-download').addEventListener('click', () => {
    if (!extractedPdfText) return;
    downloadBlob(new Blob([extractedPdfText], { type: 'text/plain;charset=utf-8' }), pdfTextFile.name.replace(/\.pdf$/i, '') + '.txt');
  });

  // Reorder all pages in a PDF using an explicit one-based page sequence.
  let orderedPdfFile = null, orderedPdfPageCount = 0;
  wireDropzone($('#pdf-order-dropzone'), $('#pdf-order-input'), async (files) => {
    const file = files[0];
    if (!file || file.type !== 'application/pdf') return showToast('Choose a valid PDF file.');
    if (!window.PDFLib) return showToast('PDF library still loading.');
    try {
      const doc = await window.PDFLib.PDFDocument.load(await file.arrayBuffer());
      orderedPdfFile = file;
      orderedPdfPageCount = doc.getPageCount();
      $('#pdf-order-info').textContent = `${file.name} (${orderedPdfPageCount} pages)`;
      $('#pdf-order-pages').value = Array.from({ length: orderedPdfPageCount }, (_, index) => index + 1).join(', ');
      $('#pdf-order-btn').disabled = false;
    } catch (error) { showToast(`Could not read this PDF: ${error.message}`); }
  });
  $('#pdf-order-btn').addEventListener('click', async () => {
    if (!orderedPdfFile || !window.PDFLib) return showToast('PDF library still loading.');
    const pageNumbers = $('#pdf-order-pages').value.split(',').map((part) => Number(part.trim()));
    const isValidOrder = pageNumbers.length === orderedPdfPageCount
      && pageNumbers.every((page) => Number.isInteger(page) && page >= 1 && page <= orderedPdfPageCount)
      && new Set(pageNumbers).size === orderedPdfPageCount;
    if (!isValidOrder) {
      showToast(`Enter every page number from 1 to ${orderedPdfPageCount} exactly once.`);
      return;
    }
    try {
      const doc = await window.PDFLib.PDFDocument.load(await orderedPdfFile.arrayBuffer());
      const reordered = await window.PDFLib.PDFDocument.create();
      const pages = await reordered.copyPages(doc, pageNumbers.map((page) => page - 1));
      pages.forEach((page) => reordered.addPage(page));
      downloadPdfBytes(await reordered.save(), orderedPdfFile.name.replace(/\.pdf$/i, '') + '-reordered.pdf');
      recordSession(0);
      showToast('PDF pages reordered!');
    } catch (error) { showToast(`Could not reorder this PDF: ${error.message}`); }
  });

  // =========================================================
  // 3. VIDEO & AUDIO
  // =========================================================

  let vidUrl = null;
  const vidPlayer = $('#vid-player');
  wireDropzone($('#vid-dropzone'), $('#vid-input'), (files) => {
    const f = files[0]; if (!f || !f.type.startsWith('video/')) return showToast('Drop a valid video.');
    if (vidUrl) URL.revokeObjectURL(vidUrl);
    vidUrl = URL.createObjectURL(f); vidPlayer.src = vidUrl;
    $('#vid-dropzone').classList.add('hidden'); $('#vid-editor').classList.remove('hidden');
  });
  $('#vid-step-back').addEventListener('click', () => { vidPlayer.currentTime = Math.max(0, vidPlayer.currentTime - 0.1); });
  $('#vid-step-fwd').addEventListener('click', () => { vidPlayer.currentTime = Math.min(vidPlayer.duration || 9999, vidPlayer.currentTime + 0.1); });
  $('#vid-reset-btn').addEventListener('click', () => {
    vidPlayer.pause(); vidPlayer.removeAttribute('src');
    $('#vid-editor').classList.add('hidden'); $('#vid-dropzone').classList.remove('hidden');
  });
  $('#vid-grab-btn').addEventListener('click', async () => {
    if (!vidPlayer.videoWidth) return showToast('Wait for video to load first.');
    const c = document.createElement('canvas'); c.width = vidPlayer.videoWidth; c.height = vidPlayer.videoHeight;
    c.getContext('2d').drawImage(vidPlayer, 0, 0, c.width, c.height);
    downloadBlob(await canvasToBlob(c, 'image/png', 1), `frame-${vidPlayer.currentTime.toFixed(2)}s.png`);
    recordSession(0);
    showToast('HD frame saved!');
  });

  // Audio Trimmer
  let decodedAudio = null, audUrl = null;
  function drawWaveform(buffer) {
    const canvas = $('#aud-waveform'), ctx = canvas.getContext('2d');
    const data = buffer.getChannelData(0), step = Math.ceil(data.length / canvas.width), amp = canvas.height / 2;
    ctx.fillStyle = '#0d0f18'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#a78bfa';
    for (let i = 0; i < canvas.width; i++) {
      let min = 1.0, max = -1.0;
      for (let j = 0; j < step; j++) { const v = data[i * step + j]; if (v < min) min = v; if (v > max) max = v; }
      ctx.fillRect(i, (1 + min) * amp, 1, Math.max(1, (max - min) * amp));
    }
  }
  function audioBufferToWavBlob(buffer) {
    const numCh = buffer.numberOfChannels, len = buffer.length * numCh * 2 + 44;
    const out = new ArrayBuffer(len), view = new DataView(out);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF'); view.setUint32(4, len - 8, true); writeStr(8, 'WAVEfmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, numCh, true);
    view.setUint32(24, buffer.sampleRate, true); view.setUint32(28, buffer.sampleRate * numCh * 2, true);
    view.setUint16(32, numCh * 2, true); view.setUint16(34, 16, true);
    writeStr(36, 'data'); view.setUint32(40, buffer.length * numCh * 2, true);
    let offset = 44;
    for (let i = 0; i < buffer.length; i++) {
      for (let ch = 0; ch < numCh; ch++) {
        const s = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true); offset += 2;
      }
    }
    return new Blob([out], { type: 'audio/wav' });
  }
  wireDropzone($('#aud-dropzone'), $('#aud-input'), async (files) => {
    const f = files[0]; if (!f || !f.type.startsWith('audio/')) return showToast('Drop a valid audio file.');
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return showToast('Audio editing is not supported in this browser.');
      const ctx = new AudioContextClass();
      decodedAudio = await ctx.decodeAudioData(await f.arrayBuffer());
      if (audUrl) URL.revokeObjectURL(audUrl);
      audUrl = URL.createObjectURL(f); $('#aud-player').src = audUrl;
      $('#aud-start').value = 0; $('#aud-end').value = decodedAudio.duration.toFixed(1);
      drawWaveform(decodedAudio);
      $('#aud-dropzone').classList.add('hidden'); $('#aud-editor').classList.remove('hidden');
    } catch { showToast('Could not decode this audio file. Try a common format such as MP3 or WAV.'); }
  });
  $('#aud-reset-btn').addEventListener('click', () => {
    decodedAudio = null; $('#aud-player').pause();
    $('#aud-editor').classList.add('hidden'); $('#aud-dropzone').classList.remove('hidden');
  });
  $('#aud-trim-btn').addEventListener('click', () => {
    if (!decodedAudio) return;
    const start = Math.max(0, parseFloat($('#aud-start').value) || 0);
    const end = Math.min(decodedAudio.duration, parseFloat($('#aud-end').value) || decodedAudio.duration);
    if (end <= start) return showToast('End time must be after start time.');
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return showToast('Audio editing is not supported in this browser.');
    const sr = decodedAudio.sampleRate, sIdx = Math.floor(start * sr), eIdx = Math.floor(end * sr);
    const ctx = new AudioContextClass();
    const trimmed = ctx.createBuffer(decodedAudio.numberOfChannels, eIdx - sIdx, sr);
    for (let ch = 0; ch < decodedAudio.numberOfChannels; ch++) trimmed.copyToChannel(decodedAudio.getChannelData(ch).slice(sIdx, eIdx), ch);
    downloadBlob(audioBufferToWavBlob(trimmed), 'cleanfix-trimmed.wav');
    recordSession(0);
    showToast('Trimmed audio downloaded!');
  });

  // Voice Recorder
  let mediaRec = null, recChunks = [], recTimerInt = null, recSecs = 0;
  $('#mic-start-btn').addEventListener('click', async () => {
    if (window.isSecureContext === false) {
      return showToast('Microphone recording needs a secure HTTPS website (or localhost).');
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      return showToast('Microphone recording is not supported in this browser.');
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
        .find((type) => window.MediaRecorder.isTypeSupported?.(type));
      mediaRec = mimeType
        ? new window.MediaRecorder(stream, { mimeType })
        : new window.MediaRecorder(stream);
      recChunks = []; recSecs = 0;
      mediaRec.ondataavailable = (e) => recChunks.push(e.data);
      mediaRec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = mediaRec.mimeType || recChunks.find((chunk) => chunk.type)?.type || 'audio/webm';
        const extension = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(recChunks, { type });
        const url = URL.createObjectURL(blob);
        $('#mic-audio').src = url; $('#mic-dl-btn').href = url;
        $('#mic-dl-btn').download = `cleanfix-voice.${extension}`;
        $('#mic-result').classList.remove('hidden');
        recordSession(0);
      };
      mediaRec.start();
      $('#mic-dot').classList.add('recording');
      $('#mic-start-btn').disabled = true; $('#mic-stop-btn').disabled = false;
      recTimerInt = setInterval(() => {
        recSecs++;
        const m = String(Math.floor(recSecs / 60)).padStart(2, '0');
        const s = String(recSecs % 60).padStart(2, '0');
        $('#mic-timer').textContent = `${m}:${s}`;
      }, 1000);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      showToast('Could not start recording. Check microphone permission and try again.');
    }
  });
  $('#mic-stop-btn').addEventListener('click', () => {
    if (mediaRec && mediaRec.state !== 'inactive') mediaRec.stop();
    clearInterval(recTimerInt);
    $('#mic-dot').classList.remove('recording');
    $('#mic-start-btn').disabled = false; $('#mic-stop-btn').disabled = true;
  });

  // =========================================================
  // 4. QR & DESIGN STUDIO
  // =========================================================

  let activeQrType = 'text';
  $$('[data-qr-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      $$('[data-qr-type]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeQrType = btn.dataset.qrType;
      ['text', 'upi', 'wifi', 'vcard'].forEach((t) => $(`#qr-form-${t}`).classList.toggle('hidden', t !== activeQrType));
      updateQRPreview();
    });
  });

  function getQrPayload() {
    if (activeQrType === 'upi') {
      const pa = ($('#upi-id').value || 'demo@upi').trim();
      const pn = encodeURIComponent(($('#upi-name').value || 'Payee').trim());
      const am = $('#upi-amount').value.trim();
      return `upi://pay?pa=${pa}&pn=${pn}${am ? `&am=${am}` : ''}&cu=INR`;
    }
    if (activeQrType === 'wifi') {
      return `WIFI:T:${$('#wifi-sec').value};S:${$('#wifi-ssid').value || 'MyWiFi'};P:${$('#wifi-pass').value || ''};;`;
    }
    if (activeQrType === 'vcard') {
      return `BEGIN:VCARD\nVERSION:3.0\nFN:${$('#vc-name').value || 'Name'}\nTEL:${$('#vc-phone').value || ''}\nEMAIL:${$('#vc-email').value || ''}\nEND:VCARD`;
    }
    return $('#qr-text').value.trim() || 'https://cleanfix.app';
  }

  function renderQR(canvas, payload, size, fg, bg) {
    if (!window.qrcode) return;
    const qr = window.qrcode(0, 'M'); qr.addData(payload); qr.make();
    const count = qr.getModuleCount(), margin = 2;
    const cell = Math.floor(size / (count + margin * 2));
    const actualSize = cell * (count + margin * 2);
    canvas.width = actualSize; canvas.height = actualSize;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, actualSize, actualSize);
    ctx.fillStyle = fg;
    for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) ctx.fillRect((c + margin) * cell, (r + margin) * cell, cell, cell);
  }
  function updateQRPreview() { renderQR($('#qr-canvas'), getQrPayload(), 240, $('#qr-fg').value, $('#qr-bg').value); }
  ['#qr-text', '#qr-fg', '#qr-bg', '#upi-id', '#upi-name', '#upi-amount', '#wifi-ssid', '#wifi-pass', '#wifi-sec', '#vc-name', '#vc-phone', '#vc-email']
    .forEach((id) => $(id).addEventListener('input', updateQRPreview));
  window.addEventListener('load', () => {
    updateQRPreview();
    
    if (window.gsap) {
      const tl = gsap.timeline();
      tl.from(".topbar", { y: -50, opacity: 0, duration: 0.8, ease: "power3.out" })
        .from(".hero-badge", { scale: 0.8, opacity: 0, duration: 0.5, ease: "back.out(1.7)" }, "-=0.4")
        .from(".hero h1", { y: 30, opacity: 0, duration: 0.6 }, "-=0.3")
        .from(".hero-sub", { y: 20, opacity: 0, duration: 0.6 }, "-=0.4")
        .from(".hero-art", { scale: 0.82, rotation: 8, opacity: 0, duration: 0.7, ease: "back.out(1.4)" }, "-=0.5")
        .from(".tool-tabs .tab-btn", { 
          y: 20, 
          opacity: 0, 
          duration: 0.4, 
          stagger: 0.05,
          ease: "power2.out" 
        }, "-=0.3")
        .from(".tool-stage", { y: 40, opacity: 0, duration: 0.7, ease: "power3.out" }, "-=0.5")
        .from(".sidebar .info-card, .sidebar .ad-frame", { 
          x: 30, 
          opacity: 0, 
          duration: 0.6, 
          stagger: 0.1 
        }, "-=0.6");
      tl.set(".tool-tabs .tab-btn", { clearProps: "all" });
    }
  });

  $('#qr-download-btn').addEventListener('click', () => {
    const c = document.createElement('canvas');
    renderQR(c, getQrPayload(), parseInt($('#qr-size').value, 10) || 512, $('#qr-fg').value, $('#qr-bg').value);
    c.toBlob((b) => downloadBlob(b, 'cleanfix-qr.png'));
    recordSession(0);
    showToast('QR PNG downloaded!');
  });
  $('#qr-svg-btn').addEventListener('click', () => {
    if (!window.qrcode) return;
    const qr = window.qrcode(0, 'M'); qr.addData(getQrPayload()); qr.make();
    downloadBlob(new Blob([qr.createSvgTag({ cellSize: 8, margin: 4 })], { type: 'image/svg+xml' }), 'cleanfix-qr.svg');
    recordSession(0);
    showToast('QR SVG downloaded!');
  });
  $('#qr-batch-btn').addEventListener('click', async () => {
    if (!window.qrcode || !window.JSZip) return showToast('QR and ZIP libraries are still loading.');
    const values = $('#qr-batch-input').value.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
    if (!values.length) return showToast('Enter at least one URL or text value.');
    if (values.length > 100) return showToast('Batch limit is 100 QR codes.');
    try {
      const zip = new window.JSZip();
      for (let index = 0; index < values.length; index++) {
        const canvas = document.createElement('canvas');
        renderQR(canvas, values[index], 512, $('#qr-batch-fg').value, $('#qr-batch-bg').value);
        const blob = await canvasToBlob(canvas, 'image/png', 1);
        if (!blob) throw new Error('Could not render a QR image.');
        zip.file(`qr-${String(index + 1).padStart(3, '0')}.png`, blob);
      }
      downloadBlob(await zip.generateAsync({ type: 'blob' }), 'cleanfix-qr-codes.zip');
      recordSession(0);
      showToast(`Generated ${values.length} QR code(s)!`);
    } catch (error) {
      showToast(`Could not generate QR codes: ${error.message}`);
    }
  });

  // Color Palette Extractor
  wireDropzone($('#pal-dropzone'), $('#pal-input'), async (files) => {
    const f = files[0]; if (!f || !f.type.startsWith('image/')) return;
    const img = await loadImageFromFile(f);
    const c = document.createElement('canvas'); c.width = 60; c.height = 60;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, 60, 60);
    const data = ctx.getImageData(0, 0, 60, 60).data;
    const buckets = new Map();
    for (let i = 0; i < data.length; i += 16) {
      const r = Math.round(data[i] / 24) * 24;
      const g = Math.round(data[i + 1] / 24) * 24;
      const b = Math.round(data[i + 2] / 24) * 24;
      const hex = '#' + [r, g, b].map((v) => Math.min(255, v).toString(16).padStart(2, '0')).join('');
      buckets.set(hex, (buckets.get(hex) || 0) + 1);
    }
    const top = Array.from(buckets.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const out = $('#pal-output'); out.innerHTML = '';
    top.forEach(([hex]) => {
      const card = document.createElement('div'); card.className = 'swatch-card';
      card.innerHTML = `<div class="swatch-color" style="background:${hex}"></div><div class="swatch-code">${hex.toUpperCase()}</div>`;
      card.onclick = () => copyAndNotify(hex.toUpperCase(), `Copied ${hex.toUpperCase()}`);
      out.appendChild(card);
    });
    recordSession(0);
  });

  // Favicon / App Icon Pack
  wireDropzone($('#fav-dropzone'), $('#fav-input'), async (files) => {
    const f = files[0]; if (!f || !f.type.startsWith('image/') || !window.JSZip) return;
    const img = await loadImageFromFile(f);
    const sizes = [16, 32, 64, 180, 512];
    const zip = new window.JSZip();
    for (const s of sizes) {
      const c = document.createElement('canvas'); c.width = s; c.height = s;
      c.getContext('2d').drawImage(img, 0, 0, s, s);
      zip.file(`icon-${s}x${s}.png`, await canvasToBlob(c, 'image/png', 1));
    }
    downloadBlob(await zip.generateAsync({ type: 'blob' }), 'cleanfix-icon-pack.zip');
    recordSession(0);
    showToast('Icon pack ZIP downloaded!');
  });

  // Read QR codes from local image files.
  wireDropzone($('#qr-read-dropzone'), $('#qr-read-input'), async (files) => {
    const file = files[0];
    if (!file || !file.type.startsWith('image/')) return showToast('Choose an image file.');
    if (!window.jsQR) return showToast('QR decoder is still loading. Try again in a moment.');
    try {
      const img = await loadImageFromFile(file);
      const scale = Math.min(1, 1800 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const result = window.jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'attemptBoth' });
      if (!result) return showToast('No QR code found. Try a clearer image.');
      $('#qr-read-text').value = result.data;
      $('#qr-read-result').classList.remove('hidden');
      recordSession(0);
      showToast('QR code read!');
    } catch (error) { showToast(`Could not read this image: ${error.message}`); }
  });
  $('#qr-read-copy').addEventListener('click', async () => {
    await copyAndNotify($('#qr-read-text').value, 'QR contents copied!');
  });
  $('#qr-read-clear').addEventListener('click', () => {
    $('#qr-read-text').value = '';
    $('#qr-read-result').classList.add('hidden');
  });

  // Meme maker
  let memeImage = null;
  const memeCanvas = $('#meme-canvas');
  function drawMeme() {
    if (!memeImage) return;
    const scale = Math.min(1, 1600 / Math.max(memeImage.width, memeImage.height));
    memeCanvas.width = Math.max(1, Math.round(memeImage.width * scale));
    memeCanvas.height = Math.max(1, Math.round(memeImage.height * scale));
    const ctx = memeCanvas.getContext('2d');
    ctx.drawImage(memeImage, 0, 0, memeCanvas.width, memeCanvas.height);

    const baseSize = Math.max(24, Math.round(memeCanvas.width * 0.075));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.fillStyle = $('#meme-color').value;
    ctx.strokeStyle = '#111111';
    ['#meme-top', '#meme-bottom'].forEach((selector, index) => {
      const text = $(selector).value.trim().toLocaleUpperCase();
      if (!text) return;
      ctx.font = `900 ${baseSize}px Impact, "Arial Black", sans-serif`;
      const availableWidth = memeCanvas.width - 36;
      const textWidth = ctx.measureText(text).width;
      const fontSize = Math.max(14, Math.floor(baseSize * Math.min(1, availableWidth / textWidth)));
      ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;
      ctx.lineWidth = Math.max(3, fontSize * 0.08);
      const y = index === 0 ? fontSize * 0.8 + 18 : memeCanvas.height - fontSize * 0.8 - 18;
      ctx.strokeText(text, memeCanvas.width / 2, y, availableWidth);
      ctx.fillText(text, memeCanvas.width / 2, y, availableWidth);
    });
  }
  wireDropzone($('#meme-dropzone'), $('#meme-input'), async (files) => {
    const file = files[0];
    if (!file || !file.type.startsWith('image/')) return showToast('Choose an image file.');
    try {
      memeImage = await loadImageFromFile(file);
      $('#meme-dropzone').classList.add('hidden');
      $('#meme-editor').classList.remove('hidden');
      drawMeme();
    } catch (error) { showToast(`Could not open this image: ${error.message}`); }
  });
  ['#meme-top', '#meme-bottom', '#meme-color'].forEach((selector) => $(selector).addEventListener('input', drawMeme));
  $('#meme-download').addEventListener('click', async () => {
    if (!memeImage) return;
    const blob = await canvasToBlob(memeCanvas, 'image/png', 1);
    if (!blob) return showToast('Could not create the meme image.');
    downloadBlob(blob, 'cleanfix-meme.png');
    recordSession(0);
    showToast('Meme PNG downloaded!');
  });
  $('#meme-clear').addEventListener('click', () => {
    memeImage = null;
    $('#meme-editor').classList.add('hidden');
    $('#meme-dropzone').classList.remove('hidden');
  });

  // =========================================================
  // 5. TEXT & DEV
  // =========================================================

  const textInput = $('#text-input');
  function updateTextStats() {
    const v = textInput.value;
    const words = v.trim() ? v.trim().split(/\s+/).length : 0;
    $('#st-words').textContent = words;
    $('#st-chars').textContent = v.length;
    $('#st-lines').textContent = v ? v.split(/\r?\n/).length : 0;
    $('#st-read').textContent = `${Math.max(1, Math.ceil(words / 3.3))}s`;
  }
  textInput.addEventListener('input', updateTextStats);

  $('#tx-replace-btn').addEventListener('click', () => {
    const find = $('#tx-find').value; if (!find) return;
    textInput.value = textInput.value.split(find).join($('#tx-replace').value);
    updateTextStats(); showToast('Replaced!');
  });

  $$('[data-tx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      let v = textInput.value;
      const t = btn.dataset.tx;
      if (t === 'upper') v = v.toUpperCase();
      if (t === 'lower') v = v.toLowerCase();
      if (t === 'title') v = v.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
      if (t === 'spaces') v = v.replace(/[ \t]+/g, ' ').trim();
      if (t === 'lines') v = v.split(/\r?\n/).filter((l) => l.trim()).join('\n');
      if (t === 'dedupe') v = Array.from(new Set(v.split(/\r?\n/))).join('\n');
      if (t === 'sort') v = v.split(/\r?\n/).sort((a, b) => a.localeCompare(b)).join('\n');
      textInput.value = v; updateTextStats();
    });
  });
  $('#text-copy-btn').addEventListener('click', () => copyAndNotify(textInput.value, 'Copied text!'));

  // Diff Compare
  $('#diff-run-btn').addEventListener('click', () => {
    const a = $('#diff-a').value.split(/\r?\n/);
    const b = $('#diff-b').value.split(/\r?\n/);
    const box = $('#diff-output'); box.innerHTML = ''; box.classList.remove('hidden');
    const maxLen = Math.max(a.length, b.length);
    for (let i = 0; i < maxLen; i++) {
      if (a[i] === b[i]) {
        const d = document.createElement('div'); d.className = 'diff-line'; d.textContent = `  ${a[i] ?? ''}`; box.appendChild(d);
      } else {
        if (a[i] !== undefined) { const d = document.createElement('div'); d.className = 'diff-line diff-rem'; d.textContent = `- ${a[i]}`; box.appendChild(d); }
        if (b[i] !== undefined) { const d = document.createElement('div'); d.className = 'diff-line diff-add'; d.textContent = `+ ${b[i]}`; box.appendChild(d); }
      }
    }
  });

  // Markdown Preview
  function simpleMarkdown(md) {
    return md
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/^### (.*$)/gim, '<h3>$1</h3>')
      .replace(/^## (.*$)/gim, '<h2>$1</h2>')
      .replace(/^# (.*$)/gim, '<h1>$1</h1>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`(.*?)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br>');
  }
  $('#md-input').addEventListener('input', () => { $('#md-preview').innerHTML = simpleMarkdown($('#md-input').value); });
  $('#md-copy-html-btn').addEventListener('click', () => {
    copyAndNotify($('#md-preview').innerHTML, 'HTML copied!');
  });

  // Password Generator
  function generatePassword() {
    const len = parseInt($('#pw-len').value, 10) || 16;
    let chars = 'abcdefghijklmnopqrstuvwxyz';
    if ($('#pw-upper').checked) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if ($('#pw-nums').checked) chars += '0123456789';
    if ($('#pw-syms').checked) chars += '!@#$%^&*()-_=+';
    const arr = new Uint32Array(len); crypto.getRandomValues(arr);
    $('#pw-output').value = Array.from(arr, (x) => chars[x % chars.length]).join('');
  }
  $('#pw-len').addEventListener('input', () => { $('#pw-len-val').textContent = $('#pw-len').value; generatePassword(); });
  $('#pw-gen-btn').addEventListener('click', generatePassword);
  $('#pw-copy-btn').addEventListener('click', () => copyAndNotify($('#pw-output').value, 'Password copied!'));
  generatePassword();

  // JSON, Base64, URL
  const devInput = $('#dev-input');
  $('#json-pretty-btn').addEventListener('click', () => { try { devInput.value = JSON.stringify(JSON.parse(devInput.value), null, 2); } catch { showToast('Invalid JSON.'); } });
  $('#json-min-btn').addEventListener('click', () => { try { devInput.value = JSON.stringify(JSON.parse(devInput.value)); } catch { showToast('Invalid JSON.'); } });
  $('#b64-enc-btn').addEventListener('click', () => { try { devInput.value = btoa(unescape(encodeURIComponent(devInput.value))); } catch { showToast('Could not encode.'); } });
  $('#b64-dec-btn').addEventListener('click', () => { try { devInput.value = decodeURIComponent(escape(atob(devInput.value.trim()))); } catch { showToast('Invalid Base64.'); } });
  $('#url-enc-btn').addEventListener('click', () => { devInput.value = encodeURIComponent(devInput.value); });
  $('#url-dec-btn').addEventListener('click', () => { try { devInput.value = decodeURIComponent(devInput.value); } catch { showToast('Invalid URL string.'); } });
  $('#dev-copy-btn').addEventListener('click', () => copyAndNotify(devInput.value, 'Copied!'));

})();
