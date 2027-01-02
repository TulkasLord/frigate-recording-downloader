class FrigateRecordingDownloader extends HTMLElement {
  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._render();
  }

  async _render() {
    this._built = true;
    this.innerHTML = `
      <style>
        :host { display:block; color:var(--primary-text-color); }
        .wrap { max-width:760px; margin:28px auto; padding:0 20px 40px; }
        .card { position:relative; background:var(--card-background-color); border-radius:12px; padding:24px 24px 42px; box-shadow:var(--ha-card-box-shadow); }
        .version-list { position:absolute; right:16px; bottom:10px; display:flex; gap:10px; color:var(--secondary-text-color); opacity:.55; font-size:11px; line-height:1; }
        h1 { font-size:24px; margin:0 0 8px; }
        p { color:var(--secondary-text-color); line-height:1.5; }
        label { display:block; margin:18px 0 7px; font-weight:500; }
        select,input { box-sizing:border-box; width:100%; padding:12px; border-radius:8px; border:1px solid var(--divider-color); background:var(--card-background-color); color:var(--primary-text-color); font:inherit; }
        button { margin-top:22px; padding:12px 18px; border:0; border-radius:8px; background:var(--primary-color); color:white; font:inherit; font-weight:600; cursor:pointer; }
        button:disabled { opacity:.5; cursor:default; }
        .muted { font-size:13px; }
        .period-warning { color:var(--info-color, #0969da); }
        .status { box-sizing:border-box; display:flex; align-items:center; gap:10px; margin-top:18px; padding:10px 12px; border:1px solid transparent; border-radius:9px; white-space:pre-wrap; line-height:1.45; }
        .status[hidden] { display:none; }
        #period { min-height:3em; margin:12px 0 0; }
        #download, #preview { min-height:46px; margin-top:12px; }
        #preview { margin-left:8px; background:var(--secondary-background-color); color:var(--primary-text-color); border:1px solid var(--divider-color); }
        .status ha-icon { flex:0 0 20px; --mdc-icon-size:20px; margin-top:0; }
        .status.info { color:var(--info-color, #0969da); background:color-mix(in srgb, var(--info-color, #0969da) 12%, transparent); border-color:color-mix(in srgb, var(--info-color, #0969da) 55%, transparent); }
        .status.success { color:var(--success-color, #1a7f37); background:color-mix(in srgb, var(--success-color, #1a7f37) 12%, transparent); border-color:color-mix(in srgb, var(--success-color, #1a7f37) 55%, transparent); }
        .status.warning { color:var(--warning-color, #9a6700); background:color-mix(in srgb, var(--warning-color, #d29922) 18%, transparent); border-color:color-mix(in srgb, var(--warning-color, #d29922) 66%, transparent); }
        .status.error { color:var(--error-color, #cf222e); background:color-mix(in srgb, var(--error-color, #cf222e) 12%, transparent); border-color:color-mix(in srgb, var(--error-color, #cf222e) 55%, transparent); }
        .calendar { border:1px solid var(--divider-color); border-radius:10px; padding:12px; }
        .calendar-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:12px; }
        .calendar-head button { flex:0 0 38px; width:38px; height:34px; margin:0; padding:0; background:var(--secondary-background-color); color:var(--primary-text-color); }
        .calendar-head button:disabled { opacity:.3; }
        .calendar-head strong { flex:1; min-width:0; text-align:center; }
        .calendar-shortcuts { display:flex; gap:8px; margin-bottom:10px; }
        .calendar-shortcuts button { flex:1; margin:0; padding:8px 10px; background:var(--secondary-background-color); color:var(--primary-text-color); font-size:13px; }
        .calendar-jump-row { display:flex; align-items:center; gap:10px; margin:0 0 10px; }
        .calendar-jump-row label { flex:0 0 auto; margin:0; font-size:13px; }
        .calendar-jump-row select { flex:1; min-width:0; width:auto; padding:8px 10px; font-size:13px; }
        .calendar-grid { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); grid-template-rows:repeat(7,38px); gap:5px; text-align:center; }
        .weekday { display:flex; align-items:center; justify-content:center; color:var(--secondary-text-color); font-size:12px; padding:0; }
        .day { height:36px; margin:0; padding:0; min-width:0; width:100%; border-radius:8px; background:transparent; color:var(--primary-text-color); border:1px solid transparent; }
        .day.available { background:var(--primary-color); color:white; }
        .day.selected { outline:2px solid var(--primary-text-color); outline-offset:1px; }
        .day:disabled { opacity:.22; cursor:default; }
        .calendar-note { box-sizing:border-box; min-height:34px; font-size:12px; line-height:1.4; margin:10px 0 0; }
        .time-row { display:grid; grid-template-columns:1fr; }
        dialog { border:0; border-radius:12px; width:min(420px, calc(100% - 40px)); background:var(--card-background-color); color:var(--primary-text-color); box-shadow:0 12px 40px #0005; }
        dialog::backdrop { background:#0008; }
        .dialog-head { display:flex; align-items:center; justify-content:space-between; gap:12px; }
        .dialog-head h2 { margin:0; }
        #preview-video { display:block; width:100%; max-height:60vh; margin-top:14px; border-radius:8px; background:#000; }
        .dialog-close { margin:0; padding:5px 9px; background:transparent; color:var(--secondary-text-color); font-size:22px; line-height:1; }
        .help-links { display:flex; flex-wrap:wrap; gap:8px; margin:12px 0; }
        .help-button { display:inline-block; padding:7px 11px; border:1px solid var(--divider-color); border-radius:7px; color:var(--primary-color); text-decoration:none; font-size:13px; font-weight:500; }
        .help-button:hover { background:var(--secondary-background-color); }
        .panel-header { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; }
        .panel-header h1 { margin:0 0 8px; }
        .header-actions { display:flex; flex:0 0 auto; gap:8px; }
        .icon-button { display:inline-flex; align-items:center; justify-content:center; width:40px; height:40px; margin:0; padding:0; border:1px solid var(--divider-color); border-radius:9px; background:var(--secondary-background-color); color:var(--primary-text-color); }
        .icon-button ha-icon { --mdc-icon-size:21px; }
        .icon-button:focus-visible, .help-tip summary:focus-visible { outline:2px solid var(--primary-color); outline-offset:2px; }
        .field-label { display:flex; align-items:center; gap:7px; margin:18px 0 7px; font-weight:500; }
        .field-label label { margin:0; }
        .help-tip { position:relative; display:inline-flex; }
        .help-tip summary { display:inline-flex; align-items:center; justify-content:center; width:22px; height:22px; border-radius:50%; color:var(--secondary-text-color); cursor:pointer; list-style:none; }
        .help-tip summary::-webkit-details-marker { display:none; }
        .help-tip summary ha-icon { --mdc-icon-size:17px; }
        .help-tip .tooltip { position:absolute; z-index:5; left:0; top:calc(100% + 7px); width:min(260px, calc(100vw - 80px)); padding:10px 12px; border:1px solid var(--divider-color); border-radius:8px; background:var(--card-background-color); color:var(--primary-text-color); box-shadow:0 4px 16px #0004; font-size:12px; font-weight:400; line-height:1.45; }
        .help-tip[open] .tooltip, .help-tip:hover .tooltip, .help-tip:focus-within .tooltip { display:block; }
        .help-dialog { max-width:460px; }
        .help-dialog .help-links { display:grid; grid-template-columns:1fr; }
        .help-dialog .help-button { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:11px 12px; }
        .actions { display:flex; flex-wrap:wrap; gap:10px; justify-content:flex-end; }
        .remember-option { display:flex; align-items:center; gap:9px; margin:16px 0 0; font-weight:500; }
        .remember-option input { width:auto; margin:0; padding:0; accent-color:var(--primary-color); }
        .session-note { margin:8px 0 0; }
        .actions button.secondary { background:var(--secondary-background-color); color:var(--primary-text-color); }
        #export-progress { width:min(440px, calc(100% - 48px)); padding:24px; }
        #export-progress[open] { position:fixed; inset: auto 24px 24px auto; margin:0; }
        #export-progress::backdrop { background:transparent; }
        .export-progress-notice { padding:11px 13px; border-radius:8px; background:var(--secondary-background-color); color:var(--secondary-text-color); font-size:13px; line-height:1.45; }
        #reopen-export { position:fixed; z-index:20; right:20px; bottom:20px; margin:0; box-shadow:0 3px 12px #0004; }
        #export-progress p { margin:12px 0; }
        .export-elapsed { margin:0 0 12px !important; color:var(--secondary-text-color); font-size:13px; font-variant-numeric:tabular-nums; }
        .export-progress-track { height:12px; overflow:hidden; border-radius:999px; background:var(--secondary-background-color); }
        .export-progress-fill { width:0%; height:100%; border-radius:inherit; background:var(--primary-color); transition:width .35s ease; }
        .export-progress-fill.indeterminate { width:35%; animation:export-progress-slide 1.4s ease-in-out infinite alternate; }
        @keyframes export-progress-slide { from { transform:translateX(0); } to { transform:translateX(185%); } }
        .export-progress-actions { display:flex; justify-content:flex-end; margin-top:22px; }
        .export-progress-actions button { margin:0; background:var(--secondary-background-color); color:var(--primary-text-color); }
      </style>
      <div class="wrap">
        <div class="card">
          <div class="panel-header">
            <div>
              <h1>Frigate Recording Download</h1>
              <p>Download a recording from a Frigate camera as an MP4. Original recording speed and audio are retained.</p>
            </div>
            <div class="header-actions" aria-label="Integration actions">
              <button class="icon-button" id="open-help" type="button" aria-label="Open help center" title="Help and documentation"><ha-icon icon="mdi:help-circle-outline"></ha-icon></button>
              <button class="icon-button" id="open-settings" type="button" aria-label="Open integration settings" title="Integration settings" hidden><ha-icon icon="mdi:cog-outline"></ha-icon></button>
            </div>
          </div>
          <div class="field-label">
            <label for="camera">Camera</label>
            <details class="help-tip"><summary aria-label="Camera help" title="Camera help"><ha-icon icon="mdi:information-outline"></ha-icon></summary><span class="tooltip" role="tooltip">Choose the Frigate camera whose recordings you want to browse and download.</span></details>
          </div>
          <select id="camera"><option>Loading cameras…</option></select>
          <div class="field-label">
            <label>Recording date</label>
            <details class="help-tip"><summary aria-label="Recording date help" title="Recording date help"><ha-icon icon="mdi:information-outline"></ha-icon></summary><span class="tooltip" role="tooltip">Dates with available recordings are highlighted. Select a date to browse its footage.</span></details>
          </div>
          <div class="calendar">
            <div class="calendar-head">
              <button id="month-prev" type="button" aria-label="Previous month">‹</button>
              <strong id="month-label"></strong>
              <button id="month-next" type="button" aria-label="Next month">›</button>
            </div>
            <div class="calendar-shortcuts">
              <button id="calendar-today" type="button" title="Show today's recordings">Today</button>
              <button id="calendar-latest" type="button" title="Jump to the most recent date with recordings">Latest recording</button>
            </div>
            <div class="calendar-jump-row">
              <label for="calendar-month-select">Go to month</label>
              <select id="calendar-month-select" aria-label="Month">
                <option value="0">January</option><option value="1">February</option><option value="2">March</option>
                <option value="3">April</option><option value="4">May</option><option value="5">June</option>
                <option value="6">July</option><option value="7">August</option><option value="8">September</option>
                <option value="9">October</option><option value="10">November</option><option value="11">December</option>
              </select>
              <select id="calendar-year-select" aria-label="Year"></select>
            </div>
            <div class="calendar-grid" id="calendar-grid" aria-label="Recording dates"></div>
            <p class="calendar-note" id="calendar-note">Loading recording dates…</p>
          </div>
          <div class="field-label">
            <label for="start-time">Start time</label>
            <details class="help-tip"><summary aria-label="Start time help" title="Start time help"><ha-icon icon="mdi:information-outline"></ha-icon></summary><span class="tooltip" role="tooltip">Choose the local time at which the downloaded recording should begin.</span></details>
          </div>
          <input id="start-time" type="time" value="00:00" step="60">
          <input id="start" type="datetime-local" step="60" hidden>
          <div class="field-label">
            <label for="duration">Duration</label>
            <details class="help-tip"><summary aria-label="Duration help" title="Duration help"><ha-icon icon="mdi:information-outline"></ha-icon></summary><span class="tooltip" role="tooltip">Choose how much footage to include. Custom duration can be used for a specific number of minutes.</span></details>
          </div>
          <select id="duration">
            <option value="5">5 minutes</option>
            <option value="10">10 minutes</option>
            <option value="15">15 minutes</option>
            <option value="30">30 minutes</option>
            <option value="60" selected>1 hour</option>
            <option value="120">2 hours</option>
            <option value="custom">Custom…</option>
          </select>
          <div id="custom-duration-wrap" hidden>
            <label for="custom-duration">Custom duration (minutes)</label>
            <input id="custom-duration" type="number" min="1" max="1440" step="1" value="90" inputmode="numeric">
            <p class="muted">Enter a duration from 1 minute up to 24 hours.</p>
          </div>
          <p class="muted" id="period">Choose a valid start time and duration.</p>
          <button id="download">Download one-hour MP4</button><button id="preview" type="button">Preview 15 sec</button>
          <div class="status info" id="status" role="status" aria-live="polite" hidden><ha-icon></ha-icon><span></span></div>
          <div class="version-list"><span class="version" id="frigate-version" aria-label="Frigate version">Frigate version unavailable</span><span class="version" id="integration-version" aria-label="Integration version"></span></div>
        </div>
      </div>
      <dialog id="help-center" class="help-dialog" aria-labelledby="help-title">
        <div class="dialog-head">
          <h2 id="help-title">Frigate Recording Downloader Help</h2>
          <button class="dialog-close" id="close-help" type="button" aria-label="Close help center" title="Close">×</button>
        </div>
        <p>Find instructions and answers without leaving Home Assistant settings.</p>
        <div class="help-links" aria-label="Help topics">
          <a class="help-button" href="https://tulkaslord.github.io/frigate-recording-downloader/" target="_blank" rel="noopener noreferrer">Documentation home <span aria-hidden="true">↗</span></a>
          <a class="help-button" href="https://github.com/TulkasLord/frigate-recording-downloader/blob/main/docs/en/user-guide.md" target="_blank" rel="noopener noreferrer">Getting started and downloads <span aria-hidden="true">↗</span></a>
          <a class="help-button" href="https://github.com/TulkasLord/frigate-recording-downloader/blob/main/docs/en/configuration.md" target="_blank" rel="noopener noreferrer">Configuration and Frigate connections <span aria-hidden="true">↗</span></a>
          <a class="help-button" href="https://github.com/TulkasLord/frigate-recording-downloader/blob/main/docs/en/security.md" target="_blank" rel="noopener noreferrer">Authentication, security and privacy <span aria-hidden="true">↗</span></a>
          <a class="help-button" href="https://github.com/TulkasLord/frigate-recording-downloader/blob/main/docs/en/troubleshooting.md" target="_blank" rel="noopener noreferrer">Troubleshooting and common errors <span aria-hidden="true">↗</span></a>
          <a class="help-button" href="https://github.com/TulkasLord/frigate-recording-downloader/issues" target="_blank" rel="noopener noreferrer">Report a problem or request a feature <span aria-hidden="true">↗</span></a>
        </div>
      </dialog>
      <dialog id="credentials">
        <form id="credential-form">
          <div class="dialog-head">
            <h2>Frigate authentication</h2>
            <button class="dialog-close" id="close-credentials" type="button" aria-label="Close authentication dialog" title="Close">×</button>
          </div>
          <p id="credential-intro">Enter your Frigate credentials. Your password is used for authentication only and is never saved.</p>
          <div class="help-links" aria-label="Authentication help">
            <a class="help-button" href="https://github.com/TulkasLord/frigate-recording-downloader/blob/main/docs/en/user-guide.md#authenticate-and-download" target="_blank" rel="noopener noreferrer">Download help</a>
            <a class="help-button" href="https://github.com/TulkasLord/frigate-recording-downloader/blob/main/docs/en/security.md#credentials-and-authentication-token" target="_blank" rel="noopener noreferrer">Credential security</a>
          </div>
          <label for="username">Username</label>
          <input id="username" autocomplete="username" value="admin" required>
          <label for="password">Password</label>
          <input id="password" type="password" autocomplete="current-password" required>
          <label class="remember-option"><input id="remember-device" type="checkbox"> Remember this device</label>
          <p class="muted session-note" id="session-note">Keeps the Frigate session token in an HttpOnly cookie in this browser, for Frigate's configured session lifetime. Your password is never stored.</p>
          <div class="status info" id="auth-status" role="alert" aria-live="polite" hidden><ha-icon></ha-icon><span></span></div>
          <div class="actions">
            <button class="secondary" id="forget-device" type="button" hidden>Forget this device</button>
            <button class="secondary" id="cancel-credentials" type="button" formnovalidate>Cancel</button>
            <button id="confirm" type="submit" value="download">Authenticate &amp; download</button>
          </div>
        </form>
      </dialog>
      <dialog id="preview-dialog" aria-labelledby="preview-title">
        <div class="dialog-head">
          <h2 id="preview-title">15-second recording preview</h2>
          <button class="dialog-close" id="close-preview" type="button" aria-label="Close preview" title="Close">×</button>
        </div>
        <p id="preview-status" role="status" aria-live="polite">Preparing preview…</p>
        <video id="preview-video" controls playsinline preload="metadata"></video>
      </dialog>
      <button id="reopen-export" type="button" hidden>MP4 export in progress · Show status</button>
      <dialog id="export-progress" aria-labelledby="export-progress-title">
        <div class="dialog-head">
          <h2 id="export-progress-title">Preparing your MP4</h2>
          <button class="dialog-close" id="hide-export" type="button" aria-label="Hide progress panel" title="Hide">×</button>
        </div>
        <p id="export-progress-message" role="status" aria-live="polite">Connecting to Frigate…</p>
        <p class="export-elapsed" id="export-elapsed" aria-live="off">Elapsed time: 00:00</p>
        <div class="export-progress-track" role="progressbar" aria-label="Frigate export progress" aria-valuemin="0" aria-valuemax="100" aria-valuetext="Preparing">
          <div class="export-progress-fill indeterminate" id="export-progress-fill"></div>
        </div>
        <p class="export-progress-notice">Large recordings can take several minutes, and progress may pause while Frigate copies video. You can keep using Home Assistant. Hide this panel or press Escape to dismiss it; the download will continue in the background. Reopen it using the “MP4 export in progress” button. Cancel stops waiting for the download, but may not stop Frigate's export job.</p>
        <div class="export-progress-actions">
          <button id="cancel-export" type="button">Cancel</button>
        </div>
      </dialog>`;

    const version = new URL(import.meta.url).searchParams.get("v");
    this.querySelector("#integration-version").textContent = version ? `v${version}` : "";

    this.querySelector("#open-help").addEventListener("click", () => this.querySelector("#help-center").showModal());
    this.querySelector("#close-help").addEventListener("click", () => this.querySelector("#help-center").close());
    const settingsButton = this.querySelector("#open-settings");
    if (this._hass?.user?.is_admin) {
      settingsButton.hidden = false;
      settingsButton.disabled = true;
      settingsButton.addEventListener("click", () => {
        if (!this._integrationSettingsUrl) {
          this._setStatus(
            "Integration settings are not ready yet. Please try again in a moment.",
            "warning"
          );
          return;
        }

        // Navigate in the current tab so the browser history retains
        // this panel as the return destination.
        window.location.assign(this._integrationSettingsUrl);
      });
      this._prepareIntegrationSettings(settingsButton);
    }
    const start = this.querySelector("#start");
    const duration = this.querySelector("#duration");
    const customDuration = this.querySelector("#custom-duration");
    const defaultStart = new Date();
    defaultStart.setMinutes(0, 0, 0);
    defaultStart.setHours(defaultStart.getHours() - 1);
    this.querySelector("#start-time").value = `${String(defaultStart.getHours()).padStart(2, "0")}:${String(defaultStart.getMinutes()).padStart(2, "0")}`;
    this._calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    this._selectedDate = null;
    this._availableDates = new Set();
    this._recordingIntervals = [];
    this._calendarRequest = 0;
    this.querySelector("#month-prev").addEventListener("click", () => {
      this._calendarMonth = new Date(this._calendarMonth.getFullYear(), this._calendarMonth.getMonth() - 1, 1);
      this._loadRecordingDates(false);
    });
    this.querySelector("#month-next").addEventListener("click", () => {
      const now = new Date();
      const next = new Date(this._calendarMonth.getFullYear(), this._calendarMonth.getMonth() + 1, 1);
      if (next <= new Date(now.getFullYear(), now.getMonth(), 1)) {
        this._calendarMonth = next;
        this._loadRecordingDates(false);
      }
    });
    this.querySelector("#calendar-today").addEventListener("click", () => this._jumpToToday());
    this.querySelector("#calendar-latest").addEventListener("click", () => this._jumpToLatestRecording());
    const monthSelect = this.querySelector("#calendar-month-select");
    const yearSelect = this.querySelector("#calendar-year-select");
    const currentYear = new Date().getFullYear();
    for (let year = currentYear; year >= 1970; year--) {
      const option = document.createElement("option");
      option.value = String(year);
      option.textContent = String(year);
      yearSelect.append(option);
    }
    const changeCalendarMonth = () => {
      this._calendarMonth = new Date(Number(yearSelect.value), Number(monthSelect.value), 1);
      this._selectedDate = null;
      this._loadRecordingDates(true);
    };
    monthSelect.addEventListener("change", changeCalendarMonth);
    yearSelect.addEventListener("change", changeCalendarMonth);
    // Time inputs can emit input while the picker is being adjusted and change only
    // after it is committed. Update availability on both events so future times
    // disable the download action immediately.
    this.querySelector("#start-time").addEventListener("input", () => this._syncStartFromCalendar());
    this.querySelector("#start-time").addEventListener("change", () => this._syncStartFromCalendar());
    duration.addEventListener("change", () => {
      this.querySelector("#custom-duration-wrap").hidden = duration.value !== "custom";
      this._updatePeriod();
    });
    customDuration.addEventListener("input", () => this._updatePeriod());
    this.querySelector("#download").addEventListener("click", () => this._askCredentials("download"));
    this.querySelector("#preview").addEventListener("click", () => this._askCredentials("preview"));
    this.querySelector("#close-preview").addEventListener("click", () => this._closePreview());
    this.querySelector("#preview-dialog").addEventListener("close", () => this._stopPreview());
    this.querySelector("#camera").addEventListener("change", () => {
      this._selectedDate = null;
      this._loadRecordingDates(true);
    });
    this.querySelector("#credential-form").addEventListener("submit", (event) => {
      event.preventDefault();
      if (this._credentialAction === "preview") this._createPreview();
      else this._createTicket();
    });
    const closeDialog = () => {
      this.querySelector("#password").value = "";
      this.querySelector("#credentials").close();
    };
    this.querySelector("#cancel-credentials").addEventListener("click", closeDialog);
    this.querySelector("#close-credentials").addEventListener("click", closeDialog);
    this.querySelector("#remember-device").addEventListener("change", () => this._updateCredentialFields());
    this.querySelector("#forget-device").addEventListener("click", () => this._forgetDevice());
    this.querySelector("#cancel-export").addEventListener("click", () => this._cancelExport());
    this.querySelector("#hide-export").addEventListener("click", () => this._hideExportProgress());
    this.querySelector("#reopen-export").addEventListener("click", () => this._showExportProgress());
    this.querySelector("#export-progress").addEventListener("close", () => {
      this.querySelector("#reopen-export").hidden = !this._exportActive;
    });
    window.addEventListener("pagehide", () => {
      if (this._exportActive) this._notifyExportCancel();
    });
    this._renderCalendar();
    this._updatePeriod();
    await this._loadCameras();
    await this._loadFrigateVersion();
    await this._loadFrigateSession();
  }

  async _loadFrigateVersion() {
    const label = this.querySelector("#frigate-version");
    try {
      const response = await fetch("/api/frigate_recording_downloader/frigate-version", {
        headers: this._headers()
      });
      const data = await this._readResponse(response);
      if (!response.ok) throw new Error(data.error || "Frigate version lookup failed.");
      label.textContent = `Frigate v${data.version}`;
    } catch (error) {
      label.textContent = "Frigate version unavailable";
      label.title = error.message;
    }
  }

  async _loadFrigateSession() {
    try {
      const response = await fetch("/api/frigate_recording_downloader/session", {
        headers: this._headers(),
        cache: "no-store"
      });
      const data = await this._readResponse(response);
      this._frigateSession = response.ok && data.authenticated === true;
    } catch (error) {
      this._frigateSession = false;
      console.warn("Could not check the remembered Frigate session:", error);
    }
  }

  _updateCredentialFields() {
    const hasSession = this._frigateSession === true;
    const usernameLabel = this.querySelector('label[for="username"]');
    const passwordLabel = this.querySelector('label[for="password"]');
    this.querySelector("#username").hidden = hasSession;
    this.querySelector("#password").hidden = hasSession;
    this.querySelector("#username").required = !hasSession;
    this.querySelector("#password").required = !hasSession;
    usernameLabel.hidden = hasSession;
    passwordLabel.hidden = hasSession;
    this.querySelector("#credential-intro").textContent = hasSession
      ? "A valid Frigate session is available in this browser. Continue without entering your password."
      : "Enter your Frigate credentials. Your password is used for authentication only and is never saved.";
    this.querySelector("#session-note").hidden = hasSession;
    this.querySelector("#forget-device").hidden = !hasSession;
  }

  async _forgetDevice() {
    const button = this.querySelector("#forget-device");
    button.disabled = true;
    try {
      const response = await fetch("/api/frigate_recording_downloader/session/logout", {
        method: "POST",
        headers: this._headers(),
        cache: "no-store"
      });
      const data = await this._readResponse(response);
      if (!response.ok) throw new Error(data.error || "Could not forget this device.");
      this._frigateSession = false;
      this.querySelector("#remember-device").checked = false;
      this.querySelector("#password").value = "";
      this._updateCredentialFields();
      this._setAuthStatus("This browser's remembered Frigate session has been cleared.", "success");
    } catch (error) {
      this._setAuthStatus(error.message, "error");
    } finally {
      button.disabled = false;
    }
  }

  async _prepareIntegrationSettings(button) {
    try {
      const entries = await this._hass.callApi(
        "GET",
        "config/config_entries/entry?domain=frigate_recording_downloader"
      );
      const entry = entries.find(
        (configEntry) => configEntry.domain === "frigate_recording_downloader"
      );
      if (!entry) {
        throw new Error("The Frigate Recording Downloader config entry was not found.");
      }

      const route =
        `/config/integrations/integration/frigate_recording_downloader#config_entry=${encodeURIComponent(entry.entry_id)}`;
      this._integrationSettingsUrl = new URL(route, window.location.origin).href;
    } catch (error) {
      console.error("Could not prepare Frigate Recording Downloader settings:", error);
      this._setStatus(
        error.message || "Could not load integration settings. Check the Home Assistant logs.",
        "error"
      );
    } finally {
      button.disabled = false;
    }
  }

  async _readResponse(response) {
    const body = await response.text();
    if (!body) return {};
    try {
      return JSON.parse(body);
    } catch {
      const clean = body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      return { error: clean || `Request failed (HTTP ${response.status}).` };
    }
  }

  _setMessage(selector, message, type = "info") {
    const status = this.querySelector(selector);
    const icons = {
      info: "mdi:information-outline",
      success: "mdi:check-circle-outline",
      warning: "mdi:alert-outline",
      error: "mdi:alert-circle-outline"
    };
    status.className = `status ${type}`;
    status.querySelector("ha-icon").setAttribute("icon", icons[type] || icons.info);
    status.querySelector("span").textContent = message;
    status.hidden = !message;
  }

  _setStatus(message, type = "info") {
    this._setMessage("#status", message, type);
  }

  _setAuthStatus(message, type = "info") {
    this._setMessage("#auth-status", message, type);
  }

  _dateKey(date) {
    const pad = value => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  _syncStartFromCalendar() {
    const start = this.querySelector("#start");
    if (!this._selectedDate) {
      start.value = "";
    } else {
      const time = this.querySelector("#start-time").value || "00:00";
      start.value = `${this._dateKey(this._selectedDate)}T${time}`;
    }
    this._updatePeriod();
  }

  _renderCalendar() {
    const grid = this.querySelector("#calendar-grid");
    const label = this.querySelector("#month-label");
    const prev = this.querySelector("#month-prev");
    const next = this.querySelector("#month-next");
    const note = this.querySelector("#calendar-note");
    if (!grid) return;
    const month = this._calendarMonth;
    label.textContent = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const now = new Date();
    this.querySelector("#calendar-month-select").value = String(month.getMonth());
    this.querySelector("#calendar-year-select").value = String(month.getFullYear());
    next.disabled = new Date(month.getFullYear(), month.getMonth() + 1, 1) >
      new Date(now.getFullYear(), now.getMonth(), 1);
    grid.replaceChildren();
    for (const day of ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]) {
      const heading = document.createElement("span");
      heading.className = "weekday";
      heading.textContent = day;
      grid.append(heading);
    }
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    for (let i = 0; i < first.getDay(); i++) {
      const spacer = document.createElement("span");
      grid.append(spacer);
    }
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    for (let day = 1; day <= count; day++) {
      const date = new Date(month.getFullYear(), month.getMonth(), day);
      const key = this._dateKey(date);
      const available = this._availableDates.has(key);
      const button = document.createElement("button");
      button.type = "button";
      button.className = `day${available ? " available" : ""}${this._selectedDate && this._dateKey(this._selectedDate) === key ? " selected" : ""}`;
      button.textContent = String(day);
      button.disabled = !available;
      button.setAttribute("aria-label", date.toLocaleDateString());
      if (available) button.addEventListener("click", () => {
        this._selectedDate = date;
        this._syncStartFromCalendar();
        this._renderCalendar();
        note.textContent = "Selected date has Frigate recordings.";      });
      grid.append(button);
    }
    // Keep six fixed calendar weeks so controls below never jump.
    while (grid.children.length < 49) {
      grid.append(document.createElement("span"));
    }
    prev.disabled = false;
    if (!this._availableDates.size && note.textContent === "Loading recording dates…") {
      note.textContent = "No recordings found in this month. Use the arrows to check another month.";
    }
  }

  _jumpToToday() {
    const today = new Date();
    this._calendarMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    this._loadRecordingDates(true);
  }

  async _jumpToLatestRecording() {
    const camera = this.querySelector("#camera").value;
    const button = this.querySelector("#calendar-latest");
    if (!camera) return;
    button.disabled = true;
    const requestCamera = camera;
    try {
      const query = new URLSearchParams({
        camera,
        latest: "1",
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
      });
      const response = await fetch(`/api/frigate_recording_downloader/recordings?${query}`, {
        headers: this._headers()
      });
      const data = await this._readResponse(response);
      if (!response.ok) throw new Error(data.error || `Latest recording lookup failed (HTTP ${response.status}).`);
      if (this.querySelector("#camera").value !== requestCamera) return;
      if (!data.latest_date) {
        this._setStatus("No recordings were found for this camera.", "warning");
        return;
      }
      const latest = new Date(`${data.latest_date}T00:00:00`);
      if (Number.isNaN(latest.getTime())) throw new Error("Frigate returned an invalid latest recording date.");
      this._calendarMonth = new Date(latest.getFullYear(), latest.getMonth(), 1);
      this._selectedDate = latest;
      await this._loadRecordingDates(false);
      this._setStatus(`Showing the latest recording date: ${latest.toLocaleDateString()}. Select a time with available footage to download.`, "info");
    } catch (error) {
      this._setStatus(error.message, "error");
    } finally {
      button.disabled = false;
    }
  }

  async _loadRecordingDates(resetSelection = false, preferredDate = null) {
    const camera = this.querySelector("#camera").value;
    const note = this.querySelector("#calendar-note");
    if (!camera) {
      this._availableDates = new Set();
      this._recordingIntervals = [];
      this._updatePeriod();
      this._renderCalendar();
      return;
    }
    const requestId = ++this._calendarRequest;
    const month = this._calendarMonth;
    const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
    const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    const start = Math.floor(monthStart.getTime() / 1000);
    const end = Math.floor(monthEnd.getTime() / 1000);
    note.textContent = "Checking Frigate recording dates…";
    this._availableDates = new Set();
    this._recordingIntervals = [];
    this._updatePeriod();
    this._renderCalendar();
    try {
      const query = new URLSearchParams({ camera, start: String(start), end: String(end) });
      const response = await fetch(`/api/frigate_recording_downloader/recordings?${query}`, {
        headers: this._headers()
      });
      const data = await this._readResponse(response);
      if (!response.ok) throw new Error(data.error || `Recording date lookup failed (HTTP ${response.status}).`);
      if (requestId !== this._calendarRequest) return;
      const intervals = Array.isArray(data.intervals) ? data.intervals : [];
      this._recordingIntervals = intervals;
      const days = new Set();
      const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day++) {
        const dayStart = new Date(month.getFullYear(), month.getMonth(), day).getTime() / 1000;
        const dayEnd = new Date(month.getFullYear(), month.getMonth(), day + 1).getTime() / 1000;
        if (intervals.some(interval => Array.isArray(interval) && interval.length >= 2 &&
          Number(interval[0]) < dayEnd && Number(interval[1]) > dayStart)) {
          days.add(this._dateKey(new Date(month.getFullYear(), month.getMonth(), day)));
        }
      }
      this._availableDates = days;
      if (preferredDate) {
        this._selectedDate = days.has(preferredDate)
          ? new Date(preferredDate + "T00:00:00")
          : null;
      } else if (resetSelection || !this._selectedDate ||
          this._selectedDate.getFullYear() !== month.getFullYear() ||
          this._selectedDate.getMonth() !== month.getMonth() ||
          !days.has(this._dateKey(this._selectedDate))) {
        const latest = [...days].sort().at(-1);
        this._selectedDate = latest ? new Date(latest + "T00:00:00") : null;
      }
      this._syncStartFromCalendar();
      if (preferredDate && !days.has(preferredDate)) {
        const requestedDate = new Date(preferredDate + "T00:00:00");
        note.textContent = `No recordings found on ${requestedDate.toLocaleDateString()}. Choose a highlighted date in this month.`;
        this._setStatus(`No recordings were found on ${requestedDate.toLocaleDateString()} for this camera.`, "warning");
      } else {
        note.textContent = days.size
          ? `${days.size} date${days.size === 1 ? "" : "s"} with recordings are highlighted. Dates without footage are disabled.`
          : "No recordings found in this month. Use the arrows to check another month.";
        this._setStatus(days.size
          ? `Found recordings on ${days.size} dates in this month.`
          : "No recordings were found for this camera in this month. Choose another month.", days.size ? "success" : "warning");
      }
      this._renderCalendar();
    } catch (error) {
      if (requestId !== this._calendarRequest) return;
      note.textContent = "Could not load recording dates.";
      this._setStatus(error.message, "error");
      this._renderCalendar();
    }
  }

  _headers() {
    return {
      Authorization: `Bearer ${this._hass.auth.data.access_token}`,
      "Content-Type": "application/json"
    };
  }

  _toLocalInput(date) {
    const pad = value => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  _durationMinutes() {
    const selected = this.querySelector("#duration").value;
    const value = selected === "custom"
      ? Number(this.querySelector("#custom-duration").value)
      : Number(selected);
    if (!Number.isInteger(value) || value < 1 || value > 1440) return null;
    return value;
  }

  _formatDuration(seconds) {
    const minutes = Math.max(0, Math.round(seconds / 60));
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    if (hours && remainder) return `${hours}h ${remainder}m`;
    if (hours) return `${hours} hour${hours === 1 ? "" : "s"}`;
    return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  }

  _updatePeriod() {
    const value = this.querySelector("#start").value;
    const period = this.querySelector("#period");
    const minutes = this._durationMinutes();
    const downloadButton = this.querySelector("#download");
    if (!value || !minutes) {
      period.textContent = "Choose a date with recordings, a start time, and a duration from 1 minute to 24 hours.";
      downloadButton.disabled = true;
      this.querySelector("#preview").disabled = true;
      return;
    }
    const startDate = new Date(value);
    if (Number.isNaN(startDate.getTime())) {
      period.textContent = "Choose a valid start time.";
      downloadButton.disabled = true;
      return;
    }
    const endDate = new Date(startDate.getTime() + minutes * 60000);
    period.textContent = `Recording period: ${startDate.toLocaleString()} – ${endDate.toLocaleString()} (${this._formatDuration(minutes * 60)})`;
    downloadButton.textContent = minutes === 60
      ? "Download one-hour MP4"
      : `Download ${this._formatDuration(minutes * 60)} MP4`;

    const now = Date.now();
    const periodStart = startDate.getTime() / 1000;
    const periodEnd = Math.min(endDate.getTime() / 1000, now / 1000);
    const hasFootage = periodStart < now && this._recordingIntervals.some(interval =>
      Array.isArray(interval) && interval.length >= 2 &&
      Number(interval[0]) < periodEnd && Number(interval[1]) > periodStart
    );
    downloadButton.disabled = !hasFootage;
    this.querySelector("#preview").disabled = !hasFootage;
    if (!hasFootage) {
      if (periodStart >= now) {
        period.append(" — This start time is in the future.");
      } else {
        const warning = document.createElement("span");
        warning.className = "period-warning";
        warning.textContent = "No recordings are available";
        period.append(" — ", warning, " during this period.");
      }
      this._periodUnavailable = true;
      this._setStatus("No recordings are available for the selected time period. Choose a time that overlaps recorded footage.", "info");
    } else if (this._periodUnavailable) {
      // Clear only the availability message set by this validator. Do not erase
      // unrelated camera/calendar feedback or download/authentication results.
      this._periodUnavailable = false;
      this._setStatus("", "info");
    }
  }

  async _loadCameras() {
    const select = this.querySelector("#camera");
    try {
      const response = await fetch("/api/frigate_recording_downloader/cameras", {
        headers: this._headers()
      });
      const data = await this._readResponse(response);
      if (!response.ok) throw new Error(data.error || `Camera discovery failed (HTTP ${response.status}).`);
      select.replaceChildren();
      for (const camera of data.cameras) {
        const option = document.createElement("option");
        option.value = camera;
        option.textContent = camera;
        select.append(option);
      }
      if (!data.cameras.length) throw new Error("Frigate did not report any cameras.");
      this._setStatus(`${data.cameras.length} cameras discovered.`, "success");
      if (data.cameras.length) await this._loadRecordingDates(true);
    } catch (error) {
      select.replaceChildren(new Option("Camera discovery failed", ""));
      this._setStatus(`Camera discovery error: ${error.message}`, "error");
    }
  }

  _askCredentials(action = "download") {
    this._credentialAction = action;
    this.querySelector("#confirm").textContent = this._frigateSession
      ? "Continue with remembered session"
      : (action === "preview" ? "Authenticate & preview" : "Authenticate & download");
    if (!this.querySelector("#camera").value || !this.querySelector("#start").value || !this._durationMinutes()) {
      this._setStatus("Select a camera, a date with recordings, a start time, and a valid duration first.", "warning");
      return;
    }
    const selectedStart = new Date(this.querySelector("#start").value);
    if (Number.isNaN(selectedStart.getTime()) || selectedStart.getTime() >= Date.now()) {
      this._setStatus(
        "No recordings are available for a future start time. Choose a time that has already passed.",
        "warning"
      );
      return;
    }
    this.querySelector("#password").value = "";
    this.querySelector("#remember-device").checked = this._frigateSession === true;
    this._updateCredentialFields();
    this._setAuthStatus("", "info");
    this.querySelector("#credentials").showModal();
  }

  _formatElapsedTime(totalSeconds) {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainder = seconds % 60;
    const pad = value => String(value).padStart(2, "0");
    return hours
      ? `${pad(hours)}:${pad(minutes)}:${pad(remainder)}`
      : `${pad(minutes)}:${pad(remainder)}`;
  }

  _startExportTimer() {
    this._stopExportTimer();
    this._exportStartedAt = Date.now();
    const update = () => {
      const elapsed = (Date.now() - this._exportStartedAt) / 1000;
      this.querySelector("#export-elapsed").textContent =
        `Elapsed time: ${this._formatElapsedTime(elapsed)}`;
    };
    update();
    this._exportTimer = setInterval(update, 1000);
  }

  _stopExportTimer() {
    if (this._exportTimer) {
      clearInterval(this._exportTimer);
      this._exportTimer = null;
    }
  }

  _setExportProgress(message, percent = null) {
    const dialog = this.querySelector("#export-progress");
    const fill = this.querySelector("#export-progress-fill");
    const track = dialog.querySelector('[role="progressbar"]');
    dialog.querySelector("#export-progress-message").textContent = message;
    const known = Number.isFinite(percent) && percent >= 0 && percent <= 100;
    fill.classList.toggle("indeterminate", !known);
    fill.style.width = known ? `${Math.round(percent)}%` : "35%";
    if (known) {
      track.setAttribute("aria-valuenow", String(Math.round(percent)));
      track.setAttribute("aria-valuetext", `${Math.round(percent)}% complete`);
    } else {
      track.removeAttribute("aria-valuenow");
      track.setAttribute("aria-valuetext", "Preparing");
    }
  }

  _showExportProgress() {
    const dialog = this.querySelector("#export-progress");
    if (!dialog.open && this._exportActive) dialog.show();
    this.querySelector("#reopen-export").hidden = true;
  }

  _hideExportProgress() {
    const dialog = this.querySelector("#export-progress");
    if (dialog.open) dialog.close();
    this.querySelector("#reopen-export").hidden = !this._exportActive;
  }

  _notifyExportCancel() {
    if (!this._exportCancelPath) return;
    const cancelPath = this._exportCancelPath;
    this._exportCancelPath = null;
    fetch(cancelPath, {
      method: "POST",
      headers: this._headers(),
      credentials: "same-origin",
      keepalive: true
    }).catch(() => {});
  }

  _cancelExport() {
    if (!this._exportAbortController) return;
    this._notifyExportCancel();
    this._exportActive = false;
    this._stopExportTimer();
    this.querySelector("#reopen-export").hidden = true;
    this._exportCancelled = true;
    this._exportAbortController.abort();
    this.querySelector("#export-progress").close();
    this._setStatus(
      "Cleanup requested. Frigate may need to finish preparing the export before it can be deleted.",
      "warning"
    );
  }

  async _waitForExport(statusPath) {
    if (!statusPath) throw new Error("Frigate did not return an export status URL.");

    const deadline = Date.now() + 6 * 60 * 60 * 1000;
    let temporaryFailures = 0;

    while (Date.now() < deadline) {
      try {
        const response = await fetch(statusPath, { headers: this._headers(), signal: this._exportAbortController.signal });
        const data = await this._readResponse(response);
        if (this._exportCancelled) throw new DOMException("Export wait cancelled.", "AbortError");
        if (!response.ok) {
          if (response.status >= 500 && temporaryFailures < 5) {
            temporaryFailures += 1;
            this._setExportProgress("Frigate is temporarily unavailable. Retrying…");
            await new Promise(resolve => setTimeout(resolve, 3000));
            continue;
          }
          throw new Error(data.error || `Export status check failed (HTTP ${response.status}).`);
        }
        temporaryFailures = 0;

        if (this._exportCancelled) throw new DOMException("Export wait cancelled.", "AbortError");
        if (data.status === "ready") return;
        if (data.status === "failed") {
          throw new Error(data.error || "Frigate could not complete the MP4 export.");
        }

        const step = String(data.current_step || "preparing").replaceAll("_", " ");
        const percent = Number(data.progress_percent);
        const progress = Number.isFinite(percent) && percent > 0
          ? ` · ${Math.round(percent)}%`
          : "";
        this._setExportProgress(`Preparing MP4 in Frigate: ${step}${progress}. Large recordings may take several minutes…`, Number.isFinite(percent) && percent >= 0 && percent <= 100 ? percent : null);
      } catch (error) {
        if (error.name === "AbortError" && this._exportCancelled) return;
        if (error instanceof TypeError) {
          if (temporaryFailures < 5) {
            temporaryFailures += 1;
            this._setExportProgress("Connection to Frigate was interrupted. Retrying…");
          } else {
            throw new Error(
              "Could not maintain a connection to Home Assistant or Frigate after several attempts. Check your network connection and try again."
            );
          }
        } else {
          throw error;
        }
      }

      if (this._exportCancelled) return;
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    throw new Error("Frigate is still preparing this export after six hours. Check Frigate's Exports page and logs.");
  }

  async _createPreview() {
    const button = this.querySelector("#confirm");
    const passwordInput = this.querySelector("#password");
    const username = this.querySelector("#username").value;
    const password = passwordInput.value;
    const startDate = new Date(this.querySelector("#start").value);
    const rememberDevice = this.querySelector("#remember-device").checked;
    if ((!this._frigateSession && (!username || !password)) || Number.isNaN(startDate.getTime())) {
      this._setAuthStatus("Enter valid Frigate credentials and a recording start time.", "warning");
      return;
    }
    button.disabled = true;
    button.textContent = "Preparing preview…";
    this._setAuthStatus("Retrieving 15 seconds of recorded footage…", "info");
    try {
      const response = await fetch("/api/frigate_recording_downloader/preview", {
        method: "POST",
        headers: this._headers(),
        body: JSON.stringify({
          camera: this.querySelector("#camera").value,
          start: Math.floor(startDate.getTime() / 1000),
          username: this._frigateSession ? null : username,
          password: this._frigateSession ? null : password,
          remember_device: rememberDevice
        })
      });
      if (!response.ok) {
        const data = await this._readResponse(response);
        throw new Error(data.error || `Preview failed (HTTP ${response.status}).`);
      }
      this._frigateSession = rememberDevice;
      this._updateCredentialFields();
      const blob = await response.blob();
      if (!blob.size || blob.size > 25 * 1024 * 1024) throw new Error("Frigate returned an empty or oversized preview.");
      this._stopPreview();
      this._previewObjectUrl = URL.createObjectURL(blob);
      const video = this.querySelector("#preview-video");
      video.src = this._previewObjectUrl;
      this.querySelector("#preview-status").textContent = "Preview ready.";
      this.querySelector("#credentials").close();
      this.querySelector("#preview-dialog").showModal();
      await video.play().catch(() => {});
    } catch (error) {
      if (error.message && /401|authentication|session/i.test(error.message)) {
        this._frigateSession = false;
        this._updateCredentialFields();
      }
      this._setAuthStatus(error.message, "error");
    } finally {
      passwordInput.value = "";
      button.disabled = false;
      button.textContent = this._frigateSession
        ? "Continue with remembered session"
        : (this._credentialAction === "preview" ? "Authenticate & preview" : "Authenticate & download");
    }
  }

  _stopPreview() {
    const video = this.querySelector("#preview-video");
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    if (this._previewObjectUrl) {
      URL.revokeObjectURL(this._previewObjectUrl);
      this._previewObjectUrl = null;
    }
  }

  _closePreview() {
    const dialog = this.querySelector("#preview-dialog");
    if (dialog.open) dialog.close();
    this._stopPreview();
  }

  async _createTicket() {
    const dialog = this.querySelector("#credentials");
    const button = this.querySelector("#confirm");
    const passwordInput = this.querySelector("#password");
    const password = passwordInput.value;
    const username = this.querySelector("#username").value;
    const startDate = new Date(this.querySelector("#start").value);
    const durationMinutes = this._durationMinutes();
    const rememberDevice = this.querySelector("#remember-device").checked;
    if ((!this._frigateSession && (!username || !password)) || Number.isNaN(startDate.getTime()) || !durationMinutes) {
      this._setStatus("Enter valid credentials, a start time, and a duration from 1 minute to 24 hours.", "warning");
      this._setAuthStatus("Enter a username, password, valid date/time, and duration.", "warning");
      return;
    }
    const start = Math.floor(startDate.getTime() / 1000);
    const duration = durationMinutes * 60;
    button.disabled = true;
    button.textContent = "Authenticating…";
    this._setStatus("Authenticating with Frigate and checking available recordings…", "info");
    this._setAuthStatus("Authenticating with Frigate…", "info");
    try {
      const response = await fetch("/api/frigate_recording_downloader/ticket", {
        method: "POST",
        headers: this._headers(),
        body: JSON.stringify({
          camera: this.querySelector("#camera").value,
          start,
          duration,
          username: this._frigateSession ? null : username,
          password: this._frigateSession ? null : password,
          remember_device: rememberDevice
        })
      });
      passwordInput.value = "";
      const data = await this._readResponse(response);
      if (!response.ok) {
        if (response.status === 401) {
          this._frigateSession = false;
          this._updateCredentialFields();
        }
        throw new Error(data.error || `Frigate could not prepare the download (HTTP ${response.status}).`);
      }
      this._frigateSession = rememberDevice;
      this._updateCredentialFields();
      this._setAuthStatus("", "info");
      dialog.close();

      const requestedSeconds = Number(data.requested_seconds);
      const availableSeconds = Number(data.available_seconds);
      // Frigate's coverage calculation can differ slightly because of segment boundaries.
      // Ignore differences of one minute or less to avoid false partial-recording warnings.
      const partialFootage = Number.isFinite(requestedSeconds) &&
        Number.isFinite(availableSeconds) &&
        requestedSeconds - availableSeconds > 60;
      const requestedDuration = this._formatDuration(data.requested_seconds);
      const availableDuration = this._formatDuration(data.available_seconds);
      if (partialFootage) {
        this._setStatus(
          `RECORDING MAY BE INCOMPLETE: You requested ${requestedDuration}. Frigate found about ${availableDuration} of recorded footage in that time range. The MP4 may be shorter than ${requestedDuration} and may contain gaps.`,
          "warning"
        );
      } else {
        this._setStatus(
          `Frigate reports recording coverage for the full requested ${requestedDuration}. The exported MP4 duration will be confirmed by the resulting file.`,
          "info"
        );
      }

      // Frigate prepares longer recordings as background exports. Show a
      // modeless, cancellable panel so Home Assistant remains usable.
      this._exportCancelled = false;
      this._exportCancelPath = data.cancel_path;
      this._exportActive = true;
      this._startExportTimer();
      this._exportAbortController = new AbortController();
      const progressDialog = this.querySelector("#export-progress");
      this._setExportProgress("Connecting to Frigate…");
      progressDialog.show();
      await this._waitForExport(data.status_path);
      if (this._exportCancelled) return;
      this._exportActive = false;
      this._exportCancelPath = null;
      this._stopExportTimer();
      this.querySelector("#reopen-export").hidden = true;
      progressDialog.close();
      if (partialFootage) {
        this._setStatus(
          `Frigate finished preparing the MP4. Your browser download has been requested. Frigate found about ${availableDuration} for the requested ${requestedDuration}, so the file may be shorter or contain gaps. Check your browser's Downloads to confirm the transfer completed.`,
          "warning"
        );
      } else {
        this._setStatus(
          `Frigate finished preparing the MP4. Your browser download has been requested for the requested ${requestedDuration}. Check your browser's Downloads to confirm the transfer completed; Home Assistant cannot detect when the browser finishes saving the file.`,
          "success"
        );
      }
      window.location.assign(data.download_path);
    } catch (error) {
      passwordInput.value = "";
      if (!(this._exportCancelled && error.name === "AbortError")) {
        const message = error instanceof TypeError
          ? "Could not connect to Home Assistant or Frigate. Check your network connection and try again."
          : error.message;
        if (this._exportActive) this._notifyExportCancel();
        this._exportActive = false;
        this._stopExportTimer();
        this.querySelector("#reopen-export").hidden = true;
        this.querySelector("#export-progress").close();
        this._setStatus(message, "error");
        this._setAuthStatus(message, "error");
      }
    } finally {
      this._exportAbortController = null;
      this._exportCancelPath = null;
      button.disabled = false;
      button.textContent = this._frigateSession
        ? "Continue with remembered session"
        : "Authenticate & download";
    }
  }
}

if (!customElements.get("frigate-recording-downloader")) {
  customElements.define("frigate-recording-downloader", FrigateRecordingDownloader);
}