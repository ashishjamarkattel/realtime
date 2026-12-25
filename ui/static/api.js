// Ask the UI server for an image and wait for it, however long a GPU worker takes to start.
const POLL_MS = 1500, GIVE_UP_MS = 15 * 60 * 1000;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

async function call(url, options) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `The server returned error ${response.status}`);
  return body;
}

export async function requestImage(settings, onWaiting) {
  const started = performance.now();
  let job = await call('api/images', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings),
  });
  while (job.state === 'waiting') {
    if (performance.now() - started > GIVE_UP_MS) throw new Error('No image after 15 minutes. Check the endpoint in RunPod');
    onWaiting(job.started);
    await pause(POLL_MS);
    job = await call(`api/images/${job.id}`);
  }
  return { src: `data:image/${job.format};base64,${job.image}`, seconds: (performance.now() - started) / 1000 };
}
