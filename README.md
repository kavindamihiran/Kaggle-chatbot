# 🤖 Kaggle AI Chat

A sleek, open-source chatbot for open models such as **Qwen4, Gemma 4 and gpt-oss**, hosted free on Kaggle GPU, with a premium Next.js frontend deployable to Vercel.

> **Free GPU + Free Hosting = Your own AI chatbot at $0 cost.**

---

## ✨ Features

- 🧠 **Several open models**: switch between them from the chat header
- ⚡ **Streaming responses**: tokens appear in real-time
- 🌙 **Premium dark UI**: glassmorphism, animations, responsive
- 🔑 **Bring your own API**: anyone can connect their own Kaggle backend
- 🚀 **One-click Vercel deploy**: no server management needed

---

## 🏗️ Architecture

```
┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
│   Vercel     │────▶│  Next.js API  │────▶│  Kaggle Notebook │
│  (Frontend)  │◀────│   (Proxy)     │◀────│  (LLM + ngrok)  │
└─────────────┘     └──────────────┘     └─────────────────┘
     Browser          Node.js Runtime       T4 GPU / Free
```

---

## 🚀 Quick Start

> 💡 The app ships with this same guide built in. Click **Setup guide** in the
> header for copy-ready notebook cells.

### Step 1: Set Up the AI Backend on Kaggle

1. Go to [kaggle.com](https://www.kaggle.com) → **New Notebook**
2. Enable **GPU** (Settings → Accelerator → GPU T4 x2)
3. Enable **Internet** (Settings → Internet → On)
4. Paste each block into its own cell and run them in order. The first downloads about 65 GB:

```python
# Cell 1: download the model server & the models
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
print("Models ready:", ", ".join(MODELS))
```

```python
# Cell 2: open the ngrok tunnel
from pyngrok import ngrok

NGROK_TOKEN = "YOUR_NGROK_TOKEN"   # free at ngrok.com
API_KEY = "your-secret-api-key"    # any password you choose

ngrok.set_auth_token(NGROK_TOKEN)
ngrok.kill()

public_url_str = ngrok.connect(8000).public_url

print("=" * 60)
print("API URL:", public_url_str)
print("API KEY:", API_KEY)
print("=" * 60)
```

```python
# Cell 3: start the model server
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
print("Starting server...")
```

```python
# Cell 4: wait until the first model answers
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
    time.sleep(5)
```

5. Copy the **ngrok URL** and **API Key** from the output

> 💡 **Get a free ngrok token** at [dashboard.ngrok.com/signup](https://dashboard.ngrok.com/signup)

---

### Step 2: Deploy the Frontend to Vercel

1. **Fork/clone** this repo and push to your GitHub
2. Go to [vercel.com](https://vercel.com) → **Add New Project** → Import your repo
3. Click **Deploy** (no env vars needed, users enter their own keys)
4. Your chatbot is live! 🎉

---

### Step 3: Connect & Chat

1. Open your deployed Vercel site
2. Click **⚙️ Settings**
3. Paste your **ngrok URL** and **API Key**
4. Pick a model from the list in the header
5. Start chatting!

---

## 🛠️ Development

```bash
# Install dependencies
npm install

# Run locally
npm run dev

# Build for production
npm run build
```

---

## 📁 Project Structure

```
chatbot/
├── src/app/
│   ├── api/chat/route.ts   # API proxy (streams to Kaggle)
│   ├── api/models/route.ts # Lists and switches models
│   ├── globals.css          # Dark theme + animations
│   ├── layout.tsx           # Root layout + SEO
│   ├── components/          # Setup guide, code cells, icons
│   └── page.tsx             # Chat UI + settings modal
├── src/lib/backend.ts       # Checks the model server URL
├── docs/                    # Architecture, tech stack, change log
├── .gitignore
├── package.json
└── README.md
```

---

## ❓ FAQ

**Q: The ngrok URL changed after I restarted the notebook?**
A: ngrok can give you a new one. Open Settings (⚙️) and paste the URL Cell 4 prints.

**Q: Can I use a tunnel or domain other than ngrok?**
A: Cloudflare quick tunnels (`trycloudflare.com`) work too. For any other host, including `localhost`, set the `ALLOWED_API_HOSTS` environment variable on the server to a comma-separated list of hostnames.

**Q: Which models are included?**
A: Measured on Kaggle's T4 x2 GPU:

| Model | Speed | In cell 1 |
| ----- | ----- | --------- |
| gpt-oss 20B | about 66 tokens/s | On |
| Gemma 4 26B | about 53 tokens/s | On |
| Qwen4 35B | about 40 tokens/s | On, loads first |
| Muse Glimmer 1.5 30B | about 14 tokens/s | Commented out |
| Qwen3.8 27B | about 14 tokens/s | Commented out |

**Q: Can I use a different model?**
A: Yes! Add it to `MODELS` in Cell 1. Any GGUF model on Hugging Face works if it fits in the 29 GB of GPU memory.

**Q: Why is switching models slow?**
A: Only one model fits in GPU memory at a time. Loading another takes one to four minutes, and its first reply can take up to two more while GPU code compiles.

**Q: How long does the Kaggle session last?**
A: Kaggle GPU sessions last up to 12 hours. After that, restart the notebook.

**Q: Is this truly free?**
A: Yes. Kaggle gives free GPU, Vercel gives free hosting, ngrok gives a free tunnel.

---

## 📜 License

MIT. Use it however you want.
