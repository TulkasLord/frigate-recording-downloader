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
        .card { background:var(--card-background-color); border-radius:12px; padding:24px; box-shadow:var(--ha-card-box-shadow); }
        h1 { font-size:24px; margin:0 0 8px; }
        p { color:var(--secondary-text-color); line-height:1.5; }
        label { display:block; margin:18px 0 7px; font-weight:500; }
        select,input { box-sizing:border-box; width:100%; padding:12px; border-radius:8px; border:1px solid var(--divider-color); background:var(--card-background-color); color:var(--primary-text-color); font:inherit; }
        button { margin-top:22px; padding:12px 18px; border:0; border-radius:8px; background:var(--primary-color); color:white; font:inherit; font-weight:600; cursor:pointer; }
        button:disabled { opacity:.5; cursor:default; }
        .muted { font-size:13px; }
        .status { box-sizing:border-box; display:flex; align-items:flex-start; gap:10px; min-height:5.5em; margin-top:18px; padding:13px 15px; border:1px solid transparent; border-radius:9px; white-space:pre-wrap; line-height:1.45; }
        /* Keep the feedback area in the layout while empty so status changes do not move the form. */
        .status[hidden] { display:flex; visibility:hidden; }
        #period { min-height:4.5em; }
        #download { min-height:46px; }
        .status ha-icon { flex:0 0 20px; --mdc-icon-size:20px; margin-top:1px; }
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
        .actions { display:flex; gap:10px; justify-content:flex-end; }
        .actions button.secondary { background:var(--secondary-background-color); color:var(--primary-text-color); }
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
          <button id="download">Download one-hour MP4</button>
          <div class="status info" id="status" role="status" aria-live="polite" hidden><ha-icon></ha-icon><span></span></div>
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
      <dialog id="integration-settings" aria-labelledby="settings-title">
        <form id="integration-settings-form">
          <div class="dialog-head">
            <h2 id="settings-title">Integration settings</h2>
            <button class="dialog-close" id="close-settings" type="button" aria-label="Close settings" title="Close">×</button>
          </div>
          <p id="settings-description">Update the Frigate connection and access settings.</p>
          <div id="settings-fields"></div>
          <div class="status error" id="settings-status" role="alert" aria-live="polite" hidden><ha-icon></ha-icon><span></span></div>
          <div class="actions">
            <button class="secondary" id="cancel-settings" type="button">Cancel</button>
            <button id="save-settings" type="submit">Save settings</button>
          </div>
        </form>
      </dialog>
      <dialog id="credentials">
        <form id="credential-form">
          <div class="dialog-head">
            <h2>Frigate authentication</h2>
            <button class="dialog-close" id="close-credentials" type="button" aria-label="Close authentication dialog" title="Close">×</button>
          </div>
          <p>Credentials are used for this download only and are not saved.</p>
          <div class="help-links" aria-label="Authentication help">
            <a class="help-button" href="https://github.com/TulkasLord/frigate-recording-downloader/blob/main/docs/en/user-guide.md#authenticate-and-download" target="_blank" rel="noopener noreferrer">Download help</a>
            <a class="help-button" href="https://github.com/TulkasLord/frigate-recording-downloader/blob/main/docs/en/security.md#credentials-and-authentication-token" target="_blank" rel="noopener noreferrer">Credential security</a>
          </div>
          <label for="username">Username</label>
          <input id="username" autocomplete="username" value="admin" required>
          <label for="password">Password</label>
          <input id="password" type="password" autocomplete="current-password" required>
          <div class="status info" id="auth-status" role="alert" aria-live="polite" hidden><ha-icon></ha-icon><span></span></div>
          <div class="actions">
            <button class="secondary" id="cancel-credentials" type="button" formnovalidate>Cancel</button>
            <button id="confirm" type="submit" value="download">Authenticate &amp; download</button>
          </div>
        </form>
      </dialog>`;

    this.querySelector("#open-help").addEventListener("click", () => this.querySelector("#help-center").showModal());
    this.querySelector("#close-help").addEventListener("click", () => this.querySelector("#help-center").close());
    const settingsButton = this.querySelector("#open-settings");
    if (this._hass?.user?.is_admin) {
      settingsButton.hidden = false;
      settingsButton.addEventListener("click", () => this._openIntegrationSettings(settingsButton));
    }
    this.querySelector("#close-settings").addEventListener("click", () => this._closeIntegrationSettings());
    this.querySelector("#cancel-settings").addEventListener("click", () => this._closeIntegrationSettings());
    this.querySelector("#integration-settings-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this._submitIntegrationSettings();
    });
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
    this.querySelector("#download").addEventListener("click", () => this._askCredentials());
    this.querySelector("#camera").addEventListener("change", () => {
      this._selectedDate = null;
      this._loadRecordingDates(true);
    });
    this.querySelector("#credential-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this._createTicket();
    });
    const closeDialog = () => {
      this.querySelector("#password").value = "";
      this.querySelector("#credentials").close();
    };
    this.querySelector("#cancel-credentials").addEventListener("click", closeDialog);
    this.querySelector("#close-credentials").addEventListener("click", closeDialog);
    this._renderCalendar();
    this._updatePeriod();
    await this._loadCameras();
  }

  async _openIntegrationSettings(button) {
    button.disabled = true;
    this._settingsFlowId = null;
    this._settingsFields = [];
    this._settingsDialog = this.querySelector("#integration-settings");
    this._setSettingsStatus("");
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
      const step = await this._hass.callApi(
        "POST",
        "config/config_entries/options/flow",
        { handler: entry.entry_id }
      );
      this._settingsFlowId = step.flow_id;
      this._renderIntegrationSettingsStep(step);
      this._settingsDialog.showModal();
    } catch (error) {
      console.error("Could not open Frigate Recording Downloader settings:", error);
      this._setStatus(
        error.message || "Could not open integration settings. Check the Home Assistant logs.",
        "error"
      );
      if (this._settingsFlowId) {
        this._hass.callApi("DELETE", `config/config_entries/options/flow/${this._settingsFlowId}`).catch(() => {});
        this._settingsFlowId = null;
      }
    } finally {
      button.disabled = false;
    }
  }

  _renderIntegrationSettingsStep(step) {
    if (step.type !== "form" || !Array.isArray(step.data_schema)) {
      throw new Error("Home Assistant returned an unsupported integration settings form.");
    }
    this._settingsFields = step.data_schema;
    const title = this.querySelector("#settings-title");
    const description = this.querySelector("#settings-description");
    title.textContent = step.title || "Integration settings";
    description.textContent = step.description || "Update the Frigate connection and access settings.";
    const container = this.querySelector("#settings-fields");
    container.replaceChildren();
    const currentErrors = step.errors || {};
    for (const field of step.data_schema) {
      const wrapper = document.createElement("div");
      const label = document.createElement("label");
      label.htmlFor = `setting-${field.name}`;
      label.textContent = field.name.replaceAll("_", " ").replace(/\\b\\w/g, (letter) => letter.toUpperCase());
      wrapper.append(label);
      const isBoolean = field.type === "boolean" || Boolean(field.selector?.boolean);
      let control;
      if (isBoolean) {
        control = document.createElement("input");
        control.type = "checkbox";
        control.checked = Boolean(field.default);
        control.style.width = "auto";
        control.style.margin = "8px 0 14px";
      } else {
        control = document.createElement("input");
        control.type = "text";
        control.value = field.default == null ? "" : String(field.default);
        control.autocomplete = "off";
      }
      control.id = `setting-${field.name}`;
      control.name = field.name;
      control.dataset.settingType = isBoolean ? "boolean" : "string";
      control.required = Boolean(field.required) && !isBoolean;
      wrapper.append(control);
      const error = currentErrors[field.name];
      if (error) {
        const errorText = document.createElement("p");
        errorText.className = "muted";
        errorText.style.color = "var(--error-color)";
        errorText.textContent = this._settingsErrorText(error);
        wrapper.append(errorText);
      }
      container.append(wrapper);
    }
    this._setSettingsStatus("");
  }

  _settingsErrorText(code) {
    const messages = {
      invalid_url: "Enter a valid HTTP or HTTPS base URL without a path.",
      cannot_connect: "Could not connect. Check the address, port, and network access.",
      invalid_response: "The internal endpoint did not return a valid Frigate camera configuration.",
      certificate_error: "HTTPS certificate verification failed. Check the certificate or disable verification for a trusted self-signed endpoint.",
      tls_error: "The HTTPS/TLS connection failed. Check the endpoint's TLS configuration."
    };
    return messages[code] || String(code).replaceAll("_", " ");
  }

  _setSettingsStatus(message, type = "error") {
    this._setMessage("#settings-status", message, type);
  }

  async _submitIntegrationSettings() {
    const button = this.querySelector("#save-settings");
    if (!this._settingsFlowId || !this._settingsFields?.length) return;
    const values = {};
    for (const field of this._settingsFields) {
      const control = this.querySelector(`#setting-${CSS.escape(field.name)}`);
      if (!control) continue;
      values[field.name] = control.dataset.settingType === "boolean"
        ? control.checked
        : control.value;
    }
    button.disabled = true;
    button.textContent = "Saving…";
    this._setSettingsStatus("");
    try {
      const step = await this._hass.callApi(
        "POST",
        `config/config_entries/options/flow/${this._settingsFlowId}`,
        values
      );
      if (step.type === "form") {
        this._renderIntegrationSettingsStep(step);
        this._setSettingsStatus("Please correct the highlighted settings and try again.");
        return;
      }
      if (step.type !== "create_entry") {
        throw new Error(step.description || "Home Assistant could not save the integration settings.");
      }
      this._settingsFlowId = null;
      this._settingsDialog.close();
      this._setStatus("Integration settings saved. Refreshing the downloader…", "success");
      window.location.reload();
    } catch (error) {
      console.error("Could not save Frigate Recording Downloader settings:", error);
      this._setSettingsStatus(error.message || "Could not save integration settings.");
    } finally {
      button.disabled = false;
      button.textContent = "Save settings";
    }
  }

  _closeIntegrationSettings() {
    if (this._settingsFlowId) {
      this._hass.callApi(
        "DELETE",
        `config/config_entries/options/flow/${this._settingsFlowId}`
      ).catch(() => {});
      this._settingsFlowId = null;
    }
    this._settingsDialog?.close();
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
        note.textContent = "Selected date has Frigate recordings.";
      });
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
    this._loadRecordingDates(true, this._dateKey(today));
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
      if (preferredDate && days.has(preferredDate)) {
        this._selectedDate = new Date(`${preferredDate}T00:00:00`);
      } else if (resetSelection || !this._selectedDate ||
          this._selectedDate.getFullYear() !== month.getFullYear() ||
          this._selectedDate.getMonth() !== month.getMonth() ||
          !days.has(this._dateKey(this._selectedDate))) {
        const latest = [...days].sort().at(-1);
        this._selectedDate = latest ? new Date(`${latest}T00:00:00`) : null;
      }
      this._syncStartFromCalendar();
      note.textContent = days.size
        ? `${days.size} date${days.size === 1 ? "" : "s"} with recordings are highlighted. Dates without footage are disabled.`
        : "No recordings found in this month. Use the arrows to check another month.";
      this._setStatus(days.size
        ? `Found recordings on ${days.size} dates in this month.`
        : "No recordings were found for this camera in this month. Choose another month.", days.size ? "success" : "warning");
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
    if (!hasFootage) {
      period.textContent += periodStart >= now
        ? " — This start time is in the future."
        : " — No recordings are available during this period.";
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

  _askCredentials() {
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
    this._setAuthStatus("", "info");
    this.querySelector("#credentials").showModal();
  }

  async _createTicket() {
    const dialog = this.querySelector("#credentials");
    const button = this.querySelector("#confirm");
    const passwordInput = this.querySelector("#password");
    const password = passwordInput.value;
    const username = this.querySelector("#username").value;
    const startDate = new Date(this.querySelector("#start").value);
    const durationMinutes = this._durationMinutes();
    if (!username || !password || Number.isNaN(startDate.getTime()) || !durationMinutes) {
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
          username,
          password
        })
      });
      passwordInput.value = "";
      const data = await this._readResponse(response);
      if (!response.ok) throw new Error(data.error || `Frigate could not prepare the download (HTTP ${response.status}).`);
      this._setAuthStatus("", "info");
      dialog.close();

      if (data.available_seconds < data.requested_seconds) {
        this._setStatus(`Only ${this._formatDuration(data.available_seconds)} of recordings are available in the requested ${this._formatDuration(data.requested_seconds)} period. Downloading the available footage.`, "warning");
      } else {
        this._setStatus("All requested recording time is available. Starting MP4 download…", "success");
      }

      // The ticket response sets a short-lived HttpOnly Frigate session
      // cookie. The signed GET URL contains only non-secret recording details.
      // A normal navigation lets the browser stream the MP4 directly to disk.
      window.location.assign(data.download_path);
    } catch (error) {
      passwordInput.value = "";
      this._setStatus(error.message, "error");
      this._setAuthStatus(error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = "Authenticate & download";
    }
  }
}

if (!customElements.get("frigate-recording-downloader")) {
  customElements.define("frigate-recording-downloader", FrigateRecordingDownloader);
}
