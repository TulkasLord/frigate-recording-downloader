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
          <p>Download one continuous hour from a Frigate camera as an MP4. Original recording speed and audio are retained.</p>
          <label for="camera">Camera</label>
          <select id="camera"><option>Loading cameras…</option></select>
          <label for="start">Start date and time</label>
          <input id="start" type="datetime-local" step="60">
          <p class="muted" id="period">The download covers exactly one hour from the selected start time.</p>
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
    const defaultStart = new Date();
    defaultStart.setMinutes(0, 0, 0);
    defaultStart.setHours(defaultStart.getHours() - 1);
    start.value = this._toLocalInput(defaultStart);
    start.addEventListener("change", () => this._updatePeriod());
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

  _updatePeriod() {
    const value = this.querySelector("#start").value;
    const period = this.querySelector("#period");
    if (!value) { period.textContent = "Choose a valid start time."; return; }
    const end = new Date(value);
    if (Number.isNaN(end.getTime())) { period.textContent = "Choose a valid start time."; return; }
    end.setHours(end.getHours() + 1);
    period.textContent = `Recording period: ${new Date(value).toLocaleString()} – ${end.toLocaleString()} (one hour)`;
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
    if (!this.querySelector("#camera").value || !this.querySelector("#start").value) {
      this.querySelector("#status").textContent = "Select a camera and start time first.";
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
    if (!username || !password || Number.isNaN(startDate.getTime())) {
      status.textContent = "Enter valid credentials and a start time.";
      return;
    }
    const start = Math.floor(startDate.getTime() / 1000);
    button.disabled = true;
    button.textContent = "Authenticating…";
    status.textContent = "Authenticating with Frigate…";
    try {
      const response = await fetch("/api/frigate_recording_downloader/ticket", {
        method: "POST",
        headers: this._headers(),
        body: JSON.stringify({
          camera: this.querySelector("#camera").value,
          start,
          end: start + 3600,
          username,
          password
        })
      });
      passwordInput.value = "";
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Authentication failed (HTTP ${response.status}).`);
      dialog.close();
      status.textContent = "Authentication successful. Starting MP4 download…";
      // The ticket is random, short-lived, and single-use. Native navigation streams
      // the response to the browser without buffering the entire video in JavaScript.
      window.location.assign(data.download_path);
      status.textContent = "Your browser should begin downloading the MP4.";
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
