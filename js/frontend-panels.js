/*
 * LeukoVision AI — Frontend-only extensions
 *
 * IMPORTANT HANDOFF NOTE
 * ----------------------
 * This file intentionally contains only frontend behavior.
 * Backend and AI/ML teammates can replace the clearly marked data/config
 * functions later without redesigning the existing screens.
 *
 * Existing v7 files are not rewritten here. This file adds richer behavior
 * for Settings, Help & Support, Statistics, Profile and Notifications, and
 * adds sample-information fields to the existing New Analysis dialog.
 */
(function () {
  'use strict';

  const $ = LV.qs;
  const $$ = LV.qsa;
  const demoData = window.LVMock;

  const STORAGE_KEYS = {
    settings: 'lvFrontendSettings',
    profile: 'lvFrontendProfile',
    notifications: 'lvFrontendNotifications',
    sampleDraft: 'lvSampleDraft',
    uploadedImage: 'lvUploadedImage'
  };

  /*
   * FRONTEND CONFIGURATION
   *
   * Keep these values simple. When the backend/AI layer is connected,
   * these are the first places to review.
   */
  const FRONTEND_CONFIG = {
    demoMode: true,
    acceptedImageTypes: ['image/png', 'image/jpeg', 'image/webp'],
    maxDemoImageSizeMB: 10
  };

  let currentPanel = null;
  let settings = loadJson(STORAGE_KEYS.settings, {
    overlayOpacity: 55,
    original: true,
    detections: true,
    masks: true,
    labels: true,
    viewMode: 'normal',
    notifications: true,
    theme: 'default'
  });

  let profile = loadJson(STORAGE_KEYS.profile, {
    name: 'Dr. Arjun Verma',
    role: 'Hematologist'
  });

  let notificationState = loadJson(
    STORAGE_KEYS.notifications,
    (demoData.notifications || []).map(function (item, index) {
      return {
        id: 'n-' + (index + 1),
        title: item.title,
        text: item.text,
        read: index === 2
      };
    })
  );

  function loadJson(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      return value === null ? fallback : value;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Local demo mode should keep working even if browser storage is blocked.
    }
  }

  function initials(name) {
    return String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map(function (part) { return part[0]; })
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'LV';
  }

  function safeText(value) {
    return LV.escape(value == null ? '' : value);
  }

  function showToast(message) {
    LV.toast(message);
  }

  function createPanel() {
    if ($('#lvxPanelModal')) {
      return;
    }

    const modal = document.createElement('div');
    modal.id = 'lvxPanelModal';
    modal.className = 'lvx-panel-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = `
      <div class="lvx-panel-card" id="lvxPanelCard">
        <div class="lvx-panel-head">
          <div class="lvx-panel-heading">
            <h2 id="lvxPanelTitle">Panel</h2>
            <p id="lvxPanelSubtitle"></p>
          </div>
          <button class="lvx-close" id="lvxPanelClose" type="button" aria-label="Close panel">×</button>
        </div>
        <div class="lvx-panel-body" id="lvxPanelBody"></div>
      </div>
    `;

    document.body.appendChild(modal);

    $('#lvxPanelClose').addEventListener('click', closePanel);

    modal.addEventListener('click', function (event) {
      if (event.target === modal) {
        closePanel();
      }
    });
  }

  function openPanel(title, subtitle, bodyHtml, options) {
    createPanel();

    const modal = $('#lvxPanelModal');
    const card = $('#lvxPanelCard');

    $('#lvxPanelTitle').textContent = title;
    $('#lvxPanelSubtitle').textContent = subtitle || '';
    $('#lvxPanelBody').innerHTML = bodyHtml;

    card.classList.toggle('narrow', Boolean(options && options.narrow));
    modal.classList.add('open');
    document.body.classList.add('modal-open');
    currentPanel = title;
  }

  function closePanel() {
    const modal = $('#lvxPanelModal');
    if (!modal) {
      return;
    }

    modal.classList.remove('open');
    document.body.classList.remove('modal-open');
    currentPanel = null;
  }

  function getCurrentSample() {
    const sampleDraft = loadJson(STORAGE_KEYS.sampleDraft, null);
    const sample = Object.assign({}, demoData.sample || {}, sampleDraft || {});

    /*
     * AI/ML HANDOFF:
     * Replace these demo values with real metadata once the analysis API/model
     * pipeline is connected. The rest of the frontend expects this same shape.
     */
    return sample;
  }

  function getCurrentStats() {
    /* BACKEND/AI PLACEHOLDER: replace demoData.stats with real analysis stats. */
    return Object.assign({}, demoData.stats || {});
  }

  function getCurrentDistribution() {
    /* AI/ML PLACEHOLDER: replace with model-derived class distribution. */
    return (demoData.distribution || []).map(function (item) {
      return Object.assign({}, item);
    });
  }

  function getCurrentCells() {
    /* AI/ML PLACEHOLDER: replace with model detections and segmentation output. */
    return (demoData.cells || []).map(function (cell) {
      return Object.assign({}, cell);
    });
  }

  function openStatistics() {
    const stats = getCurrentStats();
    const distribution = getCurrentDistribution();
    const history = demoData.history || [];
    const abnormalRate = Number(stats.abnormalPct || 0);
    const normalRate = Math.max(0, 100 - abnormalRate);
    const colorByClass = {
      purple: '#6d32df',
      blue: '#5c83de',
      green: '#6bb98e',
      yellow: '#e7bb48',
      rose: '#e66d86'
    };

    const conic = distribution.map(function (item, index) {
      const end = distribution.slice(0, index + 1).reduce(function (sum, value) {
        return sum + Number(value.value || 0);
      }, 0);
      const start = end - Number(item.value || 0);
      return colorByClass[item.cls] + ' ' + start + '% ' + end + '%';
    }).join(', ');

    const historyBars = history
      .slice()
      .reverse()
      .map(function (item) {
        const value = Number(String(item.abnormal || '0').replace('%', '')) || 0;
        return `
          <div class="lvx-bar-row">
            <div class="lvx-bar-top">
              <span>${safeText(item.date)}</span>
              <b>${value.toFixed(1)}%</b>
            </div>
            <div class="lvx-bar-track"><span style="width:${Math.min(100, value * 5)}%"></span></div>
          </div>
        `;
      })
      .join('');

    const body = `
      <div class="lvx-history-summary">
        <div class="lvx-history-summary-card">
          <span>Total Cells</span>
          <b>${Number(stats.total || 0).toLocaleString()}</b>
        </div>
        <div class="lvx-history-summary-card">
          <span>WBCs Detected</span>
          <b>${Number(stats.wbc || 0).toLocaleString()}</b>
        </div>
        <div class="lvx-history-summary-card">
          <span>Abnormal Cells</span>
          <b>${Number(stats.abnormal || 0).toLocaleString()}</b>
        </div>
        <div class="lvx-history-summary-card">
          <span>AI Confidence</span>
          <b>${safeText(stats.confidence)}%</b>
        </div>
      </div>

      <div class="lvx-chart-grid">
        <section class="lvx-card">
          <h3 class="lvx-card-title">Cell-Type Distribution</h3>
          <p class="lvx-card-subtitle">Same data used by the dashboard and report.</p>
          <div class="lvx-donut-row">
            <div class="lvx-big-donut" style="background:conic-gradient(${conic})"></div>
            <div class="lvx-legend">
              ${distribution.map(function (item) {
                return `
                  <div class="lvx-legend-row">
                    <span class="lvx-legend-left">
                      <i class="lvx-swatch-${safeText(item.cls)}"></i>
                      ${safeText(item.name)}
                    </span>
                    <b>${safeText(item.value)}%</b>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </section>

        <section class="lvx-card">
          <h3 class="lvx-card-title">Normal vs Abnormal</h3>
          <p class="lvx-card-subtitle">Percentage view of the current result.</p>
          <div class="lvx-bar-list">
            <div class="lvx-bar-row">
              <div class="lvx-bar-top"><span>Normal cells</span><b>${normalRate.toFixed(1)}%</b></div>
              <div class="lvx-bar-track"><span style="width:${normalRate}%"></span></div>
            </div>
            <div class="lvx-bar-row">
              <div class="lvx-bar-top"><span>Abnormal cells</span><b>${abnormalRate.toFixed(1)}%</b></div>
              <div class="lvx-bar-track"><span style="width:${abnormalRate}%;background:linear-gradient(90deg,#c65369,#e77c91)"></span></div>
            </div>
            <div class="lvx-bar-row">
              <div class="lvx-bar-top"><span>AI confidence</span><b>${safeText(stats.confidence)}%</b></div>
              <div class="lvx-bar-track"><span style="width:${stats.confidence || 0}%;background:linear-gradient(90deg,#4b9a70,#78c39b)"></span></div>
            </div>
          </div>
        </section>
      </div>

      <section class="lvx-card" style="margin-top:12px">
        <h3 class="lvx-card-title">Recent Abnormal-Rate Trend</h3>
        <p class="lvx-card-subtitle">Recent analyses from this browser.</p>
        <div class="lvx-bar-list">${historyBars || '<div class="lvx-empty">No analysis history available.</div>'}</div>
      </section>

      <div class="lvx-note">
        <strong>Note:</strong> these values are research outputs only. They are not clinical performance metrics or a diagnosis.
      </div>
    `;

    openPanel(
      'Statistics Overview',
      'Visual summary of the current sample and recent analyses',
      body
    );
  }

  function renderSettings() {
    const body = `
      <section class="lvx-setting-group">
        <h3>Viewer Defaults</h3>
        <p>These preferences are stored in this browser and applied when the workspace loads.</p>

        <div class="lvx-setting-row">
          <div class="lvx-setting-copy">
            <b>Default overlay opacity</b>
            <span>Controls detection, mask and label layer transparency.</span>
          </div>
          <div class="lvx-range-wrap">
            <input id="lvxOpacity" type="range" min="10" max="100" value="${Number(settings.overlayOpacity || 55)}">
            <span class="lvx-range-value" id="lvxOpacityValue">${Number(settings.overlayOpacity || 55)}%</span>
          </div>
        </div>

        ${[
          ['original', 'Original Image', 'Show the base microscopy image by default.'],
          ['detections', 'AI Detections', 'Show model detection outlines by default.'],
          ['masks', 'Cell Masks', 'Show segmentation/mask visualization by default.'],
          ['labels', 'Cell Labels', 'Show cell-number markers by default.']
        ].map(function (item) {
          return `
            <div class="lvx-setting-row">
              <div class="lvx-setting-copy">
                <b>${item[1]}</b>
                <span>${item[2]}</span>
              </div>
              <button class="lvx-switch ${settings[item[0]] ? 'on' : ''}" type="button" data-setting-toggle="${item[0]}" aria-label="Toggle ${safeText(item[1])}"></button>
            </div>
          `;
        }).join('')}

        <div class="lvx-setting-row">
          <div class="lvx-setting-copy">
            <b>Default viewing mode</b>
            <span>Choose the first visualization mode used in the workspace.</span>
          </div>
          <select id="lvxViewMode" style="width:130px;height:33px;border:1px solid #e2dfe9;border-radius:8px;background:#fff;color:#465065;padding:0 8px;font-size:8px">
            <option value="normal" ${settings.viewMode === 'normal' ? 'selected' : ''}>Normal</option>
            <option value="soft" ${settings.viewMode === 'soft' ? 'selected' : ''}>Soft</option>
            <option value="mono" ${settings.viewMode === 'mono' ? 'selected' : ''}>Monochrome</option>
          </select>
        </div>
      </section>

      <section class="lvx-setting-group">
        <h3>Notifications</h3>
        <p>Controls whether the frontend notification badge is shown.</p>
        <div class="lvx-setting-row">
          <div class="lvx-setting-copy">
            <b>Enable notifications</b>
            <span>This will not send real emails or push notifications.</span>
          </div>
          <button class="lvx-switch ${settings.notifications ? 'on' : ''}" type="button" data-setting-toggle="notifications" aria-label="Toggle notifications"></button>
        </div>
      </section>

      <section class="lvx-setting-group">
        <h3>Display</h3>
        <p>Optional display presets. The default project appearance remains unchanged until selected.</p>
        <div class="lvx-field-grid">
          <div class="lvx-field">
            <label for="lvxTheme">Display preset</label>
            <select id="lvxTheme">
              <option value="default" ${settings.theme === 'default' ? 'selected' : ''}>Default</option>
              <option value="soft" ${settings.theme === 'soft' ? 'selected' : ''}>Soft background</option>
              <option value="contrast" ${settings.theme === 'contrast' ? 'selected' : ''}>Higher contrast</option>
            </select>
          </div>
        </div>
      </section>

      <div class="lvx-actions">
        <button class="btn btn-primary" id="lvxSaveSettings" type="button">Save Settings</button>
        <button class="btn btn-outline" id="lvxResetSettings" type="button">Reset Defaults</button>
        <button class="btn btn-danger" id="lvxClearDemoData" type="button">Clear Local Data</button>
      </div>

      <div class="lvx-note">
        <strong>Note:</strong> these preferences are stored in this browser only.
      </div>
    `;

    openPanel(
      'Workspace Settings',
      'Frontend-only preferences for the analysis interface',
      body
    );

    const opacity = $('#lvxOpacity');
    const opacityValue = $('#lvxOpacityValue');

    opacity.addEventListener('input', function () {
      opacityValue.textContent = opacity.value + '%';
    });

    $$('[data-setting-toggle]').forEach(function (button) {
      button.addEventListener('click', function () {
        button.classList.toggle('on');
      });
    });

    $('#lvxSaveSettings').addEventListener('click', saveSettingsFromPanel);
    $('#lvxResetSettings').addEventListener('click', resetSettings);
    $('#lvxClearDemoData').addEventListener('click', clearLocalDemoData);
  }

  function saveSettingsFromPanel() {
    const next = Object.assign({}, settings, {
      overlayOpacity: Number($('#lvxOpacity').value),
      viewMode: $('#lvxViewMode').value,
      theme: $('#lvxTheme').value
    });

    $$('[data-setting-toggle]').forEach(function (button) {
      const key = button.dataset.settingToggle;
      next[key] = button.classList.contains('on');
    });

    settings = next;
    saveJson(STORAGE_KEYS.settings, settings);
    applyTheme();
    applySettingsToCurrentWorkspace();
    showToast('Workspace settings saved.');
  }

  function resetSettings() {
    settings = {
      overlayOpacity: 55,
      original: true,
      detections: true,
      masks: true,
      labels: true,
      viewMode: 'normal',
      notifications: true,
      theme: 'default'
    };

    saveJson(STORAGE_KEYS.settings, settings);
    applyTheme();
    closePanel();
    applySettingsToCurrentWorkspace();
    showToast('Workspace settings reset to defaults.');
  }

  function clearLocalDemoData() {
    const confirmed = window.confirm(
      'Clear saved preferences, report snapshot and uploaded image from this browser?'
    );

    if (!confirmed) {
      return;
    }

    [
      STORAGE_KEYS.settings,
      STORAGE_KEYS.profile,
      STORAGE_KEYS.notifications,
      STORAGE_KEYS.sampleDraft,
      STORAGE_KEYS.uploadedImage,
      'lvCurrentReport',
      'lvReportLastUpdated',
      'lvAnalysisHistory'
    ].forEach(function (key) {
      try {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
      } catch {
        // Ignore browser-storage restrictions in demo mode.
      }
    });

    showToast('Local data cleared. Reload the page to restore defaults.');
  }

  function applyTheme() {
    document.body.classList.toggle('lvx-soft-display', settings.theme === 'soft');
    document.body.classList.toggle('lvx-high-contrast', settings.theme === 'contrast');
  }

  function applySettingsToCurrentWorkspace() {
    const isDashboard = Boolean($('body.dashboard-page')) && Boolean($('#workspace'));

    if (!isDashboard) {
      return;
    }

    /*
     * Apply saved preferences directly instead of firing the existing dashboard
     * event handlers. This keeps the console quiet and avoids showing four
     * unnecessary "layer enabled" toasts during page load.
     */
    const opacityInput = $('#opacity');
    const opacityValue = $('#opacityValue');
    const image = $('#microImage');
    const detectionLayer = $('#detectionLayer');
    const maskLayer = $('#maskLayer');
    const labelLayer = $('#labelLayer');
    const maskCanvas = $('#maskCanvas');

    if (opacityInput) {
      opacityInput.value = String(settings.overlayOpacity);
    }

    if (opacityValue) {
      opacityValue.textContent = Number(settings.overlayOpacity) + '%';
    }

    if ($('#original')) $('#original').checked = Boolean(settings.original);
    if ($('#detections')) $('#detections').checked = Boolean(settings.detections);
    if ($('#masks')) $('#masks').checked = Boolean(settings.masks);
    if ($('#labels')) $('#labels').checked = Boolean(settings.labels);

    const overlayOpacity = Number(settings.overlayOpacity) / 100;

    if (image) {
      image.style.display = settings.original ? 'block' : 'none';
      image.classList.remove('soft', 'mono');
      if (settings.viewMode === 'soft') image.classList.add('soft');
      if (settings.viewMode === 'mono') image.classList.add('mono');
    }

    if (detectionLayer) {
      detectionLayer.style.display = settings.detections ? 'block' : 'none';
      detectionLayer.style.opacity = overlayOpacity;
    }

    if (maskLayer) {
      maskLayer.style.display = settings.masks ? 'block' : 'none';
      maskLayer.style.opacity = overlayOpacity;
    }

    if (labelLayer) {
      labelLayer.style.display = settings.labels ? 'block' : 'none';
      labelLayer.style.opacity = overlayOpacity;
    }

    if (maskCanvas) {
      maskCanvas.style.opacity = settings.masks ? overlayOpacity : 0;
    }

    $$('.mode[data-mode]').forEach(function (button) {
      button.classList.toggle('active', button.dataset.mode === settings.viewMode);
    });
  }

  function openHelp() {
    const body = `
      <div class="lvx-help-grid">
        <article class="lvx-help-card">
          <div class="lvx-help-icon">1</div>
          <h3>Start a new analysis</h3>
          <p>Open New Sample, enter the sample information, choose a supported image and review the frontend analysis workflow.</p>
        </article>

        <article class="lvx-help-card">
          <div class="lvx-help-icon">2</div>
          <h3>Understand the workflow</h3>
          <p>Upload Image → Preprocessing → AI Inference → Post-processing → Review &amp; Results. The current frontend simulates these stages.</p>
        </article>

        <article class="lvx-help-card">
          <div class="lvx-help-icon">+</div>
          <h3>Viewer controls</h3>
          <p>Use zoom, fit, reset and pan to inspect the microscopy image. Layer switches control original image, detections, masks and labels.</p>
        </article>

        <article class="lvx-help-card">
          <div class="lvx-help-icon">✎</div>
          <h3>Manual mask tools</h3>
          <p>Brush and erase provide local frontend markup. These strokes are not AI output and will be replaced or integrated with the model workflow later.</p>
        </article>

        <article class="lvx-help-card">
          <div class="lvx-help-icon">R</div>
          <h3>Reports</h3>
          <p>Generate the structured report to inspect sample information, statistics, classification, segmentation and cell-level results in one document.</p>
        </article>

        <article class="lvx-help-card">
          <div class="lvx-help-icon">AI</div>
          <h3>How the AI works</h3>
          <p>Model output should eventually supply cell coordinates, class labels, confidence values and segmentation geometry to the existing visualization layer.</p>
        </article>
      </div>

      <div class="lvx-faq">
        <details open>
          <summary>How is an image analyzed?</summary>
          <p>An uploaded image is analyzed in three stages: a YOLO model detects white blood cells, SAM2 outlines each detected cell, and a ResNet18 classifier labels each cell crop.</p>
        </details>
        <details>
          <summary>How reliable are the labels?</summary>
          <p>Cell labels are provisional. The classifier was trained with labels inherited from whole-image categories, so they are not verified cell-level annotations. Results are for research review only.</p>
        </details>
        <details>
          <summary>Where are my scans stored?</summary>
          <p>Scans, results and reports are saved to your account.</p>
        </details>
        <details>
          <summary>Can the report be handed to another doctor?</summary>
          <p>The frontend report is designed as a structured report that can be printed or saved as PDF. It must remain clearly identified as AI-assisted research/screening output until real model validation and clinical governance are established.</p>
        </details>
      </div>

      <div class="lvx-note">
        Need to document a project issue? During integration, record the exact browser error, sample ID and workflow stage so the backend/AI team can reproduce it.
      </div>
    `;

    openPanel(
      'Help & Support',
      'Frontend guide for the LeukoVision AI workspace',
      body
    );
  }

  function openProfile() {
    const current = profile || { name: 'Dr. Arjun Verma', role: 'Hematologist' };
    const body = `
      <div class="lvx-profile-top">
        <div class="lvx-avatar-large">${safeText(initials(current.name))}</div>
        <div class="lvx-profile-meta">
          <b id="lvxProfilePreviewName">${safeText(current.name)}</b>
          <span>${safeText(current.role)}</span>
        </div>
      </div>

      <div class="lvx-field-grid" style="margin-top:13px">
        <div class="lvx-field">
          <label for="lvxProfileName">Display name</label>
          <input id="lvxProfileName" value="${safeText(current.name)}" autocomplete="name">
        </div>
        <div class="lvx-field">
          <label for="lvxProfileRole">Role</label>
          <input id="lvxProfileRole" value="${safeText(current.role)}">
        </div>
      </div>

      <div class="lvx-status-list">
        <div class="lvx-status-row"><span>Authentication</span><b>Supabase sign-in</b></div>
        <div class="lvx-status-row"><span>Data storage</span><b>Supabase</b></div>
        <div class="lvx-status-row"><span>AI inference</span><b>YOLO + SAM2 + ResNet18</b></div>
      </div>

      <div class="lvx-actions">
        <button class="btn btn-primary" id="lvxSaveProfile" type="button">Save Profile</button>
        <button class="btn btn-outline" id="lvxProfileDashboard" type="button">Back to Workspace</button>
      </div>

      <div class="lvx-note">
        Backend handoff: replace this local profile state with the authenticated Supabase user/profile record. Do not store passwords or secrets in frontend storage.
      </div>
    `;

    openPanel(
      'Profile',
      'Profile preferences for the current session',
      body,
      { narrow: true }
    );

    $('#lvxSaveProfile').addEventListener('click', function () {
      const name = $('#lvxProfileName').value.trim();
      const role = $('#lvxProfileRole').value.trim();

      if (!name || !role) {
        showToast('Please enter both a display name and role.');
        return;
      }

      profile = { name: name, role: role };
      saveJson(STORAGE_KEYS.profile, profile);

      // Keep the demo session display name synchronized across the app.
      try {
        const currentUser = JSON.parse(sessionStorage.getItem('lvDemoUser') || 'null');
        if (currentUser && typeof currentUser === 'object') {
          currentUser.name = name;
          sessionStorage.setItem('lvDemoUser', JSON.stringify(currentUser));
        }
        sessionStorage.setItem('lvFrontendProfile', JSON.stringify(profile));
      } catch {
        // The backend will own this state once authentication is integrated.
      }

      syncProfileUI();
      showToast('Profile preferences saved.');
    });

    $('#lvxProfileDashboard').addEventListener('click', function () {
      closePanel();
      $('#workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function openNotifications() {
    const unreadCount = notificationState.filter(function (item) {
      return !item.read;
    }).length;

    const body = `
      <div class="lvx-actions" style="margin-top:0;margin-bottom:12px;justify-content:space-between">
        <span style="color:#858c9a;font-size:8px">${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}</span>
        <button class="btn btn-soft" id="lvxMarkAllRead" type="button">Mark all as read</button>
      </div>
      <div class="lvx-notification-list">
        ${notificationState.length
          ? notificationState.map(function (item) {
              return `
                <article class="lvx-notification ${item.read ? '' : 'unread'}">
                  <div class="lvx-notification-icon">●</div>
                  <div class="lvx-notification-copy">
                    <b>${safeText(item.title)}</b>
                    <p>${safeText(item.text)}</p>
                  </div>
                  <button class="lvx-notification-action" type="button" data-notification-id="${safeText(item.id)}">
                    ${item.read ? 'Read' : 'Mark read'}
                  </button>
                </article>
              `;
            }).join('')
          : '<div class="lvx-empty">No notifications.</div>'}
      </div>
    `;

    openPanel(
      'Notifications',
      'Notifications and workflow messages',
      body,
      { narrow: true }
    );

    $('#lvxMarkAllRead')?.addEventListener('click', function () {
      notificationState = notificationState.map(function (item) {
        return Object.assign({}, item, { read: true });
      });
      saveJson(STORAGE_KEYS.notifications, notificationState);
      updateNotificationBadge();
      openNotifications();
    });

    $$('[data-notification-id]').forEach(function (button) {
      button.addEventListener('click', function () {
        const id = button.dataset.notificationId;
        notificationState = notificationState.map(function (item) {
          return item.id === id ? Object.assign({}, item, { read: true }) : item;
        });
        saveJson(STORAGE_KEYS.notifications, notificationState);
        updateNotificationBadge();
        openNotifications();
      });
    });
  }

  function updateNotificationBadge() {
    const badge = $('#notify em');
    if (!badge) {
      return;
    }

    const unread = settings.notifications
      ? notificationState.filter(function (item) { return !item.read; }).length
      : 0;

    badge.textContent = String(unread);
    badge.style.display = unread ? 'grid' : 'none';
  }

  function syncProfileUI() {
    const name = profile.name;
    const role = profile.role;
    const profileName = $('#profileName');
    const menuName = $('#menuName');
    const avatar = $('.avatar');
    const roleElement = $('.ptext small');

    if (profileName) profileName.textContent = name;
    if (menuName) menuName.textContent = name;
    if (avatar) avatar.textContent = initials(name);
    if (roleElement) roleElement.textContent = role;
  }

  function openRichPanelFromAction(action) {
    if (action === 'statistics') {
      openStatistics();
      return true;
    }

    if (action === 'settings') {
      renderSettings();
      return true;
    }

    if (action === 'help') {
      openHelp();
      return true;
    }

    if (action === 'profile') {
      openProfile();
      return true;
    }

    return false;
  }

  function interceptDashboardActions() {
    document.addEventListener('click', function (event) {
      const actionButton = event.target.closest('[data-action]');
      const notificationButton = event.target.closest('#notify');

      if (notificationButton) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openNotifications();
        return;
      }

      if (!actionButton) {
        return;
      }

      const action = actionButton.dataset.action;
      if (!openRichPanelFromAction(action)) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);

    $('#lvxPanelModal')?.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        closePanel();
      }
    });
  }

  function interceptHistoryActions() {
    document.addEventListener('click', function (event) {
      const statistics = event.target.closest('#statisticsBtn');
      const settingsButton = event.target.closest('#settingsBtn');
      const help = event.target.closest('#helpBtn');
      const notification = event.target.closest('#notify');

      if (notification) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openNotifications();
        return;
      }

      if (statistics || settingsButton || help) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }

      if (statistics) {
        openStatistics();
      } else if (settingsButton) {
        renderSettings();
      } else if (help) {
        openHelp();
      }
    }, true);
  }

  function enrichUploadModal() {
    const zone = $('#uploadZone');
    if (!zone || $('#patientName')) {
      return;
    }

    const draft = loadJson(STORAGE_KEYS.sampleDraft, {}) || {};
    const collectionDate = normalizeDateInput(draft.collectionDate || draft.collected) || todayInputDate();

    const meta = document.createElement('div');
    meta.id = 'lvxSampleMeta';
    meta.className = 'lvx-upload-meta';
    meta.innerHTML = `
      <h4>Patient Details</h4>
      <div class="lvx-field-grid">
        <div class="lvx-field">
          <label for="patientId">Patient ID <span aria-hidden="true">*</span></label>
          <input id="patientId" name="patient_id" type="text" value="${safeText(draft.patientId || '')}" placeholder="e.g. LV-2026-001" maxlength="60" autocomplete="off" required>
        </div>
        <div class="lvx-field">
          <label for="patientName">Patient Name <span aria-hidden="true">*</span></label>
          <input id="patientName" name="name" type="text" value="${safeText(draft.patientName || '')}" placeholder="Enter patient name" maxlength="100" autocomplete="name" required>
        </div>
        <div class="lvx-field">
          <label for="patientAge">Age</label>
          <input id="patientAge" name="age" type="number" min="0" max="120" step="1" value="${safeText(draft.patientAge ?? '')}" placeholder="Age in years">
        </div>
        <div class="lvx-field">
          <label for="patientGender">Gender</label>
          <select id="patientGender" name="gender">
            <option value="">Select gender</option>
            <option value="Female">Female</option>
            <option value="Male">Male</option>
            <option value="Other">Other</option>
            <option value="Prefer not to say">Prefer not to say</option>
          </select>
        </div>
      </div>
      <h4>Sample Information</h4>
      <div class="lvx-field-grid">
        <div class="lvx-field">
          <label for="collectionDate">Collection Date</label>
          <input id="collectionDate" name="collection_date" type="date" value="${safeText(collectionDate)}">
        </div>
        <div class="lvx-field">
          <label for="sampleType">Sample Type</label>
          <select id="sampleType" name="sample_type">
            <option value="Peripheral Blood Smear">Peripheral Blood Smear</option>
            <option value="Bone Marrow Smear">Bone Marrow Smear</option>
            <option value="Research Sample">Research Sample</option>
          </select>
        </div>
        <div class="lvx-field">
          <label for="stainType">Stain Type</label>
          <select id="stainType" name="stain_type">
            <option value="Wright-Giemsa">Wright-Giemsa</option>
            <option value="Giemsa">Giemsa</option>
            <option value="Other / Research">Other / Research</option>
          </select>
        </div>
        <div class="lvx-field">
          <label for="magnification">Microscope Magnification</label>
          <select id="magnification" name="magnification">
            <option value="40x">40x</option>
            <option value="60x">60x</option>
            <option value="100x">100x</option>
            <option value="1000x">1000x</option>
          </select>
        </div>
      </div>
      <div class="lvx-form-error" id="lvxUploadError" role="alert" aria-live="polite"></div>
    `;

    const gender = $('#patientGender', meta);
    const sampleType = $('#sampleType', meta);
    const stainType = $('#stainType', meta);
    const magnification = $('#magnification', meta);
    gender.value = draft.patientGender || '';
    sampleType.value = draft.sampleType || 'Peripheral Blood Smear';
    stainType.value = draft.stainType || draft.stain || 'Wright-Giemsa';
    magnification.value = draft.magnification || '40x';

    const uploadActions = zone.querySelector('.upload-actions');
    if (uploadActions) {
      zone.insertBefore(meta, uploadActions);
    } else {
      zone.appendChild(meta);
    }

    document.addEventListener('click', function (event) {
      const chooseButton = event.target.closest('#chooseFile');
      const demoButton = event.target.closest('#useDemo');

      if (chooseButton && !validateSampleForm()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }

      if (demoButton && !captureDemoSample(event)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);

    $('#fileInput')?.addEventListener('change', captureUploadedImage, true);
  }

  function todayInputDate() {
    const now = new Date();
    const offset = now.getTimezoneOffset();
    return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10);
  }

  function normalizeDateInput(value) {
    if (!value) {
      return '';
    }

    const text = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      return text;
    }

    const date = new Date(text);
    if (Number.isNaN(date.getTime())) {
      return '';
    }

    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
  }

  function collectSampleForm() {
    const stainType = $('#stainType')?.value || 'Wright-Giemsa';
    const collectionDate = $('#collectionDate')?.value || '';

    return {
      patientId: $('#patientId')?.value.trim() || '',
      patientName: $('#patientName')?.value.trim() || '',
      patientAge: $('#patientAge')?.value.trim() || '',
      patientGender: $('#patientGender')?.value || '',
      collectionDate: collectionDate,
      sampleType: $('#sampleType')?.value || 'Peripheral Blood Smear',
      stainType: stainType,
      magnification: $('#magnification')?.value || '40x',
      stain: stainType,
      collected: collectionDate,
      reviewStatus: 'Ready for review'
    };
  }

  function validateSampleForm() {
    const data = collectSampleForm();
    const error = $('#lvxUploadError');

    if (!data.patientId) {
      if (error) {
        error.textContent = 'Please enter the Patient ID.';
        error.classList.add('show');
      }
      $('#patientId')?.focus();
      return false;
    }

    if (!data.patientName) {
      if (error) {
        error.textContent = 'Please enter the Patient Name.';
        error.classList.add('show');
      }
      $('#patientName')?.focus();
      return false;
    }

    if (data.patientAge && (!Number.isInteger(Number(data.patientAge)) || Number(data.patientAge) < 0 || Number(data.patientAge) > 120)) {
      if (error) {
        error.textContent = 'Please enter an age between 0 and 120, or leave it blank.';
        error.classList.add('show');
      }
      $('#patientAge')?.focus();
      return false;
    }

    if (error) {
      error.textContent = '';
      error.classList.remove('show');
    }

    saveJson(STORAGE_KEYS.sampleDraft, data);
    return true;
  }

  function updateSampleHeader(data) {
    if (window.LVMock?.sample) {
      Object.assign(window.LVMock.sample, data);
    }
    $('#currentPatientName') && ($('#currentPatientName').textContent = data.patientName || '—');
    $('#currentPatientId') && ($('#currentPatientId').textContent = data.patientId || '—');
    $('#currentSampleType') && ($('#currentSampleType').textContent = data.sampleType || '—');
    $('#currentStain') && ($('#currentStain').textContent = data.stainType || data.stain || '—');
    $('#currentMagnification') && ($('#currentMagnification').textContent = data.magnification || '—');
  }

  function captureDemoSample(event) {
    if (!validateSampleForm()) {
      event?.preventDefault();
      event?.stopImmediatePropagation();
      return false;
    }

    const data = collectSampleForm();
    data.source = 'Demo Sample';
    saveJson(STORAGE_KEYS.sampleDraft, data);

    try {
      sessionStorage.removeItem(STORAGE_KEYS.uploadedImage);
      sessionStorage.setItem('lvDemoSource', 'Demo Sample');
    } catch {
      // The built-in sample can still be used without session storage.
    }

    updateSampleHeader(data);
    return true;
  }

  function captureUploadedImage(event) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!validateSampleForm()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      event.target.value = '';
      return;
    }

    if (!FRONTEND_CONFIG.acceptedImageTypes.includes(file.type)) {
      showToast('Please choose a PNG, JPG or WebP image.');
      event.stopImmediatePropagation();
      event.target.value = '';
      return;
    }

    const sizeMB = file.size / (1024 * 1024);
    if (sizeMB > FRONTEND_CONFIG.maxDemoImageSizeMB) {
      showToast('Uploads are limited to 10 MB.');
      event.stopImmediatePropagation();
      event.target.value = '';
      return;
    }

    const sample = collectSampleForm();
    sample.source = file.name;
    saveJson(STORAGE_KEYS.sampleDraft, sample);
    updateSampleHeader(sample);
  }

  function makeCurrentReportSnapshot() {
    const sample = getCurrentSample();
    const stats = getCurrentStats();
    const distribution = getCurrentDistribution();
    const cells = getCurrentCells();
    let imageSrc = 'assets/images/microscopy-base.svg';

    try {
      imageSrc = sessionStorage.getItem(STORAGE_KEYS.uploadedImage) || $('#microImage')?.src || imageSrc;
    } catch {
      imageSrc = $('#microImage')?.src || imageSrc;
    }

    /*
     * REPORT HANDOFF:
     * The backend/AI teams can supply real sample, stats, cell and segmentation
     * data here without changing report.html.
     */
    return {
      sample: sample,
      stats: stats,
      distribution: distribution,
      cells: cells,
      imageSrc: imageSrc,
      sourceLabel: sample.source || 'Demo Sample',
      scanId: (function () { try { return sessionStorage.getItem('lvCurrentScanId'); } catch { return null; } })()
    };
  }

  function interceptReportButton() {
    const reportButton = $('#report');
    if (!reportButton) {
      return;
    }

    reportButton.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopImmediatePropagation();

      LV.saveReportSnapshot(makeCurrentReportSnapshot());
      window.location.href = 'report.html';
    }, true);
  }

  function interceptProfileView() {
    document.addEventListener('click', function (event) {
      const profileAction = event.target.closest('[data-action="profile"]');
      if (!profileAction) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      openProfile();
    }, true);
  }

  function applyInitialState() {
    profile = Object.assign({}, profile);
    syncProfileUI();
    applyTheme();
    updateNotificationBadge();

    /*
     * dashboard.js has already initialized by the time this extension runs.
     * Dispatching the normal UI events lets us reuse that existing logic rather
     * than duplicating viewer-state code here.
     */
    window.setTimeout(applySettingsToCurrentWorkspace, 0);
  }

  function init() {
    createPanel();
    interceptDashboardActions();
    interceptHistoryActions();
    interceptProfileView();
    interceptReportButton();
    enrichUploadModal();
    applyInitialState();

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && currentPanel) {
        closePanel();
      }
    });
  }

  init();
})();
