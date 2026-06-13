import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import OpenAI from 'openai';

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 12 * 1024 * 1024,
  },
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const tasks = new Map();
const port = Number(process.env.PORT || 3000);
const taskTtlMs = Number(process.env.TASK_TTL_MS || 30 * 60 * 1000);

app.set('trust proxy', true);
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => {
  res.json({
    ok: true,
    name: 'xiangsheng-ai-server',
    message: 'Xiangsheng AI image task server is running.',
  });
});

app.post('/api/tasks', upload.single('image'), (req, res) => {
  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({
      ok: false,
      error: 'OPENAI_API_KEY is not configured on the server.',
    });
  }

  if (!req.file) {
    return res.status(400).json({
      ok: false,
      error: 'Missing image file.',
    });
  }

  const mode = normalizeMode(req.body.mode);
  const featureHint = String(req.body.featureHint || '').trim().slice(0, 160);
  const taskId = createTaskId();

  tasks.set(taskId, {
    id: taskId,
    status: 'processing',
    mode,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });

  runImageTask({
    taskId,
    imageBuffer: req.file.buffer,
    mimeType: req.file.mimetype || 'image/png',
    mode,
    featureHint,
  });

  return res.json({
    ok: true,
    taskId,
    status: 'processing',
  });
});

app.get('/api/tasks/:id', (req, res) => {
  const task = tasks.get(req.params.id);
  if (!task) {
    return res.status(404).json({
      ok: false,
      error: 'Task not found or expired.',
    });
  }

  return res.json({
    ok: true,
    task: publicTask(task, req),
  });
});

app.get('/api/tasks/:id/image', (req, res) => {
  const task = tasks.get(req.params.id);
  if (!task || task.status !== 'done' || !task.resultBuffer) {
    return res.status(404).json({
      ok: false,
      error: 'Result image not found or not ready.',
    });
  }

  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=1800');
  return res.send(task.resultBuffer);
});

setInterval(cleanExpiredTasks, 60 * 1000).unref();

app.listen(port, () => {
  console.log(`xiangsheng-ai-server listening on port ${port}`);
});

async function runImageTask({ taskId, imageBuffer, mimeType, mode, featureHint }) {
  try {
    const prompt = buildPrompt(mode, featureHint);
    const imageFile = await OpenAI.toFile(imageBuffer, 'input.png', { type: mimeType });

    const response = await openai.images.edit({
      model: 'gpt-image-2',
      image: imageFile,
      prompt,
      n: 1,
      size: '1024x1024',
      quality: 'low',
      output_format: 'png',
    });

    const b64 = response.data?.[0]?.b64_json;
    if (!b64) {
      throw new Error('OpenAI did not return image data.');
    }

    updateTask(taskId, {
      status: 'done',
      resultBuffer: Buffer.from(b64, 'base64'),
    });
  } catch (error) {
    console.error(error);
    updateTask(taskId, {
      status: 'failed',
      error: error.message || 'Image generation failed.',
    });
  }
}

function updateTask(taskId, patch) {
  const task = tasks.get(taskId);
  if (!task) return;
  tasks.set(taskId, {
    ...task,
    ...patch,
    updatedAt: Date.now(),
  });
}

function publicTask(task, req) {
  return {
    id: task.id,
    status: task.status,
    mode: task.mode,
    resultImageUrl: task.status === 'done' ? absoluteUrl(req, `/api/tasks/${task.id}/image`) : '',
    error: task.error || '',
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

function absoluteUrl(req, pathname) {
  return `${req.protocol}://${req.get('host')}${pathname}`;
}

function cleanExpiredTasks() {
  const now = Date.now();
  for (const [taskId, task] of tasks.entries()) {
    if (now - task.createdAt > taskTtlMs) {
      tasks.delete(taskId);
    }
  }
}

function createTaskId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeMode(mode) {
  if (mode === 'id_photo' || mode === 'avatar' || mode === 'realistic') {
    return mode;
  }
  return 'realistic';
}

function buildPrompt(mode, featureHint) {
  const prompts = {
    realistic:
      'Transform the uploaded virtual, anime, game, or AI character into a safe, non-sexual photorealistic human portrait. Preserve identity cues such as hairstyle, hair color, expression, accessories, and overall personality, but render as a believable real person. If the source outfit is revealing, sexualized, lingerie-like, or exposes the chest, waist, or thighs, replace it with modest everyday clothing that covers the body, such as a jacket, blouse, shirt, or sweater. Natural skin texture, realistic facial structure, clean portrait lighting. Adult-looking subject only. Do not add text, watermark, logo, nudity, cleavage focus, suggestive posing, or extra people.',
    id_photo:
      'Transform the uploaded virtual character into a safe, non-sexual professional ID photo of a believable real person. Front-facing head and shoulders, neutral expression, clean white background, even studio lighting, natural skin texture, tidy hair, formal simple clothing such as a collared shirt or blazer. If the source outfit is revealing or sexualized, replace it with modest formal clothing. Adult-looking subject only. Preserve recognizable character cues where appropriate. Do not add text, watermark, logo, nudity, cleavage focus, suggestive posing, or extra people.',
    avatar:
      'Transform the uploaded virtual character into a safe, non-sexual high-quality photorealistic social media avatar. Centered head-and-shoulders portrait, expressive but natural face, clean background, polished lighting, sharp eyes, suitable for a profile picture. Preserve recognizable character cues such as hairstyle, color palette, accessories, and personality. If the source outfit is revealing or sexualized, replace it with modest clothing visible only around the shoulders and neckline. Adult-looking subject only. Do not add text, watermark, logo, nudity, cleavage focus, suggestive posing, or extra people.',
  };

  const base = prompts[mode] || prompts.realistic;
  return featureHint
    ? `${base}\n\nAdditional user requirements to preserve or emphasize: ${featureHint}`
    : base;
}
