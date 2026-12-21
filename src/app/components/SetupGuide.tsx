"use client";

import CodeCell from "./CodeCell";
import { IconClose, IconExternal } from "./Icons";

const CELL_1 = `# Cell 1: download the model server & the models
!pip install pyngrok huggingface_hub -q

import glob, os, subprocess, tarfile, urllib.request
from huggingface_hub import snapshot_download

# Name shown in the chat: (Hugging Face repo, file to download).
# The first model loads at startup. Add or remove lines to change the list.
MODELS = {
    "Qwen4-35B-A3B": ("unsloth/Qwen4-35B-A3B-GGUF", "UD-Q4_K_M/*.gguf"),
    "gpt-oss-20b": ("ggml-org/gpt-oss-20b-GGUF", "gpt-oss-20b-MXFP4.gguf"),
    "Gemma-4-26B": ("unsloth/gemma-4-26B-A4B-it-GGUF", "gemma-4-26B-A4B-it-UD-Q4_K_M.gguf"),
    # Slower, about 14 tokens per second:
    # "Muse-Glimmer-1.5-30B": ("unsloth/Muse-Glimmer-1.5-30B-GGUF", "Muse-Glimmer-1.5-30B-UD-Q4_K_XL.gguf"),
    # "Qwen3.8-27B": ("unsloth/Qwen3.8-27B-GGUF", "Qwen3.8-27B-UD-Q4_K_M.gguf"),
}

# Keep the CUDA 12.8 build: the 13.5 one crashes on Kaggle's GPU driver.
VERSION = "b13584"
for part in ("llama", "cudart-llama"):
    name = f"{part}-{VERSION}-bin-ubuntu-cuda-12.8-x64.tar.gz"
    urllib.request.urlretrieve(f"https://github.com/ggml-org/llama.cpp/releases/download/{VERSION}/{name}", "/tmp/server.tar.gz")
    tarfile.open("/tmp/server.tar.gz").extractall("/tmp/llama", filter="data")

with open("/tmp/models.ini", "w") as presets:
    print("version = 1", file=presets)
    for i, (name, (repo, pattern)) in enumerate(MODELS.items()):
        print("Downloading", name)
        folder = snapshot_download(repo, allow_patterns=[pattern], cache_dir="/tmp/models")
        print(f"[{name}]", file=presets)
        print("model =", sorted(glob.glob(f"{folder}/{pattern}"))[0], file=presets)
        print("load-on-startup =", "true" if i == 0 else "false", file=presets)
print("Models ready:", ", ".join(MODELS))`;

const CELL_2 = `# Cell 2: open the ngrok tunnel
from pyngrok import ngrok

NGROK_TOKEN = "YOUR_NGROK_TOKEN"   # free at ngrok.com
API_KEY = "your-secret-api-key"    # any password you choose

ngrok.set_auth_token(NGROK_TOKEN)
ngrok.kill()

public_url_str = ngrok.connect(8000).public_url

print("=" * 60)
print("API URL:", public_url_str)
print("API KEY:", API_KEY)
print("=" * 60)`;

const CELL_3 = `# Cell 3: start the model server
server_path = glob.glob("/tmp/llama/**/llama-server", recursive=True)[0]
libraries = {os.path.dirname(p) for p in glob.glob("/tmp/llama/**/*.so*", recursive=True)}

server = subprocess.Popen([
    server_path,
    "--models-preset", "/tmp/models.ini",
    "--models-max", "1",       # one model in GPU memory at a time
    "--ctx-size", "16384",
    "--parallel", "1",
    "--port", "8000",
    "--api-key", API_KEY,
],
    stdout=open("/tmp/llm_server.log", "w"),
    stderr=subprocess.STDOUT,
    env={**os.environ, "LD_LIBRARY_PATH": ":".join(libraries)}
)
print("Starting server...")`;

const CELL_4 = `# Cell 4: wait until the first model answers
import requests, time

first_model = next(iter(MODELS))
for i in range(120):
    try:
        # The first reply also compiles GPU code, so it can take two minutes.
        r = requests.post(
            "http://localhost:8000/v1/chat/completions",
            headers={"Authorization": "Bearer " + API_KEY},
            json={"model": first_model, "max_tokens": 8,
                  "messages": [{"role": "user", "content": "Hi"}]},
            timeout=600
        )
        if r.status_code == 200:
            print("SERVER IS READY")
            print("URL:", public_url_str)
            print("Key:", API_KEY)
            break
    except requests.RequestException:
        pass
    if server.poll() is not None:
        print("The server stopped. Last log lines:")
        print(open("/tmp/llm_server.log").read()[-2000:])
        break
    print("Loading", first_model, "...")
    time.sleep(5)`;

export default function SetupGuide({
  onClose,
  onOpenSettings,
}: {
  onClose: () => void;
  onOpenSettings: () => void;
}) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-label="Kaggle setup guide"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>Run the models on Kaggle</h2>
            <p className="modal-desc">
              Kaggle gives you a free T4 GPU for up to 12 hours a session. You
              run the models there and point this chat at it, with nothing to install
              locally.
            </p>
          </div>
          <button className="icon-btn ghost" onClick={onClose} aria-label="Close guide">
            <IconClose />
          </button>
        </header>

        <div className="guide-body">
          <section className="guide-step">
            <span className="step-num">1</span>
            <div className="step-body">
              <h3>Get an ngrok token</h3>
              <p>
                ngrok exposes the notebook&apos;s local server as a public URL.
                Sign up free and copy the authtoken from your dashboard.
              </p>
              <a
                className="link-out"
                href="https://dashboard.ngrok.com/signup"
                target="_blank"
                rel="noopener noreferrer"
              >
                dashboard.ngrok.com/signup <IconExternal />
              </a>
            </div>
          </section>

          <section className="guide-step">
            <span className="step-num">2</span>
            <div className="step-body">
              <h3>Create the notebook</h3>
              <p>
                On Kaggle, open <strong>Create → New Notebook</strong>, then in
                the right-hand panel set:
              </p>
              <ul className="step-list">
                <li>
                  <strong>Accelerator</strong> → GPU T4 x2
                </li>
                <li>
                  <strong>Internet</strong> → On (needed to download the model
                  and open the tunnel)
                </li>
              </ul>
              <p className="note">
                Internet access requires a phone-verified Kaggle account. Verify
                under Settings if the toggle is greyed out.
              </p>
              <a
                className="link-out"
                href="https://www.kaggle.com/code"
                target="_blank"
                rel="noopener noreferrer"
              >
                kaggle.com/code <IconExternal />
              </a>
            </div>
          </section>

          <section className="guide-step">
            <span className="step-num">3</span>
            <div className="step-body">
              <h3>Run these four cells in order</h3>
              <p>
                Paste each into its own cell. Set <code>NGROK_TOKEN</code> and
                pick your own <code>API_KEY</code> in cell 2 before running it.
                Cell 1 downloads about 65 GB, so the whole setup takes ten
                minutes or more.
              </p>
              <CodeCell label="Cell 1 · install & download" code={CELL_1} />
              <CodeCell label="Cell 2 · tunnel" code={CELL_2} />
              <CodeCell label="Cell 3 · start server" code={CELL_3} />
              <CodeCell label="Cell 4 · health check" code={CELL_4} />
            </div>
          </section>

          <section className="guide-step">
            <span className="step-num">4</span>
            <div className="step-body">
              <h3>Connect this chat</h3>
              <p>
                Cell 4 prints the ngrok URL and your key once the server is
                ready. Paste both into Settings and save. They are stored in
                your browser only, and <code>/v1</code> is appended for you.
              </p>
              <button className="btn btn-primary" onClick={onOpenSettings}>
                Open settings
              </button>
            </div>
          </section>

          <section className="guide-faq">
            <h3>Good to know</h3>
            <dl>
              <div>
                <dt>The URL changed after a restart</dt>
                <dd>
                  ngrok can give you a new URL. Paste the one cell 4 prints into
                  Settings.
                </dd>
              </div>
              <div>
                <dt>The session ended</dt>
                <dd>
                  Kaggle GPU sessions stop after ~12 hours, and idle notebooks
                  shut down sooner. Re-run the cells to bring it back.
                </dd>
              </div>
              <div>
                <dt>Switching models</dt>
                <dd>
                  Pick one from the list in the header. Loading it takes one to
                  four minutes, and its first reply can take up to two more.
                </dd>
              </div>
              <div>
                <dt>Using other models</dt>
                <dd>
                  Edit <code>MODELS</code> in cell 1. Any GGUF model on Hugging
                  Face works if it fits in the 29 GB of GPU memory. Fewer
                  models means a faster setup.
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
