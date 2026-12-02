import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { productViewers } from '@/lib/productViewers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const productId = decodeURIComponent(id).trim();
  const { searchParams } = new URL(request.url);
  const acceptHeader = request.headers.get('accept') || '';
  const isStream = searchParams.get('stream') === '1' || acceptHeader.includes('text/event-stream');

  if (!isStream) {
    return NextResponse.json({
      success: true,
      productId,
      count: productViewers.getCount(productId),
    });
  }

  const viewerId = (searchParams.get('viewerId') || '').trim() || crypto.randomUUID();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const sendCount = (count: number) => {
        try {
          controller.enqueue(
            encoder.encode(`event: viewers\ndata: ${JSON.stringify({ count })}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      const unsubscribe = productViewers.subscribe(productId, sendCount);
      const initialCount = productViewers.join(productId, viewerId);
      sendCount(initialCount);

      const interval = setInterval(() => {
        productViewers.heartbeat(productId, viewerId);
        try {
          controller.enqueue(encoder.encode(`event: ping\ndata: {"time":${Date.now()}}\n\n`));
        } catch {
          clearInterval(interval);
        }
      }, 20000);

      request.signal.addEventListener('abort', () => {
        clearInterval(interval);
        unsubscribe();
        productViewers.leave(productId, viewerId);
        try {
          controller.close();
        } catch {}
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
