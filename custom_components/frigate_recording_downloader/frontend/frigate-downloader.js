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
        .status { margin-top:16px; white-space:pre-wrap; }
        dialog { border:0; border-radius:12px; width:min(420px, calc(100% - 40px)); background:var(--card-background-color); color:var(--primary-text-color); box-shadow:0 12px 40px #0005; }
        dialog::backdrop { background:#0008; }
        .actions { display:flex; gap:10px; justify-content:flex-end; }
        .actions button.secondary { background:var(--secondary-background-color); color:var(--primary-text-color); }
      </style>
      <div class="wrap">
        <div class="card">
          <h1>Frigate Recording Download</h1>
          <p>Download a recording from a Frigate camera as an MP4. Original recording speed and audio are retained.</p>
          <label for="camera">Camera</label>
          <select id="camera"><option>Loading cameras…</option></select>
          <label for="start">Start date and time</label>
          <input id="start" type="datetime-local" step="60">
          <label for="duration">Duration</label>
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
          <div class="status" id="status" role="status"></div>
        </div>
      </div>
      <dialog id="credentials">
        <form method="dialog" id="credential-form">
          <h2>Frigate authentication</h2>
          <p>Credentials are used for this download only and are not saved.</p>
          <label for="username">Username</label>
          <input id="username" autocomplete="username" value="admin" required>
          <label for="password">Password</label>
          <input id="password" type="password" autocomplete="current-password" required>
          <div class="actions">
            <button class="secondary" value="cancel">Cancel</button>
            <button id="confirm" value="download">Authenticate &amp; download</button>
          </div>
        </form>
      </dialog>`;

    const start = this.querySelector("#start");
    const duration = this.querySelector("#duration");
    const customDuration = this.querySelector("#custom-duration");
    const defaultStart = new Date();
    defaultStart.setMinutes(0, 0, 0);
    defaultStart.setHours(defaultStart.getHours() - 1);
    start.value = this._toLocalInput(defaultStart);
    start.addEventListener("change", () => this._updatePeriod());
    duration.addEventListener("change", () => {
      this.querySelector("#custom-duration-wrap").hidden = duration.value !== "custom";
      this._updatePeriod();
    });
    customDuration.addEventListener("input", () => this._updatePeriod());
    this.querySelector("#download").addEventListener("click", () => this._askCredentials());
    this.querySelector("#credential-form").addEventListener("submit", (event) => {
      if (event.submitter?.value === "download") {
        event.preventDefault();
        this._createTicket();
      }
    });
    this._updatePeriod();
    await this._loadCameras();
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
      period.textContent = "Choose a valid start time and a duration from 1 minute to 24 hours.";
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
    downloadButton.disabled = false;
  }

  async _loadCameras() {
    const select = this.querySelector("#camera");
    const status = this.querySelector("#status");
    try {
      const response = await fetch("/api/frigate_recording_downloader/cameras", {
        headers: this._headers()
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
      select.replaceChildren();
      for (const camera of data.cameras) {
        const option = document.createElement("option");
        option.value = camera;
        option.textContent = camera;
        select.append(option);
      }
      if (!data.cameras.length) throw new Error("Frigate did not report any cameras.");
      status.textContent = `${data.cameras.length} cameras discovered.`;
    } catch (error) {
      select.replaceChildren(new Option("Camera discovery failed", ""));
      status.textContent = `Camera discovery error: ${error.message}`;
    }
  }

  _askCredentials() {
    if (!this.querySelector("#camera").value || !this.querySelector("#start").value || !this._durationMinutes()) {
      this.querySelector("#status").textContent = "Select a camera, start time, and valid duration first.";
      return;
    }
    this.querySelector("#password").value = "";
    this.querySelector("#credentials").showModal();
  }

  async _createTicket() {
    const dialog = this.querySelector("#credentials");
    const button = this.querySelector("#confirm");
    const status = this.querySelector("#status");
    const passwordInput = this.querySelector("#password");
    const password = passwordInput.value;
    const username = this.querySelector("#username").value;
    const startDate = new Date(this.querySelector("#start").value);
    const durationMinutes = this._durationMinutes();
    if (!username || !password || Number.isNaN(startDate.getTime()) || !durationMinutes) {
      status.textContent = "Enter valid credentials, a start time, and a duration from 1 minute to 24 hours.";
      return;
    }
    const start = Math.floor(startDate.getTime() / 1000);
    const duration = durationMinutes * 60;
    button.disabled = true;
    button.textContent = "Authenticating…";
    status.textContent = "Authenticating with Frigate and checking available recordings…";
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
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Authentication failed (HTTP ${response.status}).`);
      dialog.close();

      if (data.available_seconds < data.requested_seconds) {
        status.textContent = `Only ${this._formatDuration(data.available_seconds)} of recordings are available in the requested ${this._formatDuration(data.requested_seconds)} period. Downloading the available footage.`;
      } else {
        status.textContent = "All requested recording time is available. Starting MP4 download…";
      }

      // The ticket is random, short-lived, and single-use. Native navigation streams
      // the response to the browser without buffering the entire video in JavaScript.
      window.location.assign(data.download_path);
    } catch (error) {
      passwordInput.value = "";
      status.textContent = error.message;
    } finally {
      button.disabled = false;
      button.textContent = "Authenticate & download";
    }
  }
}

if (!customElements.get("frigate-recording-downloader")) {
  customElements.define("frigate-recording-downloader", FrigateRecordingDownloader);
}
