import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const YT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
  Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+417',
};

const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'studio.youtube.com',
]);

interface ParsedYtTarget {
  videoId: string | null;
  fetchUrls: string[];
}

export interface ChatMessageItem {
  id: string;
  author: string;
  text: string;
  timestampUsec: string;
}

function parseYouTubeTarget(rawInput: string): ParsedYtTarget {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 500) {
    throw new Error('Please enter a valid YouTube live or live chat link.');
  }

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return {
      videoId: trimmed,
      fetchUrls: [
        `https://www.youtube.com/watch?v=${trimmed}`,
        `https://www.youtube.com/live_chat?is_popout=1&v=${trimmed}`,
      ],
    };
  }

  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(normalized);
  } catch {
    throw new Error('Invalid URL format. Please paste a YouTube link.');
  }

  const host = parsedUrl.hostname.toLowerCase();
  if (!ALLOWED_YT_HOSTS.has(host)) {
    throw new Error(
      'Only YouTube links (youtube.com, youtu.be, studio.youtube.com) are supported.',
    );
  }

  let videoId: string | null = null;
  if (host === 'youtu.be') {
    const seg = parsedUrl.pathname.replace(/^\/+/, '').split('/')[0];
    if (seg && /^[a-zA-Z0-9_-]{11}$/.test(seg)) {
      videoId = seg;
    }
  } else {
    const vParam = parsedUrl.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
      videoId = vParam;
    } else {
      const pathMatch = parsedUrl.pathname.match(
        /\/(?:live|embed|shorts|video)\/([a-zA-Z0-9_-]{11})/,
      );
      if (pathMatch?.[1]) {
        videoId = pathMatch[1];
      }
    }
  }

  if (videoId) {
    return {
      videoId,
      fetchUrls: [
        `https://www.youtube.com/watch?v=${videoId}`,
        `https://www.youtube.com/live_chat?is_popout=1&v=${videoId}`,
      ],
    };
  }

  return {
    videoId: null,
    fetchUrls: [parsedUrl.toString()],
  };
}

interface InnerTubeExtraction {
  apiKey: string;
  clientVersion: string;
  continuation: string;
  title: string;
  videoId: string | null;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractFromHtml(
  html: string,
  fallbackVideoId: string | null,
): InnerTubeExtraction | null {
  const apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1];
  const clientVersion =
    html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1] ||
    '2.20261203.03.00';

  const liveChatCont =
    html.match(
      /"liveChatRenderer":\{"continuations":\[\{"reloadContinuationData":\{"continuation":"([^"]+)"/,
    )?.[1] ??
    html.match(/"reloadContinuationData":\{"continuation":"([^"]+)"/)?.[1] ??
    html.match(
      /"invalidationContinuationData":\{[^}]*"continuation":"([^"]+)"/,
    )?.[1] ??
    html.match(/"timedContinuationData":\{[^}]*"continuation":"([^"]+)"/)?.[1];

  if (!apiKey || !liveChatCont) {
    return null;
  }

  const rawTitle =
    html.match(/<meta property="og:title" content="([^"]+)"/)?.[1] ??
    html.match(/<title>([^<]+)<\/title>/)?.[1] ??
    'YouTube Live Stream';
  const cleanedTitle = decodeHtmlEntities(rawTitle)
    .replace(/\s*-\s*YouTube\s*$/i, '')
    .trim();

  const resolvedVideoId =
    fallbackVideoId ??
    html.match(/"videoDetails":\{"videoId":"([a-zA-Z0-9_-]{11})"/)?.[1] ??
    null;

  return {
    apiKey,
    clientVersion,
    continuation: liveChatCont,
    title: cleanedTitle || 'YouTube Live Stream',
    videoId: resolvedVideoId,
  };
}

function getNextContinuation(lcc: Record<string, unknown> | undefined): {
  continuation: string | null;
  videoIdHint: string | null;
} {
  const conts = lcc?.continuations as Array<Record<string, unknown>> | undefined;
  const first = conts?.[0];
  if (!first) return { continuation: null, videoIdHint: null };

  const inv = first.invalidationContinuationData as
    | { continuation?: string; invalidationId?: { topic?: string } }
    | undefined;
  if (inv?.continuation) {
    const topic = inv.invalidationId?.topic;
    const vid = topic?.startsWith('chat~') ? topic.slice(5) : null;
    return { continuation: inv.continuation, videoIdHint: vid };
  }

  const timed = first.timedContinuationData as
    | { continuation?: string }
    | undefined;
  if (timed?.continuation) {
    return { continuation: timed.continuation, videoIdHint: null };
  }

  const reload = first.reloadContinuationData as
    | { continuation?: string }
    | undefined;
  if (reload?.continuation) {
    return { continuation: reload.continuation, videoIdHint: null };
  }

  return { continuation: null, videoIdHint: null };
}

function extractChatMessages(
  lcc: Record<string, unknown> | undefined,
): ChatMessageItem[] {
  const actions = lcc?.actions as Array<Record<string, unknown>> | undefined;
  if (!Array.isArray(actions)) return [];

  const out: ChatMessageItem[] = [];
  for (const action of actions) {
    const addAction = action?.addChatItemAction as
      | { item?: Record<string, unknown> }
      | undefined;
    const item = addAction?.item;
    if (!item) continue;

    const renderer = (item.liveChatTextMessageRenderer ??
      item.liveChatPaidMessageRenderer ??
      item.liveChatMembershipItemRenderer) as
      | {
          id?: string;
          timestampUsec?: string;
          authorName?: { simpleText?: string };
          message?: {
            runs?: Array<{
              text?: string;
              emoji?: { shortcuts?: string[] };
            }>;
          };
        }
      | undefined;

    if (!renderer || !renderer.id) continue;

    const runs = renderer.message?.runs ?? [];
    const text = runs
      .map((r) => r.text ?? r.emoji?.shortcuts?.[0] ?? '')
      .join('');

    out.push({
      id: renderer.id,
      author: renderer.authorName?.simpleText || 'Viewer',
      text,
      timestampUsec: renderer.timestampUsec || '0',
    });
  }
  return out;
}

async function fetchInnerTubeLiveChat(
  apiKey: string,
  clientVersion: string,
  continuation: string,
): Promise<Record<string, unknown>> {
  const response = await fetch(
    `https://www.youtube.com/youtubei/v1/live_chat/get_live_chat?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: {
        ...YT_HEADERS,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion,
          },
        },
        continuation,
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`YouTube chat API returned status ${response.status}`);
  }
  return (await response.json()) as Record<string, unknown>;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/yt-chat/connect', async (req: Request, res: Response) => {
    try {
      const urlInput =
        typeof req.body?.url === 'string' ? req.body.url : '';
      const target = parseYouTubeTarget(urlInput);

      let extraction: InnerTubeExtraction | null = null;
      for (const fetchUrl of target.fetchUrls) {
        const pageRes = await fetch(fetchUrl, {
          headers: YT_HEADERS,
          redirect: 'follow',
        });
        if (!pageRes.ok) continue;
        const html = await pageRes.text();
        extraction = extractFromHtml(html, target.videoId);
        if (extraction) break;
      }

      if (!extraction) {
        res.status(404).json({
          ok: false,
          error:
            'Live chat was not found for this link. Make sure the stream is currently live and chat is enabled.',
        });
        return;
      }

      let data = await fetchInnerTubeLiveChat(
        extraction.apiKey,
        extraction.clientVersion,
        extraction.continuation,
      );
      let lcc = (
        data.continuationContents as
          | { liveChatContinuation?: Record<string, unknown> }
          | undefined
      )?.liveChatContinuation;

      if (!lcc) {
        res.status(404).json({
          ok: false,
          error:
            'Unable to open this live chat stream. It may be an ended replay or have chat disabled.',
        });
        return;
      }

      // Switch from "Top chat" (which filters single-digit commands) to unfiltered "Live chat"
      const header = lcc.header as
        | {
            liveChatHeaderRenderer?: {
              viewSelector?: {
                sortFilterSubMenuRenderer?: {
                  subMenuItems?: Array<{
                    title?: string;
                    selected?: boolean;
                    continuation?: {
                      reloadContinuationData?: { continuation?: string };
                    };
                  }>;
                };
              };
            };
          }
        | undefined;
      const subMenu =
        header?.liveChatHeaderRenderer?.viewSelector?.sortFilterSubMenuRenderer
          ?.subMenuItems ?? [];
      const liveChatItem =
        subMenu.find(
          (item) =>
            !item.selected &&
            Boolean(item.continuation?.reloadContinuationData?.continuation),
        ) ?? null;

      if (liveChatItem?.continuation?.reloadContinuationData?.continuation) {
        try {
          const switchedData = await fetchInnerTubeLiveChat(
            extraction.apiKey,
            extraction.clientVersion,
            liveChatItem.continuation.reloadContinuationData.continuation,
          );
          const switchedLcc = (
            switchedData.continuationContents as
              | { liveChatContinuation?: Record<string, unknown> }
              | undefined
          )?.liveChatContinuation;
          if (switchedLcc) {
            lcc = switchedLcc;
          }
        } catch {
          // Keep current continuation if switching filter fails
        }
      }

      const initialMessages = extractChatMessages(lcc);
      const { continuation: nextContinuation, videoIdHint } =
        getNextContinuation(lcc);

      if (!nextContinuation) {
        res.status(404).json({
          ok: false,
          error: 'This live chat stream appears to have ended.',
        });
        return;
      }

      res.json({
        ok: true,
        apiKey: extraction.apiKey,
        clientVersion: extraction.clientVersion,
        continuation: nextContinuation,
        title: extraction.title,
        videoId: extraction.videoId ?? videoIdHint,
        initialSeenIds: initialMessages.map((m) => m.id),
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to connect to YouTube live chat.';
      res.status(400).json({ ok: false, error: message });
    }
  });

  app.post('/api/yt-chat/poll', async (req: Request, res: Response) => {
    try {
      const apiKey =
        typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
      const clientVersion =
        typeof req.body?.clientVersion === 'string'
          ? req.body.clientVersion.trim()
          : '2.20261203.03.00';
      const continuation =
        typeof req.body?.continuation === 'string'
          ? req.body.continuation.trim()
          : '';

      if (!apiKey || !continuation || apiKey.length > 128 || continuation.length > 2048) {
        res.status(400).json({
          ok: false,
          error: 'Invalid poll parameters.',
        });
        return;
      }

      const data = await fetchInnerTubeLiveChat(
        apiKey,
        clientVersion,
        continuation,
      );
      const lcc = (
        data.continuationContents as
          | { liveChatContinuation?: Record<string, unknown> }
          | undefined
      )?.liveChatContinuation;

      const messages = extractChatMessages(lcc);
      const { continuation: nextContinuation } = getNextContinuation(lcc);

      res.json({
        ok: true,
        messages,
        continuation: nextContinuation,
        chatEnded: !nextContinuation,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to poll YouTube live chat.';
      res.status(502).json({ ok: false, error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Starline Crane server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
